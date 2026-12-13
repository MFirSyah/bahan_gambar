"""Canonical `voice_direction.json` schema (v2.0.0), migrator, validator & TTS translator.

Unifies the three legacy formats identified in `docs/FINAL_POST_PRODUCTION_SYSTEM_AUDIT.md`:
1. `production/templates/voice_direction.template.json` v1 (`blocks[]`)
2. Episode production format (EP001/EP002 `performance_segments[]` with `direction`)
3. `docs/narrator_performance_config.json` (`segments[]` with 14 annotation fields)

Truthfulness rules:
- `single_block_single_request` is LIVE-VERIFIED (`v1beta`, `gemini-3.8-flash-tts`, `Charon`).
- `multi_block_single_request` (`TTSRequest.blocks`) is implemented in code ONLY and
  has NOT been live-verified against the Google Gemini API server. Translating in
  multi-block mode requires explicit `allow_unverified_multiblock=True` and NEVER
  claims live verification.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Mapping

from .client import SpeechBlock, TTSRequest, detect_stage_directions_in_transcript
from .config import (
    DEFAULT_LANGUAGE,
    DEFAULT_NARRATOR_ID,
    DEFAULT_PROVIDER,
    DEFAULT_SAMPLE_RATE,
    PRIMARY_MODEL,
    PRIMARY_VOICE_CANDIDATE,
    REQUIRED_API_VERSION,
    SUPPORTED_MODELS,
    extract_inline_vocal_tags,
    strip_inline_vocal_tags,
)
from .errors import TTSBadRequestError, TTSConfigError

CANONICAL_SCHEMA_VERSION = "2.0.0"

ALLOWED_STORY_BEATS: frozenset[str] = frozenset(
    {
        "hook",
        "mystery_investigation",
        "unease_foreboding",
        "escalation",
        "shock_discovery",
        "final_reveal",
        "resolution",
        "exposition",
        "cliffhanger",
    }
)

ALLOWED_PACES: frozenset[str] = frozenset(
    {"slow", "measured", "steady", "brisk", "urgent"}
)

ALLOWED_WIRE_MODES: frozenset[str] = frozenset(
    {"single_block_single_request", "multi_block_single_request"}
)

ALLOWED_DELIVERY_STYLES: frozenset[str] = frozenset(
    {
        "conversational",
        "whispering",
        "restrained",
        "urgent",
        "emphatic",
        "calm",
        "documentary",
    }
)

DEFAULT_VOICE_B_STYLE = (
    "Mature, calm, authoritative Indonesian third-person cinematic mystery narrator. "
    "Steady engaging pace, never sleepy or monotone, no constant whispering. "
    "Firm intriguing hook, calm exposition, rising tension on escalation, "
    "subtle expressive shift on quoted lines using the same voice, "
    "and controlled haunting cadence on reveals."
)

# Maps canonical pace/beat/intensity to Remotion subtitle `DeliveryStyle`
_BEAT_TO_DELIVERY: dict[str, str] = {
    "hook": "emphatic",
    "mystery_investigation": "calm",
    "exposition": "calm",
    "unease_foreboding": "restrained",
    "escalation": "urgent",
    "shock_discovery": "emphatic",
    "final_reveal": "emphatic",
    "cliffhanger": "restrained",
    "resolution": "calm",
}

_PACE_ALIASES: dict[str, str] = {
    "normal": "steady",
    "medium": "steady",
    "moderate": "measured",
    "fast": "brisk",
    "deliberate": "measured",
    "very_slow": "slow",
}

_INTENSITY_WORD_MAP: dict[str, int] = {
    "very_low": 1,
    "low": 2,
    "medium": 3,
    "moderate": 3,
    "high": 4,
    "peak": 5,
    "very_high": 5,
}

DEFAULT_SCHEMA_PATH = (
    Path(__file__).resolve().parent.parent
    / "production"
    / "templates"
    / "voice_direction.schema.json"
)


def _coerce_intensity(raw_val: Any, default: int = 3) -> int:
    if isinstance(raw_val, bool):
        return default
    if isinstance(raw_val, (int, float)):
        val = int(round(raw_val))
        return max(1, min(5, val))
    if isinstance(raw_val, str):
        key = raw_val.strip().lower().replace(" ", "_")
        if key.isdigit():
            return max(1, min(5, int(key)))
        if key in _INTENSITY_WORD_MAP:
            return _INTENSITY_WORD_MAP[key]
    return default


def _coerce_pace(raw_val: Any, default: str = "steady") -> str:
    if not raw_val:
        return default
    p = str(raw_val).strip().lower().replace(" ", "_")
    if p in ALLOWED_PACES:
        return p
    return _PACE_ALIASES.get(p, default)


def _coerce_beat(raw_val: Any, label: str = "") -> str:
    cand = str(raw_val or label or "mystery_investigation").strip().lower().replace(" ", "_").replace("/", "_")
    if cand in ALLOWED_STORY_BEATS:
        return cand
    if "hook" in cand:
        return "hook"
    if "escalat" in cand or "climax" in cand or "rising" in cand:
        return "escalation"
    if "shock" in cand or "discov" in cand:
        return "shock_discovery"
    if "reveal" in cand or "twist" in cand or "payoff" in cand:
        return "final_reveal"
    if "cliff" in cand:
        return "cliffhanger"
    if "resol" in cand or "clos" in cand or "end" in cand:
        return "resolution"
    if "uneas" in cand or "dread" in cand or "forebod" in cand or "suspens" in cand or "tense" in cand:
        return "unease_foreboding"
    return "mystery_investigation"


def detect_voice_direction_source_format(raw: Mapping[str, Any]) -> str:
    """Identify which of the 3 legacy formats (or canonical v2) *raw* uses."""
    ver = str(raw.get("schema_version") or "")
    if ver.startswith("2.") and isinstance(raw.get("segments"), list):
        return "canonical_v2"
    if isinstance(raw.get("performance_segments"), list):
        return "ep001_performance_segments"
    if isinstance(raw.get("blocks"), list):
        return "template_v1_blocks"
    if isinstance(raw.get("segments"), list):
        return "narrator_performance_config_segments"
    return "minimal_flat"


def normalize_voice_direction(raw: Mapping[str, Any]) -> dict[str, Any]:
    """Deterministically normalize any supported voice_direction schema to canonical v2.0.0.

    Does NOT mutate the caller's mapping or any file on disk.
    """
    src_fmt = detect_voice_direction_source_format(raw)
    ref_text_top = str(
        raw.get("tts_transcript")
        or raw.get("reference_transcript")
        or raw.get("reference_transcript_clean")
        or ""
    )

    raw_segs: list[Mapping[str, Any]] = []
    if isinstance(raw.get("segments"), list):
        raw_segs = [s for s in raw["segments"] if isinstance(s, Mapping)]
    elif isinstance(raw.get("performance_segments"), list):
        raw_segs = [s for s in raw["performance_segments"] if isinstance(s, Mapping)]
    elif isinstance(raw.get("blocks"), list):
        raw_segs = [s for s in raw["blocks"] if isinstance(s, Mapping)]

    canonical_segments: list[dict[str, Any]] = []
    cursor = 0
    for idx, seg in enumerate(raw_segs):
        seg_id = str(seg.get("segment_id") or seg.get("block_id") or f"SEG-{idx + 1:02d}").strip()
        label = str(seg.get("label") or "").strip()
        beat = _coerce_beat(seg.get("story_beat"), label=label)

        spoken_text = str(seg.get("spoken_text") or seg.get("text") or "").strip()
        t_start = seg.get("text_start")
        t_end = seg.get("text_end")
        if not spoken_text and ref_text_top and isinstance(t_start, int) and isinstance(t_end, int):
            spoken_text = ref_text_top[max(0, t_start) : max(0, t_end)].strip()

        if isinstance(t_start, int) and isinstance(t_end, int) and t_end >= t_start:
            text_start, text_end = t_start, t_end
        elif spoken_text and ref_text_top:
            pos = ref_text_top.find(spoken_text, cursor)
            if pos >= 0:
                text_start, text_end = pos, pos + len(spoken_text)
                cursor = text_end
            else:
                text_start, text_end = cursor, cursor + len(spoken_text)
                cursor = text_end + 1
        else:
            text_start, text_end = cursor, cursor + len(spoken_text)
            cursor = text_end + (1 if spoken_text else 0)

        intensity = _coerce_intensity(seg.get("vocal_intensity", seg.get("intensity")), default=3)
        pace = _coerce_pace(seg.get("pace", seg.get("pacing")), default="steady")

        delivery_instruction = str(
            seg.get("delivery_instruction")
            or seg.get("direction")
            or ", ".join(
                str(seg[k]).strip()
                for k in ("emotion", "delivery", "prosody")
                if seg.get(k)
            )
            or f"Controlled {beat.replace('_', ' ')} delivery"
        ).strip()

        emotional_intent = str(
            seg.get("emotional_intent")
            or seg.get("emotion")
            or delivery_instruction
        ).strip()

        raw_delivery = str(seg.get("subtitle_delivery") or seg.get("delivery") or "").strip().lower()
        subtitle_delivery = (
            raw_delivery
            if raw_delivery in ALLOWED_DELIVERY_STYLES
            else _BEAT_TO_DELIVERY.get(beat, "calm")
        )

        suggested_style = str(
            seg.get("suggested_tts_style")
            or seg.get("style")
            or ""
        ).strip()

        emp_raw = seg.get("emphasis_words") or []
        emphasis_words = [str(w).strip() for w in emp_raw if str(w).strip()]

        pause_before = int(seg.get("pause_before_ms") or 0)
        pause_after = int(seg.get("pause_after_ms") or 0)
        conf_raw = seg.get("confidence")
        confidence = float(conf_raw) if isinstance(conf_raw, (int, float)) else 1.0
        manual_review = bool(seg.get("manual_review_required", False))

        canonical_segments.append(
            {
                "segment_id": seg_id,
                "story_beat": beat,
                "label": label or beat.replace("_", " ").title(),
                "spoken_text": spoken_text,
                "text_start": text_start,
                "text_end": text_end,
                "emotional_intent": emotional_intent,
                "vocal_intensity": intensity,
                "pace": pace,
                "subtitle_delivery": subtitle_delivery,
                "emphasis_words": emphasis_words,
                "pause_before_ms": max(0, pause_before),
                "pause_after_ms": max(0, pause_after),
                "delivery_instruction": delivery_instruction,
                "suggested_tts_style": suggested_style,
                "confidence": round(max(0.0, min(1.0, confidence)), 4),
                "manual_review_required": manual_review,
            }
        )

    tts_transcript = str(raw.get("tts_transcript") or raw.get("reference_transcript") or "").strip()
    if not tts_transcript and canonical_segments:
        tts_transcript = "\n".join(s["spoken_text"] for s in canonical_segments if s["spoken_text"])

    ref_clean = str(raw.get("reference_transcript_clean") or "").strip()
    if not ref_clean and tts_transcript:
        ref_clean = strip_inline_vocal_tags(tts_transcript)

    wire_mode = str(raw.get("wire_dispatch_mode") or "single_block_single_request").strip()
    if wire_mode not in ALLOWED_WIRE_MODES:
        wire_mode = "single_block_single_request"

    voice_id = raw.get("voice_id") if raw.get("voice_id") is not None else raw.get("voice")
    if voice_id is not None:
        voice_id = str(voice_id).strip() or None
    model_id = str(raw.get("model_id") or raw.get("model") or PRIMARY_MODEL).strip()
    speech_style = str(raw.get("speech_metadata_style") or raw.get("speech_style") or "").strip()
    if not speech_style and tts_transcript:
        speech_style = DEFAULT_VOICE_B_STYLE

    inline_tags = list(extract_inline_vocal_tags(tts_transcript)) if tts_transcript else []

    return {
        "schema_version": CANONICAL_SCHEMA_VERSION,
        "source_format_detected": src_fmt,
        "content_id": str(raw.get("content_id") or raw.get("source_script_id") or "").strip(),
        "title": str(raw.get("title") or "").strip(),
        "niche": str(raw.get("niche") or "Horor & Misteri Psikologis").strip(),
        "story_type": str(raw.get("story_type") or "fiction").strip(),
        "language": str(raw.get("language") or DEFAULT_LANGUAGE).strip(),
        "narrator_id": str(raw.get("narrator_id") or DEFAULT_NARRATOR_ID).strip(),
        "narration_mode": str(raw.get("narration_mode") or "single_narrator").strip(),
        "default_pov": str(raw.get("default_pov") or "third_person").strip(),
        "allow_character_multi_speaker_voices": bool(raw.get("allow_character_multi_speaker_voices", False)),
        "provider": str(raw.get("provider") or DEFAULT_PROVIDER).strip(),
        "api_version": str(raw.get("api_version") or REQUIRED_API_VERSION).strip(),
        "model_id": model_id,
        "voice_id": voice_id or PRIMARY_VOICE_CANDIDATE,
        "voice_profile": str(raw.get("voice_profile") or "Voice B — Cinematic Mystery Narrator").strip(),
        "sample_rate_hz": int(raw.get("sample_rate_hz") or DEFAULT_SAMPLE_RATE),
        "wire_dispatch_mode": wire_mode,
        "multi_block_live_verified": False,
        "speech_metadata_style": speech_style,
        "tts_transcript": tts_transcript,
        "reference_transcript_clean": ref_clean,
        "inline_vocal_tags_used": inline_tags,
        "status": str(raw.get("status") or "draft").strip(),
        "notes": str(raw.get("notes") or "").strip(),
        "segments": canonical_segments,
    }


def validate_voice_direction(
    raw: Mapping[str, Any],
    *,
    require_non_empty_transcript: bool = True,
    allow_multi_speaker: bool = False,
) -> list[str]:
    """Validate canonical (or legacy, after normalization) `voice_direction` mapping."""
    errors: list[str] = []
    if not isinstance(raw, Mapping):
        return ["voice_direction root must be a JSON object"]

    raw_wire = raw.get("wire_dispatch_mode")
    if raw_wire is not None and str(raw_wire) not in ALLOWED_WIRE_MODES:
        errors.append(
            f"wire_dispatch_mode must be one of {sorted(ALLOWED_WIRE_MODES)}, got {raw_wire!r}"
        )

    raw_provider = str(raw.get("provider") or DEFAULT_PROVIDER).strip().lower()
    is_gk = raw_provider in {"geraikita", "geraikita_elevenlabs"}
    raw_model = str(raw.get("model_id") or raw.get("model") or ("elevenlabs-tts" if is_gk else PRIMARY_MODEL)).strip()
    if is_gk:
        if raw_model != "elevenlabs-tts":
            errors.append(f"Unsupported GeraiKita model_id '{raw_model}'; allowed: ('elevenlabs-tts',)")
        raw_voice = str(raw.get("voice_id") if raw.get("voice_id") is not None else raw.get("voice") or "").strip().lower()
        if raw_voice not in {"laura", "arnold"}:
            errors.append(
                f"Unsupported GeraiKita batch voice_id {raw_voice!r}; allowed: ('arnold', 'laura')"
            )
    else:
        if raw_model not in SUPPORTED_MODELS:
            errors.append(f"Unsupported model_id '{raw_model}'; allowed: {SUPPORTED_MODELS}")

        raw_api = str(raw.get("api_version") or REQUIRED_API_VERSION).strip()
        if raw_api != REQUIRED_API_VERSION:
            errors.append(f"api_version must be '{REQUIRED_API_VERSION}', got '{raw_api}'")

    if raw.get("allow_character_multi_speaker_voices") and not allow_multi_speaker:
        errors.append(
            "Single-narrator policy violation: allow_character_multi_speaker_voices=true "
            "requires explicit user authorization."
        )
    if raw.get("narration_mode") not in (None, "single_narrator") and not allow_multi_speaker:
        errors.append(
            f"Single-narrator policy violation: narration_mode={raw.get('narration_mode')!r}"
        )

    if raw.get("multi_block_live_verified") is True:
        errors.append(
            "multi_block_live_verified cannot be true until an authorized live multi-block API test proves it."
        )

    doc = normalize_voice_direction(raw)
    if not doc["content_id"]:
        errors.append("Missing required non-empty 'content_id'")
    if not doc["voice_id"]:
        errors.append("Missing required 'voice_id' (e.g. 'Charon')")

    # Check raw segment field validity before coercion masks invalid entries
    raw_segs = raw.get("segments") or raw.get("performance_segments") or raw.get("blocks") or []
    if not isinstance(raw_segs, list) or len(raw_segs) == 0:
        errors.append("Must contain at least one performance segment in 'segments' (or legacy 'performance_segments'/'blocks').")
    else:
        seen_ids: set[str] = set()
        for idx, seg in enumerate(raw_segs):
            if not isinstance(seg, Mapping):
                errors.append(f"segments[{idx}] must be an object")
                continue
            sid = str(seg.get("segment_id") or seg.get("block_id") or "").strip()
            if not sid:
                errors.append(f"segments[{idx}] missing segment_id/block_id")
            elif sid in seen_ids:
                errors.append(f"segments[{idx}] duplicate segment_id '{sid}'")
            else:
                seen_ids.add(sid)
            vi = seg.get("vocal_intensity")
            if vi is not None and (isinstance(vi, bool) or not isinstance(vi, int) or not (1 <= vi <= 5)):
                errors.append(f"segments[{idx}] ({sid}) vocal_intensity must be integer 1..5, got {vi!r}")
            pace_raw = seg.get("pace")
            if pace_raw is not None and str(pace_raw).strip().lower() not in ALLOWED_PACES:
                errors.append(
                    f"segments[{idx}] ({sid}) invalid pace {pace_raw!r}; allowed: {sorted(ALLOWED_PACES)}"
                )
            beat_raw = seg.get("story_beat")
            if beat_raw is not None and str(beat_raw).strip().lower() not in ALLOWED_STORY_BEATS:
                errors.append(
                    f"segments[{idx}] ({sid}) invalid story_beat {beat_raw!r}; allowed: {sorted(ALLOWED_STORY_BEATS)}"
                )
            stext = str(seg.get("spoken_text") or seg.get("text") or "").strip()
            if stext:
                bad_dirs = detect_stage_directions_in_transcript(stext)
                if bad_dirs:
                    errors.append(
                        f"segments[{idx}] ({sid}) contains stage directions inside spoken text: {bad_dirs}"
                    )

    if require_non_empty_transcript:
        if not doc["tts_transcript"]:
            errors.append("tts_transcript is empty")
        else:
            bad_top = detect_stage_directions_in_transcript(doc["tts_transcript"])
            if bad_top:
                errors.append(
                    f"tts_transcript contains stage directions inside spoken text: {bad_top}"
                )
        if not doc["speech_metadata_style"]:
            errors.append("speech_metadata_style must be non-empty")

    return errors


def voice_direction_to_tts_request(
    raw: Mapping[str, Any],
    *,
    allow_flash_lite: bool = False,
    allow_unverified_multiblock: bool = False,
    timeout_seconds: float = 120.0,
    validate_with_sdk_schema: bool = True,
) -> TTSRequest:
    """Deterministically translate canonical or legacy `voice_direction` into `TTSRequest`."""
    errs = validate_voice_direction(raw, require_non_empty_transcript=True)
    if errs:
        raise TTSBadRequestError(f"Invalid voice_direction.json: {'; '.join(errs[:3])}")

    doc = normalize_voice_direction(raw)
    wire_mode = doc["wire_dispatch_mode"]

    if wire_mode == "multi_block_single_request":
        if not allow_unverified_multiblock:
            raise TTSConfigError(
                "wire_dispatch_mode='multi_block_single_request' is NOT live-verified against Gemini API. "
                "Use 'single_block_single_request' (proven on EP001/AUD-01) or pass "
                "allow_unverified_multiblock=True explicitly for an authorized experiment."
            )
        blocks: list[SpeechBlock] = []
        for seg in doc["segments"]:
            if not seg["spoken_text"]:
                continue
            style = seg["suggested_tts_style"] or (
                f"{seg['emotional_intent']}, pace={seg['pace']}, intensity={seg['vocal_intensity']}/5"
            )
            blocks.append(
                SpeechBlock(
                    text=seg["spoken_text"],
                    style=style,
                    block_id=seg["segment_id"],
                )
            )
        if not blocks:
            raise TTSBadRequestError("multi_block_single_request produced 0 non-empty SpeechBlocks.")
        return TTSRequest(
            transcript="",
            blocks=tuple(blocks),
            voice=doc["voice_id"],
            model=doc["model_id"],
            speech_style=doc["speech_metadata_style"],
            language=doc["language"],
            sample_rate=doc["sample_rate_hz"],
            mime_type="audio/wav",
            api_version=doc["api_version"],
            narrator_id=doc["narrator_id"],
            allow_flash_lite=allow_flash_lite,
            allow_multi_speaker=False,
            strict_transcript_guard=True,
            validate_with_sdk_schema=validate_with_sdk_schema,
            timeout_seconds=timeout_seconds,
        )

    # Default & live-verified wire contract: single_block_single_request
    return TTSRequest(
        transcript=doc["tts_transcript"],
        voice=doc["voice_id"],
        model=doc["model_id"],
        speech_style=doc["speech_metadata_style"],
        language=doc["language"],
        sample_rate=doc["sample_rate_hz"],
        mime_type="audio/wav",
        api_version=doc["api_version"],
        narrator_id=doc["narrator_id"],
        allow_flash_lite=allow_flash_lite,
        allow_multi_speaker=False,
        strict_transcript_guard=True,
        validate_with_sdk_schema=validate_with_sdk_schema,
        timeout_seconds=timeout_seconds,
    )


def load_voice_direction(path: str | Path) -> dict[str, Any]:
    """Read and return raw JSON dict from `voice_direction.json`."""
    return json.loads(Path(path).read_text(encoding="utf-8"))
