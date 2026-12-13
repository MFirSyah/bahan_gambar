"""100% Offline automated tests for Batch-Level Voice-Over Selection (Laura / Adam).

Zero live HTTP requests, zero GP consumed, zero mutation of production files.
Covers Section 8 mandatory requirements:
  A. Voice selection (Laura, Adam, empty rejected, disallowed rejected, manifest persistence)
  B. Batch consistency (6x Laura, 3x Adam, Fiction/Folklore/True Story all use batch voice,
     mixed-category standalone batch, multi-chunk identical voice, mixing rejected)
  C. Resume & recovery (manifest voice preserved, no re-prompt on valid manifest,
     stale render recovery preserves voice, legacy batch untouched, partial TTS blocks change)
  D. Cache isolation (Laura != Adam, legacy callum/sarah/liam & Gemini never reused,
     legacy cache entries preserved)
  E. End-to-end mocked regression (build-all -> validate-batch -> render-queue -> SIAP_UPLOAD + CLI)
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.config import EpisodeConfig
from pipeline.manifest import (
    ManifestStateError,
    assert_batch_voice_unchanged,
    get_batch_tts_config,
    has_partial_or_complete_tts,
    load_manifest,
    needs_batch_voice_selection,
    save_manifest,
    set_batch_tts_voice,
    transition_episode_state,
)
from pipeline.orchestrator import (
    BatchOrchestratorError,
    authorize_batch_tts,
    build_all_episodes,
    build_single_episode,
    create_batch,
    get_resume_voice_state,
    run_automated_batch,
    run_render_queue,
    tts_preflight,
    validate_batch,
)
from pipeline.render_queue import reconcile_stale_rendering_episode
from tts.aligner import RawAlignedToken
from tts.cache import CacheKeyInput, TTSAudioCache
from tts.errors import TTSConfigError
from tts.geraikita import (
    GERAIKITA_ENDPOINT,
    GERAIKITA_MODEL,
    PROTECTED_LEGACY_BATCH_EPISODES,
    VOICE_OPTIONS,
    GeraiKitaBatchAuthorization,
    GeraiKitaCacheKey,
    GeraiKitaChunkCache,
    GeraiKitaHTTPResponse,
    GeraiKitaTTSClient,
    build_manifest_tts_metadata,
    compute_narration_sha256,
    estimate_geraikita_batch_cost,
)
from tts.wav_utils import make_synthetic_tone_wav

_UX_PATH = ROOT / ".agents" / "skills" / "buat-short" / "scripts" / "ux_flow.py"
_ux_spec = importlib.util.spec_from_file_location("buat_short_ux_flow_bvs", str(_UX_PATH))
assert _ux_spec and _ux_spec.loader
ux = importlib.util.module_from_spec(_ux_spec)
sys.modules["buat_short_ux_flow_bvs"] = ux
_ux_spec.loader.exec_module(ux)


def _seed_legacy_qa_passed(batches_root: Path) -> None:
    """Seed all 9 legacy protected episodes as QA_PASSED in tmp_path to unlock GeraiKita gate."""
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


def _make_mp3(tmp_path: Path, name: str, freq: float = 440.0, dur: float = 1.6) -> bytes:
    wav_p = tmp_path / f"{name}.wav"
    mp3_p = tmp_path / f"{name}.mp3"
    wav_p.write_bytes(make_synthetic_tone_wav(duration_seconds=dur, frequency_hz=freq, sample_rate=24000))
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(wav_p), "-codec:a", "libmp3lame", "-b:a", "64k", str(mp3_p)],
        check=True,
    )
    return mp3_p.read_bytes()


def _fake_transcribe_factory(ordered_texts: list[str] | dict[str, str]):
    texts = list(ordered_texts.values()) if isinstance(ordered_texts, dict) else list(ordered_texts)
    idx_box = {"i": 0}

    def _transcribe(samples: Any, sr: int, language: str = "id") -> list[RawAlignedToken]:
        _ = samples, sr, language
        raw_txt = texts[min(idx_box["i"], len(texts) - 1)] if texts else "Malam sepi."
        idx_box["i"] += 1
        words = [w.strip(".,!?\"'“”") for w in raw_txt.split() if w.strip(".,!?\"'“”")]
        out: list[RawAlignedToken] = []
        step = 0.14
        t = 0.05
        for w in words:
            out.append(RawAlignedToken(word=w, start=round(t, 4), end=round(t + step * 0.8, 4), probability=0.98))
            t += step
        return out

    return _transcribe


def _fake_subtitle_export(ep: EpisodeConfig) -> dict[str, Any]:
    sdir = Path(ep.subtitles_dir)
    sdir.mkdir(parents=True, exist_ok=True)
    (sdir / f"{ep.episode_id}.srt").write_text("1\n00:00:00,000 --> 00:00:00,300\nTes\n", encoding="utf-8")
    (sdir / f"{ep.episode_id}.vtt").write_text("WEBVTT\n\n00:00:00.000 --> 00:00:00.300\nTes\n", encoding="utf-8")
    audit = {"passed": True, "background_mode": "none", "safe_zone_clip_errors": 0, "drift_ok": True}
    Path(ep.subtitle_audit_path).write_text(json.dumps(audit), encoding="utf-8")
    return audit


def _fake_register_comp(ep: EpisodeConfig, frames: int) -> dict[str, Any]:
    return {"ok": True, "id": ep.composition_id, "durationInFrames": frames}


def _fake_renderer(ep: EpisodeConfig) -> dict[str, Any]:
    out_mp4 = Path(ep.output_mp4_path)
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    out_mp4.write_bytes(b"\x00\x00\x00\x18ftypmp42" + ep.episode_id.encode("utf-8") * 40)
    return {"render_time_seconds": 0.05}


def _fake_qa(ep: EpisodeConfig, expected_duration_s: float | None) -> dict[str, Any]:
    out_mp4 = Path(ep.output_mp4_path)
    size_b = out_mp4.stat().st_size if out_mp4.is_file() else 0
    return {
        "passed": True,
        "format_duration_s": expected_duration_s or 1.6,
        "video": {"codec": "h264", "width": 1080, "height": 1920, "fps": 30},
        "audio": {"codec": "aac", "sample_rate": 48000, "channels": 2},
        "size_bytes": size_b,
        "size_mb": round(size_b / (1024 * 1024), 4),
    }


def _make_episodes_spec(items: list[tuple[str, str, str, str]]) -> list[dict[str, Any]]:
    """Build episode spec dicts from `(ep_id, title, story_type, transcript)`."""
    niche_map = {
        "fiction": "Horor & Misteri Psikologis",
        "folklore": "Urban Legend & Folklore",
        "true_story": "Kisah Nyata Misterius",
    }
    return [
        {
            "episode_id": eid,
            "title": title,
            "niche": niche_map[stype],
            "story_type": stype,
            "hook": transcript.split(".")[0] + ".",
            "premise": transcript,
            "tts_transcript": transcript,
        }
        for eid, title, stype, transcript in items
    ]


# ---------------------------------------------------------------------------
# A. Voice Selection Tests
# ---------------------------------------------------------------------------


def test_a1_a2_user_can_select_laura_or_arnold_with_confirmation() -> None:
    assert list(VOICE_OPTIONS.keys()) == ["laura", "arnold"]
    q_payload = ux.build_step3_voice_question()
    assert q_payload["questions"][0]["question"] == "Pilih voice-over untuk seluruh batch produksi ini."
    opts = q_payload["questions"][0]["options"]
    assert len(opts) == 2
    assert not any(o.startswith("(Recommended)") for o in opts), "Must NOT imply silent default voice"

    for raw_choice, exp_id, exp_name in (
        ("Laura", "laura", "Laura"),
        ("laura", "laura", "Laura"),
        (ux.OPT_VOICE_LAURA, "laura", "Laura"),
        ("Arnold", "arnold", "Arnold"),
        ("arnold", "arnold", "Arnold"),
        (ux.OPT_VOICE_ARNOLD, "arnold", "Arnold"),
    ):
        s = ux.BuatShortUXSession.from_initial_prompt("/buat-short rekomendasikan horor")
        s.set_story_draft(title="Lorong Gelap", recommended_format="standalone", outline_parts=1)
        s.answer_step2_approval(ux.OPT_APPROVE_STORY)
        st3 = s.next_interaction()
        assert st3["step"] == "LANGKAH_3"
        s.answer_step3_batch(count_selection="6 video", type_selection=ux.OPT_STANDALONE)
        st_v = s.next_interaction()
        assert st_v["step"] == "LANGKAH_3_VOICE"
        conf = s.answer_step3_voice(raw_choice)
        assert conf["tts"] == {
            "provider": "geraikita",
            "model": "elevenlabs-tts",
            "voice_name": exp_name,
            "voice_id": exp_id,
        }
        assert f"Seluruh 6 cerita dalam batch ini akan menggunakan {exp_name}." in conf["confirmation_text"]
        assert f"Voice ID: {exp_id}" in conf["confirmation_text"]
        assert "Provider: GeraiKita" in conf["confirmation_text"]
        assert "Model: elevenlabs-tts" in conf["confirmation_text"]


def test_a3_empty_voice_choice_blocks_production(tmp_path: Path) -> None:
    # UX session blocks production without voice
    s = ux.BuatShortUXSession.from_initial_prompt("/buat-short buatkan horor tentang rumah Arnold 3 part")
    # Character name "Arnold" inside story idea must NEVER auto-select voice!
    assert s.voice_id is None
    s.set_story_draft(title="Rumah Arnold", recommended_format="multipart", outline_parts=3)
    s.answer_step2_approval(ux.OPT_APPROVE_STORY)
    assert s.next_interaction()["step"] == "LANGKAH_3_VOICE"
    for empty in ("", "   ", None):
        with pytest.raises(ValueError):
            s.answer_step3_voice(empty)
    with pytest.raises(ValueError):
        s.answer_step4_confirmation(ux.OPT_CONFIRM_PROD)
    assert s.can_create_batch() is False
    assert s.can_dispatch_tts() is False

    # Orchestrator create_batch rejects missing/empty voice_id when GeraiKita gate is unlocked
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    eps = _make_episodes_spec([("ep012_a", "Judul A", "fiction", "Lampu lorong padam pelan.")])
    for missing in (None, "", "   "):
        with pytest.raises(BatchOrchestratorError, match="voice"):
            create_batch(
                batch_id="batch_missing_voice",
                batch_type="standalone",
                niche="Horor & Misteri Psikologis",
                story_type="fiction",
                episodes=eps,
                voice_id=missing,
                batches_root=broot,
                kit_root=tmp_path / "kit",
                temp_root=tmp_path / "tmp",
            )


def test_a4_disallowed_voice_ids_rejected(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    eps = _make_episodes_spec([("ep012_b", "Judul B", "fiction", "Pintu itu berderit pelan.")])
    for bad in ("adam", "callum", "sarah", "liam", "bian", "ahmad", "will", "roger", "Charon", "random"):
        with pytest.raises(ValueError):
            ux.parse_voice_selection(bad)
        with pytest.raises(BatchOrchestratorError):
            create_batch(
                batch_id=f"batch_bad_{bad.lower()}",
                batch_type="standalone",
                niche="Horor & Misteri Psikologis",
                story_type="fiction",
                episodes=eps,
                voice_id=bad,
                batches_root=broot,
                kit_root=tmp_path / "kit",
                temp_root=tmp_path / "tmp",
            )


def test_a5_voice_persisted_to_batch_manifest_exact_schema(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    eps = _make_episodes_spec([("ep012_c", "Judul C", "folklore", "Di ujung desa berdiri pohon tua.")])
    created = create_batch(
        batch_id="batch_persist_laura",
        batch_type="standalone",
        niche="Urban Legend & Folklore",
        story_type="folklore",
        episodes=eps,
        voice_id="Laura",
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
    )
    mf, _ = load_manifest(created["batch_dir"])
    assert mf["tts"] == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Laura",
        "voice_id": "laura",
    }
    assert mf["tts_provider_policy"]["resolved_voice"] == "laura"
    assert mf["tts_provider_policy"]["automatic_category_mapping_enabled"] is False
    # Existing standard manifest keys remain intact
    for k in ("schema_version", "batch_id", "batch_type", "episode_order", "render_config", "packaging", "episodes"):
        assert k in mf


# ---------------------------------------------------------------------------
# B. Batch Consistency Tests
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(("chosen_voice", "exp_name", "ep_count"), [("laura", "Laura", 6), ("arnold", "Arnold", 3)])
def test_b1_b2_all_episodes_in_batch_use_selected_voice(
    tmp_path: Path, chosen_voice: str, exp_name: str, ep_count: int
) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    items = [
        (f"ep_{chosen_voice}_{i:02d}", f"Cerita {i}", "fiction", f"Malam ke {i} lorong radio sepi.")
        for i in range(1, ep_count + 1)
    ]
    created = create_batch(
        batch_id=f"batch_all_{chosen_voice}",
        batch_type="multipart",
        niche="Horor & Misteri Psikologis",
        story_type="fiction",
        series_title=f"Seri {exp_name}",
        episodes=_make_episodes_spec(items),
        voice_id=chosen_voice,
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
    )
    bdir = Path(created["batch_dir"])
    mf, _ = load_manifest(bdir)
    assert mf["tts"]["voice_id"] == chosen_voice
    assert mf["tts"]["voice_name"] == exp_name
    for eid in mf["episode_order"]:
        ec = EpisodeConfig.load(mf["episodes"][eid]["episode_config_path"])
        vd = json.loads(Path(ec.voice_direction_path).read_text(encoding="utf-8"))
        assert vd["provider"] == "geraikita"
        assert vd["model_id"] == "elevenlabs-tts"
        assert vd["voice_id"] == chosen_voice

    preflight = tts_preflight(bdir, cache_dir=tmp_path / "cache")
    assert preflight["voice_id"] == chosen_voice
    assert len(preflight["episodes"]) == ep_count
    assert all(e["voice_id"] == chosen_voice for e in preflight["episodes"])
    assert preflight["estimated_gp_total_uncached"] == ep_count * 100


@pytest.mark.parametrize("batch_voice", ["laura", "arnold"])
def test_b3_b4_b5_fiction_folklore_true_story_all_follow_batch_voice(tmp_path: Path, batch_voice: str) -> None:
    """No Callum for fiction, no Sarah for folklore, no Liam for true_story — all follow batch voice."""
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    items = [
        (f"ep_fic_{batch_voice}", "Kamar Sepi", "fiction", "Lampu lorong padam tepat tengah malam."),
        (f"ep_flk_{batch_voice}", "Pohon Desa", "folklore", "Konon pohon tua itu memanggil warga."),
        (f"ep_trs_{batch_voice}", "Mercusuar Tua", "true_story", "Desember seribu sembilan ratus menara kosong."),
    ]
    created = create_batch(
        batch_id=f"batch_mixed_cat_{batch_voice}",
        batch_type="standalone",
        niche="Horor & Misteri Psikologis",
        story_type="fiction",
        episodes=_make_episodes_spec(items),
        voice_id=batch_voice,
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
    )
    bdir = Path(created["batch_dir"])
    authorize_batch_tts(bdir, cache_dir=tmp_path / "cache")

    mp3_bytes = _make_mp3(tmp_path, f"tone_{batch_voice}")
    sent_payloads: list[dict[str, Any]] = []

    def mock_transport(url: str, headers: dict[str, str], body: bytes, timeout_s: float) -> GeraiKitaHTTPResponse:
        _ = headers, timeout_s
        assert url == GERAIKITA_ENDPOINT
        p = json.loads(body.decode("utf-8"))
        assert set(p.keys()) == {"model", "voice", "input", "response_format"}
        sent_payloads.append(p)
        return GeraiKitaHTTPResponse(200, {"Content-Type": "audio/mpeg", "X-Geraikita-GP-Charged": "100"}, mp3_bytes)

    text_map = {eid: txt for eid, _, _, txt in items}
    b_res = build_all_episodes(
        bdir,
        tts_mode="mock",
        continue_on_error=False,
        cache_dir=tmp_path / "cache",
        geraikita_transport=mock_transport,
        transcribe_fn=_fake_transcribe_factory(text_map),
        subtitle_export_fn=_fake_subtitle_export,
        register_comp_fn=_fake_register_comp,
        use_ffmpeg_audio=False,
        copy_audio_to_public=False,
    )
    assert len(b_res["built"]) == 3 and not b_res["failed"], b_res["failed"]
    assert [p["voice"] for p in sent_payloads] == [batch_voice, batch_voice, batch_voice]
    assert not any(p["voice"] in {"callum", "sarah", "liam"} for p in sent_payloads)

    v_res = validate_batch(bdir)
    assert v_res["valid"] is True, v_res


def test_b6_b7_multichunk_uses_same_voice_and_mixing_blocked(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    long_text = (
        "Di stasiun radio puncak bukit, lampu merah siaran menyala sendiri tepat pukul satu dini hari. " * 22
    ).strip()
    assert len(long_text) > 1800

    # Mixing voice inside create_batch episode spec is forbidden
    with pytest.raises(BatchOrchestratorError, match="mixing"):
        create_batch(
            batch_id="batch_mix_reject",
            batch_type="standalone",
            niche="Horor & Misteri Psikologis",
            story_type="fiction",
            episodes=[
                {"episode_id": "ep_m1", "title": "A", "voice_id": "laura", "tts_transcript": "Halo."},
                {"episode_id": "ep_m2", "title": "B", "voice_id": "arnold", "tts_transcript": "Dunia."},
            ],
            voice_id="laura",
            batches_root=broot,
            kit_root=tmp_path / "kit",
            temp_root=tmp_path / "tmp",
        )

    # Mixing voice inside cost estimator is forbidden
    with pytest.raises(TTSConfigError, match="Voice conflict"):
        estimate_geraikita_batch_cost(
            [{"episode_id": "ep_x", "text": "Tes satu.", "voice_id": "arnold"}],
            batch_voice="laura",
        )

    # Multi-chunk episode sends the exact same voice on ALL chunks
    mp3_bytes = _make_mp3(tmp_path, "chunk_tone", dur=0.2)
    chunk_voices_sent: list[str] = []

    def mock_transport(url: str, headers: dict[str, str], body: bytes, timeout_s: float) -> GeraiKitaHTTPResponse:
        _ = url, headers, timeout_s
        p = json.loads(body.decode("utf-8"))
        chunk_voices_sent.append(p["voice"])
        return GeraiKitaHTTPResponse(200, {"Content-Type": "audio/mpeg", "X-Geraikita-GP-Charged": "100"}, mp3_bytes)

    client = GeraiKitaTTSClient(cache_root=tmp_path / "cache", batches_root=broot, transport=mock_transport)
    auth = GeraiKitaBatchAuthorization(
        batch_id="batch_mc",
        authorized=True,
        authorized_by="pytest",
        authorized_at_utc="2026-12-08T00:00:00Z",
        voice_id="laura",
        voice_name="Laura",
        max_live_requests=5,
        estimated_max_gp=500,
        allowed_episode_ids=["ep_mc_1"],
    )
    out = client.synthesize_episode(
        episode_id="ep_mc_1",
        batch_id="batch_mc",
        manifest_tts=build_manifest_tts_metadata("laura"),
        text=long_text,
        output_wav_path=tmp_path / "mc.wav",
        live=True,
        batch_auth=auth,
        api_key="gk-MOCK-KEY",
    )
    assert out["chunk_count"] >= 3
    assert set(chunk_voices_sent) == {"laura"}
    assert out["chunk_voices"] == ["laura"] * out["chunk_count"]
    assert out["actual_gp_charged"] == out["chunk_count"] * 100

    # Calling synthesize_episode with mismatched voice against manifest_tts or auth raises
    with pytest.raises(TTSConfigError):
        client.synthesize_episode(
            episode_id="ep_mc_1",
            batch_id="batch_mc",
            voice="arnold",
            manifest_tts=build_manifest_tts_metadata("laura"),
            text="Singkat.",
            output_wav_path=tmp_path / "bad.wav",
            live=True,
            batch_auth=auth,
            api_key="gk-MOCK-KEY",
        )


# ---------------------------------------------------------------------------
# C. Resume & Recovery Tests
# ---------------------------------------------------------------------------


def test_c1_c2_c3_c4_c5_resume_recovery_legacy_and_partial_tts(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)

    # C4: Legacy batch without `tts` metadata is NEVER modified or guessed, and rejects voice assignment
    leg_dir = broot / "batch_20261207_flannan_1900"
    leg_raw_before = (leg_dir / "batch_manifest.json").read_text(encoding="utf-8")
    leg_mf, _ = load_manifest(leg_dir)
    assert get_batch_tts_config(leg_mf) is None
    assert needs_batch_voice_selection(leg_mf) is False
    leg_state = get_resume_voice_state(leg_dir)
    assert leg_state["needs_voice_selection"] is False
    assert leg_state["tts"] is None
    with pytest.raises(ManifestStateError):
        assert_batch_voice_unchanged(leg_mf, "laura")
    with pytest.raises(ManifestStateError):
        set_batch_tts_voice(leg_mf, "arnold")
    # UX resume of legacy manifest never asks for voice and never allows overwrite
    ux_leg = ux.BuatShortUXSession.from_existing_manifest(leg_mf)
    assert ux_leg.next_interaction()["step"] == "RESUME_LEGACY_BATCH"
    assert "step3_voice_selection" not in ux_leg.question_history
    with pytest.raises(ValueError):
        ux_leg.answer_step3_voice("laura")
    assert (leg_dir / "batch_manifest.json").read_text(encoding="utf-8") == leg_raw_before

    # Create a 2-episode GeraiKita batch locked to Arnold
    items = [
        ("ep_res_1", "Bagian Satu", "true_story", "Arsip lama dibuka malam itu."),
        ("ep_res_2", "Bagian Dua", "true_story", "Catatan terakhir hilang dari laci."),
    ]
    created = create_batch(
        batch_id="batch_resume_arnold",
        batch_type="multipart",
        niche="Kisah Nyata Misterius",
        story_type="true_story",
        series_title="Arsip Hilang",
        episodes=_make_episodes_spec(items),
        voice_id="arnold",
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
    )
    bdir = Path(created["batch_dir"])

    # Authorizing with a different voice than manifest MUST fail
    with pytest.raises(BatchOrchestratorError, match="locked"):
        authorize_batch_tts(bdir, voice="laura", cache_dir=tmp_path / "cache")
    authorize_batch_tts(bdir, cache_dir=tmp_path / "cache")

    # C1 & C2: Resume retains Arnold and does NOT re-ask voice
    rstate = get_resume_voice_state(bdir)
    assert rstate["needs_voice_selection"] is False
    assert rstate["tts"]["voice_id"] == "arnold"
    mf_loaded, _ = load_manifest(bdir)
    ux_res = ux.BuatShortUXSession.from_existing_manifest(mf_loaded)
    nxt = ux_res.next_interaction()
    assert nxt["step"] == "LANGKAH_4"
    assert "step3_voice_selection" not in ux_res.question_history
    with pytest.raises(ValueError, match="terkunci"):
        ux_res.answer_step3_voice("laura")

    # C5: Build ONLY episode 1 (partial TTS completed) -> attempting to change voice blocked everywhere
    mp3_bytes = _make_mp3(tmp_path, "arnold_part")
    calls: list[str] = []

    def mock_transport(url: str, headers: dict[str, str], body: bytes, timeout_s: float) -> GeraiKitaHTTPResponse:
        _ = url, headers, timeout_s
        calls.append(json.loads(body.decode("utf-8"))["voice"])
        return GeraiKitaHTTPResponse(200, {"Content-Type": "audio/mpeg", "X-Geraikita-GP-Charged": "100"}, mp3_bytes)

    text_map = {eid: txt for eid, _, _, txt in items}
    build_single_episode(
        bdir,
        "ep_res_1",
        tts_mode="mock",
        cache_dir=tmp_path / "cache",
        geraikita_transport=mock_transport,
        transcribe_fn=_fake_transcribe_factory(text_map),
        subtitle_export_fn=_fake_subtitle_export,
        register_comp_fn=_fake_register_comp,
        use_ffmpeg_audio=False,
        copy_audio_to_public=False,
    )
    mf_partial, mf_path = load_manifest(bdir)
    assert has_partial_or_complete_tts(mf_partial) is True
    with pytest.raises(ManifestStateError):
        set_batch_tts_voice(mf_partial, "laura")
    with pytest.raises(BatchOrchestratorError, match="locked"):
        build_single_episode(
            bdir,
            "ep_res_2",
            tts_mode="mock",
            requested_voice_id="laura",
            cache_dir=tmp_path / "cache",
            geraikita_transport=mock_transport,
        )

    # Resume building episode 2 uses Arnold automatically without re-asking
    build_all_episodes(
        bdir,
        tts_mode="mock",
        continue_on_error=False,
        cache_dir=tmp_path / "cache",
        geraikita_transport=mock_transport,
        transcribe_fn=_fake_transcribe_factory(text_map),
        subtitle_export_fn=_fake_subtitle_export,
        register_comp_fn=_fake_register_comp,
        use_ffmpeg_audio=False,
        copy_audio_to_public=False,
    )
    assert calls == ["arnold", "arnold"]
    assert validate_batch(bdir)["valid"] is True

    # C3: Stale render recovery preserves manifest["tts"] identically
    mf_rec, _ = load_manifest(bdir)
    transition_episode_state(mf_rec, "ep_res_1", "RENDERING")
    save_manifest(mf_rec, mf_path)
    ep1_cfg = EpisodeConfig.load(mf_rec["episodes"]["ep_res_1"]["episode_config_path"])
    reconcile_stale_rendering_episode(mf_rec, ep1_cfg, mutate_manifest=True)
    save_manifest(mf_rec, mf_path)
    mf_after_rec, _ = load_manifest(bdir)
    assert mf_after_rec["tts"] == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Arnold",
        "voice_id": "arnold",
    }

    # Resume render queue with mismatched voice is rejected; with None preserves Arnold & finishes
    with pytest.raises(BatchOrchestratorError, match="locked"):
        run_render_queue(bdir, dry_run=True, requested_voice_id="laura")
    rq = run_render_queue(
        bdir,
        renderer_fn=_fake_renderer,
        qa_fn=_fake_qa,
        siap_upload_root=tmp_path / "SIAP_UPLOAD",
    )
    assert rq["all_verified"] is True
    assert rq["packaging_completed"] is True
    mf_final, _ = load_manifest(bdir)
    assert mf_final["tts"]["voice_id"] == "arnold"


# ---------------------------------------------------------------------------
# D. Cache Isolation Tests
# ---------------------------------------------------------------------------


def test_d1_d2_d3_cache_isolation_laura_arnold_legacy_and_gemini(tmp_path: Path) -> None:
    text = "Hanya sebuah bisikan, tepat di dekat telingaku."
    cache_root = tmp_path / "tts_cache"
    narr_hash = compute_narration_sha256(text)

    # Seed legacy Gemini WAV cache
    gem_cache = TTSAudioCache(cache_root)
    gem_key = CacheKeyInput(transcript=text, model="gemini-3.8-flash-tts", voice="Charon")
    gem_wav = make_synthetic_tone_wav(duration_seconds=0.2)
    gem_cache.store(gem_key, gem_wav, source_mode="mock")

    # Seed legacy GeraiKita voice caches (callum, sarah, liam, adam)
    gk_cache = GeraiKitaChunkCache(cache_root)
    legacy_entries: dict[str, tuple[GeraiKitaCacheKey, bytes]] = {}
    for idx, old_v in enumerate(("callum", "sarah", "liam", "adam"), start=1):
        k_old = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice=old_v)
        b_old = _make_mp3(tmp_path, f"old_{old_v}", freq=250.0 + idx * 45.0)
        gk_cache.store(k_old, b_old, gp_charged=100, source_mode="mock")
        legacy_entries[old_v] = (k_old, b_old)

    # Laura and Arnold must MISS all old entries (including callum/sarah/liam/adam)
    k_laura = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice="laura")
    k_arnold = GeraiKitaCacheKey(narration_hash=narr_hash, chunk_index=0, total_chunks=1, chunk_text=text, voice="arnold")
    assert len({k_laura.sha256(), k_arnold.sha256(), *(k.sha256() for k, _ in legacy_entries.values()), gem_key.sha256()}) == 7
    assert gk_cache.lookup(k_laura)["hit"] is False
    assert gk_cache.lookup(k_arnold)["hit"] is False

    # Store Laura -> Arnold must STILL miss
    b_laura = _make_mp3(tmp_path, "new_laura", freq=520.0)
    b_arnold = _make_mp3(tmp_path, "new_arnold", freq=220.0)
    gk_cache.store(k_laura, b_laura, gp_charged=100, source_mode="mock")
    assert gk_cache.lookup(k_laura)["mp3_bytes"] == b_laura
    assert gk_cache.lookup(k_arnold)["hit"] is False

    # Store Arnold -> Laura & Arnold stay distinct
    gk_cache.store(k_arnold, b_arnold, gp_charged=100, source_mode="mock")
    assert gk_cache.lookup(k_laura)["mp3_bytes"] == b_laura
    assert gk_cache.lookup(k_arnold)["mp3_bytes"] == b_arnold
    assert b_laura != b_arnold

    # All old cache entries (callum/sarah/liam/adam + Gemini WAV) remain preserved on disk
    for old_v, (k_old, b_old) in legacy_entries.items():
        lk = gk_cache.lookup(k_old)
        assert lk["hit"] is True and lk["mp3_bytes"] == b_old, f"Legacy cache for {old_v} altered!"
    assert gem_cache.lookup(gem_key).hit is True


# ---------------------------------------------------------------------------
# E. CLI & End-to-End Automated Batch Regression (100% Mocked)
# ---------------------------------------------------------------------------


def test_e_cli_create_preflight_authorize_status_and_validate_tamper(tmp_path: Path) -> None:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    spec_p = tmp_path / "spec.json"
    spec_p.write_text(
        json.dumps(
            {
                "batch_id": "batch_cli_laura",
                "batch_type": "standalone",
                "batch_title": "Uji CLI Laura",
                "niche": "Urban Legend & Folklore",
                "story_type": "folklore",
                "episodes": _make_episodes_spec(
                    [
                        ("ep_cli_1", "Satu", "fiction", "Bunyi ketukan terdengar."),
                        ("ep_cli_2", "Dua", "folklore", "Pohon itu tetap diam."),
                    ]
                ),
            }
        ),
        encoding="utf-8",
    )

    # Without --voice, CLI create-batch fails cleanly with non-zero exit
    fail_p = subprocess.run(
        [sys.executable, "-m", "pipeline", "create-batch", "--spec", str(spec_p), "--batches-root", str(broot)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert fail_p.returncode != 0

    # With --voice laura, succeeds & writes manifest["tts"]
    ok_p = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipeline",
            "create-batch",
            "--spec",
            str(spec_p),
            "--voice",
            "laura",
            "--batches-root",
            str(broot),
            "--kit-root",
            str(tmp_path / "kit"),
        ],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    created = json.loads(ok_p.stdout)
    assert created["tts"] == {
        "provider": "geraikita",
        "model": "elevenlabs-tts",
        "voice_name": "Laura",
        "voice_id": "laura",
    }

    bdir = Path(created["batch_dir"])
    pf_p = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipeline",
            "tts-preflight",
            "--batch-dir",
            str(bdir),
            "--cache-dir",
            str(tmp_path / "cache"),
        ],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    pf = json.loads(pf_p.stdout)
    assert pf["voice_id"] == "laura"
    assert pf["estimated_gp_total_uncached"] == 200
    assert pf["actual_gp_charged_total"] is None

    st_p = subprocess.run(
        [sys.executable, "-m", "pipeline", "status", "--batch-dir", str(bdir)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    st = json.loads(st_p.stdout)
    assert st["tts"]["voice_id"] == "laura"

    # Full run_automated_batch offline regression (build -> validate -> render -> package)
    authorize_batch_tts(bdir, cache_dir=tmp_path / "cache")
    mp3_bytes = _make_mp3(tmp_path, "cli_laura")

    def mock_tp(url: str, headers: dict[str, str], body: bytes, timeout_s: float) -> GeraiKitaHTTPResponse:
        _ = url, headers, timeout_s
        assert json.loads(body.decode("utf-8"))["voice"] == "laura"
        return GeraiKitaHTTPResponse(200, {"Content-Type": "audio/mpeg", "X-Geraikita-GP-Charged": "100"}, mp3_bytes)

    auto = run_automated_batch(
        bdir,
        tts_mode="mock",
        renderer_fn=_fake_renderer,
        qa_fn=_fake_qa,
        siap_upload_root=tmp_path / "SIAP_UPLOAD",
        build_kwargs={
            "cache_dir": tmp_path / "cache",
            "geraikita_transport": mock_tp,
            "transcribe_fn": _fake_transcribe_factory(
                {"ep_cli_1": "Bunyi ketukan terdengar.", "ep_cli_2": "Pohon itu tetap diam."}
            ),
            "subtitle_export_fn": _fake_subtitle_export,
            "register_comp_fn": _fake_register_comp,
            "use_ffmpeg_audio": False,
            "copy_audio_to_public": False,
        },
    )
    assert auto["all_verified"] is True, auto
    assert auto["packaging_completed"] is True
    assert auto["ready_for_upload"] is True

    # Tampering one episode's voice_direction to 'arnold' is caught by validate_batch!
    mf, _ = load_manifest(bdir)
    ec2 = EpisodeConfig.load(mf["episodes"]["ep_cli_2"]["episode_config_path"])
    vd2 = json.loads(Path(ec2.voice_direction_path).read_text(encoding="utf-8"))
    vd2["voice_id"] = "arnold"
    Path(ec2.voice_direction_path).write_text(json.dumps(vd2, indent=2), encoding="utf-8")
    v_tamper = validate_batch(bdir)
    assert v_tamper["valid"] is False
    assert any("voice_consistency" in e for e in v_tamper["episodes"]["ep_cli_2"]["errors"])
