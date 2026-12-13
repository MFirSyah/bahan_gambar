"""Automated offline tests for `SIAP_UPLOAD` flat single-folder packaging & pipeline integration.

Covers mandatory Test Cases A–G plus error handling, Windows name sanitization,
and end-to-end automatic packaging after QA_PASSED:
  - Test A: Single Video (1 video -> `SIAP_UPLOAD/<Judul Video>/`)
  - Test B: Batch 3 Videos (standalone -> `SIAP_UPLOAD/<Nama Batch> (3 Videos)/`)
  - Test C: Batch 6 Videos (multipart -> `SIAP_UPLOAD/<Judul Series> (6 Parts)/` + ordered metadata)
  - Test D: Batch 9 Videos (multipart/standalone -> 1 folder, 9 MP4s, 1 `judul-deskripsi.txt`)
  - Test E: Resume after mid-packaging interruption (no re-copy, stale `.tmp` cleanup, no duplicate TXT)
  - Test F: SHA-256 identity + mismatch/corruption/missing/renamed-source checks
  - Test G: Batch separation (two distinct batches stay completely isolated, no root TXT)
  - Extra: QA gate blocking, duplicate filename rejection, metadata validation errors,
           destination conflict protection, unexpected subfolder rejection,
           automatic trigger in `run_render_queue` / `run_automated_batch`, CLI & single-episode packaging.

100% offline: ZERO TTS calls, ZERO video renders, all fixtures inside pytest `tmp_path`.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.config import EpisodeConfig
from pipeline.manifest import load_manifest, save_manifest
from pipeline.orchestrator import create_batch, run_render_queue
from pipeline.packager import (
    DEFAULT_UNPUBLISHED_LABEL,
    METADATA_TXT_FILENAME,
    PackagingError,
    compute_batch_folder_name,
    compute_sequence_padding_width,
    extract_episode_short_title,
    format_sequential_mp4_filename,
    package_batch,
    package_single_episode,
    render_metadata_txt,
    resolve_canonical_episode_order,
    sanitize_windows_name,
    validate_batch_metadata,
    verify_packaged_batch,
)


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _seed_qa_passed_batch(
    tmp_path: Path,
    *,
    batch_id: str,
    batch_type: str,
    titles: list[str],
    series_title: str = "",
    batch_title: str = "",
    niche: str = "Horor & Misteri Psikologis",
    story_type: str = "fiction",
    siap_root: Path | None = None,
    youtube_urls: list[str] | None = None,
    rename_source_to_title: bool = False,
) -> tuple[Path, Path, dict[str, tuple[Path, str]]]:
    """Create a realistic offline batch with all episodes marked QA_PASSED and deterministic MP4 bytes."""
    batches_root = tmp_path / "batches"
    target_siap = siap_root or (tmp_path / "SIAP_UPLOAD")
    episodes_spec = []
    for idx, t in enumerate(titles, start=1):
        full_title = f"{series_title} — Part {idx}: {t}" if (batch_type == "multipart" and len(titles) > 1 and series_title) else t
        episodes_spec.append(
            {
                "episode_id": f"{batch_id}_ep{idx:02d}",
                "title": full_title,
                "hook": f"Hook misterius episode {idx} tentang {t} yang tidak bisa dijelaskan logika awal.",
                "premise": f"Premis unik episode {idx}: penyelidikan mendadak di balik {t}.",
                "conflict_or_question": f"Siapa yang meninggalkan jejak pada {t} di episode {idx}?",
                "tts_transcript": f"Narasi uji untuk {t} bagian {idx}.",
                "target_duration_s": 60.0,
            }
        )

    created = create_batch(
        batch_id=batch_id,
        batch_type=batch_type,
        niche=niche,
        story_type=story_type,
        episodes=episodes_spec,
        series_title=series_title,
        batch_title=batch_title,
        batches_root=batches_root,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "remotion_tmp",
        siap_upload_root=target_siap,
    )
    bdir = Path(created["batch_dir"])
    manifest, mf_path = load_manifest(bdir)
    source_map: dict[str, tuple[Path, str]] = {}

    for idx, eid in enumerate(manifest["episode_order"], start=1):
        ep = manifest["episodes"][eid]
        out_p = Path(ep["output_path"])
        out_p.parent.mkdir(parents=True, exist_ok=True)
        payload = (f"SYNTHETIC_MP4_PAYLOAD|{batch_id}|{eid}|part={idx}|title={titles[idx - 1]}|" * 400).encode("utf-8")
        actual_src = (out_p.parent / f"{sanitize_windows_name(titles[idx - 1])}.mp4") if rename_source_to_title else out_p
        actual_src.write_bytes(payload)
        digest = _sha256(actual_src)
        source_map[eid] = (actual_src, digest)

        qa_rep = {
            "schema_version": "2.0.0",
            "episode_id": eid,
            "mp4_path": str(out_p).replace("\\", "/"),
            "mp4_sha256": digest,
            "size_bytes": len(payload),
            "format_duration_s": 61.5,
            "passed": True,
            "failures": [],
        }
        qa_p = Path(ep["qa_report_path"])
        qa_p.parent.mkdir(parents=True, exist_ok=True)
        qa_p.write_text(json.dumps(qa_rep, indent=2), encoding="utf-8")

        ep["production_status"] = "QA_PASSED"
        ep["validation_status"] = "PASSED"
        ep["render_status"] = "SUCCEEDED"
        ep["qa_status"] = "PASSED"
        ep["duration_seconds"] = 61.5
        ep["mp4_sha256"] = digest
        ep["video_specs"] = {"size_bytes": len(payload), "size_mb": round(len(payload) / 1048576.0, 4)}
        if youtube_urls and idx - 1 < len(youtube_urls):
            ep["youtube_url"] = youtube_urls[idx - 1]

    save_manifest(manifest, mf_path)
    return bdir, target_siap, source_map


def _assert_flat_batch_folder(
    siap_root: Path,
    expected_folder_name: str,
    expected_mp4_names: list[str],
    *,
    expected_total_batch_folders: int = 1,
) -> Path:
    """Assert the mandatory flat single-folder-per-batch rule strictly."""
    assert siap_root.is_dir()
    root_entries = list(siap_root.iterdir())
    root_files = [e for e in root_entries if e.is_file()]
    root_dirs = [e for e in root_entries if e.is_dir()]
    assert root_files == [], f"No files (and NO global TXT!) may exist in SIAP_UPLOAD root; found: {root_files}"
    assert len(root_dirs) == expected_total_batch_folders, f"Expected {expected_total_batch_folders} batch folder(s), found: {[d.name for d in root_dirs]}"

    folder = siap_root / expected_folder_name
    assert folder.is_dir(), f"Missing expected batch folder: {folder}"

    children = list(folder.iterdir())
    subdirs = [c for c in children if c.is_dir()]
    assert subdirs == [], f"NO per-video subfolders allowed inside batch folder; found: {[d.name for d in subdirs]}"

    mp4s = sorted(c.name for c in children if c.is_file() and c.suffix.lower() == ".mp4")
    txts = sorted(c.name for c in children if c.is_file() and c.suffix.lower() == ".txt")
    others = [c.name for c in children if c.is_file() and c.suffix.lower() not in {".mp4", ".txt"}]

    assert others == [], f"Unexpected extra non-MP4/non-TXT files inside batch folder: {others}"
    assert mp4s == sorted(expected_mp4_names), f"MP4 list mismatch: {mp4s} != {sorted(expected_mp4_names)}"
    assert txts == [METADATA_TXT_FILENAME], f"Expected exactly ONE '{METADATA_TXT_FILENAME}', found: {txts}"
    return folder


# ---------------------------------------------------------------------------
# Test A — Single Video
# ---------------------------------------------------------------------------

def test_a_single_video_packaging(tmp_path: Path) -> None:
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_single_kamar",
        batch_type="standalone",
        titles=["Kamar Nomor Tujuh"],
    )
    res = package_batch(bdir)
    assert res["status"] == "COMPLETED"
    assert res["all_sha256_verified"] is True
    assert res["folder_name"] == "Kamar Nomor Tujuh"
    assert res["mp4_packaged_count"] == 1

    folder = _assert_flat_batch_folder(siap_root, "Kamar Nomor Tujuh", ["01_Kamar Nomor Tujuh.mp4"])
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "BATCH: KAMAR NOMOR TUJUH" in txt
    assert "TOTAL VIDEO: 1" in txt
    assert "JENIS: SINGLE VIDEO" in txt
    assert "VIDEO 01" in txt
    assert "NAMA FILE:\n01_Kamar Nomor Tujuh.mp4" in txt
    assert "JUDUL UTAMA:\nKamar Nomor Tujuh\n" in txt  # prefix must NOT leak into YouTube title
    assert f"YOUTUBE:\n{DEFAULT_UNPUBLISHED_LABEL}" in txt

    # Source file was COPIED (never moved or altered)
    src_path, src_sha = next(iter(src_map.values()))
    assert src_path.is_file()
    assert _sha256(src_path) == src_sha
    assert _sha256(folder / "01_Kamar Nomor Tujuh.mp4") == src_sha

    ver = verify_packaged_batch(bdir)
    assert ver["ok"] is True


# ---------------------------------------------------------------------------
# Test B — Batch 3 Videos (Standalone)
# ---------------------------------------------------------------------------

def test_b_batch_3_videos_standalone(tmp_path: Path) -> None:
    titles = ["Pintu Loteng", "Jam Dinding Mati", "Cermin Retak"]
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_20261207_tiga_cerita",
        batch_type="standalone",
        batch_title="Misteri Dini Hari",
        titles=titles,
    )
    res = package_batch(bdir)
    assert res["status"] == "COMPLETED"
    assert res["folder_name"] == "Misteri Dini Hari (3 Videos)"

    expected_mp4s = [f"{i:02d}_{t}.mp4" for i, t in enumerate(titles, start=1)]
    folder = _assert_flat_batch_folder(
        siap_root,
        "Misteri Dini Hari (3 Videos)",
        expected_mp4s,
    )
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "TOTAL VIDEO: 3" in txt
    assert "JENIS: STANDALONE BATCH" in txt
    assert re.findall(r"^VIDEO \d{2}$", txt, flags=re.MULTILINE) == ["VIDEO 01", "VIDEO 02", "VIDEO 03"]

    for idx, t in enumerate(titles, start=1):
        eid = f"batch_20261207_tiga_cerita_ep{idx:02d}"
        assert _sha256(folder / f"{idx:02d}_{t}.mp4") == src_map[eid][1]


# ---------------------------------------------------------------------------
# Test C — Batch 6 Videos (Multipart Series, non-alphabetical order check)
# ---------------------------------------------------------------------------

def test_c_batch_6_videos_multipart_order_and_metadata(tmp_path: Path) -> None:
    titles = [
        "Suara di Mesin Penjawab",
        "Gerbang yang Tergembok",
        "Kabel yang Terputus",
        "Catatan Kebiasaan",
        "Ruang di Atas Plafon",
        "Lampu ON AIR yang Menyala",
    ]
    urls = [
        "https://youtube.com/shorts/Cux6VBcxfR8",
        "https://youtube.com/shorts/DvZl7Ytzhuw",
        "https://youtube.com/shorts/WCAYF4d6E_4",
        "https://youtube.com/shorts/xAiKpQ_TQgo",
        "https://youtube.com/shorts/doPtYx9mf0o",
        "https://youtube.com/shorts/ecVazov4TkY",
    ]
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_siaran_sim",
        batch_type="multipart",
        series_title="Siaran Pukul 01.12",
        titles=titles,
        youtube_urls=urls,
    )
    res = package_batch(bdir)
    assert res["status"] == "COMPLETED"
    assert res["folder_name"] == "Siaran Pukul 01.12 (6 Parts)"
    assert res["mp4_packaged_count"] == 6

    expected_mp4s = [f"{i:02d}_{t}.mp4" for i, t in enumerate(titles, start=1)]
    folder = _assert_flat_batch_folder(
        siap_root,
        "Siaran Pukul 01.12 (6 Parts)",
        expected_mp4s,
    )
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "BATCH: SIARAN PUKUL 01.12" in txt
    assert "TOTAL VIDEO: 6" in txt
    assert "JENIS: MULTIPART SERIES" in txt

    # Exact sequential episode order (NOT alphabetical!)
    found_files = re.findall(r"NAMA FILE:\n(.+\.mp4)", txt)
    assert found_files == expected_mp4s

    # YouTube main titles must NOT include internal 01_ filename prefixes
    found_titles = re.findall(r"JUDUL UTAMA:\n(.+)", txt)
    assert all(not re.match(r"^\d{2,}_", mt) for mt in found_titles)

    found_urls = re.findall(r"YOUTUBE:\n(\S+)", txt)
    assert found_urls == urls

    found_blocks = re.findall(r"^VIDEO \d{2}$", txt, flags=re.MULTILINE)
    assert found_blocks == [f"VIDEO {i:02d}" for i in range(1, 7)]

    # Verify each block has 3 alt titles & distinct descriptions
    descs = re.findall(r"DESKRIPSI:\n(.*?)\n\nHASHTAG:", txt, flags=re.DOTALL)
    assert len(descs) == 6
    assert len({d.strip() for d in descs}) == 6

    assert verify_packaged_batch(bdir)["ok"] is True


# ---------------------------------------------------------------------------
# Test D — Batch 9 Videos
# ---------------------------------------------------------------------------

def test_d_batch_9_videos(tmp_path: Path) -> None:
    titles = [f"Misteri Stasiun {i}" for i in range(1, 10)]
    bdir, siap_root, _ = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_9_parts",
        batch_type="multipart",
        series_title="Jalur Kereta Terakhir",
        titles=titles,
    )
    res = package_batch(bdir)
    assert res["status"] == "COMPLETED"
    assert res["folder_name"] == "Jalur Kereta Terakhir (9 Parts)"

    folder = _assert_flat_batch_folder(
        siap_root,
        "Jalur Kereta Terakhir (9 Parts)",
        [f"{i:02d}_{t}.mp4" for i, t in enumerate(titles, start=1)],
    )
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "TOTAL VIDEO: 9" in txt
    assert re.findall(r"^VIDEO \d{2}$", txt, flags=re.MULTILINE) == [f"VIDEO {i:02d}" for i in range(1, 10)]
    assert verify_packaged_batch(bdir)["ok"] is True


# ---------------------------------------------------------------------------
# Test E — Resume After Interruption
# ---------------------------------------------------------------------------

def test_e_resume_after_interruption_skips_verified_and_cleans_tmp(tmp_path: Path) -> None:
    titles = ["Episode Satu", "Episode Dua", "Episode Tiga", "Episode Empat"]
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_resume_test",
        batch_type="multipart",
        series_title="Lorong Gelap",
        titles=titles,
    )
    copy_calls_run1: list[str] = []

    def _failing_copy(src: Path, dst_tmp: Path) -> None:
        copy_calls_run1.append(src.parent.parent.name)
        if len(copy_calls_run1) == 3:
            # Write partial bytes then crash mid-copy
            dst_tmp.write_bytes(b"PARTIAL_TRUNCATED")
            raise OSError("Simulated power loss during copy #3")
        dst_tmp.write_bytes(src.read_bytes())

    res1 = package_batch(bdir, copy_fn=_failing_copy, raise_on_error=False)
    assert res1["status"] == "FAILED"
    assert res1["all_sha256_verified"] is False
    assert res1["mp4_copied_count"] == 2
    assert res1["errors"][-1]["code"] == "COPY_FAILED"
    assert res1["errors"][-1]["episode_id"] == "batch_resume_test_ep03"

    # Simulate an orphan stale .tmp file left from a hard SIGKILL
    dest_dir = siap_root / "Lorong Gelap (4 Parts)"
    stale_tmp = dest_dir / ".Episode Tiga.mp4.part.99999.tmp"
    stale_tmp.write_bytes(b"ORPHAN_TMP")

    # Manifest must NOT claim COMPLETED
    mf1, _ = load_manifest(bdir)
    assert mf1["packaging"]["status"] == "FAILED"

    # Resume: ep01 & ep02 MUST be skipped (NOT re-copied), ep03 & ep04 copied!
    copy_calls_run2: list[str] = []

    def _tracking_copy(src: Path, dst_tmp: Path) -> None:
        copy_calls_run2.append(src.parent.parent.name)
        dst_tmp.write_bytes(src.read_bytes())

    res2 = package_batch(bdir, copy_fn=_tracking_copy)
    assert res2["status"] == "COMPLETED"
    assert res2["all_sha256_verified"] is True
    assert res2["mp4_skipped_verified_count"] == 2
    assert res2["mp4_copied_count"] == 2
    assert copy_calls_run2 == ["part_03", "part_04"]
    assert not stale_tmp.exists()
    assert stale_tmp.name in res2["stale_tmp_cleaned"]

    folder = _assert_flat_batch_folder(
        siap_root,
        "Lorong Gelap (4 Parts)",
        [f"{i:02d}_{t}.mp4" for i, t in enumerate(titles, start=1)],
    )
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert re.findall(r"^VIDEO \d{2}$", txt, flags=re.MULTILINE) == ["VIDEO 01", "VIDEO 02", "VIDEO 03", "VIDEO 04"]

    # Third run (idempotent re-run): 0 copies, metadata skipped!
    copy_calls_run3: list[str] = []
    res3 = package_batch(bdir, copy_fn=lambda s, d: copy_calls_run3.append(s.name))
    assert res3["status"] == "COMPLETED"
    assert res3["mp4_copied_count"] == 0
    assert res3["mp4_skipped_verified_count"] == 4
    assert res3["metadata_txt_action"] == "skipped_already_verified"
    assert copy_calls_run3 == []

    # Verify all hashes match source
    for idx, t in enumerate(titles, start=1):
        eid = f"batch_resume_test_ep{idx:02d}"
        assert _sha256(folder / f"{idx:02d}_{t}.mp4") == src_map[eid][1]


# ---------------------------------------------------------------------------
# Test F — SHA-256 Verification, Corruption, Missing & Renamed Source
# ---------------------------------------------------------------------------

def test_f_sha256_corrupt_copy_and_source_checks(tmp_path: Path) -> None:
    # 1. Corrupted copy (bit-flip during copy) must FAIL and NOT leave corrupt MP4 at destination
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_sha_copy",
        batch_type="standalone",
        titles=["Video Asli"],
    )

    def _corrupt_copy(src: Path, dst_tmp: Path) -> None:
        raw = bytearray(src.read_bytes())
        raw[0] ^= 0xFF
        dst_tmp.write_bytes(bytes(raw))

    with pytest.raises(PackagingError) as exc_info:
        package_batch(bdir, copy_fn=_corrupt_copy)
    assert exc_info.value.code == "COPY_SHA256_MISMATCH"
    assert not (siap_root / "Video Asli" / "01_Video Asli.mp4").exists()

    # 2. Tampered source MP4 (SHA-256 differs from QA manifest) must FAIL
    src_p, orig_sha = src_map["batch_sha_copy_ep01"]
    orig_bytes = src_p.read_bytes()
    tampered = bytearray(orig_bytes)
    tampered[-1] ^= 0xAA
    src_p.write_bytes(bytes(tampered))
    with pytest.raises(PackagingError) as exc_src:
        package_batch(bdir)
    assert exc_src.value.code == "SOURCE_SHA256_MISMATCH"

    # 3. Missing source MP4 must FAIL without generating a dummy substitute
    src_p.unlink()
    with pytest.raises(PackagingError) as exc_miss:
        package_batch(bdir)
    assert exc_miss.value.code == "SOURCE_MP4_MISSING"
    assert not (siap_root / "Video Asli" / "01_Video Asli.mp4").exists()

    # 4. Renamed source MP4 inside out/ resolves ONLY when SHA-256 matches manifest exactly
    bdir2, siap_root2, src_map2 = _seed_qa_passed_batch(
        tmp_path / "renamed",
        batch_id="batch_renamed",
        batch_type="multipart",
        series_title="Arsip Malam",
        titles=["Pita Pertama", "Pita Kedua"],
        rename_source_to_title=True,
    )
    res_ren = package_batch(bdir2)
    assert res_ren["status"] == "COMPLETED"
    assert all(e["source_resolution_mode"] == "out_dir_verified_sha256_match" for e in res_ren["episodes"])
    for idx, t in enumerate(["Pita Pertama", "Pita Kedua"], start=1):
        eid = f"batch_renamed_ep{idx:02d}"
        assert _sha256(siap_root2 / "Arsip Malam (2 Parts)" / f"{idx:02d}_{t}.mp4") == src_map2[eid][1]

    # 5. Renamed source MP4 with WRONG SHA-256 must be rejected (never blindly copied!)
    bdir3, _, src_map3 = _seed_qa_passed_batch(
        tmp_path / "renamed_bad",
        batch_id="batch_renamed_bad",
        batch_type="standalone",
        titles=["Pita Palsu"],
        rename_source_to_title=True,
    )
    bad_src = src_map3["batch_renamed_bad_ep01"][0]
    bad_src.write_bytes(b"TAMPERED_WRONG_HASH_BYTES")
    with pytest.raises(PackagingError) as exc_bad_ren:
        package_batch(bdir3)
    assert exc_bad_ren.value.code == "SOURCE_MP4_MISSING"


# ---------------------------------------------------------------------------
# Test G — Batch Separation & Destination Conflict Protection
# ---------------------------------------------------------------------------

def test_g_batch_separation_and_conflict_guard(tmp_path: Path) -> None:
    shared_siap = tmp_path / "SIAP_UPLOAD"
    bdir_a, _, src_a = _seed_qa_passed_batch(
        tmp_path / "ws_a",
        batch_id="batch_alpha",
        batch_type="multipart",
        series_title="Rumah Kosong",
        titles=["Teras Depan", "Tangga Kayu"],
        siap_root=shared_siap,
    )
    bdir_b, _, src_b = _seed_qa_passed_batch(
        tmp_path / "ws_b",
        batch_id="batch_beta",
        batch_type="standalone",
        batch_title="Kisah Jalur Selatan",
        titles=["Halte Kabut", "Lampu Merah", "Tiket Lama"],
        siap_root=shared_siap,
    )

    res_a = package_batch(bdir_a)
    res_b = package_batch(bdir_b)
    assert res_a["status"] == "COMPLETED"
    assert res_b["status"] == "COMPLETED"

    folder_a = _assert_flat_batch_folder(
        shared_siap,
        "Rumah Kosong (2 Parts)",
        ["01_Teras Depan.mp4", "02_Tangga Kayu.mp4"],
        expected_total_batch_folders=2,
    )
    folder_b = _assert_flat_batch_folder(
        shared_siap,
        "Kisah Jalur Selatan (3 Videos)",
        ["01_Halte Kabut.mp4", "02_Lampu Merah.mp4", "03_Tiket Lama.mp4"],
        expected_total_batch_folders=2,
    )

    txt_a = (folder_a / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    txt_b = (folder_b / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "Halte Kabut" not in txt_a
    assert "Teras Depan" not in txt_b
    assert not (shared_siap / METADATA_TXT_FILENAME).exists()

    # Conflict guard: a third batch trying to write different bytes to an existing folder MUST fail
    # without touching existing batch A files!
    bdir_c, _, _ = _seed_qa_passed_batch(
        tmp_path / "ws_c",
        batch_id="batch_collision",
        batch_type="multipart",
        series_title="Rumah Kosong",
        titles=["Teras Depan", "Tangga Kayu"],
        siap_root=shared_siap,
    )
    with pytest.raises(PackagingError) as exc_conf:
        package_batch(bdir_c)
    assert exc_conf.value.code == "DESTINATION_CONFLICT"
    # Batch A files completely untouched!
    assert _sha256(folder_a / "01_Teras Depan.mp4") == src_a["batch_alpha_ep01"][1]
    assert _sha256(folder_b / "03_Tiket Lama.mp4") == src_b["batch_beta_ep03"][1]


# ---------------------------------------------------------------------------
# Extra — QA Gate, Metadata Validation, Duplicate Filename, Subfolder, Windows Naming
# ---------------------------------------------------------------------------

def test_error_handling_gates_and_validation(tmp_path: Path) -> None:
    # 1. QA gate blocks packaging if 1 episode is QA_FAILED
    bdir, siap_root, _ = _seed_qa_passed_batch(
        tmp_path / "qa_gate",
        batch_id="batch_qa_fail",
        batch_type="multipart",
        series_title="Sinyal Hilang",
        titles=["Menara Satu", "Menara Dua"],
    )
    mf, mfp = load_manifest(bdir)
    mf["episodes"]["batch_qa_fail_ep02"]["production_status"] = "QA_FAILED"
    mf["episodes"]["batch_qa_fail_ep02"]["qa_status"] = "FAILED"
    save_manifest(mf, mfp)

    with pytest.raises(PackagingError) as exc_qa:
        package_batch(bdir)
    assert exc_qa.value.code == "QA_GATE_BLOCKED"
    assert not (siap_root / "Sinyal Hilang (2 Parts)").exists()

    # 2. Duplicate/unprefixed MP4 filename rejected directly by validator; sequential prefixes disambiguate identical titles safely
    with pytest.raises(PackagingError) as exc_pref:
        validate_batch_metadata(
            [
                {
                    "episode_id": "ep_a",
                    "episode_number": 1,
                    "short_title": "Judul Sama",
                    "filename": "Judul Sama.mp4",
                    "main_title": "Judul Sama",
                    "alt_titles": ["A1", "A2", "A3"],
                    "description": "Deskripsi unik pertama yang panjangnya mencukupi batas minimum.",
                    "hashtags": ["#Satu", "#Dua", "#Tiga", "#Empat", "#Lima"],
                    "youtube_url": DEFAULT_UNPUBLISHED_LABEL,
                }
            ],
            batch_type="standalone",
            total_episodes=1,
        )
    assert exc_pref.value.code == "INVALID_FILENAME"

    bdir_dup, siap_dup, _ = _seed_qa_passed_batch(
        tmp_path / "dup",
        batch_id="batch_dup",
        batch_type="standalone",
        batch_title="Tes Disambiguasi",
        titles=["Judul Sama", "judul sama"],
    )
    res_dup = package_batch(bdir_dup)
    assert res_dup["status"] == "COMPLETED"
    _assert_flat_batch_folder(siap_dup, "Tes Disambiguasi (2 Videos)", ["01_Judul Sama.mp4", "02_judul sama.mp4"])

    # 3. Duplicate description across episodes rejected
    bdir_meta, _, _ = _seed_qa_passed_batch(
        tmp_path / "meta",
        batch_id="batch_meta",
        batch_type="standalone",
        batch_title="Tes Metadata",
        titles=["Satu", "Dua"],
    )
    same_desc = "Deskripsi yang identik persis dan seharusnya ditolak oleh validator metadata."
    with pytest.raises(PackagingError) as exc_desc:
        package_batch(
            bdir_meta,
            metadata_overrides={
                "episodes": {
                    "batch_meta_ep01": {"description": same_desc},
                    "batch_meta_ep02": {"description": same_desc},
                }
            },
        )
    assert exc_desc.value.code == "DUPLICATE_DESCRIPTION"

    # 4. Wrong alt_titles count / invalid hashtag count / malformed URL rejected
    with pytest.raises(PackagingError):
        package_batch(bdir_meta, metadata_overrides={"episodes": {"batch_meta_ep01": {"alt_titles": ["Only one"]}}})
    with pytest.raises(PackagingError):
        package_batch(bdir_meta, metadata_overrides={"episodes": {"batch_meta_ep01": {"hashtags": ["#Satu", "#Dua"]}}})
    with pytest.raises(PackagingError):
        package_batch(bdir_meta, metadata_overrides={"episodes": {"batch_meta_ep01": {"youtube_url": "not-a-url"}}})

    # 5. Unexpected subfolder inside destination folder fails immediately
    bdir_sub, siap_sub, _ = _seed_qa_passed_batch(
        tmp_path / "sub",
        batch_id="batch_sub",
        batch_type="standalone",
        titles=["Video Tunggal"],
    )
    (siap_sub / "Video Tunggal" / "SubfolderSalah").mkdir(parents=True, exist_ok=True)
    with pytest.raises(PackagingError) as exc_sub:
        package_batch(bdir_sub)
    assert exc_sub.value.code == "UNEXPECTED_SUBFOLDER"

    # 6. Windows filename sanitization preserves inner dots (01.12) & cleans forbidden chars
    assert sanitize_windows_name("Siaran Pukul 01.12") == "Siaran Pukul 01.12"
    assert sanitize_windows_name('Misteri: Jam 01? <Gelap>*..." ') == "Misteri - Jam 01 Gelap"
    assert sanitize_windows_name("CON") == "CON_video"
    assert extract_episode_short_title("Siaran Pukul 01.12 — Part 1: Suara di Mesin Penjawab") == "Suara di Mesin Penjawab"
    assert compute_batch_folder_name(batch_type="multipart", total_episodes=6, series_title="Siaran Pukul 01.12 (6 Parts)") == "Siaran Pukul 01.12 (6 Parts)"


# ---------------------------------------------------------------------------
# Extra — Automatic Pipeline Integration (`run_render_queue`, CLI, Single Episode)
# ---------------------------------------------------------------------------

def test_auto_packaging_in_render_queue_and_cli(tmp_path: Path) -> None:
    # Prepare a 2-part batch at VALIDATED state ready for `run_render_queue`
    batches_root = tmp_path / "batches"
    siap_root = tmp_path / "SIAP_UPLOAD"
    created = create_batch(
        batch_id="batch_auto_rq",
        batch_type="multipart",
        series_title="Lampu Koridor",
        niche="Horor & Misteri Psikologis",
        story_type="fiction",
        episodes=[
            {"episode_id": "lk_p1", "title": "Lampu Koridor — Part 1: Sakelar Tengah", "hook": "Sakelar koridor menyala sendiri jam dua pagi."},
            {"episode_id": "lk_p2", "title": "Lampu Koridor — Part 2: Bayangan Tangga", "hook": "Bayangan itu berhenti tepat di anak tangga kelima."},
        ],
        batches_root=batches_root,
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
        siap_upload_root=siap_root,
    )
    bdir = Path(created["batch_dir"])
    mf, mfp = load_manifest(bdir)
    for eid in mf["episode_order"]:
        mf["episodes"][eid]["production_status"] = "VALIDATED"
        mf["episodes"][eid]["validation_status"] = "PASSED"
    save_manifest(mf, mfp)

    fail_p2 = True

    def _mock_render(ep: EpisodeConfig) -> dict[str, Any]:
        out_p = Path(ep.output_mp4_path)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_bytes(f"AUTO_RQ_MP4_{ep.episode_id}".encode("utf-8") * 50)
        return {"ok": True, "render_time_seconds": 0.5}

    def _mock_qa(ep: EpisodeConfig, _exp: float | None) -> dict[str, Any]:
        if ep.episode_id == "lk_p2" and fail_p2:
            return {"passed": False, "failures": ["Simulated QA failure"]}
        mp4 = Path(ep.output_mp4_path)
        rep = {
            "passed": True,
            "format_duration_s": 62.0,
            "mp4_sha256": _sha256(mp4),
            "size_bytes": mp4.stat().st_size,
            "size_mb": 0.01,
            "failures": [],
        }
        qp = Path(ep.qa_report_path)
        qp.parent.mkdir(parents=True, exist_ok=True)
        qp.write_text(json.dumps(rep), encoding="utf-8")
        return rep

    # Run 1: Part 2 fails QA -> auto-packaging MUST NOT run!
    r1 = run_render_queue(bdir, renderer_fn=_mock_render, qa_fn=_mock_qa)
    assert r1["all_verified"] is False
    assert r1["packaging_completed"] is False
    assert r1["ready_for_upload"] is False
    assert r1["packaging"]["status"] == "SKIPPED_NOT_ALL_QA_PASSED"
    assert not (siap_root / "Lampu Koridor (2 Parts)").exists()

    # Run 2 (Resume): Part 2 passes QA -> auto-packaging triggers AUTOMATICALLY!
    fail_p2 = False
    r2 = run_render_queue(bdir, renderer_fn=_mock_render, qa_fn=_mock_qa)
    assert r2["all_verified"] is True
    assert r2["packaging_completed"] is True
    assert r2["ready_for_upload"] is True
    assert r2["packaging"]["status"] == "COMPLETED"

    folder = _assert_flat_batch_folder(
        siap_root,
        "Lampu Koridor (2 Parts)",
        ["01_Sakelar Tengah.mp4", "02_Bayangan Tangga.mp4"],
    )
    final_md = Path(r2["final_report_path"]).read_text(encoding="utf-8")
    assert "Packaging `SIAP_UPLOAD`" in final_md
    assert "COMPLETED" in final_md

    # Verify CLI `verify-package` exits 0
    vp = subprocess.run(
        [sys.executable, "-m", "pipeline", "verify-package", "--batch-dir", str(bdir)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert vp.returncode == 0, f"{vp.stdout}\n{vp.stderr}"
    assert json.loads(vp.stdout)["ok"] is True

    # Single-episode helper outside batch queue
    ep1_cfg = Path(mf["episodes"]["lk_p1"]["episode_config_path"])
    single_siap = tmp_path / "SINGLE_SIAP"
    sres = package_single_episode(ep1_cfg, siap_upload_root=single_siap)
    assert sres["status"] == "COMPLETED"
    _assert_flat_batch_folder(single_siap, "Sakelar Tengah", ["01_Sakelar Tengah.mp4"])
    assert _sha256(single_siap / "Sakelar Tengah" / "01_Sakelar Tengah.mp4") == _sha256(folder / "01_Sakelar Tengah.mp4")

    # Foreign judul-deskripsi.txt conflict guard (refuse overwriting manually edited file unless explicit)
    txt_file = folder / METADATA_TXT_FILENAME
    txt_file.write_text("MANUAL FOREIGN METADATA DO NOT CLOBBER\n", encoding="utf-8")
    with pytest.raises(PackagingError) as exc_txt:
        package_batch(bdir)
    assert exc_txt.value.code == "DESTINATION_METADATA_CONFLICT"

    # CLI `package --update-metadata-txt` updates cleanly when explicitly instructed
    pk = subprocess.run(
        [sys.executable, "-m", "pipeline", "package", "--batch-dir", str(bdir), "--update-metadata-txt"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    assert pk.returncode == 0, f"{pk.stdout}\n{pk.stderr}"
    pk_data = json.loads(pk.stdout)
    assert pk_data["status"] == "COMPLETED"
    assert pk_data["metadata_txt_action"] == "updated"
    assert pk_data["mp4_copied_count"] == 0
    assert pk_data["mp4_skipped_verified_count"] == 2


def test_single_video_auto_packaging_via_render_queue(tmp_path: Path) -> None:
    """Single-video batch (N=1) auto-packages into `SIAP_UPLOAD/<Judul Video>/` right after QA_PASSED."""
    siap_root = tmp_path / "SIAP_UPLOAD"
    created = create_batch(
        batch_id="batch_single_auto",
        batch_type="standalone",
        niche="Urban Legend & Folklore",
        story_type="folklore",
        episodes=[
            {
                "episode_id": "solo_01",
                "title": "Jembatan Berkabut",
                "hook": "Konon setiap malam Jumat, suara langkah terdengar di atas jembatan tua itu.",
            }
        ],
        batches_root=tmp_path / "batches",
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
        siap_upload_root=siap_root,
    )
    bdir = Path(created["batch_dir"])
    mf, mfp = load_manifest(bdir)
    mf["episodes"]["solo_01"]["production_status"] = "VALIDATED"
    mf["episodes"]["solo_01"]["validation_status"] = "PASSED"
    save_manifest(mf, mfp)

    def _mock_render(ep: EpisodeConfig) -> dict[str, Any]:
        p = Path(ep.output_mp4_path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b"SOLO_MP4_BYTES_0123456789" * 40)
        return {"ok": True, "render_time_seconds": 0.25}

    def _mock_qa(ep: EpisodeConfig, _exp: float | None) -> dict[str, Any]:
        p = Path(ep.output_mp4_path)
        rep = {"passed": True, "format_duration_s": 58.0, "mp4_sha256": _sha256(p), "size_bytes": p.stat().st_size}
        qp = Path(ep.qa_report_path)
        qp.parent.mkdir(parents=True, exist_ok=True)
        qp.write_text(json.dumps(rep), encoding="utf-8")
        return rep

    res = run_render_queue(bdir, renderer_fn=_mock_render, qa_fn=_mock_qa)
    assert res["all_verified"] is True
    assert res["packaging_completed"] is True
    assert res["ready_for_upload"] is True
    folder = _assert_flat_batch_folder(siap_root, "Jembatan Berkabut", ["01_Jembatan Berkabut.mp4"])
    txt = (folder / METADATA_TXT_FILENAME).read_text(encoding="utf-8")
    assert "JENIS: SINGLE VIDEO" in txt
    assert "tradisi/legenda rakyat" in txt


# ---------------------------------------------------------------------------
# Test H — Zero-Padding Rules (1, 3, 6, 9, 10, 100) & Multipart Canonical Order
# ---------------------------------------------------------------------------

def test_h_zero_padding_10_100_idempotency_and_canonical_part_order(tmp_path: Path) -> None:
    assert compute_sequence_padding_width(1) == 2
    assert compute_sequence_padding_width(3) == 2
    assert compute_sequence_padding_width(6) == 2
    assert compute_sequence_padding_width(9) == 2
    assert compute_sequence_padding_width(10) == 2
    assert compute_sequence_padding_width(99) == 2
    assert compute_sequence_padding_width(100) == 3
    assert compute_sequence_padding_width(999) == 3

    assert format_sequential_mp4_filename(1, "Suara di Mesin Penjawab", 6) == "01_Suara di Mesin Penjawab.mp4"
    assert format_sequential_mp4_filename(10, "Bab Penutup", 10) == "10_Bab Penutup.mp4"
    assert format_sequential_mp4_filename(1, "Bab Awal", 100) == "001_Bab Awal.mp4"
    assert format_sequential_mp4_filename(100, "Bab Seratus", 100) == "100_Bab Seratus.mp4"
    # Idempotent override normalization (never doubles `01_01_`)
    assert format_sequential_mp4_filename(1, "01_Suara di Mesin Penjawab.mp4", 6) == "01_Suara di Mesin Penjawab.mp4"
    # Preserves legitimate numeric titles separated by space or dot (e.g. "01.12 Siaran", "1900 Flannan")
    assert format_sequential_mp4_filename(2, "1900 Mercusuar Flannan", 3) == "02_1900 Mercusuar Flannan.mp4"

    # Full 100-video metadata validation + TXT rendering (VIDEO 001 .. VIDEO 100)
    raw_100 = [
        {
            "episode_id": f"ep_{i:03d}",
            "episode_number": i,
            "short_title": f"Misteri Ke {i}",
            "filename": format_sequential_mp4_filename(i, f"Misteri Ke {i}", 100),
            "main_title": f"Misteri Ke {i}",
            "alt_titles": [f"Alt A {i}", f"Alt B {i}", f"Alt C {i}"],
            "description": f"Deskripsi unik nomor {i} yang berbeda dari seluruh episode lain dalam batch.",
            "hashtags": ["#Misteri", "#Horor", "#Kisah", "#Cerita", "#Shorts"],
            "youtube_url": DEFAULT_UNPUBLISHED_LABEL,
        }
        for i in range(1, 101)
    ]
    val_100 = validate_batch_metadata(raw_100, batch_type="standalone", total_episodes=100)
    assert val_100[0].filename == "001_Misteri Ke 1.mp4"
    assert val_100[99].filename == "100_Misteri Ke 100.mp4"
    txt_100 = render_metadata_txt(batch_header_title="Seratus Malam", batch_type="standalone", episodes=val_100)
    blocks_100 = re.findall(r"^VIDEO (\d{2,})$", txt_100, flags=re.MULTILINE)
    assert blocks_100[0] == "001" and blocks_100[99] == "100" and len(blocks_100) == 100

    # Multipart canonical ordering MUST sort by `part_number`, even when `episode_order` is shuffled!
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_shuffled_mp",
        batch_type="multipart",
        series_title="Arsip Mercusuar",
        titles=["Zebra Awal", "Alfa Tengah", "Omega Akhir"],
    )
    mf, mfp = load_manifest(bdir)
    # Deliberately scramble episode_order (ep03, ep01, ep02) while part_number remains 1, 2, 3
    mf["episode_order"] = [
        "batch_shuffled_mp_ep03",
        "batch_shuffled_mp_ep01",
        "batch_shuffled_mp_ep02",
    ]
    save_manifest(mf, mfp)
    assert resolve_canonical_episode_order(mf) == [
        "batch_shuffled_mp_ep01",
        "batch_shuffled_mp_ep02",
        "batch_shuffled_mp_ep03",
    ]
    res = package_batch(bdir)
    assert res["status"] == "COMPLETED"
    folder = _assert_flat_batch_folder(
        siap_root,
        "Arsip Mercusuar (3 Parts)",
        ["01_Zebra Awal.mp4", "02_Alfa Tengah.mp4", "03_Omega Akhir.mp4"],
    )
    assert _sha256(folder / "01_Zebra Awal.mp4") == src_map["batch_shuffled_mp_ep01"][1]
    assert _sha256(folder / "02_Alfa Tengah.mp4") == src_map["batch_shuffled_mp_ep02"][1]
    assert _sha256(folder / "03_Omega Akhir.mp4") == src_map["batch_shuffled_mp_ep03"][1]


# ---------------------------------------------------------------------------
# Test I — Safe Legacy Unnumbered Upgrade Migration Inside SIAP_UPLOAD Only
# ---------------------------------------------------------------------------

def test_i_safe_migration_of_verified_legacy_unnumbered_copies(tmp_path: Path) -> None:
    titles = ["Suara Pertama", "Pintu Kedua", "Cahaya Ketiga"]
    bdir, siap_root, src_map = _seed_qa_passed_batch(
        tmp_path,
        batch_id="batch_legacy_upgrade",
        batch_type="multipart",
        series_title="Serial Lama",
        titles=titles,
    )
    dest_dir = siap_root / "Serial Lama (3 Parts)"
    dest_dir.mkdir(parents=True, exist_ok=True)
    # Seed legacy unnumbered copies matching source SHA-256
    for idx, t in enumerate(titles, start=1):
        src_p, _ = src_map[f"batch_legacy_upgrade_ep{idx:02d}"]
        (dest_dir / f"{t}.mp4").write_bytes(src_p.read_bytes())

    # Default (migrate_unnumbered_copies=False) fails closed on unexpected files
    with pytest.raises(PackagingError) as exc_def:
        package_batch(bdir)
    assert exc_def.value.code == "DESTINATION_CONFLICT"

    # An unrelated/tampered foreign file must STILL be rejected even with migrate_unnumbered_copies=True!
    foreign = dest_dir / "Video Asing.mp4"
    foreign.write_bytes(b"FOREIGN_UNRELATED_BYTES")
    with pytest.raises(PackagingError) as exc_for:
        package_batch(bdir, migrate_unnumbered_copies=True)
    assert exc_for.value.code == "DESTINATION_CONFLICT"
    foreign.unlink()

    # With only verified legacy unnumbered copies, migration copies+verifies numbered files then retires unnumbered copies
    res = package_batch(bdir, migrate_unnumbered_copies=True, overwrite_metadata_txt=True)
    assert res["status"] == "COMPLETED"
    assert sorted(res["migrated_legacy_unnumbered_files"]) == sorted(f"{t}.mp4" for t in titles)
    _assert_flat_batch_folder(
        siap_root,
        "Serial Lama (3 Parts)",
        ["01_Suara Pertama.mp4", "02_Pintu Kedua.mp4", "03_Cahaya Ketiga.mp4"],
    )
    # Source files remain untouched on disk
    for src_p, exp_sha in src_map.values():
        assert src_p.is_file() and _sha256(src_p) == exp_sha


