"""Comprehensive offline unit & integration tests for Phase 3 Gemini TTS infrastructure.

ZERO live Gemini API calls are performed in this suite. All API transport tests
use deterministic local mock transports and synthetic WAV fixtures.

Covers all 17 required verification areas:
 1. API client request construction (+ official google-genai Pydantic validation)
 2. Model selection (primary Flash vs explicit-only Flash-Lite, no auto-fallback)
 3. Voice & style selection (single-narrator default, speech_metadata separation)
 4. WAV validation (RIFF/WAVE, extra chunks, truncation, raw PCM, double-WAV guard)
 5. Cache hit / miss
 6. Cache invalidation & non-destructive corruption handling
 7. SHA-256 fingerprint consistency
 8. Daily quota tracking (timezone-aware Pacific Time PST/PDT midnight reset, threads, persistence)
 9. RPM limiting
10. TPM limiting
11. HTTP 429 handling (RPM vs TPM vs RPD, Retry-After numeric/date & RetryInfo)
12. Retry & backoff + HTTP 400 / 401 / 403 / 404 / 500 / 503 / connection / empty audio
13. Timeout handling (server state unknown, zero blind retry, conservative RPD hold)
14. Secret redaction (logs, exceptions, cache metadata, quota ledger, boolean .env check)
15. Word-level alignment (stdlib wave -> 16 kHz mono float32 bypassing PyAV + cached faster-whisper)
16. Transcript mismatch handling (zero fabricated/interpolated timestamps)
17. Subtitle words.json compatibility (Remotion WordTiming/WordsManifest & JS Math.round parity)
"""

from __future__ import annotations

import base64
import concurrent.futures
import datetime as dt
import hashlib
import io
import json
import logging
import struct
import sys
import wave
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Mapping

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tts.aligner import (
    RawAlignedToken,
    align_tokens_to_reference,
    align_wav_to_words_manifest,
    frame_at,
    make_faster_whisper_transcriber,
    validate_words_manifest,
)
from tts.cache import CacheKeyInput, TTSAudioCache, compute_request_fingerprint
from tts.cli import main as cli_main
from tts.client import (
    GeminiTTSClient,
    SpeechBlock,
    TTSRequest,
    build_interactions_payload,
    extract_audio_bytes_from_interaction,
    request_to_cache_key,
    validate_wire_contract,
    voice_direction_to_blocks,
)
from tts.config import (
    DEFAULT_QUOTA_CONFIG_PATH,
    DEFAULT_VOICE_CONFIG_PATH,
    DOCUMENTED_RESPONSE_FORMAT_KEYS,
    DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS,
    OPTIONAL_LITE_MODEL,
    PRIMARY_MODEL,
    REQUIRED_API_VERSION,
    UNDOCUMENTED_TTS_WIRE_FIELDS,
    ModelQuotaLimit,
    NarratorProfileConfig,
    QuotaConfig,
    check_google_genai_sdk,
    load_env_safely,
)
from tts.errors import (
    TTSAuthError,
    TTSBadRequestError,
    TTSConfigError,
    TTSConnectionError,
    TTSDailyQuotaExhaustedError,
    TTSInvalidAudioError,
    TTSModelSelectionError,
    TTSNotFoundError,
    TTSQuotaNotConfiguredError,
    TTSRateLimitError,
    TTSRateLimitLocalError,
    TTSServerError,
    TTSTimeoutError,
    classify_429_scope,
    parse_retry_after,
)
from tts.quota import QuotaManager, pacific_day_bounds
from tts.redact import (
    REDACTED,
    SecretRedactingFilter,
    clear_registered_secrets,
    get_safe_logger,
    redact_mapping,
    redact_text,
    register_secret,
)
from tts.wav_utils import (
    create_pcm16_wav_bytes,
    decode_wav_to_16k_mono_float32,
    has_riff_wave_header,
    make_synthetic_tone_wav,
    save_validated_wav,
    validate_wav_bytes,
)


# ---------------------------------------------------------------------------
# Deterministic test helpers (NO network calls)
# ---------------------------------------------------------------------------


class FakeClock:
    def __init__(self, start_utc: dt.datetime) -> None:
        self.now = start_utc.astimezone(dt.timezone.utc)
        self.sleeps: list[float] = []

    def __call__(self) -> dt.datetime:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now = self.now + dt.timedelta(seconds=seconds)

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(round(float(seconds), 4))
        self.advance(seconds)


class FakeHTTPError(Exception):
    """Duck-typed HTTP error matching google.genai.errors.APIError attributes."""

    def __init__(
        self,
        code: int,
        message: str,
        *,
        details: Any = None,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.details = details
        self.headers = dict(headers) if headers else {}
        self.response = SimpleNamespace(status_code=code, headers=self.headers)


class MockTransport:
    """Scriptable mock `InteractionsTransport` recording calls without network I/O."""

    def __init__(self, outcomes: list[Any] | None = None) -> None:
        self.outcomes = list(outcomes) if outcomes is not None else []
        self.calls: list[dict[str, Any]] = []

    def create_interaction(
        self,
        *,
        payload: Mapping[str, Any],
        api_version: str,
        timeout_seconds: float,
    ) -> Any:
        self.calls.append(
            {
                "payload": json.loads(json.dumps(payload)),
                "api_version": api_version,
                "timeout_seconds": timeout_seconds,
            }
        )
        if not self.outcomes:
            return make_mock_interaction(make_synthetic_tone_wav(1.2))
        nxt = self.outcomes.pop(0) if len(self.outcomes) > 1 else self.outcomes[0]
        if isinstance(nxt, BaseException):
            raise nxt
        if callable(nxt):
            return nxt(payload, api_version, timeout_seconds)
        return nxt


def make_mock_interaction(
    wav_bytes: bytes,
    *,
    layout: str = "output_audio",
    mime_type: str = "audio/wav",
    input_tokens: int = 45,
    output_tokens: int = 320,
    total_tokens: int = 365,
    interaction_id: str = "ix_mock_001",
    as_bytes: bool = False,
) -> Any:
    encoded: Any = wav_bytes if as_bytes else base64.b64encode(wav_bytes).decode("ascii")
    audio_part = {
        "type": "audio",
        "data": encoded,
        "mime_type": mime_type,
        "sample_rate": 24000,
        "channels": 1,
    }
    usage = {
        "total_input_tokens": input_tokens,
        "total_output_tokens": output_tokens,
        "total_tokens": total_tokens,
    }
    if layout == "output_audio":
        return {"id": interaction_id, "status": "completed", "output_audio": audio_part, "usage": usage}
    if layout == "steps":
        return {
            "id": interaction_id,
            "status": "completed",
            "steps": [{"type": "model_output", "content": [audio_part]}],
            "usage": usage,
        }
    if layout == "outputs":
        return {
            "id": interaction_id,
            "status": "completed",
            "outputs": [audio_part],
            "usage": usage,
        }
    raise ValueError(layout)


def make_configured_quota(
    tmp_path: Path,
    *,
    rpm: int = 3,
    tpm: int | None = 1000,
    rpd: int = 5,
    reserve: int = 0,
    spacing: float | None = None,
    project_id: str = "proj_test_a",
    enable_lite: bool = False,
) -> QuotaConfig:
    return QuotaConfig(
        project_id=project_id,
        ledger_path=tmp_path / ".tts-quota-log.json",
        models={
            PRIMARY_MODEL: ModelQuotaLimit(
                model_id=PRIMARY_MODEL,
                enabled=True,
                role="primary",
                verified_from_dashboard=True,
                verified_at="2026-12-06T00:00:00Z",
                rpm=rpm,
                tpm=tpm,
                rpd=rpd,
                reserve_rpd_for_retakes=reserve,
                min_request_spacing_seconds=spacing,
            ),
            OPTIONAL_LITE_MODEL: ModelQuotaLimit(
                model_id=OPTIONAL_LITE_MODEL,
                enabled=enable_lite,
                role="optional_explicit_only",
                verified_from_dashboard=enable_lite,
                verified_at="2026-12-06T00:00:00Z" if enable_lite else None,
                rpm=rpm if enable_lite else None,
                tpm=tpm if enable_lite else None,
                rpd=rpd if enable_lite else None,
            ),
        },
    )


# ---------------------------------------------------------------------------
# 1. API client request construction & SDK compatibility
# ---------------------------------------------------------------------------


def _collect_all_keys(node: Any) -> set[str]:
    keys: set[str] = set()
    if isinstance(node, Mapping):
        for k, v in node.items():
            keys.add(str(k))
            keys.update(_collect_all_keys(v))
    elif isinstance(node, list):
        for item in node:
            keys.update(_collect_all_keys(item))
    return keys


def test_01_sdk_version_and_interactions_request_construction() -> None:
    ok, ver = check_google_genai_sdk()
    assert ok, f"Expected google-genai >= 2.25.0, got {ver}"

    req = TTSRequest(
        transcript="Malam itu, <short pause> lampu garasi menyala lebih awal. <sigh>",
        voice="Kore",
        model=PRIMARY_MODEL,
        speech_style="suspenseful, calm, measured third-person narrator",
        language="id-ID",
        sample_rate=24000,
        api_version="v1beta",
    )
    payload, warnings, sdk_validated = build_interactions_payload(req)
    assert sdk_validated is True
    assert warnings == []

    # Exact full wire-payload snapshot matching official ai.google.dev Gemini 3.8 TTS docs.
    # NOTE: Neither `delivery` nor `language` is sent on the wire!
    expected_snapshot = {
        "model": "gemini-3.8-flash-tts",
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": "Malam itu, <short pause> lampu garasi menyala lebih awal. <sigh>",
                        "annotations": [
                            {
                                "type": "speech_metadata",
                                "style": "suspenseful, calm, measured third-person narrator",
                            }
                        ],
                    }
                ],
            }
        ],
        "response_format": {
            "type": "audio",
            "mime_type": "audio/wav",
        },
        "generation_config": {
            "speech_config": [
                {"voice": "Kore"},
            ]
        },
    }
    assert payload == expected_snapshot
    assert set(payload["response_format"].keys()) <= DOCUMENTED_RESPONSE_FORMAT_KEYS
    assert isinstance(payload["generation_config"]["speech_config"], list)
    assert len(payload["generation_config"]["speech_config"]) == 1
    assert set(payload["generation_config"]["speech_config"][0].keys()) == DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS
    assert _collect_all_keys(payload).isdisjoint(UNDOCUMENTED_TTS_WIRE_FIELDS)


def test_01e_wire_contract_blocks_undocumented_fields_beyond_sdk_pydantic() -> None:
    """Explicitly reject undocumented fields even when SDK Pydantic models allow them."""
    base_payload, _, _ = build_interactions_payload(
        TTSRequest(transcript="Pintu terbuka perlahan.", voice="Kore", speech_style="calm")
    )

    # Confirm default `delivery` & `language` are rejected by our strict wire guard
    with_delivery = json.loads(json.dumps(base_payload))
    with_delivery["response_format"]["delivery"] = "inline"
    with pytest.raises(TTSBadRequestError, match="delivery"):
        validate_wire_contract(with_delivery)

    with_bit_rate = json.loads(json.dumps(base_payload))
    with_bit_rate["response_format"]["bit_rate"] = 128000
    with pytest.raises(TTSBadRequestError, match="bit_rate"):
        validate_wire_contract(with_bit_rate)

    with_language = json.loads(json.dumps(base_payload))
    with_language["generation_config"]["speech_config"][0]["language"] = "id-ID"
    with pytest.raises(TTSBadRequestError, match="language"):
        validate_wire_contract(with_language)

    with_lang_code = json.loads(json.dumps(base_payload))
    with_lang_code["generation_config"]["speech_config"][0]["language_code"] = "id-ID"
    with pytest.raises(TTSBadRequestError, match="language_code"):
        validate_wire_contract(with_lang_code)

    # Reject non-array speech_config for single speaker
    with_dict_sc = json.loads(json.dumps(base_payload))
    with_dict_sc["generation_config"]["speech_config"] = {"voice": "Kore"}
    with pytest.raises(TTSBadRequestError, match="non-empty array"):
        validate_wire_contract(with_dict_sc)

    # Reject extra undocumented field in speech_metadata or top-level
    with_extra_ann = json.loads(json.dumps(base_payload))
    with_extra_ann["input"][0]["content"][0]["annotations"][0]["emotion"] = "scary"
    with pytest.raises(TTSBadRequestError, match="speech_metadata"):
        validate_wire_contract(with_extra_ann)

    with_extra_top = json.loads(json.dumps(base_payload))
    with_extra_top["undocumented_flag"] = True
    with pytest.raises(TTSBadRequestError, match="top-level"):
        validate_wire_contract(with_extra_top)

    # Demonstrate that google-genai SDK Pydantic alone IS overly permissive (accepts delivery & language),
    # proving why validate_wire_contract() is required beyond SDK schema validation.
    from google.genai import interactions as ix  # type: ignore

    both_undoc = json.loads(json.dumps(base_payload))
    both_undoc["response_format"]["delivery"] = "inline"
    both_undoc["generation_config"]["speech_config"][0]["language"] = "id-ID"
    ix.CreateModelInteraction.model_validate(both_undoc)  # SDK allows it!
    with pytest.raises(TTSBadRequestError):
        validate_wire_contract(both_undoc)  # Our wire guard blocks it!


def test_01f_custom_sample_rate_and_dispatched_wire_payload_snapshot(tmp_path: Path) -> None:
    """Verify non-default sample_rate (16000/8000), v1beta dispatch, internal id-ID metadata & configurability."""
    # Non-default supported sample_rate is explicitly emitted in response_format
    p_16k, _, ok_16k = build_interactions_payload(
        TTSRequest(transcript="Uji 16 kHz.", voice="Fenrir", sample_rate=16000)
    )
    assert ok_16k is True
    assert p_16k["response_format"] == {"type": "audio", "mime_type": "audio/wav", "sample_rate": 16000}
    assert "delivery" not in p_16k["response_format"]

    # End-to-end synthesize() dispatches exact v1beta + cleaned snapshot while retaining id-ID locally
    cache = TTSAudioCache(tmp_path / "cache")
    tr = MockTransport([make_mock_interaction(make_synthetic_tone_wav(0.6))])
    client = GeminiTTSClient(mode="mock", cache=cache, transport=tr)
    req = TTSRequest(
        transcript="Langkah itu berhenti.",
        voice="voice_custom_01",
        model=OPTIONAL_LITE_MODEL,
        allow_flash_lite=True,
        speech_style="low, restrained, eerie",
        language="id-ID",
    )
    res = client.synthesize(req)
    assert len(tr.calls) == 1
    sent = tr.calls[0]
    assert sent["api_version"] == "v1beta"
    assert sent["payload"] == {
        "model": "gemini-3.8-flash-lite-tts",
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": "Langkah itu berhenti.",
                        "annotations": [
                            {
                                "type": "speech_metadata",
                                "style": "low, restrained, eerie",
                            }
                        ],
                    }
                ],
            }
        ],
        "response_format": {
            "type": "audio",
            "mime_type": "audio/wav",
        },
        "generation_config": {
            "speech_config": [{"voice": "voice_custom_01"}],
        },
    }
    assert _collect_all_keys(sent["payload"]).isdisjoint(UNDOCUMENTED_TTS_WIRE_FIELDS)
    # Language metadata remains preserved locally in cache metadata JSON!
    assert res.cache_meta_path is not None
    meta = json.loads(res.cache_meta_path.read_text(encoding="utf-8"))
    assert meta["language"] == "id-ID"
    assert "delivery" not in meta["output_format"]


def test_01b_rejects_non_v1beta_and_inline_stage_directions() -> None:
    with pytest.raises(TTSConfigError, match="v1beta"):
        build_interactions_payload(TTSRequest(transcript="Halo dunia.", voice="Kore", api_version="v1"))

    for bad_text in (
        "[whispered] Malam itu gelap sekali.",
        "(suspenseful) Pintu mulai berderit.",
        "Say this: jangan menoleh ke belakang.",
        "Bacakan dengan gaya: pintu itu terkunci.",
    ):
        with pytest.raises(TTSBadRequestError, match="speech_metadata"):
            build_interactions_payload(TTSRequest(transcript=bad_text, voice="Kore"))


def test_01c_multi_block_single_request_from_voice_direction() -> None:
    vd = {
        "blocks": [
            {
                "block_id": "B01",
                "emotion": "curious",
                "delivery": "restrained",
                "pacing": "measured",
                "spoken_text": "Pukul tiga pagi, suara langkah terdengar di loteng.",
            },
            {
                "block_id": "B02",
                "emotion": "suspenseful",
                "delivery": "whispering",
                "spoken_text": "<short pause> Padahal rumah itu sudah kosong sepuluh tahun.",
            },
        ]
    }
    blocks = voice_direction_to_blocks(vd)
    assert len(blocks) == 2
    payload, _, sdk_ok = build_interactions_payload(TTSRequest(voice="Kore", blocks=blocks))
    assert sdk_ok is True
    assert len(payload["input"][0]["content"]) == 2
    assert len(payload["generation_config"]["speech_config"]) == 1  # single narrator!
    assert payload["input"][0]["content"][1]["annotations"][0]["style"] == "suspenseful, whispering"


def test_01d_extract_all_interaction_audio_layouts() -> None:
    wav = make_synthetic_tone_wav(0.5)
    for layout in ("output_audio", "steps", "outputs"):
        resp = make_mock_interaction(wav, layout=layout)
        raw, mime, usage, ix_id = extract_audio_bytes_from_interaction(resp)
        assert raw == wav
        assert mime == "audio/wav"
        assert usage.total_tokens == 365
        assert ix_id == "ix_mock_001"


# ---------------------------------------------------------------------------
# 2. Model selection (no silent Flash -> Flash-Lite switching)
# ---------------------------------------------------------------------------


def test_02_model_selection_guards() -> None:
    payload, _, _ = build_interactions_payload(TTSRequest(transcript="Tes.", voice="Kore"))
    assert payload["model"] == PRIMARY_MODEL

    # Flash-Lite blocked without explicit allow_flash_lite=True
    with pytest.raises(TTSModelSelectionError, match="disabled by default"):
        build_interactions_payload(
            TTSRequest(transcript="Tes.", voice="Kore", model=OPTIONAL_LITE_MODEL)
        )

    # Explicit opt-in succeeds and validates against SDK schema
    payload_lite, _, sdk_ok = build_interactions_payload(
        TTSRequest(
            transcript="Tes.",
            voice="Kore",
            model=OPTIONAL_LITE_MODEL,
            allow_flash_lite=True,
        )
    )
    assert sdk_ok is True
    assert payload_lite["model"] == OPTIONAL_LITE_MODEL

    # Unsupported model rejected
    with pytest.raises(TTSModelSelectionError, match="Unsupported"):
        build_interactions_payload(TTSRequest(transcript="Tes.", voice="Kore", model="gemini-1.0-fake"))


def test_02b_no_auto_fallback_from_flash_to_lite_on_error(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(
        make_configured_quota(tmp_path, rpd=10, enable_lite=True),
        clock=clock,
        sleep_fn=clock.sleep,
        enforce_in_mock=True,
    )
    transport = MockTransport([FakeHTTPError(503, "Backend overloaded")])
    client = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "cache"),
        quota_manager=qm,
        transport=transport,
        max_retries=1,
        sleep_fn=clock.sleep,
        clock=clock,
    )
    with pytest.raises(TTSServerError):
        client.synthesize(TTSRequest(transcript="Tes.", voice="Kore", model=PRIMARY_MODEL))
    # Every call stayed strictly on PRIMARY_MODEL — never auto-switched to Flash-Lite!
    assert len(transport.calls) == 2
    assert all(c["payload"]["model"] == PRIMARY_MODEL for c in transport.calls)


# ---------------------------------------------------------------------------
# 3. Voice & style selection
# ---------------------------------------------------------------------------


def test_03_voice_style_and_single_narrator_default() -> None:
    with pytest.raises(TTSConfigError, match="voice is required"):
        build_interactions_payload(TTSRequest(transcript="Halo.", voice=""))

    # Multi-speaker blocked by default
    with pytest.raises(TTSConfigError, match="Multi-speaker TTS is disabled"):
        build_interactions_payload(
            TTSRequest(
                transcript="Halo.",
                voice="Kore",
                extra_speakers=({"voice": "Puck", "speaker": "B"},),
            )
        )

    # Without speech_style, annotations omitted cleanly
    p_plain, _, ok = build_interactions_payload(TTSRequest(transcript="Halo.", voice="Fenrir"))
    assert ok is True
    assert "annotations" not in p_plain["input"][0]["content"][0]
    assert p_plain["generation_config"]["speech_config"][0]["voice"] == "Fenrir"

    # Existing project narrator config loads cleanly as single_narrator / third_person / v1beta
    profile = NarratorProfileConfig.from_json_file(DEFAULT_VOICE_CONFIG_PATH)
    assert profile.narration_mode == "single_narrator"
    assert profile.default_pov == "third_person"
    assert profile.allow_multi_speaker is False
    assert profile.api_version == REQUIRED_API_VERSION


# ---------------------------------------------------------------------------
# 4. WAV validation (including double-WAV header detection!)
# ---------------------------------------------------------------------------


def test_04_wav_validation_and_double_wav_guard(tmp_path: Path) -> None:
    wav_ok = make_synthetic_tone_wav(1.5, sample_rate=24000, channels=1)
    assert has_riff_wave_header(wav_ok)
    info = validate_wav_bytes(wav_ok, expected_sample_rate=24000, expected_channels=1)
    assert info.sample_rate == 24000
    assert info.channels == 1
    assert info.bits_per_sample == 16
    assert abs(info.duration_seconds - 1.5) < 1e-4
    assert info.is_all_zero is False

    # Direct save writes exact identical bytes (no second header!)
    dest = tmp_path / "direct.wav"
    save_validated_wav(wav_ok, dest)
    assert dest.read_bytes() == wav_ok

    # WAV with extra JUNK chunk before `data` is accepted
    fmt_chunk = wav_ok[12:36]
    data_chunk = wav_ok[36:]
    junk_chunk = b"JUNK" + struct.pack("<I", 4) + b"\x00\x00\x00\x00"
    body = b"WAVE" + fmt_chunk + junk_chunk + data_chunk
    wav_with_junk = b"RIFF" + struct.pack("<I", len(body)) + body
    info_j = validate_wav_bytes(wav_with_junk)
    assert info_j.num_frames == info.num_frames

    # Reject empty, short, raw PCM, truncated RIFF, zero-length data
    with pytest.raises(TTSInvalidAudioError, match="empty"):
        validate_wav_bytes(b"")
    with pytest.raises(TTSInvalidAudioError, match="too short"):
        validate_wav_bytes(b"RIFF1234")
    with pytest.raises(TTSInvalidAudioError, match="RIFF"):
        validate_wav_bytes(b"\x01\x02" * 500)  # raw headerless PCM
    with pytest.raises(TTSInvalidAudioError, match="Truncated"):
        validate_wav_bytes(wav_ok[:-100])
    with pytest.raises(TTSInvalidAudioError, match="0 audio bytes"):
        empty_data = wav_ok[:40] + struct.pack("<I", 0)
        empty_data = b"RIFF" + struct.pack("<I", len(empty_data) - 8) + empty_data[8:]
        validate_wav_bytes(empty_data)

    # Reject all-zero silent WAV when allow_all_zero=False
    silent = create_pcm16_wav_bytes(np.zeros(2400, dtype=np.int16), sample_rate=24000)
    with pytest.raises(TTSInvalidAudioError, match="silent"):
        validate_wav_bytes(silent, allow_all_zero=False)

    # CRITICAL: Reject double-wrapped WAV (WAV bytes wrapped inside a second WAV header!)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(wav_ok)
    double_wav = buf.getvalue()
    with pytest.raises(TTSInvalidAudioError, match="Double-wrapped WAV"):
        validate_wav_bytes(double_wav)


# ---------------------------------------------------------------------------
# 5, 6, 7. SHA-256 cache hit/miss, invalidation & fingerprint consistency
# ---------------------------------------------------------------------------


def test_05_cache_hit_and_miss(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 10, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(
        make_configured_quota(tmp_path, rpd=5),
        clock=clock,
        sleep_fn=clock.sleep,
        enforce_in_mock=True,
    )
    cache = TTSAudioCache(tmp_path / "cache")
    wav_payload = make_synthetic_tone_wav(1.25)
    transport = MockTransport([make_mock_interaction(wav_payload)])
    client = GeminiTTSClient(mode="mock", cache=cache, quota_manager=qm, transport=transport, clock=clock)

    req = TTSRequest(
        transcript="Jejak kaki itu berhenti tepat di depan pintu. <short pause>",
        voice="Kore",
        speech_style="calm, eerie",
    )
    out1 = tmp_path / "ep1.wav"
    res1 = client.synthesize(req, output_path=out1)
    assert res1.cache_hit is False
    assert res1.attempts == 1
    assert len(transport.calls) == 1
    assert out1.read_bytes() == wav_payload
    assert res1.cache_meta_path is not None and res1.cache_meta_path.is_file()
    meta = json.loads(res1.cache_meta_path.read_text(encoding="utf-8"))
    assert meta["sha256"] == res1.fingerprint
    assert meta["model"] == PRIMARY_MODEL
    assert meta["voice"] == "Kore"
    assert meta["inline_vocal_tags"] == ["<short pause>"]
    assert abs(meta["duration_seconds"] - 1.25) < 1e-4
    assert "created_at_utc" in meta

    # Identical request MUST hit cache without calling transport or spending RPD!
    out2 = tmp_path / "ep1_copy.wav"
    res2 = client.synthesize(req, output_path=out2)
    assert res2.cache_hit is True
    assert res2.mode == "cache"
    assert res2.attempts == 0
    assert len(transport.calls) == 1
    assert out2.read_bytes() == wav_payload
    status = qm.get_status(PRIMARY_MODEL)
    assert status["usage"]["rpd_used_today_pt"] == 1
    assert status["usage"]["requests_cache_hits"] == 1


def test_06_cache_invalidation_non_destructive(tmp_path: Path) -> None:
    cache = TTSAudioCache(tmp_path / "cache")
    key = CacheKeyInput(transcript="Uji validitas cache.", model=PRIMARY_MODEL, voice="Kore")
    wav = make_synthetic_tone_wav(0.6)
    stored = cache.store(key, wav)
    assert stored.wav_path is not None and stored.meta_path is not None

    # 1) Tampered WAV checksum (still valid WAV but altered audio bytes)
    alt_wav = make_synthetic_tone_wav(0.6, frequency_hz=440.0)
    stored.wav_path.write_bytes(alt_wav)
    chk = cache.lookup(key)
    assert chk.hit is False
    assert chk.reason == "invalid_wav_checksum_mismatch"
    assert stored.wav_path.exists() and stored.meta_path.exists()  # NEVER deleted!

    # 2) Corrupt binary WAV
    stored.wav_path.write_bytes(b"NOT_A_WAV_CORRUPT")
    chk2 = cache.lookup(key)
    assert chk2.hit is False
    assert chk2.reason.startswith("invalid_corrupt_wav:")
    assert stored.wav_path.exists()

    # 3) Corrupt metadata JSON
    stored.wav_path.write_bytes(wav)
    stored.meta_path.write_text("{broken json", encoding="utf-8")
    chk3 = cache.lookup(key)
    assert chk3.hit is False
    assert chk3.reason.startswith("invalid_corrupt_metadata_json:")
    assert stored.meta_path.exists()

    # 4) Missing required metadata field
    stored.meta_path.write_text(json.dumps({"sha256": stored.fingerprint}), encoding="utf-8")
    chk4 = cache.lookup(key)
    assert chk4.hit is False
    assert chk4.reason.startswith("invalid_metadata_missing_fields:")

    # 5) Wrong fingerprint in metadata
    stored.meta_path.write_text(
        json.dumps(
            {
                "sha256": "0" * 64,
                "wav_sha256": hashlib.sha256(wav).hexdigest(),
                "model": PRIMARY_MODEL,
                "voice": "Kore",
                "duration_seconds": 0.6,
                "created_at_utc": "2026-12-06T00:00:00+00:00",
            }
        ),
        encoding="utf-8",
    )
    chk5 = cache.lookup(key)
    assert chk5.hit is False
    assert chk5.reason == "invalid_fingerprint_mismatch"


def test_07_sha256_fingerprint_consistency() -> None:
    base = CacheKeyInput(
        transcript="Halo dunia.\nBaris kedua.",
        model=PRIMARY_MODEL,
        voice="Kore",
        speech_style="calm, documentary",
        inline_vocal_tags=("<short pause>",),
        api_version="v1beta",
        output_format={"type": "audio", "mime_type": "audio/wav", "sample_rate": 24000},
        language="id-ID",
    )
    same_crlf = CacheKeyInput(
        transcript="Halo   dunia.\r\n  Baris kedua.  ",
        model=PRIMARY_MODEL,
        voice="Kore",
        speech_style="  calm,   documentary ",
        inline_vocal_tags=("<SHORT PAUSE>",),
        api_version="v1beta",
        output_format={"sample_rate": 24000, "mime_type": "audio/wav", "type": "audio"},
        language="id-ID",
    )
    fp_base = compute_request_fingerprint(base)
    assert len(fp_base) == 64
    assert fp_base == compute_request_fingerprint(same_crlf)

    # Every single meaningful axis MUST alter SHA-256
    variants = [
        CacheKeyInput(transcript="Halo dunia!\nBaris kedua.", model=PRIMARY_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",)),
        CacheKeyInput(transcript=base.transcript, model=OPTIONAL_LITE_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",)),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Fenrir", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",)),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Kore", speech_style="whispered, urgent", inline_vocal_tags=("<short pause>",)),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<sigh>",)),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",), api_version="v1alpha"),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",), output_format={"type": "audio", "mime_type": "audio/wav", "sample_rate": 16000}),
        CacheKeyInput(transcript=base.transcript, model=PRIMARY_MODEL, voice="Kore", speech_style="calm, documentary", inline_vocal_tags=("<short pause>",), language="en-US"),
    ]
    hashes = {compute_request_fingerprint(v) for v in variants}
    assert fp_base not in hashes
    assert len(hashes) == len(variants)


# ---------------------------------------------------------------------------
# 8. Daily quota tracking, PT midnight reset, unconfigured live block & concurrency
# ---------------------------------------------------------------------------


def test_08_unconfigured_quota_blocks_live_allows_mock_and_dry_run(tmp_path: Path) -> None:
    # Use unconfigured fail-closed config (all limits null, verified_from_dashboard=False)
    cfg = QuotaConfig.unconfigured_default(ledger_path=tmp_path / ".tts-quota-log.json")
    qm = QuotaManager(cfg)
    ready, reason = qm.check_live_ready(PRIMARY_MODEL)
    assert ready is False
    assert "verified_from_dashboard" in reason

    # Live client MUST stop before touching API / network!
    live_client = GeminiTTSClient(
        mode="live",
        cache=TTSAudioCache(tmp_path / "cache"),
        quota_manager=qm,
    )
    req = TTSRequest(transcript="Uji blokir mode live.", voice="Charon")
    with pytest.raises(TTSQuotaNotConfiguredError):
        live_client.synthesize(req)

    # Dry-run succeeds offline!
    dr = live_client.dry_run(req)
    assert dr.live_quota_ready is False
    assert dr.sdk_schema_validated is True
    assert dr.spoken_word_count == 4

    # Mock mode succeeds offline without dashboard quota configured!
    mock_transport = MockTransport([make_mock_interaction(make_synthetic_tone_wav(0.5))])
    mock_client = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "cache"),
        quota_manager=qm,
        transport=mock_transport,
    )
    res = mock_client.synthesize(req)
    assert res.wav_info.duration_seconds == pytest.approx(0.5, abs=1e-3)


def test_08e_verified_project_quota_config_and_fail_closed_guards(tmp_path: Path) -> None:
    """Verify actual docs/tts_quota_limits.json matches Phase 3B.1 user-verified dashboard values."""
    cfg = QuotaConfig.from_json_file(DEFAULT_QUOTA_CONFIG_PATH)
    cfg.ledger_path = tmp_path / ".tts-quota-log.json"

    p_lim = cfg.get_model_limit(PRIMARY_MODEL)
    l_lim = cfg.get_model_limit(OPTIONAL_LITE_MODEL)
    assert p_lim is not None and l_lim is not None

    # Primary: enabled, verified, 3 / 10000 / 10, reserve=1, spacing=22
    assert p_lim.enabled is True
    assert p_lim.verified_from_dashboard is True
    assert p_lim.verified_at is not None
    assert p_lim.project_id == cfg.project_id
    assert (p_lim.rpm, p_lim.tpm, p_lim.rpd) == (3, 10000, 10)
    assert p_lim.reserve_rpd_for_retakes == 1
    assert p_lim.usable_rpd_without_reserve() == 9
    assert p_lim.min_request_spacing_seconds == 22

    # Flash-Lite: verified, 3 / 10000 / 10, reserve=1, spacing=22, MUST stay DISABLED
    assert l_lim.enabled is False
    assert l_lim.verified_from_dashboard is True
    assert l_lim.verified_at is not None
    assert l_lim.project_id == p_lim.project_id
    assert (l_lim.rpm, l_lim.tpm, l_lim.rpd) == (3, 10000, 10)
    assert l_lim.reserve_rpd_for_retakes == 1
    assert l_lim.min_request_spacing_seconds == 22

    clock = FakeClock(dt.datetime(2026, 12, 6, 14, 30, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(cfg, clock=clock, sleep_fn=clock.sleep)
    assert qm.check_live_ready(PRIMARY_MODEL)[0] is True
    assert qm.check_live_ready(OPTIONAL_LITE_MODEL)[0] is False  # disabled!

    st = qm.get_status(PRIMARY_MODEL)
    assert st["bucket_key"] != qm.get_status(OPTIONAL_LITE_MODEL)["bucket_key"]
    assert st["limits"]["rpd_usable_without_reserve"] == 9
    assert st["limits"]["min_total_rpd_required_with_reserve"] == 2
    assert st["usage"]["eligible_for_non_retake_request"] is True
    assert qm.has_capacity_for_request(PRIMARY_MODEL, required_requests=1)[0] is True

    # Consume 9 normal requests (advancing clock 22s each) -> 10th blocked because 1 is reserved!
    for _ in range(9):
        qm.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=True)
    assert qm.get_status(PRIMARY_MODEL)["usage"]["rpd_remaining_today_pt"] == 1
    assert qm.get_status(PRIMARY_MODEL)["usage"]["rpd_remaining_usable_today_pt"] == 0
    assert qm.has_capacity_for_request(PRIMARY_MODEL, required_requests=1)[0] is False
    with pytest.raises(TTSDailyQuotaExhaustedError, match="reserving 1"):
        qm.acquire(PRIMARY_MODEL, mode="live")

    # Fail-closed validation rejects bad values (reserve >= rpd, rpm=0, bools, negative spacing)
    for bad in (
        ModelQuotaLimit(model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=3, rpd=1, reserve_rpd_for_retakes=1),
        ModelQuotaLimit(model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=0, rpd=10),
        ModelQuotaLimit(model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=True, rpd=10),  # type: ignore[arg-type]
        ModelQuotaLimit(model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=3, rpd=10, min_request_spacing_seconds=-1),
        ModelQuotaLimit(model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=3, tpm=0, rpd=10),
    ):
        assert bad.validate_for_live()[0] is False


def test_08b_pacific_time_midnight_reset_pst_and_pdt(tmp_path: Path) -> None:
    # Winter (PST = UTC-8): 2026-12-06 17:00 UTC is 2026-12-07 00:00 WIB (midnight WIB!),
    # which is STILL 2026-12-06 09:00 PST -> MUST NOT reset RPD!
    t_before_wib_mid = dt.datetime(2026, 12, 6, 16, 59, 0, tzinfo=dt.timezone.utc)
    t_after_wib_mid = dt.datetime(2026, 12, 6, 17, 1, 0, tzinfo=dt.timezone.utc)
    t_before_pt_mid = dt.datetime(2026, 12, 7, 7, 59, 50, tzinfo=dt.timezone.utc)  # 23:59:50 PST Dec 6
    t_after_pt_mid = dt.datetime(2026, 12, 7, 8, 0, 5, tzinfo=dt.timezone.utc)    # 00:00:05 PST Dec 7

    assert pacific_day_bounds(t_before_wib_mid)[0] == "2026-12-06"
    assert pacific_day_bounds(t_after_wib_mid)[0] == "2026-12-06"
    assert pacific_day_bounds(t_before_pt_mid)[0] == "2026-12-06"
    assert pacific_day_bounds(t_after_pt_mid)[0] == "2026-12-07"

    # Summer (PDT = UTC-7): midnight PT is 07:00 UTC
    assert pacific_day_bounds(dt.datetime(2026, 7, 10, 6, 59, tzinfo=dt.timezone.utc))[0] == "2026-07-09"
    assert pacific_day_bounds(dt.datetime(2026, 7, 10, 7, 1, tzinfo=dt.timezone.utc))[0] == "2026-07-10"

    clock = FakeClock(t_before_wib_mid)
    qm = QuotaManager(make_configured_quota(tmp_path, rpm=10, rpd=1), clock=clock, sleep_fn=clock.sleep)
    res1 = qm.acquire(PRIMARY_MODEL, mode="live")
    qm.record_success(res1, total_tokens=100)

    # Midnight WIB passes -> STILL blocked!
    clock.now = t_after_wib_mid
    with pytest.raises(TTSDailyQuotaExhaustedError):
        qm.acquire(PRIMARY_MODEL, mode="live")

    # 10s before midnight PT -> STILL blocked!
    clock.now = t_before_pt_mid
    with pytest.raises(TTSDailyQuotaExhaustedError):
        qm.acquire(PRIMARY_MODEL, mode="live")

    # 5s after midnight PT -> RESET!
    clock.now = t_after_pt_mid
    res2 = qm.acquire(PRIMARY_MODEL, mode="live")
    assert res2.day_key_pt == "2026-12-07"


def test_08c_per_model_per_project_isolation_reserve_and_persistence(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc))
    cfg = make_configured_quota(tmp_path, rpm=10, rpd=3, reserve=1, enable_lite=True)
    qm = QuotaManager(cfg, clock=clock, sleep_fn=clock.sleep)

    qm.acquire(PRIMARY_MODEL, mode="live")
    qm.acquire(PRIMARY_MODEL, mode="live")
    # Default respect_reserve=True protects the 1 retake slot (2/3 used -> blocked!)
    with pytest.raises(TTSDailyQuotaExhaustedError, match="reserving 1"):
        qm.acquire(PRIMARY_MODEL, mode="live")
    # Flash-Lite bucket is completely separate!
    r_lite = qm.acquire(OPTIONAL_LITE_MODEL, mode="live")
    assert r_lite.model_id == OPTIONAL_LITE_MODEL
    # Different project bucket is completely separate!
    r_proj_b = qm.acquire(PRIMARY_MODEL, mode="live", project_id="proj_test_b")
    assert r_proj_b.project_id == "proj_test_b"

    # Restart simulation: new QuotaManager reads persisted ledger
    qm2 = QuotaManager(cfg, clock=clock, sleep_fn=clock.sleep)
    assert qm2.get_status(PRIMARY_MODEL)["usage"]["rpd_used_today_pt"] == 2
    assert qm2.get_status(PRIMARY_MODEL)["usage"]["rpd_remaining_usable_today_pt"] == 0
    # Explicit retake opts out of reserve to claim slot 3/3
    qm2.acquire(PRIMARY_MODEL, mode="live", respect_reserve=False)
    with pytest.raises(TTSDailyQuotaExhaustedError):
        qm2.acquire(PRIMARY_MODEL, mode="live", respect_reserve=False)


def test_08d_concurrent_threads_cannot_bypass_rpd(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 14, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(make_configured_quota(tmp_path, rpm=50, tpm=None, rpd=4), clock=clock, sleep_fn=clock.sleep)

    def _try_acquire(_: int) -> bool:
        try:
            qm.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=False)
            return True
        except TTSDailyQuotaExhaustedError:
            return False

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(_try_acquire, range(12)))

    assert sum(results) == 4
    assert qm.get_status(PRIMARY_MODEL)["usage"]["rpd_used_today_pt"] == 4


# ---------------------------------------------------------------------------
# 9. RPM limiting
# ---------------------------------------------------------------------------


def test_09_rpm_rolling_window_and_spacing(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(
        make_configured_quota(tmp_path, rpm=2, tpm=None, rpd=10, spacing=5.0),
        clock=clock,
        sleep_fn=clock.sleep,
    )
    qm.acquire(PRIMARY_MODEL, mode="live")
    # Non-blocking call immediately fails due to 5s spacing
    with pytest.raises(TTSRateLimitLocalError) as exc_info:
        qm.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=False)
    assert exc_info.value.scope == "rpm"
    assert exc_info.value.wait_seconds == pytest.approx(5.0, abs=0.05)

    # Blocking call sleeps 5s then acquires #2
    r2 = qm.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=True)
    assert r2.waited_seconds == pytest.approx(5.0, abs=0.05)

    # #3 hits rolling 2 RPM window -> must wait 55s until #1 expires at t=60s
    r3 = qm.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=True, max_wait_seconds=65.0)
    assert r3.waited_seconds == pytest.approx(55.0, abs=0.05)

    # Verify actual 3 RPM + 22s conservative serial spacing (0s, 22s, 44s, 66s)
    c2 = FakeClock(dt.datetime(2026, 12, 6, 13, 0, 0, tzinfo=dt.timezone.utc))
    qm2 = QuotaManager(
        make_configured_quota(tmp_path / "sp22", rpm=3, tpm=10000, rpd=10, reserve=1, spacing=22.0),
        clock=c2,
        sleep_fn=c2.sleep,
    )
    waits = [qm2.acquire(PRIMARY_MODEL, mode="live", wait_if_rate_limited=True).waited_seconds for _ in range(4)]
    assert waits == [0.0, 22.0, 22.0, 22.0]


# ---------------------------------------------------------------------------
# 10. TPM limiting
# ---------------------------------------------------------------------------


def test_10_tpm_rolling_window_and_reconciliation(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(
        make_configured_quota(tmp_path, rpm=10, tpm=500, rpd=10),
        clock=clock,
        sleep_fn=clock.sleep,
    )
    # Single request exceeding TPM immediately rejected
    with pytest.raises(TTSRateLimitLocalError) as big_err:
        qm.acquire(PRIMARY_MODEL, estimated_tokens=600, mode="live")
    assert big_err.value.scope == "tpm"

    r1 = qm.acquire(PRIMARY_MODEL, estimated_tokens=100, mode="live")
    # Per Gemini API rate-limits docs, TPM meters INPUT tokens only!
    # Reconcile with huge audio output_tokens=3400 alongside small input_tokens=80 -> MUST NOT pollute TPM!
    qm.record_success(r1, input_tokens=80, output_tokens=3400, total_tokens=3480)
    st_after_r1 = qm.get_status(PRIMARY_MODEL)
    assert st_after_r1["tpm_basis"] == "input_tokens_per_minute"
    assert st_after_r1["usage"]["tpm_input_used_last_60s"] == 80
    assert st_after_r1["usage"]["tokens_output_today_pt"] == 3400

    # Now add r1b whose actual INPUT tokens are 340 -> 80 + 340 = 420 input tokens in rolling 60s window
    r1b = qm.acquire(PRIMARY_MODEL, estimated_tokens=100, mode="live")
    qm.record_success(r1b, input_tokens=340, output_tokens=1200, total_tokens=1540)
    clock.advance(10.0)

    # 420 + 120 = 540 > 500 input TPM -> non-blocking rejects with ~50s wait
    with pytest.raises(TTSRateLimitLocalError) as tpm_err:
        qm.acquire(PRIMARY_MODEL, estimated_tokens=120, mode="live", wait_if_rate_limited=False)
    assert tpm_err.value.scope == "tpm"
    assert tpm_err.value.wait_seconds == pytest.approx(50.0, abs=0.2)

    # Blocking waits 50s for window expiry then proceeds
    r2 = qm.acquire(PRIMARY_MODEL, estimated_tokens=120, mode="live", wait_if_rate_limited=True)
    assert r2.waited_seconds == pytest.approx(50.0, abs=0.2)


# ---------------------------------------------------------------------------
# 11. HTTP 429 handling (RPM vs TPM vs RPD, Retry-After & RetryInfo)
# ---------------------------------------------------------------------------


def test_11_http_429_parsing_and_rpd_immediate_halt(tmp_path: Path) -> None:
    # Scope classification
    rpd_body = {
        "error": {
            "code": 429,
            "status": "RESOURCE_EXHAUSTED",
            "details": [
                {
                    "@type": "type.googleapis.com/google.rpc.QuotaFailure",
                    "violations": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}],
                }
            ],
        }
    }
    tpm_body = {
        "error": {
            "details": [
                {"violations": [{"quotaMetric": "generativelanguage.googleapis.com/input_token_count"}]}
            ]
        }
    }
    rpm_body = {
        "error": {
            "details": [
                {"violations": [{"quotaId": "RequestsPerMinutePerProject"}]},
                {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "17.5s"},
            ]
        }
    }
    assert classify_429_scope(rpd_body)[0] == "rpd"
    assert classify_429_scope(tpm_body)[0] == "tpm"
    assert classify_429_scope(rpm_body)[0] == "rpm"
    assert classify_429_scope({}, "Too many requests")[0] == "unknown"

    # Retry-After parsing (numeric, HTTP-date, RetryInfo)
    now = dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc)
    assert parse_retry_after({"Retry-After": "12"}, None, now_utc=now) == 12.0
    assert parse_retry_after({"Retry-After": "Sun, 06 Dec 2026 12:00:30 GMT"}, None, now_utc=now) == 30.0
    assert parse_retry_after(None, rpm_body, now_utc=now) == 17.5

    # 429 RPD MUST halt immediately with ZERO retries and block subsequent requests!
    clock = FakeClock(now)
    cfg = make_configured_quota(tmp_path, rpm=10, rpd=10)
    qm = QuotaManager(cfg, clock=clock, sleep_fn=clock.sleep, enforce_in_mock=True)
    transport = MockTransport([FakeHTTPError(429, "Quota exceeded", details=rpd_body)])
    client = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "cache"),
        quota_manager=qm,
        transport=transport,
        max_retries=3,
        sleep_fn=clock.sleep,
        clock=clock,
    )
    with pytest.raises(TTSDailyQuotaExhaustedError) as exc_rpd:
        client.synthesize(TTSRequest(transcript="Uji 429 RPD.", voice="Kore"))
    assert len(transport.calls) == 1  # zero retries!
    assert clock.sleeps == []
    assert exc_rpd.value.reset_at_pt is not None
    assert qm.get_status(PRIMARY_MODEL)["usage"]["remote_rpd_exhausted"] is True

    # Next request blocked locally without hitting transport
    with pytest.raises(TTSDailyQuotaExhaustedError):
        client.synthesize(TTSRequest(transcript="Request kedua.", voice="Kore"))
    assert len(transport.calls) == 1

    # Reconfiguring a higher RPD limit unblocks the bucket
    cfg.models[PRIMARY_MODEL] = ModelQuotaLimit(
        model_id=PRIMARY_MODEL, enabled=True, verified_from_dashboard=True, rpm=10, rpd=25
    )
    assert qm.get_status(PRIMARY_MODEL)["usage"]["remote_rpd_exhausted"] is False


# ---------------------------------------------------------------------------
# 12. Retry, backoff & specific HTTP errors (400, 401/403, 404, 429 RPM, 500/503, conn, audio)
# ---------------------------------------------------------------------------


def test_12_retry_backoff_and_http_error_mapping(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 12, 0, 0, tzinfo=dt.timezone.utc))
    wav_ok = make_synthetic_tone_wav(0.8)

    # 429 RPM with Retry-After=9s -> sleeps 9s, retries, succeeds on attempt 2, releases failed 429 RPD slot
    qm = QuotaManager(make_configured_quota(tmp_path, rpm=10, rpd=5), clock=clock, sleep_fn=clock.sleep, enforce_in_mock=True)
    rpm_err = FakeHTTPError(
        429,
        "RequestsPerMinute exceeded",
        headers={"Retry-After": "9"},
    )
    t_rpm = MockTransport([rpm_err, make_mock_interaction(wav_ok)])
    client = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "c1"),
        quota_manager=qm,
        transport=t_rpm,
        max_retries=2,
        backoff_base_seconds=2.0,
        sleep_fn=clock.sleep,
        clock=clock,
    )
    res = client.synthesize(TTSRequest(transcript="Coba retry rpm.", voice="Kore"))
    assert res.attempts == 2
    assert clock.sleeps == [9.0]
    assert qm.get_status(PRIMARY_MODEL)["usage"]["rpd_used_today_pt"] == 1

    # 500/503 exponential backoff (2s, 4s) then stops strictly at max_retries=2 (3 total attempts)
    clock2 = FakeClock(dt.datetime(2026, 12, 6, 13, 0, 0, tzinfo=dt.timezone.utc))
    qm2 = QuotaManager(make_configured_quota(tmp_path / "q2", rpm=20, rpd=10), clock=clock2, sleep_fn=clock2.sleep, enforce_in_mock=True)
    t_503 = MockTransport([
        FakeHTTPError(500, "Internal error"),
        FakeHTTPError(503, "Service unavailable"),
        FakeHTTPError(503, "Still down"),
    ])
    c2 = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "c2"),
        quota_manager=qm2,
        transport=t_503,
        max_retries=2,
        backoff_base_seconds=2.0,
        sleep_fn=clock2.sleep,
        clock=clock2,
    )
    with pytest.raises(TTSServerError):
        c2.synthesize(TTSRequest(transcript="Uji 503.", voice="Kore"))
    assert len(t_503.calls) == 3
    assert clock2.sleeps == [2.0, 4.0]

    # Non-retryable HTTP 400, 401, 403, 404 & empty audio fail on attempt 1
    cases = [
        (FakeHTTPError(400, "Bad payload"), TTSBadRequestError),
        (FakeHTTPError(401, "Invalid key"), TTSAuthError),
        (FakeHTTPError(403, "Forbidden"), TTSAuthError),
        (FakeHTTPError(404, "Model not found"), TTSNotFoundError),
        ({"id": "ix_empty", "status": "completed", "outputs": []}, TTSInvalidAudioError),
    ]
    for idx, (outcome, expected_exc) in enumerate(cases):
        tr = MockTransport([outcome])
        cl = GeminiTTSClient(mode="mock", cache=TTSAudioCache(tmp_path / f"ce{idx}"), transport=tr, max_retries=2, sleep_fn=clock2.sleep, clock=clock2)
        with pytest.raises(expected_exc):
            cl.synthesize(TTSRequest(transcript=f"Kasus {idx}.", voice="Kore"))
        assert len(tr.calls) == 1

    # Pre-send ConnectionRefusedError retries once and succeeds; mid-flight ConnectionResetError does NOT retry
    tr_conn_ok = MockTransport([ConnectionRefusedError("refused"), make_mock_interaction(wav_ok)])
    cl_conn = GeminiTTSClient(mode="mock", cache=TTSAudioCache(tmp_path / "cc1"), transport=tr_conn_ok, max_retries=2, backoff_base_seconds=1.0, sleep_fn=clock2.sleep, clock=clock2)
    assert cl_conn.synthesize(TTSRequest(transcript="Reconnect.", voice="Kore")).attempts == 2

    tr_conn_mid = MockTransport([ConnectionResetError("reset mid stream")])
    cl_mid = GeminiTTSClient(mode="mock", cache=TTSAudioCache(tmp_path / "cc2"), transport=tr_conn_mid, max_retries=2, sleep_fn=clock2.sleep, clock=clock2)
    with pytest.raises(TTSConnectionError) as mid_e:
        cl_mid.synthesize(TTSRequest(transcript="Mid drop.", voice="Kore"))
    assert mid_e.value.server_state_unknown is True
    assert len(tr_conn_mid.calls) == 1


# ---------------------------------------------------------------------------
# 13. Timeout handling (NO blind retry, conservative RPD reservation kept!)
# ---------------------------------------------------------------------------


def test_13_timeout_refuses_blind_retry_and_preserves_rpd(tmp_path: Path) -> None:
    clock = FakeClock(dt.datetime(2026, 12, 6, 15, 0, 0, tzinfo=dt.timezone.utc))
    qm = QuotaManager(make_configured_quota(tmp_path, rpm=10, rpd=5), clock=clock, sleep_fn=clock.sleep, enforce_in_mock=True)
    tr = MockTransport([TimeoutError("read timed out after 90s")])
    client = GeminiTTSClient(
        mode="mock",
        cache=TTSAudioCache(tmp_path / "cache"),
        quota_manager=qm,
        transport=tr,
        max_retries=3,
        sleep_fn=clock.sleep,
        clock=clock,
    )
    with pytest.raises(TTSTimeoutError) as exc_to:
        client.synthesize(TTSRequest(transcript="Uji timeout.", voice="Kore"))
    assert exc_to.value.server_state_unknown is True
    assert exc_to.value.retryable is False
    assert len(tr.calls) == 1  # MUST NOT blindly retry!
    assert clock.sleeps == []
    usage = qm.get_status(PRIMARY_MODEL)["usage"]
    assert usage["rpd_used_today_pt"] == 1
    assert usage["requests_unknown_state"] == 1


# ---------------------------------------------------------------------------
# 14. Secret redaction & safe `.env` boolean verification
# ---------------------------------------------------------------------------


def test_14_secret_redaction_across_logs_errors_cache_and_ledger(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    fake_key = "AIzaSyFakeTestKey_9876543210ABCDEF"
    custom_secret = "super_secret_custom_token_XYZ987"
    register_secret(fake_key)
    register_secret(custom_secret)

    try:
        # Text & mapping scrubbing
        sample = (
            f"POST https://example.test/v1beta?key={fake_key} "
            f"x-goog-api-key: {fake_key} Authorization: Bearer {custom_secret} "
            f"GEMINI_API_KEY={fake_key}"
        )
        scrubbed = redact_text(sample)
        assert fake_key not in scrubbed
        assert custom_secret not in scrubbed
        assert REDACTED in scrubbed

        red_map = redact_mapping({"x-goog-api-key": fake_key, "nested": {"msg": f"leaked {custom_secret}"}})
        assert fake_key not in json.dumps(red_map)
        assert custom_secret not in json.dumps(red_map)

        # Logger scrubbing + client exception + quota ledger scrubbing
        clock = FakeClock(dt.datetime(2026, 12, 6, 16, 0, 0, tzinfo=dt.timezone.utc))
        qm = QuotaManager(make_configured_quota(tmp_path, rpm=10, rpd=5), clock=clock, sleep_fn=clock.sleep, enforce_in_mock=True)
        tr = MockTransport([FakeHTTPError(401, f"Bad key {fake_key} Bearer {custom_secret}")])
        logger_name = "tts.test_secret_leak"
        client = GeminiTTSClient(
            mode="mock",
            api_key=fake_key,
            cache=TTSAudioCache(tmp_path / "cache"),
            quota_manager=qm,
            transport=tr,
            clock=clock,
            logger_name=logger_name,
        )
        with caplog.at_level(logging.DEBUG, logger=logger_name):
            with pytest.raises(TTSAuthError) as auth_err:
                client.synthesize(TTSRequest(transcript="Uji rahasia.", voice="Kore"))

        assert fake_key not in str(auth_err.value)
        assert custom_secret not in str(auth_err.value)
        for rec in caplog.records:
            assert fake_key not in rec.getMessage()
            assert custom_secret not in rec.getMessage()

        ledger_text = qm.ledger_path.read_text(encoding="utf-8")
        assert fake_key not in ledger_text
        assert custom_secret not in ledger_text

        # Cache metadata scrubbing even if caller passes sensitive extra_request_info
        cache = TTSAudioCache(tmp_path / "cache_sec")
        stored = cache.store(
            CacheKeyInput(transcript="Halo.", model=PRIMARY_MODEL, voice="Kore"),
            make_synthetic_tone_wav(0.3),
            extra_request_info={"authorization": f"Bearer {custom_secret}", "note": f"key={fake_key}"},
        )
        assert stored.meta_path is not None
        meta_text = stored.meta_path.read_text(encoding="utf-8")
        assert fake_key not in meta_text
        assert custom_secret not in meta_text

        # Safe boolean-only .env verification in current project runtime (never prints key!)
        env_status = load_env_safely(ROOT / ".env")
        assert env_status.env_file_exists is True
        assert env_status.api_key_present is True
        assert "AIza" not in repr(env_status)
    finally:
        clear_registered_secrets()


# ---------------------------------------------------------------------------
# 15, 16, 17. Word-level alignment, transcript mismatch & words.json compatibility
# ---------------------------------------------------------------------------


def test_15_word_level_alignment_wave_decode_and_local_fixture(tmp_path: Path) -> None:
    # Verify stdlib wave decode handles 24 kHz mono & 48 kHz stereo without PyAV or duration alteration
    wav_24k = tmp_path / "narr_24k.wav"
    raw_24k = make_synthetic_tone_wav(2.5, sample_rate=24000, channels=1)
    wav_24k.write_bytes(raw_24k)
    orig_hash = hashlib.sha256(raw_24k).hexdigest()

    samples, info = decode_wav_to_16k_mono_float32(wav_24k)
    assert samples.dtype == np.float32
    assert samples.ndim == 1
    assert abs((samples.size / 16000.0) - 2.5) < 0.01
    assert info.sample_rate == 24000
    assert hashlib.sha256(wav_24k.read_bytes()).hexdigest() == orig_hash  # original WAV untouched!

    stereo_48k = make_synthetic_tone_wav(1.0, sample_rate=48000, channels=2)
    s_mono, info_st = decode_wav_to_16k_mono_float32(stereo_48k)
    assert s_mono.ndim == 1 and info_st.channels == 2
    assert abs((s_mono.size / 16000.0) - 1.0) < 0.01

    # Mock deterministic aligner output with Indonesian hyphenated compound & inline <short pause>
    ref_text = "Malam itu, <short pause> pintu tiba-tiba terbuka!"

    def _fake_transcribe(arr: np.ndarray, sr: int, lang: str) -> list[RawAlignedToken]:
        assert sr == 16000 and arr.dtype == np.float32 and lang == "id-ID"
        return [
            RawAlignedToken("malam", 0.05, 0.42, 0.96),
            RawAlignedToken("itu", 0.44, 0.68, 0.94),
            RawAlignedToken("pintu", 1.05, 1.38, 0.95),
            RawAlignedToken("tiba", 1.40, 1.62, 0.91),
            RawAlignedToken("tiba", 1.62, 1.85, 0.93),
            RawAlignedToken("terbuka", 1.88, 2.38, 0.97),
        ]

    out_json = tmp_path / "words.json"
    manifest = align_wav_to_words_manifest(
        wav_24k,
        ref_text,
        content_id="short_test_01",
        transcribe_fn=_fake_transcribe,
        output_json_path=out_json,
        default_delivery="restrained",
    )
    assert out_json.is_file()
    assert manifest["alignment_summary"]["status"] == "aligned"
    assert manifest["alignment_summary"]["fake_timestamps_generated"] is False
    assert [w["word"] for w in manifest["words"]] == [
        "Malam",
        "itu,",
        "pintu",
        "tiba-tiba",
        "terbuka!",
    ]
    # Compound word "tiba-tiba" spans real start of first "tiba" to real end of second "tiba"
    w_comp = manifest["words"][3]
    assert w_comp["start"] == 1.40
    assert w_comp["end"] == 1.85
    assert w_comp["duration"] == pytest.approx(0.45, abs=1e-6)
    assert validate_words_manifest(manifest) == []


def test_15b_real_cached_faster_whisper_on_local_dummy_wav() -> None:
    """Verify real local faster-whisper-small runs offline via stdlib wave (no PyAV crash)."""
    dummy_wav = ROOT / "cartoon-short-kit" / "public" / "benchmark_dummy_6s.wav"
    if not dummy_wav.is_file():
        pytest.skip("benchmark_dummy_6s.wav not present")
    hf_model_dir = Path.home() / ".cache" / "huggingface" / "hub" / "models--Systran--faster-whisper-small"
    if not hf_model_dir.is_dir():
        pytest.skip("faster-whisper-small not cached locally")

    transcriber = make_faster_whisper_transcriber(model_size_or_path="small", local_files_only=True)
    # Use first 1.5s in-memory decode so test stays fast (<3s)
    samples, info = decode_wav_to_16k_mono_float32(dummy_wav)
    assert info.duration_seconds > 1.0
    tokens = list(transcriber(samples[: 16000 * 2], 16000, "id-ID"))
    # Tone-only dummy audio: simply confirm zero PyAV TypeError and valid token list type
    assert isinstance(tokens, list)


def test_16_transcript_mismatch_never_fabricates_timestamps() -> None:
    ref_tokens = ["Lampu", "garasi", "itu", "padam", "mendadak."]
    asr_tokens = [
        RawAlignedToken("lampu", 0.10, 0.40, 0.95),
        # "garasi" MISSING in audio!
        RawAlignedToken("itu", 0.70, 0.90, 0.92),
        RawAlignedToken("ekstra", 0.95, 1.15, 0.88),  # extra word in audio!
        RawAlignedToken("padan", 1.20, 1.55, 0.90),   # fuzzy substitution (sim=0.8)
        RawAlignedToken("berbeda", 1.60, 2.00, 0.40), # unrelated substitution + low conf!
    ]
    words, report = align_tokens_to_reference(ref_tokens, asr_tokens, audio_duration=2.5, fps=30)
    assert report["status"] == "needs_review"
    assert report["fake_timestamps_generated"] is False
    # Only truly audio-grounded tokens ("Lampu", "itu", "padam"[fuzzy]) appear in `words`
    assert [w["word"] for w in words] == ["Lampu", "itu", "padam"]
    assert words[2]["alignment_status"] == "needs_review"
    assert words[2]["match_kind"] == "fuzzy"
    # Unmatched reference words have NULL timestamps — ZERO fake interpolation!
    missing_words = {u["word"]: u for u in report["unaligned_reference_words"]}
    assert set(missing_words.keys()) == {"garasi", "mendadak."}
    for item in missing_words.values():
        assert item["start"] is None
        assert item["end"] is None
        assert item["duration"] is None
    assert any(e["word"] == "ekstra" for e in report["extra_asr_words"])


def test_17_subtitle_words_json_compatibility_and_js_math_round() -> None:
    # JS Math.round(2.5) === 3 (unlike Python banker's round(2.5) == 2!)
    assert frame_at(2.5, 1) == 3
    assert frame_at(0.5, 1) == 1
    assert frame_at(0.42, 30) == 13
    assert frame_at(0.05, 30) == 2  # 0.05 * 30 = 1.5 -> JS Math.round(1.5) == 2!

    ref = ["Satu,", "dua,", "tiga."]
    asr = [
        RawAlignedToken("satu", 0.05, 0.42, 0.99),
        RawAlignedToken("dua", 0.50, 0.85, 0.98),
        RawAlignedToken("tiga", 1.25, 1.75, 0.97),
    ]
    words, summary = align_tokens_to_reference(ref, asr, audio_duration=2.0, fps=30)
    manifest = {
        "schema_version": "1.0.0",
        "content_id": "compat_check_001",
        "fps": 30,
        "rounding_policy": "Math.round(seconds * fps)",
        "narrator_id": "narrator_main",
        "language": "id-ID",
        "audio_source": "narration_master.wav",
        "duration_seconds": 2.0,
        "duration_frames": frame_at(2.0, 30),
        "alignment_method": "mock-test",
        "alignment_summary": summary,
        "words": words,
    }
    assert validate_words_manifest(manifest) == []

    # Check every single Phase 3 + Remotion WordTiming key simultaneously
    for i, w in enumerate(words):
        assert w["index"] == i
        assert isinstance(w["word"], str)
        assert w["start"] == w["start_time"]
        assert w["end"] == w["end_time"]
        assert w["duration"] == pytest.approx(w["end"] - w["start"], abs=1e-6)
        assert w["start_frame"] == frame_at(w["start_time"], 30)
        assert w["end_frame"] == frame_at(w["end_time"], 30)
        assert w["narrator_id"] == "narrator_main"
        assert w["alignment_status"] == "auto_aligned"

    # Drift detection catches corrupted frame index
    bad = json.loads(json.dumps(manifest))
    bad["words"][0]["start_frame"] += 1
    errs = validate_words_manifest(bad)
    assert any("start_frame drift" in e for e in errs)


# ---------------------------------------------------------------------------
# Bonus: CLI safe offline commands smoke test (zero API calls)
# ---------------------------------------------------------------------------


def test_18_cli_offline_commands(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    # 1) Verified project config snapshot (use temp ledger so real ledger isn't touched)
    raw_q = json.loads(DEFAULT_QUOTA_CONFIG_PATH.read_text(encoding="utf-8"))
    raw_q["ledger_path"] = str(tmp_path / ".tts-quota-log.json")
    q_path = tmp_path / "quota_verified.json"
    q_path.write_text(json.dumps(raw_q), encoding="utf-8")
    c_dir = tmp_path / "cache"

    assert cli_main(["--quota-config", str(q_path), "--cache-dir", str(c_dir), "check"]) == 0
    out_check = json.loads(capsys.readouterr().out)
    assert out_check["google_genai_sdk_ok"] is True
    assert out_check["api_key_present"] is True
    assert out_check["primary_model"] == PRIMARY_MODEL
    assert out_check["primary_voice_candidate"] == "Charon"
    assert out_check["primary_live_quota_ready"] is True
    assert out_check["flash_lite_enabled"] is False
    assert out_check["auto_fallback_enabled"] is False

    # 2) Unconfigured quota JSON MUST still fail closed in `check`
    raw_unconf = json.loads(json.dumps(raw_q))
    raw_unconf["models"][PRIMARY_MODEL]["verified_from_dashboard"] = False
    raw_unconf["models"][PRIMARY_MODEL]["rpm"] = None
    raw_unconf["models"][PRIMARY_MODEL]["rpd"] = None
    q_unconf = tmp_path / "quota_unconf.json"
    q_unconf.write_text(json.dumps(raw_unconf), encoding="utf-8")
    assert cli_main(["--quota-config", str(q_unconf), "--cache-dir", str(c_dir), "check"]) == 0
    out_unconf = json.loads(capsys.readouterr().out)
    assert out_unconf["primary_live_quota_ready"] is False

    # 3) dry-run defaults to candidate voice Charon with zero wire warnings
    assert cli_main([
        "--quota-config", str(q_path),
        "--cache-dir", str(c_dir),
        "dry-run",
        "--text", "Malam itu <short pause> pintu terbuka sendiri.",
        "--style", "suspenseful, restrained",
    ]) == 0
    out_dry = json.loads(capsys.readouterr().out)
    assert out_dry["sdk_schema_validated"] is True
    assert out_dry["api_version"] == "v1beta"
    assert out_dry["voice"] == "Charon"
    assert out_dry["warnings"] == []
    assert out_dry["spoken_word_count"] == 5
    assert out_dry["inline_vocal_tags"] == ["<short pause>"]
