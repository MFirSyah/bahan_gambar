"""Comprehensive offline verification tests for Phase 3E + Phase 3E.1 Audio Asset Library.

Covers all 20 Phase 3E checks AND all 30 Phase 3E.1 License Gate, Sonniss version resolution,
BigSoundBank per-asset CC0, ZapSplat Basic/Premium/CC0, Content ID separation, AI policy,
legacy/internal blocklist (130 unique SHA-256), Voice B planner, attribution, and CLI checks.

ZERO network calls. ZERO Gemini API calls. ZERO modifications to real library files.
"""
from __future__ import annotations

import ast
import hashlib
import importlib.util
import json
import math
import shutil
import struct
import subprocess
import sys
import wave
import zipfile
from pathlib import Path

import pytest

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from audio_library import (  # noqa: E402
    ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT,
    AssetNotApprovedError,
    AudioLibraryError,
    AudioLibraryManager,
    AutomatedDownloadProhibitedError,
    LicenseGateError,
    SecretInMetadataError,
    SourceNotWhitelistedError,
    build_audio_requirement_manifest,
    check_no_unapproved_assets,
    generate_project_attribution,
    resolve_sonniss_license_version,
    select_approved_asset,
    validate_cue_sheet_against_registry,
    validate_project_audio_plan,
)
from audio_library.cli import main as cli_main  # noqa: E402


def _make_wav(
    path: Path,
    duration_s: float = 0.5,
    freq_hz: float = 220.0,
    sample_rate: int = 24000,
    channels: int = 1,
    amp: float = 0.25,
) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    n_frames = int(duration_s * sample_rate)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_frames):
            val = int(32767 * amp * math.sin(2.0 * math.pi * freq_hz * i / sample_rate))
            sample = struct.pack("<h", val)
            frames.extend(sample * channels)
        wf.writeframes(bytes(frames))
    return path


def _make_mp3(path: Path, duration_s: float = 0.5, freq_hz: float = 220.0) -> Path:
    """Create a tiny valid local MP3 using local ffmpeg (zero network)."""
    ffmpeg_bin = shutil.which("ffmpeg")
    assert ffmpeg_bin, "ffmpeg is required on PATH to encode local MP3 fixture"
    wav_tmp = path.with_suffix(".src.wav")
    _make_wav(wav_tmp, duration_s=duration_s, freq_hz=freq_hz, sample_rate=44100, channels=1)
    proc = subprocess.run(
        [ffmpeg_bin, "-y", "-v", "error", "-i", str(wav_tmp), "-codec:a", "libmp3lame", "-b:a", "96k", str(path)],
        capture_output=True,
        text=True,
        timeout=20,
        check=False,
    )
    wav_tmp.unlink(missing_ok=True)
    assert proc.returncode == 0 and path.is_file(), f"ffmpeg MP3 encode failed: {proc.stderr}"
    return path


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _make_evidence(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


@pytest.fixture()
def tmp_lib(tmp_path: Path) -> AudioLibraryManager:
    ws = tmp_path / "ws"
    lib_root = ws / "production" / "audio-library"
    mgr = AudioLibraryManager(library_root=lib_root, workspace_root=ws)
    mgr.init_library()
    return mgr


# ===========================================================================
# SONNISS #GameAudioGDC VERSION RESOLUTION & LICENSE GATE (Phase 3E.1 #1–#10)
# ===========================================================================

@pytest.mark.parametrize(
    "dl_date,expected_ver,expected_rev,expected_eff,expected_amend,expected_ai_clause",
    [
        ("2023-10-22", "1.0", "pre_2024_amendment", None, None, False),
        ("2023-12-01", "1.0", "pre_2024_amendment", None, None, False),
        ("2024-01-27", "1.0", "pre_2024_amendment", None, None, False),
        ("2024-01-28", "1.0", "amended_2024-01-28", "2024-01-28", "2024-01-28", True),
        ("2024-03-15", "1.0", "amended_2024-01-28", "2024-01-28", "2024-01-28", True),
        ("2026-08-26", "1.0", "amended_2024-01-28", "2024-01-28", "2024-01-28", True),
        ("2026-08-27", "2.0", "effective_2026-08-27", "2026-08-27", None, True),
        ("2026-12-07", "2.0", "effective_2026-08-27", "2026-08-27", None, True),
    ],
)
def test_sonniss_01_to_07_amendment_and_boundary_resolution(
    dl_date: str,
    expected_ver: str,
    expected_rev: str,
    expected_eff: str | None,
    expected_amend: str | None,
    expected_ai_clause: bool,
):
    res = resolve_sonniss_license_version(dl_date)
    assert res.status == "version_verified"
    assert res.resolved_version == expected_ver
    assert res.resolved_revision == expected_rev
    assert res.effective_date == expected_eff
    assert res.amendment_date == expected_amend
    assert res.explicit_ai_clause_present is expected_ai_clause
    assert res.ai_training_right_granted is False  # NO Sonniss GDC version ever granted AI training rights
    assert res.download_date == dl_date  # historical download_date never mutated
    if expected_rev == "pre_2024_amendment":
        assert res.earliest_archived_evidence_date == "2023-10-22"
        assert res.free_distribution_right_removed is False
    else:
        assert res.free_distribution_right_removed is True


def test_sonniss_04_gdc_2024_bundle_downloaded_2026_uses_version_2_0(tmp_lib: AudioLibraryManager, tmp_path: Path):
    w1 = _make_wav(tmp_path / "raw_zip" / "door_creak_01.wav", duration_s=0.6, freq_hz=150.0)
    w2 = _make_wav(tmp_path / "raw_zip" / "metal_hit_02.wav", duration_s=0.4, freq_hz=310.0)
    zip_path = tmp_path / "Sonniss_GDC_2024_Selected.zip"
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.write(w1, arcname="Horror/door_creak_01.wav")
        zf.write(w2, arcname="Impacts/metal_hit_02.wav")

    lic_official = _make_evidence(tmp_path / "sonniss_license_2026-12-07.txt", "Sonniss #GameAudioGDC License v2.0 (2026-08-27)")
    bundled_copy = _make_evidence(tmp_path / "bundled_2024.txt", "Older convenience copy inside 2024 archive")

    # Verify exact documented CLI command shape works end-to-end!
    rc = cli_main([
        "--library-root", str(tmp_lib.library_root),
        "import-sonniss-zip", str(zip_path),
        "--bundle-name", "GDC 2024 Special",
        "--download-date", "2026-12-07",
        "--license-version", "2.0",
        "--license-effective-date", "2026-08-27",
        "--license-version-matches-date",
        "--ai-usage-compliant",
        "--commercial-use", "allowed",
        "--reuse-allowed", "allowed",
        "--evidence", str(lic_official),
        "--bundled-license-copy", str(bundled_copy),
        "--evidence-source", "official_and_bundled",
    ])
    assert rc == 0
    a1 = tmp_lib.get_asset("SFX-0001")
    assert a1["status"] == "pending_review"
    assert a1["license_version"] == "2.0"
    assert a1["source_specific"]["is_gdc_bundle"] is True
    assert a1["source_specific"]["license_effective_date"] == "2026-08-27"
    assert len(a1["source_specific"]["bundled_license_copy_paths"]) == 1
    assert a1["ai_training_policy"] == "prohibited_without_express_written_permission"
    assert a1["ai_training_restriction_source"] == "license_and_studio_policy"

    gate = tmp_lib.check_license_gate("SFX-0001")
    assert gate.eligible is True
    assert gate.sonniss_version_resolution is not None
    assert gate.sonniss_version_resolution.status == "version_verified"
    assert gate.sonniss_version_resolution.resolved_version == "2.0"

    approved = tmp_lib.approve_asset("SFX-0001", approved_by="user")
    assert approved["status"] == "approved"

    # Zip-Slip traversal remains strictly blocked
    bad_zip = tmp_path / "evil.zip"
    with zipfile.ZipFile(bad_zip, "w") as zf:
        zf.writestr("../../escape.wav", b"bad")
    with pytest.raises(AudioLibraryError, match="traversal"):
        tmp_lib.import_sonniss_archive(
            bad_zip, bundle_name="Bad", download_date="2026-12-07",
            license_version="2.0", license_evidence_files=[lic_official],
        )


def test_sonniss_05_missing_download_date_never_autofilled(tmp_lib: AudioLibraryManager, tmp_path: Path):
    r_none = resolve_sonniss_license_version(None)
    assert r_none.status == "download_date_missing"
    assert r_none.resolved_version is None
    assert r_none.recommended_asset_status == "pending_review"

    r_bad = resolve_sonniss_license_version("07-12-2026")
    assert r_bad.status == "download_date_missing"

    w = _make_wav(tmp_path / "hit_nodate.wav", 0.5, 95.0)
    ev = _make_evidence(tmp_path / "s.txt", "Sonniss GDC v2.0")
    imp = tmp_lib.import_local_file(
        w, source_platform="Sonniss", asset_type="sfx", title="No Date Hit",
        source_url="https://gdc.sonniss.com/",
        download_date=None,  # omitted!
        license_name="Sonniss GDC Game Audio Bundle License",
        license_version="2.0",
        license_evidence_files=[ev],
        commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_version_matches_download_date": True},
    )
    assert imp.asset["download_date"] is None  # NEVER replaced with today/import date/mtime!
    gate = tmp_lib.check_license_gate(imp.asset_id)
    assert gate.eligible is False
    assert any("download_date_missing" in r for r in gate.reasons)


def test_sonniss_06_historical_unverified_date_stays_pending_review(tmp_lib: AudioLibraryManager, tmp_path: Path):
    # 2023-10-21 is 1 day before earliest provable archive evidence (2023-10-22)
    for old_date in ("2014-01-01", "2018-04-10", "2023-10-21"):
        r = resolve_sonniss_license_version(old_date)
        assert r.status == "historical_version_unverified"
        assert r.resolved_version is None
        assert r.resolved_revision is None
        assert r.recommended_asset_status == "pending_review"

    # Empty string & None return download_date_missing
    assert resolve_sonniss_license_version("").status == "download_date_missing"
    assert resolve_sonniss_license_version(None).status == "download_date_missing"

    # 2024-03-15 MUST resolve to 1.0 / amended_2024-01-28 (NOT historical_version_unverified!)
    r_2024 = resolve_sonniss_license_version("2024-03-15")
    assert r_2024.status == "version_verified"
    assert r_2024.resolved_version == "1.0"
    assert r_2024.resolved_revision == "amended_2024-01-28"

    # Claimed revision mismatch returns version_mismatch
    assert resolve_sonniss_license_version("2024-03-15", claimed_version="1.0", claimed_revision="pre_2024_amendment").status == "version_mismatch"
    assert resolve_sonniss_license_version("2023-12-01", claimed_version="1.0", claimed_revision="amended_2024-01-28").status == "version_mismatch"
    assert resolve_sonniss_license_version("2026-12-07", claimed_version="2.0", claimed_revision="amended_2024-01-28").status == "version_mismatch"

    # Gate holds historical unverified asset (pre-2023-10-22) in pending_review
    w = _make_wav(tmp_path / "old_gdc.wav", 0.5, 85.0)
    ev = _make_evidence(tmp_path / "old_lic.txt", "Old license")
    imp = tmp_lib.import_local_file(
        w, source_platform="Sonniss", asset_type="sfx", title="Old Historical Hit",
        source_url="https://gdc.sonniss.com/", download_date="2023-10-21",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="historical_version_unverified"):
        tmp_lib.approve_asset(imp.asset_id, approved_by="user")
    assert tmp_lib.get_asset(imp.asset_id)["status"] == "pending_review"


def test_sonniss_11_to_15_v1_amendment_ai_clause_and_revision_gate(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev = _make_evidence(tmp_path / "prev_ver.txt", "Sonniss previous-versions official archive snapshot")

    # #11 & #14 & #15: pre_2024_amendment (2023-12-01) -> NO explicit AI clause, NO AI right granted, studio prohibits!
    imp_pre = tmp_lib.import_local_file(
        _make_wav(tmp_path / "pre2024.wav", 0.5, 92.0),
        source_platform="Sonniss", asset_type="sfx", title="Pre-Amendment Hit",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    assert imp_pre.asset["license_version"] == "1.0"
    assert imp_pre.asset["license_revision"] == "pre_2024_amendment"
    assert imp_pre.asset["license_amendment_date"] is None
    assert imp_pre.asset["license_ai_training_clause_present"] is False
    assert imp_pre.asset["license_ai_training_right_granted"] is False
    assert imp_pre.asset["ai_training_policy"] == "no_explicit_clause_no_right_granted_studio_prohibits"
    assert imp_pre.asset["ai_usage_allowed_by_studio"] is False
    assert tmp_lib.approve_asset(imp_pre.asset_id, approved_by="user")["status"] == "approved"

    # Falsely claiming explicit AI clause on pre_2024_amendment is rejected!
    imp_false_clause = tmp_lib.import_local_file(
        _make_wav(tmp_path / "pre_bad_clause.wav", 0.5, 94.0),
        source_platform="Sonniss", asset_type="sfx", title="False Clause Claim",
        source_url="https://gdc.sonniss.com/", download_date="2023-10-22",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_revision="pre_2024_amendment",
        license_ai_training_clause_present=True,  # FALSE for pre-amendment!
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="license_ai_training_clause_present"):
        tmp_lib.approve_asset(imp_false_clause.asset_id, approved_by="user")

    # Claiming wrong revision in gate triggers version_mismatch
    imp_bad_rev = tmp_lib.import_local_file(
        _make_wav(tmp_path / "bad_rev.wav", 0.5, 96.0),
        source_platform="Sonniss", asset_type="sfx", title="Wrong Revision",
        source_url="https://gdc.sonniss.com/", download_date="2024-03-15",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_revision="pre_2024_amendment",  # wrong for 2024-03-15!
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="version_mismatch"):
        tmp_lib.approve_asset(imp_bad_rev.asset_id, approved_by="user")

    # #12: amended_2024-01-28 (2024-03-15) -> HAS explicit AI clause, NO right granted, studio prohibits!
    imp_am = tmp_lib.import_local_file(
        _make_wav(tmp_path / "am2024.wav", 0.5, 98.0),
        source_platform="Sonniss", asset_type="sfx", title="Amended 2024 Hit",
        source_url="https://gdc.sonniss.com/", download_date="2024-03-15",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2024-01-28", "license_version_matches_download_date": True,
        },
    )
    assert imp_am.asset["license_revision"] == "amended_2024-01-28"
    assert imp_am.asset["license_amendment_date"] == "2024-01-28"
    assert imp_am.asset["license_ai_training_clause_present"] is True
    assert imp_am.asset["license_ai_training_right_granted"] is False
    assert imp_am.asset["ai_training_policy"] == "prohibited_without_express_written_permission"
    assert imp_am.asset["ai_usage_allowed_by_studio"] is False
    assert tmp_lib.approve_asset(imp_am.asset_id, approved_by="user")["status"] == "approved"

    # #13: Version 2.0 (2026-12-07) -> HAS explicit AI clause, NO right granted, cannot flip right_granted or studio policy
    imp_v2_bad = tmp_lib.import_local_file(
        _make_wav(tmp_path / "v2_bad_ai.wav", 0.5, 102.0),
        source_platform="Sonniss", asset_type="sfx", title="V2 Bad AI Flags",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_ai_training_right_granted=True,
        ai_usage_allowed_by_studio=True,
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_effective_date": "2026-08-27", "license_version_matches_download_date": True},
    )
    g_bad = tmp_lib.check_license_gate(imp_v2_bad.asset_id)
    assert g_bad.eligible is False
    assert any("license_ai_training_right_granted" in r for r in g_bad.reasons)
    assert any("ai_usage_allowed_by_studio" in r for r in g_bad.reasons)


def test_sonniss_07_version_mismatch_and_bundle_archive_only_rejected(tmp_lib: AudioLibraryManager, tmp_path: Path):
    w = _make_wav(tmp_path / "mismatch.wav", 0.6, 80.0)
    ev = _make_evidence(tmp_path / "s.txt", "Sonniss GDC License")

    # Claiming fabricated 'GDC-2024-v1' or '1.0' for 2026-12-07 fails with version_mismatch
    imp = tmp_lib.import_local_file(
        w, source_platform="Sonniss", asset_type="sfx", title="Mismatched Hit",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="GDC-2024-v1",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True,
            "bundle_name": "GDC 2024",
            "license_effective_date": "2024-03-01",
            "license_version_matches_download_date": True,
            "license_evidence_source": "bundle_archive_only",
        },
    )
    gate = tmp_lib.check_license_gate(imp.asset_id)
    assert gate.eligible is False
    assert any("version_mismatch" in r for r in gate.reasons)
    assert any("in-archive license copy cannot be the sole" in r for r in gate.reasons)
    assert any("does not match Version 2.0 (effective_2026-08-27) effective date" in r for r in gate.reasons)

    # Also claiming '2.0' on 2026-08-26 fails with version_mismatch
    assert resolve_sonniss_license_version("2026-08-26", claimed_version="2.0").status == "version_mismatch"

    # Approving a valid 2026-08-26 Version 1.0 asset succeeds with archive reminder warning
    w_v1 = _make_wav(tmp_path / "v1_hit.wav", 0.55, 78.0)
    imp_v1 = tmp_lib.import_local_file(
        w_v1, source_platform="Sonniss", asset_type="sfx", title="Pre-cutoff V1 Hit",
        source_url="https://gdc.sonniss.com/", download_date="2026-08-26",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_version_matches_download_date": True},
    )
    assert tmp_lib.approve_asset(imp_v1.asset_id, approved_by="user")["status"] == "approved"


def test_sonniss_08_09_10_non_gdc_ai_training_and_raw_asset_pack_blocked(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev = _make_evidence(tmp_path / "s2.txt", "Sonniss GDC v2.0")

    # #8: Non-GDC paid/marketplace pack rejected
    imp_nongdc = tmp_lib.import_local_file(
        _make_wav(tmp_path / "paid_pack.wav", 0.5, 100.0),
        source_platform="Sonniss", asset_type="sfx", title="Paid Marketplace Pack",
        source_url="https://sonniss.com/soundbank/paid-horror", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": False, "bundle_name": "Paid Pack", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="is_gdc_bundle"):
        tmp_lib.approve_asset(imp_nongdc.asset_id, approved_by="user")

    # #9: AI training cannot be flipped to permitted without saved express written permission
    imp_ai = tmp_lib.import_local_file(
        _make_wav(tmp_path / "ai_try.wav", 0.5, 105.0),
        source_platform="Sonniss", asset_type="sfx", title="AI Test Clip",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        ai_training_allowed=True,
        ai_training_policy="permitted_with_express_written_permission",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="express written permission"):
        tmp_lib.approve_asset(imp_ai.asset_id, approved_by="user")

    # #10: Raw asset pack redistribution rejected
    imp_pack = tmp_lib.import_local_file(
        _make_wav(tmp_path / "raw_pack.wav", 0.5, 112.0),
        source_platform="Sonniss", asset_type="sfx", title="Raw Pack Attempt",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_version_matches_download_date": True},
    )
    with pytest.raises(LicenseGateError, match="raw_asset_pack"):
        tmp_lib.approve_asset(imp_pack.asset_id, approved_by="user")


# ===========================================================================
# BIGSOUNDBANK LICENSE GATE & CONTENT ID SEPARATION (Phase 3E.1 #11–#15)
# ===========================================================================

def test_bsb_11_12_13_14_15_label_homepage_certificate_and_content_id_separation(tmp_lib: AudioLibraryManager, tmp_path: Path):
    good_html = _make_evidence(tmp_path / "good.html", "<html><body>Free and Royalty Free - CC0 1.0</body></html>")
    bad_html = _make_evidence(tmp_path / "bad.html", "<html><body>No license badge here</body></html>")

    # #11 & #14 & #15: Specific page + 'Free and Royalty Free' + NO certificate + content_id='unknown' -> PASSES!
    imp_ok = tmp_lib.import_local_file(
        _make_wav(tmp_path / "rain.wav", 1.1, 180.0, 48000, 2),
        source_platform="BigSoundBank", asset_type="ambience", title="Rain Night",
        creator="Joseph SARDIN", source_url="https://bigsoundbank.com/sound-0621-rain-night.html",
        download_date="2026-12-07", license_name="Creative Commons CC0 1.0 Universal",
        license_evidence_files=[good_html], commercial_use="allowed", reuse_allowed="allowed",
        content_id_status="unknown",
        source_specific={"free_and_royalty_free_verified": True},
    )
    assert imp_ok.asset["ai_training_policy"] == "not_restricted_by_license_studio_disallows"
    assert imp_ok.asset["ai_training_restriction_source"] == "internal_studio_policy_only"
    gate_ok = tmp_lib.check_license_gate(imp_ok.asset_id)
    assert gate_ok.eligible is True
    assert gate_ok.license_rights_valid is True
    assert any("License Certificate" in w for w in gate_ok.warnings)  # optional recommendation only
    assert tmp_lib.approve_asset(imp_ok.asset_id, approved_by="user")["status"] == "approved"

    # #12: Missing label stays pending_review
    imp_nolabel = tmp_lib.import_local_file(
        _make_wav(tmp_path / "wind.wav", 0.6, 120.0),
        source_platform="BigSoundBank", asset_type="ambience", title="Wind No Label",
        source_url="https://bigsoundbank.com/sound-0425.html",
        license_name="Creative Commons CC0 1.0 Universal",
        license_evidence_files=[bad_html], commercial_use="allowed", reuse_allowed="allowed",
        source_specific={"free_and_royalty_free_verified": True},
    )
    with pytest.raises(LicenseGateError, match="Free and Royalty Free"):
        tmp_lib.approve_asset(imp_nolabel.asset_id, approved_by="user")

    # #13: Homepage URL alone is NOT sufficient
    imp_home = tmp_lib.import_local_file(
        _make_wav(tmp_path / "home.wav", 0.6, 135.0),
        source_platform="BigSoundBank", asset_type="sfx", title="Homepage Only",
        source_url="https://bigsoundbank.com/",
        license_name="Creative Commons CC0 1.0 Universal",
        license_evidence_files=[good_html], commercial_use="allowed", reuse_allowed="allowed",
        source_specific={"free_and_royalty_free_verified": True},
    )
    with pytest.raises(LicenseGateError, match="specific asset page"):
        tmp_lib.approve_asset(imp_home.asset_id, approved_by="user")

    # #15b: content_id_status='registered' separates license_rights_valid=True from manual_review_flags!
    imp_cid = tmp_lib.import_local_file(
        _make_wav(tmp_path / "cid.wav", 0.6, 145.0),
        source_platform="BigSoundBank", asset_type="sfx", title="CID Review Sound",
        source_url="https://bigsoundbank.com/sound-0999.html",
        license_name="Creative Commons CC0 1.0 Universal",
        license_evidence_files=[good_html], commercial_use="allowed", reuse_allowed="allowed",
        content_id_status="registered",
        content_id_active_claim=True,
        content_id_dispute_status="pending_manual_review",
        source_specific={"free_and_royalty_free_verified": True},
    )
    g_cid = tmp_lib.check_license_gate(imp_cid.asset_id)
    assert g_cid.license_rights_valid is True  # CC0 license itself is NOT accused of being illegal!
    assert g_cid.eligible is False
    assert len(g_cid.manual_review_flags) == 2
    assert any("NOT a claim of illegality" in f for f in g_cid.manual_review_flags)

    # Once manually cleared (`resolved_cleared`), approval succeeds
    tmp_lib.update_asset_metadata(imp_cid.asset_id, {"content_id_dispute_status": "resolved_cleared"})
    assert tmp_lib.approve_asset(imp_cid.asset_id, approved_by="user")["status"] == "approved"


# ===========================================================================
# ZAPSPLAT BASIC, PREMIUM DATE COVERAGE, CC0, FORMAT & AI (Phase 3E.1 #16–#22)
# ===========================================================================

def test_zapsplat_16_17_18_19_20_21_all_tiers_format_limits_and_ai(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev_std = _make_evidence(tmp_path / "zs_std.html", "<html>ZapSplat Standard License</html>")
    ev_cc0 = _make_evidence(tmp_path / "zs_cc0.html", "<html>License: CC0 1.0 Universal Public Domain</html>")
    proof = _make_evidence(tmp_path / "zs_sub.txt", "ZapSplat Premium active 2026-12-01 to 2026-12-31")

    # #16 & #17: Basic requires MP3 + mandatory attribution + official default text + ai_usage_compliant + explicit download limit True
    mp3_basic = _make_mp3(tmp_path / "zs_basic.mp3", 0.6, 110.0)
    r_basic = tmp_lib.import_local_file(
        mp3_basic, source_platform="ZapSplat", asset_type="bgm", title="Dark Drone",
        source_url="https://www.zapsplat.com/music/dark-drone/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed",
        attribution_required=False,  # invalid on Basic
        ai_usage_compliant=False,    # invalid on Standard License
        source_specific={"license_tier": "basic", "account_download_limit_respected": True},
    )
    g_b = tmp_lib.check_license_gate(r_basic.asset_id)
    assert g_b.eligible is False
    assert any("attribution_required" in r for r in g_b.reasons)
    assert any("ai_usage_compliant" in r for r in g_b.reasons)
    assert r_basic.asset["attribution_text"] == ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT
    assert r_basic.asset["ai_training_policy"] == "prohibited"
    assert r_basic.asset["ai_training_restriction_source"] == "license_and_studio_policy"

    # Empty attribution text also blocked
    tmp_lib.update_asset_metadata(
        r_basic.asset_id,
        {"attribution_required": True, "attribution_text": "", "ai_usage_compliant": True},
    )
    with pytest.raises(LicenseGateError, match="attribution_text"):
        tmp_lib.approve_asset(r_basic.asset_id, approved_by="user")

    tmp_lib.update_asset_metadata(r_basic.asset_id, {"attribution_text": ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT})
    assert tmp_lib.approve_asset(r_basic.asset_id, approved_by="user")["status"] == "approved"

    # #20: WAV file under Basic tier fails format check; account_download_limit_respected=False fails; soundboard fails
    r_wav_basic = tmp_lib.import_local_file(
        _make_wav(tmp_path / "wrong_fmt.wav", 0.5, 190.0),
        source_platform="ZapSplat", asset_type="sfx", title="Wrong Basic Format",
        source_url="https://www.zapsplat.com/sound/wrong-fmt/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="standalone_soundboard",
        ai_usage_compliant=True,
        source_specific={"license_tier": "basic", "account_download_limit_respected": False},
    )
    g_wf = tmp_lib.check_license_gate(r_wav_basic.asset_id)
    assert g_wf.eligible is False
    assert any("expected MP3 format" in r for r in g_wf.reasons)
    assert any("account_download_limit_respected" in r for r in g_wf.reasons)
    assert any("standalone_soundboard" in r for r in g_wf.reasons)

    # #18: Premium downloaded BEFORE active subscription period (e.g. while still Basic) -> REJECTED!
    r_prem_early = tmp_lib.import_local_file(
        _make_wav(tmp_path / "early_prem.wav", 0.5, 210.0),
        source_platform="ZapSplat", asset_type="sfx", title="Downloaded Before Premium",
        source_url="https://www.zapsplat.com/sound/early/", download_date="2026-10-15",
        license_name="ZapSplat Standard License (Premium)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed",
        attribution_required=False, ai_usage_compliant=True,
        source_specific={
            "license_tier": "premium",
            "premium_subscription_evidence_paths": [str(proof)],
            "premium_period_start": "2026-12-01",
            "premium_period_end": "2026-12-31",
            "premium_attribution_free_confirmed": True,
        },
    )
    with pytest.raises(LicenseGateError, match="BEFORE premium_period_start"):
        tmp_lib.approve_asset(r_prem_early.asset_id, approved_by="user")

    # Premium downloaded INSIDE active period -> APPROVED & perpetual attribution-free!
    r_prem_ok = tmp_lib.import_local_file(
        _make_wav(tmp_path / "valid_prem.wav", 0.55, 230.0),
        source_platform="ZapSplat", asset_type="sfx", title="Valid Premium Riser",
        source_url="https://www.zapsplat.com/sound/valid-prem/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Premium)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed",
        attribution_required=False, ai_usage_compliant=True,
        source_specific={
            "license_tier": "premium",
            "premium_subscription_evidence_paths": [str(proof)],
            "premium_period_start": "2026-12-01",
            "premium_period_end": "2026-12-31",
            "premium_attribution_free_confirmed": True,
        },
    )
    assert tmp_lib.approve_asset(r_prem_ok.asset_id, approved_by="user")["status"] == "approved"

    # #19: Specific ZapSplat CC0 asset with proof passes attribution-free; without proof stays pending_review
    r_cc0_bad = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "zs_cc0_bad.mp3", 0.5, 260.0),
        source_platform="ZapSplat", asset_type="sfx", title="Unproven CC0",
        source_url="https://www.zapsplat.com/sound/cc0-bad/", license_name="CC0 1.0 Universal",
        license_evidence_files=[ev_std], commercial_use="allowed", reuse_allowed="allowed",
        attribution_required=False,
        source_specific={"license_tier": "cc0", "zapsplat_cc0_verified": True},
    )
    with pytest.raises(LicenseGateError, match="CC0 1.0 label"):
        tmp_lib.approve_asset(r_cc0_bad.asset_id, approved_by="user")

    r_cc0_ok = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "zs_cc0_ok.mp3", 0.55, 290.0),
        source_platform="ZapSplat", asset_type="sfx", title="Verified ZapSplat CC0",
        source_url="https://www.zapsplat.com/sound/cc0-ok/", license_name="Creative Commons CC0 1.0 Universal",
        license_evidence_files=[ev_cc0], commercial_use="allowed", reuse_allowed="allowed",
        attribution_required=False,
        source_specific={"license_tier": "cc0", "zapsplat_cc0_verified": True},
    )
    assert r_cc0_ok.asset["ai_training_restriction_source"] == "internal_studio_policy_only"
    assert tmp_lib.approve_asset(r_cc0_ok.asset_id, approved_by="user")["status"] == "approved"

    # #21: AI training allowed=True on ZapSplat Standard License rejected
    r_ai_bad = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "zs_ai_bad.mp3", 0.5, 330.0),
        source_platform="ZapSplat", asset_type="sfx", title="AI Bad",
        source_url="https://www.zapsplat.com/sound/ai-bad/", license_name="ZapSplat Standard License",
        license_evidence_files=[ev_std], commercial_use="allowed", reuse_allowed="allowed",
        ai_training_allowed=True, ai_usage_compliant=True,
        source_specific={"license_tier": "basic", "account_download_limit_respected": True},
    )
    with pytest.raises(LicenseGateError, match="AI/ML training is prohibited"):
        tmp_lib.approve_asset(r_ai_bad.asset_id, approved_by="user")

    # Attribution check: project using ONLY verified Premium + verified CC0 emits NO mandatory ZapSplat credit!
    m_free = tmp_path / "ep_free" / "audio_usage_manifest.json"
    tmp_lib.record_project_usage(project_id="EP-FREE", asset_id=r_prem_ok.asset_id, scene_id="S1", usage_type="sfx", project_manifest_path=m_free)
    tmp_lib.record_project_usage(project_id="EP-FREE", asset_id=r_cc0_ok.asset_id, scene_id="S2", usage_type="sfx", project_manifest_path=m_free)
    attr_free = generate_project_attribution(tmp_lib, usage_manifest_path=m_free)
    assert attr_free.mandatory_credit_lines == []


def test_zapsplat_basic_16_to_19_strict_download_limit_validation(tmp_lib: AudioLibraryManager, tmp_path: Path):
    """Phase 3E.1.1 §6 & §7 #16-#19: true=pass, false=reject, null/unknown/missing=pending_review."""
    ev_std = _make_evidence(tmp_path / "zs.html", "<html>ZapSplat Standard License</html>")

    # #19: Missing field -> stored as None (NEVER auto-defaulted to True!) -> pending_review
    r_missing = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "lim_missing.mp3", 0.5, 140.0),
        source_platform="ZapSplat", asset_type="sfx", title="Limit Missing",
        source_url="https://www.zapsplat.com/sound/lim-missing/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed", ai_usage_compliant=True,
    )
    assert r_missing.asset["source_specific"]["account_download_limit_respected"] is None
    # Also simulate completely deleted key (legacy record without the key)
    reg = tmp_lib.load_registry()
    reg["assets"][-1]["source_specific"].pop("account_download_limit_respected", None)
    tmp_lib.save_registry(reg)
    with pytest.raises(LicenseGateError, match="missing/null/unknown"):
        tmp_lib.approve_asset(r_missing.asset_id, approved_by="user")
    assert tmp_lib.get_asset(r_missing.asset_id)["status"] == "pending_review"

    # #18: Explicit None and "unknown" -> pending_review
    for idx, val in enumerate((None, "unknown")):
        r_unk = tmp_lib.import_local_file(
            _make_mp3(tmp_path / f"lim_unk_{idx}.mp3", 0.5, 150.0 + idx * 10),
            source_platform="ZapSplat", asset_type="sfx", title=f"Limit {val}",
            source_url=f"https://www.zapsplat.com/sound/lim-unk-{idx}/", download_date="2026-12-07",
            license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
            commercial_use="allowed", reuse_allowed="allowed", ai_usage_compliant=True,
            source_specific={"license_tier": "basic", "account_download_limit_respected": val},
        )
        with pytest.raises(LicenseGateError, match="missing/null/unknown"):
            tmp_lib.approve_asset(r_unk.asset_id, approved_by="user")
        assert tmp_lib.get_asset(r_unk.asset_id)["status"] == "pending_review"

    # #17: Explicit False -> rejected with violation reason
    r_false = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "lim_false.mp3", 0.5, 180.0),
        source_platform="ZapSplat", asset_type="sfx", title="Limit False",
        source_url="https://www.zapsplat.com/sound/lim-false/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed", ai_usage_compliant=True,
        source_specific={"license_tier": "basic", "account_download_limit_respected": False},
    )
    with pytest.raises(LicenseGateError, match="download limit violation"):
        tmp_lib.approve_asset(r_false.asset_id, approved_by="user")
    assert tmp_lib.get_asset(r_false.asset_id)["status"] == "pending_review"

    # #16: Explicit True -> passes & approves cleanly!
    r_true = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "lim_true.mp3", 0.5, 195.0),
        source_platform="ZapSplat", asset_type="sfx", title="Limit True",
        source_url="https://www.zapsplat.com/sound/lim-true/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_std],
        commercial_use="allowed", reuse_allowed="allowed", ai_usage_compliant=True,
        source_specific={"license_tier": "basic", "account_download_limit_respected": True},
    )
    assert tmp_lib.approve_asset(r_true.asset_id, approved_by="user")["status"] == "approved"


# ===========================================================================
# CORE IMPORT, DEDUP, ORIGINAL IMMUTABILITY, SECRETS & REUSE
# ===========================================================================

def test_core_dedup_secrets_and_original_immutability(tmp_lib: AudioLibraryManager, tmp_path: Path):
    src = _make_wav(tmp_path / "hallway_footsteps.wav", 0.8, 200.0)
    orig_bytes = src.read_bytes()
    orig_sha = hashlib.sha256(orig_bytes).hexdigest()
    copy_src = tmp_path / "renamed_copy.wav"
    shutil.copy2(src, copy_src)

    # Secret rejected cleanly without polluting registry
    with pytest.raises(SecretInMetadataError):
        tmp_lib.import_local_file(src, source_platform="BigSoundBank", asset_type="sfx", title="Bad", notes="PHPSESSID=secret123456")
    assert tmp_lib.summary()["total_assets"] == 0

    # Exact duplicate returns existing asset ID
    r1 = tmp_lib.import_local_file(src, source_platform="BigSoundBank", asset_type="foley", title="Hallway Footsteps")
    assert r1.asset_id == "FOL-0001" and r1.asset["sha256"] == orig_sha
    r2 = tmp_lib.import_local_file(copy_src, source_platform="BigSoundBank", asset_type="foley", title="Renamed Copy")
    assert r2.is_exact_duplicate is True and r2.asset_id == "FOL-0001"
    assert tmp_lib.summary()["total_assets"] == 1

    # Near duplicate flagged without deleting either file
    near = _make_wav(tmp_path / "hallway_footsteps_v2.wav", 0.82, 205.0)
    r3 = tmp_lib.import_local_file(near, source_platform="BigSoundBank", asset_type="foley", title="Hallway Footsteps 2")
    assert r3.asset_id == "FOL-0002" and len(r3.possible_duplicates) == 1

    # Original file untouched even after registering derived file
    derived = _make_wav(tmp_path / "trimmed.wav", 0.3, 200.0)
    drec = tmp_lib.register_derived_file("FOL-0001", derived, operation="trim")
    assert drec["parent_sha256_verified"] == orig_sha
    assert src.read_bytes() == orig_bytes


def test_28_29_reuse_selective_attribution_and_pipeline_rejection(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev_son = _make_evidence(tmp_path / "s.txt", "Sonniss GDC v2.0")
    ev_bsb = _make_evidence(tmp_path / "b.html", "Free and Royalty Free CC0 1.0")
    ev_zs = _make_evidence(tmp_path / "z.html", "ZapSplat Standard License")

    a_son = tmp_lib.import_local_file(
        _make_wav(tmp_path / "son_hit.wav", 0.5, 90.0),
        source_platform="Sonniss", asset_type="sfx", title="Cinematic Hit",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2024", "license_effective_date": "2026-08-27", "license_version_matches_download_date": True},
    ).asset_id
    tmp_lib.approve_asset(a_son, approved_by="user")

    a_bsb = tmp_lib.import_local_file(
        _make_wav(tmp_path / "bsb_room.wav", 1.2, 130.0),
        source_platform="BigSoundBank", asset_type="ambience", title="Dark Room Tone",
        creator="Joseph SARDIN", source_url="https://bigsoundbank.com/sound-0001.html",
        license_name="CC0 1.0 Universal", license_evidence_files=[ev_bsb],
        commercial_use="allowed", reuse_allowed="allowed",
        source_specific={"free_and_royalty_free_verified": True},
    ).asset_id
    tmp_lib.approve_asset(a_bsb, approved_by="user")

    a_zs = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "zs_bgm.mp3", 1.5, 170.0),
        source_platform="ZapSplat", asset_type="bgm", title="Eerie Underscore",
        source_url="https://www.zapsplat.com/music/eerie-underscore/", download_date="2026-12-07",
        license_name="ZapSplat Standard License (Basic)", license_evidence_files=[ev_zs],
        commercial_use="allowed", reuse_allowed="allowed", ai_usage_compliant=True,
        source_specific={"license_tier": "basic", "account_download_limit_respected": True},
    ).asset_id
    tmp_lib.approve_asset(a_zs, approved_by="user")

    a_pend = tmp_lib.import_local_file(_make_wav(tmp_path / "p.wav", 0.4, 240.0), source_platform="BigSoundBank", asset_type="sfx", title="Pend").asset_id
    a_rej = tmp_lib.import_local_file(_make_wav(tmp_path / "r.wav", 0.4, 260.0), source_platform="BigSoundBank", asset_type="sfx", title="Rej").asset_id
    tmp_lib.reject_asset(a_rej, reason="noisy")
    a_quar = tmp_lib.import_local_file(_make_wav(tmp_path / "q.wav", 0.4, 280.0), source_platform="BigSoundBank", asset_type="sfx", title="Quar").asset_id
    tmp_lib.quarantine_asset(a_quar, reason="review")

    for bad_id in (a_pend, a_rej, a_quar):
        with pytest.raises(AssetNotApprovedError):
            select_approved_asset(tmp_lib, bad_id)
    assert check_no_unapproved_assets(tmp_lib, [a_son, a_pend])[0] is False
    assert validate_cue_sheet_against_registry(tmp_lib, {"cues": [{"cue_id": "C1", "layer": "sfx", "asset_id": a_rej}]})[0] is False

    # EP-001: Sonniss + BigSoundBank (NO ZapSplat)
    ep1 = tmp_path / "ep1" / "audio_usage_manifest.json"
    tmp_lib.record_project_usage(project_id="EP-001", asset_id=a_son, scene_id="S1", usage_type="sfx", start_ms=1000, end_ms=1500, project_manifest_path=ep1)
    tmp_lib.record_project_usage(project_id="EP-001", asset_id=a_bsb, scene_id="S1", usage_type="ambience", start_ms=0, end_ms=10000, project_manifest_path=ep1)
    attr1 = generate_project_attribution(tmp_lib, usage_manifest_path=ep1)
    assert "zapsplat" not in attr1.youtube_txt_path.read_text(encoding="utf-8").lower()
    assert "zapsplat" not in attr1.credits_md_path.read_text(encoding="utf-8").lower()
    assert attr1.mandatory_credit_lines == []

    # EP-002: Reuse same SFX-0001 + ZapSplat Basic (NO BigSoundBank)
    ep2 = tmp_path / "ep2" / "audio_usage_manifest.json"
    tmp_lib.record_project_usage(project_id="EP-002", asset_id=a_son, scene_id="S2", usage_type="sfx", project_manifest_path=ep2)
    tmp_lib.record_project_usage(project_id="EP-002", asset_id=a_zs, scene_id="S1", usage_type="bgm", project_manifest_path=ep2)
    assert [u["project_id"] for u in tmp_lib.get_asset(a_son)["used_in_projects"]] == ["EP-001", "EP-002"]

    attr2 = generate_project_attribution(tmp_lib, usage_manifest_path=ep2)
    yt2 = attr2.youtube_txt_path.read_text(encoding="utf-8")
    assert ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT in yt2
    assert "bigsoundbank" not in attr2.credits_md_path.read_text(encoding="utf-8").lower()

    # Voluntary CC0 toggle
    attr1_vol = generate_project_attribution(tmp_lib, usage_manifest_path=ep1, include_voluntary_cc0=True)
    assert "BigSoundBank.com" in attr1_vol.youtube_txt_path.read_text(encoding="utf-8")


# ===========================================================================
# VOICE B PLANNER & SEARCH (NON-REGRESSION)
# ===========================================================================

def test_voice_b_planner_metadata_search_and_no_forced_audio(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev = _make_evidence(tmp_path / "bsb.html", "Free and Royalty Free CC0 1.0")
    steps_id = tmp_lib.import_local_file(
        _make_wav(tmp_path / "steps.wav", 2.5, 160.0),
        source_platform="BigSoundBank", asset_type="sfx", title="Slow Hallway Footsteps",
        category="horror", horror_subcategory="psychological",
        source_url="https://bigsoundbank.com/sound-0771.html", license_name="CC0 1.0 Universal",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        source_specific={"free_and_royalty_free_verified": True},
        mood=["ominous", "tense"], intensity="medium", atmosphere=["abandoned_building"],
        sound_character=["dry", "hollow"], cinematic_function=["tension_building"],
        scene_context=["footsteps_in_dark_hallway"], voice_b_beats=["mystery", "escalation"],
        tags=["footsteps", "corridor"],
    ).asset_id
    tmp_lib.approve_asset(steps_id, approved_by="user")

    assert [h["asset_id"] for h in tmp_lib.search_assets(mood=["ominous"], intensity="medium", atmosphere=["abandoned_building"], scene_context=["footsteps_in_dark_hallway"])] == [steps_id]

    plan = build_audio_requirement_manifest(
        tmp_lib,
        project_id="EP-VB",
        scenes=[
            {"scene_id": "S1", "emotional_beat": "hook", "needs_bgm": True, "bgm_description": "Dark suspense underscore"},
            {"scene_id": "S2", "emotional_beat": "mystery"},  # narration-only, NO forced BGM/SFX!
            {"scene_id": "S3", "emotional_beat": "escalation", "needs_sfx": True, "sfx_description": "Langkah kaki di lorong bangunan kosong", "scene_context": ["footsteps_in_dark_hallway"]},
            {"scene_id": "S4", "emotional_beat": "climax", "needs_silence": True},
            {"scene_id": "S5", "emotional_beat": "reveal_payoff", "needs_ambience": True, "ambience_description": "Angin malam sunyi"},
        ],
    )
    assert all(r["scene_id"] != "S2" for r in plan["requirements"])
    assert next(r for r in plan["requirements"] if r["scene_id"] == "S3")["selected_asset_id"] == steps_id
    s4 = next(r for r in plan["requirements"] if r["scene_id"] == "S4")
    assert s4["audio_role"] == "SILENCE" and "voice" not in s4["affected_layers"]
    assert validate_project_audio_plan(tmp_lib, plan)["valid_no_unapproved"] is True

    # Guideline warning (> 10 new manual downloads)
    big = build_audio_requirement_manifest(
        tmp_lib, project_id="EP-BIG",
        scenes=[{"scene_id": f"S{i}", "emotional_beat": "mystery", "needs_sfx": True, "sfx_description": f"unique metallic latch {i}"} for i in range(11)],
    )
    assert big["summary"]["exceeds_guideline_target"] is True


# ===========================================================================
# DISABLED DOWNLOADERS, LEGACY/INTERNAL BLOCKLIST & LIVE CLI (Phase 3E.1 #22–#30)
# ===========================================================================

def test_22_no_network_imports_and_disabled_legacy_downloaders():
    forbidden = {"urllib", "requests", "httpx", "aiohttp", "http", "socket", "playwright", "selenium"}
    for pf in (WORKSPACE_ROOT / "audio_library").glob("*.py"):
        tree = ast.parse(pf.read_text(encoding="utf-8"), filename=str(pf))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for a in node.names:
                    assert a.name.split(".")[0] not in forbidden, f"Forbidden import {a.name} in {pf.name}"
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in forbidden, f"Forbidden import-from {node.module} in {pf.name}"

    with pytest.raises(AutomatedDownloadProhibitedError):
        AudioLibraryManager().import_local_file("https://www.zapsplat.com/file.mp3", source_platform="ZapSplat", asset_type="sfx", title="Remote")

    scratch_dir = Path(r"C:\Users\mfirm\.gemini\antigravity\brain\e4094ff6-43ba-462d-9abb-688753b46ed4\scratch")
    try:
        scratch_accessible = scratch_dir.exists()
    except PermissionError:
        import warnings

        warnings.warn(
            "Skipping optional external scratch disabled-downloader probe because "
            f"access to prior session folder {scratch_dir} is restricted in this sandbox.",
            RuntimeWarning,
            stacklevel=1,
        )
        scratch_accessible = False
    if scratch_accessible:
        for sname in ("stage_and_verify_assets.py", "fetch_missing_5.py", "discover_candidates.py", "capture_screenshots.py"):
            sp = scratch_dir / sname
            if sp.exists():
                proc = subprocess.run([sys.executable, str(sp)], capture_output=True, text=True, timeout=10)
                assert proc.returncode != 0 and "DISABLED IN PHASE 3E" in proc.stderr
        spec = importlib.util.spec_from_file_location("disabled_stage", scratch_dir / "stage_and_verify_assets.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        assert mod.is_html_bytes(b"<!doctype html>") is True


def test_23_24_25_26_27_30_live_blocklist_isolation_references_and_cli(tmp_path: Path):
    live_mgr = AudioLibraryManager()
    reg_before = _sha256(live_mgr.registry_path)

    # #23: Blocklist indexes 43 workspace legacy + 9 staged-only (8 Mixkit + 1 BSB) + 78 unique internal = 130 unique SHA-256!
    blocked = live_mgr.load_blocked_hash_index()
    assert len(blocked) == 130

    # Non-whitelisted sources blocked
    for bad_src in ("Mixkit", "Pixabay", "OpenGameArt", "Freesound"):
        with pytest.raises(SourceNotWhitelistedError):
            live_mgr.import_local_file(_make_wav(tmp_path / f"{bad_src}.wav"), source_platform=bad_src, asset_type="sfx", title="No")

    # Attempting to import a REAL legacy Mixkit, OpenGameArt, BigSoundBank Phase 3C, TTS Charon, benchmark dummy, or reference slice is REJECTED!
    forbidden_real_files = [
        WORKSPACE_ROOT / "docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/dark-ambient/dark-ambient-selpan-drone-01.mp3",
        WORKSPACE_ROOT / "cartoon-short-kit/public/audio-library/bgm/dark-ambient/dark-shrine-ambient-loop-cc0-01.mp3",
        WORKSPACE_ROOT / "cartoon-short-kit/public/audio-library/ambience/outdoor/night-after-rain-outdoor-01.wav",
        WORKSPACE_ROOT / "production/.tts-cache/live-test-01/aud01_raw.wav",
        WORKSPACE_ROOT / "cartoon-short-kit/public/benchmark_dummy_6s.wav",
        WORKSPACE_ROOT / "references/analysis/reference_01/rea/sfx/sfx_01.wav",
    ]
    for fp in forbidden_real_files:
        assert fp.is_file(), f"Expected workspace file missing: {fp}"
        with pytest.raises(SourceNotWhitelistedError, match="Blocked import"):
            live_mgr.import_local_file(fp, source_platform="BigSoundBank", asset_type="sfx", title="Sneaky Import")

    # Confirm staged-only Mixkit & BigSoundBank hashes are present in blocked index
    mx_m = json.loads((WORKSPACE_ROOT / "production/audio-library/legacy-quarantine/mixkit/LEGACY_QUARANTINE_MANIFEST.json").read_text(encoding="utf-8"))
    for item in mx_m["scratch_staged_only_assets"]:
        assert item["sha256"] in blocked
    unk_m = json.loads((WORKSPACE_ROOT / "production/audio-library/legacy-quarantine/unknown/LEGACY_QUARANTINE_MANIFEST.json").read_text(encoding="utf-8"))
    for item in unk_m["scratch_staged_only_assets"]:
        assert item["sha256"] in blocked

    # #24 & #25: Live search(approved_only=True) & Voice B planner NEVER return legacy/TTS/benchmark files
    assert live_mgr.search_assets(approved_only=True) == []
    with pytest.raises(AssetNotApprovedError):
        live_mgr.get_approved_asset("BGM-01")
    with pytest.raises(AssetNotApprovedError):
        live_mgr.get_approved_asset("AMB-03")

    live_plan = build_audio_requirement_manifest(
        live_mgr, project_id="CHECK-LIVE",
        scenes=[{"scene_id": "S1", "emotional_beat": "mystery", "needs_bgm": True, "needs_ambience": True, "needs_sfx": True}],
    )
    assert all(r["selected_asset_id"] is None for r in live_plan["requirements"])

    # Real asset_registry.json was NEVER mutated by blocked imports!
    assert _sha256(live_mgr.registry_path) == reg_before

    # All legacy Phase 3D prototype paths remain intact & integrity check passes 43/43
    cue = json.loads((WORKSPACE_ROOT / "production/audio-prototypes/phase3d/AUD01_audio_cue_sheet.json").read_text(encoding="utf-8"))
    for c in cue.get("cues", []):
        if c.get("relative_path"):
            assert (WORKSPACE_ROOT / c["relative_path"]).is_file()
    assert live_mgr.verify_integrity()["ok"] is True

    # #30: Existing + new CLI commands work cleanly (including --claimed-revision!)
    assert cli_main(["status"]) == 0
    assert cli_main(["verify-integrity"]) == 0
    assert cli_main(["resolve-sonniss-version", "2023-10-22", "--claimed-revision", "pre_2024_amendment"]) == 0
    assert cli_main(["resolve-sonniss-version", "2024-03-15", "--claimed-revision", "amended_2024-01-28"]) == 0
    assert cli_main(["resolve-sonniss-version", "2024-03-15", "--claimed-revision", "pre_2024_amendment"]) == 2
    assert cli_main(["resolve-sonniss-version", "2026-08-26"]) == 0
    assert cli_main(["resolve-sonniss-version", "2026-08-27"]) == 0
    assert cli_main(["resolve-sonniss-version", "2026-12-07", "--claimed-version", "2.0"]) == 0
    assert cli_main(["resolve-sonniss-version", "2026-12-07", "--claimed-version", "GDC-2024-v1"]) == 2
    assert cli_main(["resolve-sonniss-version", "2023-10-21"]) == 2
    assert cli_main(["resolve-sonniss-version", "2018-04-10"]) == 2


# ===========================================================================
# PHASE 3E.1.2 — SONNISS DISTRIBUTION RIGHTS VS. INTERNAL STUDIO POLICY
# ===========================================================================

@pytest.mark.parametrize(
    "dl_date,exp_ver,exp_rev,exp_free_present,exp_free_removed,exp_resale_prohib,exp_explicit_prohib,exp_written_ref,exp_status",
    [
        (
            "2023-10-22",
            "1.0",
            "pre_2024_amendment",
            True,
            False,
            True,
            False,
            None,
            "free_distribution_right_present_resale_prohibited",
        ),
        (
            "2024-01-27",
            "1.0",
            "pre_2024_amendment",
            True,
            False,
            True,
            False,
            None,
            "free_distribution_right_present_resale_prohibited",
        ),
        (
            "2024-01-28",
            "1.0",
            "amended_2024-01-28",
            False,
            True,
            True,
            False,
            None,
            "free_distribution_right_removed_resale_prohibited",
        ),
        (
            "2026-08-26",
            "1.0",
            "amended_2024-01-28",
            False,
            True,
            True,
            False,
            None,
            "free_distribution_right_removed_resale_prohibited",
        ),
        (
            "2026-08-27",
            "2.0",
            "effective_2026-08-27",
            False,
            True,
            True,
            True,
            True,
            "explicit_distribution_prohibition_absent_written_permission",
        ),
        (
            "2026-12-07",
            "2.0",
            "effective_2026-08-27",
            False,
            True,
            True,
            True,
            True,
            "explicit_distribution_prohibition_absent_written_permission",
        ),
    ],
)
def test_phase3e1_2_sonniss_resolver_distribution_rights_matrix(
    dl_date: str,
    exp_ver: str,
    exp_rev: str,
    exp_free_present: bool,
    exp_free_removed: bool,
    exp_resale_prohib: bool,
    exp_explicit_prohib: bool,
    exp_written_ref: bool | None,
    exp_status: str,
):
    res = resolve_sonniss_license_version(dl_date)
    assert res.status == "version_verified"
    assert res.resolved_version == exp_ver
    assert res.resolved_revision == exp_rev
    assert res.free_distribution_right_present is exp_free_present
    assert res.free_distribution_right_removed is exp_free_removed
    assert res.original_form_resale_prohibited is exp_resale_prohib
    assert res.explicit_distribution_prohibition_present is exp_explicit_prohib
    assert res.written_permission_exception_referenced is exp_written_ref
    assert res.distribution_rights_status == exp_status
    assert res.synchronized_project_use_allowed is True
    assert res.verbatim_clause_text_verified_locally is False
    assert res.studio_raw_sfx_distribution_allowed is False


def test_phase3e1_2_sonniss_v1_pre_amendment_license_vs_studio_policy(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev = _make_evidence(tmp_path / "son_pre.txt", "Sonniss GDC v1.0 pre-2024 archive snapshot")

    # Synchronized audiovisual project use ALLOWED
    for idx, mode in enumerate(("audiovisual_project", "synchronized_media")):
        imp_ok = tmp_lib.import_local_file(
            _make_wav(tmp_path / f"pre_sync_{idx}.wav", 0.5, 110.0 + idx * 7),
            source_platform="Sonniss", asset_type="sfx", title=f"Pre Sync {mode}",
            source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
            license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
            license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
            intended_distribution_mode=mode, ai_usage_compliant=True,
            source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
        )
        assert imp_ok.asset["license_free_distribution_right_present"] is True
        assert imp_ok.asset["license_original_form_resale_prohibited"] is True
        assert imp_ok.asset["license_explicit_distribution_prohibition_present"] is False
        assert imp_ok.asset["license_distribution_rights_status"] == "free_distribution_right_present_resale_prohibited"
        assert imp_ok.asset["distribution_restriction_source"] == "internal_studio_policy_only"
        assert imp_ok.asset["raw_sfx_distribution_allowed_by_studio"] is False
        g_ok = tmp_lib.check_license_gate(imp_ok.asset_id)
        assert g_ok.eligible is True
        assert g_ok.license_rights_valid is True
        assert g_ok.studio_policy_compliant is True
        assert g_ok.distribution_restriction_source is None
        assert tmp_lib.approve_asset(imp_ok.asset_id, approved_by="user")["status"] == "approved"

    # Non-sale raw distribution mode (`raw_asset_pack`): rejected by INTERNAL STUDIO POLICY ONLY (NOT broad license ban!)
    imp_raw = tmp_lib.import_local_file(
        _make_wav(tmp_path / "pre_raw.wav", 0.5, 145.0),
        source_platform="Sonniss", asset_type="sfx", title="Pre Raw Pack",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack", ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    g_raw = tmp_lib.check_license_gate(imp_raw.asset_id)
    assert g_raw.eligible is False
    assert g_raw.license_rights_valid is True  # Pre-amendment text included free distribution right!
    assert g_raw.studio_policy_compliant is False
    assert g_raw.license_reasons == []
    assert len(g_raw.studio_policy_reasons) == 1
    assert "[STUDIO POLICY]" in g_raw.studio_policy_reasons[0]
    assert g_raw.distribution_restriction_source == "internal_studio_policy_only"
    with pytest.raises(LicenseGateError, match="STUDIO POLICY"):
        tmp_lib.approve_asset(imp_raw.asset_id, approved_by="user")

    # Original-form resale (`sfx_resale`): distinct from free distribution -> prohibited by LICENSE AND STUDIO POLICY!
    imp_sale = tmp_lib.import_local_file(
        _make_wav(tmp_path / "pre_sale.wav", 0.5, 165.0),
        source_platform="Sonniss", asset_type="sfx", title="Pre Resale",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="sfx_resale", ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    assert imp_sale.asset["distribution_restriction_source"] == "license_and_studio_policy"
    g_sale = tmp_lib.check_license_gate(imp_sale.asset_id)
    assert g_sale.eligible is False
    assert g_sale.license_rights_valid is False
    assert g_sale.studio_policy_compliant is False
    assert g_sale.distribution_restriction_source == "license_and_studio_policy"
    assert any("selling SFX in their original form" in r for r in g_sale.license_reasons)
    assert any("[STUDIO POLICY]" in r for r in g_sale.studio_policy_reasons)


def test_phase3e1_2_sonniss_v1_amended_and_v2_distribution_distinction(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev = _make_evidence(tmp_path / "son_ev.txt", "Sonniss GDC official license snapshot")
    perm = _make_evidence(tmp_path / "son_perm.txt", "Signed written permission from Sonniss for test fixture")

    # Version 1.0 amended_2024-01-28: synchronized use passes
    imp_am_ok = tmp_lib.import_local_file(
        _make_wav(tmp_path / "am_ok.wav", 0.5, 180.0),
        source_platform="Sonniss", asset_type="sfx", title="Amended Sync",
        source_url="https://gdc.sonniss.com/", download_date="2024-03-15",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="synchronized_media", ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2024-01-28", "license_version_matches_download_date": True,
        },
    )
    assert imp_am_ok.asset["license_free_distribution_right_present"] is False
    assert imp_am_ok.asset["license_explicit_distribution_prohibition_present"] is False
    assert imp_am_ok.asset["license_distribution_rights_status"] == "free_distribution_right_removed_resale_prohibited"
    assert imp_am_ok.asset["distribution_restriction_source"] == "license_right_removed_and_studio_policy"
    assert tmp_lib.approve_asset(imp_am_ok.asset_id, approved_by="user")["status"] == "approved"

    # Version 1.0 amended_2024-01-28 + non-sale raw distribution -> free distribution right removed (NOT equated to v2.0 clause!)
    imp_am_raw = tmp_lib.import_local_file(
        _make_wav(tmp_path / "am_raw.wav", 0.5, 192.0),
        source_platform="Sonniss", asset_type="sfx", title="Amended Raw Pack",
        source_url="https://gdc.sonniss.com/", download_date="2024-03-15",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="sound_library", ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2024-01-28", "license_version_matches_download_date": True,
        },
    )
    g_am_raw = tmp_lib.check_license_gate(imp_am_raw.asset_id)
    assert g_am_raw.eligible is False
    assert g_am_raw.license_rights_valid is False
    assert g_am_raw.studio_policy_compliant is False
    assert g_am_raw.distribution_restriction_source == "license_right_removed_and_studio_policy"
    assert any("FREE DISTRIBUTION RIGHT REMOVED" in r and "NOT equated with Version 2.0" in r for r in g_am_raw.license_reasons)

    # Version 1.0 amended_2024-01-28 + sfx_resale -> license_and_studio_policy
    imp_am_sale = tmp_lib.import_local_file(
        _make_wav(tmp_path / "am_sale.wav", 0.5, 204.0),
        source_platform="Sonniss", asset_type="sfx", title="Amended Resale",
        source_url="https://gdc.sonniss.com/", download_date="2026-08-26",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="sfx_resale", ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2024-01-28", "license_version_matches_download_date": True,
        },
    )
    g_am_sale = tmp_lib.check_license_gate(imp_am_sale.asset_id)
    assert g_am_sale.eligible is False
    assert g_am_sale.license_rights_valid is False
    assert g_am_sale.distribution_restriction_source == "license_and_studio_policy"

    # Version 2.0 effective_2026-08-27 + raw_asset_pack -> explicit prohibition WITHOUT written permission
    imp_v2_raw = tmp_lib.import_local_file(
        _make_wav(tmp_path / "v2_raw.wav", 0.5, 216.0),
        source_platform="Sonniss", asset_type="sfx", title="V2 Raw Pack",
        source_url="https://gdc.sonniss.com/", download_date="2026-08-27",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="template_pack_raw_sfx", ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2026-08-27", "license_version_matches_download_date": True,
        },
    )
    assert imp_v2_raw.asset["license_explicit_distribution_prohibition_present"] is True
    assert imp_v2_raw.asset["license_distribution_rights_status"] == "explicit_distribution_prohibition_absent_written_permission"
    g_v2_raw = tmp_lib.check_license_gate(imp_v2_raw.asset_id)
    assert g_v2_raw.eligible is False
    assert g_v2_raw.license_rights_valid is False
    assert g_v2_raw.studio_policy_compliant is False
    assert g_v2_raw.distribution_restriction_source == "license_and_studio_policy"
    assert any("sublicensing" in r and "written permission" in r for r in g_v2_raw.license_reasons)

    # Version 2.0 + raw_asset_pack WITH saved written permission -> license_rights_valid=True, YET studio policy still blocks!
    imp_v2_perm = tmp_lib.import_local_file(
        _make_wav(tmp_path / "v2_perm.wav", 0.5, 228.0),
        source_platform="Sonniss", asset_type="sfx", title="V2 Written Perm Raw",
        source_url="https://gdc.sonniss.com/", download_date="2026-12-07",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="2.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack", ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2026-08-27", "license_version_matches_download_date": True,
            "distribution_written_permission_evidence_paths": [str(perm)],
        },
    )
    g_v2_perm = tmp_lib.check_license_gate(imp_v2_perm.asset_id)
    assert g_v2_perm.license_rights_valid is True
    assert g_v2_perm.studio_policy_compliant is False
    assert g_v2_perm.eligible is False
    assert g_v2_perm.distribution_restriction_source == "written_permission_exception_studio_still_prohibits"


def test_phase3e1_2_contradictory_metadata_cc0_guard_and_backward_compat(tmp_lib: AudioLibraryManager, tmp_path: Path):
    ev_son = _make_evidence(tmp_path / "son.txt", "Sonniss GDC archive snapshot")
    ev_bsb = _make_evidence(tmp_path / "bsb.html", "<html>Free and Royalty Free CC0 1.0</html>")

    # 1. Falsely claiming v2.0 explicit prohibition or license_and_studio_policy on v1.0 pre_2024_amendment is rejected!
    imp_false = tmp_lib.import_local_file(
        _make_wav(tmp_path / "false_dist.wav", 0.5, 244.0),
        source_platform="Sonniss", asset_type="sfx", title="False Broad Prohibition Claim",
        source_url="https://gdc.sonniss.com/", download_date="2023-11-15",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        license_explicit_distribution_prohibition_present=True,
        distribution_restriction_source="license_and_studio_policy",
        raw_sfx_distribution_allowed_by_studio=True,
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    g_false = tmp_lib.check_license_gate(imp_false.asset_id)
    assert g_false.eligible is False
    assert any("license_explicit_distribution_prohibition_present" in r for r in g_false.license_reasons)
    assert any("distribution_restriction_source" in r for r in g_false.license_reasons)
    assert any("raw_sfx_distribution_allowed_by_studio" in r for r in g_false.studio_policy_reasons)

    # 2. BigSoundBank CC0 & ZapSplat CC0 + raw_asset_pack blocked by INTERNAL STUDIO POLICY ONLY (no fabricated CC0 prohibition!)
    ev_zcc0 = _make_evidence(tmp_path / "zcc0.html", "<html>CC0 1.0 Universal Public Domain</html>")
    imp_cc0_raw = tmp_lib.import_local_file(
        _make_wav(tmp_path / "cc0_raw.wav", 0.5, 256.0),
        source_platform="BigSoundBank", asset_type="ambience", title="CC0 Raw Pack Attempt",
        source_url="https://bigsoundbank.com/sound-0123.html", download_date="2026-12-07",
        license_name="Creative Commons CC0 1.0 Universal", license_evidence_files=[ev_bsb],
        commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack",
        source_specific={"free_and_royalty_free_verified": True},
    )
    g_cc0_raw = tmp_lib.check_license_gate(imp_cc0_raw.asset_id)
    assert g_cc0_raw.license_rights_valid is True
    assert g_cc0_raw.studio_policy_compliant is False
    assert g_cc0_raw.eligible is False
    assert g_cc0_raw.distribution_restriction_source == "internal_studio_policy_only"

    imp_zcc0_raw = tmp_lib.import_local_file(
        _make_mp3(tmp_path / "zcc0_raw.mp3", 0.5, 262.0),
        source_platform="ZapSplat", asset_type="sfx", title="ZapSplat CC0 Raw Attempt",
        source_url="https://www.zapsplat.com/sound/cc0-raw/", download_date="2026-12-07",
        license_name="Creative Commons CC0 1.0 Universal", license_evidence_files=[ev_zcc0],
        commercial_use="allowed", reuse_allowed="allowed", attribution_required=False,
        intended_distribution_mode="raw_asset_pack",
        source_specific={"license_tier": "cc0", "zapsplat_cc0_verified": True},
    )
    g_zcc0_raw = tmp_lib.check_license_gate(imp_zcc0_raw.asset_id)
    assert g_zcc0_raw.license_rights_valid is True
    assert g_zcc0_raw.studio_policy_compliant is False
    assert g_zcc0_raw.eligible is False
    assert g_zcc0_raw.distribution_restriction_source == "internal_studio_policy_only"

    # 2b. Amended 2024-01-28 falsely claiming v2.0 explicit prohibition or license_and_studio_policy on non-sale mode is rejected
    imp_am_false = tmp_lib.import_local_file(
        _make_wav(tmp_path / "am_false.wav", 0.5, 266.0),
        source_platform="Sonniss", asset_type="sfx", title="Amended False Explicit Claim",
        source_url="https://gdc.sonniss.com/", download_date="2024-06-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        license_explicit_distribution_prohibition_present=True,
        distribution_restriction_source="license_and_studio_policy",
        ai_usage_compliant=True,
        source_specific={
            "is_gdc_bundle": True, "bundle_name": "GDC 2024",
            "license_effective_date": "2024-01-28", "license_version_matches_download_date": True,
        },
    )
    g_am_false = tmp_lib.check_license_gate(imp_am_false.asset_id)
    assert g_am_false.eligible is False
    assert any("license_explicit_distribution_prohibition_present" in r for r in g_am_false.license_reasons)
    assert any("distribution_restriction_source" in r for r in g_am_false.license_reasons)

    # 2c. Unverified historical date (2023-10-21) + raw_asset_pack does NOT fabricate a license distribution clause
    imp_unv_raw = tmp_lib.import_local_file(
        _make_wav(tmp_path / "unv_raw.wav", 0.5, 268.0),
        source_platform="Sonniss", asset_type="sfx", title="Unverified Date Raw",
        source_url="https://gdc.sonniss.com/", download_date="2023-10-21",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack", ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    assert imp_unv_raw.asset["license_distribution_rights_status"] == "unverified"
    g_unv_raw = tmp_lib.check_license_gate(imp_unv_raw.asset_id)
    assert g_unv_raw.eligible is False
    assert g_unv_raw.studio_policy_compliant is False
    assert g_unv_raw.distribution_restriction_source == "internal_studio_policy_only"
    assert any("historical_version_unverified" in r for r in g_unv_raw.license_reasons)

    # 2d. `update_asset_metadata` auto-syncs `distribution_restriction_source` when mode changes on Sonniss
    imp_sync_mode = tmp_lib.import_local_file(
        _make_wav(tmp_path / "sync_mode.wav", 0.5, 270.0),
        source_platform="Sonniss", asset_type="sfx", title="Mode Update Sync",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-10",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    assert imp_sync_mode.asset["distribution_restriction_source"] == "internal_studio_policy_only"
    tmp_lib.update_asset_metadata(imp_sync_mode.asset_id, {"intended_distribution_mode": "sfx_resale"})
    assert tmp_lib.get_asset(imp_sync_mode.asset_id)["distribution_restriction_source"] == "license_and_studio_policy"
    tmp_lib.update_asset_metadata(imp_sync_mode.asset_id, {"intended_distribution_mode": "audiovisual_project"})
    assert tmp_lib.get_asset(imp_sync_mode.asset_id)["distribution_restriction_source"] == "internal_studio_policy_only"

    # 3. Backward compatibility: legacy metadata dict OMITTING all 7 Phase 3E.1.2 optional fields
    #    still passes gate for synchronized use and still enforces revision-specific rejection on raw mode!
    new_optional_keys = (
        "license_free_distribution_right_present",
        "license_original_form_resale_prohibited",
        "license_explicit_distribution_prohibition_present",
        "license_distribution_rights_status",
        "distribution_restriction_source",
        "raw_sfx_distribution_allowed_by_studio",
        "license_clause_text_verified_locally",
    )
    imp_legacy_meta = tmp_lib.import_local_file(
        _make_wav(tmp_path / "legacy_meta.wav", 0.5, 272.0),
        source_platform="Sonniss", asset_type="sfx", title="Legacy Pre-3E1.2 Metadata",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev_son], commercial_use="allowed", reuse_allowed="allowed",
        ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    reg = tmp_lib.load_registry()
    for a in reg["assets"]:
        if a["asset_id"] == imp_legacy_meta.asset_id:
            for k in new_optional_keys:
                a.pop(k, None)
    tmp_lib.save_registry(reg)
    g_leg = tmp_lib.check_license_gate(imp_legacy_meta.asset_id)
    assert g_leg.eligible is True and g_leg.license_rights_valid is True and g_leg.studio_policy_compliant is True
    tmp_lib.approve_asset(imp_legacy_meta.asset_id, approved_by="user")

    # 4. Runtime pipeline guard: mutating an already-approved asset to raw mode blocks `get_approved_asset`
    tmp_lib.update_asset_metadata(imp_legacy_meta.asset_id, {"intended_distribution_mode": "raw_asset_pack"})
    with pytest.raises(AssetNotApprovedError, match="standalone raw distribution"):
        select_approved_asset(tmp_lib, imp_legacy_meta.asset_id)

    # 5. Legacy custom schedule without new Phase 3E.1.2 keys still resolves via revision fallback
    legacy_sched = [
        {
            "version": "1.0",
            "revision": "pre_2024_amendment",
            "effective_from": None,
            "earliest_verified_date": "2023-10-22",
            "effective_until": "2024-01-27",
            "explicit_ai_clause_present": False,
            "ai_training_right_granted": False,
            "free_distribution_right_removed": False,
        }
    ]
    r_leg = resolve_sonniss_license_version("2023-12-15", schedule=legacy_sched)
    assert r_leg.status == "version_verified"
    assert r_leg.free_distribution_right_present is True
    assert r_leg.explicit_distribution_prohibition_present is False
    assert r_leg.studio_raw_sfx_distribution_allowed is False


def test_phase3e1_2_cli_check_gate_and_resolver_json(tmp_lib: AudioLibraryManager, tmp_path: Path, capsys):
    ev = _make_evidence(tmp_path / "ev.txt", "Sonniss GDC official license snapshot")
    imp = tmp_lib.import_local_file(
        _make_wav(tmp_path / "cli_pre_raw.wav", 0.5, 298.0),
        source_platform="Sonniss", asset_type="sfx", title="CLI Pre Raw",
        source_url="https://gdc.sonniss.com/", download_date="2023-12-01",
        license_name="Sonniss GDC Game Audio Bundle License", license_version="1.0",
        license_evidence_files=[ev], commercial_use="allowed", reuse_allowed="allowed",
        intended_distribution_mode="raw_asset_pack", ai_usage_compliant=True,
        source_specific={"is_gdc_bundle": True, "bundle_name": "GDC 2023", "license_version_matches_download_date": True},
    )
    capsys.readouterr()
    rc_gate = cli_main(["--library-root", str(tmp_lib.library_root), "check-gate", imp.asset_id])
    assert rc_gate == 2
    out_gate = json.loads(capsys.readouterr().out)
    assert out_gate["eligible"] is False
    assert out_gate["license_rights_valid"] is True
    assert out_gate["studio_policy_compliant"] is False
    assert out_gate["distribution_restriction_source"] == "internal_studio_policy_only"
    assert out_gate["license_reasons"] == []
    assert len(out_gate["studio_policy_reasons"]) == 1

    rc_rsv = cli_main(["resolve-sonniss-version", "2024-03-15"])
    assert rc_rsv == 0
    out_rsv = json.loads(capsys.readouterr().out)
    assert out_rsv["resolved_revision"] == "amended_2024-01-28"
    assert out_rsv["license_free_distribution_right_present"] is False
    assert out_rsv["license_explicit_distribution_prohibition_present"] is False
    assert out_rsv["studio_raw_sfx_distribution_allowed"] is False
    assert out_rsv["verbatim_clause_text_verified_locally"] is False

