"""Offline verification tests for Living History — Animated Worlds visual & niche update.

Verifies (0 live TTS calls, 0 GP spent, 0 production file mutations):
  1. `/buat-short` active launcher exposes Forgotten History & History Revisited while preserving legacy compatibility.
  2. Content registry schema & real `production/content_registry.json` validate both new and existing items.
  3. Scaffolder, audio BGM selector, timeline storyboard, accuracy QA, and packager support
     `forgotten_history` & `history_revisited` cleanly while preserving GeraiKita Laura/Arnold & all system rules.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from audio_engine.dsp import select_bgm_preset_for_story
from pipeline.accuracy_qa import audit_narrative_accuracy
from pipeline.orchestrator import create_batch
from pipeline.packager import _auto_build_episode_metadata
from pipeline.timeline import build_audio_driven_storyboard
from scripts import content_registry as cr
from tts.aligner import frame_at
from tts.geraikita import PROTECTED_LEGACY_BATCH_EPISODES

_UX_PATH = ROOT / ".agents" / "skills" / "buat-short" / "scripts" / "ux_flow.py"
_spec = importlib.util.spec_from_file_location("buat_short_ux_living_history", str(_UX_PATH))
assert _spec and _spec.loader
ux = importlib.util.module_from_spec(_spec)
sys.modules["buat_short_ux_living_history"] = ux
_spec.loader.exec_module(ux)


def _seed_legacy_qa_passed(batches_root: Path) -> None:
    for bid, eids in PROTECTED_LEGACY_BATCH_EPISODES.items():
        bdir = batches_root / bid
        bdir.mkdir(parents=True, exist_ok=True)
        eps = {
            eid: {
                "episode_id": eid,
                "production_status": "QA_PASSED",
                "qa_status": "PASSED",
                "tts_status": "SYNTHESIZED",
            }
            for eid in eids
        }
        (bdir / "batch_manifest.json").write_text(
            json.dumps(
                {
                    "schema_version": "1.0.0",
                    "batch_id": bid,
                    "batch_type": "multipart",
                    "total_episodes": len(eids),
                    "episode_order": list(eids),
                    "batch_status": "COMPLETED_VERIFIED",
                    "episodes": eps,
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )


def test_lh1_launcher_active_niches_and_prompt_detection() -> None:
    assert ux.NICHES == ("Forgotten History", "History Revisited")
    niche_payload = ux.build_step1_niche_question()
    assert ux.validate_ask_question_payload(niche_payload) == []
    opts = niche_payload["questions"][0]["options"]
    assert opts == ["(Recommended) Forgotten History", "History Revisited"]

    # Prompt keyword detection for new historical niches
    p1 = ux.parse_initial_prompt("/buat-short buatkan sejarah terlupakan tentang Kerajaan Kalingga 3 part")
    assert p1["niche"] == "Forgotten History"
    assert p1["video_count"] == 3
    assert p1["batch_type"] == "multipart"

    p2 = ux.parse_initial_prompt("/buat-short rekomendasikan riset terbaru temuan arkeologis kapal kuno")
    assert p2["niche"] == "History Revisited"
    assert p2["story_mode"] == "recommend"

    # Legacy niches still accepted for backward compatibility
    s_leg = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s_leg.answer_step1_niche("Horor & Misteri Psikologis")
    assert s_leg.niche == "Horor & Misteri Psikologis"


def test_lh2_content_registry_supports_new_and_legacy_niches() -> None:
    real_data = cr.load_registry(cr.DEFAULT_REGISTRY)
    assert cr.validate_registry_data(real_data, cr.DEFAULT_SCHEMA) == []
    assert "Forgotten History" in real_data["allowed_niches"]
    assert "History Revisited" in real_data["allowed_niches"]
    assert "forgotten_history" in real_data["allowed_story_types"]
    assert "history_revisited" in real_data["allowed_story_types"]

    # Proposed new historical item validates cleanly against Draft 2020-12 schema
    sim_data = json.loads(json.dumps(real_data))
    cr.propose_item(
        sim_data,
        content_id="test_lh_kalingga_01",
        title="Jejak Perdagangan Kalingga di Pesisir Utara",
        premise="Catatan Dinasti Tang dan temuan prasasti abad ke-7 mengungkap peran maritim Kalingga.",
        niche="Forgotten History",
        hook="Pada abad ketujuh, utusan dari Jawa tercatat membawa hukum yang membuat istana Tang terkejut.",
        story_type="forgotten_history",
        keywords=["kalingga", "prasasti", "sejarah", "maritim"],
    )
    assert cr.validate_registry_data(sim_data, cr.DEFAULT_SCHEMA) == []


def test_lh3_historical_accuracy_qa_enforces_sources_and_date_separation() -> None:
    # Missing sources fails for both forgotten_history & history_revisited
    r_no_src = audit_narrative_accuracy(
        "Pada abad ketujuh, kerajaan pesisir ini mengatur jalur rempah.",
        story_type="forgotten_history",
    )
    assert r_no_src["passed"] is False

    # Claiming reconstruction as original footage fails
    r_fake_orig = audit_narrative_accuracy(
        "Ini adalah rekaman asli peristiwa abad ke-14.\n## Sumber\n- Arsip Nasional",
        story_type="forgotten_history",
    )
    assert r_fake_orig["passed"] is False

    # History Revisited claiming recent discovery without separating dates triggers warning
    r_undated = audit_narrative_accuracy(
        "Penemuan terbaru ini mengubah pandangan sejarawan tentang situs kuno.\n## Sumber\n- Jurnal Arkeologi",
        story_type="history_revisited",
    )
    assert r_undated["passed"] is True
    assert any("distinguishing historical event date" in w for w in r_undated["warnings"])

    # Properly dated History Revisited passes cleanly with 0 date warnings
    r_dated = audit_narrative_accuracy(
        "Peristiwa ini terjadi sekitar tahun 1293, situsnya digali tahun 2019, dan hasil riset terbaru "
        "dipublikasikan pada 2025.\n## Sumber\n- Jurnal Arkeologi Indonesia (2025)",
        story_type="history_revisited",
    )
    assert r_dated["passed"] is True
    assert r_dated["warnings"] == []


def test_lh4_scaffolder_timeline_bgm_and_packager_support_living_history(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    created = create_batch(
        batch_id="batch_lh_preview_test",
        batch_type="standalone",
        batch_title="Jejak Prasasti Kuno",
        niche="History Revisited",
        story_type="history_revisited",
        episodes=[
            {
                "episode_id": "ep990_jejak_prasasti",
                "title": "Prasasti Pesisir Utara",
                "niche": "History Revisited",
                "story_type": "history_revisited",
                "hook": "Sebuah lempeng batu berukir mengubah peta jalur niaga kuno.",
                "premise": "Riset epigrafi terbaru membaca ulang prasasti pelabuhan abad kesepuluh.",
                "tts_transcript": "Sebuah lempeng batu berukir mengubah peta jalur niaga kuno.",
            }
        ],
        voice_id="arnold",
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
        create_scene_stubs=True,
    )
    bdir = Path(created["batch_dir"])
    assert (bdir / "planning" / "STORY_BIBLE.md").read_text(encoding="utf-8").find("Living History") >= 0
    scene_stub = tmp_path / "kit" / "src" / "videos" / "batch_lh_preview_test" / "part_01" / "Ep990JejakPrasastiScene.tsx"
    assert scene_stub.is_file()
    stub_txt = scene_stub.read_text(encoding="utf-8")
    assert "LivingHistoryShell" in stub_txt
    assert "LivingHistoryTimelineStage" in stub_txt
    assert "../../../lib/livingHistoryWorld" in stub_txt
    assert "EditorialPostStack" not in stub_txt
    assert "boxGeometry" not in stub_txt

    # Verify pipeline/timeline.py preserves Living History plate & depth metadata into timeline.json
    from pipeline.timeline import build_episode_timeline
    shots_mf = {
        "schema_version": "2.0.0",
        "content_id": "ep990_jejak_prasasti",
        "fps": 30,
        "duration_seconds": 3.0,
        "duration_frames": 90,
        "shots": [
            {
                "shot_id": "S01",
                "label": "Wide Temple",
                "shot_type": "establishing_wide",
                "start_time": 0.0,
                "end_time": 3.0,
                "start_frame": 0,
                "end_frame": 90,
                "lighting_preset": "golden_heritage",
                "camera_move": "slow_push_in",
                "visual_plate_path": "living_history_preview/shot1_wide_plate.png",
                "depth_plate_path": "living_history_preview/shot1_wide_depth.png",
                "depth_relief": 0.68,
                "living_history_fx": {"sunBeamOpacity": 0.14, "dustCount": 20},
            }
        ],
    }
    wm_min = {
        "schema_version": "1.0.0",
        "content_id": "ep990_jejak_prasasti",
        "fps": 30,
        "rounding_policy": "Math.round(seconds * fps)",
        "narrator_id": "narrator_main",
        "language": "id-ID",
        "audio_source": "narration_raw.wav",
        "alignment_method": "mock_aligned",
        "duration_seconds": 1.6,
        "duration_frames": 48,
        "words": [
            {
                "index": 0,
                "word": "Prasasti",
                "start": 0.0,
                "end": 0.8,
                "start_time": 0.0,
                "end_time": 0.8,
                "start_frame": 0,
                "end_frame": 24,
                "duration": 0.8,
                "narrator_id": "narrator_main",
                "alignment_status": "verified",
                "confidence": 1.0,
            },
            {
                "index": 1,
                "word": "batu",
                "start": 0.85,
                "end": 1.6,
                "start_time": 0.85,
                "end_time": 1.6,
                "start_frame": frame_at(0.85, 30),
                "end_frame": frame_at(1.6, 30),
                "duration": 0.75,
                "narrator_id": "narrator_main",
                "alignment_status": "verified",
                "confidence": 1.0,
            },
        ],
    }
    tl = build_episode_timeline(
        content_id="ep990_jejak_prasasti",
        shots_manifest=shots_mf,
        words_manifest=wm_min,
        cue_sheet={"duration_seconds": 3.0, "sfx_cues": [], "foley_cues": [], "silence_drops": []},
        fps=30,
    )
    assert tl["validation"]["valid"] is True, tl["validation"]
    assert tl["shots"][0]["visual_plate_path"] == "living_history_preview/shot1_wide_plate.png"
    assert tl["shots"][0]["depth_plate_path"] == "living_history_preview/shot1_wide_depth.png"
    assert tl["shots"][0]["depth_relief"] == 0.68
    assert tl["shots"][0]["living_history_fx"]["sunBeamOpacity"] == 0.14

    # BGM preset mapping reuses existing phone-audible DSP presets
    bgm_fh = select_bgm_preset_for_story("forgotten_history", episode_seed=1)
    bgm_hr = select_bgm_preset_for_story("history_revisited", episode_seed=1)
    assert bgm_fh["preset"] == "score_folklore_mystic"
    assert bgm_hr["preset"] == "score_documentary_tension"

    # Storyboard uses smooth Living History lighting & non-whip camera moves
    words = [
        {"index": 0, "word": "Prasasti", "start_time": 0.0, "end_time": 0.8, "start_frame": 0, "end_frame": frame_at(0.8, 30)},
        {"index": 1, "word": "batu", "start_time": 0.85, "end_time": 1.6, "start_frame": frame_at(0.85, 30), "end_frame": frame_at(1.6, 30)},
    ]
    sb = build_audio_driven_storyboard(
        {"words": words, "duration_seconds": 1.8},
        content_id="ep990_jejak_prasasti",
        story_type="forgotten_history",
        video_duration_s=3.0,
    )
    assert sb["shots"][0]["lighting_preset"] == "golden_heritage"
    assert not any("whip" in s["camera_move"] for s in sb["shots"])

    # Packager generates historical hashtags & reconstruction disclosure
    mf = json.loads((bdir / "batch_manifest.json").read_text(encoding="utf-8"))
    ep_entry = mf["episodes"]["ep990_jejak_prasasti"]
    meta = _auto_build_episode_metadata(
        manifest=mf,
        ep_entry=ep_entry,
        episode_number=1,
        total_episodes=1,
    )
    assert "#LivingHistory" in meta["hashtags"]
    assert "ilustrasi rekonstruksi" in meta["description"].lower()
