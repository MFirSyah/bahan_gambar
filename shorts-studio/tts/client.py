"""Gemini 3.8 TTS client built on the official Interactions API (`v1beta`).

Verified against `google-genai >= 2.25.0` (`google.genai.interactions.CreateModelInteraction`):
- Primary model: `gemini-3.8-flash-tts`
- Optional model: `gemini-3.8-flash-lite-tts` (explicit opt-in ONLY; never auto-fallback)
- API version: `v1beta` (required for Gemini 3.8 TTS)
- Single narrator by default (`third_person`, Bahasa Indonesia `id-ID`)
- Verbatim transcript in `TextContent.text` (momentary inline vocal tags like
  `<short pause>` or `<sigh>` allowed; sustained delivery instructions strictly
  in `annotations: [{"type": "speech_metadata", "style": "..."}]`)
- Unary WAV responses validated for RIFF/WAVE header and saved verbatim
  (never adds a second WAV header!)
- Integrates SHA-256 cache, timezone-aware QuotaManager (PT midnight RPD reset),
  typed error handling, Retry-After + bounded exponential backoff, timeout guard
  (NO blind retries when server state is unknown), and secret-safe logging.
"""

from __future__ import annotations

import base64
import datetime as dt
import math
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Mapping, Protocol, Sequence

from .cache import CacheKeyInput, TTSAudioCache, normalize_style_text, normalize_transcript_text
from .config import (
    DEFAULT_LANGUAGE,
    DEFAULT_MIME_TYPE,
    DEFAULT_NARRATOR_ID,
    DEFAULT_SAMPLE_RATE,
    DOCUMENTED_RESPONSE_FORMAT_KEYS,
    DOCUMENTED_SPEECH_CONFIG_MULTI_KEYS,
    DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS,
    DOCUMENTED_SPEECH_METADATA_MULTI_KEYS,
    DOCUMENTED_SPEECH_METADATA_SINGLE_KEYS,
    DOCUMENTED_TOP_LEVEL_KEYS,
    GUIDELINE_PACE_WPS_MAX,
    GUIDELINE_PACE_WPS_MIN,
    GUIDELINE_WORDS_MAX,
    GUIDELINE_WORDS_MIN,
    MAX_DURATION_S,
    PRIMARY_MODEL,
    REQUIRED_API_VERSION,
    SUPPORTED_SAMPLE_RATES,
    TARGET_DURATION_MAX_S,
    TARGET_DURATION_MIN_S,
    UNDOCUMENTED_TTS_WIRE_FIELDS,
    QuotaConfig,
    check_google_genai_sdk,
    extract_inline_vocal_tags,
    get_api_key,
    strip_inline_vocal_tags,
    validate_api_version,
    validate_model_choice,
)
from .errors import (
    TTSBadRequestError,
    TTSConfigError,
    TTSConnectionError,
    TTSDailyQuotaExhaustedError,
    TTSError,
    TTSInvalidAudioError,
    TTSRateLimitError,
    TTSServerError,
    TTSTimeoutError,
    map_exception_to_tts_error,
)
from .quota import QuotaManager, pacific_day_bounds
from .redact import get_safe_logger, redact_text, register_secret
from .wav_utils import WavInfo, save_validated_wav, validate_wav_bytes

_BRACKET_STAGE_DIR_RE = re.compile(
    r"\[(?:whisper(?:ed|ing)?|suspenseful|calm|dramatic|sad|angry|slow(?:ly)?|fast|urgent|eerie|softly|loudly|documentary|restrained|excited|afraid)[^\]]*\]",
    re.IGNORECASE,
)
_PAREN_STAGE_DIR_RE = re.compile(
    r"\((?:whisper(?:ed|ing)?|suspenseful|calm|dramatic|sad|angry|slow(?:ly)?|fast|urgent|eerie|softly|loudly|read\s+[^\)]+)\)",
    re.IGNORECASE,
)
_PREFIX_INSTRUCTION_RE = re.compile(
    r"^\s*(?:say\s+this|read\s+this|speak\s+(?:in|with)|bacakan\s+dengan\s+gaya|ucapkan\s+dengan\s+nada)\s*:",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class SpeechBlock:
    """One styled narration segment spoken by the SAME single narrator."""

    text: str
    style: str = ""
    block_id: str = ""

    def to_text_content_dict(self) -> dict[str, Any]:
        clean_text = normalize_transcript_text(self.text)
        if not clean_text:
            raise TTSBadRequestError("Speech block text must be non-empty.")
        item: dict[str, Any] = {
            "type": "text",
            "text": clean_text,
        }
        clean_style = normalize_style_text(self.style)
        if clean_style:
            item["annotations"] = [
                {
                    "type": "speech_metadata",
                    "style": clean_style,
                }
            ]
        return item


@dataclass(frozen=True)
class TTSRequest:
    """High-level single-narrator TTS request specification."""

    transcript: str = ""
    voice: str = ""
    model: str = PRIMARY_MODEL
    speech_style: str = ""
    # Internal application metadata (used for local aligner/words.json/cache isolation).
    # NOT serialized into generation_config.speech_config (Gemini 3.8 TTS auto-detects language).
    language: str = DEFAULT_LANGUAGE
    sample_rate: int = DEFAULT_SAMPLE_RATE
    mime_type: str = DEFAULT_MIME_TYPE
    api_version: str = REQUIRED_API_VERSION
    narrator_id: str = DEFAULT_NARRATOR_ID
    blocks: tuple[SpeechBlock, ...] = ()
    allow_flash_lite: bool = False
    allow_multi_speaker: bool = False
    extra_speakers: tuple[Mapping[str, str], ...] = ()
    strict_transcript_guard: bool = True
    validate_with_sdk_schema: bool = True
    timeout_seconds: float = 90.0

    def resolved_blocks(self) -> tuple[SpeechBlock, ...]:
        if self.blocks:
            return self.blocks
        return (SpeechBlock(text=self.transcript, style=self.speech_style, block_id="B01"),)

    def combined_transcript(self) -> str:
        if self.blocks:
            return "\n".join(normalize_transcript_text(b.text) for b in self.blocks if b.text.strip())
        return normalize_transcript_text(self.transcript)

    def inline_vocal_tags(self) -> tuple[str, ...]:
        tags: list[str] = []
        for blk in self.resolved_blocks():
            tags.extend(extract_inline_vocal_tags(blk.text))
        return tuple(tags)


@dataclass(frozen=True)
class TTSUsage:
    """Token usage returned by the Interactions API (if present)."""

    input_tokens: int | None = None
    output_tokens: int | None = None
    total_tokens: int | None = None


@dataclass(frozen=True)
class TTSResult:
    """Result returned after cache hit or validated synthesis."""

    fingerprint: str
    model: str
    voice: str
    api_version: str
    wav_bytes: bytes
    wav_info: WavInfo
    output_path: Path | None
    cache_hit: bool
    cache_wav_path: Path | None
    cache_meta_path: Path | None
    mode: str  # "live" | "mock" | "cache"
    attempts: int
    usage: TTSUsage
    interaction_id: str | None = None
    warnings: tuple[str, ...] = ()


@dataclass(frozen=True)
class DryRunReport:
    """Safe offline pre-flight projection (zero network calls, zero quota used)."""

    fingerprint: str
    model: str
    voice: str
    api_version: str
    cache_hit: bool
    cache_reason: str
    spoken_word_count: int
    inline_vocal_tags: tuple[str, ...]
    estimated_input_tokens: int
    estimated_duration_range_s: tuple[float, float]
    pacing_note: str
    live_quota_ready: bool
    live_quota_reason: str
    quota_status: dict[str, Any]
    request_payload: dict[str, Any]
    sdk_schema_validated: bool
    warnings: tuple[str, ...] = ()


class InteractionsTransport(Protocol):
    """Callable protocol wrapping `client.interactions.create(...)` for DI/mocking."""

    def create_interaction(
        self,
        *,
        payload: Mapping[str, Any],
        api_version: str,
        timeout_seconds: float,
    ) -> Any: ...


def detect_stage_directions_in_transcript(text: str) -> list[str]:
    """Detect delivery instructions accidentally placed inside spoken transcript."""
    hits: list[str] = []
    for m in _BRACKET_STAGE_DIR_RE.finditer(text):
        hits.append(m.group(0))
    for m in _PAREN_STAGE_DIR_RE.finditer(text):
        hits.append(m.group(0))
    for m in _PREFIX_INSTRUCTION_RE.finditer(text):
        hits.append(m.group(0))
    return hits


def estimate_input_tokens(payload: Mapping[str, Any]) -> int:
    """Conservative offline input-token estimator (~1 token per 3.2 chars + overhead)."""
    text_chars = 0
    style_chars = 0
    for step in payload.get("input") or []:
        if not isinstance(step, Mapping):
            continue
        for item in step.get("content") or []:
            if not isinstance(item, Mapping):
                continue
            text_chars += len(str(item.get("text", "")))
            for ann in item.get("annotations") or []:
                if isinstance(ann, Mapping):
                    style_chars += len(str(ann.get("style", "")))
    return max(1, int(math.ceil((text_chars + style_chars) / 3.2)) + 32)


def build_interactions_payload(req: TTSRequest) -> tuple[dict[str, Any], list[str], bool]:
    """Construct and validate a Gemini 3.8 TTS Interactions API payload.

    Returns `(payload_dict, warnings, sdk_schema_validated)`.
    """
    warnings: list[str] = []
    validate_api_version(req.api_version)
    validate_model_choice(req.model, allow_flash_lite=req.allow_flash_lite)

    if req.extra_speakers and not req.allow_multi_speaker:
        raise TTSConfigError(
            "Multi-speaker TTS is disabled by default (single-narrator policy). "
            "Pass allow_multi_speaker=True only when explicitly authorized by the user."
        )

    voice_clean = (req.voice or "").strip()
    if not voice_clean:
        raise TTSConfigError(
            "TTS voice is required (e.g., an audited Gemini voice ID such as 'Kore' or 'Fenrir'). "
            "Voice audition is tracked in docs/narrator_voice_config.json."
        )

    if req.mime_type != "audio/wav":
        raise TTSConfigError(
            f"Unary TTS pipeline expects mime_type='audio/wav', got '{req.mime_type}'."
        )
    if req.sample_rate not in SUPPORTED_SAMPLE_RATES:
        raise TTSConfigError(
            f"Unsupported sample_rate={req.sample_rate}. "
            f"Gemini 3.8 TTS supports: {SUPPORTED_SAMPLE_RATES}."
        )

    blocks = req.resolved_blocks()
    if not blocks:
        raise TTSBadRequestError("TTS request must contain at least one speech block or transcript.")

    content_items: list[dict[str, Any]] = []
    for blk in blocks:
        clean_text = normalize_transcript_text(blk.text)
        if not clean_text:
            raise TTSBadRequestError("Transcript text cannot be empty or whitespace-only.")
        bad_dirs = detect_stage_directions_in_transcript(clean_text)
        if bad_dirs:
            msg = (
                f"Detected delivery instruction(s) inside spoken transcript: {bad_dirs}. "
                "Move sustained instructions (whispered, suspenseful, calm, dramatic, etc.) "
                "into `speech_metadata.style` (`speech_style`), and use angle-bracket inline "
                "vocal tags like `<short pause>` or `<sigh>` only for momentary events."
            )
            if req.strict_transcript_guard:
                raise TTSBadRequestError(msg)
            warnings.append(msg)
        content_items.append(blk.to_text_content_dict())

    # Single-speaker official wire format: array containing `{"voice": "<id>"}`.
    # Do NOT send `language` on the wire — Gemini 3.8 TTS auto-detects language from text.
    speech_cfg_list: list[dict[str, Any]] = [
        {
            "voice": voice_clean,
        }
    ]
    if req.allow_multi_speaker and req.extra_speakers:
        for spk in req.extra_speakers:
            speech_cfg_list.append(dict(spk))

    # Unary default returns WAV with RIFF header (24 kHz, mono, 16-bit PCM).
    # Only emit `sample_rate` on the wire when overriding the 24 kHz default (16000 / 8000 Hz).
    # Do NOT emit undocumented fields such as `delivery` (used by non-TTS models like Lyria).
    response_format: dict[str, Any] = {
        "type": "audio",
        "mime_type": req.mime_type,
    }
    if req.sample_rate != DEFAULT_SAMPLE_RATE:
        response_format["sample_rate"] = req.sample_rate

    payload: dict[str, Any] = {
        "model": req.model,
        "input": [
            {
                "type": "user_input",
                "content": content_items,
            }
        ],
        "response_format": response_format,
        "generation_config": {
            "speech_config": speech_cfg_list,
        },
    }

    # Enforce strict documented wire-contract allowlist INDEPENDENT of SDK Pydantic types.
    validate_wire_contract(payload, allow_multi_speaker=bool(req.allow_multi_speaker and req.extra_speakers))

    sdk_validated = False
    if req.validate_with_sdk_schema:
        try:
            from google.genai import interactions as ix  # type: ignore

            ix.CreateModelInteraction.model_validate(payload)
            sdk_validated = True
        except ImportError:
            warnings.append("google-genai SDK not importable; skipped CreateModelInteraction validation.")
        except Exception as exc:
            raise TTSBadRequestError(
                f"Constructed Interactions payload failed google-genai schema validation: {exc}"
            ) from exc

    return payload, warnings, sdk_validated


def validate_wire_contract(
    payload: Mapping[str, Any],
    *,
    allow_multi_speaker: bool = False,
) -> None:
    """Strictly verify *payload* contains ONLY officially documented Gemini 3.8 TTS wire fields.

    SDK Pydantic models (`google-genai`) intentionally share broad schemas across
    non-TTS endpoints (e.g., Lyria `delivery`, legacy `language`). This guard prevents
    undocumented or cross-model fields from leaking onto `POST /v1beta/interactions`.
    Note: passing this local guard checks contract conformance against docs — it does
    NOT replace an authorized live server verification test.
    """
    extra_top = set(payload.keys()) - DOCUMENTED_TOP_LEVEL_KEYS
    if extra_top:
        raise TTSBadRequestError(
            f"Undocumented top-level wire field(s) in TTS payload: {sorted(extra_top)}."
        )

    rf = payload.get("response_format")
    if not isinstance(rf, Mapping):
        raise TTSBadRequestError("Wire payload missing 'response_format' object.")
    bad_rf = set(rf.keys()) - DOCUMENTED_RESPONSE_FORMAT_KEYS
    if bad_rf:
        raise TTSBadRequestError(
            f"Undocumented field(s) in response_format: {sorted(bad_rf)}. "
            f"Allowed keys: {sorted(DOCUMENTED_RESPONSE_FORMAT_KEYS)}."
        )
    if rf.get("type") != "audio":
        raise TTSBadRequestError(f"response_format.type must be 'audio', got {rf.get('type')!r}.")
    if "mime_type" in rf and rf["mime_type"] != "audio/wav":
        raise TTSBadRequestError(
            f"Unary TTS pipeline requires response_format.mime_type='audio/wav', got {rf['mime_type']!r}."
        )
    if "sample_rate" in rf and rf["sample_rate"] not in SUPPORTED_SAMPLE_RATES:
        raise TTSBadRequestError(
            f"Unsupported response_format.sample_rate={rf['sample_rate']!r}; allowed: {SUPPORTED_SAMPLE_RATES}."
        )

    gc = payload.get("generation_config")
    if not isinstance(gc, Mapping):
        raise TTSBadRequestError("Wire payload missing 'generation_config' object.")
    extra_gc = set(gc.keys()) - {"speech_config"}
    if extra_gc:
        raise TTSBadRequestError(
            f"Undocumented field(s) in generation_config: {sorted(extra_gc)}."
        )
    sc = gc.get("speech_config")
    if not isinstance(sc, list) or len(sc) == 0:
        raise TTSBadRequestError(
            "generation_config.speech_config must be a non-empty array of voice config objects."
        )
    if not allow_multi_speaker and len(sc) != 1:
        raise TTSBadRequestError(
            f"Single-speaker speech_config must contain exactly 1 entry, got {len(sc)}."
        )
    allowed_sc = DOCUMENTED_SPEECH_CONFIG_MULTI_KEYS if allow_multi_speaker else DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS
    for idx, entry in enumerate(sc):
        if not isinstance(entry, Mapping):
            raise TTSBadRequestError(f"speech_config[{idx}] must be an object.")
        bad_sc = set(entry.keys()) - allowed_sc
        if bad_sc:
            raise TTSBadRequestError(
                f"Undocumented field(s) in speech_config[{idx}]: {sorted(bad_sc)}. "
                f"Allowed keys: {sorted(allowed_sc)}."
            )
        if not str(entry.get("voice") or "").strip():
            raise TTSBadRequestError(f"speech_config[{idx}].voice must be a non-empty string.")

    steps = payload.get("input")
    if not isinstance(steps, list) or len(steps) == 0:
        raise TTSBadRequestError("Wire payload 'input' must be a non-empty array.")
    allowed_ann = (
        DOCUMENTED_SPEECH_METADATA_MULTI_KEYS
        if allow_multi_speaker
        else DOCUMENTED_SPEECH_METADATA_SINGLE_KEYS
    )
    for s_idx, step in enumerate(steps):
        if not isinstance(step, Mapping) or step.get("type") != "user_input":
            raise TTSBadRequestError(f"input[{s_idx}] must be an object with type='user_input'.")
        extra_step = set(step.keys()) - {"type", "content"}
        if extra_step:
            raise TTSBadRequestError(f"Undocumented field(s) in input[{s_idx}]: {sorted(extra_step)}.")
        contents = step.get("content")
        if not isinstance(contents, list) or len(contents) == 0:
            raise TTSBadRequestError(f"input[{s_idx}].content must be a non-empty array.")
        for c_idx, item in enumerate(contents):
            if not isinstance(item, Mapping) or item.get("type") != "text":
                raise TTSBadRequestError(
                    f"input[{s_idx}].content[{c_idx}] must be an object with type='text'."
                )
            extra_item = set(item.keys()) - {"type", "text", "annotations"}
            if extra_item:
                raise TTSBadRequestError(
                    f"Undocumented field(s) in input[{s_idx}].content[{c_idx}]: {sorted(extra_item)}."
                )
            for a_idx, ann in enumerate(item.get("annotations") or []):
                if not isinstance(ann, Mapping) or ann.get("type") != "speech_metadata":
                    raise TTSBadRequestError(
                        f"annotation[{a_idx}] must have type='speech_metadata'."
                    )
                bad_ann = set(ann.keys()) - allowed_ann
                if bad_ann:
                    raise TTSBadRequestError(
                        f"Undocumented field(s) in speech_metadata annotation[{a_idx}]: {sorted(bad_ann)}."
                    )

    # Recursive belt-and-suspenders scan for forbidden undocumented wire keys anywhere
    def _scan_forbidden(node: Any, path: str) -> None:
        if isinstance(node, Mapping):
            for k, v in node.items():
                if str(k) in UNDOCUMENTED_TTS_WIRE_FIELDS:
                    raise TTSBadRequestError(
                        f"Forbidden undocumented wire field '{k}' found at '{path}.{k}'."
                    )
                _scan_forbidden(v, f"{path}.{k}")
        elif isinstance(node, list):
            for i, el in enumerate(node):
                _scan_forbidden(el, f"{path}[{i}]")

    _scan_forbidden(payload, "payload")


def request_to_cache_key(req: TTSRequest) -> CacheKeyInput:
    """Build canonical `CacheKeyInput` covering every output-affecting field."""
    blocks = req.resolved_blocks()
    block_dicts = tuple(
        {
            "block_id": b.block_id,
            "text": normalize_transcript_text(b.text),
            "style": normalize_style_text(b.style),
            "inline_vocal_tags": extract_inline_vocal_tags(b.text),
        }
        for b in blocks
    )
    return CacheKeyInput(
        transcript=req.combined_transcript(),
        model=req.model,
        voice=req.voice,
        speech_style=req.speech_style if not req.blocks else " | ".join(
            normalize_style_text(b.style) for b in blocks if normalize_style_text(b.style)
        ),
        inline_vocal_tags=req.inline_vocal_tags(),
        api_version=req.api_version,
        output_format={
            "type": "audio",
            "mime_type": req.mime_type,
            "sample_rate": req.sample_rate,
        },
        language=req.language,
        narration_mode="multi_speaker" if (req.allow_multi_speaker and req.extra_speakers) else "single_narrator",
        blocks=block_dicts if req.blocks else (),
    )


def _decode_audio_field(data: Any) -> bytes:
    if data is None:
        raise TTSInvalidAudioError("AudioContent.data is None.")
    if isinstance(data, (bytes, bytearray, memoryview)):
        raw = bytes(data)
    elif isinstance(data, str):
        cleaned = data.strip()
        if not cleaned:
            raise TTSInvalidAudioError("AudioContent.data is an empty base64 string.")
        try:
            raw = base64.b64decode(cleaned, validate=True)
        except Exception as exc:
            raise TTSInvalidAudioError(f"Failed to base64-decode audio response: {exc}") from exc
    else:
        raise TTSInvalidAudioError(f"Unexpected AudioContent.data type: {type(data).__name__}.")
    if not raw:
        raise TTSInvalidAudioError("Decoded audio bytes are empty (0 bytes).")
    return raw


def extract_audio_bytes_from_interaction(response: Any) -> tuple[bytes, str | None, TTSUsage, str | None]:
    """Extract raw audio bytes, mime_type, token usage, and interaction_id.

    Supports official `google-genai >= 2.25.0` `Interaction` structures:
    1. `response.output_audio` (`AudioContent`)
    2. `response.steps[*].content[*]` (`ModelOutputStep` -> `AudioContent`)
    3. `response.outputs[*]` (legacy/dict wrapper with `type=='audio'`)
    4. Dict equivalents of the above (for mock tests)
    """
    if response is None:
        raise TTSInvalidAudioError("Gemini TTS returned an empty (None) response.")

    def _get(obj: Any, attr: str, default: Any = None) -> Any:
        if isinstance(obj, Mapping):
            return obj.get(attr, default)
        return getattr(obj, attr, default)

    status = _get(response, "status")
    if isinstance(status, str) and status.lower() in ("failed", "cancelled", "canceled"):
        errs = _get(response, "errors")
        raise TTSInvalidAudioError(f"Interaction finished with status='{status}' (errors={errs}).")

    interaction_id = _get(response, "id")

    usage_obj = _get(response, "usage")
    usage = TTSUsage(
        input_tokens=_get(usage_obj, "total_input_tokens") if usage_obj is not None else None,
        output_tokens=_get(usage_obj, "total_output_tokens") if usage_obj is not None else None,
        total_tokens=_get(usage_obj, "total_tokens") if usage_obj is not None else None,
    )

    # 1. Direct output_audio shortcut (google-genai 3.x Interaction.output_audio)
    out_audio = _get(response, "output_audio")
    if out_audio is not None and _get(out_audio, "data") is not None:
        return (
            _decode_audio_field(_get(out_audio, "data")),
            _get(out_audio, "mime_type"),
            usage,
            interaction_id,
        )

    # 2. steps -> model_output -> content -> audio
    steps = _get(response, "steps") or []
    for step in steps:
        stype = _get(step, "type")
        if stype not in (None, "model_output"):
            continue
        for item in _get(step, "content") or []:
            if _get(item, "type") == "audio" and _get(item, "data") is not None:
                return (
                    _decode_audio_field(_get(item, "data")),
                    _get(item, "mime_type"),
                    usage,
                    interaction_id,
                )

    # 3. outputs -> audio
    outputs = _get(response, "outputs") or []
    for item in outputs:
        if _get(item, "type") == "audio" and _get(item, "data") is not None:
            return (
                _decode_audio_field(_get(item, "data")),
                _get(item, "mime_type"),
                usage,
                interaction_id,
            )

    raise TTSInvalidAudioError(
        "Gemini TTS response did not contain an audio content part with inline data."
    )


class GoogleGenAITransport:
    """Official `google-genai >= 2.25.0` transport configured for `v1beta`.

    Disables hidden internal SDK retries (`attempts: 1`) and `automatic_continuation`
    so our QuotaManager and 429/timeout handlers retain exact control over every
    API call.
    """

    def __init__(
        self,
        *,
        api_key: str,
        api_version: str = REQUIRED_API_VERSION,
    ) -> None:
        validate_api_version(api_version)
        ok, ver = check_google_genai_sdk()
        if not ok:
            raise TTSConfigError(
                f"google-genai >= 2.25.0 is required, found '{ver}'. "
                "Install dependencies into .venv-tts via scripts/setup-tts-venv.ps1."
            )
        register_secret(api_key)
        self._api_key = api_key
        self._api_version = api_version
        self._client: Any = None

    def _ensure_client(self) -> Any:
        if self._client is None:
            from google import genai  # type: ignore

            http_opts: dict[str, Any] = {
                "api_version": self._api_version,
                "retry_options": {"attempts": 1},
            }
            self._client = genai.Client(api_key=self._api_key, http_options=http_opts)
        return self._client

    def create_interaction(
        self,
        *,
        payload: Mapping[str, Any],
        api_version: str,
        timeout_seconds: float,
    ) -> Any:
        validate_api_version(api_version)
        sc = (payload.get("generation_config") or {}).get("speech_config") or []
        validate_wire_contract(payload, allow_multi_speaker=isinstance(sc, list) and len(sc) > 1)
        client = self._ensure_client()
        return client.interactions.create(
            api_version=api_version,
            automatic_continuation=False,
            timeout=timeout_seconds,
            **dict(payload),
        )


def voice_direction_to_blocks(voice_direction: Mapping[str, Any]) -> tuple[SpeechBlock, ...]:
    """Convert `voice_direction.json` (canonical `segments[]` or legacy `blocks[]`/`performance_segments[]`) into single-narrator `SpeechBlock`s."""
    raw_blocks = (
        voice_direction.get("segments")
        or voice_direction.get("blocks")
        or voice_direction.get("performance_segments")
        or []
    )
    result: list[SpeechBlock] = []
    for idx, blk in enumerate(raw_blocks):
        if not isinstance(blk, Mapping):
            continue
        text = str(blk.get("spoken_text") or blk.get("text") or "").strip()
        if not text:
            continue
        style_parts = [
            str(blk.get(k)).strip()
            for k in (
                "emotion",
                "emotional_intent",
                "delivery",
                "prosody",
                "pacing",
                "pace",
                "intensity",
            )
            if blk.get(k)
        ]
        custom_style = str(blk.get("suggested_tts_style") or blk.get("style") or "").strip()
        if custom_style:
            style_parts.insert(0, custom_style)
        result.append(
            SpeechBlock(
                text=text,
                style=", ".join(style_parts),
                block_id=str(blk.get("segment_id") or blk.get("block_id") or f"B{idx + 1:02d}"),
            )
        )
    return tuple(result)


class GeminiTTSClient:
    """High-level single-narrator Gemini 3.8 TTS client with cache, quota & retries."""

    def __init__(
        self,
        *,
        mode: str = "mock",
        api_key: str | None = None,
        api_key_env_var: str = "GEMINI_API_KEY",
        env_path: str | Path | None = None,
        api_version: str = REQUIRED_API_VERSION,
        cache: TTSAudioCache | None = None,
        quota_manager: QuotaManager | None = None,
        quota_config: QuotaConfig | None = None,
        transport: InteractionsTransport | None = None,
        max_retries: int = 2,
        backoff_base_seconds: float = 2.0,
        backoff_max_seconds: float = 60.0,
        sleep_fn: Callable[[float], None] | None = None,
        clock: Callable[[], dt.datetime] | None = None,
        allow_silent_audio: bool = False,
        logger_name: str = "tts.client",
    ) -> None:
        if mode not in ("live", "mock"):
            raise TTSConfigError(f"mode must be 'live' or 'mock', got '{mode}'.")
        validate_api_version(api_version)
        if max_retries < 0 or max_retries > 5:
            raise TTSConfigError(f"max_retries must be between 0 and 5, got {max_retries}.")

        self.mode = mode
        self.api_version = api_version
        self.max_retries = max_retries
        self.backoff_base_seconds = backoff_base_seconds
        self.backoff_max_seconds = backoff_max_seconds
        self._sleep = sleep_fn or time.sleep
        self._clock = clock or (lambda: dt.datetime.now(dt.timezone.utc))
        self.allow_silent_audio = allow_silent_audio
        self.logger = get_safe_logger(logger_name)

        self.cache = cache or TTSAudioCache()
        self.quota_manager = quota_manager or QuotaManager(
            quota_config or QuotaConfig.unconfigured_default(),
            clock=self._clock,
            sleep_fn=self._sleep,
        )
        self._secrets: list[str] = []
        self._transport = transport
        self._api_key_env_var = api_key_env_var
        self._env_path = Path(env_path) if env_path is not None else None
        self._explicit_api_key = api_key

        if api_key:
            register_secret(api_key)
            self._secrets.append(api_key)

    def _get_transport(self) -> InteractionsTransport:
        if self._transport is not None:
            return self._transport
        if self.mode == "mock":
            raise TTSConfigError(
                "Client is in 'mock' mode without a mock transport attached. "
                "Provide a mock `transport=` or run `dry_run()`."
            )
        key = get_api_key(
            api_key=self._explicit_api_key,
            api_key_env_var=self._api_key_env_var,
            env_path=self._env_path,
            required=True,
        )
        assert key is not None
        self._secrets.append(key)
        self._transport = GoogleGenAITransport(api_key=key, api_version=self.api_version)
        return self._transport

    def dry_run(self, req: TTSRequest) -> DryRunReport:
        """Compute canonical SHA-256 fingerprint, pacing note & quota check offline."""
        payload, warnings, sdk_validated = build_interactions_payload(req)
        key_input = request_to_cache_key(req)
        lookup = self.cache.lookup(key_input, load_bytes=False)

        plain_spoken = strip_inline_vocal_tags(req.combined_transcript())
        word_count = len(plain_spoken.split()) if plain_spoken else 0
        est_tokens = estimate_input_tokens(payload)
        est_min_s = round(word_count / GUIDELINE_PACE_WPS_MAX, 1) if word_count else 0.0
        est_max_s = round(word_count / GUIDELINE_PACE_WPS_MIN, 1) if word_count else 0.0

        pacing_note = (
            f"Soft initial guideline only (NOT rigid): {word_count} spoken words ≈ "
            f"{est_min_s}–{est_max_s}s at ~2–2.5 kata/s (target {int(TARGET_DURATION_MIN_S)}–"
            f"{int(TARGET_DURATION_MAX_S)}s / ~{GUIDELINE_WORDS_MIN}–{GUIDELINE_WORDS_MAX} kata, "
            f"max {int(MAX_DURATION_S)}s). Final duration follows actual Gemini TTS output."
        )
        if est_min_s > MAX_DURATION_S:
            warnings.append(
                f"Estimated minimum duration ({est_min_s}s) may exceed {int(MAX_DURATION_S)}s max; "
                "verify actual Gemini TTS duration without forcing rushed speech."
            )

        live_ok, live_reason = self.quota_manager.check_live_ready(req.model)
        q_status = self.quota_manager.get_status(req.model)

        return DryRunReport(
            fingerprint=lookup.fingerprint,
            model=req.model,
            voice=req.voice,
            api_version=req.api_version,
            cache_hit=lookup.hit,
            cache_reason=lookup.reason,
            spoken_word_count=word_count,
            inline_vocal_tags=req.inline_vocal_tags(),
            estimated_input_tokens=est_tokens,
            estimated_duration_range_s=(est_min_s, est_max_s),
            pacing_note=pacing_note,
            live_quota_ready=live_ok,
            live_quota_reason=live_reason,
            quota_status=q_status,
            request_payload=payload,
            sdk_schema_validated=sdk_validated,
            warnings=tuple(warnings),
        )

    def _compute_backoff_seconds(self, attempt_index: int, retry_after: float | None = None) -> float:
        exp_wait = min(self.backoff_max_seconds, self.backoff_base_seconds * (2 ** attempt_index))
        if retry_after is not None and retry_after >= 0:
            # Always respect server Retry-After (bounded only by sanity cap if extreme? No, honor Retry-After!)
            return max(retry_after, exp_wait)
        return exp_wait

    def synthesize(
        self,
        req: TTSRequest,
        *,
        output_path: str | Path | None = None,
        use_cache: bool = True,
        save_to_cache: bool = True,
        wait_if_rate_limited: bool = True,
        max_rate_wait_seconds: float = 65.0,
        respect_reserve: bool = True,
        overwrite_output: bool = True,
    ) -> TTSResult:
        """Synthesize single-narrator WAV audio (with cache, quota, validation, retries)."""
        payload, warnings, _ = build_interactions_payload(req)
        key_input = request_to_cache_key(req)
        fingerprint = key_input.sha256()

        # 1. Check persistent SHA-256 cache first (consumes zero quota on valid hit)
        if use_cache:
            cached = self.cache.lookup(key_input, load_bytes=True)
            if cached.hit and cached.wav_bytes is not None and cached.wav_info is not None:
                self.quota_manager.record_cache_hit(req.model, fingerprint=fingerprint)
                dest_p: Path | None = None
                if output_path is not None:
                    save_validated_wav(
                        cached.wav_bytes,
                        output_path,
                        overwrite=overwrite_output,
                        allow_all_zero=True,
                    )
                    dest_p = Path(output_path)
                self.logger.info(
                    "TTS cache HIT fingerprint=%s model=%s voice=%s dur=%.2fs",
                    fingerprint[:12],
                    req.model,
                    req.voice,
                    cached.wav_info.duration_seconds,
                )
                return TTSResult(
                    fingerprint=fingerprint,
                    model=req.model,
                    voice=req.voice,
                    api_version=req.api_version,
                    wav_bytes=cached.wav_bytes,
                    wav_info=cached.wav_info,
                    output_path=dest_p,
                    cache_hit=True,
                    cache_wav_path=cached.wav_path,
                    cache_meta_path=cached.meta_path,
                    mode="cache",
                    attempts=0,
                    usage=TTSUsage(),
                    warnings=tuple(warnings),
                )
            elif cached.reason.startswith("invalid_"):
                warnings.append(f"Ignored invalid cache entry ({cached.reason}); file kept untouched.")
                self.logger.warning(
                    "TTS cache INVALID fingerprint=%s reason=%s (kept untouched; will re-synthesize)",
                    fingerprint[:12],
                    cached.reason,
                )

        # 2. Enforce live quota readiness BEFORE loading API key or initializing SDK transport
        if self.mode == "live":
            live_ok, live_reason = self.quota_manager.check_live_ready(req.model)
            if not live_ok:
                from .errors import TTSQuotaNotConfiguredError

                raise TTSQuotaNotConfiguredError(
                    live_reason,
                    details={"model": req.model, "project_id": self.quota_manager.config.project_id},
                )

        est_tokens = estimate_input_tokens(payload)
        transport = self._get_transport()

        attempts = 0
        last_error: TTSError | None = None

        for attempt_idx in range(self.max_retries + 1):
            attempts = attempt_idx + 1
            reservation = self.quota_manager.acquire(
                req.model,
                estimated_tokens=est_tokens,
                mode=self.mode,
                wait_if_rate_limited=wait_if_rate_limited,
                max_wait_seconds=max_rate_wait_seconds,
                respect_reserve=respect_reserve,
            )

            self.logger.info(
                "TTS dispatch mode=%s attempt=%d/%d model=%s voice=%s api=%s fp=%s est_tokens=%d",
                self.mode,
                attempts,
                self.max_retries + 1,
                req.model,
                req.voice,
                req.api_version,
                fingerprint[:12],
                est_tokens,
            )

            try:
                raw_response = transport.create_interaction(
                    payload=payload,
                    api_version=req.api_version,
                    timeout_seconds=req.timeout_seconds,
                )
                wav_bytes, resp_mime, usage, interaction_id = extract_audio_bytes_from_interaction(
                    raw_response
                )
                if resp_mime and "wav" not in str(resp_mime).lower():
                    raise TTSInvalidAudioError(
                        f"Expected unary WAV response ('audio/wav'), got mime_type='{resp_mime}'."
                    )

                # Strict RIFF/WAVE validation (catches raw PCM, truncation, double-WAV!)
                wav_info = validate_wav_bytes(
                    wav_bytes,
                    allow_all_zero=self.allow_silent_audio,
                )
                if wav_info.duration_seconds > MAX_DURATION_S:
                    warnings.append(
                        f"Synthesized audio duration {wav_info.duration_seconds:.2f}s exceeds "
                        f"{int(MAX_DURATION_S)}s Shorts maximum. Do NOT time-stretch; revise script if needed."
                    )

                self.quota_manager.record_success(
                    reservation,
                    input_tokens=usage.input_tokens,
                    output_tokens=usage.output_tokens,
                    total_tokens=usage.total_tokens,
                    fingerprint=fingerprint,
                    duration_seconds=wav_info.duration_seconds,
                )

                cache_wav_p: Path | None = None
                cache_meta_p: Path | None = None
                if save_to_cache:
                    stored = self.cache.store(
                        key_input,
                        wav_bytes,
                        extra_request_info={
                            "interaction_id": interaction_id,
                            "input_tokens": usage.input_tokens,
                            "output_tokens": usage.output_tokens,
                            "total_tokens": usage.total_tokens,
                        },
                        now_utc=self._clock(),
                        source_mode=self.mode,
                    )
                    cache_wav_p = stored.wav_path
                    cache_meta_p = stored.meta_path

                dest_p = None
                if output_path is not None:
                    save_validated_wav(
                        wav_bytes,
                        output_path,
                        overwrite=overwrite_output,
                        allow_all_zero=self.allow_silent_audio,
                    )
                    dest_p = Path(output_path)

                self.logger.info(
                    "TTS SUCCESS mode=%s model=%s fp=%s dur=%.2fs rate=%dHz bytes=%d",
                    self.mode,
                    req.model,
                    fingerprint[:12],
                    wav_info.duration_seconds,
                    wav_info.sample_rate,
                    wav_info.byte_size,
                )
                return TTSResult(
                    fingerprint=fingerprint,
                    model=req.model,
                    voice=req.voice,
                    api_version=req.api_version,
                    wav_bytes=wav_bytes,
                    wav_info=wav_info,
                    output_path=dest_p,
                    cache_hit=False,
                    cache_wav_path=cache_wav_p,
                    cache_meta_path=cache_meta_p,
                    mode=self.mode,
                    attempts=attempts,
                    usage=usage,
                    interaction_id=interaction_id,
                    warnings=tuple(warnings),
                )

            except Exception as exc:
                mapped = map_exception_to_tts_error(
                    exc,
                    model=req.model,
                    api_version=req.api_version,
                    secrets=self._secrets,
                    now_utc=self._clock(),
                )
                last_error = mapped

                # HTTP 429 RPD exhaustion -> mark ledger exhausted and STOP immediately!
                if isinstance(mapped, TTSRateLimitError) and mapped.quota_scope == "rpd":
                    self.quota_manager.record_failure(
                        reservation,
                        error_type=type(mapped).__name__,
                        http_status=429,
                        message=mapped.message,
                        release_rpd_slot=False,
                        mark_remote_rpd_exhausted=True,
                    )
                    _, reset_pt, reset_utc = pacific_day_bounds(
                        self._clock(), self.quota_manager.config.timezone
                    )
                    self.logger.error(
                        "TTS HALTED (RPD exhausted) model=%s reset_pt=%s",
                        req.model,
                        reset_pt.isoformat(),
                    )
                    raise TTSDailyQuotaExhaustedError(
                        mapped.message,
                        model=req.model,
                        project_id=self.quota_manager.config.project_id,
                        reset_at_pt=reset_pt.isoformat(),
                        reset_at_utc=reset_utc.isoformat(),
                        http_status=429,
                        details={"violations": mapped.quota_violations},
                        secrets=self._secrets,
                    ) from mapped

                # Timeout / unknown server state -> keep RPD reserved, NEVER blindly retry!
                if mapped.server_state_unknown or isinstance(mapped, TTSTimeoutError):
                    self.quota_manager.record_failure(
                        reservation,
                        error_type=type(mapped).__name__,
                        http_status=mapped.http_status,
                        message=mapped.message,
                        release_rpd_slot=False,
                        server_state_unknown=True,
                    )
                    self.logger.error(
                        "TTS HALTED (unknown server state; no blind retry) type=%s msg=%s",
                        type(mapped).__name__,
                        redact_text(mapped.message, self._secrets),
                    )
                    raise mapped from exc

                # Release RPD slot only for confirmed rejected calls that did not consume quota
                # (pre-send connect error or transient 429 RPM/TPM; keep conservative for 5xx/audio errors)
                safe_release = (
                    (isinstance(mapped, TTSConnectionError) and mapped.pre_send)
                    or (isinstance(mapped, TTSRateLimitError) and mapped.quota_scope in ("rpm", "tpm"))
                )
                self.quota_manager.record_failure(
                    reservation,
                    error_type=type(mapped).__name__,
                    http_status=mapped.http_status,
                    message=mapped.message,
                    release_rpd_slot=safe_release,
                    server_state_unknown=False,
                )

                can_retry = mapped.retryable and attempt_idx < self.max_retries
                if not can_retry:
                    self.logger.error(
                        "TTS FAILED (no retry) attempt=%d type=%s status=%s msg=%s",
                        attempts,
                        type(mapped).__name__,
                        mapped.http_status,
                        redact_text(mapped.message, self._secrets),
                    )
                    raise mapped from exc

                retry_after = mapped.retry_after_seconds if isinstance(mapped, TTSRateLimitError) else None
                wait_s = self._compute_backoff_seconds(attempt_idx, retry_after=retry_after)
                self.logger.warning(
                    "TTS transient error attempt=%d/%d type=%s status=%s; backing off %.2fs",
                    attempts,
                    self.max_retries + 1,
                    type(mapped).__name__,
                    mapped.http_status,
                    wait_s,
                )
                self._sleep(wait_s)

        assert last_error is not None
        raise last_error
