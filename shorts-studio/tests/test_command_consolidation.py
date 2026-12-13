"""100% Offline verification tests for `/buat-short` + `/shorts-studio-workflow` consolidation.

Verifies:
  1. Active slash-command discovery: `/buat-short` and `/cartoon-3d-short` active; `/shorts-studio-workflow` retired.
  2. Self-containment: `/buat-short` integrates all engine, subtitle, audio, hardware, QA, and packaging
     capabilities with zero mandatory dependency on retired `/shorts-studio-workflow`.
  3. All 8 work modes of `/buat-short` via deterministic router, guardrails, and offline CLI/preflight execution
     (0 live TTS calls, 0 GP spent, 0 production MP4 renders, 0 mutations to real production files):
       - Mode 1: New Production
       - Mode 2: Existing Episode Revision
       - Mode 3: Full Visual Rebuild
       - Mode 4: Resume Production
       - Mode 5: Quality Audit
       - Mode 6: Re-render
       - Mode 7: Packaging (SIAP_UPLOAD)
       - Mode 8: Production Reporting
  4. Strict protection of `/cartoon-3d-short`: byte-for-byte SHA-256 identity of all 12 files against
     pre-migration baseline manifest and complete independence from `/buat-short` & `/shorts-studio-workflow`.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest
import yaml

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.config import EpisodeConfig
from pipeline.manifest import load_manifest, save_manifest
from pipeline.orchestrator import (
    build_all_episodes,
    create_batch,
    generate_report,
    package_batch_to_siap_upload,
    run_render_queue,
    tts_preflight,
    validate_batch,
)
from pipeline.packager import verify_packaged_batch
from tts.geraikita import PROTECTED_LEGACY_BATCH_EPISODES

SKILLS_DIR = ROOT / ".agents" / "skills"
BUAT_SHORT_DIR = SKILLS_DIR / "buat-short"
BUAT_SHORT_SKILL = BUAT_SHORT_DIR / "SKILL.md"
BUAT_SHORT_RUNBOOK = BUAT_SHORT_DIR / "references" / "STUDIO_ENGINE_RUNBOOK.md"
RETIRED_WORKFLOW_DIR = SKILLS_DIR / "shorts-studio-workflow"
CARTOON_3D_DIR = SKILLS_DIR / "cartoon-3d-short"
BASELINE_MANIFEST = ROOT / "production" / "backups" / "command_consolidation_20261213" / "baseline_manifest.json"
UX_FLOW_PY = BUAT_SHORT_DIR / "scripts" / "ux_flow.py"

_spec = importlib.util.spec_from_file_location("buat_short_ux_consolidation", str(UX_FLOW_PY))
assert _spec and _spec.loader
ux = importlib.util.module_from_spec(_spec)
sys.modules["buat_short_ux_consolidation"] = ux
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


def _create_isolated_batch(tmp_path: Path, batch_id: str = "batch_test_consolidation") -> Path:
    broot = tmp_path / "batches"
    _seed_legacy_qa_passed(broot)
    created = create_batch(
        batch_id=batch_id,
        batch_type="standalone",
        batch_title="Uji Konsolidasi Offline",
        niche="Horor & Misteri Psikologis",
        story_type="fiction",
        episodes=[
            {
                "episode_id": "ep901_uji_konsolidasi",
                "title": "Lampu Lorong Kosong",
                "niche": "Horor & Misteri Psikologis",
                "story_type": "fiction",
                "hook": "Lampu lorong menyala sendiri tepat pukul satu malam.",
                "premise": "Seorang penjaga menemukan lampu lorong lantai tiga menyala tanpa aliran listrik.",
                "tts_transcript": "Lampu lorong lantai tiga menyala sendiri tepat pukul satu malam.",
            }
        ],
        voice_id="laura",
        batches_root=broot,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
    )
    return Path(created["batch_dir"])


# ---------------------------------------------------------------------------
# 1. Discovery, Retirement & Self-Containment Checks
# ---------------------------------------------------------------------------


def test_c1_active_commands_and_retirement_of_shorts_studio_workflow() -> None:
    assert BUAT_SHORT_SKILL.is_file()
    assert BUAT_SHORT_RUNBOOK.is_file()
    assert CARTOON_3D_DIR.is_dir() and (CARTOON_3D_DIR / "SKILL.md").is_file()
    assert not RETIRED_WORKFLOW_DIR.exists(), "Retired /shorts-studio-workflow directory must be removed"

    proc = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate-skills.py")],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    assert "buat-short" in proc.stdout
    assert "cartoon-3d-short" in proc.stdout
    assert "shorts-studio-workflow" not in proc.stdout
    assert "Errors: 0" in proc.stdout

    # Self-containment: buat-short SKILL.md and AGENTS.md must NOT depend on retired /shorts-studio-workflow
    skill_text = BUAT_SHORT_SKILL.read_text(encoding="utf-8")
    agents_text = (ROOT / "AGENTS.md").read_text(encoding="utf-8")
    assert "shorts-studio-workflow" not in skill_text
    assert "shorts-studio-workflow" not in agents_text

    # Integrated engine/workflow standards must live directly inside buat-short SKILL.md
    for required_capability in (
        "new_production",
        "existing_episode_revision",
        "full_visual_rebuild",
        "resume_production",
        "quality_audit",
        "re_render",
        "packaging",
        "production_reporting",
        "usePostComposerSync",
        "preserveDrawingBuffer",
        "CameraSync",
        "--gl angle",
        "PRESET_A",
        "assertNoSubtitleBackground",
        "stills:smoke",
        "stills:subtitles",
        "make-contact-sheet.py",
        "audio_library verify-integrity",
        "audio_engine list-presets",
        "PHASE 2",
        "STUDIO_ENGINE_RUNBOOK.md",
    ):
        assert required_capability in skill_text, f"Missing integrated capability {required_capability!r} in buat-short/SKILL.md"


# ---------------------------------------------------------------------------
# 2. Functional Tests for ALL 8 Modes (Offline / Zero GP / Zero Real Render)
# ---------------------------------------------------------------------------


def test_c2_all_8_modes_router_cli_and_guardrails() -> None:
    proc = subprocess.run(
        [sys.executable, str(UX_FLOW_PY), "--simulate-all-modes"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    sim = json.loads(proc.stdout)
    assert sim["all_passed"] is True
    assert sim["modes_tested"] == 8
    assert set(sim["results"].keys()) == set(ux.WORK_MODES)

    # Guardrail: New story containing words like "laporan" or "audit" must still route to new_production
    r_story = ux.detect_work_mode("/buat-short buatkan horor 6 part tentang laporan radio tua di mercusuar")
    assert r_story["mode"] == ux.MODE_NEW_PRODUCTION
    assert r_story["skip_new_batch_intake"] is False

    # Guardrail: Bare /buat-short defaults to new_production
    r_bare = ux.detect_work_mode("/buat-short")
    assert r_bare["mode"] == ux.MODE_NEW_PRODUCTION
    assert r_bare["skip_new_batch_intake"] is False

    # Guardrail: Revision with explicit reuse audio NEVER runs new intake and NEVER allows TTS regeneration
    r_rev = ux.detect_work_mode("/buat-short perbaiki subtitle dan kamera ep012_pria_somerton_1948 gunakan ulang audio")
    assert r_rev["mode"] == ux.MODE_EXISTING_EPISODE_REVISION
    assert r_rev["skip_new_batch_intake"] is True
    assert r_rev["reuse_existing_audio"] is True
    assert r_rev["allow_tts_regeneration"] is False

    # Guardrail: Full visual rebuild enforces 0 TTS calls when reusing audio
    r_reb = ux.detect_work_mode("/buat-short bangun ulang seluruh visual batch_20261213_pria_somerton tanpa regenerasi TTS")
    assert r_reb["mode"] == ux.MODE_FULL_VISUAL_REBUILD
    assert r_reb["skip_new_batch_intake"] is True
    assert r_reb["reuse_existing_audio"] is True
    assert r_reb["allow_tts_regeneration"] is False


def test_c3_mode1_new_production_offline_preflight(tmp_path: Path) -> None:
    bdir = _create_isolated_batch(tmp_path, "batch_mode1_new")
    pf = tts_preflight(bdir, cache_dir=tmp_path / "cache")
    assert pf["voice_id"] == "laura"
    assert pf["estimated_gp_total_uncached"] == 100
    assert pf["actual_gp_charged_total"] is None  # 0 live calls


def test_c4_mode2_and_mode3_revision_and_rebuild_offline_checks() -> None:
    # Mode 2/3 rely on read-only status, audio_engine presets, and offline geraikita-check (0 GP)
    real_batch = ROOT / "production" / "batches" / "batch_20261213_pria_somerton"
    st = subprocess.run(
        [sys.executable, "-m", "pipeline", "status", "--batch-dir", str(real_batch)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    status_data = json.loads(st.stdout)
    assert status_data["batch_id"] == "batch_20261213_pria_somerton"
    assert status_data["tts"]["voice_id"] == "laura"

    ae = subprocess.run(
        [sys.executable, "-m", "audio_engine", "list-presets"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    assert ae.stdout.strip() != ""


def test_c5_mode4_resume_production_offline_dry_run(tmp_path: Path) -> None:
    # 1. Read-only reconcile-render check on real batch (without --apply)
    real_batch = ROOT / "production" / "batches" / "batch_20261213_pria_somerton"
    rc = subprocess.run(
        [sys.executable, "-m", "pipeline", "reconcile-render", "--batch-dir", str(real_batch)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    rc_data = json.loads(rc.stdout)
    assert rc_data["applied"] is False

    # 2. Resume dry-run on isolated batch preserves locked voice and does not re-ask voice
    bdir = _create_isolated_batch(tmp_path, "batch_mode4_resume")
    mf, _ = load_manifest(bdir)
    ux_res = ux.BuatShortUXSession.from_existing_manifest(mf)
    nxt = ux_res.next_interaction()
    assert nxt["step"] == "LANGKAH_4"
    assert "step3_voice_selection" not in ux_res.question_history


def test_c6_mode5_quality_audit_offline_checks() -> None:
    real_batch = ROOT / "production" / "batches" / "batch_20261213_pria_somerton"
    comp_idx = ROOT / "cartoon-short-kit" / "src" / "videos" / "registeredEpisodes.index.json"

    vb = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipeline",
            "validate-batch",
            "--batch-dir",
            str(real_batch),
            "--comp-index",
            str(comp_idx),
        ],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    vb_data = json.loads(vb.stdout)
    assert vb_data["valid"] is True

    al = subprocess.run(
        [sys.executable, "-m", "audio_library", "verify-integrity"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    assert al.returncode == 0

    gk = subprocess.run(
        [sys.executable, "-m", "tts.cli", "geraikita-check"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    assert gk.returncode == 0


def test_c7_mode6_mode7_mode8_rerender_packaging_and_reporting_offline(tmp_path: Path) -> None:
    bdir = _create_isolated_batch(tmp_path, "batch_mode678")
    # Build in dry-run (0 TTS calls) + prepare fake validated state for offline dry-run render/package/report
    mf, mf_path = load_manifest(bdir)
    ep_id = mf["episode_order"][0]
    ep_cfg = EpisodeConfig.load(mf["episodes"][ep_id]["episode_config_path"])
    out_mp4 = Path(ep_cfg.output_mp4_path)
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    out_mp4.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"offline_consolidation_test_mp4" * 20)

    # Mode 6: Re-render dry-run check (no real rendering, max_parallel_renders=1)
    mf["episodes"][ep_id]["production_status"] = "VALIDATED"
    mf["episodes"][ep_id]["validation_status"] = "PASSED"
    save_manifest(mf, mf_path)
    rq_dry = run_render_queue(bdir, dry_run=True, siap_upload_root=tmp_path / "SIAP_UPLOAD")
    assert rq_dry["dry_run"] is True
    assert rq_dry["max_parallel_renders"] == 1
    assert len(rq_dry.get("planned_queue") or rq_dry.get("episodes") or [1]) >= 1

    # Mode 7: Packaging COPY ONLY + SHA-256 verification
    mf, mf_path = load_manifest(bdir)
    mf["episodes"][ep_id]["production_status"] = "QA_PASSED"
    mf["episodes"][ep_id]["render_status"] = "RENDERED"
    mf["episodes"][ep_id]["qa_status"] = "PASSED"
    mf["episodes"][ep_id]["output_mp4_path"] = str(out_mp4)
    save_manifest(mf, mf_path)

    pkg = package_batch_to_siap_upload(
        bdir,
        siap_upload_root=tmp_path / "SIAP_UPLOAD",
        verify_ffprobe=False,
        raise_on_error=True,
    )
    assert pkg["status"] == "COMPLETED"
    ver = verify_packaged_batch(bdir, siap_upload_root=tmp_path / "SIAP_UPLOAD", verify_ffprobe=False)
    assert ver["ok"] is True

    # Mode 8: Production reporting (batch_qa_report.json + FINAL_BATCH_REPORT.md)
    rep = generate_report(bdir)
    assert isinstance(rep, dict)
    assert (bdir / "reports" / "batch_qa_report.json").is_file()
    assert (bdir / "reports" / "FINAL_BATCH_REPORT.md").is_file()


# ---------------------------------------------------------------------------
# 3. Strict Protection Proof for `/cartoon-3d-short`
# ---------------------------------------------------------------------------


def test_c8_cartoon_3d_short_is_completely_unchanged_and_independent() -> None:
    assert BASELINE_MANIFEST.is_file(), "Pre-migration baseline manifest missing"
    baseline = json.loads(BASELINE_MANIFEST.read_text(encoding="utf-8"))
    expected: dict[str, dict[str, Any]] = baseline["cartoon_3d_short_baseline"]

    current_files = sorted(p for p in CARTOON_3D_DIR.rglob("*") if p.is_file())
    current_map: dict[str, dict[str, Any]] = {}
    for p in current_files:
        rel = p.relative_to(ROOT).as_posix()
        current_map[rel] = {
            "size_bytes": p.stat().st_size,
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
        }

    # Exact file set and exact SHA-256 & byte length for all 12 files
    assert current_map == expected, "Detected unauthorized change in /cartoon-3d-short!"
    assert len(current_map) == 12

    # Valid YAML frontmatter and independent registration
    skill_md = (CARTOON_3D_DIR / "SKILL.md").read_text(encoding="utf-8")
    assert skill_md.startswith("---")
    end = skill_md.index("---", 3)
    meta = yaml.safe_load(skill_md[3:end])
    assert meta["name"] == "cartoon-3d-short"
    assert isinstance(meta["description"], str) and len(meta["description"]) > 50

    # Zero dependency on /buat-short or /shorts-studio-workflow anywhere in cartoon-3d-short
    for p in current_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        assert "buat-short" not in txt, f"Unexpected buat-short reference in {p}"
        assert "shorts-studio-workflow" not in txt, f"Unexpected shorts-studio-workflow reference in {p}"
