"""Canonical SHA-256 persistent audio cache for Gemini TTS.

Safety guarantees:
- Deterministic canonical JSON hashing over transcript, blocks, model, voice,
  speech_style, inline_vocal_tags, api_version, output_format, and language.
- Stores raw validated WAV + per-entry metadata JSON + `vo.cache.json` index
  (all under gitignored `production/.tts-cache/` by default).
- Strictly validates metadata JSON, fingerprint parity, WAV SHA-256 checksum,
  and RIFF/WAVE header integrity on every lookup.
- NEVER silently treats corrupt/tampered/incomplete files as cache hits.
- NEVER deletes existing cache files without explicit user approval.
- NEVER writes API keys, Authorization headers, or secrets into cache metadata.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import tempfile
import unicodedata
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Mapping, Sequence

from .config import DEFAULT_CACHE_DIR, DEFAULT_PROVIDER, extract_inline_vocal_tags
from .errors import TTSInvalidAudioError
from .redact import redact_mapping
from .wav_utils import WavInfo, save_validated_wav, validate_wav_bytes

CACHE_SCHEMA_VERSION = "1.0.0"
INDEX_FILENAME = "vo.cache.json"


def normalize_transcript_text(text: str) -> str:
    """Normalize Unicode (NFC) and line endings without altering spoken wording."""
    nfc = unicodedata.normalize("NFC", text)
    unified = nfc.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in unified.split("\n")]
    return "\n".join(ln for ln in lines if ln != "").strip()


def normalize_style_text(style: str | None) -> str:
    """Normalize delivery style metadata string canonically."""
    if not style:
        return ""
    nfc = unicodedata.normalize("NFC", style)
    return re.sub(r"\s+", " ", nfc).strip()


@dataclass(frozen=True)
class CacheKeyInput:
    """All canonical fields that determine a unique TTS audio cache key."""

    transcript: str
    model: str
    voice: str
    speech_style: str = ""
    inline_vocal_tags: tuple[str, ...] = ()
    api_version: str = "v1beta"
    output_format: Mapping[str, Any] = field(
        default_factory=lambda: {
            "type": "audio",
            "mime_type": "audio/wav",
            "sample_rate": 24000,
        }
    )
    language: str = "id-ID"
    provider: str = DEFAULT_PROVIDER
    narration_mode: str = "single_narrator"
    blocks: tuple[Mapping[str, Any], ...] = ()

    def canonical_payload(self) -> dict[str, Any]:
        """Build deterministic, secret-free canonical dictionary for hashing."""
        norm_text = normalize_transcript_text(self.transcript)
        norm_style = normalize_style_text(self.speech_style)

        norm_blocks: list[dict[str, Any]] = []
        collected_tags: list[str] = []
        if self.blocks:
            for blk in self.blocks:
                b_text = normalize_transcript_text(str(blk.get("text", "")))
                b_style = normalize_style_text(blk.get("style"))
                b_tags = list(blk.get("inline_vocal_tags") or extract_inline_vocal_tags(b_text))
                collected_tags.extend(b_tags)
                norm_blocks.append(
                    {
                        "block_id": str(blk.get("block_id") or ""),
                        "text": b_text,
                        "style": b_style,
                        "inline_vocal_tags": b_tags,
                    }
                )
        else:
            collected_tags.extend(extract_inline_vocal_tags(norm_text))

        explicit_tags = [str(t).strip().lower() for t in self.inline_vocal_tags if str(t).strip()]
        final_tags = explicit_tags if explicit_tags else collected_tags

        fmt_clean = {
            str(k): self.output_format[k]
            for k in sorted(self.output_format.keys())
            if self.output_format[k] is not None
        }

        payload: dict[str, Any] = {
            "schema_version": CACHE_SCHEMA_VERSION,
            "provider": self.provider.strip(),
            "api_version": self.api_version.strip(),
            "model": self.model.strip(),
            "narration_mode": self.narration_mode.strip(),
            "voice": self.voice.strip(),
            "language": self.language.strip(),
            "transcript": norm_text,
            "speech_style": norm_style,
            "inline_vocal_tags": final_tags,
            "output_format": fmt_clean,
        }
        if norm_blocks:
            payload["blocks"] = norm_blocks
        return payload

    def canonical_json(self) -> str:
        """Serialize canonical payload with sorted keys and compact separators."""
        return json.dumps(
            self.canonical_payload(),
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
        )

    def sha256(self) -> str:
        """Compute deterministic 64-char lowercase hex SHA-256 fingerprint."""
        return hashlib.sha256(self.canonical_json().encode("utf-8")).hexdigest()


def compute_request_fingerprint(key_input: CacheKeyInput) -> str:
    """Return canonical SHA-256 fingerprint for *key_input*."""
    return key_input.sha256()


@dataclass(frozen=True)
class CacheLookupResult:
    """Result of probing the local SHA-256 audio cache."""

    hit: bool
    fingerprint: str
    wav_path: Path | None = None
    meta_path: Path | None = None
    wav_bytes: bytes | None = None
    wav_info: WavInfo | None = None
    metadata: dict[str, Any] | None = None
    reason: str = "miss"


def _atomic_write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=".jsontmp_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


class TTSAudioCache:
    """Non-destructive persistent SHA-256 WAV + metadata cache."""

    def __init__(self, cache_dir: str | Path = DEFAULT_CACHE_DIR) -> None:
        self.cache_dir = Path(cache_dir)
        self.entries_dir = self.cache_dir / "entries"
        self.index_path = self.cache_dir / INDEX_FILENAME

    def entry_paths(self, fingerprint: str) -> tuple[Path, Path]:
        """Return (wav_path, meta_path) for a given SHA-256 fingerprint."""
        safe_fp = fingerprint.strip().lower()
        return (
            self.entries_dir / f"{safe_fp}.wav",
            self.entries_dir / f"{safe_fp}.meta.json",
        )

    def _load_index(self) -> dict[str, Any]:
        if not self.index_path.is_file():
            return {"schema_version": CACHE_SCHEMA_VERSION, "entries": {}}
        try:
            data = json.loads(self.index_path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("entries"), dict):
                return data
        except Exception:
            pass
        return {"schema_version": CACHE_SCHEMA_VERSION, "entries": {}}

    def lookup(
        self,
        key_input: CacheKeyInput,
        *,
        load_bytes: bool = True,
    ) -> CacheLookupResult:
        """Look up and strictly validate a cached WAV + metadata entry.

        Never deletes corrupt or invalid files automatically.
        """
        fp = key_input.sha256()
        wav_path, meta_path = self.entry_paths(fp)

        if not meta_path.is_file() and not wav_path.is_file():
            return CacheLookupResult(hit=False, fingerprint=fp, reason="miss_not_found")
        if not meta_path.is_file():
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                reason="invalid_missing_metadata",
            )
        if not wav_path.is_file():
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                meta_path=meta_path,
                reason="invalid_missing_wav",
            )

        # Validate metadata JSON schema and required fields
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception as exc:
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason=f"invalid_corrupt_metadata_json:{type(exc).__name__}",
            )

        if not isinstance(meta, dict):
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason="invalid_metadata_not_object",
            )

        required_fields = ("sha256", "wav_sha256", "model", "voice", "duration_seconds", "created_at_utc")
        missing = [k for k in required_fields if k not in meta or meta[k] in (None, "")]
        if missing:
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason=f"invalid_metadata_missing_fields:{','.join(missing)}",
            )

        if str(meta.get("sha256", "")).lower() != fp:
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason="invalid_fingerprint_mismatch",
            )

        if str(meta.get("model")) != key_input.model.strip() or str(meta.get("voice")) != key_input.voice.strip():
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason="invalid_model_or_voice_mismatch",
            )

        # Read and validate WAV binary integrity + checksum
        try:
            raw = wav_path.read_bytes()
            wav_info = validate_wav_bytes(raw)
        except (OSError, TTSInvalidAudioError) as exc:
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason=f"invalid_corrupt_wav:{exc}",
            )

        expected_wav_hash = str(meta.get("wav_sha256", "")).lower()
        if wav_info.sha256.lower() != expected_wav_hash:
            return CacheLookupResult(
                hit=False,
                fingerprint=fp,
                wav_path=wav_path,
                meta_path=meta_path,
                reason="invalid_wav_checksum_mismatch",
            )

        return CacheLookupResult(
            hit=True,
            fingerprint=fp,
            wav_path=wav_path,
            meta_path=meta_path,
            wav_bytes=raw if load_bytes else None,
            wav_info=wav_info,
            metadata=meta,
            reason="hit",
        )

    def store(
        self,
        key_input: CacheKeyInput,
        wav_bytes: bytes,
        *,
        extra_request_info: Mapping[str, Any] | None = None,
        now_utc: dt.datetime | None = None,
        source_mode: str = "live",
    ) -> CacheLookupResult:
        """Validate and persist WAV + secret-free metadata JSON under its SHA-256 key."""
        fp = key_input.sha256()
        wav_path, meta_path = self.entry_paths(fp)
        self.entries_dir.mkdir(parents=True, exist_ok=True)

        wav_info = save_validated_wav(wav_bytes, wav_path, overwrite=True)
        ts = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc)
        canon = key_input.canonical_payload()

        safe_extra = redact_mapping(dict(extra_request_info)) if extra_request_info else {}
        metadata: dict[str, Any] = {
            "schema_version": CACHE_SCHEMA_VERSION,
            "sha256": fp,
            "wav_sha256": wav_info.sha256,
            "wav_file": wav_path.name,
            "model": canon["model"],
            "voice": canon["voice"],
            "language": canon["language"],
            "api_version": canon["api_version"],
            "provider": canon["provider"],
            "narration_mode": canon["narration_mode"],
            "speech_style": canon["speech_style"],
            "inline_vocal_tags": canon["inline_vocal_tags"],
            "output_format": canon["output_format"],
            "duration_seconds": wav_info.duration_seconds,
            "sample_rate": wav_info.sample_rate,
            "channels": wav_info.channels,
            "bits_per_sample": wav_info.bits_per_sample,
            "num_frames": wav_info.num_frames,
            "byte_size": wav_info.byte_size,
            "created_at_utc": ts.isoformat(),
            "source_mode": source_mode,
            "request_info": redact_mapping(
                {
                    "transcript_char_count": len(canon["transcript"]),
                    "transcript_word_count": len(canon["transcript"].split()),
                    "block_count": len(canon.get("blocks", [])) or 1,
                    "transcript_sha256": hashlib.sha256(canon["transcript"].encode("utf-8")).hexdigest(),
                    **safe_extra,
                }
            ),
        }
        _atomic_write_json(meta_path, metadata)

        index = self._load_index()
        index["updated_at_utc"] = ts.isoformat()
        index["entries"][fp] = {
            "wav_file": f"entries/{wav_path.name}",
            "meta_file": f"entries/{meta_path.name}",
            "model": metadata["model"],
            "voice": metadata["voice"],
            "duration_seconds": metadata["duration_seconds"],
            "byte_size": metadata["byte_size"],
            "created_at_utc": metadata["created_at_utc"],
            "source_mode": source_mode,
        }
        _atomic_write_json(self.index_path, index)

        return CacheLookupResult(
            hit=True,
            fingerprint=fp,
            wav_path=wav_path,
            meta_path=meta_path,
            wav_bytes=bytes(wav_bytes),
            wav_info=wav_info,
            metadata=metadata,
            reason="stored",
        )

    def summary(self) -> dict[str, Any]:
        """Read-only summary of cached entries (never modifies or deletes files)."""
        index = self._load_index()
        entries = index.get("entries") or {}
        total_bytes = sum(int(e.get("byte_size", 0) or 0) for e in entries.values() if isinstance(e, dict))
        return {
            "cache_dir": str(self.cache_dir),
            "index_exists": self.index_path.is_file(),
            "entry_count": len(entries),
            "total_wav_bytes": total_bytes,
            "updated_at_utc": index.get("updated_at_utc"),
        }
