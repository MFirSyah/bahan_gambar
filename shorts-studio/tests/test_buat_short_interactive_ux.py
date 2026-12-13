"""Offline interactive UX simulation tests for `/buat-short` native `ask_question` flow.

Verifies all 8 mandatory flows (100% offline — 0 live TTS calls, 0 video renders,
0 real batch creations, 0 mutations to EP001/EP002/registry/quota ledger):
  1. Pilih ide sendiri (+ direct typing in built-in UI `Other` box).
  2. Pilih rekomendasi (+ 3 niche selector via `ask_question`).
  3. Setujui konsep (no batch created before story approval & confirmation).
  4. Minta revisi & ganti cerita (retains prior choices without re-asking).
  5. Pilih 1, 3, 6, 9, dan Custom (including invalid Custom rejection).
  6. Pilih multipart (manual selection, outline expansion, and inline "6 part" detection).
  7. Pastikan pilihan sebelumnya tidak pernah ditanyakan ulang.
  8. Pastikan setelah konfirmasi batch, tidak ada approval per episode (plus cancel gate).
  + Strict validation of EVERY JSON `ask_question` block inside `SKILL.md`.
"""

from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SKILL_MD = ROOT / ".agents" / "skills" / "buat-short" / "SKILL.md"
UX_FLOW_PY = ROOT / ".agents" / "skills" / "buat-short" / "scripts" / "ux_flow.py"

_spec = importlib.util.spec_from_file_location("buat_short_ux_flow", str(UX_FLOW_PY))
assert _spec and _spec.loader
ux = importlib.util.module_from_spec(_spec)
sys.modules["buat_short_ux_flow"] = ux
_spec.loader.exec_module(ux)

MOCK_QUOTA = {
    "rpd_used_today_pt": 4,
    "requests_succeeded": 3,
    "requests_failed": 1,
    "rpd_remaining_today_pt": 6,
    "rpd_remaining_usable_today_pt": 5,
    "reset_at_pt": "2026-12-07T00:00:00-08:00",
}


def test_ux_0_skill_md_json_blocks_match_actual_ask_question_schema() -> None:
    text = SKILL_MD.read_text(encoding="utf-8")

    # Ordered sections check
    i_pre = text.index("## PRA-LANGKAH")
    i_l1 = text.index("## LANGKAH 1 — Mulai Cerita")
    i_l2 = text.index("## LANGKAH 2 — Persetujuan Cerita")
    i_l3 = text.index("## LANGKAH 3 — Pilihan Batch")
    i_l4 = text.index("## LANGKAH 4 — Konfirmasi Produksi")
    i_auto = text.index("## EKSEKUSI OTOMATIS")
    assert i_pre < i_l1 < i_l2 < i_l3 < i_l4 < i_auto

    # Extract EVERY fenced ```json block from SKILL.md and validate strictly against ask_question schema
    blocks = re.findall(r"```json\s*(\{.*?\})\s*```", text, flags=re.DOTALL)
    assert len(blocks) >= 7, f"Expected >= 7 ask_question JSON blocks in SKILL.md, found {len(blocks)}"
    for idx, blk in enumerate(blocks):
        parsed = json.loads(blk)
        errs = ux.validate_ask_question_payload(parsed)
        assert errs == [], f"SKILL.md JSON block #{idx + 1} invalid: {errs}"

    # Verify old automatic category-to-voice mappings are NOT present for new batches
    assert "→ `callum`" not in text
    assert "→ `sarah`" not in text
    assert "→ `liam`" not in text
    assert ux.VOICE_QUESTION_TEXT in text
    assert "Laura" in text and "Arnold" in text

    # Verify schema validator rejects invented fields, numbered options, explicit "Other"
    assert ux.validate_ask_question_payload(
        {"questions": [{"question": "Q?", "options": ["A", "B"], "placeholder": "nope"}]}
    )
    assert ux.validate_ask_question_payload(
        {"questions": [{"question": "Q?", "options": ["1. A", "2. B"]}]}
    )
    assert ux.validate_ask_question_payload(
        {"questions": [{"question": "Q?", "options": ["A", "Other"]}]}
    )
    assert ux.validate_ask_question_payload(
        {"questions": [{"question": "Q?", "options": ["A", "(Recommended) B"]}]}
    )

    # Verify canonical CLI check exits 0
    proc = subprocess.run(
        [sys.executable, str(UX_FLOW_PY), "--validate-schemas"],
        capture_output=True,
        text=True,
    )
    assert proc.returncode == 0, proc.stderr
    assert json.loads(proc.stdout)["all_valid"] is True

    # Verify validate-skills.py passes with 0 errors
    vs = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate-skills.py")],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert vs.returncode == 0, f"{vs.stdout}\n{vs.stderr}"


def test_ux_1_choose_own_idea_flow() -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    step1 = s.next_interaction()
    assert step1["step"] == "LANGKAH_1A"
    assert step1["kind"] == "ask_question"
    assert ux.validate_ask_question_payload(step1["payload"]) == []
    opts = step1["payload"]["questions"][0]["options"]
    assert any(ux.OPT_OWN_IDEA in o for o in opts)
    assert any(ux.OPT_RECOMMEND in o for o in opts)

    # Click "Saya punya ide cerita sendiri" -> expects concise single text input
    s.answer_step1_source(opts[0])
    step1b = s.next_interaction()
    assert step1b["step"] == "LANGKAH_1B_OWN_IDEA"
    assert step1b["kind"] == "text_input"

    # User enters story idea
    with pytest.raises(ValueError):
        s.answer_own_idea_text("   ")
    s.answer_own_idea_text("Misteri lift tua di rumah sakit terbengkalai yang berhenti di lantai kosong.")
    assert s.next_interaction()["kind"] == "agent_generate_story"

    # Also test typing story idea directly via built-in UI "Other" box at LANGKAH 1A
    s_other = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s_other.answer_step1_source("Kisah nyata kapal karam tanpa awak di selat utara 3 part")
    assert s_other.story_mode == "own_idea"
    assert s_other.video_count == 3
    assert s_other.batch_type == "multipart"
    assert s_other.niche == "Kisah Nyata Misterius"


def test_ux_2_choose_recommendation_and_niche_flow() -> None:
    for expected_niche in ux.NICHES:
        s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
        st1 = s.next_interaction()
        assert st1["step"] == "LANGKAH_1A"
        s.answer_step1_source(ux.OPT_RECOMMEND)

        st1b = s.next_interaction()
        assert st1b["step"] == "LANGKAH_1B_NICHE"
        assert st1b["kind"] == "ask_question"
        assert ux.validate_ask_question_payload(st1b["payload"]) == []
        niche_opts = [re.sub(r"^\(Recommended\)\s*", "", o) for o in st1b["payload"]["questions"][0]["options"]]
        assert set(niche_opts) == set(ux.NICHES)

        s.answer_step1_niche(expected_niche)
        assert s.niche == expected_niche
        assert s.next_interaction()["kind"] == "agent_generate_story"


def test_ux_3_approve_concept_no_premature_batch_creation() -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s.answer_step1_source(ux.OPT_RECOMMEND)
    s.answer_step1_niche("Horor & Misteri Psikologis")
    s.set_story_draft(title="Mercusuar Selatan", recommended_format="multipart", outline_parts=6)

    # Before approval, batch CANNOT be created and TTS CANNOT be dispatched
    assert s.can_create_batch() is False
    assert s.can_dispatch_tts() is False

    st2 = s.next_interaction()
    assert st2["step"] == "LANGKAH_2"
    assert st2["kind"] == "ask_question"
    assert st2["batch_created"] is False
    assert ux.validate_ask_question_payload(st2["payload"]) == []
    labels = [re.sub(r"^\(Recommended\)\s*", "", o) for o in st2["payload"]["questions"][0]["options"]]
    assert labels == [ux.OPT_APPROVE_STORY, ux.OPT_REVISE_STORY, ux.OPT_CHANGE_STORY]

    s.answer_step2_approval("(Recommended) Setujui cerita")
    assert s.story_approved is True
    # Still cannot dispatch live TTS before Step 4 confirmation!
    assert s.can_dispatch_tts() is False


def test_ux_4_request_revision_and_change_story_preserve_prior_choices() -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short rekomendasikan folklore 6 part")
    assert s.story_mode == "recommend"
    assert s.niche == "Urban Legend & Folklore"
    assert s.video_count == 6
    assert s.batch_type == "multipart"

    s.set_story_draft(title="Jembatan Kabut", recommended_format="multipart", outline_parts=6)
    st2 = s.next_interaction()
    assert st2["step"] == "LANGKAH_2"

    # Request revision
    s.answer_step2_approval(ux.OPT_REVISE_STORY)
    st_rev = s.next_interaction()
    assert st_rev["step"] == "LANGKAH_2_REVISION_TEXT"
    assert st_rev["kind"] == "text_input"
    assert s.can_create_batch() is False

    with pytest.raises(ValueError):
        s.answer_revision_text("")
    s.answer_revision_text("Buat twist Part 6 lebih psikologis dan tanpa penampakan langsung.")
    assert s.next_interaction()["kind"] == "agent_generate_story"

    # Re-submit revised draft -> all prior choices preserved!
    s.set_story_draft(title="Jembatan Kabut (Revisi)", recommended_format="multipart", outline_parts=6)
    assert s.niche == "Urban Legend & Folklore"
    assert s.video_count == 6
    assert s.batch_type == "multipart"

    # Change story -> rejects draft, STILL preserves niche, count & batch type without re-asking!
    st2_b = s.next_interaction()
    assert st2_b["step"] == "LANGKAH_2"
    s.answer_step2_approval(ux.OPT_CHANGE_STORY)
    assert "Jembatan Kabut (Revisi)" in s.rejected_titles
    assert s.next_interaction()["kind"] == "agent_generate_story"
    assert "step1_niche" not in s.question_history
    assert "step1_story_source" not in s.question_history

    # Approve new story -> skips count/type (6 part preserved), asks explicit voice ONCE (Laura/Arnold)
    s.set_story_draft(title="Sumur Lonceng Tua", recommended_format="multipart", outline_parts=6)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)
    st_voice = s.next_interaction(local_quota_snapshot=MOCK_QUOTA)
    assert st_voice["step"] == "LANGKAH_3_VOICE"
    assert "step3_count_and_type" not in s.question_history
    s.answer_step3_voice(ux.OPT_VOICE_LAURA)
    st4 = s.next_interaction(local_quota_snapshot=MOCK_QUOTA)
    assert st4["step"] == "LANGKAH_4"
    assert st4["summary"]["tts"]["voice_id"] == "laura"


@pytest.mark.parametrize("label,expected_n", [("1 video", 1), ("3 video", 3), ("6 video", 6), ("9 video", 9)])
def test_ux_5a_batch_preset_counts_1_3_6_9(label: str, expected_n: int) -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s.answer_step1_source(ux.OPT_RECOMMEND)
    s.answer_step1_niche("Horor & Misteri Psikologis")
    s.set_story_draft(title="Ruang Arsip B2", recommended_format="standalone", outline_parts=1)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)

    st3 = s.next_interaction()
    assert st3["step"] == "LANGKAH_3"
    assert st3["kind"] == "ask_question"
    assert len(st3["payload"]["questions"]) == 2
    assert ux.validate_ask_question_payload(st3["payload"]) == []

    s.answer_step3_batch(count_selection=label, type_selection=ux.OPT_STANDALONE)
    assert s.video_count == expected_n
    assert s.batch_type == "standalone"

    # Immediately after count selection, asks explicit batch voice (Laura / Arnold)
    st_voice = s.next_interaction()
    assert st_voice["step"] == "LANGKAH_3_VOICE"
    assert st_voice["kind"] == "ask_question"
    assert st_voice["payload"]["questions"][0]["question"] == ux.VOICE_QUESTION_TEXT
    assert st_voice["payload"]["questions"][0]["options"] == [ux.OPT_VOICE_LAURA, ux.OPT_VOICE_ARNOLD]
    s.answer_step3_voice("Arnold" if expected_n % 2 == 1 else "Laura")

    st4 = s.next_interaction(local_quota_snapshot=MOCK_QUOTA)
    assert st4["step"] == "LANGKAH_4"
    assert st4["summary"]["jumlah_video"] == expected_n


def test_ux_5b_custom_count_valid_and_invalid_inputs() -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s.answer_step1_source(ux.OPT_RECOMMEND)
    s.answer_step1_niche("Kisah Nyata Misterius")
    s.set_story_draft(title="Sinyal Radio 1984", recommended_format="standalone", outline_parts=1)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)

    st3 = s.next_interaction()
    assert st3["step"] == "LANGKAH_3"
    s.answer_step3_batch(count_selection="Custom", type_selection=ux.OPT_STANDALONE)

    st_custom = s.next_interaction()
    assert st_custom["step"] == "LANGKAH_3_CUSTOM_COUNT"
    assert st_custom["kind"] == "text_input"

    # Invalid inputs MUST be rejected
    for bad in ("", " ", "0", "-1", "-5", "10", "12", "2.5", "abc", "enam", True, False):
        with pytest.raises(ValueError):
            s.answer_custom_count(bad)

    # Valid integer 1..9 accepted
    assert s.answer_custom_count("5") == 5
    assert s.video_count == 5
    assert s.awaiting_custom_count is False

    # Selecting Custom "1" auto-forces standalone even if multipart was picked
    s2 = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s2.answer_step3_batch(count_selection="Custom", type_selection=ux.OPT_MULTIPART)
    assert s2.answer_custom_count("1") == 1
    assert s2.batch_type == "standalone"


def test_ux_6_multipart_selection_and_outline_expansion() -> None:
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short")
    s.answer_step1_source(ux.OPT_RECOMMEND)
    s.answer_step1_niche("Horor & Misteri Psikologis")
    # Initially drafted as 1-part concept
    s.set_story_draft(title="Kamar Pendingin 09", recommended_format="multipart", outline_parts=1)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)

    st3 = s.next_interaction()
    assert st3["step"] == "LANGKAH_3"
    s.answer_step3_batch(count_selection="6 video", type_selection=ux.OPT_MULTIPART)
    assert s.video_count == 6 and s.batch_type == "multipart"

    # Immediately asks batch voice selection right after count!
    st_voice = s.next_interaction()
    assert st_voice["step"] == "LANGKAH_3_VOICE"
    conf = s.answer_step3_voice("Laura")
    assert "Seluruh 6 cerita dalam batch ini akan menggunakan Laura." in conf["confirmation_text"]

    # Prompts agent to expand outline to full 6 parts before Step 4 confirmation
    exp = s.next_interaction()
    assert exp["step"] == "EXPAND_MULTIPART_OUTLINE"
    assert exp["target_parts"] == 6

    s.set_story_draft(title="Kamar Pendingin 09", recommended_format="multipart", outline_parts=6)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)

    # Proceeds straight to LANGKAH 4 without re-asking count, batch type, OR voice!
    st4 = s.next_interaction(local_quota_snapshot=MOCK_QUOTA, series_id="kamar_pendingin_09")
    assert st4["step"] == "LANGKAH_4"
    assert st4["summary"]["jenis_produksi"] == "Multipart Series"
    assert st4["summary"]["series_id"] == "kamar_pendingin_09"
    assert st4["summary"]["tts"]["voice_id"] == "laura"
    assert s.question_history.count("step3_count_and_type") == 1
    assert s.question_history.count("step3_voice_selection") == 1


def test_ux_7_no_duplicate_questions_when_user_prefills_answers() -> None:
    # Case A: User writes idea + "6 part" + niche up front
    s = ux.BuatShortUXSession.from_initial_prompt(
        "/buat-short buatkan horor 6 part tentang stasiun kereta terakhir yang berhenti di terowongan tua"
    )
    assert s.story_mode == "own_idea"
    assert s.niche == "Horor & Misteri Psikologis"
    assert s.video_count == 6
    assert s.batch_type == "multipart"

    assert s.next_interaction()["kind"] == "agent_generate_story"
    s.set_story_draft(title="Terowongan Kereta Terakhir", recommended_format="multipart", outline_parts=6)
    assert s.next_interaction()["step"] == "LANGKAH_2"
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)
    assert s.next_interaction()["step"] == "LANGKAH_3_VOICE"
    s.answer_step3_voice("arnold")
    assert s.next_interaction(local_quota_snapshot=MOCK_QUOTA)["step"] == "LANGKAH_4"

    # Only LANGKAH 2, explicit batch voice (3B), & LANGKAH 4 were asked (0 redundant questions!)
    assert s.question_history == [
        "step2_story_approval",
        "step3_voice_selection",
        "step4_production_confirmation",
    ]

    # Case B: User writes count ("6 video") without batch type -> ONLY batch type is asked at Step 3
    s_type = ux.BuatShortUXSession.from_initial_prompt("/buat-short rekomendasikan horor 6 video")
    s_type.set_story_draft(title="Antologi Malam", recommended_format="standalone", outline_parts=1)
    s_type.answer_step2_approval(ux.OPT_APPROVE_STORY)
    st3_only_type = s_type.next_interaction()
    assert st3_only_type["step"] == "LANGKAH_3"
    assert len(st3_only_type["payload"]["questions"]) == 1
    assert "jenis produksi" in st3_only_type["payload"]["questions"][0]["question"].casefold()

    # Case C: User writes "serial multipart" without count -> ONLY count is asked at Step 3
    s_cnt = ux.BuatShortUXSession.from_initial_prompt("/buat-short rekomendasikan horor serial multipart")
    s_cnt.set_story_draft(title="Lorong Lama", recommended_format="multipart", outline_parts=3)
    s_cnt.answer_step2_approval(ux.OPT_APPROVE_STORY)
    st3_only_cnt = s_cnt.next_interaction()
    assert st3_only_cnt["step"] == "LANGKAH_3"
    assert len(st3_only_cnt["payload"]["questions"]) == 1
    assert "jumlah video" in st3_only_cnt["payload"]["questions"][0]["question"].casefold()


def test_ux_8_step4_confirmation_disclaimer_cancel_and_zero_per_episode_approval() -> None:
    # Branch A: Confirm production -> single checkpoint -> auto-execute with ZERO per-episode approval
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short buatkan horor 6 part tentang jam menara tua")
    s.set_story_draft(title="Jam Menara Tua", recommended_format="multipart", outline_parts=6)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)
    assert s.next_interaction()["step"] == "LANGKAH_3_VOICE"
    # Cannot confirm production before choosing a voice!
    with pytest.raises(ValueError):
        s.answer_step4_confirmation(ux.OPT_CONFIRM_PROD)
    s.answer_step3_voice(ux.OPT_VOICE_LAURA)

    st4 = s.next_interaction(
        local_quota_snapshot=MOCK_QUOTA,
        cache_hits=1,
        existing_wavs=0,
        cache_total_entries=3,
        series_id="jam_menara_tua",
    )
    assert st4["step"] == "LANGKAH_4"
    assert st4["kind"] == "ask_question"
    assert ux.validate_ask_question_payload(st4["payload"]) == []

    # Verify summary fields, explicit voice confirmation, & non-provider GP disclaimer
    summary = st4["summary"]
    assert summary["judul_cerita"] == "Jam Menara Tua"
    assert summary["jumlah_video"] == 6
    assert summary["jenis_produksi"] == "Multipart Series"
    assert summary["tts"] == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Laura",
        "voice_id": "laura",
    }
    assert "Seluruh 6 cerita dalam batch ini akan menggunakan Laura." in summary["konfirmasi_voice"]
    assert "60–80 detik" in summary["durasi_target"]
    assert summary["kebutuhan_tts"]["provider"] == "geraikita"
    assert summary["kebutuhan_tts"]["model"] == "elevenlabs-tts"
    assert summary["kebutuhan_tts"]["voice_id"] == "laura"
    assert summary["kebutuhan_tts"]["estimated_live_requests_needed"] == 5
    assert summary["kebutuhan_tts"]["estimated_gp_uncached"] == 500
    assert summary["kebutuhan_tts"]["actual_gp_charged"] is None
    assert summary["kebutuhan_tts"]["cache_hit_count"] == 1
    assert summary["cache_dan_ledger_lokal"]["is_confirmed_provider_quota"] is False
    assert "X-Geraikita-GP-Charged" in summary["pemeriksaan_kuota_pengguna"]["disclaimer"]

    opts = [re.sub(r"^\(Recommended\)\s*", "", o) for o in st4["payload"]["questions"][0]["options"]]
    assert opts == [ux.OPT_CONFIRM_PROD, ux.OPT_CANCEL_PROD]

    s.answer_step4_confirmation(st4["payload"]["questions"][0]["options"][0])
    assert s.can_create_batch() is True

    auto = s.next_interaction()
    assert auto["kind"] == "auto_execute"
    assert auto["per_episode_approval_required"] is False
    assert auto["per_episode_tts_auth_required"] is False
    assert auto["per_episode_voice_selection_required"] is False
    assert auto["tts"]["voice_id"] == "laura"
    assert auto["max_parallel_renders"] == 1
    assert auto["phases"] == [
        "BUILD_ALL_FIRST",
        "VALIDATE_ALL",
        "SEQUENTIAL_RENDER_QUEUE",
        "AUTO_QA",
        "FINAL_REPORT",
    ]
    assert s.can_dispatch_tts() is True

    # Calling next_interaction() again never spawns per-episode ask_question prompts!
    for _ in range(6):
        nxt = s.next_interaction()
        assert nxt["kind"] == "auto_execute"
        assert nxt["kind"] != "ask_question"

    # Branch B: Cancel/postpone -> stops cleanly with ZERO batch/TTS permission
    s_cancel = ux.BuatShortUXSession.from_initial_prompt("/buat-short buatkan horor 3 part tentang sumur tua")
    s_cancel.set_story_draft(title="Sumur Tua", recommended_format="multipart", outline_parts=3)
    s_cancel.answer_step2_approval(ux.OPT_APPROVE_STORY)
    assert s_cancel.next_interaction()["step"] == "LANGKAH_3_VOICE"
    s_cancel.answer_step3_voice("Arnold")
    s_cancel.next_interaction(local_quota_snapshot=MOCK_QUOTA)
    s_cancel.answer_step4_confirmation(ux.OPT_CANCEL_PROD)
    assert s_cancel.can_create_batch() is False
    assert s_cancel.can_dispatch_tts() is False
    stop = s_cancel.next_interaction()
    assert stop["kind"] == "stop" and stop["step"] == "CANCELLED"
