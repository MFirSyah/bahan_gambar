# Current State — Antigravity 3D Shorts Studio

> **Tanggal Verifikasi:** `2026-12-13`  
> **Sumber Workspace Lokal:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
> **Aturan Jujur:** Seluruh status di bawah ini berdasarkan pemeriksaan langsung file, manifest, dan eksekusi test suite pada tanggal sinkronisasi — bukan asumsi.

---

## 1. Fitur yang Sudah Selesai & Berjalan

- **Unified Entry Point `/buat-short` (8 Mode Kerja):**
  - Penggabungan `/buat-short` + `/shorts-studio-workflow` selesai (`COMMAND_CONSOLIDATION_REPORT.md`).
  - Command legacy `/cartoon-3d-short` terisolasi penuh dan utuh.
  - Seluruh **18/18 workspace skills** lolos `scripts/validate-skills.py` dengan `0` error.
- **TTS GeraiKita AI (`elevenlabs-tts`) + Proteksi Legacy Gemini:**
  - Adapter `tts/geraikita.py`, cache SHA-256 terisolasi, forward-only gate (`UNLOCKED_FOR_NEW_BATCHES`), dan pemilihan voice eksplisit tingkat batch (**`Laura`** / **`Arnold`**) telah selesai dan diuji.
  - Episode legacy Gemini (`ep001`–`ep011`) terkunci permanen.
- **Engine Remotion + Subtitle No-Box + Render Lifecycle Fix:**
  - 6 preset subtitle no-box (`PRESET_A`–`PRESET_F`), 7 palet genre, safe-zone `1080×1920`, `frameAt()` anti-drift, dan ekspor SRT/VTT aktif.
  - Fix hang proses Remotion/Chromium (`cartoon-short-kit/scripts/render-lifecycle.mjs` + `pipeline/render_queue.py`) terverifikasi tanpa hang pada render penuh.
  - Fix cut-lag kamera (`<CameraSync>` sebelum `<EditorialPostStack>` + `smoothGlide`) terverifikasi pada rebuild `ep012_pria_somerton_1948` (`0/26` shot high-jerk).
- **Audio Engine Procedural & License-Gated Audio Library:**
  - `audio_library/` menegakkan fail-closed license gate (`43` aset legacy diblokir, `130` blocked hashes terindeks, `0` aset eksternal berstatus `approved` saat ini).
  - `audio_engine/` (21 preset DSP offline orisinal + mixer v2.0.0 audible BGM) beroperasi penuh sebagai jalur audio aktif.
- **Living History — Animated Worlds Foundation:**
  - `docs/CHANNEL_VISUAL_BIBLE.md`, `PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md`, `cartoon-short-kit/src/lib/livingHistoryWorld.tsx`, `LivingHistoryPreviewScene.tsx`, `pipeline/accuracy_qa.py`, dan 4 referensi visual 1080×1920 di root repository sudah terpasang.
- **Batch Produksi Lokal yang Sudah Selesai (`COMPLETED_VERIFIED` di manifest & terpaketkan di `SIAP_UPLOAD/` lokal):**
  1. `ep001_kamar_nomor_tujuh` — Reference episode (1 ep, Legacy Gemini)
  2. `batch_20261207_siaran_0112` — *Siaran Pukul 01.12* (6 parts, Horor & Misteri Psikologis, Legacy Gemini)
  3. `batch_20261207_flannan_1900` — *Misteri Mercusuar Pulau Flannan* (3 parts, Kisah Nyata Misterius, Legacy Gemini, visual repaired)
  4. `batch_20261213_pria_somerton` — *Misteri Pria Somerton* (1 ep, Kisah Nyata Misterius, GeraiKita `Laura`; full visual rebuild lulus `TECHNICAL_AND_VISUAL_QA_PASSED`, menunggu human manual playback sign-off)
  5. `batch_20261213_orang_bunian` — *Legenda Orang Bunian* (2 parts, Urban Legend & Folklore, GeraiKita `Laura`)
  6. `batch_20261213_roll_film` — *Roll Film Tanpa Pemilik* (3 parts, Horor & Misteri Psikologis, GeraiKita `Arnold`)

---

## 2. Fitur / Pekerjaan yang Sedang Berjalan (In-Progress)

- **Batch Sejarah Pertama (`Living History — Animated Worlds`):** `batch_20261213_lobu_tua` (*Lobu Tua 1088*, 3 parts: `ep018_lobu_tua_p01`, `ep019_lobu_tua_p02`, `ep020_lobu_tua_p03`, niche `Forgotten History`, voice `Arnold`, estimasi 600 GP).
  - **Status manifest saat ini:** `BUILD_FAILED`.
  - **Penyebab faktual (tercatat di `batch_manifest.json`):** Pengguna telah menyetujui produksi di LANGKAH 4 (`authorized: true`), namun panggilan TTS awal terkena error jaringan/upstream (sandbox 403 sebelumnya & HTTP `502` dari GeraiKita dengan **`actual_gp_charged_total: 0`**).
  - **Dampak kode saat ini:** File scene scaffold (`Ep018LobuTuaP01Scene.tsx`, `Ep019LobuTuaP02Scene.tsx`, `Ep020LobuTuaP03Scene.tsx`) sudah ada di `cartoon-short-kit/src/videos/batch_20261213_lobu_tua/`, tetapi file generated `./timeline` (`timeline.ts`) dan `./words` (`words.ts`) belum terbuat karena tahap TTS + alignment belum tuntas.

---

## 3. Fitur yang Belum Selesai / Tertunda

1. **Penyelesaian Batch `batch_20261213_lobu_tua`:** Melanjutkan build via Mode 4 (`resume_production`) untuk menyelesaikan TTS GeraiKita (`Arnold`), alignment `faster-whisper`, authoring visual `Living History`, validasi, sequential render, QA, dan packaging `SIAP_UPLOAD/`.
2. **Human Playback & Audio Sign-Off untuk `ep012_pria_somerton_1948` (Revisi Visual):** Seluruh QA teknis & visual telah lulus (`TECHNICAL_AND_VISUAL_QA_PASSED`), namun final sign-off pemutaran langsung oleh pemilik proyek belum dilakukan dan status publikasi YouTube masih belum dipublikasikan.
3. **Kurasi Aset Audio Library Eksternal (Opsional):** Saat ini `approved_selectable_count == 0` (25 Mixkit, 16 BigSoundBank, 2 OpenGameArt diblokir/quarantine hingga klarifikasi lisensi). Produksi tetap berjalan normal memakai 21 preset DSP procedural lokal (`audio_engine/`).
4. **Sinkronisasi Status `production/content_registry.json`:** Saat ini memuat `19` item (`1` `tts_complete`, `18` `approved`) dan `6` `daily_sessions`; status penyelesaian di `batch_manifest.json` (`COMPLETED_VERIFIED`) belum seluruhnya disinkronkan kembali ke field `status` item di `content_registry.json`.

---

## 4. Bug & Masalah Teknis yang Diketahui

1. **6 Error TypeScript (`TS2307`) pada `npm.cmd run typecheck` (Terkait Batch In-Progress `lobu_tua`):**
   - `src/videos/batch_20261213_lobu_tua/part_01/Ep018LobuTuaP01Scene.tsx` — missing `./timeline` & `./words`
   - `src/videos/batch_20261213_lobu_tua/part_02/Ep019LobuTuaP02Scene.tsx` — missing `./timeline` & `./words`
   - `src/videos/batch_20261213_lobu_tua/part_03/Ep020LobuTuaP03Scene.tsx` — missing `./timeline` & `./words`
   - *Akar masalah:* Normal akibat `batch_20261213_lobu_tua` terhenti sebelum TTS + alignment selesai; tidak memengaruhi komposisi episode lain yang sudah terdaftar.
2. **2 Kegagalan Pre-Existing pada `pytest` (Bukan Regresi Baru):**
   - `tests/test_audio_library.py::test_22_no_network_imports_and_disabled_legacy_downloaders` — mengacu pada path scratch sesi terdahulu (`C:\Users\mfirm\.gemini\antigravity\brain\e4094ff6-43ba-462d-9abb-688753b46ed4\scratch\stage_and_verify_assets.py`) yang menghasilkan `[Errno 13] Permission denied` di dalam sandbox.
   - `tests/test_batch_production_system.py::test_6_episode_001_integrity_untouched` — meng-assert `registeredEpisodes.index.json["entries"] == []` (asumsi pra-produksi), sedangkan workspace kini secara sah mendaftarkan 15 komposisi episode produksi.
3. **Residu Smoke Test CLI Tidak Tereferensi:**
   - Folder `cartoon-short-kit/src/videos/batch_cli_laura/` (6 file, ~10 KB) adalah sisa uji CLI yang tidak direferensikan oleh `registeredEpisodes.generated.ts` maupun `Root.tsx`. Belum dihapus demi aturan non-destruktif; aman untuk dibersihkan pada PR maintenance terpisah setelah dikonfirmasi.
4. **Git HTTPS TLS di Windows (`schannel`):**
   - Konfigurasi sistem Git for Windows (`http.sslbackend=schannel`) mengembalikan `SEC_E_UNTRUSTED_ROOT` pada lingkungan lokal ini; akses Git HTTPS berjalan normal dengan override `-c http.sslBackend=openssl`.

---

## 5. Status Pengujian Terverifikasi (`2026-12-13`)

### Komponen yang Sudah Diuji
| Suite / Perintah | Hasil Aktual | Catatan |
|---|---|---|
| `.\.venv-tts\Scripts\python.exe -m pytest -q` | **404 passed, 2 failed, 7 skipped** (`157.95s`) | 2 failure pre-existing terdokumentasi di §4 |
| `npm.cmd run test:unit` (`cartoon-short-kit`) | **9 / 9 PASSED** | `frameAt`, no-box subtitle, 6 preset, 7 palet, safe-zone, SRT/VTT |
| `npm.cmd run typecheck` (`cartoon-short-kit`) | **6 errors (`TS2307`)** | Seluruhnya di `batch_20261213_lobu_tua` yang belum selesai build |
| `.\.venv-tts\Scripts\python.exe scripts/validate-skills.py` | **18 / 18 valid, 0 errors** | Termasuk `buat-short` & `cartoon-3d-short` |
| `.\.venv-tts\Scripts\python.exe -m audio_library status` | **OK (`approved: 0`, `legacy_blocked: 43`)** | License gate aktif fail-closed |

### Komponen yang Belum Diuji Penuh di Jalur Baru
- Render MP4 penuh end-to-end (60–80 detik) untuk episode pertama berformat **`Living History — Animated Worlds`** (`batch_20261213_lobu_tua` dengan `LivingHistoryDepthStage` + depth-parallax WebGL pada AMD RX 570 4 GB).
- Validasi human playback & audio listening untuk `SIAP_UPLOAD/Misteri Pria Somerton - Revisi Visual/`.

---

## 6. Pekerjaan Selanjutnya (Prioritas)

1. **Review & Merge PR Initial Sync ini** agar ChatGPT dan Antigravity bekerja dari baseline `main` yang sama.
2. **Perbaiki 2 Pre-Existing Test Assertions & Bersihkan `batch_cli_laura/`** (opsional dalam PR maintenance tersendiri) agar CI/test lokal mencapai 100% hijau.
3. **Lanjutkan `batch_20261213_lobu_tua` (Mode 4 `resume_production`):** Jalankan ulang tahap TTS GeraiKita (`Arnold`) di luar sandbox saat endpoint stabil, selesaikan alignment (`words.ts`/`timeline.ts` sehingga `typecheck` kembali 0 error), bangun scene Living History, jalankan render sekuensial, Auto QA, dan packaging.
4. **Selesaikan Human Playback Sign-Off** untuk `ep012_pria_somerton_1948` (Revisi Visual).
