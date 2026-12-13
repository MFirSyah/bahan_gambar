"""Original local procedural DSP synthesizer library (100% offline numpy).

Extracted & generalized from `production/ep001_kamar_nomor_tujuh/build_audio_ep001.py`
(without modifying EP001!). Zero network imports, zero third-party samples.
"""

from __future__ import annotations

import hashlib
import math
import subprocess
import wave
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence

import numpy as np

DEFAULT_SR = 48000
PROVENANCE_PROCEDURAL = "original_local_procedural_synthesis"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def write_stereo_wav(path: str | Path, stereo: np.ndarray, sr: int = DEFAULT_SR) -> dict[str, Any]:
    """Write float32 `[-1, 1]` `(N, 2)` array as 16-bit PCM stereo WAV."""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    arr = np.asarray(stereo, dtype=np.float32)
    if arr.ndim == 1:
        arr = np.stack([arr, arr], axis=1)
    clipped = np.clip(arr, -0.999, 0.999)
    pcm = (clipped * 32767.0).astype("<i2")
    with wave.open(str(out), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(int(sr))
        wf.writeframes(pcm.tobytes())
    peak = float(np.max(np.abs(clipped))) if len(clipped) else 0.0
    rms = float(np.sqrt(np.mean(clipped * clipped))) if len(clipped) else 0.0
    return {
        "file": str(out).replace("\\", "/"),
        "filename": out.name,
        "duration_s": round(len(clipped) / float(sr), 3),
        "sample_rate_hz": int(sr),
        "channels": 2,
        "bits_per_sample": 16,
        "peak_dbfs": round(20.0 * math.log10(max(peak, 1e-9)), 2),
        "rms_dbfs": round(20.0 * math.log10(max(rms, 1e-9)), 2),
        "sha256": sha256_file(out),
        "origin": PROVENANCE_PROCEDURAL,
    }


def read_stereo_wav(path: str | Path, *, target_sr: int = DEFAULT_SR) -> np.ndarray:
    """Read PCM WAV (16/24/32-bit, mono or stereo) as float32 `(N, 2)` at `target_sr`."""
    p = Path(path)
    with wave.open(str(p), "rb") as wf:
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        sr = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)

    if sw == 2:
        data = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    elif sw == 4:
        data = np.frombuffer(raw, dtype="<i4").astype(np.float32) / 2147483648.0
    elif sw == 1:
        data = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    else:
        raise ValueError(f"Unsupported WAV sample width {sw} bytes in {p}")

    if ch == 1:
        stereo = np.stack([data, data], axis=1)
    else:
        stereo = data.reshape(-1, ch)[:, :2]

    if sr != target_sr and len(stereo) > 1:
        new_n = max(1, int(round(len(stereo) * (float(target_sr) / float(sr)))))
        x_old = np.linspace(0.0, 1.0, len(stereo), dtype=np.float64)
        x_new = np.linspace(0.0, 1.0, new_n, dtype=np.float64)
        L = np.interp(x_new, x_old, stereo[:, 0]).astype(np.float32)
        R = np.interp(x_new, x_old, stereo[:, 1]).astype(np.float32)
        stereo = np.stack([L, R], axis=1)

    return stereo.astype(np.float32)


def fft_bandpass(
    x: np.ndarray,
    low_hz: float | None,
    high_hz: float | None,
    *,
    sr: int = DEFAULT_SR,
    order: float = 2.0,
) -> np.ndarray:
    """Smooth zero-phase Butterworth-like frequency-domain filter (mono or stereo)."""
    arr = np.asarray(x, dtype=np.float32)
    if arr.size == 0:
        return arr.copy()
    if arr.ndim == 2:
        return np.stack(
            [fft_bandpass(arr[:, ch], low_hz, high_hz, sr=sr, order=order) for ch in range(arr.shape[1])],
            axis=1,
        ).astype(np.float32)
    n = len(arr)
    nfft = 1 << (n - 1).bit_length()
    spec = np.fft.rfft(arr, n=nfft)
    freqs = np.fft.rfftfreq(nfft, 1.0 / sr)
    gain = np.ones_like(freqs, dtype=np.float64)
    if low_hz is not None and low_hz > 0:
        f_safe = np.maximum(freqs, 1e-3)
        gain *= 1.0 / np.sqrt(1.0 + (low_hz / f_safe) ** (2.0 * order))
        gain[0] = 0.0
    if high_hz is not None and high_hz > 0:
        gain *= 1.0 / np.sqrt(1.0 + (freqs / high_hz) ** (2.0 * order))
    return np.fft.irfft(spec * gain, n=nfft)[:n].astype(np.float32)


def apply_peaking_eq_fft(
    x: np.ndarray,
    center_hz: float,
    q: float,
    gain_db: float,
    *,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Zero-phase parametric peaking EQ bell (used for BGM vocal-pocket carving)."""
    arr = np.asarray(x, dtype=np.float32)
    if arr.size == 0 or abs(gain_db) < 1e-3:
        return arr.copy()
    if arr.ndim == 2:
        return np.stack(
            [apply_peaking_eq_fft(arr[:, ch], center_hz, q, gain_db, sr=sr) for ch in range(arr.shape[1])],
            axis=1,
        ).astype(np.float32)
    n = len(arr)
    nfft = 1 << (n - 1).bit_length()
    spec = np.fft.rfft(arr, n=nfft)
    freqs = np.fft.rfftfreq(nfft, 1.0 / sr)
    bw = max(center_hz / max(q, 0.2), 1.0)
    bell = np.exp(-0.5 * ((freqs - center_hz) / (0.5 * bw)) ** 2)
    gain_lin = 10.0 ** ((gain_db * bell) / 20.0)
    return np.fft.irfft(spec * gain_lin, n=nfft)[:n].astype(np.float32)


def apply_micro_fade(stereo: np.ndarray, fade_ms: float = 40.0, *, sr: int = DEFAULT_SR) -> np.ndarray:
    """Apply symmetric micro fade-in/out to prevent click/pop on spot SFX."""
    out = np.asarray(stereo, dtype=np.float32).copy()
    if out.size == 0 or fade_ms <= 0:
        return out
    n_fade = min(len(out) // 2, max(1, int(round((fade_ms / 1000.0) * sr))))
    if n_fade <= 1:
        return out
    fi = np.linspace(0.0, 1.0, n_fade, dtype=np.float32)
    fo = np.linspace(1.0, 0.0, n_fade, dtype=np.float32)
    if out.ndim == 2:
        out[:n_fade] *= fi[:, None]
        out[-n_fade:] *= fo[:, None]
    else:
        out[:n_fade] *= fi
        out[-n_fade:] *= fo
    return out


def apply_fade_in_out(
    stereo: np.ndarray,
    fade_in_s: float = 0.0,
    fade_out_s: float = 0.0,
    *,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Apply smooth raised-cosine fade-in / fade-out envelope."""
    out = np.asarray(stereo, dtype=np.float32).copy()
    n = len(out)
    if n == 0:
        return out
    if fade_in_s > 0:
        fi_n = min(n, max(1, int(round(fade_in_s * sr))))
        u = np.linspace(0.0, 1.0, fi_n, dtype=np.float32)
        env = 0.5 - 0.5 * np.cos(math.pi * u)
        out[:fi_n] *= env[:, None] if out.ndim == 2 else env
    if fade_out_s > 0:
        fo_n = min(n, max(1, int(round(fade_out_s * sr))))
        u = np.linspace(0.0, 1.0, fo_n, dtype=np.float32)
        env = 0.5 + 0.5 * np.cos(math.pi * u)
        out[-fo_n:] *= env[:, None] if out.ndim == 2 else env
    return out


def apply_volume_automation(
    n_samples: int,
    points: Sequence[Mapping[str, Any]],
    *,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Build piecewise-linear gain envelope `(n_samples,)` from automation keyframes.

    Each keyframe supports `{"t_sec": float, "gain_db": float}` or `{"t_sec": float, "gain": float}`.
    """
    if not points or n_samples <= 0:
        return np.ones(max(0, n_samples), dtype=np.float32)
    sorted_pts = sorted(points, key=lambda p: float(p.get("t_sec", 0.0)))
    xs: list[float] = []
    ys: list[float] = []
    for p in sorted_pts:
        t_s = float(p.get("t_sec", 0.0))
        if "gain_db" in p and p["gain_db"] is not None:
            g = 10.0 ** (float(p["gain_db"]) / 20.0)
        else:
            g = max(0.0, float(p.get("gain", 1.0)))
        xs.append(t_s)
        ys.append(g)
    t_grid = np.arange(n_samples, dtype=np.float64) / float(sr)
    return np.interp(t_grid, np.asarray(xs, dtype=np.float64), np.asarray(ys, dtype=np.float64)).astype(np.float32)


def apply_silence_drop(
    n_samples: int,
    start_s: float,
    end_s: float,
    *,
    ramp_out_ms: float = 120.0,
    ramp_in_ms: float = 180.0,
    depth: float = 0.96,
    min_ramp_ms: float = 50.0,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Return smooth multiplicative envelope dipping bed during intentional silence drop."""
    if n_samples <= 0 or end_s <= start_s:
        return np.ones(max(0, n_samples), dtype=np.float32)
    ro = max(min_ramp_ms, float(ramp_out_ms)) / 1000.0
    ri = max(min_ramp_ms, float(ramp_in_ms)) / 1000.0
    d = max(0.0, min(1.0, float(depth)))
    t = np.arange(n_samples, dtype=np.float32) / float(sr)

    def _smooth(a: float, b: float) -> np.ndarray:
        u = np.clip((t - a) / max(b - a, 1e-4), 0.0, 1.0)
        return u * u * (3.0 - 2.0 * u)

    drop = _smooth(start_s - 0.5 * ro, start_s + 0.5 * ro) * (
        1.0 - _smooth(end_s - 0.5 * ri, end_s + 0.5 * ri)
    )
    return (1.0 - d * drop).astype(np.float32)


def add_corridor_reverb(
    mono: np.ndarray,
    *,
    wetness: float = 0.35,
    decay: float = 0.62,
    tail_s: float = 1.35,
    seed: int = 7,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Multi-tap stereo early-reflections + diffused plaster hallway tail."""
    rng = np.random.default_rng(seed)
    tail_len = max(1, int(round(tail_s * sr)))
    out = np.zeros((len(mono) + tail_len, 2), dtype=np.float32)
    out[: len(mono), 0] += mono
    out[: len(mono), 1] += mono

    taps = [
        (0.011, 0.36, -0.35),
        (0.019, 0.30, 0.38),
        (0.031, 0.24, -0.25),
        (0.047, 0.19, 0.28),
        (0.068, 0.15, -0.18),
        (0.094, 0.12, 0.22),
        (0.132, 0.09, -0.15),
        (0.181, 0.07, 0.16),
    ]
    for delay_s, amp, pan in taps:
        d = int(delay_s * sr)
        if d + len(mono) <= len(out):
            gL = amp * wetness * (1.0 - 0.5 * max(0.0, pan))
            gR = amp * wetness * (1.0 - 0.5 * max(0.0, -pan))
            out[d : d + len(mono), 0] += mono * gL
            out[d : d + len(mono), 1] += mono * gR

    ir_t = np.arange(tail_len, dtype=np.float32) / float(sr)
    env = np.exp(-ir_t / (0.28 * decay + 0.12))
    ir_l = fft_bandpass(rng.standard_normal(tail_len).astype(np.float32) * env, 110, 1900, sr=sr, order=1.6)
    ir_r = fft_bandpass(rng.standard_normal(tail_len).astype(np.float32) * env, 110, 1900, sr=sr, order=1.6)
    nfft = 1 << (len(out) - 1).bit_length()
    m_spec = np.fft.rfft(mono, n=nfft)
    tl = np.fft.irfft(m_spec * np.fft.rfft(ir_l, n=nfft), n=nfft)[: len(out)]
    tr = np.fft.irfft(m_spec * np.fft.rfft(ir_r, n=nfft), n=nfft)[: len(out)]
    norm = max(float(np.max(np.abs(ir_l))), 1e-6) * 28.0
    out[:, 0] += (tl / norm).astype(np.float32) * wetness * 0.55
    out[:, 1] += (tr / norm).astype(np.float32) * wetness * 0.55
    return out


def mix_at(
    dest: np.ndarray,
    src: np.ndarray,
    t_sec: float,
    *,
    gain: float = 1.0,
    pan: float = 0.0,
    sr: int = DEFAULT_SR,
) -> None:
    """Equal-power pan & mix stereo `src` into `dest` at absolute timestamp `t_sec`."""
    idx = int(round(t_sec * sr))
    if idx >= len(dest):
        return
    end = min(len(dest), idx + len(src))
    if end <= 0:
        return
    s0 = max(0, -idx)
    d0 = max(0, idx)
    seg = src[s0 : s0 + (end - d0)]
    pan_c = max(-1.0, min(1.0, float(pan)))
    gL = gain * math.cos((pan_c + 1.0) * math.pi * 0.25) * math.sqrt(2.0)
    gR = gain * math.sin((pan_c + 1.0) * math.pi * 0.25) * math.sqrt(2.0)
    dest[d0:end, 0] += seg[:, 0] * gL
    dest[d0:end, 1] += seg[:, 1] * gR


def compute_sidechain_duck(
    voice_stereo: np.ndarray,
    *,
    attack_ms: float = 40.0,
    release_ms: float = 380.0,
    threshold_linear: float = 0.022,
    max_dip_db: float = -4.0,
    pause_lift_db: float = 0.0,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Smooth speech-follower gain envelope for gentle BGM/drone ducking during narration.

    When `pause_lift_db > 0`, gently lifts the BGM gain during narration pauses while
    dipping by `max_dip_db` during active speech so the score breathes cinematically.
    """
    n = len(voice_stereo)
    if n == 0:
        return np.ones(0, dtype=np.float32)
    mono = np.abs(0.5 * (voice_stereo[:, 0] + voice_stereo[:, 1]))
    grid_hz = 200.0
    hop = max(1, int(round(sr / grid_hz)))
    pad = (-len(mono)) % hop
    frames = np.pad(mono, (0, pad)).reshape(-1, hop)
    rms_200 = np.sqrt(np.mean(frames * frames, axis=1))

    att_c = math.exp(-1.0 / max(1.0, (attack_ms / 1000.0) * grid_hz))
    rel_c = math.exp(-1.0 / max(1.0, (release_ms / 1000.0) * grid_hz))
    env = np.zeros_like(rms_200)
    cur = 0.0
    for i, v in enumerate(rms_200):
        c = att_c if v > cur else rel_c
        cur = c * cur + (1.0 - c) * float(v)
        env[i] = cur

    span = max(0.02, threshold_linear * 2.2)
    activity = np.clip((env - threshold_linear) / span, 0.0, 1.0)
    gain_db = activity * float(max_dip_db) + (1.0 - activity) * float(max(0.0, pause_lift_db))
    gain_200 = (10.0 ** (gain_db / 20.0)).astype(np.float32)
    x_old = np.linspace(0.0, 1.0, len(gain_200), dtype=np.float32)
    x_new = np.linspace(0.0, 1.0, n, dtype=np.float32)
    return np.interp(x_new, x_old, gain_200).astype(np.float32)


def _apply_itu_k_weighting_fft(mono: np.ndarray, *, sr: int = DEFAULT_SR) -> np.ndarray:
    """Frequency-domain ITU-R BS.1770-4 K-weighting (head shelf +4 dB + RLB 38 Hz HPF)."""
    n = len(mono)
    if n == 0:
        return mono.astype(np.float32)
    nfft = 1 << (n - 1).bit_length()
    spec = np.fft.rfft(mono.astype(np.float32), n=nfft)
    freqs = np.fft.rfftfreq(nfft, 1.0 / float(sr))
    f_safe = np.maximum(freqs, 1e-3)
    # Stage 1: +4 dB high-shelf above ~1681 Hz
    shelf_db = 4.0 / (1.0 + (1681.97 / f_safe) ** 2.0)
    shelf_lin = 10.0 ** (shelf_db / 20.0)
    # Stage 2: 2nd-order RLB high-pass at ~38.135 Hz
    rlb = 1.0 / np.sqrt(1.0 + (38.135 / f_safe) ** 4.0)
    h = shelf_lin * rlb
    h[0] = 0.0
    return np.fft.irfft(spec * h, n=nfft)[:n].astype(np.float32)


def compute_k_weighted_lufs_numpy(stereo: np.ndarray, *, sr: int = DEFAULT_SR) -> dict[str, Any]:
    """Pure-NumPy ITU-R BS.1770 K-weighted integrated loudness (accurate for low-bass & full-range beds)."""
    arr = np.asarray(stereo, dtype=np.float32)
    if arr.size == 0:
        return {"integrated_lufs": -70.0, "lra_lu": 0.0, "true_peak_dbtp": -99.0, "method": "numpy_k_weighted_lufs"}
    if arr.ndim == 1:
        arr = np.stack([arr, arr], axis=1)
    peak = float(np.max(np.abs(arr)))
    if peak < 1e-7:
        return {"integrated_lufs": -70.0, "lra_lu": 0.0, "true_peak_dbtp": -99.0, "method": "numpy_k_weighted_lufs"}

    kw_l = _apply_itu_k_weighting_fft(arr[:, 0], sr=sr)
    kw_r = _apply_itu_k_weighting_fft(arr[:, 1], sr=sr)
    win = max(1, int(round(0.4 * sr)))
    hop = max(1, int(round(0.1 * sr)))
    energies: list[float] = []
    if len(kw_l) <= win:
        energies.append(float(np.mean(kw_l * kw_l) + np.mean(kw_r * kw_r)))
    else:
        for i in range(0, len(kw_l) - win + 1, hop):
            e = float(np.mean(kw_l[i : i + win] ** 2) + np.mean(kw_r[i : i + win] ** 2))
            energies.append(e)
    arr_e = np.asarray(energies, dtype=np.float64)
    # Absolute gate at -70 LUFS
    abs_thr = 10.0 ** ((-70.0 + 0.691) / 10.0)
    above_abs = arr_e[arr_e > abs_thr]
    if len(above_abs) == 0:
        lufs = -70.0
    else:
        ungated = -0.691 + 10.0 * math.log10(float(np.mean(above_abs)))
        rel_thr = 10.0 ** ((ungated - 10.0 + 0.691) / 10.0)
        gated = above_abs[above_abs > rel_thr]
        mean_e = float(np.mean(gated)) if len(gated) > 0 else float(np.mean(above_abs))
        lufs = -0.691 + 10.0 * math.log10(max(mean_e, 1e-12))
    return {
        "integrated_lufs": round(float(lufs), 2),
        "lra_lu": 0.0,
        "true_peak_dbtp": round(20.0 * math.log10(max(peak, 1e-7)), 2),
        "method": "numpy_k_weighted_lufs",
    }


def analyze_spectral_bands(stereo: np.ndarray, *, sr: int = DEFAULT_SR) -> dict[str, float]:
    """Compute spectral energy distribution (%) including phone-speaker audible mid-band (250–4000 Hz)."""
    arr = np.asarray(stereo, dtype=np.float32)
    if arr.size == 0:
        return {
            "sub_lt_100hz_pct": 0.0,
            "low_100_250hz_pct": 0.0,
            "mid_250_1000hz_pct": 0.0,
            "upper_mid_1k_4khz_pct": 0.0,
            "high_gt_4khz_pct": 0.0,
            "audible_mid_250_4000_pct": 0.0,
        }
    mono = 0.5 * (arr[:, 0] + arr[:, 1]) if arr.ndim == 2 else arr
    spec = np.abs(np.fft.rfft(mono)) ** 2
    freqs = np.fft.rfftfreq(len(mono), 1.0 / float(sr))
    tot = float(np.sum(spec))
    if tot <= 1e-12:
        return {
            "sub_lt_100hz_pct": 0.0,
            "low_100_250hz_pct": 0.0,
            "mid_250_1000hz_pct": 0.0,
            "upper_mid_1k_4khz_pct": 0.0,
            "high_gt_4khz_pct": 0.0,
            "audible_mid_250_4000_pct": 0.0,
        }
    b_sub = 100.0 * float(np.sum(spec[freqs < 100.0])) / tot
    b_low = 100.0 * float(np.sum(spec[(freqs >= 100.0) & (freqs < 250.0)])) / tot
    b_mid = 100.0 * float(np.sum(spec[(freqs >= 250.0) & (freqs < 1000.0)])) / tot
    b_umid = 100.0 * float(np.sum(spec[(freqs >= 1000.0) & (freqs < 4000.0)])) / tot
    b_high = 100.0 * float(np.sum(spec[freqs >= 4000.0])) / tot
    return {
        "sub_lt_100hz_pct": round(b_sub, 1),
        "low_100_250hz_pct": round(b_low, 1),
        "mid_250_1000hz_pct": round(b_mid, 1),
        "upper_mid_1k_4khz_pct": round(b_umid, 1),
        "high_gt_4khz_pct": round(b_high, 1),
        "audible_mid_250_4000_pct": round(b_mid + b_umid, 1),
    }


def estimate_lufs_numpy(stereo: np.ndarray) -> dict[str, float]:
    """Fast pure-numpy RMS/peak approximation (fallback when ffmpeg ebur128 disabled)."""
    arr = np.asarray(stereo, dtype=np.float32)
    if arr.size == 0:
        return {"integrated_lufs": -70.0, "lra_lu": 0.0, "true_peak_dbtp": -99.0, "method": "numpy_rms_approx"}
    rms = float(np.sqrt(np.mean(arr * arr)))
    peak = float(np.max(np.abs(arr)))
    lufs_est = round(20.0 * math.log10(max(rms, 1e-7)) - 0.691, 2)
    peak_db = round(20.0 * math.log10(max(peak, 1e-7)), 2)
    return {
        "integrated_lufs": lufs_est,
        "lra_lu": 0.0,
        "true_peak_dbtp": peak_db,
        "method": "numpy_rms_approx",
    }


def measure_lufs(wav_path: str | Path, *, use_ffmpeg: bool = True) -> dict[str, Any]:
    """Measure integrated LUFS, LRA, and True Peak via FFmpeg `ebur128`."""
    p = Path(wav_path)
    if not use_ffmpeg:
        return estimate_lufs_numpy(read_stereo_wav(p))
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(p), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=True,
    )
    txt = proc.stderr
    tail = txt[txt.rfind("Summary:") :]
    res: dict[str, Any] = {"method": "ffmpeg_ebur128"}
    for line in tail.splitlines():
        s = line.strip()
        if s.startswith("I:"):
            res["integrated_lufs"] = float(s.split()[1])
        elif s.startswith("LRA:"):
            res["lra_lu"] = float(s.split()[1])
        elif s.startswith("Peak:"):
            res["true_peak_dbtp"] = float(s.split()[1])
    if "integrated_lufs" not in res:
        return estimate_lufs_numpy(read_stereo_wav(p))
    return res


def resample_narration_immutable(
    raw_wav_path: str | Path,
    master_wav_path: str | Path,
    *,
    sample_rate_hz: int = DEFAULT_SR,
    highpass_hz: float = 65.0,
    use_ffmpeg: bool = True,
) -> tuple[str, str]:
    """Non-destructively resample raw TTS narration -> stereo 48 kHz + gentle HPF.

    ZERO time-stretch, ZERO pitch-shift, ZERO mutation of `raw_wav_path`.
    Returns `(raw_sha256_verified, master_sha256)`.
    """
    raw_p = Path(raw_wav_path)
    master_p = Path(master_wav_path)
    master_p.parent.mkdir(parents=True, exist_ok=True)
    raw_hash_before = sha256_file(raw_p)

    if use_ffmpeg:
        af_parts: list[str] = []
        if highpass_hz and highpass_hz > 0:
            af_parts.append(f"highpass=f={float(highpass_hz):.1f}:p=2")
        af_parts.append(f"aresample={int(sample_rate_hz)}:resampler=soxr")
        af_parts.append("aformat=sample_fmts=s16:channel_layouts=stereo")
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(raw_p),
                "-af",
                ",".join(af_parts),
                "-c:a",
                "pcm_s16le",
                str(master_p),
            ],
            check=True,
        )
    else:
        arr = read_stereo_wav(raw_p, target_sr=sample_rate_hz)
        if highpass_hz and highpass_hz > 0:
            arr = fft_bandpass(arr, highpass_hz, None, sr=sample_rate_hz, order=2.0)
        write_stereo_wav(master_p, arr, sr=sample_rate_hz)

    raw_hash_after = sha256_file(raw_p)
    if raw_hash_before != raw_hash_after:
        raise RuntimeError(f"Immutability violation: {raw_p} changed during resampling!")
    return raw_hash_after, sha256_file(master_p)


# ---------------------------------------------------------------------------
# Parameterized Original Procedural Sound Generators (Beds & Spot SFX/Foley)
# ---------------------------------------------------------------------------

def _smooth_seg(t: np.ndarray, t0: float, t1: float) -> np.ndarray:
    u = np.clip((t - t0) / max(t1 - t0, 1e-4), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def synth_night_room_tone(
    *,
    duration_s: float = 10.0,
    sr: int = DEFAULT_SR,
    low_hz: float = 75.0,
    high_hz: float = 1150.0,
    hum_hz: float = 100.0,
    hum_amp: float = 0.025,
    seed: int = 101,
) -> np.ndarray:
    n = max(1, int(round(duration_s * sr)))
    rng = np.random.default_rng(seed)
    t = np.arange(n, dtype=np.float32) / float(sr)
    l = fft_bandpass(rng.standard_normal(n).astype(np.float32), low_hz, high_hz, sr=sr, order=1.5)
    r = fft_bandpass(rng.standard_normal(n).astype(np.float32), low_hz, high_hz, sr=sr, order=1.5)
    mid = 0.55 * (l + r)
    L = mid + 0.35 * (l - r)
    R = mid - 0.35 * (l - r)
    drift_l = 0.86 + 0.14 * np.sin(2 * math.pi * 0.067 * t + 0.4)
    drift_r = 0.86 + 0.14 * np.sin(2 * math.pi * 0.079 * t + 1.9)
    hum = hum_amp * np.sin(2 * math.pi * hum_hz * t) if hum_hz > 0 else 0.0
    stereo = np.stack([L * drift_l + hum, R * drift_r + hum], axis=1).astype(np.float32)
    rms = float(np.sqrt(np.mean(stereo * stereo)))
    stereo = stereo / max(rms, 1e-6) * 0.05
    return apply_fade_in_out(stereo, min(0.15, duration_s * 0.1), min(0.60, duration_s * 0.15), sr=sr)


def synth_ambient_drone(
    *,
    duration_s: float = 10.0,
    sr: int = DEFAULT_SR,
    root_hz: float = 73.42,  # D2
    mood: str = "dark_minor",  # dark_minor | cold_mystery | folklore_mist | documentary_pulse
    lowpass_hz: float = 560.0,
    highpass_hz: float = 42.0,
    tension_start_ratio: float = 0.62,
    tension_peak_ratio: float = 0.88,
    seed: int = 202,
) -> np.ndarray:
    n = max(1, int(round(duration_s * sr)))
    rng = np.random.default_rng(seed)
    t = np.arange(n, dtype=np.float32) / float(sr)

    def _layer(f_base: float, detune: float, lfo: float, ph0: float) -> tuple[np.ndarray, np.ndarray]:
        vib = 0.18 * np.sin(2 * math.pi * lfo * t + ph0)
        pL = 2 * math.pi * np.cumsum(f_base - detune + vib) / float(sr)
        pR = 2 * math.pi * np.cumsum(f_base + detune - vib) / float(sr)
        sL = np.sin(pL) + 0.24 * np.sin(2 * pL + 0.3) + 0.08 * np.sin(3 * pL)
        sR = np.sin(pR) + 0.24 * np.sin(2 * pR - 0.3) + 0.08 * np.sin(3 * pR)
        return sL.astype(np.float32), sR.astype(np.float32)

    mood_intervals = {
        "dark_minor": (0.5, 1.0, 1.498, 1.189, 1.059),      # sub, root, 5th, m3, m2 tension
        "cold_mystery": (0.5, 1.0, 1.498, 1.335, 1.414),    # sub, root, 5th, 4th, tritone
        "folklore_mist": (0.5, 1.0, 1.498, 1.122, 1.587),   # pelog-ish hollow color
        "documentary_pulse": (0.5, 1.0, 1.498, 1.260, 1.0), # grounded pedal
    }
    i_sub, i_root, i_5, i_col, i_ten = mood_intervals.get(mood, mood_intervals["dark_minor"])

    sL, sR = _layer(root_hz * i_sub, 0.04, 0.05, 0.0)
    rL, rR = _layer(root_hz * i_root, 0.14, 0.08, 1.1)
    fL, fR = _layer(root_hz * i_5, 0.19, 0.06, 2.3)
    cL, cR = _layer(root_hz * i_col, 0.16, 0.09, 0.7)
    tL, tR = _layer(root_hz * i_ten, 0.21, 0.11, 3.1)

    airL = fft_bandpass(rng.standard_normal(n).astype(np.float32), 140, 480, sr=sr, order=2.0) * 1.3
    airR = fft_bandpass(rng.standard_normal(n).astype(np.float32), 140, 480, sr=sr, order=2.0) * 1.3

    ten_t0 = duration_s * max(0.0, min(0.95, tension_start_ratio))
    ten_t1 = duration_s * max(tension_start_ratio + 0.02, min(0.99, tension_peak_ratio))
    ten_env = 0.06 + 0.42 * _smooth_seg(t, ten_t0, ten_t1)
    col_env = 0.22 + 0.25 * _smooth_seg(t, duration_s * 0.2, duration_s * 0.5)

    L = 0.34 * sL + 0.48 * rL + 0.26 * fL + col_env * cL + ten_env * tL + 0.16 * airL
    R = 0.34 * sR + 0.48 * rR + 0.26 * fR + col_env * cR + ten_env * tR + 0.16 * airR

    if mood == "documentary_pulse":
        pulse = 0.88 + 0.12 * np.sin(2 * math.pi * 0.65 * t)
        L *= pulse
        R *= pulse

    L = fft_bandpass(L, highpass_hz, lowpass_hz, sr=sr, order=1.8)
    R = fft_bandpass(R, highpass_hz, lowpass_hz, sr=sr, order=1.8)
    arc = 0.78 + 0.12 * np.sin(2 * math.pi * 0.045 * t)
    stereo = np.stack([L * arc, R * arc], axis=1).astype(np.float32)
    rms = float(np.sqrt(np.mean(stereo * stereo)))
    stereo = stereo / max(rms, 1e-6) * 0.12
    return apply_fade_in_out(stereo, min(0.45, duration_s * 0.1), min(1.2, duration_s * 0.15), sr=sr)


def synth_rain_ambience(
    *,
    duration_s: float = 10.0,
    sr: int = DEFAULT_SR,
    intensity: float = 0.7,
    indoor_muffled: bool = True,
    seed: int = 211,
) -> np.ndarray:
    n = max(1, int(round(duration_s * sr)))
    rng = np.random.default_rng(seed)
    t = np.arange(n, dtype=np.float32) / float(sr)
    hi = 1850.0 if indoor_muffled else 5400.0
    lo = 140.0 if indoor_muffled else 260.0
    nL = fft_bandpass(rng.standard_normal(n).astype(np.float32), lo, hi, sr=sr, order=1.6)
    nR = fft_bandpass(rng.standard_normal(n).astype(np.float32), lo, hi, sr=sr, order=1.6)
    gust = 0.82 + 0.18 * np.sin(2 * math.pi * 0.09 * t + 0.5) * np.cos(2 * math.pi * 0.04 * t)
    stereo = np.stack([nL * gust, nR * gust], axis=1).astype(np.float32)
    rms = float(np.sqrt(np.mean(stereo * stereo)))
    stereo = stereo / max(rms, 1e-6) * (0.04 + 0.05 * max(0.1, min(1.0, intensity)))
    return apply_fade_in_out(stereo, min(0.35, duration_s * 0.1), min(0.8, duration_s * 0.15), sr=sr)


def synth_wind_corridor(
    *,
    duration_s: float = 10.0,
    sr: int = DEFAULT_SR,
    seed: int = 217,
) -> np.ndarray:
    n = max(1, int(round(duration_s * sr)))
    rng = np.random.default_rng(seed)
    t = np.arange(n, dtype=np.float32) / float(sr)
    wL = fft_bandpass(rng.standard_normal(n).astype(np.float32), 110, 520, sr=sr, order=2.5)
    wR = fft_bandpass(rng.standard_normal(n).astype(np.float32), 125, 560, sr=sr, order=2.5)
    swellL = 0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * t)
    swellR = 0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * t + 0.9)
    stereo = np.stack([wL * swellL, wR * swellR], axis=1).astype(np.float32)
    rms = float(np.sqrt(np.mean(stereo * stereo)))
    stereo = stereo / max(rms, 1e-6) * 0.06
    return apply_fade_in_out(stereo, min(0.4, duration_s * 0.1), min(0.8, duration_s * 0.15), sr=sr)


def synth_single_wood_knock(
    *,
    pitch_mult: float = 1.0,
    brightness: float = 1.0,
    heaviness: float = 1.0,
    seed: int = 1,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.42 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    modes = [
        (96.0 * pitch_mult, 0.55 * heaviness, 0.088),
        (148.0 * pitch_mult, 0.85, 0.072),
        (214.0 * pitch_mult, 0.62, 0.052),
        (312.0 * pitch_mult, 0.42 * brightness, 0.036),
        (468.0 * pitch_mult, 0.24 * brightness, 0.022),
        (720.0 * pitch_mult, 0.12 * brightness, 0.013),
    ]
    sig = np.zeros(n, dtype=np.float32)
    attack = 1.0 - np.exp(-t / 0.0018)
    for freq, amp, dec in modes:
        f_inst = freq * (1.0 + 0.14 * np.exp(-t / 0.008))
        phase = 2.0 * math.pi * np.cumsum(f_inst) / float(sr)
        sig += amp * attack * np.exp(-t / dec) * np.sin(phase)
    noise = rng.standard_normal(n).astype(np.float32)
    knuckle = fft_bandpass(noise, 180, 1600 * brightness, sr=sr, order=1.8)
    sig += knuckle * np.exp(-t / 0.0085) * attack * 0.72
    sig = np.tanh(sig * 1.15)
    fade_n = int(0.04 * sr)
    sig[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)
    pk = float(np.max(np.abs(sig)))
    return (sig / max(pk, 1e-6)).astype(np.float32)


def synth_wood_knock_3x(
    *,
    spacing: Sequence[float] = (0.36, 0.37),
    pitch_mult: float = 1.0,
    brightness: float = 1.0,
    heaviness: float = 1.0,
    wetness: float = 0.42,
    lowpass_hz: float | None = None,
    seed: int = 10,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    s0, s1 = float(spacing[0]), float(spacing[1])
    offsets = [0.0, s0, s0 + s1]
    vels = [0.88, 1.0, 0.93]
    pitches = [0.98, 1.01, 0.96]
    total = int((offsets[-1] + 0.5) * sr)
    mono = np.zeros(total, dtype=np.float32)
    for i, (off, vel, pm) in enumerate(zip(offsets, vels, pitches)):
        k = synth_single_wood_knock(
            pitch_mult=pitch_mult * pm,
            brightness=brightness,
            heaviness=heaviness,
            seed=seed + i * 17,
            sr=sr,
        )
        i0 = int(off * sr)
        mono[i0 : i0 + len(k)] += k * vel
    if lowpass_hz is not None:
        mono = fft_bandpass(mono, 50, lowpass_hz, sr=sr, order=1.8)
    st = add_corridor_reverb(mono, wetness=wetness, decay=0.85, seed=seed + 99, sr=sr)
    pk = float(np.max(np.abs(st)))
    return (st / max(pk, 1e-6) * 0.88).astype(np.float32)


def synth_clock_tick(*, is_tick: bool = True, seed: int = 71, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.18 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    f1 = 2150.0 if is_tick else 1680.0
    f2 = 760.0 if is_tick else 620.0
    imp = (
        np.exp(-t / 0.0045) * np.sin(2 * math.pi * f1 * t)
        + 0.55 * np.exp(-t / 0.009) * np.sin(2 * math.pi * f2 * t)
        + 0.35 * np.exp(-t / 0.0025) * rng.standard_normal(n).astype(np.float32)
    )
    imp = fft_bandpass(imp, 300, 3800, sr=sr, order=1.5)
    st = add_corridor_reverb(imp, wetness=0.22, decay=0.35, seed=seed + 5, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.65).astype(np.float32)


def synth_key_jingle(*, seed: int = 303, sr: int = DEFAULT_SR) -> np.ndarray:
    n = int(0.55 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    clink = np.zeros(n, dtype=np.float32)
    for off, amp, fm in [(0.0, 0.7, 1.0), (0.09, 0.45, 1.12), (0.19, 0.32, 0.94)]:
        u = np.maximum(0.0, t - off)
        mask = (t >= off).astype(np.float32)
        for f, d, a in [(2950, 0.045, 0.5), (4380, 0.032, 0.4), (6120, 0.02, 0.25)]:
            clink += mask * amp * a * np.exp(-u / d) * np.sin(2 * math.pi * f * fm * u)
    clink = fft_bandpass(clink, 900, 6800, sr=sr, order=1.4)
    st = add_corridor_reverb(clink, wetness=0.25, decay=0.4, seed=seed + 1, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.85).astype(np.float32)


def synth_lock_turn(*, seed: int = 305, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.45 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    lk = np.zeros(n, dtype=np.float32)
    for off, f, a in [(0.0, 1280, 0.8), (0.085, 860, 1.0), (0.15, 520, 0.65)]:
        u = np.maximum(0.0, t - off)
        m = (t >= off).astype(np.float32)
        lk += m * a * np.exp(-u / 0.011) * (
            np.sin(2 * math.pi * f * u) + 0.5 * rng.standard_normal(n).astype(np.float32)
        )
    lk = fft_bandpass(lk, 180, 3600, sr=sr, order=1.6)
    st = add_corridor_reverb(lk, wetness=0.28, decay=0.45, seed=seed + 1, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.85).astype(np.float32)


def synth_door_creak(*, duration_s: float = 1.12, seed: int = 404, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    rate = (
        68.0
        - 24.0 * np.sin(math.pi * t / duration_s)
        + 16.0 * np.sin(2.4 * math.pi * t / duration_s)
        - 22.0 * (t / duration_s) ** 1.7
    )
    rate = np.maximum(18.0, rate)
    phase = np.cumsum(rate) / float(sr)
    frac = phase - np.floor(phase)
    pulses = np.exp(-frac * 18.0) - 0.15
    whine = 0.42 * np.sin(2 * math.pi * np.cumsum(340.0 + 170.0 * np.sin(math.pi * t / duration_s)) / float(sr))
    wood = 0.25 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 120, 600, sr=sr, order=1.5)
    raw = pulses * (0.75 + 0.35 * whine) + wood * 0.22
    filt = fft_bandpass(raw.astype(np.float32), 210, 1450, sr=sr, order=2.0)
    env = (
        np.sin(math.pi * np.clip(t / duration_s, 0, 1)) ** 0.7
        * (0.55 + 0.45 * np.sin(2 * math.pi * 1.65 * t + 0.2) ** 2)
    )
    filt = np.tanh(filt * env * 1.4)
    st = add_corridor_reverb(filt.astype(np.float32), wetness=0.38, decay=0.65, seed=seed + 1, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.82).astype(np.float32)


def synth_phone_screen_on(*, seed: int = 501, sr: int = DEFAULT_SR) -> np.ndarray:
    n = int(0.65 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    p1 = np.exp(-((t - 0.10) / 0.055) ** 2)
    p2 = 0.85 * np.exp(-((t - 0.30) / 0.065) ** 2)
    buzz = (p1 + p2) * (
        0.75 * np.sin(2 * math.pi * 142.0 * t)
        + 0.42 * np.sin(2 * math.pi * 284.0 * t)
        + 0.18 * np.sin(2 * math.pi * 426.0 * t)
    )
    shimmer = np.exp(-t / 0.22) * (1 - np.exp(-t / 0.03)) * 0.12 * np.sin(2 * math.pi * 1760.0 * t)
    m = fft_bandpass((buzz + shimmer).astype(np.float32), 95, 2200, sr=sr, order=1.6)
    st = add_corridor_reverb(m, wetness=0.30, decay=0.5, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.75).astype(np.float32)


def synth_phone_msg_chime(*, seed: int = 502, sr: int = DEFAULT_SR) -> np.ndarray:
    n = int(1.25 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)

    def _note(off: float, freq: float, dec: float, amp: float) -> np.ndarray:
        u = np.maximum(0.0, t - off)
        m = (t >= off).astype(np.float32)
        att = 1.0 - np.exp(-u / 0.008)
        return m * amp * att * np.exp(-u / dec) * (
            np.sin(2 * math.pi * freq * u) + 0.18 * np.sin(2 * math.pi * freq * 2.0 * u)
        )

    chime = _note(0.0, 1174.66, 0.36, 0.72) + _note(0.14, 932.33, 0.58, 0.85)
    chime = fft_bandpass(chime.astype(np.float32), 300, 3200, sr=sr, order=1.6)
    st = add_corridor_reverb(chime, wetness=0.52, decay=0.95, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.75).astype(np.float32)


def synth_twist_sub_impact(*, duration_s: float = 1.6, base_hz: float = 30.0, seed: int = 606, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    f_sweep = base_hz + 48.0 * np.exp(-t / 0.24)
    ph = 2 * math.pi * np.cumsum(f_sweep) / float(sr)
    att = 1.0 - np.exp(-t / 0.018)
    body = att * np.exp(-t / 0.55) * np.sin(ph)
    thump = att * np.exp(-t / 0.07) * 0.45 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 45, 220, sr=sr, order=2.0)
    imp = np.tanh((body + thump) * 1.15).astype(np.float32)
    st = np.stack([imp, imp], axis=1)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.90).astype(np.float32)


def synth_twist_riser(*, duration_s: float = 3.75, start_hz: float = 62.0, sweep_hz: float = 98.0, seed: int = 607, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    u = t / max(duration_s, 1e-4)
    env = (u ** 2.2) * (1.0 - np.clip((t - (duration_s - 0.10)) / 0.10, 0.0, 1.0))
    fL = start_hz + sweep_hz * (u ** 1.8)
    fR = (start_hz + 0.4) + (sweep_hz + 3.0) * (u ** 1.8)
    rL = np.sin(2 * math.pi * np.cumsum(fL) / float(sr)) + 0.25 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 180, 900, sr=sr, order=1.8)
    rR = np.sin(2 * math.pi * np.cumsum(fR) / float(sr)) + 0.25 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 180, 900, sr=sr, order=1.8)
    st = np.stack([rL * env, rR * env], axis=1).astype(np.float32)
    st = fft_bandpass(st, 45, 780, sr=sr, order=1.8)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.78).astype(np.float32)


def synth_electronic_beep(*, freq_hz: float = 2420.0, duration_s: float = 0.16, wetness: float = 0.22, seed: int = 701, sr: int = DEFAULT_SR) -> np.ndarray:
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    env = np.minimum(1.0, t / 0.006) * np.minimum(1.0, (duration_s - t) / 0.012)
    sig = env * (np.sin(2 * math.pi * freq_hz * t) + 0.16 * np.sin(2 * math.pi * freq_hz * 3.0 * t))
    st = add_corridor_reverb(sig.astype(np.float32), wetness=wetness, decay=0.3, tail_s=0.45, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.72).astype(np.float32)


def synth_metal_click(*, pitch_mult: float = 1.0, heaviness: float = 1.2, seed: int = 702, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.35 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    cl = (
        heaviness * np.exp(-t / 0.018) * np.sin(2 * math.pi * 240.0 * pitch_mult * t)
        + 0.9 * np.exp(-t / 0.009) * np.sin(2 * math.pi * 1120.0 * pitch_mult * t)
        + 0.65 * np.exp(-t / 0.004) * fft_bandpass(rng.standard_normal(n).astype(np.float32), 600, 5200, sr=sr, order=1.5)
    )
    st = add_corridor_reverb(np.tanh(cl * 1.2).astype(np.float32), wetness=0.35, decay=0.5, tail_s=0.7, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.88).astype(np.float32)


def synth_footstep_single(*, brightness: float = 1.0, seed: int = 801, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.28 * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    heel = np.exp(-t / 0.025) * fft_bandpass(rng.standard_normal(n).astype(np.float32), 70, 550 * brightness, sr=sr, order=1.8)
    toe_t = np.maximum(0.0, t - 0.065)
    toe_m = (t >= 0.065).astype(np.float32)
    toe = toe_m * 0.65 * np.exp(-toe_t / 0.020) * fft_bandpass(rng.standard_normal(n).astype(np.float32), 140, 1400 * brightness, sr=sr, order=1.6)
    st = add_corridor_reverb((heel + toe).astype(np.float32), wetness=0.32, decay=0.45, tail_s=0.55, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.78).astype(np.float32)


def synth_footsteps_walk(*, steps: int = 4, step_interval_s: float = 0.56, brightness: float = 1.0, seed: int = 810, sr: int = DEFAULT_SR) -> np.ndarray:
    total_s = max(1, steps) * step_interval_s + 0.9
    out = np.zeros((int(round(total_s * sr)), 2), dtype=np.float32)
    for i in range(max(1, steps)):
        st = synth_footstep_single(brightness=brightness * (0.95 + 0.1 * (i % 2)), seed=seed + i * 13, sr=sr)
        mix_at(out, st, i * step_interval_s, gain=0.85 + 0.15 * (i % 2), pan=-0.06 if i % 2 == 0 else 0.06, sr=sr)
    return (out / max(float(np.max(np.abs(out))), 1e-6) * 0.80).astype(np.float32)


def synth_paper_rustle(*, duration_s: float = 0.55, seed: int = 901, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    raw = fft_bandpass(rng.standard_normal(n).astype(np.float32), 900, 6200, sr=sr, order=1.8)
    env = np.sin(math.pi * np.clip(t / duration_s, 0, 1)) * (0.5 + 0.5 * np.sin(2 * math.pi * 11.0 * t) ** 2)
    st = np.stack([raw * env, fft_bandpass(rng.standard_normal(n).astype(np.float32), 950, 6400, sr=sr, order=1.8) * env], axis=1)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.65).astype(np.float32)


def synth_whoosh_dark(*, duration_s: float = 0.85, seed: int = 910, sr: int = DEFAULT_SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    env = np.sin(math.pi * np.clip(t / duration_s, 0, 1)) ** 1.6
    wL = fft_bandpass(rng.standard_normal(n).astype(np.float32), 70, 900, sr=sr, order=2.0) * env
    wR = fft_bandpass(rng.standard_normal(n).astype(np.float32), 80, 960, sr=sr, order=2.0) * env
    st = np.stack([wL, wR], axis=1).astype(np.float32)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.80).astype(np.float32)


def _synth_plucked_note(
    freq_hz: float,
    dur_s: float,
    *,
    decay_s: float = 0.42,
    brightness: float = 0.55,
    inharmonic: float = 0.0,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Rich musical felt-piano / pizzicato / bronze-bell note with audible mid-range harmonics."""
    n = max(1, int(round(dur_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    att = 1.0 - np.exp(-t / 0.008)
    sig = np.zeros(n, dtype=np.float32)
    partials = [
        (1.0, 1.0, decay_s),
        (2.0 + inharmonic * 0.14, 0.52 * brightness, decay_s * 0.68),
        (3.0 + inharmonic * 0.36, 0.28 * brightness, decay_s * 0.46),
        (4.0 + inharmonic * 0.62, 0.14 * brightness, decay_s * 0.32),
        (5.0 + inharmonic * 0.90, 0.07 * brightness, decay_s * 0.22),
    ]
    for mult, amp, dec in partials:
        if freq_hz * mult < sr * 0.42:
            sig += amp * np.exp(-t / max(0.02, dec)) * np.sin(2.0 * math.pi * freq_hz * mult * t)
    sig *= att
    fade = min(n // 4, int(0.03 * sr))
    if fade > 1:
        sig[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return sig.astype(np.float32)


def _synth_bowed_chord_pad(
    n_samples: int,
    chord_freqs_per_bar: Sequence[Sequence[float]],
    bar_s: float,
    *,
    sr: int = DEFAULT_SR,
    detune_hz: float = 0.32,
    seed: int = 11,
) -> np.ndarray:
    """Warm cinematic bowed-strings / cello-viola harmonic pad with rich 200–2800 Hz presence."""
    out = np.zeros((n_samples, 2), dtype=np.float32)
    bar_n = max(1, int(round(bar_s * sr)))
    num_bars = max(1, int(math.ceil(n_samples / float(bar_n))))
    xfade = min(bar_n // 3, int(round(0.45 * sr)))
    for b in range(num_bars):
        i0 = b * bar_n
        i1 = min(n_samples, i0 + bar_n + xfade)
        seg_n = i1 - i0
        if seg_n <= 0:
            break
        t = np.arange(seg_n, dtype=np.float32) / float(sr)
        freqs = chord_freqs_per_bar[b % len(chord_freqs_per_bar)]
        buf_l = np.zeros(seg_n, dtype=np.float32)
        buf_r = np.zeros(seg_n, dtype=np.float32)
        for idx, f0 in enumerate(freqs):
            vib = 0.004 * f0 * np.sin(2.0 * math.pi * (0.28 + 0.05 * idx) * t + idx * 1.1 + seed * 0.13)
            p_l = 2.0 * math.pi * np.cumsum(f0 - detune_hz * (1 + 0.25 * idx) + vib) / float(sr)
            p_r = 2.0 * math.pi * np.cumsum(f0 + detune_hz * (1 + 0.25 * idx) - vib) / float(sr)
            # Bowed string timbre: fundamental + strong 2nd, 3rd, 4th harmonics (audible on mobile speakers!)
            w = 0.42 if idx == 0 else (0.34 if idx == 1 else 0.24)
            s_l = np.sin(p_l) + 0.48 * np.sin(2 * p_l + 0.2) + 0.26 * np.sin(3 * p_l) + 0.12 * np.sin(4 * p_l)
            s_r = np.sin(p_r) + 0.48 * np.sin(2 * p_r - 0.2) + 0.26 * np.sin(3 * p_r) + 0.12 * np.sin(4 * p_r)
            buf_l += w * s_l.astype(np.float32)
            buf_r += w * s_r.astype(np.float32)
        env = np.ones(seg_n, dtype=np.float32)
        if xfade > 1:
            fi = min(xfade, seg_n // 2)
            u = np.linspace(0.0, 1.0, fi, dtype=np.float32)
            env[:fi] *= 0.5 - 0.5 * np.cos(math.pi * u)
            env[-fi:] *= 0.5 + 0.5 * np.cos(math.pi * u)
        out[i0:i1, 0] += buf_l * env
        out[i0:i1, 1] += buf_r * env
    return fft_bandpass(out, 95.0, 3400.0, sr=sr, order=1.6)


def synth_score_documentary_tension(
    *,
    duration_s: float = 15.0,
    sr: int = DEFAULT_SR,
    root_hz: float = 146.83,  # D3 (audible fundamental + rich upper partials!)
    bpm: float = 92.0,
    seed: int = 301,
) -> np.ndarray:
    """Investigative documentary cinematic underscore (restrained suspense, phone-speaker audible).

    Combines bowed cello/viola chord progression (i -> VI -> III -> VII), rhythmic muted
    pizzicato/marimba investigative 8th-note ostinato, sparse high felt-piano notes, and
    gradual act-3 tension crescendo. 100% original offline NumPy DSP.
    """
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    beat_s = 60.0 / max(60.0, min(140.0, float(bpm)))
    bar_s = beat_s * 4.0

    # Dark investigative minor chord progression: Dm -> Bb/D -> Gm7 -> A (dark Netflix-doc tension)
    semi = lambda st: float(root_hz) * (2.0 ** (st / 12.0))
    chords = [
        [semi(0), semi(7), semi(15)],              # Dm   (D3, A3, F4)
        [semi(-4), semi(0), semi(7), semi(15)],    # Bb/D (Bb2, D3, A3, F4)
        [semi(-7), semi(0), semi(8), semi(15)],    # Gm7  (G2, D3, Bb3, F4)
        [semi(-5), semi(2), semi(7), semi(11)],    # A    (A2, E3, A3, C#4)
    ]
    pad = _synth_bowed_chord_pad(n, chords, bar_s, sr=sr, detune_hz=0.38, seed=seed)
    pad = fft_bandpass(pad, 85.0, 2200.0, sr=sr, order=1.8)

    # Rhythmic investigative ostinato (8th-note muted cello-pizzicato/marimba pulse in 260–1400 Hz)
    ost = np.zeros((n, 2), dtype=np.float32)
    step_s = beat_s * 0.5
    n_steps = int(math.ceil(duration_s / step_s))
    pattern_semitones = [12, 15, 19, 15, 12, 20, 19, 15]  # D4 F4 A4 F4 D4 Bb4 A4 F4 (dark minor motif!)
    vel_pattern = [0.95, 0.52, 0.78, 0.48, 0.85, 0.65, 0.72, 0.45]
    bar_roots = [0, -4, -7, -5]
    for step_i in range(n_steps):
        t_ev = step_i * step_s
        if t_ev >= duration_s - 0.15:
            break
        bar_idx = (step_i // 8) % 4
        offset_st = bar_roots[bar_idx] if (step_i % 8) in (0, 4) else 0
        f_note = semi(pattern_semitones[step_i % 8] + offset_st)
        note = _synth_plucked_note(f_note, min(0.55, step_s * 1.4), decay_s=0.18, brightness=0.62, sr=sr)
        pan = -0.24 if (step_i % 2 == 0) else 0.24
        vel = vel_pattern[step_i % 8] * (0.72 + 0.38 * min(1.0, t_ev / max(duration_s * 0.75, 1.0)))
        mix_at(ost, np.stack([note, note], axis=1), t_ev, gain=vel * 0.48, pan=pan, sr=sr)

    # Sparse brooding felt-piano motif (dark minor descending intervals)
    mel = np.zeros((n, 2), dtype=np.float32)
    mel_notes = [24, 20, 19, 15, 24, 23, 20, 19]  # D5, Bb4, A4, F4, D5, C#5, Bb4, A4
    n_bars = int(math.ceil(duration_s / bar_s))
    for b in range(n_bars):
        t_ev = b * bar_s + (0.0 if b % 2 == 0 else beat_s * 1.5)
        if t_ev >= duration_s - 0.8:
            break
        f_mel = semi(mel_notes[b % len(mel_notes)])
        note = _synth_plucked_note(f_mel, min(2.6, bar_s), decay_s=1.1, brightness=0.48, sr=sr)
        wet = add_corridor_reverb(note, wetness=0.48, decay=0.78, tail_s=1.15, seed=seed + b, sr=sr)
        pan = 0.28 if b % 2 == 0 else -0.28
        mix_at(mel, wet, t_ev, gain=0.34, pan=pan, sr=sr)

    # Grounded deep bass pulse on beats 1 and 3 (fundamental + audible 2nd harmonic)
    bass = np.zeros((n, 2), dtype=np.float32)
    for b in range(n_bars):
        f_b = semi(bar_roots[b % 4] - 12)
        for sub_beat in (0.0, 2.0):
            t_ev = b * bar_s + sub_beat * beat_s
            if t_ev >= duration_s - 0.3:
                break
            bn = _synth_plucked_note(f_b, beat_s * 1.8, decay_s=0.68, brightness=0.80, sr=sr)
            mix_at(bass, np.stack([bn, bn], axis=1), t_ev, gain=0.46 if sub_beat == 0.0 else 0.30, pan=0.0, sr=sr)

    # Gradual narrative intensity arc (builds toward climax without abrupt jumps)
    arc = 0.82 + 0.28 * _smooth_seg(t, duration_s * 0.45, duration_s * 0.90)
    mix = (0.42 * pad + 0.74 * ost + 0.54 * mel + 0.50 * bass) * arc[:, None]
    mix = fft_bandpass(mix, 55.0, 4800.0, sr=sr, order=1.6)
    rms = float(np.sqrt(np.mean(mix * mix)))
    mix = (mix / max(rms, 1e-6) * 0.14).astype(np.float32)
    return apply_fade_in_out(mix, min(0.45, duration_s * 0.08), min(1.1, duration_s * 0.12), sr=sr)


def synth_score_dark_suspense(
    *,
    duration_s: float = 15.0,
    sr: int = DEFAULT_SR,
    root_hz: float = 130.81,  # C3
    bpm: float = 78.0,
    seed: int = 311,
) -> np.ndarray:
    """Dark psychological horror / mystery score (tense strings, eerie felt-piano motif, heartbeat pulse)."""
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    beat_s = 60.0 / max(55.0, min(120.0, float(bpm)))
    bar_s = beat_s * 4.0
    semi = lambda st: float(root_hz) * (2.0 ** (st / 12.0))

    # Minor + minor-2nd suspense voicings (Cm -> Abmaj7 -> Fm -> Gsus4/b9)
    chords = [
        [semi(0), semi(7), semi(15), semi(19)],
        [semi(-4), semi(3), semi(11), semi(15)],
        [semi(5), semi(12), semi(17), semi(20)],
        [semi(-5), semi(2), semi(13), semi(19)],
    ]
    pad = _synth_bowed_chord_pad(n, chords, bar_s, sr=sr, detune_hz=0.48, seed=seed)

    # Haunting sparse felt-piano / celesta minor-second arpeggio (audible 400–2500 Hz)
    motif = np.zeros((n, 2), dtype=np.float32)
    step_s = beat_s * 0.75
    seq = [19, 20, 15, 19, 12, 13, 19, 24]
    n_ev = int(math.ceil(duration_s / step_s))
    for i in range(n_ev):
        t_ev = i * step_s
        if t_ev >= duration_s - 0.5:
            break
        if i % 3 == 2:
            continue  # leave eerie negative space
        f_n = semi(seq[i % len(seq)])
        note = _synth_plucked_note(f_n, 1.6, decay_s=0.82, brightness=0.68, inharmonic=0.04, sr=sr)
        wet = add_corridor_reverb(note, wetness=0.52, decay=0.82, tail_s=1.25, seed=seed + i, sr=sr)
        mix_at(motif, wet, t_ev, gain=0.40, pan=-0.32 if i % 2 == 0 else 0.32, sr=sr)

    # Subtle low tension pulse (double heartbeat with audible upper harmonic)
    pulse = np.zeros((n, 2), dtype=np.float32)
    n_bars = int(math.ceil(duration_s / bar_s))
    for b in range(n_bars):
        for off, g in ((0.0, 0.44), (beat_s * 0.55, 0.28), (beat_s * 2.0, 0.36)):
            t_ev = b * bar_s + off
            if t_ev >= duration_s - 0.3:
                break
            bn = _synth_plucked_note(semi(-12), 0.75, decay_s=0.30, brightness=0.9, sr=sr)
            mix_at(pulse, np.stack([bn, bn], axis=1), t_ev, gain=g, pan=0.0, sr=sr)

    arc = 0.78 + 0.34 * _smooth_seg(t, duration_s * 0.5, duration_s * 0.92)
    mix = (0.50 * pad + 0.66 * motif + 0.52 * pulse) * arc[:, None]
    mix = fft_bandpass(mix, 52.0, 6800.0, sr=sr, order=1.6)
    rms = float(np.sqrt(np.mean(mix * mix)))
    mix = (mix / max(rms, 1e-6) * 0.14).astype(np.float32)
    return apply_fade_in_out(mix, min(0.5, duration_s * 0.08), min(1.2, duration_s * 0.12), sr=sr)


def synth_score_folklore_mystic(
    *,
    duration_s: float = 15.0,
    sr: int = DEFAULT_SR,
    root_hz: float = 146.83,  # D3
    bpm: float = 84.0,
    seed: int = 321,
) -> np.ndarray:
    """Mysterious atmospheric folklore underscore (pelog-inspired bronze chime ostinato + airy flute pad)."""
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    beat_s = 60.0 / max(55.0, min(120.0, float(bpm)))
    bar_s = beat_s * 4.0

    # Pelog-inspired scale ratios (hollow, haunting, traditional-inspired Nusantara color)
    pelog = [1.0, 1.072, 1.258, 1.498, 1.602, 2.0, 2.144, 2.516]
    chords = [
        [root_hz * pelog[0], root_hz * pelog[3], root_hz * pelog[5]],
        [root_hz * pelog[0], root_hz * pelog[2], root_hz * pelog[4]],
        [root_hz * pelog[1], root_hz * pelog[3], root_hz * pelog[6]],
        [root_hz * pelog[0], root_hz * pelog[3], root_hz * pelog[4]],
    ]
    pad = _synth_bowed_chord_pad(n, chords, bar_s, sr=sr, detune_hz=0.28, seed=seed)

    # Metallic bronze-bell / soft gamelan-inspired plucked pattern (350–2600 Hz)
    bells = np.zeros((n, 2), dtype=np.float32)
    step_s = beat_s * 0.5
    pat = [5, 3, 6, 4, 5, 2, 3, 7]
    n_steps = int(math.ceil(duration_s / step_s))
    for i in range(n_steps):
        t_ev = i * step_s
        if t_ev >= duration_s - 0.35:
            break
        if i % 4 == 3:
            continue
        f_b = root_hz * pelog[pat[i % len(pat)]] * (1.0 if i % 8 < 4 else 1.5)
        note = _synth_plucked_note(f_b, 1.3, decay_s=0.62, brightness=0.76, inharmonic=0.18, sr=sr)
        wet = add_corridor_reverb(note, wetness=0.46, decay=0.78, tail_s=1.0, seed=seed + i, sr=sr)
        pan = -0.30 if i % 2 == 0 else 0.30
        mix_at(bells, wet, t_ev, gain=0.38 if i % 2 == 0 else 0.26, pan=pan, sr=sr)

    # Low gong-like grounding pulse every 2 bars
    gong = np.zeros((n, 2), dtype=np.float32)
    n_bars = int(math.ceil(duration_s / bar_s))
    for b in range(0, n_bars, 2):
        t_ev = b * bar_s
        if t_ev >= duration_s - 0.8:
            break
        gn = _synth_plucked_note(root_hz * 0.5, min(3.5, bar_s * 1.5), decay_s=1.8, brightness=0.70, inharmonic=0.12, sr=sr)
        mix_at(gong, np.stack([gn, gn], axis=1), t_ev, gain=0.55, pan=0.0, sr=sr)

    arc = 0.80 + 0.30 * _smooth_seg(t, duration_s * 0.4, duration_s * 0.88)
    mix = (0.45 * pad + 0.68 * bells + 0.45 * gong) * arc[:, None]
    mix = fft_bandpass(mix, 55.0, 7400.0, sr=sr, order=1.6)
    rms = float(np.sqrt(np.mean(mix * mix)))
    mix = (mix / max(rms, 1e-6) * 0.14).astype(np.float32)
    return apply_fade_in_out(mix, min(0.5, duration_s * 0.08), min(1.2, duration_s * 0.12), sr=sr)


def synth_steam_whistle_foghorn(
    *,
    duration_s: float = 2.1,
    base_hz: float = 178.0,
    seed: int = 930,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Distant maritime brass steamship whistle / foghorn blast with open-ocean echo."""
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    att = 1.0 - np.exp(-t / 0.14)
    rel = 1.0 - _smooth_seg(t, duration_s * 0.58, duration_s * 0.96)
    env = att * rel
    # Classic dual-chime steamship whistle chord (minor third + fifth brassy harmonics)
    f1 = base_hz * (1.0 - 0.015 * _smooth_seg(t, duration_s * 0.55, duration_s))
    f2 = f1 * 1.189  # minor 3rd
    p1 = 2.0 * math.pi * np.cumsum(f1) / float(sr)
    p2 = 2.0 * math.pi * np.cumsum(f2) / float(sr)
    horn = (
        0.55 * np.sin(p1) + 0.38 * np.sin(2 * p1) + 0.20 * np.sin(3 * p1) + 0.10 * np.sin(4 * p1)
        + 0.40 * np.sin(p2) + 0.22 * np.sin(2 * p2) + 0.10 * np.sin(3 * p2)
    )
    steam = 0.22 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 900, 4800, sr=sr, order=1.6)
    sig = np.tanh((horn + steam) * env * 1.15).astype(np.float32)
    st = add_corridor_reverb(sig, wetness=0.48, decay=0.95, tail_s=1.4, seed=seed, sr=sr)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.85).astype(np.float32)


def synth_flare_launch_hiss(
    *,
    duration_s: float = 2.2,
    seed: int = 935,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Signal flare launcher pop followed by ascending magnesium rocket hiss."""
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    pop = np.exp(-t / 0.022) * (
        0.9 * np.sin(2.0 * math.pi * 135.0 * t)
        + 0.7 * fft_bandpass(rng.standard_normal(n).astype(np.float32), 180, 1400, sr=sr, order=1.6)
    )
    hiss_env = (1.0 - np.exp(-t / 0.06)) * np.exp(-t / 0.95) * (0.78 + 0.22 * np.sin(2.0 * math.pi * 9.5 * t))
    hiss_l = fft_bandpass(rng.standard_normal(n).astype(np.float32), 1100, 6200, sr=sr, order=1.8) * hiss_env
    hiss_r = fft_bandpass(rng.standard_normal(n).astype(np.float32), 1200, 6500, sr=sr, order=1.8) * hiss_env
    whistle_f = 950.0 + 520.0 * np.exp(-t / 0.45)
    whistle = 0.14 * np.exp(-t / 0.55) * np.sin(2.0 * math.pi * np.cumsum(whistle_f) / float(sr))
    st = np.stack([(pop + 0.65 * hiss_l + whistle), (pop + 0.65 * hiss_r + whistle)], axis=1).astype(np.float32)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.82).astype(np.float32)


def synth_water_oar_splash(
    *,
    strokes: int = 2,
    interval_s: float = 0.92,
    seed: int = 940,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Rhythmic wooden oar dip & pull through cold dark Atlantic water."""
    rng = np.random.default_rng(seed)
    total_s = max(1, strokes) * interval_s + 0.8
    out = np.zeros((int(round(total_s * sr)), 2), dtype=np.float32)
    for i in range(max(1, strokes)):
        sn = int(0.85 * sr)
        t = np.arange(sn, dtype=np.float32) / float(sr)
        dip = np.exp(-((t - 0.08) / 0.05) ** 2) * fft_bandpass(rng.standard_normal(sn).astype(np.float32), 160, 1200, sr=sr, order=1.5)
        pull = np.exp(-((t - 0.34) / 0.14) ** 2) * fft_bandpass(rng.standard_normal(sn).astype(np.float32), 380, 3400, sr=sr, order=1.6)
        drip = np.exp(-((t - 0.62) / 0.10) ** 2) * 0.45 * fft_bandpass(rng.standard_normal(sn).astype(np.float32), 1200, 5600, sr=sr, order=1.6)
        creak = np.exp(-((t - 0.25) / 0.12) ** 2) * 0.12 * np.sin(2.0 * math.pi * 240.0 * t)
        s_l = dip + pull + drip + creak
        s_r = dip * 0.92 + fft_bandpass(rng.standard_normal(sn).astype(np.float32), 400, 3600, sr=sr, order=1.6) * np.exp(-((t - 0.34) / 0.14) ** 2) + drip + creak
        mix_at(out, np.stack([s_l, s_r], axis=1).astype(np.float32), i * interval_s, gain=0.9, pan=-0.12 if i % 2 == 0 else 0.12, sr=sr)
    return (out / max(float(np.max(np.abs(out))), 1e-6) * 0.80).astype(np.float32)


def synth_camera_whoosh_fast(
    *,
    duration_s: float = 0.38,
    seed: int = 945,
    sr: int = DEFAULT_SR,
) -> np.ndarray:
    """Tight, dramatic whip-pan / fast push-in air sweep (mid-range audible, clean transient)."""
    rng = np.random.default_rng(seed)
    n = max(1, int(round(duration_s * sr)))
    t = np.arange(n, dtype=np.float32) / float(sr)
    u = t / max(duration_s, 1e-4)
    env = np.sin(math.pi * np.clip(u, 0.0, 1.0)) ** 1.35
    w_l = fft_bandpass(rng.standard_normal(n).astype(np.float32), 160, 2600, sr=sr, order=1.6) * env
    w_r = fft_bandpass(rng.standard_normal(n).astype(np.float32), 190, 2900, sr=sr, order=1.6) * env
    sweep = 0.25 * env * np.sin(2.0 * math.pi * np.cumsum(140.0 + 380.0 * np.sin(math.pi * u)) / float(sr))
    st = np.stack([w_l + sweep, w_r + sweep], axis=1).astype(np.float32)
    return (st / max(float(np.max(np.abs(st))), 1e-6) * 0.82).astype(np.float32)


def select_bgm_preset_for_story(story_type: str, *, episode_seed: int = 1) -> dict[str, Any]:
    """Select genre-appropriate original BGM score preset with per-episode musical key/tempo variation."""
    st = str(story_type or "fiction").strip().lower()
    idx = abs(int(episode_seed)) % 3
    if st in {"true_story", "documentary", "kisah_nyata", "history_revisited"}:
        roots = [146.83, 130.81, 164.81]  # D3, C3, E3
        bpms = [92.0, 88.0, 96.0]
        return {
            "preset": "score_documentary_tension",
            "role": "bgm_score",
            "relative_under_voice_db": -13.5,
            "params": {"root_hz": roots[idx], "bpm": bpms[idx], "seed": 300 + abs(int(episode_seed)) * 7},
            "music_direction": "living history documentary, restrained cinematic wonder & inquiry",
        }
    if st in {"folklore", "urban_legend", "forgotten_history"}:
        roots = [146.83, 138.59, 164.81]  # D3, C#3, E3
        bpms = [84.0, 78.0, 88.0]
        return {
            "preset": "score_folklore_mystic",
            "role": "bgm_score",
            "relative_under_voice_db": -13.5,
            "params": {"root_hz": roots[idx], "bpm": bpms[idx], "seed": 320 + abs(int(episode_seed)) * 7},
            "music_direction": "evocative historical atmosphere, organic traditional-inspired ambient",
        }
    roots = [130.81, 123.47, 146.83]  # C3, B2, D3
    bpms = [78.0, 82.0, 74.0]
    return {
        "preset": "score_dark_suspense",
        "role": "bgm_score",
        "relative_under_voice_db": -13.5,
        "params": {"root_hz": roots[idx], "bpm": bpms[idx], "seed": 310 + abs(int(episode_seed)) * 7},
        "music_direction": "dark cinematic, psychological suspense, ambient tension",
    }


PROCEDURAL_PRESETS: dict[str, dict[str, Any]] = {
    "night_room_tone": {"fn": synth_night_room_tone, "kind": "ambience", "description": "Continuous midnight interior room tone"},
    "ambient_drone": {"fn": synth_ambient_drone, "kind": "bgm", "description": "Warm dark cinematic mystery drone (mood-parameterized)"},
    "score_documentary_tension": {"fn": synth_score_documentary_tension, "kind": "bgm", "description": "Investigative documentary cinematic score (bowed strings, ostinato, felt piano)"},
    "score_dark_suspense": {"fn": synth_score_dark_suspense, "kind": "bgm", "description": "Dark psychological horror suspense score (tense strings, eerie motif, heartbeat)"},
    "score_folklore_mystic": {"fn": synth_score_folklore_mystic, "kind": "bgm", "description": "Haunting traditional-inspired folklore atmospheric score (pelog bronze bells + airy pad)"},
    "rain_ambience": {"fn": synth_rain_ambience, "kind": "ambience", "description": "Steady indoor-muffled or outdoor rain bed"},
    "wind_corridor": {"fn": synth_wind_corridor, "kind": "ambience", "description": "Low eerie draft wind bed"},
    "wood_knock_single": {"fn": synth_single_wood_knock, "kind": "sfx", "description": "Single hollow aged teak wood knock"},
    "wood_knock_3x": {"fn": synth_wood_knock_3x, "kind": "sfx", "description": "Three hollow wooden door knocks with hallway reverb"},
    "clock_tick": {"fn": lambda **kw: synth_clock_tick(is_tick=True, **kw), "kind": "sfx", "description": "Analog wall clock tick"},
    "clock_tock": {"fn": lambda **kw: synth_clock_tick(is_tick=False, **kw), "kind": "sfx", "description": "Analog wall clock tock"},
    "key_jingle": {"fn": synth_key_jingle, "kind": "foley", "description": "Brass spare key tremor clink"},
    "lock_turn": {"fn": synth_lock_turn, "kind": "foley", "description": "Cylinder lock click-clack"},
    "door_open_creak": {"fn": synth_door_creak, "kind": "sfx", "description": "Stick-slip wooden door hinge creak"},
    "phone_screen_on": {"fn": synth_phone_screen_on, "kind": "sfx", "description": "Muted floor phone buzz + wake shimmer"},
    "phone_msg_chime": {"fn": synth_phone_msg_chime, "kind": "sfx", "description": "Sparse cold glass SMS notification chime"},
    "twist_sub_impact": {"fn": synth_twist_sub_impact, "kind": "sfx", "description": "Low moody sub-drop reveal impact"},
    "twist_riser": {"fn": synth_twist_riser, "kind": "sfx", "description": "Restrained dark atmospheric tension riser"},
    "electronic_beep": {"fn": synth_electronic_beep, "kind": "sfx", "description": "Sharp electronic meter/device warning beep"},
    "metal_click": {"fn": synth_metal_click, "kind": "sfx", "description": "Heavy metallic latch/maglock release click"},
    "footstep_single": {"fn": synth_footstep_single, "kind": "foley", "description": "Single hallway footstep"},
    "footsteps_walk": {"fn": synth_footsteps_walk, "kind": "foley", "description": "Multi-step walking sequence"},
    "paper_rustle": {"fn": synth_paper_rustle, "kind": "foley", "description": "Paper/envelope rustle"},
    "whoosh_dark": {"fn": synth_whoosh_dark, "kind": "sfx", "description": "Subtle low dark transition whoosh"},
    "camera_whoosh_fast": {"fn": synth_camera_whoosh_fast, "kind": "sfx", "description": "Crisp fast whip-pan / rapid push-in air sweep"},
    "steam_whistle_foghorn": {"fn": synth_steam_whistle_foghorn, "kind": "sfx", "description": "Maritime brass steamship whistle / foghorn blast with sea echo"},
    "flare_launch_hiss": {"fn": synth_flare_launch_hiss, "kind": "sfx", "description": "Signal flare launcher pop and ascending magnesium hiss"},
    "water_oar_splash": {"fn": synth_water_oar_splash, "kind": "foley", "description": "Rhythmic wooden oar dip and pull through cold Atlantic waves"},
}


def list_presets() -> list[dict[str, str]]:
    return [
        {"preset": name, "kind": str(meta["kind"]), "description": str(meta["description"])}
        for name, meta in sorted(PROCEDURAL_PRESETS.items())
    ]


def synthesize_preset(preset: str, *, sr: int = DEFAULT_SR, **params: Any) -> np.ndarray:
    """Synthesize a stereo float32 buffer from a named procedural preset."""
    if preset not in PROCEDURAL_PRESETS:
        raise KeyError(f"Unknown procedural preset '{preset}'. Available: {sorted(PROCEDURAL_PRESETS)}")
    fn: Callable[..., np.ndarray] = PROCEDURAL_PRESETS[preset]["fn"]
    buf = fn(sr=sr, **params)
    arr = np.asarray(buf, dtype=np.float32)
    if arr.ndim == 1:
        arr = np.stack([arr, arr], axis=1)
    return arr


def synthesize_asset(
    preset: str,
    out_path: str | Path,
    *,
    sr: int = DEFAULT_SR,
    **params: Any,
) -> dict[str, Any]:
    """Synthesize a procedural preset directly to a stereo 16-bit PCM WAV file."""
    stereo = synthesize_preset(preset, sr=sr, **params)
    stats = write_stereo_wav(out_path, stereo, sr=sr)
    stats["preset"] = preset
    stats["params"] = dict(params)
    return stats
