"""PHASE 8 — Automated Offline Tests for Voice (Laura/Arnold), BGM Repair, Sync & Footage Quality Upgrade.

100% offline with mocks/synthetic waveforms in `tmp_path`. ZERO live TTS API calls, ZERO GP consumed.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from audio_engine.dsp import (
    PROCEDURAL_PRESETS,
    analyze_spectral_bands,
    compute_k_weighted_lufs_numpy,
    compute_sidechain_duck,
    select_bgm_preset_for_story,
    synthesize_preset,
    write_stereo_wav,
)
from audio_engine.mixer import BGM_DIAGNOSIS_CODES, diagnose_bgm_mix, mix_episode_audio
from pipeline.accuracy_qa import (
    audit_audio_quality_gate,
    audit_footage_and_sync,
    audit_narration_accuracy,
    audit_narrative_accuracy,
    audit_subtitle_sync,
)
from pipeline.timeline import (
    build_audio_driven_storyboard,
    build_episode_timeline,
    build_phrase_timeline,
)
from tts.aligner import frame_at
from tts.errors import TTSConfigError
from tts.geraikita import VOICE_OPTIONS, build_manifest_tts_metadata, normalize_geraikita_voice

ROOT = Path(__file__).resolve().parent.parent


def _make_speech_like_wav(path: Path, duration_s: float = 10.0, sr: int = 24000) -> Path:
    """Create deterministic speech-like intermittent voiced audio (alternating 1.4s speech / 0.6s pause)."""
    n = int(round(duration_s * sr))
    t = np.arange(n, dtype=np.float32) / float(sr)
    cycle = t % 2.0
    env = ((cycle < 1.35).astype(np.float32)) * (0.65 + 0.35 * np.sin(2.0 * np.pi * 4.5 * t))
    sig = env * (
        0.18 * np.sin(2.0 * np.pi * 195.0 * t)
        + 0.12 * np.sin(2.0 * np.pi * 420.0 * t)
        + 0.06 * np.sin(2.0 * np.pi * 880.0 * t)
    )
    stereo = np.stack([sig, sig], axis=1).astype(np.float32)
    write_stereo_wav(path, stereo, sr=sr)
    return path


def _make_synthetic_words_manifest(
    duration_s: float = 66.0,
    fps: int = 30,
    audio_sha: str = "abc123",
) -> dict[str, Any]:
    """Generate 130 aligned words over ~66s matching real Shorts cadence."""
    sentences = [
        "Malam itu lampu mercusuar Eilean Mor padam mendadak.",
        "Tiga penjaga menara batu itu menghilang tanpa jejak.",
        "Kapal uap Archtor melintas dalam cuaca buruk dan badai.",
        "Awak kapal melihat menara gelap gulita di tengah ombak.",
        "Laporan tiba di pelabuhan Leith pada delapan belas Desember.",
        "Badai besar menahan kapal pemasok Hesperus selama berhari-hari.",
        "Kapten Jim Harvie merapat dan tak melihat bendera berkibar.",
        "Peti pasokan tak diturunkan di dermaga batu yang kosong.",
        "Peluit kapal dan suar merah hanya dijawab sunyi mencekam.",
        "Joseph Moore mendayung perahu ke darat lalu mendaki tebing.",
        "Gerbang besi luar tertutup rapat di puncak tebing dingin.",
        "Namun saat ia mendorong pintu dapur, pintunya tidak terkunci.",
    ]
    tokens: list[str] = []
    while len(tokens) < 130:
        for s in sentences:
            tokens.extend(s.split())
            if len(tokens) >= 130:
                break
    tokens = tokens[:130]
    step = (duration_s - 2.0) / len(tokens)
    words = []
    t = 0.0
    for i, tok in enumerate(tokens):
        st = round(t, 3)
        et = round(t + step * 0.78, 3)
        words.append(
            {
                "index": i,
                "reference_index": i,
                "word": tok,
                "start": st,
                "end": et,
                "start_time": st,
                "end_time": et,
                "start_frame": frame_at(st, fps),
                "end_frame": frame_at(et, fps),
                "duration": round(et - st, 3),
                "narrator_id": "narrator_main",
                "alignment_status": "auto_aligned",
                "confidence": 0.96,
            }
        )
        t += step + (0.28 if tok.endswith(".") else 0.0)
    final_end = words[-1]["end_time"]
    return {
        "schema_version": "1.0.0",
        "content_id": "ep_test_dynamic",
        "fps": fps,
        "rounding_policy": "Math.round(seconds * fps)",
        "narrator_id": "narrator_main",
        "language": "id-ID",
        "audio_source": "narration_raw.wav",
        "alignment_method": "mock_aligned",
        "audio_sha256": audio_sha,
        "duration_seconds": round(final_end, 3),
        "duration_frames": frame_at(final_end, fps),
        "reference_transcript": " ".join(tokens),
        "alignment_summary": {
            "status": "aligned",
            "reference_word_count": len(tokens),
            "aligned_word_count": len(tokens),
            "match_ratio": 1.0,
            "unaligned_reference_words": [],
            "fake_timestamps_generated": False,
        },
        "words": words,
    }


# ---------------------------------------------------------------------------
# 1. VOICE — Laura / Arnold Strict Contract (No Third Voice)
# ---------------------------------------------------------------------------


def test_voice_only_laura_and_arnold_allowed() -> None:
    assert set(VOICE_OPTIONS.keys()) == {"laura", "arnold"}
    assert normalize_geraikita_voice("Laura") == "laura"
    assert normalize_geraikita_voice("Arnold") == "arnold"
    assert build_manifest_tts_metadata("arnold") == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Arnold",
        "voice_id": "arnold",
    }
    for forbidden in ("", "adam", "callum", "sarah", "liam", "bian", "ahmad"):
        with pytest.raises(TTSConfigError):
            normalize_geraikita_voice(forbidden)


# ---------------------------------------------------------------------------
# 2. BGM — Score Presets, K-Weighted Mixing, Ducking, Pause Lift & Diagnosis
# ---------------------------------------------------------------------------


def test_bgm_genre_presets_distinct_and_phone_audible() -> None:
    picks = {
        "fiction": select_bgm_preset_for_story("fiction", episode_seed=1),
        "folklore": select_bgm_preset_for_story("folklore", episode_seed=1),
        "true_story": select_bgm_preset_for_story("true_story", episode_seed=1),
    }
    assert len({p["preset"] for p in picks.values()}) == 3
    # Same genre across different episodes varies key/bpm/seed (not auto-reusing identical music!)
    p_ep1 = select_bgm_preset_for_story("true_story", episode_seed=1)
    p_ep2 = select_bgm_preset_for_story("true_story", episode_seed=2)
    assert p_ep1["params"] != p_ep2["params"]

    for stype, pick in picks.items():
        assert pick["preset"] in PROCEDURAL_PRESETS
        buf = synthesize_preset(pick["preset"], duration_s=4.0, **pick["params"])
        spec = analyze_spectral_bands(buf)
        assert spec["audible_mid_250_4000_pct"] >= 20.0, (
            f"{stype} score '{pick['preset']}' lacks phone-audible mid-band energy: {spec}"
        )


def test_bgm_mixer_audible_level_ducking_and_no_clipping(tmp_path: Path) -> None:
    ep_dir = tmp_path / "ep_bgm_ok"
    (ep_dir / "audio").mkdir(parents=True)
    raw_wav = _make_speech_like_wav(ep_dir / "audio/narration_raw.wav", duration_s=8.0)

    cs = {
        "schema_version": "2.1.0",
        "content_id": "ep_bgm_ok",
        "duration_seconds": 8.0,
        "sample_rate_hz": 48000,
        "channels": 2,
        "continuous_beds": [
            {
                "id": "BED-BGM",
                "role": "bgm_score",
                "source_mode": "procedural_local",
                "preset": "score_documentary_tension",
                "relative_under_voice_db": -13.5,
                "fade_in_s": 0.4,
                "fade_out_s": 0.8,
                "params": {"root_hz": 146.83, "bpm": 92.0, "seed": 401},
            }
        ],
        "sfx_cues": [
            {"cue_id": "SFX-01", "preset": "steam_whistle_foghorn", "t_sec": 3.5, "gain": 0.22},
            {"cue_id": "SFX-02", "preset": "camera_whoosh_fast", "t_sec": 5.5, "gain": 0.16},
        ],
        "foley_cues": [],
        "silence_drops": [],
    }
    cs_p = ep_dir / "audio/audio_cue_sheet.json"
    cs_p.write_text(json.dumps(cs, indent=2), encoding="utf-8")

    rep = mix_episode_audio(
        episode_dir=ep_dir,
        cue_sheet_path=cs_p,
        narration_raw_path=raw_wav,
        output_mix_path=ep_dir / "audio/final_mix.wav",
        export_stems_dir=ep_dir / "audio/stems",
        report_output_path=ep_dir / "audio/audio_mix_report.json",
        use_ffmpeg=True,
    )
    ms = rep["mix_summary"]
    diag = rep["bgm_diagnosis"]

    assert diag["status"] == "BGM_OK", diag
    assert diag["passed"] is True
    assert -19.0 <= diag["bgm_relative_during_speech_db"] <= -10.5
    # Pause lift works: BGM is louder during pauses than during active speech
    assert diag["bgm_relative_during_pause_db"] > diag["bgm_relative_during_speech_db"]
    assert diag["bgm_coverage_ratio"] >= 0.85
    assert diag["spectral_bands"]["audible_mid_250_4000_pct"] >= 20.0
    # Final mix loudness & true peak ceiling
    assert -16.5 <= ms["final_mix_lufs"] <= -13.5
    assert ms["final_mix_true_peak_dbtp"] <= -1.0
    assert ms["true_peak_within_ceiling"] is True
    # Separate stems exported & measured
    for k in ("vo", "bgm", "ambience", "sfx", "final_mix"):
        assert k in rep["stem_measurements"]

    # Audio quality gate NEVER claims AUDIO_QA_PASSED without manual listening!
    gate_unheard = audit_audio_quality_gate(rep, require_bgm=True, manual_listening_verified=False)
    assert gate_unheard["technical_passed"] is True
    assert gate_unheard["audio_qa_status"] == "MANUAL_AUDIO_REVIEW_REQUIRED"

    gate_heard = audit_audio_quality_gate(rep, require_bgm=True, manual_listening_verified=True)
    assert gate_heard["audio_qa_status"] == "AUDIO_QA_PASSED"


def test_bgm_diagnosis_detects_missing_muted_truncated_and_too_quiet() -> None:
    sr = 48000
    n = 6 * sr
    t = np.arange(n, dtype=np.float32) / float(sr)
    vo_s = ((t % 2.0) < 1.4).astype(np.float32) * 0.18 * np.sin(2.0 * np.pi * 300.0 * t)
    vo = np.stack([vo_s, vo_s], axis=1)
    good_bgm = synthesize_preset("score_dark_suspense", duration_s=6.0, sr=sr) * 0.25

    assert set(BGM_DIAGNOSIS_CODES) >= {"BGM_MISSING", "BGM_NOT_ROUTED", "BGM_MUTED", "BGM_TOO_QUIET", "BGM_MASKED_BY_VO", "BGM_TRUNCATED", "BGM_OK"}

    # Missing
    d_miss = diagnose_bgm_mix(voice_bus=vo, bgm_bus=np.zeros_like(vo), bgm_declared_count=0, bgm_routed_count=0, duration_s=6.0, sr=sr)
    assert d_miss["status"] == "BGM_MISSING"

    # Not routed
    d_nr = diagnose_bgm_mix(voice_bus=vo, bgm_bus=np.zeros_like(vo), bgm_declared_count=1, bgm_routed_count=0, duration_s=6.0, sr=sr)
    assert d_nr["status"] == "BGM_NOT_ROUTED"

    # Muted
    d_mut = diagnose_bgm_mix(voice_bus=vo, bgm_bus=np.zeros_like(vo), bgm_pre_duck_bus=good_bgm, bgm_declared_count=1, bgm_routed_count=1, duration_s=6.0, sr=sr)
    assert d_mut["status"] == "BGM_MUTED"

    # Truncated (cuts off at 2.0s out of 6.0s)
    trunc = good_bgm.copy()
    trunc[2 * sr :] = 0.0
    d_tr = diagnose_bgm_mix(voice_bus=vo, bgm_bus=trunc, bgm_declared_count=1, bgm_routed_count=1, duration_s=6.0, sr=sr)
    assert d_tr["status"] == "BGM_TRUNCATED"

    # Too quiet (sub-bass-only / -28 dB under VO)
    tiny = good_bgm * 0.04
    d_q = diagnose_bgm_mix(voice_bus=vo, bgm_bus=tiny, bgm_declared_count=1, bgm_routed_count=1, duration_s=6.0, sr=sr)
    assert d_q["status"] == "BGM_TOO_QUIET"

    # BGM Quality Gate blocks AUDIO_QA_PASSED when BGM is missing/quiet
    bad_gate = audit_audio_quality_gate(
        {"mix_summary": {"final_mix_lufs": -15.0, "final_mix_true_peak_dbtp": -1.2}, "bgm_diagnosis": d_q},
        require_bgm=True,
        manual_listening_verified=True,
    )
    assert bad_gate["technical_passed"] is False
    assert bad_gate["audio_qa_status"] == "AUDIO_QA_FAILED"


# ---------------------------------------------------------------------------
# 3. SYNCHRONIZATION & AUDIO-DRIVEN FOOTAGE DENSITY
# ---------------------------------------------------------------------------


def test_audio_driven_storyboard_hits_shot_density_variety_and_sync_gates() -> None:
    wm = _make_synthetic_words_manifest(duration_s=68.0, fps=30, audio_sha="sha_voice_arnold_01")
    phrases = build_phrase_timeline(wm, fps=30)
    assert 20 <= len(phrases) <= 42

    cue_sheet = {
        "duration_seconds": round(wm["duration_seconds"] + 1.2, 3),
        "continuous_beds": [{"id": "BED-01", "role": "bgm_score", "preset": "score_documentary_tension"}],
        "sfx_cues": [{"cue_id": "SFX-01", "t_sec": 5.2, "preset": "twist_sub_impact", "gain": 0.25, "allow_during_speech": True}],
        "foley_cues": [],
        "silence_drops": [],
    }
    shots_mf = build_audio_driven_storyboard(
        wm,
        content_id="ep_test_dynamic",
        story_type="true_story",
        video_duration_s=cue_sheet["duration_seconds"],
        fps=30,
        cue_sheet=cue_sheet,
    )
    tl = build_episode_timeline(
        content_id="ep_test_dynamic",
        shots_manifest=shots_mf,
        words_manifest=wm,
        cue_sheet=cue_sheet,
        fps=30,
    )
    assert tl["validation"]["valid"] is True, tl["validation"]

    # Subtitle sync passes on matching audio SHA, FAILS on stale voice-over SHA!
    sub_ok = audit_subtitle_sync(wm, fps=30, max_delta_frames=3, expected_audio_sha256="sha_voice_arnold_01")
    assert sub_ok["passed"] is True
    sub_stale = audit_subtitle_sync(wm, fps=30, max_delta_frames=3, expected_audio_sha256="sha_different_voice")
    assert sub_stale["passed"] is False

    # Footage & sync audit passes density, variety, camera params, animation & <= 3-frame motion sync!
    foot = audit_footage_and_sync(tl, wm, enforce_full_short_density=True)
    assert foot["passed"] is True, foot
    assert 25 <= foot["shot_count"] <= 42
    assert foot["distinct_shot_types"] >= 6
    assert foot["distinct_camera_moves"] >= 5
    assert foot["motion_event_count"] == foot["shot_count"]

    # Rejects low-density 8-shot slideshow & consecutive duplicate compositions!
    bad_tl = json.loads(json.dumps(tl))
    bad_tl["shots"] = bad_tl["shots"][:8]
    bad_tl["shots"][1]["visual_asset"] = bad_tl["shots"][0]["visual_asset"]
    bad_tl["shots"][1]["shot_type"] = bad_tl["shots"][0]["shot_type"]
    bad_tl["shots"][0]["end_time"] = 12.0
    bad_foot = audit_footage_and_sync(bad_tl, wm, enforce_full_short_density=True)
    assert bad_foot["passed"] is False
    assert any("Shot density too low" in e for e in bad_foot["errors"])
    assert any("Repeated consecutive" in e for e in bad_foot["errors"])


def test_narrative_and_narration_accuracy_gates() -> None:
    # True Story without sources MUST fail
    ts_bad = audit_narrative_accuracy("Desember 1900 mercusuar Eilean Mor kosong.", story_type="true_story")
    assert ts_bad["passed"] is False

    # True Story with archival sources passes
    ts_ok = audit_narrative_accuracy(
        "Desember 1900 mercusuar Eilean Mor kosong.\n## Sumber\n- National Records of Scotland",
        story_type="true_story",
    )
    assert ts_ok["passed"] is True

    # Folklore claiming official historical fact fails
    flk_bad = audit_narrative_accuracy("Pohon ini terbukti secara ilmiah berhantu.", story_type="folklore")
    assert flk_bad["passed"] is False

    # Duplicated chunk stitch phrase caught by narration accuracy audit
    wm = _make_synthetic_words_manifest(duration_s=12.0)
    wm["words"] = wm["words"][:12]
    # Duplicate words 0..3 into 4..7
    for k in range(4):
        wm["words"][4 + k]["word"] = wm["words"][k]["word"]
    na = audit_narration_accuracy(wm["reference_transcript"], wm)
    assert na["passed"] is False
    assert na["duplicated_phrases"]


def test_preview_28_shot_timeline_passes_all_offline_gates() -> None:
    """Verify the isolated Phase 7 preview timeline passes ALL Phase 2/3/4/6 offline gates."""
    prev_tl_p = ROOT / "artifacts/qa_previews/dynamic_footage/preview_timeline.json"
    if not prev_tl_p.is_file():
        pytest.skip("Preview timeline artifact not built yet")
    tl = json.loads(prev_tl_p.read_text(encoding="utf-8"))
    wm = json.loads(
        (ROOT / "production/batches/batch_20261207_flannan_1900/episodes/part_01/subtitles/words.json").read_text(
            encoding="utf-8"
        )
    )
    mix_rep = json.loads(
        (ROOT / "artifacts/qa_previews/dynamic_footage/audio_preview/audio/preview_mix_report.json").read_text(
            encoding="utf-8"
        )
    )
    foot = audit_footage_and_sync(tl, wm, enforce_full_short_density=True)
    assert foot["passed"] is True, foot
    assert 25 <= foot["shot_count"] <= 35
    assert foot["visual_narration_mismatches"] == []
    ag = audit_audio_quality_gate(mix_rep, require_bgm=True, manual_listening_verified=False)
    assert ag["technical_passed"] is True
    assert ag["bgm_diagnosis_status"] == "BGM_OK"
