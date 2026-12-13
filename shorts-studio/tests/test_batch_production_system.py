"""Comprehensive offline acceptance test suite (Bagian L: Tests 1–6).

Strict offline guarantees:
- ZERO live Gemini API / TTS network calls (uses dependency-injected mock transport & temp cache/ledger).
- ZERO external audio downloads.
- ZERO production MP4 renders (all fixtures live strictly inside pytest `tmp_path`).
- ZERO mutation of EP001, EP002, real `production/content_registry.json`, real `.tts-quota-log.json`,
  or real `cartoon-short-kit/src/videos/registeredEpisodes.generated.ts`.
"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import json
import math
import os
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any, Mapping

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent
KIT_ROOT = ROOT / "cartoon-short-kit"
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import importlib.util

_cr_spec = importlib.util.spec_from_file_location(
    "studio_content_registry", str(ROOT / "scripts" / "content_registry.py")
)
assert _cr_spec and _cr_spec.loader
cr = importlib.util.module_from_spec(_cr_spec)
_cr_spec.loader.exec_module(cr)
from audio_engine.dsp import synthesize_asset, write_stereo_wav
from audio_engine.mixer import AudioProvenanceError, mix_episode_audio, validate_audio_cue_sheet
from pipeline.cleanup import UnsafeCleanupError, assert_safe_batch_temp_target
from pipeline.config import EpisodeConfig, load_video_render_config
from pipeline.manifest import (
    ManifestStateError,
    check_render_queue_gate,
    load_manifest,
    transition_episode_state,
)
from pipeline.orchestrator import (
    BatchOrchestratorError,
    authorize_batch_tts,
    build_all_episodes,
    build_single_episode,
    create_batch,
    generate_report,
    run_automated_batch,
    run_render_queue,
    tts_preflight,
    validate_batch,
)
from pipeline.qa_runner import verify_asset_manifest
from pipeline.render_queue import RenderQueueError, execute_sequential_render_queue
from pipeline.timeline import build_episode_timeline, build_short_qa_shots
from tts.aligner import (
    RawAlignedToken,
    align_tokens_to_reference,
    align_wav_to_words_manifest,
    frame_at,
    validate_words_manifest,
)
from tts.batch_auth import BatchTTSAuthorization, plan_batch_tts, run_episode_tts
from tts.cache import TTSAudioCache
from tts.client import GeminiTTSClient, TTSRequest
from tts.config import ModelQuotaLimit, PRIMARY_MODEL, QuotaConfig
from tts.errors import (
    TTSAuthError,
    TTSConfigError,
    TTSDailyQuotaExhaustedError,
    TTSLocalProxyBlockedError,
    map_exception_to_tts_error,
)
from tts.numbers_id import expand_asr_numeric_candidates, int_to_indonesian_words
from tts.quota import QuotaManager
from tts.voice_direction import (
    CANONICAL_SCHEMA_VERSION,
    detect_voice_direction_source_format,
    load_voice_direction,
    normalize_voice_direction,
    validate_voice_direction,
    voice_direction_to_tts_request,
)
from tts.wav_utils import create_pcm16_wav_bytes, make_synthetic_tone_wav


def _sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _make_quota_manager(tmp_path: Path, *, rpd: int = 10, reserve: int = 1, enforce_mock: bool = True) -> QuotaManager:
    cfg = QuotaConfig(
        project_id="test_proj",
        ledger_path=str(tmp_path / "quota.test.json"),
        models={
            PRIMARY_MODEL: ModelQuotaLimit(
                model_id=PRIMARY_MODEL,
                project_id="test_proj",
                enabled=True,
                role="primary",
                verified_from_dashboard=True,
                verified_at="2026-12-07T00:00:00Z",
                rpm=60,
                tpm=100000,
                rpd=rpd,
                reserve_rpd_for_retakes=reserve,
                min_request_spacing_seconds=0.0,
            )
        },
    )
    fixed_now = dt.datetime(2026, 12, 7, 18, 0, 0, tzinfo=dt.timezone.utc)
    return QuotaManager(
        cfg,
        clock=lambda: fixed_now,
        sleep_fn=lambda _s: None,
        enforce_in_mock=enforce_mock,
    )


class _MockTTSTransport:
    """Offline mock transport returning deterministic valid 24 kHz mono PCM WAV."""

    def __init__(self, *, duration_s: float = 2.0, fail_exc: Exception | None = None) -> None:
        self.calls: list[dict[str, Any]] = []
        self.duration_s = duration_s
        self.fail_exc = fail_exc

    def create_interaction(self, *, payload: Mapping[str, Any], api_version: str, timeout_seconds: float) -> Any:
        self.calls.append({"payload": dict(payload), "api_version": api_version})
        if self.fail_exc is not None:
            raise self.fail_exc
        sr = 24000
        n = int(round(self.duration_s * sr))
        t = np.arange(n, dtype=np.float32) / sr
        samples = (0.25 * np.sin(2 * math.pi * 220.0 * t)).astype(np.float32)
        wav_bytes = create_pcm16_wav_bytes(samples, sample_rate=sr, channels=1)
        return {
            "id": f"mock_ix_{len(self.calls)}",
            "status": "completed",
            "output_audio": {
                "type": "audio",
                "mime_type": "audio/wav",
                "data": base64.b64encode(wav_bytes).decode("ascii"),
            },
            "usage": {
                "total_input_tokens": 42,
                "total_output_tokens": 120,
                "total_tokens": 162,
            },
        }


def _make_mock_transcriber(transcript_words: list[str], step_s: float = 0.25):
    def _run(_samples: np.ndarray, _sr: int, _lang: str) -> list[RawAlignedToken]:
        out: list[RawAlignedToken] = []
        t = 0.05
        for w in transcript_words:
            out.append(RawAlignedToken(word=w, start=round(t, 3), end=round(t + step_s * 0.8, 3), probability=0.95))
            t += step_s
        return out

    return _run


def _mock_subtitle_export(ep: EpisodeConfig) -> dict[str, Any]:
    sdir = Path(ep.subtitles_dir)
    sdir.mkdir(parents=True, exist_ok=True)
    srt = sdir / f"{ep.episode_id}.srt"
    vtt = sdir / f"{ep.episode_id}.vtt"
    srt.write_text("1\n00:00:00,050 --> 00:00:01,000\nContoh subtitle\n", encoding="utf-8")
    vtt.write_text("WEBVTT\n\n00:00:00.050 --> 00:00:01.000\nContoh subtitle\n", encoding="utf-8")
    audit = {
        "schema_version": "1.0.0",
        "content_id": ep.episode_id,
        "preset": ep.subtitle_preset,
        "background_mode": "none",
        "drift_ok": True,
        "checked_words": 5,
        "safe_zone_clip_errors": 0,
        "srt_path": str(srt),
        "vtt_path": str(vtt),
        "passed": True,
    }
    Path(ep.subtitle_audit_path).write_text(json.dumps(audit, indent=2), encoding="utf-8")
    return audit


def _mock_register_factory(recorded: list[dict[str, Any]], index_path: Path):
    def _reg(ep: EpisodeConfig, frames: int) -> dict[str, Any]:
        entry = {"id": ep.composition_id, "episodeId": ep.episode_id, "durationInFrames": frames}
        recorded.append(entry)
        cur = json.loads(index_path.read_text(encoding="utf-8")) if index_path.is_file() else {"entries": []}
        cur["entries"] = [e for e in cur["entries"] if e["id"] != ep.composition_id] + [entry]
        index_path.write_text(json.dumps(cur, indent=2), encoding="utf-8")
        return {"ok": True, "registered": entry}

    return _reg


def _make_two_part_spec(batch_id: str = "test_batch_misteri") -> dict[str, Any]:
    return {
        "batch_id": batch_id,
        "batch_type": "multipart",
        "series_id": "mercusuar_selatan",
        "series_title": "Mercusuar Pantai Selatan",
        "niche": "Horor & Misteri Psikologis",
        "story_type": "fiction",
        "episodes": [
            {
                "episode_id": "ms_part_01",
                "title": "Mercusuar Pantai Selatan - Part 1: Lampu Mati",
                "premise": "Penjaga mercusuar baru menemukan catatan sinyal morse yang masih dikirim dari menara yang lampunya pecah sejak badai besar.",
                "hook": "Lampu mercusuar itu pecah setahun lalu, tapi kapal nelayan masih melihat cahayanya.",
                "conflict_or_question": "Siapa yang menyalakan sinyal morse dari puncak menara gelap setiap malam?",
                "cliffhanger_hook": "Pintu ruang lensa terkunci dari dalam saat tangga kayu mulai berderit.",
                "target_duration_s": 12.0,
                "tts_transcript": "Lampu mercusuar tua itu menyala sendiri.",
            },
            {
                "episode_id": "ms_part_02",
                "title": "Mercusuar Pantai Selatan - Part 2: Buku Jaga",
                "premise": "Di gudang bawah tanah, sang penjaga menemukan buku log bertanggal esok hari dengan tulisan tangannya sendiri yang memperingatkan kapal karam.",
                "hook": "Halaman terakhir buku jaga itu ditulis dengan tanggal besok malam.",
                "conflict_or_question": "Mengapa tulisan tangan di buku jaga meramalkan kematian penjaga sebelumnya?",
                "cliffhanger_hook": "Sirine kabut berbunyi tiga kali tepat saat radio memanggil namanya.",
                "target_duration_s": 12.0,
                "tts_transcript": "Buku jaga tua itu memuat tanggal besok.",
            },
        ],
    }


def _make_empty_registry(tmp_path: Path) -> Path:
    real = cr.load_registry(cr.DEFAULT_REGISTRY)
    seed = {
        **real,
        "items": [],
        "series": [],
        "daily_sessions": [],
    }
    p = tmp_path / "content_registry.test.json"
    p.write_text(json.dumps(seed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return p


# ===========================================================================
# TEST 1 — Skill workflow (/buat-short 4-step automated UX)
# ===========================================================================

def test_1_buat_short_skill_workflow_and_yaml_valid() -> None:
    skill_path = ROOT / ".agents" / "skills" / "buat-short" / "SKILL.md"
    text = skill_path.read_text(encoding="utf-8")

    # Verify ordered 4-step native interactive user experience headers
    idx_pre = text.index("## PRA-LANGKAH")
    idx_s1 = text.index("## LANGKAH 1 — Mulai Cerita")
    idx_s2 = text.index("## LANGKAH 2 — Persetujuan Cerita")
    idx_s3 = text.index("## LANGKAH 3 — Pilihan Batch")
    idx_s4 = text.index("## LANGKAH 4 — Konfirmasi Produksi")
    idx_auto = text.index("## EKSEKUSI OTOMATIS")
    assert idx_pre < idx_s1 < idx_s2 < idx_s3 < idx_s4 < idx_auto

    # Must include all count options: 1, 3, 6, 9, Custom (inside native ask_question payloads)
    for token in ("1 video", "3 video", "6 video", "9 video", '"Custom"'):
        assert token in text, f"Missing count option {token} in buat-short SKILL.md"

    # Must cover planning docs, both batch types, single batch TTS auth, and zero per-episode approval
    for req_phrase in (
        "STORY_BIBLE.md",
        "CHARACTER_BIBLE.md",
        "CONTINUITY.md",
        "EPISODE_OUTLINE.md",
        "Standalone Batch",
        "Multipart Series",
        "authorize-tts",
        "BUILD-ALL-FIRST, RENDER-AT-THE-END",
        "build-all",
        "validate-batch",
        "render-queue",
        "max_parallel_renders = 1",
    ):
        assert req_phrase in text, f"Missing phrase {req_phrase!r} in buat-short SKILL.md"

    # Must NOT retain old per-episode title-by-title / per-episode approval wait wording
    assert "Loop Produksi Satu Video Pada Satu Waktu" not in text
    assert "tunggu persetujuan eksplisit user sebelum full render" not in text.lower()

    # Validate YAML frontmatter of all workspace skills
    proc = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate-skills.py")],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert proc.returncode == 0, f"validate-skills.py failed:\n{proc.stdout}\n{proc.stderr}"


# ===========================================================================
# TEST 2 — Batch orchestration (Build-All-First state machine & validation gate)
# ===========================================================================

def test_2_batch_orchestration_build_all_first_gate(tmp_path: Path) -> None:
    spec = _make_two_part_spec("batch_gate_test")
    batches_root = tmp_path / "batches"
    kit_tmp = tmp_path / "kit"
    tmp_root = tmp_path / "remotion_tmp"
    reg_file = _make_empty_registry(tmp_path)
    comp_index = tmp_path / "comp_index.json"

    created = create_batch(
        batch_id=spec["batch_id"],
        batch_type=spec["batch_type"],
        niche=spec["niche"],
        story_type=spec["story_type"],
        episodes=spec["episodes"],
        series_id=spec["series_id"],
        series_title=spec["series_title"],
        batches_root=batches_root,
        kit_root=kit_tmp,
        temp_root=tmp_root,
        register_in_content_registry=True,
        approve_in_registry=True,
        registry_path=reg_file,
    )
    bdir = Path(created["batch_dir"])
    assert (bdir / "planning" / "STORY_BIBLE.md").is_file()
    assert (bdir / "planning" / "CHARACTER_BIBLE.md").is_file()
    assert (bdir / "planning" / "CONTINUITY.md").is_file()
    assert (bdir / "planning" / "EPISODE_OUTLINE.md").is_file()
    assert (bdir / "shared").is_dir()

    # Preventing accidental overwrite of an existing batch
    with pytest.raises(BatchOrchestratorError):
        create_batch(
            batch_id=spec["batch_id"],
            batch_type=spec["batch_type"],
            niche=spec["niche"],
            story_type=spec["story_type"],
            episodes=spec["episodes"],
            batches_root=batches_root,
            kit_root=kit_tmp,
            temp_root=tmp_root,
        )

    qm = _make_quota_manager(tmp_path, rpd=10, reserve=1)
    cache = TTSAudioCache(tmp_path / "tts_cache")
    transport = _MockTTSTransport(duration_s=2.0)

    # One batch-level TTS authorization for all episodes
    auth_res = authorize_batch_tts(bdir, quota_manager=qm, cache=cache)
    assert auth_res["tts_authorization"]["authorized"] is True
    assert auth_res["tts_authorization"]["max_live_requests"] == 2

    reg_calls: list[dict[str, Any]] = []
    reg_fn = _mock_register_factory(reg_calls, comp_index)

    # Build ONLY Episode 1 first
    r1 = build_single_episode(
        bdir,
        "ms_part_01",
        tts_mode="mock",
        quota_manager=qm,
        cache=cache,
        tts_transport=transport,
        transcribe_fn=_make_mock_transcriber(["Lampu", "mercusuar", "tua", "itu", "menyala", "sendiri."]),
        subtitle_export_fn=_mock_subtitle_export,
        register_comp_fn=reg_fn,
        use_ffmpeg_audio=False,
        copy_audio_to_public=False,
        validate_with_sdk_schema=False,
    )
    assert r1["production_status"] == "BUILT"
    assert r1["details"]["rendered_mp4"] is False

    # Prove Part 1 MP4 does NOT exist yet
    mf, _ = load_manifest(bdir)
    assert mf["episodes"]["ms_part_01"]["production_status"] == "BUILT"
    assert mf["episodes"]["ms_part_02"]["production_status"] == "PLANNED"
    assert not Path(mf["episodes"]["ms_part_01"]["output_path"]).exists()

    # Prove validation fails and render queue is STRICTLY BLOCKED while Part 2 is still PLANNED!
    val_partial = validate_batch(bdir, require_composition_in_index=comp_index)
    assert val_partial["valid"] is False
    assert val_partial["all_episodes_built"] is False
    assert val_partial["render_queue_path"] is None

    with pytest.raises(RenderQueueError, match="BUILD-ALL-FIRST"):
        execute_sequential_render_queue(bdir, dry_run=True)

    # Build Episode 2 -> auto-skips Episode 1 if build_all_episodes is called!
    ba = build_all_episodes(
        bdir,
        tts_mode="mock",
        quota_manager=qm,
        cache=cache,
        tts_transport=transport,
        transcribe_fn=_make_mock_transcriber(["Buku", "jaga", "tua", "itu", "memuat", "tanggal", "besok."]),
        subtitle_export_fn=_mock_subtitle_export,
        register_comp_fn=reg_fn,
        use_ffmpeg_audio=False,
        copy_audio_to_public=False,
        validate_with_sdk_schema=False,
    )
    assert ba["rendered_any_mp4"] is False
    assert ba["skipped"] == ["ms_part_01"]
    assert ba["built"] == ["ms_part_02"]
    assert ba["failed"] == []
    assert len(transport.calls) == 2  # Exactly 1 per episode, zero duplicate!

    # Now validate ALL -> passes & creates render_queue.json
    val_full = validate_batch(bdir, require_composition_in_index=comp_index)
    assert val_full["valid"] is True, val_full
    assert val_full["ready_for_render_queue"] is True
    assert Path(val_full["render_queue_path"]).is_file()

    mf2, _ = load_manifest(bdir)
    assert mf2["batch_status"] == "VALIDATED_READY_TO_RENDER"
    assert mf2["episodes"]["ms_part_01"]["production_status"] == "VALIDATED"
    assert mf2["episodes"]["ms_part_02"]["production_status"] == "VALIDATED"
    # Verify distinct output MP4 paths (`part_01/out/FINAL.mp4` vs `part_02/out/FINAL.mp4`)
    assert mf2["episodes"]["ms_part_01"]["output_path"].endswith("episodes/part_01/out/FINAL.mp4")
    assert mf2["episodes"]["ms_part_02"]["output_path"].endswith("episodes/part_02/out/FINAL.mp4")

    # Verify illegal state transition throws ManifestStateError
    with pytest.raises(ManifestStateError):
        transition_episode_state(mf2, "ms_part_01", "QA_PASSED")


# ===========================================================================
# TEST 3 — Sequential render queue, error isolation, safe cleanup & resume
# ===========================================================================

def test_3_sequential_render_queue_failure_isolation_cleanup_and_resume(tmp_path: Path) -> None:
    base_spec = _make_two_part_spec("batch_queue_test")
    base_spec["episodes"].append(
        {
            "episode_id": "ms_part_03",
            "title": "Mercusuar Pantai Selatan - Part 3: Sirine Kabut",
            "premise": "Rekaman radio pantai mengungkapkan penjaga sebenarnya tidak pernah turun dari kapal penyelamat tahun lalu.",
            "hook": "Operator pelabuhan bersumpah menara itu sudah kosong selama dua belas bulan.",
            "conflict_or_question": "Siapa sebenarnya yang berbicara lewat radio darurat setiap malam?",
            "cliffhanger_hook": "Daftar awak hilang mencantumkan namanya sendiri di baris paling atas.",
            "target_duration_s": 12.0,
            "tts_transcript": "Sirine kabut itu memanggil namanya sendiri.",
        }
    )

    batches_root = tmp_path / "batches"
    kit_tmp = tmp_path / "kit"
    tmp_root = tmp_path / "remotion_tmp"
    comp_index = tmp_path / "comp_index.json"

    created = create_batch(
        batch_id=base_spec["batch_id"],
        batch_type="multipart",
        niche=base_spec["niche"],
        story_type="fiction",
        episodes=base_spec["episodes"],
        series_id=base_spec["series_id"],
        series_title=base_spec["series_title"],
        batches_root=batches_root,
        kit_root=kit_tmp,
        temp_root=tmp_root,
    )
    bdir = Path(created["batch_dir"])
    qm = _make_quota_manager(tmp_path, rpd=10, reserve=1)
    cache = TTSAudioCache(tmp_path / "tts_cache")
    transport = _MockTTSTransport(duration_s=1.8)
    authorize_batch_tts(bdir, quota_manager=qm, cache=cache)

    word_map = {
        "ms_part_01": ["Lampu", "mercusuar", "tua", "itu", "menyala", "sendiri."],
        "ms_part_02": ["Buku", "jaga", "tua", "itu", "memuat", "tanggal", "besok."],
        "ms_part_03": ["Sirine", "kabut", "itu", "memanggil", "namanya", "sendiri."],
    }
    reg_calls: list[dict[str, Any]] = []
    reg_fn = _mock_register_factory(reg_calls, comp_index)
    for eid, wlist in word_map.items():
        build_single_episode(
            bdir,
            eid,
            tts_mode="mock",
            quota_manager=qm,
            cache=cache,
            tts_transport=transport,
            transcribe_fn=_make_mock_transcriber(wlist, step_s=0.2),
            subtitle_export_fn=_mock_subtitle_export,
            register_comp_fn=reg_fn,
            use_ffmpeg_audio=False,
            copy_audio_to_public=False,
            validate_with_sdk_schema=False,
        )

    assert validate_batch(bdir, require_composition_in_index=comp_index)["valid"] is True

    # Seed fake intermediate PNG files inside batch-scoped temp dirs
    mf0, _ = load_manifest(bdir)
    for eid in mf0["episode_order"]:
        fdir = Path(mf0["episodes"][eid]["temp_frames_dir"])
        fdir.mkdir(parents=True, exist_ok=True)
        (fdir / "element-0000.png").write_bytes(b"FAKEPNG" * 200)

    # First run: ms_part_02 FAILS during render; ms_part_01 & ms_part_03 succeed!
    in_flight = 0
    max_concurrent = 0
    render_sequence: list[str] = []
    status_snapshots: list[tuple[str, str]] = []
    fail_part2 = True

    def _mock_render(ep: EpisodeConfig) -> dict[str, Any]:
        nonlocal in_flight, max_concurrent
        in_flight += 1
        max_concurrent = max(max_concurrent, in_flight)
        try:
            render_sequence.append(ep.episode_id)
            if ep.episode_id == "ms_part_02" and fail_part2:
                raise RuntimeError("Simulated RX 570 GPU reset on chunk 2")
            out_p = Path(ep.output_mp4_path)
            out_p.parent.mkdir(parents=True, exist_ok=True)
            out_p.write_bytes(f"MOCK_MP4_{ep.episode_id}".encode("utf-8"))
            return {"ok": True, "render_time_seconds": 1.25}
        finally:
            in_flight -= 1

    def _mock_qa(ep: EpisodeConfig, _exp_d: float | None) -> dict[str, Any]:
        mp4 = Path(ep.output_mp4_path)
        rep = {
            "passed": True,
            "format_duration_s": 3.0,
            "mp4_sha256": _sha256(mp4),
            "size_bytes": mp4.stat().st_size,
            "size_mb": 0.01,
            "video": {"codec": "h264", "width": 1080, "height": 1920, "r_frame_rate": "30/1"},
            "audio": {"codec": "aac", "sample_rate": 48000, "channels": 2},
            "failures": [],
        }
        rp = Path(ep.qa_report_path)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(rep), encoding="utf-8")
        return rep

    res1 = execute_sequential_render_queue(
        bdir,
        renderer_fn=_mock_render,
        qa_fn=_mock_qa,
        continue_on_error=True,
        keep_intermediates=False,
        on_status_change=lambda eid, st: status_snapshots.append((eid, st)),
    )
    assert render_sequence == ["ms_part_01", "ms_part_02", "ms_part_03"]
    assert max_concurrent == 1
    assert res1["executed_qa_passed"] == ["ms_part_01", "ms_part_03"]
    assert res1["failed"] == ["ms_part_02"]
    assert res1["all_verified"] is False

    mf1, _ = load_manifest(bdir)
    assert mf1["batch_status"] == "PARTIAL_WITH_RENDER_OR_QA_FAILURES"
    assert mf1["episodes"]["ms_part_01"]["production_status"] == "QA_PASSED"
    assert mf1["episodes"]["ms_part_02"]["production_status"] == "RENDER_FAILED"
    assert mf1["episodes"]["ms_part_03"]["production_status"] == "QA_PASSED"
    assert len(mf1["episodes"]["ms_part_02"]["error_log"]) == 1
    # Passed parts' intermediates cleaned; FAILED part's intermediates PRESERVED!
    assert not Path(mf1["episodes"]["ms_part_01"]["temp_frames_dir"]).exists()
    assert Path(mf1["episodes"]["ms_part_02"]["temp_frames_dir"]).exists()
    assert not Path(mf1["episodes"]["ms_part_03"]["temp_frames_dir"]).exists()
    # Final MP4s of passed parts remain intact
    assert Path(mf1["episodes"]["ms_part_01"]["output_path"]).is_file()
    assert Path(mf1["episodes"]["ms_part_03"]["output_path"]).is_file()

    # Parallel queue lock test
    lock_p = bdir / ".render_queue.lock"
    lock_p.write_text("locked", encoding="utf-8")
    try:
        with pytest.raises(RenderQueueError, match="PARALLEL_RENDER_BLOCKED"):
            execute_sequential_render_queue(bdir, renderer_fn=_mock_render, qa_fn=_mock_qa)
    finally:
        lock_p.unlink(missing_ok=True)

    # Unsafe cleanup guard test (must refuse EP001 & paths outside active batch temp dir!)
    with pytest.raises(UnsafeCleanupError):
        assert_safe_batch_temp_target(tmp_root / "ep001_final_frames_1080x1920", tmp_root, base_spec["batch_id"])
    with pytest.raises(UnsafeCleanupError):
        assert_safe_batch_temp_target(tmp_root / "batches" / "other_batch" / "ep1", tmp_root, base_spec["batch_id"])

    # Second run (RESUME): ms_part_02 fixed -> skips ms_part_01 & ms_part_03!
    fail_part2 = False
    render_sequence.clear()
    res2 = run_render_queue(bdir, renderer_fn=_mock_render, qa_fn=_mock_qa)
    assert render_sequence == ["ms_part_02"]
    assert res2["skipped_already_qa_passed"] == ["ms_part_01", "ms_part_03"]
    assert res2["executed_qa_passed"] == ["ms_part_02"]
    assert res2["all_verified"] is True
    assert Path(res2["batch_qa_report_path"]).is_file()
    assert Path(res2["final_report_path"]).is_file()
    assert not Path(mf1["episodes"]["ms_part_02"]["temp_frames_dir"]).exists()

    bqa = json.loads(Path(res2["batch_qa_report_path"]).read_text(encoding="utf-8"))
    assert bqa["all_outputs_verified"] is True
    assert bqa["qa_passed_count"] == 3


# ===========================================================================
# TEST 4 — Multipart content registry & deduplication
# ===========================================================================

def test_4_multipart_content_registry_dedup_and_cli(tmp_path: Path) -> None:
    reg_p = _make_empty_registry(tmp_path)
    spec = _make_two_part_spec("batch_reg_test")
    spec_file = tmp_path / "batch_spec.json"
    spec_file.write_text(json.dumps(spec, ensure_ascii=False), encoding="utf-8")

    # CLI register-batch --approve
    proc = subprocess.run(
        [
            sys.executable,
            str(ROOT / "scripts" / "content_registry.py"),
            "--registry",
            str(reg_p),
            "register-batch",
            "--spec",
            str(spec_file),
            "--approve",
        ],
        capture_output=True,
        text=True,
    )
    assert proc.returncode == 0, proc.stderr

    # Verify validate & series-chain continuity links
    data = cr.load_registry(reg_p)
    assert cr.validate_registry_data(data) == []
    chain = cr.get_series_continuity(data, "mercusuar_selatan")
    assert chain["complete"] is True
    assert chain["found_parts"] == 2
    assert chain["chain"][0]["episode_id"] == "ms_part_01"
    assert chain["chain"][0]["previous_part_id"] is None
    assert chain["chain"][0]["next_part_id"] == "ms_part_02"
    assert chain["chain"][1]["episode_id"] == "ms_part_02"
    assert chain["chain"][1]["previous_part_id"] == "ms_part_01"
    assert chain["chain"][1]["next_part_id"] is None

    # Same series, exact audit regression test: "Part 1" vs "Part 2" titles with DISTINCT premises ALLOWED!
    chk_p3 = cr.check_candidate(
        data,
        "Mercusuar Pantai Selatan - Part 3",
        "Tim SAR menemukan perahu kayu terbalik di karang timur bersama kompas kuningan yang jarumnya selalu menunjuk ke ruang bawah tanah.",
        series_id="mercusuar_selatan",
        part_number=3,
        conflict_or_question="Ke mana hilangnya seluruh penumpang perahu penyelamat?",
    )
    assert chk_p3["allowed"] is True, chk_p3

    # Duplicate part_number inside same series MUST be rejected!
    chk_dup_num = cr.check_candidate(
        data,
        "Mercusuar Pantai Selatan - Part 2: Judul Lain",
        "Premis yang sangat berbeda tentang nelayan menemukan botol kaca berisi peta gua karang.",
        series_id="mercusuar_selatan",
        part_number=2,
    )
    assert chk_dup_num["allowed"] is False
    assert any("duplicate_series_part_number" in r for r in chk_dup_num["matches"][0]["reasons"])

    # REAL content/premise duplication inside the SAME series MUST STILL BE REJECTED!
    chk_dup_premise = cr.check_candidate(
        data,
        "Mercusuar Pantai Selatan - Part 3: Rekaman Baru",
        "Penjaga mercusuar baru menemukan catatan sinyal morse yang masih dikirim dari menara yang lampunya pecah sejak badai besar.",
        series_id="mercusuar_selatan",
        part_number=3,
    )
    assert chk_dup_premise["allowed"] is False
    assert any("same_series" in r for r in chk_dup_premise["matches"][0]["reasons"])

    # Identical conflict inside SAME series MUST ALSO BE REJECTED!
    chk_dup_conflict = cr.check_candidate(
        data,
        "Mercusuar Pantai Selatan - Part 3: Puncak Menara",
        "Angin selatan bertiup kencang membawa kabut garam hingga menutupi seluruh dermaga nelayan tua.",
        series_id="mercusuar_selatan",
        part_number=3,
        conflict_or_question="Siapa yang menyalakan sinyal morse dari puncak menara gelap setiap malam?",
    )
    assert chk_dup_conflict["allowed"] is False
    assert any("same_series_duplicate_conflict" in r for r in chk_dup_conflict["matches"][0]["reasons"])

    # Cross-series / standalone sequel title without matching series_id remains strictly blocked
    chk_cross = cr.check_candidate(
        data,
        "Mercusuar Pantai Selatan - Part 1: Lampu Mati",
        "Premis baru sepenuhnya.",
    )
    assert chk_cross["allowed"] is False

    # CLI update-status & series-chain
    u_proc = subprocess.run(
        [
            sys.executable,
            str(ROOT / "scripts" / "content_registry.py"),
            "--registry",
            str(reg_p),
            "update-status",
            "--content-id",
            "ms_part_01",
            "--status",
            "scripted",
            "--production-status",
            "BUILT",
        ],
        capture_output=True,
        text=True,
    )
    assert u_proc.returncode == 0, u_proc.stderr
    sc_proc = subprocess.run(
        [
            sys.executable,
            str(ROOT / "scripts" / "content_registry.py"),
            "--registry",
            str(reg_p),
            "series-chain",
            "--series-id",
            "mercusuar_selatan",
        ],
        capture_output=True,
        text=True,
    )
    assert sc_proc.returncode == 0
    assert json.loads(sc_proc.stdout)["complete"] is True


# ===========================================================================
# TEST 5 — TTS, Voice Direction v2, Alignment, Audio Engine, Timeline & Node CLIs
# ===========================================================================

def test_5a_unified_voice_direction_all_three_schemas() -> None:
    # Schema 1: EP001 production performance_segments[] (read-only!)
    ep001_vd = load_voice_direction(ROOT / "production" / "ep001_kamar_nomor_tujuh" / "voice_direction.json")
    assert detect_voice_direction_source_format(ep001_vd) == "ep001_performance_segments"
    assert validate_voice_direction(ep001_vd) == []
    norm1 = normalize_voice_direction(ep001_vd)
    assert norm1["schema_version"] == CANONICAL_SCHEMA_VERSION
    assert norm1["multi_block_live_verified"] is False
    assert len(norm1["segments"]) == 10
    req1 = voice_direction_to_tts_request(ep001_vd, validate_with_sdk_schema=False)
    assert req1.voice == "Charon" and req1.model == PRIMARY_MODEL and not req1.blocks

    # Schema 2: Legacy template v1 blocks[]
    v1_vd = {
        "schema_version": "1.0.0",
        "content_id": "legacy_v1_ep",
        "voice_id": "Charon",
        "blocks": [
            {"block_id": "B01", "label": "Hook", "emotion": "curious", "pacing": "measured", "intensity": "high", "spoken_text": "Pintu itu terbuka sendiri."}
        ],
    }
    assert detect_voice_direction_source_format(v1_vd) == "template_v1_blocks"
    assert validate_voice_direction(v1_vd) == []
    assert normalize_voice_direction(v1_vd)["segments"][0]["vocal_intensity"] == 4

    # Schema 3: narrator_performance_config.json 14-field segments[]
    perf_cfg = json.loads((ROOT / "docs" / "narrator_performance_config.json").read_text(encoding="utf-8"))
    ex = perf_cfg["example_annotation_aud01_non_production"]
    assert detect_voice_direction_source_format(ex) == "narrator_performance_config_segments"
    assert validate_voice_direction(ex) == []
    norm3 = normalize_voice_direction(ex)
    assert len(norm3["segments"]) == 3
    assert "tengah malam" in norm3["segments"][0]["spoken_text"]

    # Unverified multi-block wire mode MUST refuse without explicit opt-in
    mb_vd = {**norm1, "wire_dispatch_mode": "multi_block_single_request"}
    with pytest.raises(TTSConfigError, match="NOT live-verified"):
        voice_direction_to_tts_request(mb_vd, validate_with_sdk_schema=False)
    mb_req = voice_direction_to_tts_request(mb_vd, allow_unverified_multiblock=True, validate_with_sdk_schema=False)
    assert len(mb_req.blocks) == 10

    # Claiming multi_block_live_verified=True is rejected by validator
    assert validate_voice_direction({**norm1, "multi_block_live_verified": True}) != []

    # Updated template v2 passes validation (allowing empty transcript for template)
    tpl = load_voice_direction(ROOT / "production" / "templates" / "voice_direction.template.json")
    assert validate_voice_direction(tpl, require_non_empty_transcript=False) == []


def test_5b_tts_batch_auth_cache_dedup_and_presend_proxy_release(tmp_path: Path) -> None:
    qm = _make_quota_manager(tmp_path, rpd=4, reserve=1, enforce_mock=True)
    cache = TTSAudioCache(tmp_path / "cache")

    def _vd(cid: str, txt: str) -> dict[str, Any]:
        return {
            "schema_version": "2.0.0",
            "content_id": cid,
            "voice_id": "Charon",
            "model_id": PRIMARY_MODEL,
            "speech_metadata_style": "Calm Indonesian storyteller",
            "tts_transcript": txt,
            "reference_transcript_clean": txt,
            "segments": [{"segment_id": "SEG-01", "story_beat": "hook", "spoken_text": txt, "vocal_intensity": 3, "pace": "steady"}],
        }

    # Unauthorized batch blocks dispatch
    unauth = BatchTTSAuthorization(batch_id="b1", authorized=False, authorized_by="", authorized_at_utc="", max_live_requests=0)
    with pytest.raises(TTSConfigError, match="TTS_BATCH_AUTH_BLOCKED"):
        run_episode_tts(
            episode_id="ep1",
            voice_direction=_vd("ep1", "Halo malam sunyi."),
            output_wav_path=tmp_path / "ep1" / "raw.wav",
            meta_json_path=tmp_path / "ep1" / "meta.json",
            cache=cache,
            quota_manager=qm,
            mode="mock",
            batch_auth=unauth,
            transport=_MockTTSTransport(),
            validate_with_sdk_schema=False,
        )

    # Local sandbox proxy HTTP 403 ("not allowed by policy") -> pre_send=True, RELEASES local RPD slot!
    class _FakeProxy403(Exception):
        status_code = 403

    mapped_proxy = map_exception_to_tts_error(_FakeProxy403("Request to POST /v1beta/interactions not allowed by policy"))
    assert isinstance(mapped_proxy, TTSLocalProxyBlockedError)
    assert mapped_proxy.pre_send is True and mapped_proxy.retryable is False

    # Genuine Google API HTTP 403 PERMISSION_DENIED -> TTSAuthError (NOT released!)
    class _FakeGoogle403(Exception):
        status_code = 403
        response_json = {"error": {"code": 403, "status": "PERMISSION_DENIED", "message": "API key invalid"}}

    mapped_real = map_exception_to_tts_error(_FakeGoogle403("API key invalid"))
    assert isinstance(mapped_real, TTSAuthError)

    auth = BatchTTSAuthorization(
        batch_id="b1",
        authorized=True,
        authorized_by="user",
        authorized_at_utc="2026-12-07T00:00:00Z",
        max_live_requests=2,
        allowed_episode_ids=["ep1", "ep2", "ep3"],
    )
    # Proxy block attempt releases slot AND permits clean retry afterward
    with pytest.raises(TTSLocalProxyBlockedError):
        run_episode_tts(
            episode_id="ep1",
            voice_direction=_vd("ep1", "Halo malam sunyi."),
            output_wav_path=tmp_path / "ep1" / "raw.wav",
            meta_json_path=tmp_path / "ep1" / "meta.json",
            cache=cache,
            quota_manager=qm,
            mode="mock",
            batch_auth=auth,
            transport=_MockTTSTransport(fail_exc=_FakeProxy403("not allowed by policy")),
            validate_with_sdk_schema=False,
        )
    st_after_proxy = qm.get_status(PRIMARY_MODEL)["usage"]
    assert st_after_proxy["rpd_used_today_pt"] == 0  # Slot released cleanly!
    assert st_after_proxy["requests_failed"] == 1
    assert auth.remaining_live_budget() == 2

    # Clean synthesis succeeds & consumes 1 slot + 1 auth budget
    tr = _MockTTSTransport()
    res1 = run_episode_tts(
        episode_id="ep1",
        voice_direction=_vd("ep1", "Halo malam sunyi."),
        output_wav_path=tmp_path / "ep1" / "raw.wav",
        meta_json_path=tmp_path / "ep1" / "meta.json",
        cache=cache,
        quota_manager=qm,
        mode="mock",
        batch_auth=auth,
        transport=tr,
        validate_with_sdk_schema=False,
    )
    assert res1["outcome"] == "SUCCESS" and res1["cache_hit"] is False
    assert qm.get_status(PRIMARY_MODEL)["usage"]["rpd_used_today_pt"] == 1
    assert auth.remaining_live_budget() == 1

    # Duplicate call on ep1 reuses local WAV (0 extra network calls, 0 quota!)
    res1_dup = run_episode_tts(
        episode_id="ep1",
        voice_direction=_vd("ep1", "Halo malam sunyi."),
        output_wav_path=tmp_path / "ep1" / "raw.wav",
        meta_json_path=tmp_path / "ep1" / "meta.json",
        cache=cache,
        quota_manager=qm,
        mode="mock",
        batch_auth=auth,
        transport=tr,
        validate_with_sdk_schema=False,
    )
    assert res1_dup["outcome"] == "REUSED_EXISTING"
    assert len(tr.calls) == 1

    # ep2 with identical transcript hits SHA-256 cache -> consumes 0 quota & 0 auth budget!
    res2_hit = run_episode_tts(
        episode_id="ep2",
        voice_direction=_vd("ep2", "Halo malam sunyi."),
        output_wav_path=tmp_path / "ep2" / "raw.wav",
        meta_json_path=tmp_path / "ep2" / "meta.json",
        cache=cache,
        quota_manager=qm,
        mode="mock",
        batch_auth=auth,
        transport=tr,
        validate_with_sdk_schema=False,
    )
    assert res2_hit["cache_hit"] is True
    assert len(tr.calls) == 1
    assert auth.remaining_live_budget() == 1

    # Duplicate sentinel blocks re-dispatch when WAV removed but sentinel says succeeded & new text
    (tmp_path / "ep1" / "raw.wav").unlink()
    with pytest.raises(TTSConfigError, match="TTS_BATCH_AUTH_BLOCKED"):
        run_episode_tts(
            episode_id="ep1",
            voice_direction=_vd("ep1", "Kalimat berbeda sama sekali."),
            output_wav_path=tmp_path / "ep1" / "raw.wav",
            meta_json_path=tmp_path / "ep1" / "meta.json",
            cache=cache,
            quota_manager=qm,
            mode="mock",
            batch_auth=auth,
            transport=tr,
            validate_with_sdk_schema=False,
        )

    # Standalone CLI synthesize dry-run returns exit 0 with zero network calls
    vd_file = tmp_path / "vd_cli.json"
    vd_file.write_text(json.dumps(_vd("ep_cli", "Lampu mati di lorong.")), encoding="utf-8")
    p_cli = subprocess.run(
        [
            sys.executable,
            "-m",
            "tts.cli",
            "--quota-config",
            str(ROOT / "docs" / "tts_quota_limits.json"),
            "--cache-dir",
            str(tmp_path / "cache"),
            "synthesize",
            "--voice-direction",
            str(vd_file),
            "--out",
            str(tmp_path / "cli_out.wav"),
        ],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert p_cli.returncode == 0, p_cli.stderr
    assert json.loads(p_cli.stdout)["outcome"] == "DRY_RUN"


def test_5c_generic_indonesian_number_alignment_and_rms_onset_snap(tmp_path: Path) -> None:
    assert int_to_indonesian_words(13) == ["tiga", "belas"]
    assert ["seribu", "sembilan", "ratus", "delapan", "puluh", "empat"] in expand_asr_numeric_candidates("1984")
    assert ["dua", "lewat", "tiga", "belas"] in expand_asr_numeric_candidates("02:13")

    # Build a synthetic 16 kHz mono WAV with:
    # - 0.00..0.35s silence, then speech burst 0.35..0.80s (tests post-pause RMS onset snap!)
    # - 1.00..1.35s speech ("2")
    # - 1.50..2.30s TWO speech bursts separated by a clear low-RMS dip around 1.90s ("13,")
    # - 2.50..2.90s speech ("7.")
    sr = 16000
    dur_s = 3.2
    t = np.arange(int(dur_s * sr), dtype=np.float32) / sr
    sig = np.zeros_like(t)
    tone = 0.28 * np.sin(2 * math.pi * 300.0 * t)
    sig[(t >= 0.35) & (t <= 0.80)] = tone[(t >= 0.35) & (t <= 0.80)]
    sig[(t >= 1.00) & (t <= 1.35)] = tone[(t >= 1.00) & (t <= 1.35)]
    sig[(t >= 1.50) & (t <= 1.85)] = tone[(t >= 1.50) & (t <= 1.85)]
    sig[(t >= 1.95) & (t <= 2.30)] = tone[(t >= 1.95) & (t <= 2.30)]
    sig[(t >= 2.50) & (t <= 2.90)] = tone[(t >= 2.50) & (t <= 2.90)]

    wav_p = tmp_path / "num_test.wav"
    with wave.open(str(wav_p), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((sig * 32767.0).astype("<i2").tobytes())

    asr = [
        RawAlignedToken("Pukul", 0.05, 0.80, 0.96),   # 300ms leading silence -> should snap ~0.33s!
        RawAlignedToken("2", 1.00, 1.35, 0.92),       # single digit -> "dua"
        RawAlignedToken("13,", 1.50, 2.30, 0.90),     # compound -> "tiga" + "belas," split at RMS valley ~1.90s!
        RawAlignedToken("kamar", 2.32, 2.48, 0.98),
        RawAlignedToken("7.", 2.50, 2.90, 0.97),      # single digit -> "tujuh."
    ]
    manifest = align_wav_to_words_manifest(
        wav_p,
        "Pukul dua tiga belas, kamar tujuh.",
        content_id="align_num_test",
        transcribe_fn=lambda _s, _sr, _l: asr,
    )
    assert validate_words_manifest(manifest) == []
    words = manifest["words"]
    assert [w["word"] for w in words] == ["Pukul", "dua", "tiga", "belas,", "kamar", "tujuh."]
    # Onset snap trimmed pre-speech silence on "Pukul"
    assert words[0]["start"] >= 0.30
    assert manifest["alignment_summary"]["post_pause_onset_snaps"] >= 1
    # Compound RMS split landed inside the dip window [1.82, 1.98] and STAYED needs_review!
    assert 1.82 <= words[2]["end"] <= 1.98
    assert words[2]["end"] == words[3]["start"]
    assert words[2]["alignment_status"] == "needs_review"
    assert words[3]["alignment_status"] == "needs_review"
    assert words[1]["match_kind"] == "asr_digit_exact"
    assert words[1]["alignment_status"] == "needs_review"
    assert manifest["alignment_summary"]["status"] == "needs_review"

    # Without waveform samples, compound numeric tokens must NOT receive fake interpolated splits!
    w_nowav, rep_nowav = align_tokens_to_reference(
        ["tiga", "belas,"],
        [RawAlignedToken("13,", 1.5, 2.3, 0.9)],
        audio_duration=3.0,
        audio_samples_16k=None,
    )
    assert len(w_nowav) == 0
    assert rep_nowav["unaligned_reference_count"] == 2
    assert rep_nowav["fake_timestamps_generated"] is False


def test_5d_audio_engine_procedural_and_license_gate(tmp_path: Path) -> None:
    ep_dir = tmp_path / "ep_audio"
    (ep_dir / "audio" / "sfx_ambience").mkdir(parents=True)
    raw_wav = ep_dir / "audio" / "narration_raw.wav"
    raw_wav.write_bytes(
        make_synthetic_tone_wav(duration_seconds=2.5, sample_rate=24000, frequency_hz=210.0, amplitude=0.22)
    )
    raw_hash_before = _sha256(raw_wav)

    # Cue sheet using parameterized local procedural synthesis (works even with 0 approved external assets!)
    cue_sheet = {
        "schema_version": "2.0.0",
        "content_id": "ep_audio",
        "duration_seconds": 3.0,
        "continuous_beds": [
            {
                "id": "BED-01",
                "role": "bgm_drone",
                "source_mode": "procedural_local",
                "preset": "ambient_drone",
                "relative_under_voice_db": -20.0,
                "params": {"mood": "cold_mystery", "seed": 42},
            },
            {
                "id": "BED-02",
                "role": "ambience",
                "source_mode": "procedural_local",
                "preset": "night_room_tone",
                "relative_under_voice_db": -28.0,
                "params": {"seed": 43},
            },
        ],
        "sfx_cues": [
            {
                "cue_id": "SFX-01",
                "source_mode": "procedural_local",
                "preset": "electronic_beep",
                "t_sec": 1.0,
                "gain": 0.25,
                "pan": 0.1,
                "params": {"freq_hz": 2400.0},
            },
            {
                "cue_id": "SFX-02",
                "source_mode": "procedural_local",
                "preset": "metal_click",
                "t_sec": 2.2,
                "gain": 0.30,
                "pan": -0.1,
            },
        ],
        "silence_drops": [{"start_s": 1.6, "end_s": 2.0, "ramp_out_ms": 80, "ramp_in_ms": 100}],
        "volume_automation": [
            {"bus": "bgm", "points": [{"t_sec": 0.0, "gain_db": -2.0}, {"t_sec": 2.5, "gain_db": 0.0}]}
        ],
    }
    cs_path = ep_dir / "audio" / "audio_cue_sheet.json"
    cs_path.write_text(json.dumps(cue_sheet, indent=2), encoding="utf-8")
    assert validate_audio_cue_sheet(cue_sheet) == []

    # Reject dangerously loud BGM (> -6 dB under voice)
    bad_cs = json.loads(json.dumps(cue_sheet))
    bad_cs["continuous_beds"][0]["relative_under_voice_db"] = 3.0
    assert validate_audio_cue_sheet(bad_cs) != []

    out_mix = ep_dir / "audio" / "final_mix.wav"
    rep_p = ep_dir / "audio" / "audio_mix_report.json"
    rep = mix_episode_audio(
        episode_dir=ep_dir,
        cue_sheet_path=cs_path,
        narration_raw_path=raw_wav,
        output_mix_path=out_mix,
        report_output_path=rep_p,
        use_ffmpeg=False,
    )
    assert out_mix.is_file() and out_mix.stat().st_size > 1000
    # Source narration MUST remain byte-for-byte immutable!
    assert _sha256(raw_wav) == raw_hash_before
    # Both raw & master LUFS recorded distinctly (fixes audit P2-4!)
    assert "narration_raw_lufs" in rep["mix_summary"]
    assert "narration_master_lufs" in rep["mix_summary"]
    assert rep["provenance"]["legacy_quarantine_used"] is False
    assert rep["provenance"]["procedural_local_assets_generated"] == 4

    # License Gate: pending_review external asset MUST BE REJECTED!
    fake_lib = tmp_path / "fake_audio_lib"
    (fake_lib / "manifests").mkdir(parents=True)
    pend_wav = fake_lib / "pending-review" / "unapproved.wav"
    synthesize_asset("clock_tick", pend_wav)
    (fake_lib / "manifests" / "asset_registry.json").write_text(
        json.dumps(
            {
                "assets": [
                    {
                        "asset_id": "SFX-PEND-001",
                        "status": "pending_review",
                        "source": "BigSoundBank",
                        "storage_path": str(pend_wav),
                        "sha256": _sha256(pend_wav),
                    }
                ],
                "legacy_assets": [
                    {"asset_id": "LEG-001", "status": "quarantined", "source": "Mixkit", "sha256": "0" * 64}
                ],
            }
        ),
        encoding="utf-8",
    )
    cs_pend = ep_dir / "audio" / "cs_pend.json"
    cs_pend.write_text(
        json.dumps(
            {
                "duration_seconds": 3.0,
                "sfx_cues": [{"cue_id": "X1", "source_mode": "audio_library", "asset_id": "SFX-PEND-001", "t_sec": 0.5}],
            }
        ),
        encoding="utf-8",
    )
    with pytest.raises(AudioProvenanceError, match="LICENSE_GATE_REJECTED"):
        mix_episode_audio(
            episode_dir=ep_dir,
            cue_sheet_path=cs_pend,
            narration_raw_path=raw_wav,
            output_mix_path=tmp_path / "blocked.wav",
            audio_library_root=fake_lib,
            use_ffmpeg=False,
        )

    # Blocked legacy asset ID also rejected
    cs_leg = ep_dir / "audio" / "cs_leg.json"
    cs_leg.write_text(
        json.dumps(
            {
                "duration_seconds": 3.0,
                "sfx_cues": [{"cue_id": "X2", "source_mode": "audio_library", "asset_id": "LEG-001", "t_sec": 0.5}],
            }
        ),
        encoding="utf-8",
    )
    with pytest.raises(AudioProvenanceError, match="BLOCKED_LEGACY_ASSET"):
        mix_episode_audio(
            episode_dir=ep_dir,
            cue_sheet_path=cs_leg,
            narration_raw_path=raw_wav,
            output_mix_path=tmp_path / "blocked2.wav",
            audio_library_root=fake_lib,
            use_ffmpeg=False,
        )


def test_5e_timeline_ssot_and_generic_node_clis(tmp_path: Path) -> None:
    # Build SSOT timeline directly against EP001 read-only artifacts!
    ep1 = ROOT / "production" / "ep001_kamar_nomor_tujuh"
    shots = json.loads((ep1 / "shots.json").read_text(encoding="utf-8"))
    words = json.loads((ep1 / "subtitles" / "words.json").read_text(encoding="utf-8"))
    cues = json.loads((ep1 / "audio" / "audio_cue_sheet.json").read_text(encoding="utf-8"))

    tl = build_episode_timeline(
        content_id="ep001_kamar_nomor_tujuh",
        shots_manifest=shots,
        words_manifest=words,
        cue_sheet=cues,
        output_json_path=tmp_path / "ep001_timeline.json",
    )
    assert tl["validation"]["valid"] is True, tl["validation"]["errors"]
    assert tl["validation"]["shot_count"] == 16
    assert tl["validation"]["word_count"] == 119
    assert tl["validation"]["audio_cue_count"] == 15
    assert len(tl["subtitle_position_overrides"]) == 1  # S11 bottom-center
    sqa = build_short_qa_shots(shots)
    assert len(sqa["shots"]) == 16 and sqa["shots"][0]["a"] == 0

    # Generic subtitle exporter CLI on EP001 words.json -> temp output dir!
    npx = "npx.cmd" if os.name == "nt" else "npx"
    sub_out = tmp_path / "subs"
    p_sub = subprocess.run(
        [
            npx,
            "tsx",
            str(KIT_ROOT / "scripts" / "export-episode-subtitles.ts"),
            "--words",
            str(ep1 / "subtitles" / "words.json"),
            "--shots",
            str(ep1 / "shots.json"),
            "--out-dir",
            str(sub_out),
            "--basename",
            "ep001_test",
            "--preset",
            "PRESET_A",
        ],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
    )
    assert p_sub.returncode == 0, f"{p_sub.stdout}\n{p_sub.stderr}"
    sa = json.loads(p_sub.stdout)
    assert sa["passed"] is True and sa["background_mode"] == "none" and sa["safe_zone_clip_errors"] == 0
    assert (sub_out / "ep001_test.srt").is_file() and (sub_out / "ep001_test.vtt").is_file()

    # Generic register-composition.mjs tested on isolated temp index/ts files
    dummy_tsx = tmp_path / "DummyScene.tsx"
    dummy_tsx.write_text("export const DummyScene = () => null;\n", encoding="utf-8")
    idx_f = tmp_path / "idx.json"
    ts_f = tmp_path / "gen.ts"
    p_reg = subprocess.run(
        [
            "node",
            str(KIT_ROOT / "scripts" / "register-composition.mjs"),
            "register",
            "--id",
            "TestPart01",
            "--episode-id",
            "test_part_01",
            "--module",
            str(dummy_tsx),
            "--export",
            "DummyScene",
            "--frames",
            "1800",
            "--index-file",
            str(idx_f),
            "--ts-file",
            str(ts_f),
        ],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
    )
    assert p_reg.returncode == 0, p_reg.stderr
    assert "TestPart01" in ts_f.read_text(encoding="utf-8")

    # Duplicate ID without --update MUST fail
    p_dup = subprocess.run(
        [
            "node",
            str(KIT_ROOT / "scripts" / "register-composition.mjs"),
            "register",
            "--id",
            "TestPart01",
            "--episode-id",
            "test_part_02",
            "--module",
            str(dummy_tsx),
            "--export",
            "DummyScene",
            "--frames",
            "1800",
            "--index-file",
            str(idx_f),
            "--ts-file",
            str(ts_f),
        ],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
    )
    assert p_dup.returncode != 0

    # Generic render-episode.mjs --dry-run (valid 70s passes; >90s hard-guard fails!)
    p_dry_ok = subprocess.run(
        [
            "node",
            str(KIT_ROOT / "scripts" / "render-episode.mjs"),
            "--dry-run",
            "--comp",
            "TestPart01",
            "--out",
            str(tmp_path / "out.mp4"),
            "--duration-sec",
            "72.5",
        ],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
    )
    assert p_dry_ok.returncode == 0, p_dry_ok.stderr
    assert json.loads(p_dry_ok.stdout)["plan"]["duration_guard_ok"] is True

    p_dry_over = subprocess.run(
        [
            "node",
            str(KIT_ROOT / "scripts" / "render-episode.mjs"),
            "--dry-run",
            "--comp",
            "TestPart01",
            "--out",
            str(tmp_path / "out.mp4"),
            "--duration-sec",
            "95.0",
        ],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
    )
    assert p_dry_over.returncode == 3


# ===========================================================================
# TEST 6 — Episode 001 integrity (MP4, audio, scene, script, words, manifest)
# ===========================================================================

def test_6_episode_001_integrity_untouched() -> None:
    ep1_manifest = ROOT / "production" / "ep001_kamar_nomor_tujuh" / "ASSET_MANIFEST.json"
    res = verify_asset_manifest(ep1_manifest)
    assert res["ok"] is True, res
    assert res["total_entries"] == 31
    assert res["checked_ok"] == 31
    assert res["missing_files"] == []
    assert res["mismatches"] == []

    # Check EP001 scene TSX files exist & final MP4 size matches audited baseline
    mp4 = ROOT / "production" / "ep001_kamar_nomor_tujuh" / "out" / "EP001_Kamar_Nomor_Tujuh_FINAL.mp4"
    assert mp4.stat().st_size == 26525585
    assert (KIT_ROOT / "src" / "videos" / "ep001_kamar_nomor_tujuh" / "KamarNomorTujuh.tsx").is_file()
    assert (KIT_ROOT / "src" / "videos" / "ep001_kamar_nomor_tujuh" / "characters.ts").is_file()
    assert (KIT_ROOT / "src" / "videos" / "ep001_kamar_nomor_tujuh" / "textures.ts").is_file()
    assert (KIT_ROOT / "src" / "videos" / "ep001_kamar_nomor_tujuh" / "ep001Words.ts").is_file()
    # Dynamic composition registry stays clean (0 test entries leaked!)
    real_idx = json.loads((KIT_ROOT / "src" / "videos" / "registeredEpisodes.index.json").read_text(encoding="utf-8"))
    assert real_idx["entries"] == []
    # Centralized video config loads cleanly
    vcfg = load_video_render_config()
    assert vcfg["video"]["width"] == 1080 and vcfg["video"]["height"] == 1920 and vcfg["video"]["fps"] == 30
    assert vcfg["video"]["max_duration_seconds"] == 90.0
    assert vcfg["batch_queue"]["max_parallel_renders"] == 1
