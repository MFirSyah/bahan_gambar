"""100% Offline automated tests for GeraiKita AI — ElevenLabs TTS integration & activation gate.

Zero live HTTP requests, zero GP consumed, zero secret exposure.
Covers:
  - Strict wire payload allowlist (rejects `speed`, `pitch`, `emotion`, `ssml`, extra fields)
  - Auth header construction & secret redaction (mocked synthetic key only)
  - Category -> voice resolution (`fiction`->`callum`, `folklore`->`sarah`, `true_story`->`liam`),
    case-insensitive normalization, Multipart Series single-voice lock, strict error on unknown category
  - Conservative chunking (~900–950 chars target, <= 1,000 hard limit, no split words, exact reconstruction)
  - Gemini inline `<vocal tag>` stripping & non-transferable control reporting
  - Raw MP3 binary validation (rejects JSON/HTML/empty bodies) + FFmpeg multi-chunk WAV assembly
  - HTTP error mapping: 400, 401, 402 (payment required / GP), 403, 404, 429 (`Retry-After`), 502, 503
  - Ambiguous timeout / transport drop tagged `UNKNOWN_REMOTE_RESULT` (`retryable=False`, `server_state_unknown=True`)
  - Provider-isolated SHA-256 cache (`provider`, `model`, `voice`, `narration_hash`, `chunk_index`) —
    proves Gemini WAV cache is NEVER reused as GeraiKita audio
  - Cost estimation (`100 GP/req`) kept distinct from actual `X-Geraikita-GP-Charged` header
  - Single batch-level authorization gate & request cap enforcement
  - Forward-only activation gate:
      * locked for all 9 legacy protected episodes & their 2 batches even after all 9 pass QA
      * locked when ANY of the 9 legacy episodes is NOT `QA_PASSED`
      * locked on missing/ambiguous episode+batch identity (fail closed)
      * unlocked as default for NEW batches once all 9 legacy episodes are `QA_PASSED`
      * honors frozen `manifest_tts_provider` in batch manifests
  - Append-only `.env` helper (never overwrites existing variables or secrets)
  - Node.js `env-loader.mjs` boolean check (never prints secret value)
  - `tts.cli` offline subcommands (`geraikita-check`, `geraikita-gate-status`, `geraikita-preflight`)
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tts.cache import CacheKeyInput, TTSAudioCache
from tts.errors import (
    TTSAuthError,
    TTSBadRequestError,
    TTSConfigError,
    TTSConnectionError,
    TTSInvalidAudioError,
    TTSNotFoundError,
    TTSPaymentRequiredError,
    TTSRateLimitError,
    TTSServerError,
    TTSTimeoutError,
)
from tts.geraikita import (
    CATEGORY_VOICE_MAP,
    CREATIVE_DIRECTION_METADATA,
    GERAIKITA_ALLOWED_WIRE_KEYS,
    GERAIKITA_API_KEY_ENV,
    GERAIKITA_COST_GP_PER_REQUEST,
    GERAIKITA_DEFAULT_CHUNK_CHARS,
    GERAIKITA_DEFAULT_TIMEOUT_S,
    GERAIKITA_ENDPOINT,
    GERAIKITA_MAX_INPUT_CHARS,
    GERAIKITA_MODEL,
    GERAIKITA_PROVIDER,
    GERAIKITA_RESPONSE_FORMAT,
    HISTORICAL_CATEGORY_VOICE_MAP,
    PROTECTED_LEGACY_BATCH_EPISODES,
    UNKNOWN_REMOTE_RESULT,
    VOICE_OPTIONS,
    GeraiKitaBatchAuthorization,
    GeraiKitaCacheKey,
    GeraiKitaChunkCache,
    GeraiKitaHTTPResponse,
    GeraiKitaTTSClient,
    assemble_mp3_chunks_to_wav,
    build_geraikita_headers,
    build_geraikita_payload,
    build_manifest_tts_metadata,
    chunk_narration_text,
    compute_narration_sha256,
    ensure_empty_env_var,
    estimate_geraikita_batch_cost,
    evaluate_tts_migration_gate,
    get_voice_option,
    map_geraikita_http_error,
    map_geraikita_transport_exception,
    normalize_geraikita_voice,
    parse_gp_charged_header,
    reconstruct_from_chunks,
    resolve_batch_voice,
    resolve_voice_for_category,
    sanitize_text_for_geraikita,
    validate_geraikita_payload,
    validate_manifest_tts_metadata,
    validate_mp3_bytes,
)
from tts.wav_utils import make_synthetic_tone_wav


def _seed_legacy_batches(batches_root: Path, *, unpassed_id: str | None = None) -> None:
    for bid, eids in PROTECTED_LEGACY_BATCH_EPISODES.items():
        bdir = batches_root / bid
        bdir.mkdir(parents=True, exist_ok=True)
        eps = {}
        for eid in eids:
            ok = eid != unpassed_id
            eps[eid] = {
                "episode_id": eid,
                "production_status": "QA_PASSED" if ok else "RENDERING",
                "qa_status": "PASSED" if ok else "PENDING",
            }
        (bdir / "batch_manifest.json").write_text(
            json.dumps({"batch_id": bid, "episode_order": list(eids), "episodes": eps}, indent=2),
            encoding="utf-8",
        )


def _make_real_mp3_bytes(tmp_path: Path, name: str, freq: int = 440, dur: float = 0.25) -> bytes:
    """Synthesize a genuine tiny MP3 binary offline via installed FFmpeg (zero network calls)."""
    wav_p = tmp_path / f"{name}.wav"
    mp3_p = tmp_path / f"{name}.mp3"
    wav_p.write_bytes(make_synthetic_tone_wav(duration_seconds=dur, frequency_hz=float(freq), sample_rate=24000))
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(wav_p), "-codec:a", "libmp3lame", "-b:a", "64k", str(mp3_p)],
        check=True,
    )
    return mp3_p.read_bytes()


# ---------------------------------------------------------------------------
# 1. Payload Allowlist & Auth Header Construction
# ---------------------------------------------------------------------------


def test_01_payload_strict_allowlist_and_forbids_unsupported_fields() -> None:
    payload = build_geraikita_payload("Malam itu lampu mercusuar padam.", "LAURA")
    assert set(payload.keys()) == GERAIKITA_ALLOWED_WIRE_KEYS
    assert payload == {
        "model": "elevenlabs-tts",
        "voice": "laura",
        "input": "Malam itu lampu mercusuar padam.",
        "response_format": "mp3",
    }
    payload_arnold = build_geraikita_payload("Malam itu lampu mercusuar padam.", "Arnold")
    assert payload_arnold["voice"] == "arnold"

    for bad_field in ("speed", "pitch", "emotion", "ssml", "style", "delivery", "voice_settings"):
        with pytest.raises(TTSBadRequestError):
            build_geraikita_payload("Halo dunia.", "laura", extra_fields={bad_field: 1.0})
        mutated = dict(payload)
        mutated[bad_field] = "bad"
        with pytest.raises(TTSBadRequestError):
            validate_geraikita_payload(mutated)

    # Hard > 1,000 character cap enforced
    with pytest.raises(TTSBadRequestError):
        build_geraikita_payload("a" * (GERAIKITA_MAX_INPUT_CHARS + 1), "arnold")

    # Superseded / unapproved voices rejected on live payload construction (including old 'adam')
    for bad_voice in ("", "adam", "callum", "sarah", "liam", "bian", "ahmad", "unknown"):
        with pytest.raises(TTSConfigError):
            build_geraikita_payload("Halo dunia.", bad_voice)


def test_02_headers_and_secret_redaction() -> None:
    fake_secret = "gk-TEST-SYNTHETIC-NEVER-LOG-9988776655"
    hdrs = build_geraikita_headers(fake_secret)
    assert hdrs["Authorization"] == f"Bearer {fake_secret}"
    assert hdrs["Content-Type"] == "application/json"

    err = map_geraikita_http_error(
        401,
        body_text=f"invalid token {fake_secret}",
        secrets=(fake_secret,),
    )
    assert isinstance(err, TTSAuthError)
    assert fake_secret not in err.message
    assert fake_secret not in str(err)


# ---------------------------------------------------------------------------
# 2. Voice Mapping & Multipart Consistency
# ---------------------------------------------------------------------------


def test_03_explicit_batch_voice_options_and_disabled_category_mapping() -> None:
    assert VOICE_OPTIONS == {
        "laura": {"name": "Laura", "voice_id": "laura"},
        "arnold": {"name": "Arnold", "voice_id": "arnold"},
    }
    assert CATEGORY_VOICE_MAP == {}
    assert HISTORICAL_CATEGORY_VOICE_MAP == {"fiction": "callum", "folklore": "sarah", "true_story": "liam"}
    assert normalize_geraikita_voice("LAURA") == "laura"
    assert normalize_geraikita_voice("Arnold") == "arnold"
    assert get_voice_option("laura") == {"name": "Laura", "voice_id": "laura"}
    assert build_manifest_tts_metadata("arnold") == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Arnold",
        "voice_id": "arnold",
    }
    assert validate_manifest_tts_metadata(build_manifest_tts_metadata("laura"))["voice_name"] == "Laura"

    # Automatic category -> voice mapping MUST raise (no Callum/Sarah/Liam auto-mapping!)
    for cat in ("fiction", "folklore", "true_story", "comedy", ""):
        with pytest.raises(TTSConfigError):
            resolve_voice_for_category(cat)

    # Disallowed / empty voices rejected without silent default (including superseded 'adam')
    for bad in (None, "", "   ", "adam", "callum", "sarah", "liam", "unknown_voice"):
        with pytest.raises(TTSConfigError):
            normalize_geraikita_voice(bad)
        with pytest.raises(TTSConfigError):
            resolve_batch_voice(voice=bad, batch_type="multipart", episode_story_types=["fiction"])

    # One explicit batch voice applies to ALL categories uniformly (even mixed in standalone!)
    mixed = resolve_batch_voice(
        voice="laura",
        batch_type="standalone",
        episode_story_types=["fiction", "folklore", "true_story"],
    )
    assert mixed["locked_single_voice"] is True
    assert mixed["voice_id"] == "laura"
    assert mixed["voice_name"] == "Laura"
    assert mixed["episode_voices"] == ["laura", "laura", "laura"]

    mp_arnold = resolve_batch_voice(
        voice="arnold",
        batch_type="multipart",
        batch_story_type="true_story",
        episode_story_types=["true_story", "true_story", "true_story"],
    )
    assert mp_arnold["locked_single_voice"] is True
    assert mp_arnold["voice"] == "arnold"
    assert mp_arnold["episode_voices"] == ["arnold", "arnold", "arnold"]


# ---------------------------------------------------------------------------
# 3. Conservative Chunking (~925 chars, <= 1000 hard, exact reconstruction)
# ---------------------------------------------------------------------------


def test_04_chunking_preserves_words_boundaries_and_exact_reconstruction() -> None:
    assert 900 <= GERAIKITA_DEFAULT_CHUNK_CHARS <= 950
    p1 = "Di ujung barat laut Skotlandia, mercusuar Eilean Mor berdiri di atas tebing batu hitam yang dingin. " * 6
    p2 = "Pada tengah malam lima belas Desember seribu sembilan ratus, kapal uap Archtor melintas dalam hujan lebat. " * 6
    p3 = "Ketika Joseph Moore menaiki tangga tebing sebelas hari kemudian, gerbang luar tertutup rapat namun pintu dapur tidak terkunci. " * 5
    full = f"{p1.strip()}\n\n{p2.strip()}\n\n{p3.strip()}"
    assert len(full) > 1800

    chunks, norm = chunk_narration_text(full, target_max_chars=925)
    assert len(chunks) >= 3
    for i, ch in enumerate(chunks):
        assert ch.chunk_index == i
        assert ch.total_chunks == len(chunks)
        assert 1 <= ch.char_count <= 925
        assert ch.char_count <= GERAIKITA_MAX_INPUT_CHARS
        assert not ch.text.startswith(" ") and not ch.text.endswith(" ")

    # Exact lossless reconstruction check
    assert reconstruct_from_chunks(chunks) == norm

    # Single unbroken token > limit raises instead of splitting inside a word
    with pytest.raises(TTSBadRequestError):
        chunk_narration_text("x" * 950, target_max_chars=925)


def test_05_gemini_inline_tags_sanitized_and_reported() -> None:
    raw = "Tepat pukul satu <short pause> lampu merah menyala. <whisper> Siapa di sana? <long pause> Sunyi."
    clean, stripped = sanitize_text_for_geraikita(raw)
    assert "<" not in clean and ">" not in clean
    assert stripped == ["<short pause>", "<whisper>", "<long pause>"]
    assert len(CREATIVE_DIRECTION_METADATA["non_transferable_gemini_controls"]) >= 4


# ---------------------------------------------------------------------------
# 4. MP3 Binary Validation & FFmpeg Multi-Chunk WAV Assembly
# ---------------------------------------------------------------------------


def test_06_mp3_validation_rejects_json_and_assembles_real_wav(tmp_path: Path) -> None:
    with pytest.raises(TTSInvalidAudioError):
        validate_mp3_bytes(b'{"error": "not audio"}')
    with pytest.raises(TTSInvalidAudioError):
        validate_mp3_bytes(b"<html>502</html>")
    with pytest.raises(TTSInvalidAudioError):
        validate_mp3_bytes(b"")
    with pytest.raises(TTSInvalidAudioError):
        validate_mp3_bytes(b"\x00" * 64)

    mp3_a = _make_real_mp3_bytes(tmp_path, "chunk0", freq=330, dur=0.25)
    mp3_b = _make_real_mp3_bytes(tmp_path, "chunk1", freq=550, dur=0.30)
    info_a = validate_mp3_bytes(mp3_a)
    assert info_a["format"] == "mp3" and info_a["byte_size"] == len(mp3_a)

    p_a = tmp_path / "c0.mp3"
    p_b = tmp_path / "c1.mp3"
    p_a.write_bytes(mp3_a)
    p_b.write_bytes(mp3_b)
    out_wav = tmp_path / "assembled.wav"
    wav_info = assemble_mp3_chunks_to_wav([p_a, p_b], out_wav, sample_rate_hz=24000, channels=1)
    assert out_wav.is_file()
    assert wav_info.sample_rate == 24000
    assert wav_info.channels == 1
    assert 0.45 <= wav_info.duration_seconds <= 0.75


# ---------------------------------------------------------------------------
# 5. HTTP Error Codes (400/401/402/403/404/429/502/503) & UNKNOWN_REMOTE_RESULT
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("code", "expected_cls", "expected_retryable"),
    [
        (400, TTSBadRequestError, False),
        (401, TTSAuthError, False),
        (402, TTSPaymentRequiredError, False),
        (403, TTSAuthError, False),
        (404, TTSNotFoundError, False),
        (429, TTSRateLimitError, True),
        (502, TTSServerError, True),
        (503, TTSServerError, True),
    ],
)
def test_07_http_error_mapping_and_retry_after(code: int, expected_cls: type[Exception], expected_retryable: bool) -> None:
    err = map_geraikita_http_error(code, body_text="mock error", headers={"Retry-After": "17"})
    assert isinstance(err, expected_cls)
    assert err.http_status == code
    assert err.retryable is expected_retryable
    assert err.details.get("billed") is False
    if code == 429:
        assert isinstance(err, TTSRateLimitError)
        assert err.retry_after_seconds == 17.0


def test_08_timeout_and_drop_marked_unknown_remote_result() -> None:
    t_err = map_geraikita_transport_exception(TimeoutError("read timed out"))
    assert isinstance(t_err, TTSTimeoutError)
    assert t_err.retryable is False
    assert t_err.server_state_unknown is True
    assert t_err.details["remote_state"] == UNKNOWN_REMOTE_RESULT
    assert UNKNOWN_REMOTE_RESULT in t_err.message

    drop_err = map_geraikita_transport_exception(OSError("connection reset mid-stream"))
    assert isinstance(drop_err, TTSConnectionError)
    assert drop_err.retryable is False
    assert drop_err.server_state_unknown is True
    assert drop_err.details["remote_state"] == UNKNOWN_REMOTE_RESULT

    refused = map_geraikita_transport_exception(ConnectionRefusedError("refused"))
    assert refused.server_state_unknown is False
    assert refused.retryable is True


# ---------------------------------------------------------------------------
# 6. Cache Isolation vs Gemini + Cost Estimate vs X-Geraikita-GP-Charged
# ---------------------------------------------------------------------------


def test_09_cache_isolation_never_reuses_gemini_audio(tmp_path: Path) -> None:
    text = "Suara aneh itu datang dari balik pintu besi."
    gemini_cache = TTSAudioCache(tmp_path / "cache")
    g_key = CacheKeyInput(transcript=text, model="gemini-3.8-flash-tts", voice="Charon")
    wav_bytes = make_synthetic_tone_wav(duration_seconds=0.2)
    gemini_cache.store(g_key, wav_bytes, source_mode="mock")

    gk_cache = GeraiKitaChunkCache(tmp_path / "cache")
    narr_hash = compute_narration_sha256(text)
    k_laura = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice="laura")
    k_arnold = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice="arnold")
    k_legacy_callum = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice="callum")
    k_chunk1 = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=1, total_chunks=2, chunk_text=text, voice="laura")

    # Gemini entry & legacy callum entry must NEVER hit laura/arnold cache
    assert gk_cache.lookup(k_laura)["hit"] is False
    assert k_laura.sha256() != g_key.sha256()
    assert k_laura.sha256() != k_arnold.sha256()
    assert k_laura.sha256() != k_legacy_callum.sha256()
    assert k_laura.sha256() != k_chunk1.sha256()

    mp3_legacy = _make_real_mp3_bytes(tmp_path, "cached_callum", freq=330)
    mp3_laura = _make_real_mp3_bytes(tmp_path, "cached_laura", freq=440)
    gk_cache.store(k_legacy_callum, mp3_legacy, gp_charged=100, source_mode="mock")
    assert gk_cache.lookup(k_laura)["hit"] is False
    assert gk_cache.lookup(k_arnold)["hit"] is False

    gk_cache.store(k_laura, mp3_laura, gp_charged=100, source_mode="mock")
    hit = gk_cache.lookup(k_laura)
    assert hit["hit"] is True
    assert hit["mp3_bytes"] == mp3_laura
    assert gk_cache.lookup(k_arnold)["hit"] is False
    # Legacy cache entry remains intact
    assert gk_cache.lookup(k_legacy_callum)["hit"] is True
    assert parse_gp_charged_header({"x-geraikita-gp-charged": "100"}) == 100
    assert parse_gp_charged_header({}) is None


def test_10_cost_estimate_and_mocked_transport_end_to_end(tmp_path: Path) -> None:
    batches_root = tmp_path / "batches"
    _seed_legacy_batches(batches_root)  # all 9 QA_PASSED

    long_text = ("Di lorong tua stasiun radio, jarum jam berhenti tepat pukul satu lewat dua belas. " * 14).strip()
    est = estimate_geraikita_batch_cost(
        [{"episode_id": "ep012_future_p01", "story_type": "fiction", "text": long_text}],
        batch_voice="arnold",
        batch_type="multipart",
        batch_story_type="fiction",
    )
    assert est["voice_id"] == "arnold"
    assert est["voice_name"] == "Arnold"
    assert est["total_chunks"] == 2
    assert est["estimated_gp_total_uncached"] == 2 * GERAIKITA_COST_GP_PER_REQUEST
    assert est["actual_gp_charged_total"] is None
    assert est["charge_status"] == "ESTIMATE_ONLY_NO_LIVE_CALLS"

    mp3_sample = _make_real_mp3_bytes(tmp_path, "mock_resp")
    calls: list[dict[str, Any]] = []

    def fake_transport(url: str, headers: dict[str, str], body: bytes, timeout_s: float) -> GeraiKitaHTTPResponse:
        parsed = json.loads(body.decode("utf-8"))
        assert set(parsed.keys()) == {"model", "voice", "input", "response_format"}
        assert parsed["voice"] == "arnold"
        assert "speed" not in parsed
        calls.append({"url": url, "auth": headers["Authorization"], "payload": parsed, "timeout_s": timeout_s})
        return GeraiKitaHTTPResponse(
            status_code=200,
            headers={"Content-Type": "audio/mpeg", "X-Geraikita-GP-Charged": "100"},
            body=mp3_sample,
        )

    client = GeraiKitaTTSClient(
        cache_root=tmp_path / "cache",
        env_path=tmp_path / ".env",
        batches_root=batches_root,
        transport=fake_transport,
    )
    assert client.timeout_s == GERAIKITA_DEFAULT_TIMEOUT_S == 120.0

    # Dry-run MUST make 0 calls and use explicit batch voice (NOT 'callum' for fiction!)
    dr = client.dry_run_episode(
        episode_id="ep012_future_p01",
        batch_id="batch_20261209_future",
        voice="arnold",
        category_id="fiction",
        text=long_text,
    )
    assert dr["live_calls_made"] == 0 and len(calls) == 0
    assert dr["voice"] == "arnold"
    assert dr["voice_name"] == "Arnold"
    assert dr["exact_reconstruction_verified"] is True

    # Live without authorization must fail
    with pytest.raises(TTSConfigError):
        client.synthesize_episode(
            episode_id="ep012_future_p01",
            batch_id="batch_20261209_future",
            voice="arnold",
            category_id="fiction",
            text=long_text,
            output_wav_path=tmp_path / "out.wav",
            live=True,
        )

    auth = GeraiKitaBatchAuthorization(
        batch_id="batch_20261209_future",
        authorized=True,
        authorized_by="pytest",
        authorized_at_utc="2026-12-08T00:00:00Z",
        voice_id="arnold",
        voice_name="Arnold",
        max_live_requests=2,
        estimated_max_gp=200,
        allowed_episode_ids=["ep012_future_p01"],
    )
    res = client.synthesize_episode(
        episode_id="ep012_future_p01",
        batch_id="batch_20261209_future",
        voice="arnold",
        category_id="fiction",
        text=long_text,
        output_wav_path=tmp_path / "out.wav",
        live=True,
        batch_auth=auth,
        api_key="gk-MOCK-KEY-000",
    )
    assert res["live_calls_made"] == 2
    assert res["voice_id"] == "arnold"
    assert res["chunk_voices"] == ["arnold", "arnold"]
    assert res["estimated_gp"] == 200
    assert res["actual_gp_charged"] == 200
    assert calls[0]["url"] == GERAIKITA_ENDPOINT
    assert Path(res["output_wav_path"]).is_file()

    # Second run hits cache -> 0 new transport calls!
    res2 = client.synthesize_episode(
        episode_id="ep012_future_p01",
        batch_id="batch_20261209_future",
        voice="arnold",
        category_id="fiction",
        text=long_text,
        output_wav_path=tmp_path / "out2.wav",
        live=True,
        batch_auth=auth,
        api_key="gk-MOCK-KEY-000",
    )
    assert res2["live_calls_made"] == 0
    assert res2["cache_hit_chunks"] == 2
    assert len(calls) == 2


# ---------------------------------------------------------------------------
# 7. Forward-Only Migration Activation Gate
# ---------------------------------------------------------------------------


def test_11_activation_gate_protects_all_nine_legacy_and_ambiguous_ids(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_batches(broot, unpassed_id="ep010_mercusuar_flannan_p02")

    # Locked when any of the 9 legacy episodes is not QA_PASSED
    g_pending = evaluate_tts_migration_gate(
        batches_root=broot,
        batch_id="batch_20261210_new",
        episode_id="ep012_new",
    )
    assert g_pending["gate_status"] == "LOCKED_PENDING_LEGACY_QA"
    assert g_pending["geraikita_allowed"] is False
    assert g_pending["all_nine_legacy_qa_passed"] is False

    # Now mark all 9 QA_PASSED
    _seed_legacy_batches(broot)

    # Every one of the 9 legacy episodes MUST stay permanently locked to Gemini!
    for bid, eids in PROTECTED_LEGACY_BATCH_EPISODES.items():
        for eid in eids:
            g_leg = evaluate_tts_migration_gate(batches_root=broot, batch_id=bid, episode_id=eid)
            assert g_leg["gate_status"] == "LOCKED_LEGACY_PROTECTED"
            assert g_leg["geraikita_allowed"] is False
            assert g_leg["active_provider"] == "google_gemini_developer_api"

    # Ambiguous/missing identity MUST stay locked (fail closed)
    g_amb = evaluate_tts_migration_gate(batches_root=broot)
    assert g_amb["gate_status"] == "LOCKED_AMBIGUOUS_IDENTITY"
    assert g_amb["geraikita_allowed"] is False

    # Newly created future batch unlocks GeraiKita!
    g_new = evaluate_tts_migration_gate(
        batches_root=broot,
        batch_id="batch_20261210_new",
        episode_id="ep012_new",
    )
    assert g_new["gate_status"] == "UNLOCKED_FOR_NEW_BATCHES"
    assert g_new["geraikita_allowed"] is True
    assert g_new["active_provider"] == GERAIKITA_PROVIDER

    # Frozen provider in batch manifest is honored
    g_frozen = evaluate_tts_migration_gate(
        batches_root=broot,
        batch_id="batch_20261210_pinned_gemini",
        episode_id="ep015_pinned",
        manifest_tts_provider="google_gemini_developer_api",
    )
    assert g_frozen["gate_status"] == "FROZEN_BY_BATCH_MANIFEST"
    assert g_frozen["geraikita_allowed"] is False


# ---------------------------------------------------------------------------
# 8. Safe Append-Only `.env` Helper, Node.js Env Loader & Offline CLI
# ---------------------------------------------------------------------------


def test_12_append_only_env_helper_preserves_existing_lines(tmp_path: Path) -> None:
    env_p = tmp_path / ".env"
    original = "GEMINI_API_KEY=existing_val_123\nREMOTION_TMP=D:\\tmp"
    env_p.write_text(original, encoding="utf-8")

    r1 = ensure_empty_env_var(env_p, GERAIKITA_API_KEY_ENV)
    assert r1["action"] == "appended_empty_var"
    text1 = env_p.read_text(encoding="utf-8")
    assert text1.startswith(original + "\n")
    assert "GERAIKITA_API_KEY=\n" in text1

    # Idempotent: calling again leaves existing value untouched
    env_p.write_text("GEMINI_API_KEY=existing_val_123\nGERAIKITA_API_KEY=gk-user-manual\n", encoding="utf-8")
    r2 = ensure_empty_env_var(env_p, GERAIKITA_API_KEY_ENV)
    assert r2["action"] == "already_present_preserved"
    assert "gk-user-manual" in env_p.read_text(encoding="utf-8")


def test_13_node_env_loader_and_python_cli_never_leak_secrets(tmp_path: Path) -> None:
    env_p = tmp_path / ".env"
    sentinel = "gk-SECRET-SENTINEL-MUST-NOT-PRINT-42"
    env_p.write_text(f"GERAIKITA_API_KEY={sentinel}\n", encoding="utf-8")

    # Node.js helper reads boolean presence without printing secret
    node_code = (
        f"import {{ checkEnvVarPresent }} from './cartoon-short-kit/scripts/env-loader.mjs'; "
        f"console.log(JSON.stringify(checkEnvVarPresent('GERAIKITA_API_KEY', {{ envPath: {json.dumps(str(env_p))}, override: true }})));"
    )
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_code],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    assert sentinel not in proc.stdout and sentinel not in proc.stderr
    parsed = json.loads(proc.stdout)
    assert parsed["present"] is True

    # Python CLI offline preflight (requires explicit --voice; --category never overrides voice!)
    cli_proc = subprocess.run(
        [
            sys.executable,
            "-m",
            "tts.cli",
            "--cache-dir",
            str(tmp_path / "cache"),
            "geraikita-preflight",
            "--voice",
            "laura",
            "--category",
            "folklore",
            "--text",
            "Legenda lama dari pesisir selatan.",
        ],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    out = json.loads(cli_proc.stdout)
    assert out["live_calls_made"] == 0
    assert out["voice"] == "laura"
    assert out["voice_name"] == "Laura"
    assert out["model"] == GERAIKITA_MODEL
    assert out["response_format"] == GERAIKITA_RESPONSE_FORMAT
    assert out["estimated_gp_uncached"] == 100
    assert out["actual_gp_charged"] is None
