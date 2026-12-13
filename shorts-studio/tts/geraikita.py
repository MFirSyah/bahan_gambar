"""GeraiKita AI — ElevenLabs TTS Adapter & Forward-Only Migration Gate (Future Production ONLY).

Official documentation references:
  - Speech API:     https://ai.geraikita.com/docs/suara
  - Authentication: https://ai.geraikita.com/docs/autentikasi
  - Endpoint:       POST https://ai.geraikita.com/v1/audio/speech
  - Model:          elevenlabs-tts
  - Response:       raw MP3 binary (NEVER JSON-decoded on 200 OK!)
  - Max input:      1,000 characters per request (default conservative chunk size: 925 chars)
  - Documented cost: 100 GP per successful request (`X-Geraikita-GP-Charged` header reports actual)

Hard security & scope invariants:
  - API key loaded manually from gitignored `.env` (`GERAIKITA_API_KEY`).
  - NEVER hardcoded, printed, logged, stored in manifests/cache, or exposed to browser code.
  - NEVER sends unsupported wire fields (`speed`, `pitch`, `emotion`, `ssml`, `delivery`, etc.).
  - NEVER silently falls back to another provider or voice on error or unknown category.
  - Provider-isolated SHA-256 cache (`provider`, `model`, `voice`, `narration_hash`, `chunk_index`,
    `response_format="mp3"`): NEVER reuses Gemini WAV cache entries as GeraiKita audio.
  - Forward-only activation gate: locked to Gemini for ALL 9 protected legacy episodes
    (`ep003`–`ep008` in `batch_20261207_siaran_0112`, `ep009`–`ep011` in `batch_20261207_flannan_1900`),
    and locked for ANY ambiguous/missing episode ID. Unlocks GeraiKita as default ONLY for
    newly created future batches AFTER all 9 legacy episodes are verified `QA_PASSED`.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import tempfile
import unicodedata
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence

from .config import (
    DEFAULT_CACHE_DIR,
    DEFAULT_ENV_PATH,
    DEFAULT_PROVIDER as GEMINI_PROVIDER,
    DEFAULT_WORKSPACE_ROOT,
    INLINE_TAG_RE,
    EnvLoadStatus,
    get_api_key,
    load_env_safely,
)
from .errors import (
    TTSAuthError,
    TTSBadRequestError,
    TTSConfigError,
    TTSConnectionError,
    TTSError,
    TTSInvalidAudioError,
    TTSNotFoundError,
    TTSPaymentRequiredError,
    TTSRateLimitError,
    TTSServerError,
    TTSTimeoutError,
    parse_retry_after,
)
from .redact import redact_mapping, redact_text, register_secret
from .wav_utils import WavInfo, validate_wav_bytes

GERAIKITA_PROVIDER = "geraikita_elevenlabs"
GERAIKITA_MANIFEST_PROVIDER = "geraikita"
GERAIKITA_ENDPOINT = "https://ai.geraikita.com/v1/audio/speech"
GERAIKITA_DOCS_SPEECH_URL = "https://ai.geraikita.com/docs/suara"
GERAIKITA_DOCS_AUTH_URL = "https://ai.geraikita.com/docs/autentikasi"
GERAIKITA_MODEL = "elevenlabs-tts"
GERAIKITA_RESPONSE_FORMAT = "mp3"
GERAIKITA_MAX_INPUT_CHARS = 1000
GERAIKITA_DEFAULT_CHUNK_CHARS = 925
GERAIKITA_MIN_CHUNK_CHARS = 100
GERAIKITA_DEFAULT_TIMEOUT_S = 120.0
GERAIKITA_COST_GP_PER_REQUEST = 100
GERAIKITA_API_KEY_ENV = "GERAIKITA_API_KEY"
GERAIKITA_GP_CHARGED_HEADER = "X-Geraikita-GP-Charged"
GERAIKITA_CACHE_SCHEMA_VERSION = "1.0.0"
GERAIKITA_CACHE_SUBDIR = "geraikita"
GERAIKITA_CACHE_INDEX_FILENAME = "geraikita.cache.json"
DEFAULT_GERAIKITA_CONFIG_PATH = DEFAULT_WORKSPACE_ROOT / "docs" / "geraikita_tts_config.json"

UNKNOWN_REMOTE_RESULT = "UNKNOWN_REMOTE_RESULT"

# Strict wire payload allowlist (documented GeraiKita ElevenLabs TTS contract ONLY)
GERAIKITA_ALLOWED_WIRE_KEYS: frozenset[str] = frozenset(
    {"model", "voice", "input", "response_format"}
)
GERAIKITA_FORBIDDEN_WIRE_KEYS: frozenset[str] = frozenset(
    {
        "speed",
        "speaking_rate",
        "pitch",
        "emotion",
        "style",
        "delivery",
        "ssml",
        "prosody",
        "stability",
        "similarity_boost",
        "voice_settings",
        "language",
        "language_code",
        "speech_metadata",
    }
)

# Authoritative batch-level selectable voice options (NO silent default, NO category mapping!)
VOICE_OPTIONS: dict[str, dict[str, str]] = {
    "laura": {
        "name": "Laura",
        "voice_id": "laura",
    },
    "arnold": {
        "name": "Arnold",
        "voice_id": "arnold",
    },
}
SUPPORTED_VOICES: frozenset[str] = frozenset(VOICE_OPTIONS.keys())

# Complete 21-voice catalog documented by GeraiKita `elevenlabs-tts` (used strictly for
# legacy cache key isolation / audit reference — NEVER for allowing unapproved batch voices).
GERAIKITA_DOCUMENTED_VOICES: frozenset[str] = frozenset(
    {
        "sarah",
        "laura",
        "alice",
        "matilda",
        "jessica",
        "lily",
        "river",
        "george",
        "roger",
        "brian",
        "charlie",
        "callum",
        "liam",
        "will",
        "eric",
        "chris",
        "daniel",
        "bill",
        "antoni",
        "arnold",
        "adam",
    }
)

# Automatic category -> voice mapping is DISABLED for all new batches.
# Kept strictly as empty active map + read-only historical reference from prior draft.
CATEGORY_VOICE_MAP: dict[str, str] = {}
HISTORICAL_CATEGORY_VOICE_MAP: dict[str, str] = {
    "fiction": "callum",
    "folklore": "sarah",
    "true_story": "liam",
}

# Human-readable category display labels (for documentation/preflight only)
CATEGORY_DISPLAY_NAMES: dict[str, str] = {
    "fiction": "Horor & Misteri Psikologis",
    "folklore": "Urban Legend & Folklore",
    "true_story": "Kisah Nyata Misterius",
}

# Creative voice-direction baseline retained locally as non-wire editorial metadata (Part E6)
CREATIVE_DIRECTION_METADATA: dict[str, Any] = {
    "tone": "mysterious, not sleepy",
    "energy": "lively and engaging",
    "tension_arc": "gradually increasing tension",
    "hook_feel": "curiosity-building",
    "language": "clear Indonesian (id-ID)",
    "rhythm": "natural pauses and rhythm expressed through punctuation and paragraphing",
    "non_transferable_gemini_controls": [
        "Part.speech_metadata.style (Gemini Interactions API sustained style header)",
        "Inline angle-bracket vocal tags (e.g. <short pause>, <whisper>, <sigh>, <gasp>)",
        "Explicit speed / speaking_rate parameter (unsupported by GeraiKita elevenlabs-tts)",
        "Explicit pitch / prosody / SSML markup tags (unsupported; must not be sent)",
        "Native 24 kHz uncompressed WAV binary response (GeraiKita returns raw MP3 binary)",
    ],
}

# The 9 immutable/protected existing videos that MUST remain permanently bound to Gemini (Part E9)
PROTECTED_LEGACY_BATCH_EPISODES: dict[str, tuple[str, ...]] = {
    "batch_20261207_siaran_0112": (
        "ep003_siaran_pukul_0112_p01",
        "ep004_siaran_pukul_0112_p02",
        "ep005_siaran_pukul_0112_p03",
        "ep006_siaran_pukul_0112_p04",
        "ep007_siaran_pukul_0112_p05",
        "ep008_siaran_pukul_0112_p06",
    ),
    "batch_20261207_flannan_1900": (
        "ep009_mercusuar_flannan_p01",
        "ep010_mercusuar_flannan_p02",
        "ep011_mercusuar_flannan_p03",
    ),
}
PROTECTED_LEGACY_EPISODE_IDS: frozenset[str] = frozenset(
    eid for eids in PROTECTED_LEGACY_BATCH_EPISODES.values() for eid in eids
)
PROTECTED_LEGACY_BATCH_IDS: frozenset[str] = frozenset(PROTECTED_LEGACY_BATCH_EPISODES.keys())

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?…])(?:[\"”’)\]]*)\s+")
_CLAUSE_SPLIT_RE = re.compile(r"(?<=[,;:\-–—])\s+")


# ---------------------------------------------------------------------------
# Voice Resolution & Environment Helpers
# ---------------------------------------------------------------------------


def check_geraikita_env(env_path: str | Path | None = None) -> EnvLoadStatus:
    """Boolean-only check for `GERAIKITA_API_KEY` presence in `.env` / environment."""
    return load_env_safely(
        env_path=env_path or DEFAULT_ENV_PATH,
        api_key_env_var=GERAIKITA_API_KEY_ENV,
        override=False,
    )


def is_geraikita_provider(provider: str | None) -> bool:
    """Return True when *provider* denotes GeraiKita ElevenLabs TTS (`geraikita` or `geraikita_elevenlabs`)."""
    cleaned = str(provider or "").strip().lower()
    return cleaned in {GERAIKITA_PROVIDER, GERAIKITA_MANIFEST_PROVIDER}


def resolve_voice_for_category(category_id: str, *, allow_case_insensitive: bool = True) -> str:
    """Disabled: automatic category -> voice mapping is forbidden for new batches.

    Always raises `TTSConfigError` so callers must pass an explicit batch-level voice
    selected by the user (`laura` or `arnold`).
    """
    _ = allow_case_insensitive
    raise TTSConfigError(
        f"Automatic category-to-voice mapping is disabled (requested category_id={category_id!r}). "
        "All story categories (fiction, folklore, true_story) MUST use the explicit batch-level "
        "voice chosen by the user: 'laura' (Laura) or 'arnold' (Arnold)."
    )


def normalize_geraikita_voice(
    voice: str | None,
    *,
    allow_documented_legacy: bool = False,
) -> str:
    """Validate and normalize a GeraiKita voice ID (strictly `laura` or `arnold` for batches).

    Never selects a silent default. Pass `allow_documented_legacy=True` ONLY when
    computing/inspecting legacy cache fingerprints for cache isolation verification.
    """
    cleaned = str(voice or "").strip().lower()
    if not cleaned:
        raise TTSConfigError(
            "GeraiKita batch voice_id cannot be empty. "
            "Explicitly choose one of: 'laura' (Laura), 'arnold' (Arnold)."
        )
    if cleaned in VOICE_OPTIONS:
        return cleaned
    if allow_documented_legacy and cleaned in GERAIKITA_DOCUMENTED_VOICES:
        return cleaned
    allowed = ", ".join(f"{k!r} ({v['name']})" for k, v in VOICE_OPTIONS.items())
    raise TTSConfigError(
        f"Unsupported GeraiKita batch voice {voice!r}. Allowed batch voice options: {allowed}. "
        "Silent default or fallback is forbidden."
    )


def get_voice_option(voice: str | None) -> dict[str, str]:
    """Return canonical `{'name': ..., 'voice_id': ...}` option for `laura` or `arnold`."""
    vid = normalize_geraikita_voice(voice)
    return dict(VOICE_OPTIONS[vid])


def build_manifest_tts_metadata(voice: str | None) -> dict[str, str]:
    """Build canonical `batch_manifest.json['tts']` metadata object for a selected voice."""
    opt = get_voice_option(voice)
    return {
        "provider": GERAIKITA_MANIFEST_PROVIDER,
        "model": GERAIKITA_MODEL,
        "voice_name": opt["name"],
        "voice_id": opt["voice_id"],
    }


def validate_manifest_tts_metadata(tts_meta: Mapping[str, Any] | None) -> dict[str, str]:
    """Strictly validate a persisted `batch_manifest.json['tts']` metadata block."""
    if not isinstance(tts_meta, Mapping):
        raise TTSConfigError(
            "Missing or invalid batch manifest 'tts' metadata. "
            "Expected {'provider': 'geraikita', 'model': 'elevenlabs-tts', 'voice_name': ..., 'voice_id': ...}."
        )
    provider = str(tts_meta.get("provider") or "").strip().lower()
    if not is_geraikita_provider(provider):
        raise TTSConfigError(
            f"Unsupported manifest tts.provider {tts_meta.get('provider')!r}; expected 'geraikita'."
        )
    model = str(tts_meta.get("model") or "").strip()
    if model != GERAIKITA_MODEL:
        raise TTSConfigError(
            f"Unsupported manifest tts.model {tts_meta.get('model')!r}; expected {GERAIKITA_MODEL!r}."
        )
    opt = get_voice_option(tts_meta.get("voice_id"))
    raw_name = tts_meta.get("voice_name")
    if raw_name is not None and str(raw_name).strip():
        if str(raw_name).strip().casefold() != opt["name"].casefold():
            raise TTSConfigError(
                f"Manifest tts.voice_name mismatch: got {raw_name!r} for voice_id={opt['voice_id']!r}, "
                f"expected {opt['name']!r}."
            )
    return {
        "provider": GERAIKITA_MANIFEST_PROVIDER,
        "model": GERAIKITA_MODEL,
        "voice_name": opt["name"],
        "voice_id": opt["voice_id"],
    }


def _resolve_explicit_or_manifest_voice(
    *,
    voice: str | None = None,
    manifest_tts: Mapping[str, Any] | None = None,
) -> dict[str, str]:
    """Resolve canonical voice option from explicit `voice` and/or `manifest_tts` (no default!)."""
    mf_opt: dict[str, str] | None = None
    if manifest_tts is not None:
        mf_valid = validate_manifest_tts_metadata(manifest_tts)
        mf_opt = {"name": mf_valid["voice_name"], "voice_id": mf_valid["voice_id"]}

    if voice is not None:
        exp_opt = get_voice_option(voice)
        if mf_opt is not None and exp_opt["voice_id"] != mf_opt["voice_id"]:
            raise TTSConfigError(
                f"Batch voice mismatch: manifest is locked to {mf_opt['voice_id']!r} ({mf_opt['name']}), "
                f"cannot use {exp_opt['voice_id']!r} ({exp_opt['name']}). Mixing voices in one batch is forbidden."
            )
        return exp_opt

    if mf_opt is not None:
        return mf_opt

    raise TTSConfigError(
        "No batch voice selected. Explicitly provide 'voice' ('laura' or 'arnold') or valid 'manifest_tts'. "
        "Automatic defaults and category-based voice mapping are forbidden."
    )


def resolve_batch_voice(
    *,
    voice: str | None = None,
    batch_type: str = "standalone",
    batch_story_type: str | None = None,
    episode_story_types: Sequence[str] | None = None,
    episode_count: int | None = None,
) -> dict[str, Any]:
    """Resolve ONE user-selected voice (`laura` or `arnold`) uniformly for every episode in a batch.

    All categories (`fiction`, `folklore`, `true_story`) follow the batch voice choice;
    `batch_story_type` and `episode_story_types` are retained only as non-voice editorial metadata.
    """
    opt = get_voice_option(voice)
    vid = opt["voice_id"]
    if episode_story_types is not None:
        count = len(episode_story_types)
    elif episode_count is not None:
        count = int(episode_count)
    else:
        count = 1
    return {
        "batch_type": batch_type,
        "selection_mode": "explicit_batch_level",
        "locked_single_voice": True,
        "provider": GERAIKITA_MANIFEST_PROVIDER,
        "model": GERAIKITA_MODEL,
        "voice_name": opt["name"],
        "voice_id": vid,
        "voice": vid,
        "default_voice": vid,
        "category_id": str(batch_story_type).strip().lower() if batch_story_type else None,
        "episode_voices": [vid] * max(0, count),
    }


def sanitize_text_for_geraikita(text: str) -> tuple[str, list[str]]:
    """Normalize Unicode/whitespace and strip non-transferable Gemini `<inline vocal tags>`.

    Returns `(clean_text, stripped_tags)` so callers can report non-transferable controls.
    Never modifies spoken Indonesian words.
    """
    nfc = unicodedata.normalize("NFC", str(text or ""))
    unified = nfc.replace("\r\n", "\n").replace("\r", "\n")
    stripped_tags: list[str] = []

    def _replace_tag(match: re.Match[str]) -> str:
        tag = match.group(1).strip().lower()
        stripped_tags.append(f"<{tag}>")
        if "long pause" in tag:
            return "... "
        if "pause" in tag:
            return ", "
        return " "

    without_tags = INLINE_TAG_RE.sub(_replace_tag, unified)
    paragraphs = [re.sub(r"[ \t]+", " ", p).strip() for p in re.split(r"\n{2,}", without_tags)]
    cleaned_paragraphs = []
    for p in paragraphs:
        lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in p.split("\n")]
        joined = " ".join(ln for ln in lines if ln)
        joined = re.sub(r"\s+([,.;:!?])", r"\1", joined)
        joined = re.sub(r",\s*,+", ",", joined)
        if joined:
            cleaned_paragraphs.append(joined)
    return "\n\n".join(cleaned_paragraphs).strip(), stripped_tags


# ---------------------------------------------------------------------------
# Conservative Chunking (<= 1,000 hard limit, default ~925 chars, exact reconstruction)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class TextChunk:
    """One verified narration chunk safe for `POST /v1/audio/speech` (`<= 1000` chars)."""

    chunk_index: int
    total_chunks: int
    text: str
    char_count: int
    separator_before: str
    boundary_type: str  # "start" | "paragraph" | "sentence" | "clause" | "word"


def _split_unit_by_words(unit: str, limit: int) -> list[tuple[str, str]]:
    """Split an oversized unit on whitespace boundaries without EVER splitting a word."""
    words = unit.split(" ")
    parts: list[tuple[str, str]] = []
    cur = ""
    for w in words:
        if len(w) > limit:
            raise TTSBadRequestError(
                f"Single unbroken token of length {len(w)} exceeds GeraiKita chunk limit ({limit} chars). "
                "Refusing to truncate or split inside a word."
            )
        if not cur:
            cur = w
        elif len(cur) + 1 + len(w) <= limit:
            cur = f"{cur} {w}"
        else:
            parts.append((cur, "word"))
            cur = w
    if cur:
        parts.append((cur, "word"))
    return parts


def _split_paragraph_to_segments(paragraph: str, limit: int) -> list[tuple[str, str]]:
    """Return `(segment_text, boundary_kind_before)` preferring sentence -> clause -> word splits."""
    if len(paragraph) <= limit:
        return [(paragraph, "paragraph")]

    sentences = [s for s in _SENTENCE_SPLIT_RE.split(paragraph) if s]
    out: list[tuple[str, str]] = []
    for s_idx, sent in enumerate(sentences):
        kind = "paragraph" if s_idx == 0 else "sentence"
        if len(sent) <= limit:
            out.append((sent, kind))
            continue
        clauses = [c for c in _CLAUSE_SPLIT_RE.split(sent) if c]
        for c_idx, clause in enumerate(clauses):
            ckind = kind if c_idx == 0 else "clause"
            if len(clause) <= limit:
                out.append((clause, ckind))
            else:
                wparts = _split_unit_by_words(clause, limit)
                for w_idx, (wp, _) in enumerate(wparts):
                    out.append((wp, ckind if w_idx == 0 else "word"))
    return out


def normalize_for_chunking(text: str) -> str:
    """Canonical paragraph/whitespace normalization preserving exact words and punctuation."""
    nfc = unicodedata.normalize("NFC", str(text or ""))
    unified = nfc.replace("\r\n", "\n").replace("\r", "\n")
    paras = re.split(r"\n{2,}", unified)
    cleaned: list[str] = []
    for p in paras:
        single = re.sub(r"[ \t]*\n[ \t]*", " ", p)
        single = re.sub(r"[ \t]+", " ", single).strip()
        if single:
            cleaned.append(single)
    return "\n\n".join(cleaned)


def reconstruct_from_chunks(chunks: Sequence[TextChunk]) -> str:
    """Reconstruct exact normalized narration text from ordered `TextChunk` items."""
    parts: list[str] = []
    for i, ch in enumerate(chunks):
        if i > 0:
            parts.append(ch.separator_before)
        parts.append(ch.text)
    return "".join(parts)


def chunk_narration_text(
    text: str,
    *,
    target_max_chars: int = GERAIKITA_DEFAULT_CHUNK_CHARS,
    hard_limit: int = GERAIKITA_MAX_INPUT_CHARS,
) -> tuple[list[TextChunk], str]:
    """Split narration text conservatively into `<= target_max_chars` chunks (`<= 1000` hard).

    Prefers paragraph boundaries, then sentence boundaries, then clause boundaries,
    then word boundaries. NEVER truncates text or splits inside a word, and verifies
    exact string reconstruction against the normalized input before returning.
    """
    if hard_limit > GERAIKITA_MAX_INPUT_CHARS or hard_limit < GERAIKITA_MIN_CHUNK_CHARS:
        raise TTSConfigError(
            f"hard_limit must be within [{GERAIKITA_MIN_CHUNK_CHARS}, {GERAIKITA_MAX_INPUT_CHARS}], got {hard_limit}."
        )
    if target_max_chars < GERAIKITA_MIN_CHUNK_CHARS or target_max_chars > hard_limit:
        raise TTSConfigError(
            f"target_max_chars must be within [{GERAIKITA_MIN_CHUNK_CHARS}, {hard_limit}], got {target_max_chars}."
        )

    normalized = normalize_for_chunking(text)
    if not normalized:
        raise TTSBadRequestError("Cannot chunk empty narration text for GeraiKita TTS.")

    paragraphs = normalized.split("\n\n")
    raw_chunks: list[tuple[str, str, str]] = []  # (text, sep_before, boundary_type)
    cur_text = ""
    cur_sep_before = ""
    cur_boundary = "start"

    for p_idx, para in enumerate(paragraphs):
        segs = _split_paragraph_to_segments(para, target_max_chars)
        for s_idx, (seg_text, seg_kind) in enumerate(segs):
            sep = "\n\n" if (p_idx > 0 and s_idx == 0) else " "
            if not cur_text:
                cur_text = seg_text
                cur_sep_before = "" if not raw_chunks else sep
                cur_boundary = "start" if not raw_chunks else seg_kind
            elif len(cur_text) + len(sep) + len(seg_text) <= target_max_chars:
                cur_text = f"{cur_text}{sep}{seg_text}"
            else:
                raw_chunks.append((cur_text, cur_sep_before, cur_boundary))
                cur_text = seg_text
                cur_sep_before = sep
                cur_boundary = seg_kind

    if cur_text:
        raw_chunks.append((cur_text, cur_sep_before, cur_boundary))

    total = len(raw_chunks)
    result = [
        TextChunk(
            chunk_index=idx,
            total_chunks=total,
            text=ct,
            char_count=len(ct),
            separator_before=sep_b,
            boundary_type=btype,
        )
        for idx, (ct, sep_b, btype) in enumerate(raw_chunks)
    ]

    # Strict invariants: every chunk <= hard_limit and exact reconstruction == normalized
    for ch in result:
        if ch.char_count == 0 or ch.char_count > hard_limit:
            raise TTSBadRequestError(
                f"Chunk {ch.chunk_index} violated character limit: {ch.char_count} (hard max {hard_limit})."
            )
    rebuilt = reconstruct_from_chunks(result)
    if rebuilt != normalized:
        raise TTSBadRequestError(
            "Chunk reconstruction verification failed: reconstructed text does not exactly match "
            f"normalized narration (orig_len={len(normalized)}, rebuilt_len={len(rebuilt)})."
        )
    return result, normalized


# ---------------------------------------------------------------------------
# Strict Wire Payload & Request Header Builders
# ---------------------------------------------------------------------------


def build_geraikita_payload(
    text: str,
    voice: str,
    *,
    model: str = GERAIKITA_MODEL,
    response_format: str = GERAIKITA_RESPONSE_FORMAT,
    extra_fields: Mapping[str, Any] | None = None,
) -> dict[str, str]:
    """Build and strictly validate the exact GeraiKita `POST /v1/audio/speech` JSON payload.

    Rejects ANY unsupported or extra fields (including `speed`, `pitch`, `emotion`, `ssml`).
    """
    if extra_fields:
        bad_keys = sorted(str(k) for k in extra_fields.keys())
        raise TTSBadRequestError(
            f"Unsupported GeraiKita TTS wire field(s) rejected: {bad_keys}. "
            f"Allowed keys are strictly: {sorted(GERAIKITA_ALLOWED_WIRE_KEYS)}."
        )
    clean_model = str(model or "").strip()
    if clean_model != GERAIKITA_MODEL:
        raise TTSConfigError(
            f"Unsupported GeraiKita TTS model {model!r}. Expected {GERAIKITA_MODEL!r}."
        )
    clean_fmt = str(response_format or "").strip().lower()
    if clean_fmt != GERAIKITA_RESPONSE_FORMAT:
        raise TTSConfigError(
            f"Unsupported GeraiKita TTS response_format {response_format!r}. Expected 'mp3'."
        )
    clean_voice = normalize_geraikita_voice(voice)
    clean_input = str(text or "").strip()
    if not clean_input:
        raise TTSBadRequestError("GeraiKita TTS input text cannot be empty.")
    if len(clean_input) > GERAIKITA_MAX_INPUT_CHARS:
        raise TTSBadRequestError(
            f"GeraiKita TTS input length ({len(clean_input)} chars) exceeds maximum "
            f"{GERAIKITA_MAX_INPUT_CHARS} chars per request. Chunk text first."
        )
    payload = {
        "model": clean_model,
        "voice": clean_voice,
        "input": clean_input,
        "response_format": clean_fmt,
    }
    validate_geraikita_payload(payload)
    return payload


def validate_geraikita_payload(payload: Mapping[str, Any]) -> None:
    """Assert payload contains ONLY the 4 documented GeraiKita wire keys and valid values."""
    keys = set(payload.keys())
    unknown = sorted(keys - GERAIKITA_ALLOWED_WIRE_KEYS)
    missing = sorted(GERAIKITA_ALLOWED_WIRE_KEYS - keys)
    if unknown:
        raise TTSBadRequestError(
            f"Forbidden/unsupported GeraiKita wire field(s): {unknown}. "
            f"Never send unsupported parameters such as 'speed', 'pitch', 'emotion', or 'ssml'."
        )
    if missing:
        raise TTSBadRequestError(f"Missing required GeraiKita wire field(s): {missing}.")
    if payload["model"] != GERAIKITA_MODEL:
        raise TTSBadRequestError(f"Invalid model {payload['model']!r}; expected {GERAIKITA_MODEL!r}.")
    if payload["response_format"] != GERAIKITA_RESPONSE_FORMAT:
        raise TTSBadRequestError(
            f"Invalid response_format {payload['response_format']!r}; expected {GERAIKITA_RESPONSE_FORMAT!r}."
        )
    normalize_geraikita_voice(str(payload["voice"]))
    inp = payload["input"]
    if not isinstance(inp, str) or not inp.strip() or len(inp) > GERAIKITA_MAX_INPUT_CHARS:
        raise TTSBadRequestError(
            f"Invalid 'input': must be a non-empty string with <= {GERAIKITA_MAX_INPUT_CHARS} chars."
        )


def build_geraikita_headers(api_key: str) -> dict[str, str]:
    """Construct HTTP headers for GeraiKita API and register the key for redaction."""
    cleaned = str(api_key or "").strip()
    if not cleaned:
        raise TTSAuthError(
            f"Missing {GERAIKITA_API_KEY_ENV}. Add it manually to the gitignored '.env' file.",
            http_status=401,
        )
    register_secret(cleaned)
    return {
        "Authorization": f"Bearer {cleaned}",
        "Content-Type": "application/json",
        "Accept": "audio/mpeg, application/octet-stream",
    }


def parse_gp_charged_header(headers: Mapping[str, str] | None) -> int | None:
    """Extract integer GP charged from `X-Geraikita-GP-Charged` header when returned."""
    if not headers:
        return None
    low = {str(k).lower(): str(v).strip() for k, v in headers.items()}
    raw = low.get(GERAIKITA_GP_CHARGED_HEADER.lower())
    if not raw:
        return None
    try:
        return int(float(raw))
    except ValueError:
        return None


# ---------------------------------------------------------------------------
# MP3 Binary Validation & FFmpeg Assembly to Canonical WAV
# ---------------------------------------------------------------------------


def validate_mp3_bytes(data: bytes) -> dict[str, Any]:
    """Validate that HTTP 200 payload is raw MP3 binary (NOT JSON/HTML/empty error body)."""
    if not isinstance(data, (bytes, bytearray)) or len(data) < 16:
        raise TTSInvalidAudioError(
            f"GeraiKita response is empty or too short to be valid MP3 ({len(data) if data else 0} bytes)."
        )
    raw = bytes(data)
    head = raw[:32].lstrip()
    if head.startswith(b"{") or head.startswith(b"[") or head.startswith(b"<"):
        raise TTSInvalidAudioError(
            "GeraiKita response looks like JSON/HTML text instead of raw MP3 binary."
        )
    has_id3 = raw[:3] == b"ID3"
    has_mpeg_sync = raw[0] == 0xFF and (raw[1] & 0xE0) == 0xE0
    if not has_id3 and not has_mpeg_sync:
        # Allow small leading zero padding before MPEG frame sync
        sync_offset = -1
        for i in range(min(256, len(raw) - 2)):
            if raw[i] == 0xFF and (raw[i + 1] & 0xE0) == 0xE0:
                sync_offset = i
                break
        if sync_offset < 0:
            raise TTSInvalidAudioError(
                f"Invalid MP3 binary header (first 4 bytes: {raw[:4].hex()}). "
                "Expected ID3 tag or MPEG audio frame sync (0xFF 0xE0)."
            )
    return {
        "byte_size": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "has_id3": has_id3,
        "has_mpeg_sync": has_mpeg_sync,
        "format": "mp3",
    }


def save_validated_mp3(data: bytes, path: str | Path, *, overwrite: bool = False) -> dict[str, Any]:
    """Atomically write validated raw MP3 binary to disk."""
    info = validate_mp3_bytes(data)
    dst = Path(path)
    if dst.exists() and not overwrite:
        raise FileExistsError(f"Refusing to overwrite existing MP3 file: {dst}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".mp3tmp_", suffix=".tmp", dir=str(dst.parent))
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, dst)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise
    return info


def assemble_mp3_chunks_to_wav(
    mp3_paths: Sequence[str | Path],
    output_wav_path: str | Path,
    *,
    sample_rate_hz: int = 24000,
    channels: int = 1,
    ffmpeg_bin: str = "ffmpeg",
) -> WavInfo:
    """Decode and join ordered MP3 chunk binaries into one canonical PCM16 WAV via FFmpeg.

    Preserves exact chunk order, enforces target sample rate/channels, and verifies
    resulting WAV header, duration (> 0), and integrity via `validate_wav_bytes`.
    """
    paths = [Path(p).resolve() for p in mp3_paths]
    if not paths:
        raise TTSInvalidAudioError("Cannot assemble WAV from empty list of MP3 chunks.")
    for p in paths:
        if not p.is_file():
            raise TTSInvalidAudioError(f"Missing MP3 chunk file: {p}")
        validate_mp3_bytes(p.read_bytes())

    out_wav = Path(output_wav_path).resolve()
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_wav = tempfile.mkstemp(prefix=".wavtmp_", suffix=".wav", dir=str(out_wav.parent))
    os.close(fd)

    try:
        if len(paths) == 1:
            cmd = [
                ffmpeg_bin,
                "-y",
                "-v",
                "error",
                "-i",
                str(paths[0]),
                "-vn",
                "-acodec",
                "pcm_s16le",
                "-ar",
                str(int(sample_rate_hz)),
                "-ac",
                str(int(channels)),
                tmp_wav,
            ]
        else:
            cmd = [ffmpeg_bin, "-y", "-v", "error"]
            for p in paths:
                cmd.extend(["-i", str(p)])
            filter_inputs = "".join(f"[{i}:a]" for i in range(len(paths)))
            cmd.extend(
                [
                    "-filter_complex",
                    f"{filter_inputs}concat=n={len(paths)}:v=0:a=1[aout]",
                    "-map",
                    "[aout]",
                    "-acodec",
                    "pcm_s16le",
                    "-ar",
                    str(int(sample_rate_hz)),
                    "-ac",
                    str(int(channels)),
                    tmp_wav,
                ]
            )
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise TTSInvalidAudioError(
                f"FFmpeg failed assembling {len(paths)} MP3 chunk(s) to WAV "
                f"(exit={proc.returncode}): {proc.stderr.strip()}"
            )
        raw_wav = Path(tmp_wav).read_bytes()
        wav_info = validate_wav_bytes(raw_wav)
        if wav_info.duration_seconds <= 0.0:
            raise TTSInvalidAudioError("Assembled WAV duration is 0 seconds.")
        if wav_info.sample_rate != int(sample_rate_hz) or wav_info.channels != int(channels):
            raise TTSInvalidAudioError(
                f"Assembled WAV format mismatch: got {wav_info.sample_rate}Hz/{wav_info.channels}ch, "
                f"expected {sample_rate_hz}Hz/{channels}ch."
            )
        os.replace(tmp_wav, out_wav)
        return wav_info
    except Exception:
        try:
            os.unlink(tmp_wav)
        except OSError:
            pass
        raise


# ---------------------------------------------------------------------------
# Provider-Isolated SHA-256 Chunk Cache (NEVER reuses Gemini audio!)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class GeraiKitaCacheKey:
    """Canonical chunk cache identity — includes provider, model, voice, narration hash & chunk index."""

    narration_hash: str
    chunk_index: int
    total_chunks: int
    chunk_text: str
    voice: str
    model: str = GERAIKITA_MODEL
    provider: str = GERAIKITA_PROVIDER
    response_format: str = GERAIKITA_RESPONSE_FORMAT

    def canonical_payload(self) -> dict[str, Any]:
        return {
            "schema_version": GERAIKITA_CACHE_SCHEMA_VERSION,
            "provider": self.provider.strip(),
            "model": self.model.strip(),
            "voice": normalize_geraikita_voice(self.voice, allow_documented_legacy=True),
            "response_format": self.response_format.strip().lower(),
            "narration_hash": self.narration_hash.strip().lower(),
            "chunk_index": int(self.chunk_index),
            "total_chunks": int(self.total_chunks),
            "chunk_sha256": hashlib.sha256(
                unicodedata.normalize("NFC", self.chunk_text).encode("utf-8")
            ).hexdigest(),
        }

    def sha256(self) -> str:
        blob = json.dumps(self.canonical_payload(), sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def compute_narration_sha256(normalized_narration: str) -> str:
    return hashlib.sha256(
        unicodedata.normalize("NFC", normalized_narration).encode("utf-8")
    ).hexdigest()


class GeraiKitaChunkCache:
    """Isolated MP3 chunk cache under `<cache_dir>/geraikita/` (never shares Gemini `entries/*.wav`)."""

    def __init__(self, cache_root: str | Path = DEFAULT_CACHE_DIR) -> None:
        self.root_dir = Path(cache_root) / GERAIKITA_CACHE_SUBDIR
        self.entries_dir = self.root_dir / "chunks"
        self.index_path = self.root_dir / GERAIKITA_CACHE_INDEX_FILENAME

    def entry_paths(self, fingerprint: str) -> tuple[Path, Path]:
        fp = fingerprint.strip().lower()
        return self.entries_dir / f"{fp}.mp3", self.entries_dir / f"{fp}.meta.json"

    def _load_index(self) -> dict[str, Any]:
        if not self.index_path.is_file():
            return {
                "schema_version": GERAIKITA_CACHE_SCHEMA_VERSION,
                "provider": GERAIKITA_PROVIDER,
                "entries": {},
            }
        try:
            data = json.loads(self.index_path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("entries"), dict):
                return data
        except Exception:
            pass
        return {
            "schema_version": GERAIKITA_CACHE_SCHEMA_VERSION,
            "provider": GERAIKITA_PROVIDER,
            "entries": {},
        }

    def lookup(self, key: GeraiKitaCacheKey, *, load_bytes: bool = True) -> dict[str, Any]:
        if key.provider != GERAIKITA_PROVIDER:
            return {"hit": False, "fingerprint": key.sha256(), "reason": "provider_isolation_rejected"}
        fp = key.sha256()
        mp3_path, meta_path = self.entry_paths(fp)
        if not mp3_path.is_file() or not meta_path.is_file():
            return {"hit": False, "fingerprint": fp, "reason": "miss_not_found"}
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            return {"hit": False, "fingerprint": fp, "reason": "invalid_corrupt_metadata"}
        canon = key.canonical_payload()
        if (
            not isinstance(meta, dict)
            or meta.get("provider") != GERAIKITA_PROVIDER
            or meta.get("model") != key.model
            or meta.get("voice") != canon["voice"]
            or meta.get("response_format") != canon["response_format"]
            or meta.get("narration_hash") != key.narration_hash.lower()
            or meta.get("chunk_index") != int(key.chunk_index)
            or meta.get("chunk_sha256") != canon["chunk_sha256"]
            or str(meta.get("sha256", "")).lower() != fp
        ):
            return {"hit": False, "fingerprint": fp, "reason": "invalid_identity_mismatch"}
        try:
            raw = mp3_path.read_bytes()
            mp3_info = validate_mp3_bytes(raw)
        except (OSError, TTSInvalidAudioError) as exc:
            return {"hit": False, "fingerprint": fp, "reason": f"invalid_mp3:{exc}"}
        if mp3_info["sha256"].lower() != str(meta.get("mp3_sha256", "")).lower():
            return {"hit": False, "fingerprint": fp, "reason": "invalid_mp3_checksum_mismatch"}
        return {
            "hit": True,
            "fingerprint": fp,
            "mp3_path": mp3_path,
            "meta_path": meta_path,
            "mp3_bytes": raw if load_bytes else None,
            "mp3_info": mp3_info,
            "metadata": meta,
            "reason": "hit",
        }

    def store(
        self,
        key: GeraiKitaCacheKey,
        mp3_bytes: bytes,
        *,
        gp_charged: int | None = None,
        source_mode: str = "live",
        now_utc: dt.datetime | None = None,
    ) -> dict[str, Any]:
        fp = key.sha256()
        mp3_path, meta_path = self.entry_paths(fp)
        info = save_validated_mp3(mp3_bytes, mp3_path, overwrite=True)
        ts = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).isoformat()
        canon = key.canonical_payload()
        meta = redact_mapping(
            {
                **canon,
                "sha256": fp,
                "mp3_sha256": info["sha256"],
                "mp3_file": mp3_path.name,
                "byte_size": info["byte_size"],
                "char_count": len(key.chunk_text),
                "estimated_gp": GERAIKITA_COST_GP_PER_REQUEST,
                "actual_gp_charged": gp_charged,
                "source_mode": source_mode,
                "created_at_utc": ts,
            }
        )
        self._write_json_atomic(meta_path, meta)
        index = self._load_index()
        index["updated_at_utc"] = ts
        index["entries"][fp] = {
            "mp3_file": f"chunks/{mp3_path.name}",
            "meta_file": f"chunks/{meta_path.name}",
            "provider": GERAIKITA_PROVIDER,
            "model": canon["model"],
            "voice": canon["voice"],
            "narration_hash": canon["narration_hash"],
            "chunk_index": canon["chunk_index"],
            "byte_size": info["byte_size"],
            "actual_gp_charged": gp_charged,
            "created_at_utc": ts,
        }
        self._write_json_atomic(self.index_path, index)
        return {"hit": True, "fingerprint": fp, "mp3_path": mp3_path, "meta_path": meta_path, "metadata": meta}

    @staticmethod
    def _write_json_atomic(path: Path, data: Any) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix=".gkjson_", suffix=".tmp", dir=str(path.parent))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True) + "\n")
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(tmp, path)
        except Exception:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    def summary(self) -> dict[str, Any]:
        idx = self._load_index()
        entries = idx.get("entries") or {}
        return {
            "provider": GERAIKITA_PROVIDER,
            "cache_dir": str(self.root_dir).replace("\\", "/"),
            "index_exists": self.index_path.is_file(),
            "entry_count": len(entries),
            "total_mp3_bytes": sum(int(e.get("byte_size", 0) or 0) for e in entries.values() if isinstance(e, dict)),
            "updated_at_utc": idx.get("updated_at_utc"),
        }


# ---------------------------------------------------------------------------
# Cost Estimator & Single Batch-Level Authorization Gate (Part E7)
# ---------------------------------------------------------------------------


def estimate_geraikita_batch_cost(
    episodes: Sequence[Mapping[str, Any]],
    *,
    batch_voice: str | None = None,
    manifest_tts: Mapping[str, Any] | None = None,
    batch_type: str = "standalone",
    batch_story_type: str | None = None,
    target_max_chars: int = GERAIKITA_DEFAULT_CHUNK_CHARS,
    cache: GeraiKitaChunkCache | None = None,
    cost_gp_per_request: int = GERAIKITA_COST_GP_PER_REQUEST,
) -> dict[str, Any]:
    """Compute exact chunk counts and estimated GP cost (zero live API calls).

    All episodes in the batch use the SAME explicit user-selected `batch_voice` (`laura` or `arnold`)
    regardless of category (`fiction`, `folklore`, `true_story`). Separates `estimated_gp`
    (pre-call projection) from `actual_gp_charged` (always `None` offline until a real response
    returns `X-Geraikita-GP-Charged`).
    """
    opt = _resolve_explicit_or_manifest_voice(voice=batch_voice, manifest_tts=manifest_tts)
    voice = opt["voice_id"]
    voice_name = opt["name"]

    ep_estimates: list[dict[str, Any]] = []
    total_chunks = 0
    total_cache_hits = 0
    total_live_needed = 0

    for idx, ep in enumerate(episodes, start=1):
        eid = str(ep.get("episode_id") or f"ep_{idx:02d}")
        cat = str(ep.get("story_type") or batch_story_type or "").strip().lower()
        ep_override_voice = ep.get("voice_id") if ep.get("voice_id") is not None else ep.get("voice")
        if ep_override_voice is not None and str(ep_override_voice).strip():
            ev = normalize_geraikita_voice(str(ep_override_voice))
            if ev != voice:
                raise TTSConfigError(
                    f"Voice conflict on episode '{eid}': requested {ev!r}, but batch voice is locked "
                    f"to {voice!r} ({voice_name}). Mixing voices in one batch is forbidden."
                )
        raw_text = str(ep.get("text") or ep.get("tts_transcript") or "")
        clean_text, stripped_tags = sanitize_text_for_geraikita(raw_text)
        chunks, norm_text = chunk_narration_text(clean_text, target_max_chars=target_max_chars)
        narr_hash = compute_narration_sha256(norm_text)

        hits = 0
        if cache is not None:
            for ch in chunks:
                k = GeraiKitaCacheKey(
                    narration_hash=narr_hash,
                    chunk_index=ch.chunk_index,
                    total_chunks=ch.total_chunks,
                    chunk_text=ch.text,
                    voice=voice,
                )
                if cache.lookup(k, load_bytes=False)["hit"]:
                    hits += 1
        misses = len(chunks) - hits
        total_chunks += len(chunks)
        total_cache_hits += hits
        total_live_needed += misses

        ep_estimates.append(
            {
                "episode_id": eid,
                "category_id": cat or None,
                "voice": voice,
                "voice_id": voice,
                "voice_name": voice_name,
                "char_count": len(norm_text),
                "narration_hash": narr_hash,
                "chunk_count": len(chunks),
                "cache_hit_chunks": hits,
                "planned_live_requests": misses,
                "estimated_gp_full": len(chunks) * cost_gp_per_request,
                "estimated_gp_uncached": misses * cost_gp_per_request,
                "actual_gp_charged": None,
                "stripped_gemini_inline_tags": stripped_tags,
            }
        )

    return {
        "provider": GERAIKITA_PROVIDER,
        "manifest_provider": GERAIKITA_MANIFEST_PROVIDER,
        "model": GERAIKITA_MODEL,
        "voice_id": voice,
        "voice_name": voice_name,
        "voice_selection_mode": "explicit_batch_level",
        "endpoint": GERAIKITA_ENDPOINT,
        "response_format": GERAIKITA_RESPONSE_FORMAT,
        "batch_type": batch_type,
        "target_chunk_chars": target_max_chars,
        "hard_max_chars": GERAIKITA_MAX_INPUT_CHARS,
        "documented_cost_gp_per_request": cost_gp_per_request,
        "total_episodes": len(ep_estimates),
        "total_chunks": total_chunks,
        "total_cache_hit_chunks": total_cache_hits,
        "total_planned_live_requests": total_live_needed,
        "estimated_gp_total_full": total_chunks * cost_gp_per_request,
        "estimated_gp_total_uncached": total_live_needed * cost_gp_per_request,
        "actual_gp_charged_total": None,
        "charge_status": "ESTIMATE_ONLY_NO_LIVE_CALLS",
        "episodes": ep_estimates,
    }


@dataclass
class GeraiKitaBatchAuthorization:
    """Single batch-level authorization gate for future live GeraiKita TTS production."""

    batch_id: str
    authorized: bool = False
    authorized_by: str = ""
    authorized_at_utc: str = ""
    provider: str = GERAIKITA_PROVIDER
    model: str = GERAIKITA_MODEL
    voice_id: str = ""
    voice_name: str = ""
    max_live_requests: int = 0
    estimated_max_gp: int = 0
    allowed_episode_ids: list[str] = field(default_factory=list)
    dispatched_requests: int = 0
    actual_gp_charged_total: int = 0
    unknown_remote_chunks: list[dict[str, Any]] = field(default_factory=list)
    notes: str = ""

    def validate_for_request(self, episode_id: str, *, voice_id: str | None = None) -> None:
        if not self.authorized:
            raise TTSConfigError(
                f"GeraiKita batch TTS authorization is NOT approved for batch '{self.batch_id}'. "
                "Obtain ONE explicit batch-level authorization before sending live requests."
            )
        if voice_id is not None and self.voice_id:
            req_vid = normalize_geraikita_voice(voice_id)
            auth_vid = normalize_geraikita_voice(self.voice_id)
            if req_vid != auth_vid:
                raise TTSConfigError(
                    f"Voice mismatch for batch '{self.batch_id}': authorized for {auth_vid!r}, "
                    f"requested {req_vid!r}. Mixing voices within a batch is forbidden."
                )
        if self.allowed_episode_ids and episode_id not in self.allowed_episode_ids:
            raise TTSConfigError(
                f"Episode '{episode_id}' is not covered by batch '{self.batch_id}' TTS authorization."
            )
        if self.dispatched_requests >= self.max_live_requests:
            raise TTSConfigError(
                f"GeraiKita batch request cap reached ({self.dispatched_requests}/{self.max_live_requests})."
            )

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: Mapping[str, Any]) -> "GeraiKitaBatchAuthorization":
        raw_vid = str(raw.get("voice_id") or raw.get("voice") or "").strip().lower()
        raw_vname = str(raw.get("voice_name") or "").strip()
        if raw_vid in VOICE_OPTIONS and not raw_vname:
            raw_vname = VOICE_OPTIONS[raw_vid]["name"]
        return cls(
            batch_id=str(raw.get("batch_id") or ""),
            authorized=bool(raw.get("authorized", False)),
            authorized_by=str(raw.get("authorized_by") or ""),
            authorized_at_utc=str(raw.get("authorized_at_utc") or ""),
            provider=str(raw.get("provider") or GERAIKITA_PROVIDER),
            model=str(raw.get("model") or GERAIKITA_MODEL),
            voice_id=raw_vid,
            voice_name=raw_vname,
            max_live_requests=int(raw.get("max_live_requests") or 0),
            estimated_max_gp=int(raw.get("estimated_max_gp") or 0),
            allowed_episode_ids=[str(x) for x in (raw.get("allowed_episode_ids") or [])],
            dispatched_requests=int(raw.get("dispatched_requests") or 0),
            actual_gp_charged_total=int(raw.get("actual_gp_charged_total") or 0),
            unknown_remote_chunks=[dict(x) for x in (raw.get("unknown_remote_chunks") or []) if isinstance(x, Mapping)],
            notes=str(raw.get("notes") or ""),
        )


# ---------------------------------------------------------------------------
# Forward-Only Migration Activation Gate (Part E9)
# ---------------------------------------------------------------------------


def evaluate_tts_migration_gate(
    *,
    batches_root: str | Path | None = None,
    episode_id: str | None = None,
    batch_id: str | None = None,
    manifest_tts_provider: str | None = None,
    require_explicit_identity: bool = True,
) -> dict[str, Any]:
    """Evaluate whether GeraiKita ElevenLabs TTS is unlocked for a given target.

    Strict rules:
      1. All 9 existing legacy episodes (`ep003`–`ep008`, `ep009`–`ep011`) and their 2 batches
         are PERMANENTLY locked to Gemini (`google_gemini_developer_api`).
      2. If an episode/batch has a frozen `manifest_tts_provider`, honor that exact provider
         (except protected legacy IDs which may NEVER switch to GeraiKita).
      3. If `require_explicit_identity=True` and both `episode_id` and `batch_id` are missing/blank,
         fail closed (`gate_status = "LOCKED_AMBIGUOUS_IDENTITY"`, active provider = Gemini).
      4. For newly created future batches, GeraiKita unlocks as the default ONLY after ALL 9
         legacy episodes report `production_status == "QA_PASSED"` AND `qa_status == "PASSED"`
         in their actual `batch_manifest.json` files.
    """
    broot = Path(batches_root) if batches_root is not None else (DEFAULT_WORKSPACE_ROOT / "production" / "batches")
    legacy_statuses: dict[str, dict[str, Any]] = {}
    blocking: list[str] = []

    for leg_bid, leg_eids in PROTECTED_LEGACY_BATCH_EPISODES.items():
        mf_path = broot / leg_bid / "batch_manifest.json"
        if not mf_path.is_file():
            for eid in leg_eids:
                legacy_statuses[eid] = {"batch_id": leg_bid, "qa_passed": False, "reason": "manifest_missing"}
                blocking.append(f"{eid} (manifest missing)")
            continue
        try:
            mf = json.loads(mf_path.read_text(encoding="utf-8"))
        except Exception as exc:
            for eid in leg_eids:
                legacy_statuses[eid] = {"batch_id": leg_bid, "qa_passed": False, "reason": f"manifest_error:{exc}"}
                blocking.append(f"{eid} (manifest unreadable)")
            continue
        eps_map = mf.get("episodes") or {}
        for eid in leg_eids:
            ep = eps_map.get(eid) or {}
            pst = ep.get("production_status")
            qst = ep.get("qa_status")
            ok = (pst == "QA_PASSED" and qst == "PASSED")
            legacy_statuses[eid] = {
                "batch_id": leg_bid,
                "production_status": pst,
                "qa_status": qst,
                "qa_passed": ok,
            }
            if not ok:
                blocking.append(f"{eid} ({pst}/{qst})")

    all_nine_qa_passed = len(blocking) == 0 and len(legacy_statuses) == 9
    norm_eid = str(episode_id or "").strip() or None
    norm_bid = str(batch_id or "").strip() or None

    # Rule 1: Existing 9 videos and their 2 batches are ALWAYS locked to Gemini
    if (norm_eid and norm_eid in PROTECTED_LEGACY_EPISODE_IDS) or (
        norm_bid and norm_bid in PROTECTED_LEGACY_BATCH_IDS
    ):
        return {
            "gate_status": "LOCKED_LEGACY_PROTECTED",
            "geraikita_allowed": False,
            "active_provider": GEMINI_PROVIDER,
            "all_nine_legacy_qa_passed": all_nine_qa_passed,
            "blocking_legacy_episodes": blocking,
            "reason": (
                "Target belongs to the protected 9-video legacy production history "
                "(batch_20261207_siaran_0112 / batch_20261207_flannan_1900). "
                "Must remain permanently on Gemini audio without regeneration."
            ),
            "episode_id": norm_eid,
            "batch_id": norm_bid,
            "legacy_episodes": legacy_statuses,
        }

    # Rule 2: Ambiguous identity fails closed
    if require_explicit_identity and not norm_eid and not norm_bid:
        return {
            "gate_status": "LOCKED_AMBIGUOUS_IDENTITY",
            "geraikita_allowed": False,
            "active_provider": GEMINI_PROVIDER,
            "all_nine_legacy_qa_passed": all_nine_qa_passed,
            "blocking_legacy_episodes": blocking,
            "reason": "Episode and batch identity are missing/ambiguous; keeping GeraiKita gate locked.",
            "episode_id": None,
            "batch_id": None,
            "legacy_episodes": legacy_statuses,
        }

    # Rule 3: All 9 legacy episodes must pass final QA before GeraiKita activates
    if not all_nine_qa_passed:
        return {
            "gate_status": "LOCKED_PENDING_LEGACY_QA",
            "geraikita_allowed": False,
            "active_provider": GEMINI_PROVIDER,
            "all_nine_legacy_qa_passed": False,
            "blocking_legacy_episodes": blocking,
            "reason": (
                "GeraiKita remains locked until all 9 existing episodes finish final QA. "
                f"Blocking: {', '.join(blocking)}"
            ),
            "episode_id": norm_eid,
            "batch_id": norm_bid,
            "legacy_episodes": legacy_statuses,
        }

    # Rule 4: Respect frozen provider in an existing future batch manifest
    if manifest_tts_provider:
        frozen = str(manifest_tts_provider).strip()
        allowed_gk = is_geraikita_provider(frozen)
        return {
            "gate_status": "FROZEN_BY_BATCH_MANIFEST",
            "geraikita_allowed": allowed_gk,
            "active_provider": GERAIKITA_PROVIDER if allowed_gk else frozen,
            "all_nine_legacy_qa_passed": True,
            "blocking_legacy_episodes": [],
            "reason": f"Batch manifest permanently freezes tts_provider={frozen!r}.",
            "episode_id": norm_eid,
            "batch_id": norm_bid,
            "legacy_episodes": legacy_statuses,
        }

    # Rule 5: All 9 legacy episodes passed final QA -> unlock default for NEW batches!
    return {
        "gate_status": "UNLOCKED_FOR_NEW_BATCHES",
        "geraikita_allowed": True,
        "active_provider": GERAIKITA_PROVIDER,
        "all_nine_legacy_qa_passed": True,
        "blocking_legacy_episodes": [],
        "reason": "All 9 legacy episodes are QA_PASSED; GeraiKita ElevenLabs TTS is active default for new batches.",
        "episode_id": norm_eid,
        "batch_id": norm_bid,
        "legacy_episodes": legacy_statuses,
    }


# ---------------------------------------------------------------------------
# HTTP Error Mapping (400/401/402/403/404/429/502/503 + UNKNOWN_REMOTE_RESULT)
# ---------------------------------------------------------------------------


def map_geraikita_http_error(
    status_code: int,
    *,
    body_text: str = "",
    headers: Mapping[str, str] | None = None,
    secrets: Sequence[str] = (),
    now_utc: dt.datetime | None = None,
) -> TTSError:
    """Map HTTP status codes from GeraiKita API to typed, secret-redacted `TTSError`."""
    safe_body = redact_text(body_text[:400], secrets).strip()
    retry_after = parse_retry_after(headers, None, safe_body, now_utc=now_utc)
    base_details: dict[str, Any] = {
        "provider": GERAIKITA_PROVIDER,
        "http_status": status_code,
        "billed": False,  # Per GeraiKita docs, failed/rejected HTTP errors are not billed
        "remote_state": "REJECTED_NOT_BILLED",
    }
    if retry_after is not None:
        base_details["retry_after_seconds"] = retry_after

    if status_code == 400:
        return TTSBadRequestError(
            f"GeraiKita HTTP 400 Bad Request: invalid payload, voice, or >1,000 char input ({safe_body}).",
            details=base_details,
            secrets=secrets,
        )
    if status_code == 401:
        return TTSAuthError(
            f"GeraiKita HTTP 401 Unauthorized: missing or invalid {GERAIKITA_API_KEY_ENV} in '.env' ({safe_body}).",
            http_status=401,
            details=base_details,
            secrets=secrets,
        )
    if status_code == 402:
        return TTSPaymentRequiredError(
            f"GeraiKita HTTP 402 Payment Required: insufficient GP credit balance ({safe_body}).",
            http_status=402,
            details=base_details,
            secrets=secrets,
        )
    if status_code == 403:
        return TTSAuthError(
            f"GeraiKita HTTP 403 Forbidden: API key lacks permission for elevenlabs-tts ({safe_body}).",
            http_status=403,
            details=base_details,
            secrets=secrets,
        )
    if status_code == 404:
        return TTSNotFoundError(
            f"GeraiKita HTTP 404 Not Found: endpoint or model '{GERAIKITA_MODEL}' unavailable ({safe_body}).",
            details=base_details,
            secrets=secrets,
        )
    if status_code == 429:
        return TTSRateLimitError(
            f"GeraiKita HTTP 429 Rate Limited (retry_after={retry_after}s): {safe_body}",
            quota_scope="rpm",
            retry_after_seconds=retry_after,
            details=base_details,
            secrets=secrets,
        )
    if status_code in (502, 503):
        return TTSServerError(
            f"GeraiKita HTTP {status_code} upstream/transient error (retry_after={retry_after}s): {safe_body}",
            http_status=status_code,
            retryable=True,
            details=base_details,
            secrets=secrets,
        )
    return TTSError(
        f"GeraiKita HTTP {status_code} unexpected error: {safe_body}",
        http_status=status_code,
        retryable=status_code in (500, 504),
        details=base_details,
        secrets=secrets,
    )


def map_geraikita_transport_exception(
    exc: BaseException,
    *,
    secrets: Sequence[str] = (),
) -> TTSError:
    """Convert timeouts & dropped network streams into non-retryable `UNKNOWN_REMOTE_RESULT`."""
    if isinstance(exc, TTSError):
        return exc
    cls_name = type(exc).__name__
    safe_msg = redact_text(str(exc), secrets)

    if isinstance(exc, TimeoutError) or "timeout" in cls_name.lower() or "timed out" in safe_msg.lower():
        return TTSTimeoutError(
            f"GeraiKita TTS request timed out [{UNKNOWN_REMOTE_RESULT}]: {safe_msg}. "
            "Do NOT blindly retry because server may have processed and billed 100 GP.",
            details={
                "provider": GERAIKITA_PROVIDER,
                "remote_state": UNKNOWN_REMOTE_RESULT,
                "retryable": False,
            },
            secrets=secrets,
        )

    if isinstance(exc, ConnectionRefusedError):
        return TTSConnectionError(
            f"GeraiKita connection refused before request delivery: {safe_msg}",
            pre_send=True,
            details={"provider": GERAIKITA_PROVIDER, "remote_state": "NOT_SENT"},
            secrets=secrets,
        )

    return TTSConnectionError(
        f"GeraiKita transport interrupted [{UNKNOWN_REMOTE_RESULT}] ({cls_name}): {safe_msg}. "
        "Server billing state is uncertain; blind retry is disabled.",
        pre_send=False,
        details={
            "provider": GERAIKITA_PROVIDER,
            "remote_state": UNKNOWN_REMOTE_RESULT,
            "retryable": False,
        },
        secrets=secrets,
    )


# ---------------------------------------------------------------------------
# Injectable Transport & Client (Offline-safe by default; live requires auth)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class GeraiKitaHTTPResponse:
    status_code: int
    headers: dict[str, str]
    body: bytes


GeraiKitaTransportFn = Callable[[str, dict[str, str], bytes, float], GeraiKitaHTTPResponse]


def _default_urllib_transport(
    url: str,
    headers: dict[str, str],
    body: bytes,
    timeout_s: float,
) -> GeraiKitaHTTPResponse:
    req = urllib.request.Request(url=url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            return GeraiKitaHTTPResponse(
                status_code=int(resp.getcode() or 200),
                headers={str(k): str(v) for k, v in resp.headers.items()},
                body=resp.read(),
            )
    except urllib.error.HTTPError as he:
        err_body = he.read() if hasattr(he, "read") else b""
        return GeraiKitaHTTPResponse(
            status_code=int(he.code),
            headers={str(k): str(v) for k, v in (he.headers.items() if he.headers else [])},
            body=err_body,
        )


class GeraiKitaTTSClient:
    """Client for `POST https://ai.geraikita.com/v1/audio/speech` (`elevenlabs-tts`).

    Supports injectable `transport` for 100% offline automated tests.
    Never performs a live call unless `synthesize_episode(..., live=True)` is explicitly
    invoked with a passing activation gate AND an approved batch/single authorization.
    """

    def __init__(
        self,
        *,
        endpoint: str = GERAIKITA_ENDPOINT,
        cache_root: str | Path = DEFAULT_CACHE_DIR,
        env_path: str | Path = DEFAULT_ENV_PATH,
        batches_root: str | Path | None = None,
        timeout_s: float = GERAIKITA_DEFAULT_TIMEOUT_S,
        target_chunk_chars: int = GERAIKITA_DEFAULT_CHUNK_CHARS,
        transport: GeraiKitaTransportFn | None = None,
    ) -> None:
        self.endpoint = endpoint
        self.cache = GeraiKitaChunkCache(cache_root)
        self.env_path = Path(env_path)
        self.batches_root = Path(batches_root) if batches_root is not None else None
        self.timeout_s = float(timeout_s)
        self.target_chunk_chars = int(target_chunk_chars)
        self._transport = transport or _default_urllib_transport

    def dry_run_episode(
        self,
        *,
        episode_id: str,
        batch_id: str | None = None,
        voice: str | None = None,
        manifest_tts: Mapping[str, Any] | None = None,
        category_id: str | None = None,
        text: str,
        manifest_tts_provider: str | None = None,
    ) -> dict[str, Any]:
        """Validate batch voice (`laura`/`arnold`), chunks, strict wire payloads, cache hits & gate (0 calls)."""
        gate = evaluate_tts_migration_gate(
            batches_root=self.batches_root,
            episode_id=episode_id,
            batch_id=batch_id,
            manifest_tts_provider=manifest_tts_provider,
        )
        opt = _resolve_explicit_or_manifest_voice(voice=voice, manifest_tts=manifest_tts)
        resolved_voice = opt["voice_id"]
        clean_text, stripped_tags = sanitize_text_for_geraikita(text)
        chunks, norm_text = chunk_narration_text(clean_text, target_max_chars=self.target_chunk_chars)
        narr_hash = compute_narration_sha256(norm_text)
        env_st = check_geraikita_env(self.env_path)

        chunk_plans: list[dict[str, Any]] = []
        cache_hits = 0
        for ch in chunks:
            payload = build_geraikita_payload(ch.text, resolved_voice)
            key = GeraiKitaCacheKey(
                narration_hash=narr_hash,
                chunk_index=ch.chunk_index,
                total_chunks=ch.total_chunks,
                chunk_text=ch.text,
                voice=resolved_voice,
            )
            lk = self.cache.lookup(key, load_bytes=False)
            if lk["hit"]:
                cache_hits += 1
            chunk_plans.append(
                {
                    "chunk_index": ch.chunk_index,
                    "voice_id": resolved_voice,
                    "char_count": ch.char_count,
                    "boundary_type": ch.boundary_type,
                    "cache_hit": lk["hit"],
                    "cache_fingerprint": lk["fingerprint"],
                    "payload_keys": sorted(payload.keys()),
                }
            )

        planned_live = len(chunks) - cache_hits
        return {
            "ok": True,
            "mode": "dry_run",
            "live_calls_made": 0,
            "provider": GERAIKITA_PROVIDER,
            "manifest_provider": GERAIKITA_MANIFEST_PROVIDER,
            "endpoint": self.endpoint,
            "model": GERAIKITA_MODEL,
            "response_format": GERAIKITA_RESPONSE_FORMAT,
            "episode_id": episode_id,
            "batch_id": batch_id,
            "category_id": str(category_id).strip().lower() if category_id else None,
            "voice": resolved_voice,
            "voice_id": resolved_voice,
            "voice_name": opt["name"],
            "voice_selection_mode": "explicit_batch_level",
            "manifest_tts": build_manifest_tts_metadata(resolved_voice),
            "api_key_env_var": GERAIKITA_API_KEY_ENV,
            "api_key_present": env_st.api_key_present,
            "gate": gate,
            "narration_hash": narr_hash,
            "normalized_char_count": len(norm_text),
            "exact_reconstruction_verified": reconstruct_from_chunks(chunks) == norm_text,
            "chunk_count": len(chunks),
            "cache_hit_chunks": cache_hits,
            "planned_live_requests": planned_live,
            "estimated_gp_uncached": planned_live * GERAIKITA_COST_GP_PER_REQUEST,
            "actual_gp_charged": None,
            "stripped_gemini_inline_tags": stripped_tags,
            "creative_direction_metadata": CREATIVE_DIRECTION_METADATA,
            "chunks": chunk_plans,
        }

    def synthesize_chunk(
        self,
        *,
        chunk: TextChunk,
        narration_hash: str,
        voice: str,
        api_key: str,
    ) -> dict[str, Any]:
        """Synthesize ONE chunk (cache-first, raw MP3 binary validation, no blind timeout retry)."""
        clean_voice = normalize_geraikita_voice(voice)
        key = GeraiKitaCacheKey(
            narration_hash=narration_hash,
            chunk_index=chunk.chunk_index,
            total_chunks=chunk.total_chunks,
            chunk_text=chunk.text,
            voice=clean_voice,
        )
        cached = self.cache.lookup(key, load_bytes=True)
        if cached["hit"]:
            return {
                "cache_hit": True,
                "fingerprint": cached["fingerprint"],
                "mp3_path": cached["mp3_path"],
                "mp3_bytes": cached["mp3_bytes"],
                "actual_gp_charged": 0,
                "estimated_gp": 0,
                "remote_state": "CACHE_HIT",
            }

        payload = build_geraikita_payload(chunk.text, clean_voice)
        headers = build_geraikita_headers(api_key)
        raw_body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        secrets = (api_key,)

        try:
            resp = self._transport(self.endpoint, headers, raw_body, self.timeout_s)
        except Exception as exc:
            raise map_geraikita_transport_exception(exc, secrets=secrets) from exc

        if resp.status_code != 200:
            body_txt = resp.body.decode("utf-8", errors="replace") if resp.body else ""
            raise map_geraikita_http_error(
                resp.status_code,
                body_text=body_txt,
                headers=resp.headers,
                secrets=secrets,
            )

        validate_mp3_bytes(resp.body)
        gp_charged = parse_gp_charged_header(resp.headers)
        stored = self.cache.store(key, resp.body, gp_charged=gp_charged, source_mode="live")
        return {
            "cache_hit": False,
            "fingerprint": stored["fingerprint"],
            "mp3_path": stored["mp3_path"],
            "mp3_bytes": resp.body,
            "estimated_gp": GERAIKITA_COST_GP_PER_REQUEST,
            "actual_gp_charged": gp_charged,
            "remote_state": "SUCCEEDED",
        }

    def synthesize_episode(
        self,
        *,
        episode_id: str,
        batch_id: str,
        text: str,
        output_wav_path: str | Path,
        voice: str | None = None,
        manifest_tts: Mapping[str, Any] | None = None,
        category_id: str | None = None,
        live: bool = False,
        batch_auth: GeraiKitaBatchAuthorization | None = None,
        api_key: str | None = None,
        manifest_tts_provider: str | None = None,
        sample_rate_hz: int = 24000,
        channels: int = 1,
        assemble_wav: bool = True,
    ) -> dict[str, Any]:
        """Synthesize full episode narration through GeraiKita using the explicit batch voice."""
        if not live:
            return self.dry_run_episode(
                episode_id=episode_id,
                batch_id=batch_id,
                voice=voice,
                manifest_tts=manifest_tts,
                category_id=category_id,
                text=text,
                manifest_tts_provider=manifest_tts_provider,
            )

        gate = evaluate_tts_migration_gate(
            batches_root=self.batches_root,
            episode_id=episode_id,
            batch_id=batch_id,
            manifest_tts_provider=manifest_tts_provider,
        )
        if not gate["geraikita_allowed"]:
            raise TTSConfigError(
                f"GeraiKita TTS activation gate BLOCKED ({gate['gate_status']}): {gate['reason']}"
            )
        if batch_auth is None:
            raise TTSConfigError(
                "Live GeraiKita synthesis requires an approved GeraiKitaBatchAuthorization."
            )

        opt = _resolve_explicit_or_manifest_voice(voice=voice, manifest_tts=manifest_tts)
        resolved_voice = opt["voice_id"]
        if batch_auth.voice_id and normalize_geraikita_voice(batch_auth.voice_id) != resolved_voice:
            raise TTSConfigError(
                f"Batch authorization voice mismatch for '{batch_id}': authorized={batch_auth.voice_id!r}, "
                f"episode requested={resolved_voice!r}. Mixing voices in one batch is forbidden."
            )

        clean_text, stripped_tags = sanitize_text_for_geraikita(text)
        chunks, norm_text = chunk_narration_text(clean_text, target_max_chars=self.target_chunk_chars)
        narr_hash = compute_narration_sha256(norm_text)

        resolved_key: str | None = None
        mp3_paths: list[Path] = []
        chunk_voices: list[str] = []
        chunk_fingerprints: list[str] = []
        live_calls = 0
        cache_hits = 0
        actual_gp_values: list[int] = []

        for ch in chunks:
            k = GeraiKitaCacheKey(
                narration_hash=narr_hash,
                chunk_index=ch.chunk_index,
                total_chunks=ch.total_chunks,
                chunk_text=ch.text,
                voice=resolved_voice,
            )
            lk = self.cache.lookup(k, load_bytes=False)
            if lk["hit"]:
                cache_hits += 1
                mp3_paths.append(lk["mp3_path"])
                chunk_voices.append(resolved_voice)
                chunk_fingerprints.append(lk["fingerprint"])
                continue

            batch_auth.validate_for_request(episode_id, voice_id=resolved_voice)
            if resolved_key is None:
                resolved_key = get_api_key(
                    api_key=api_key,
                    api_key_env_var=GERAIKITA_API_KEY_ENV,
                    env_path=self.env_path,
                    required=True,
                )
            assert resolved_key is not None
            batch_auth.dispatched_requests += 1
            live_calls += 1
            try:
                res = self.synthesize_chunk(
                    chunk=ch,
                    narration_hash=narr_hash,
                    voice=resolved_voice,
                    api_key=resolved_key,
                )
            except TTSError as exc:
                if exc.server_state_unknown:
                    batch_auth.unknown_remote_chunks.append(
                        {
                            "episode_id": episode_id,
                            "chunk_index": ch.chunk_index,
                            "voice_id": resolved_voice,
                            "status": UNKNOWN_REMOTE_RESULT,
                            "message": exc.message,
                        }
                    )
                raise
            if res["actual_gp_charged"] is not None:
                actual_gp_values.append(int(res["actual_gp_charged"]))
                batch_auth.actual_gp_charged_total += int(res["actual_gp_charged"])
            mp3_paths.append(res["mp3_path"])
            chunk_voices.append(resolved_voice)
            chunk_fingerprints.append(res["fingerprint"])

        wav_info = (
            assemble_mp3_chunks_to_wav(
                mp3_paths,
                output_wav_path,
                sample_rate_hz=sample_rate_hz,
                channels=channels,
            )
            if assemble_wav
            else None
        )
        return {
            "ok": True,
            "mode": "live",
            "provider": GERAIKITA_PROVIDER,
            "manifest_provider": GERAIKITA_MANIFEST_PROVIDER,
            "model": GERAIKITA_MODEL,
            "voice": resolved_voice,
            "voice_id": resolved_voice,
            "voice_name": opt["name"],
            "manifest_tts": build_manifest_tts_metadata(resolved_voice),
            "category_id": str(category_id).strip().lower() if category_id else None,
            "episode_id": episode_id,
            "batch_id": batch_id,
            "narration_hash": narr_hash,
            "chunk_count": len(chunks),
            "chunk_voices": chunk_voices,
            "chunk_fingerprints": chunk_fingerprints,
            "cache_hit_chunks": cache_hits,
            "live_calls_made": live_calls,
            "estimated_gp": live_calls * GERAIKITA_COST_GP_PER_REQUEST,
            "actual_gp_charged": sum(actual_gp_values) if actual_gp_values else None,
            "mp3_chunk_paths": [str(p).replace("\\", "/") for p in mp3_paths],
            "output_wav_path": str(Path(output_wav_path).resolve()).replace("\\", "/") if assemble_wav else None,
            "wav_duration_seconds": wav_info.duration_seconds if wav_info else None,
            "wav_sha256": wav_info.sha256 if wav_info else None,
            "stripped_gemini_inline_tags": stripped_tags,
        }


# ---------------------------------------------------------------------------
# Safe Append-Only `.env` Helper (NEVER overwrites or prints secret values!)
# ---------------------------------------------------------------------------


def ensure_empty_env_var(env_path: str | Path = DEFAULT_ENV_PATH, var_name: str = GERAIKITA_API_KEY_ENV) -> dict[str, Any]:
    """Append empty ``VAR=`` line ONLY if ``VAR`` is not already declared in ``.env``.

    Never overwrites existing lines, never clears an existing value, never returns secret values.
    """
    path = Path(env_path)
    key_re = re.compile(rf"^\s*(?:export\s+)?{re.escape(var_name)}\s*=", flags=re.MULTILINE)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f"{var_name}=\n", encoding="utf-8")
        return {"env_path": str(path).replace("\\", "/"), "var_name": var_name, "action": "created_with_empty_var"}

    raw = path.read_text(encoding="utf-8")
    if key_re.search(raw):
        return {"env_path": str(path).replace("\\", "/"), "var_name": var_name, "action": "already_present_preserved"}

    prefix = "" if (not raw or raw.endswith("\n")) else "\n"
    with path.open("a", encoding="utf-8", newline="\n") as fh:
        fh.write(f"{prefix}{var_name}=\n")
    return {"env_path": str(path).replace("\\", "/"), "var_name": var_name, "action": "appended_empty_var"}
