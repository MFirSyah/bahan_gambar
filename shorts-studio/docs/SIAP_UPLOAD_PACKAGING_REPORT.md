# `SIAP_UPLOAD` Sequential Packaging Report

**Date:** 2026-12-08  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Packager Schema:** `1.1.0` ([pipeline/packager.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/packager.py))  
**Status:** COMPLETED & VERIFIED (`verify-package --verify-ffprobe` passed for BOTH batches)

---

## 1. Enforced Structural & Naming Contract

- **One batch = one flat folder = all sequentially numbered MP4 files + exactly one combined UTF-8 `judul-deskripsi.txt`.**
- No per-video subfolders, no per-video `.txt` files, no global `judul-deskripsi.txt` in `SIAP_UPLOAD/` root.
- **Sequential filename rule:** `[SEQUENCE]_[EPISODE TITLE].mp4`
- **Zero-padding formula:** `padding_width = max(2, number_of_digits_in_total_episode_count)`
  - 1–99 episodes → 2 digits (`01_` .. `99_`, e.g. 6 videos `01_`–`06_`, 10 videos `01_`–`10_`)
  - 100–999 episodes → 3 digits (`001_` .. `999_`)
- **Canonical ordering (`resolve_canonical_episode_order`):**
  - Multipart Series: sorted strictly by `part_number` (fallback: `episode_order` index) — never alphabetical or render completion time.
  - Standalone Batch: follows planned `episode_order`.
- **YouTube metadata separation:** `JUDUL UTAMA` and `ALTERNATIF JUDUL` do **not** include the internal `NN_` filename prefix; `NAMA FILE:` matches the physical numbered `.mp4` byte-for-byte.
- **COPY ONLY policy:** Sources are never moved, renamed, deleted, or re-encoded; chunked 1 MiB copy with `fsync`, temporary staging rename, and exact source↔destination SHA-256 verification.
- **Safe unnumbered copy migration (`--migrate-unnumbered`):** Retires legacy unnumbered MP4 duplicates **strictly inside `SIAP_UPLOAD/<Batch Folder>/`** *only* when both filename and SHA-256 match the batch's own verified source/previous packaging state, and *only after* every new numbered copy passes SHA-256 verification. Truly foreign files remain rejected with `DESTINATION_CONFLICT`.

---

## 2. Actual `SIAP_UPLOAD/` Folder Tree (Verified on Disk)

```text
SIAP_UPLOAD/
├── Misteri Mercusuar Pulau Flannan (3 Parts)/
│   ├── 01_Lampu Padam dan Peluit Sunyi.mp4
│   ├── 02_Satu Jas Hujan dan Jejak 33 Meter.mp4
│   ├── 03_Logbook Palsu dan Gelombang Terakhir.mp4
│   └── judul-deskripsi.txt
└── Siaran Pukul 01.12 (6 Parts)/
    ├── 01_Suara di Mesin Penjawab.mp4
    ├── 02_Gerbang yang Tergembok.mp4
    ├── 03_Kabel yang Terputus.mp4
    ├── 04_Catatan Kebiasaan.mp4
    ├── 05_Ruang di Atas Plafon.mp4
    ├── 06_Lampu ON AIR yang Menyala.mp4
    └── judul-deskripsi.txt
```

- Root files in `SIAP_UPLOAD/`: **0** (no global TXT)
- Subfolders inside batch folders: **0**
- Both batches kept completely separate.

---

## 3. Batch 1 — `batch_20261207_siaran_0112` (Immutable Published Series — 6 Parts)

- **Destination:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\SIAP_UPLOAD\Siaran Pukul 01.12 (6 Parts)`
- **Operation:** Non-destructive COPY ONLY (zero edits, zero re-renders, zero audio changes, zero moves/renames on sources).
- **Source Resolution Note:** In this historical batch, `episodes/part_0N/out/` stores source MP4s under their short episode title filenames (rather than `FINAL.mp4`); every source resolved cleanly via `out_dir_verified_sha256_match` against the recorded manifest `mp4_sha256`.
- **`judul-deskripsi.txt`:** `7,551 B`, SHA-256 `f36fed3d038047b8fea90e047699ecd7cda26f2391b3b4e155911b1c2e53ce37`
- **Retired legacy unnumbered copies (inside `SIAP_UPLOAD` folder only, post-verification):** 6 old copies retired after numbered copies matched SHA-256.
- **`verify-package --verify-ffprobe`:** **`ok: true`**, `errors: []`

| # | Episode ID | Source MP4 (Preserved Untouched) | Packaged Filename | Size (Bytes) | Source & Dest SHA-256 (Match) | YouTube URL |
| :-: | :--- | :--- | :--- | ---: | :--- | :--- |
| 01 | `ep003_siaran_pukul_0112_p01` | `part_01/out/Suara di Mesin Penjawab.mp4` | `01_Suara di Mesin Penjawab.mp4` | 16,500,963 | `4d9b22c4a83e046d3f810c457c16dabe14ab70213819cb5d02760634be0934af` | `https://youtube.com/shorts/Cux6VBcxfR8` |
| 02 | `ep004_siaran_pukul_0112_p02` | `part_02/out/Gerbang yang Tergembok.mp4` | `02_Gerbang yang Tergembok.mp4` | 14,469,535 | `575f85ef34ba642050705637da8a1213639f080d56cdae1ab917e004d5f26ef0` | `https://youtube.com/shorts/DvZl7Ytzhuw` |
| 03 | `ep005_siaran_pukul_0112_p03` | `part_03/out/Kabel yang Terputus.mp4` | `03_Kabel yang Terputus.mp4` | 21,702,486 | `4d86334b741c9f637e36f50c1c53f1ee163f5596d2da41605c8c08894472bc51` | `https://youtube.com/shorts/WCAYF4d6E_4` |
| 04 | `ep006_siaran_pukul_0112_p04` | `part_04/out/Catatan Kebiasaan.mp4` | `04_Catatan Kebiasaan.mp4` | 15,321,538 | `ff81363009771828be8dd6e8b023061a9d0d840bc6da945d2116a161bb9d7833` | `https://youtube.com/shorts/xAiKpQ_TQgo` |
| 05 | `ep007_siaran_pukul_0112_p05` | `part_05/out/Ruang di Atas Plafon.mp4` | `05_Ruang di Atas Plafon.mp4` | 13,324,363 | `47f66e424eee14acee2e5255e4353441301f833dd92674a721e7d15384d3a9ff` | `https://youtube.com/shorts/doPtYx9mf0o` |
| 06 | `ep008_siaran_pukul_0112_p06` | `part_06/out/Lampu ON AIR yang Menyala.mp4` | `06_Lampu ON AIR yang Menyala.mp4` | 16,595,362 | `a7f0658faebbb955c5e0be5ccc77c3fdd530291ee2523b527788b1b175744c15` | `https://youtube.com/shorts/ecVazov4TkY` |

---

## 4. Batch 2 — `batch_20261207_flannan_1900` (Visually Repaired Series — 3 Parts)

- **Destination:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\SIAP_UPLOAD\Misteri Mercusuar Pulau Flannan (3 Parts)`
- **Packaged Only After:** All 3 repaired episodes passed both technical QA (`QA_PASSED`) and rendered-frame visual QA (`VISUAL_QA_PASSED`).
- **`judul-deskripsi.txt`:** `4,508 B`, SHA-256 `d8a4c899bfdd02ab2f56343e4a20f11836f7567763445947111e36543f23b0d2`
- **Retired legacy unnumbered copies (inside `SIAP_UPLOAD` folder only, post-verification):** 3 old unnumbered pre-repair copies retired after numbered copies matched SHA-256.
- **`verify-package --verify-ffprobe`:** **`ok: true`**, `errors: []`

| # | Episode ID | Source MP4 (`out/FINAL.mp4`) | Packaged Filename | Size (Bytes) | Source & Dest SHA-256 (Match) | YouTube URL |
| :-: | :--- | :--- | :--- | ---: | :--- | :--- |
| 01 | `ep009_mercusuar_flannan_p01` | `part_01/out/FINAL.mp4` | `01_Lampu Padam dan Peluit Sunyi.mp4` | 18,224,079 | `1b4e1013a671a7964c2f7e827d778166ce1d933df50a59e5aa641b9f74c2a7a8` | `BELUM DIPUBLIKASIKAN` |
| 02 | `ep010_mercusuar_flannan_p02` | `part_02/out/FINAL.mp4` | `02_Satu Jas Hujan dan Jejak 33 Meter.mp4` | 16,603,641 | `70b129b90da09f13af881aec48adb2eedb83eccd8d331991c96ed8cf34234657` | `BELUM DIPUBLIKASIKAN` |
| 03 | `ep011_mercusuar_flannan_p03` | `part_03/out/FINAL.mp4` | `03_Logbook Palsu dan Gelombang Terakhir.mp4` | 20,966,361 | `5f1b7b6363b2a2fc6d654547a34188d29de612ba25ada4d0d8be94a904e01061` | `BELUM DIPUBLIKASIKAN` |

---

## 5. Offline Test Coverage

Verified via `pytest tests/test_siap_upload_packaging.py` (**12/12 PASSED**):
- Single video (`01_<Title>.mp4`), 3-video standalone, 6-video multipart, 9-video multipart, custom 4-video batch.
- Zero-padding widths for 1, 3, 6, 9, 10 (`01_`–`10_`), 99, 100 (`001_`–`100_`), 999.
- Full 100-video `validate_batch_metadata` + `render_metadata_txt` (`VIDEO 001`..`VIDEO 100`).
- Idempotent prefix stripping (`01_Title.mp4` does not double to `01_01_Title.mp4`; legitimate numeric titles like `1900 Mercusuar Flannan` keep their digits).
- Multipart canonical ordering by `part_number` even with scrambled `episode_order`.
- Resume after mid-copy failure + stale `.tmp` cleanup + idempotent re-run.
- SHA-256 corruption rejection, tampered/missing source rejection, renamed-source SHA-256 verification.
- Batch separation, conflict guard, unexpected subfolder rejection, safe legacy unnumbered migration & foreign file rejection.
- Automatic post-QA packaging inside `run_render_queue()` and CLI (`package`, `verify-package`).
