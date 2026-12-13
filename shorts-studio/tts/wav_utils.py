"""WAV binary inspection, RIFF/WAVE validation, direct saving, and 16 kHz decoding.

Important Gemini 3.8 TTS rule:
- Unary responses from `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` return
  complete WAV bytes with a standard RIFF/WAVE header by default (`audio/wav`).
- ALWAYS validate the RIFF/WAVE header and write bytes directly to disk.
- NEVER prepend a second WAV header to data that already contains RIFF/WAVE.
- For faster-whisper alignment, decode WAV via Python stdlib `wave` -> float32
  16 kHz mono numpy array to bypass PyAV 19.x compatibility issues.
"""

from __future__ import annotations

import hashlib
import io
import os
import struct
import tempfile
import wave
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import numpy as np

from .errors import TTSInvalidAudioError

_MIN_WAV_BYTES = 44
_SUPPORTED_FORMATS = {
    1: "PCM",
    3: "IEEE_FLOAT",
    0xFFFE: "EXTENSIBLE",
}


@dataclass(frozen=True)
class WavInfo:
    """Validated structural & signal metadata of a RIFF/WAVE payload."""

    byte_size: int
    audio_format: int
    format_name: str
    channels: int
    sample_rate: int
    bits_per_sample: int
    byte_rate: int
    block_align: int
    data_offset: int
    data_size: int
    num_frames: int
    duration_seconds: float
    peak_abs: float
    rms: float
    is_all_zero: bool
    sha256: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def has_riff_wave_header(data: bytes) -> bool:
    """Return True if *data* begins with canonical RIFF....WAVE magic bytes."""
    return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE"


def _compute_signal_stats(
    pcm_bytes: bytes,
    audio_format: int,
    bits_per_sample: int,
) -> tuple[float, float, bool]:
    if not pcm_bytes:
        return 0.0, 0.0, True

    if audio_format == 1 and bits_per_sample == 16:
        arr = np.frombuffer(pcm_bytes, dtype="<i2").astype(np.float32) / 32768.0
    elif audio_format == 1 and bits_per_sample == 8:
        arr = (np.frombuffer(pcm_bytes, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    elif audio_format == 1 and bits_per_sample == 32:
        arr = np.frombuffer(pcm_bytes, dtype="<i4").astype(np.float32) / 2147483648.0
    elif audio_format == 1 and bits_per_sample == 24:
        raw = np.frombuffer(pcm_bytes, dtype=np.uint8).reshape(-1, 3)
        signed = (
            raw[:, 0].astype(np.int32)
            | (raw[:, 1].astype(np.int32) << 8)
            | (raw[:, 2].astype(np.int32) << 16)
        )
        signed = np.where(signed & 0x800000, signed - 0x1000000, signed)
        arr = signed.astype(np.float32) / 8388608.0
    elif audio_format == 3 and bits_per_sample == 32:
        arr = np.frombuffer(pcm_bytes, dtype="<f4").astype(np.float32)
    else:
        return 0.0, 0.0, not any(pcm_bytes)

    if arr.size == 0:
        return 0.0, 0.0, True
    peak = float(np.max(np.abs(arr)))
    rms = float(np.sqrt(np.mean(arr * arr)))
    return round(peak, 6), round(rms, 6), peak == 0.0


def validate_wav_bytes(
    data: bytes,
    *,
    allow_all_zero: bool = True,
    min_duration_seconds: float = 0.01,
    max_duration_seconds: float | None = None,
    expected_sample_rate: int | None = None,
    expected_channels: int | None = None,
) -> WavInfo:
    """Strictly parse and validate a RIFF/WAVE byte buffer.

    Detects:
    - Empty / truncated buffers
    - Non-RIFF/WAVE data (e.g., raw headerless PCM, HTML error page, MP3)
    - Missing or corrupt `fmt ` / `data` chunks
    - Double-wrapped WAV (where `data` chunk itself starts with `RIFF....WAVE`)
    - Zero-frame or invalid duration / sample rate / channel configurations
    """
    if not isinstance(data, (bytes, bytearray, memoryview)):
        raise TTSInvalidAudioError(f"Expected bytes-like audio payload, got {type(data).__name__}.")

    raw = bytes(data)
    total_len = len(raw)
    if total_len == 0:
        raise TTSInvalidAudioError("Audio payload is empty (0 bytes).")
    if total_len < _MIN_WAV_BYTES:
        raise TTSInvalidAudioError(
            f"Audio payload is too short to be a valid WAV ({total_len} bytes < {_MIN_WAV_BYTES})."
        )
    if not has_riff_wave_header(raw):
        prefix = raw[:12].hex()
        raise TTSInvalidAudioError(
            f"Invalid WAV header: expected RIFF....WAVE magic bytes, got hex '{prefix}'. "
            "Refusing raw headerless PCM or non-WAV content without explicit conversion."
        )

    riff_size = struct.unpack_from("<I", raw, 4)[0]
    expected_total = riff_size + 8
    # Allow up to 1-byte RIFF padding difference, reject truncation
    if expected_total > total_len + 1:
        raise TTSInvalidAudioError(
            f"Truncated WAV file: RIFF header declares {expected_total} bytes, got {total_len} bytes."
        )

    # Walk RIFF subchunks cleanly (supports LIST, JUNK, fact, bext, etc.)
    pos = 12
    fmt_info: tuple[int, int, int, int, int, int] | None = None
    data_offset: int | None = None
    data_size: int | None = None

    while pos + 8 <= total_len:
        chunk_id = raw[pos : pos + 4]
        chunk_size = struct.unpack_from("<I", raw, pos + 4)[0]
        payload_start = pos + 8
        payload_end = payload_start + chunk_size

        if payload_end > total_len:
            raise TTSInvalidAudioError(
                f"Corrupt WAV chunk {chunk_id!r}: declares {chunk_size} bytes past end of buffer "
                f"(offset={payload_start}, total={total_len})."
            )

        if chunk_id == b"fmt ":
            if chunk_size < 16:
                raise TTSInvalidAudioError(f"Corrupt WAV 'fmt ' chunk: {chunk_size} bytes (< 16).")
            fmt_info = struct.unpack_from("<HHIIHH", raw, payload_start)
            # For WAVE_FORMAT_EXTENSIBLE (0xFFFE), inspect SubFormat GUID first 2 bytes if present
            if fmt_info[0] == 0xFFFE and chunk_size >= 40:
                sub_fmt = struct.unpack_from("<H", raw, payload_start + 24)[0]
                if sub_fmt in (1, 3):
                    fmt_info = (sub_fmt, fmt_info[1], fmt_info[2], fmt_info[3], fmt_info[4], fmt_info[5])
        elif chunk_id == b"data":
            data_offset = payload_start
            data_size = chunk_size
            break

        # RIFF chunks are word-aligned (2 bytes)
        pos = payload_end + (chunk_size & 1)

    if fmt_info is None:
        raise TTSInvalidAudioError("Invalid WAV file: missing 'fmt ' chunk.")
    if data_offset is None or data_size is None:
        raise TTSInvalidAudioError("Invalid WAV file: missing 'data' chunk.")

    audio_format, channels, sample_rate, byte_rate, block_align, bits_per_sample = fmt_info
    if audio_format not in _SUPPORTED_FORMATS:
        raise TTSInvalidAudioError(
            f"Unsupported WAV audio_format code {audio_format} (expected PCM=1 or IEEE_FLOAT=3)."
        )
    if channels not in (1, 2):
        raise TTSInvalidAudioError(f"Unsupported WAV channel count: {channels} (expected 1 or 2).")
    if sample_rate <= 0 or sample_rate > 192000:
        raise TTSInvalidAudioError(f"Invalid WAV sample rate: {sample_rate} Hz.")
    if bits_per_sample not in (8, 16, 24, 32):
        raise TTSInvalidAudioError(f"Unsupported WAV bit depth: {bits_per_sample}-bit.")

    expected_align = channels * (bits_per_sample // 8)
    if block_align != expected_align:
        raise TTSInvalidAudioError(
            f"Inconsistent WAV block_align: header={block_align}, expected={expected_align}."
        )
    if data_size == 0:
        raise TTSInvalidAudioError("Invalid WAV file: 'data' chunk contains 0 audio bytes.")
    if data_size % block_align != 0:
        raise TTSInvalidAudioError(
            f"Corrupt WAV 'data' chunk: size {data_size} is not divisible by block_align {block_align}."
        )

    pcm_payload = raw[data_offset : data_offset + data_size]

    # CRITICAL: Catch double-wrapped WAV (a WAV header prepended around an existing WAV!)
    if has_riff_wave_header(pcm_payload):
        raise TTSInvalidAudioError(
            "Double-wrapped WAV detected: the 'data' chunk itself begins with a RIFF/WAVE header. "
            "Save Gemini 3.8 unary WAV responses directly without adding a second WAV header."
        )

    # Cross-check with Python stdlib `wave` for standard PCM
    if audio_format == 1:
        try:
            with wave.open(io.BytesIO(raw), "rb") as wf:
                wf_frames = wf.getnframes()
                wf_rate = wf.getframerate()
                wf_ch = wf.getnchannels()
                if wf_rate != sample_rate or wf_ch != channels or wf_frames <= 0:
                    raise TTSInvalidAudioError("Stdlib wave cross-check failed header parity.")
        except TTSInvalidAudioError:
            raise
        except Exception as exc:
            raise TTSInvalidAudioError(f"Stdlib wave parser rejected WAV payload: {exc}") from exc

    num_frames = data_size // block_align
    duration = num_frames / float(sample_rate)

    if duration < min_duration_seconds:
        raise TTSInvalidAudioError(
            f"WAV duration too short: {duration:.4f}s (< {min_duration_seconds:.4f}s)."
        )
    if max_duration_seconds is not None and duration > max_duration_seconds:
        raise TTSInvalidAudioError(
            f"WAV duration {duration:.2f}s exceeds configured maximum {max_duration_seconds:.2f}s."
        )
    if expected_sample_rate is not None and sample_rate != expected_sample_rate:
        raise TTSInvalidAudioError(
            f"WAV sample_rate mismatch: got {sample_rate} Hz, expected {expected_sample_rate} Hz."
        )
    if expected_channels is not None and channels != expected_channels:
        raise TTSInvalidAudioError(
            f"WAV channels mismatch: got {channels}, expected {expected_channels}."
        )

    peak, rms, is_all_zero = _compute_signal_stats(pcm_payload, audio_format, bits_per_sample)
    if is_all_zero and not allow_all_zero:
        raise TTSInvalidAudioError("WAV payload contains only digital zero samples (silent audio).")

    return WavInfo(
        byte_size=total_len,
        audio_format=audio_format,
        format_name=_SUPPORTED_FORMATS[audio_format],
        channels=channels,
        sample_rate=sample_rate,
        bits_per_sample=bits_per_sample,
        byte_rate=byte_rate,
        block_align=block_align,
        data_offset=data_offset,
        data_size=data_size,
        num_frames=num_frames,
        duration_seconds=round(duration, 6),
        peak_abs=peak,
        rms=rms,
        is_all_zero=is_all_zero,
        sha256=hashlib.sha256(raw).hexdigest(),
    )


def validate_wav_file(path: str | Path, **kwargs: Any) -> WavInfo:
    """Read and strictly validate a WAV file on disk."""
    p = Path(path)
    if not p.exists():
        raise TTSInvalidAudioError(f"WAV file does not exist: {p}")
    if not p.is_file():
        raise TTSInvalidAudioError(f"WAV path is not a regular file: {p}")
    return validate_wav_bytes(p.read_bytes(), **kwargs)


def save_validated_wav(
    data: bytes,
    dest: str | Path,
    *,
    overwrite: bool = True,
    allow_all_zero: bool = True,
    min_duration_seconds: float = 0.01,
    max_duration_seconds: float | None = None,
) -> WavInfo:
    """Validate WAV bytes and atomically write them verbatim (NO second WAV header)."""
    info = validate_wav_bytes(
        data,
        allow_all_zero=allow_all_zero,
        min_duration_seconds=min_duration_seconds,
        max_duration_seconds=max_duration_seconds,
    )
    target = Path(dest)
    if target.exists() and not overwrite:
        raise FileExistsError(f"Refusing to overwrite existing WAV file: {target}")
    target.parent.mkdir(parents=True, exist_ok=True)

    fd, tmp_name = tempfile.mkstemp(prefix=".wavtmp_", suffix=".tmp", dir=str(target.parent))
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, target)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise
    return info


def create_pcm16_wav_bytes(
    samples: np.ndarray,
    *,
    sample_rate: int = 24000,
    channels: int = 1,
) -> bytes:
    """Encode float32 [-1..1] or int16 numpy samples into valid PCM-16 WAV bytes.

    Intended for local mock/test fixtures (never wrap already-encoded WAV bytes!).
    """
    arr = np.asarray(samples)
    if arr.dtype.kind == "f":
        clipped = np.clip(arr, -1.0, 1.0)
        pcm = (clipped * 32767.0).astype("<i2")
    elif arr.dtype == np.int16:
        pcm = arr.astype("<i2", copy=False)
    else:
        pcm = np.clip(arr, -32768, 32767).astype("<i2")

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


def make_synthetic_tone_wav(
    duration_seconds: float = 1.0,
    *,
    sample_rate: int = 24000,
    frequency_hz: float = 220.0,
    amplitude: float = 0.25,
    channels: int = 1,
) -> bytes:
    """Create a deterministic sine-wave PCM-16 WAV buffer for offline tests."""
    num_frames = max(1, int(round(duration_seconds * sample_rate)))
    t = np.arange(num_frames, dtype=np.float32) / float(sample_rate)
    mono = (amplitude * np.sin(2.0 * np.pi * frequency_hz * t)).astype(np.float32)
    if channels == 2:
        stereo = np.stack([mono, mono], axis=1).reshape(-1)
        return create_pcm16_wav_bytes(stereo, sample_rate=sample_rate, channels=2)
    return create_pcm16_wav_bytes(mono, sample_rate=sample_rate, channels=1)


def decode_wav_to_16k_mono_float32(
    source: str | Path | bytes,
    *,
    target_sample_rate: int = 16000,
) -> tuple[np.ndarray, WavInfo]:
    """Decode WAV via stdlib `wave` to 16 kHz mono float32 in [-1.0, 1.0].

    Bypasses PyAV (`av`) entirely, avoiding faster-whisper 1.2.1 + PyAV 19.x
    `TypeError: open() got an unexpected keyword argument 'metadata_errors'`.
    Does NOT modify the original audio file or alter its duration/pitch.
    """
    raw = bytes(source) if isinstance(source, (bytes, bytearray, memoryview)) else Path(source).read_bytes()
    info = validate_wav_bytes(raw)

    if info.audio_format == 1:
        with wave.open(io.BytesIO(raw), "rb") as wf:
            frames_bytes = wf.readframes(wf.getnframes())
            sampwidth = wf.getsampwidth()
            channels = wf.getnchannels()
            src_rate = wf.getframerate()

        if sampwidth == 2:
            arr = np.frombuffer(frames_bytes, dtype="<i2").astype(np.float32) / 32768.0
        elif sampwidth == 1:
            arr = (np.frombuffer(frames_bytes, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
        elif sampwidth == 4:
            arr = np.frombuffer(frames_bytes, dtype="<i4").astype(np.float32) / 2147483648.0
        elif sampwidth == 3:
            b = np.frombuffer(frames_bytes, dtype=np.uint8).reshape(-1, 3)
            s = b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16)
            s = np.where(s & 0x800000, s - 0x1000000, s)
            arr = s.astype(np.float32) / 8388608.0
        else:
            raise TTSInvalidAudioError(f"Unsupported PCM sample width: {sampwidth} bytes.")
    elif info.audio_format == 3 and info.bits_per_sample == 32:
        pcm_slice = raw[info.data_offset : info.data_offset + info.data_size]
        arr = np.frombuffer(pcm_slice, dtype="<f4").astype(np.float32)
        channels = info.channels
        src_rate = info.sample_rate
    else:
        raise TTSInvalidAudioError(f"Unsupported WAV format for decoding: {info.format_name} {info.bits_per_sample}-bit.")

    if channels > 1:
        arr = arr.reshape(-1, channels).mean(axis=1).astype(np.float32)

    if src_rate != target_sample_rate and arr.size > 0:
        # Preserve exact audio duration during sample-rate conversion (zero time-stretch!)
        try:
            from math import gcd
            from scipy.signal import resample_poly  # type: ignore

            g = gcd(target_sample_rate, src_rate)
            arr = resample_poly(arr, target_sample_rate // g, src_rate // g).astype(np.float32)
        except ImportError:
            target_len = max(1, int(round(arr.size * (target_sample_rate / float(src_rate)))))
            x_old = np.linspace(0.0, 1.0, num=arr.size, endpoint=False)
            x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
            arr = np.interp(x_new, x_old, arr).astype(np.float32)

    return np.ascontiguousarray(arr, dtype=np.float32), info
