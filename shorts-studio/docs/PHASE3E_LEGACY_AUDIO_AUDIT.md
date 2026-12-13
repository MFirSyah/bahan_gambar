# PHASE 3E — LEGACY AUDIO AUDIT REPORT (READ-ONLY)

- **Tanggal Audit (UTC):** `2026-12-06T17:06:00Z`
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Cakupan:** Seluruh file audio di workspace (`129` file), katalog `v1.1.0` (`43` aset), bukti lisensi (`218` file), referensi kode Remotion/pipeline `/buat-short`, serta arsip sementara di direktori *scratch* sesi (`scratch/audio_staging/` dan `scratch/*.py`).
- **Gemini API Call / Unduhan Baru / Penghapusan File:** **`0` / `0` / `0`** *(100% read-only & offline)*.
- **Integritas `SHA-256` Disk vs Katalog (`43` aset):** **`43 / 43` cocok (`0` mismatch)**.

> **Prinsip Objektivitas Audit:** Audit ini **tidak** menyimpulkan pelanggaran lisensi tanpa bukti, **tidak** menganggap seluruh aset lama otomatis ilegal maupun otomatis aman, dan **tidak** mengasumsikan semua script melakukan *scraping*. Klasifikasi metode perolehan didasarkan langsung pada pembacaan source code script dan log eksekusi aktual.

---

## 1. Ringkasan Jumlah Aset

### A. Aset Audio Library Terkatalog di Workspace (`43` file · `154.17 MB`)

| Sumber Platform | Jumlah di Workspace | Ukuran Total | Masuk Whitelist Phase 3E? | Lokasi Saat Ini | Metode Perolehan Terbukti | Status Legacy Phase 3E |
|---|---:|---:|:---:|---|---|---|
| **Mixkit** | **`25`** | `102.46 MB` (`107,431,970 B`) | **TIDAK** *(dihentikan)* | `docs/audio-library-governance/quarantine/mixkit_pending_review/` | `automated_site_download` | **`legacy_automated_suspect`** |
| **Pixabay** | **`0`** | `0.00 MB` (`0 B`) | **TIDAK** *(dihentikan)* | — *(tidak pernah diunduh)* | — | — |
| **OpenGameArt** | **`2`** | `3.99 MB` (`4,179,451 B`) | **TIDAK** *(di luar 3 sumber resmi)* | `BGM-02`: `cartoon-short-kit/public/audio-library/bgm/dark-ambient/`<br>`BGM-06`: `docs/audio-library-governance/quarantine/melody_similarity_review/` | `automated_site_download` | `BGM-02`: **`legacy_review`**<br>`BGM-06`: **`legacy_blocked`** *(melody review)* |
| **BigSoundBank** | **`16`** | `47.73 MB` (`50,050,468 B`) | **YA** *(CC0 1.0, manual di masa depan)* | `cartoon-short-kit/public/audio-library/` | `automated_site_download` *(Phase 3C)* | **`legacy_review`** *(tidak auto-approved!)* |
| **TOTAL LIBRARY** | **`43`** | **`154.17 MB`** | — | — | — | **`0` auto-approved di sistem baru** |

### B. Aset Audio Non-Library di Workspace (`86` file · `18.69 MB`)

| Kategori Non-Library | Jumlah | Ukuran | Metode Perolehan | Boleh Dipakai Produksi? | Keterangan |
|---|---:|---:|---|:---:|---|
| Benchmark sintetis (`cartoon-short-kit/public/benchmark_dummy_6s.wav`) | `1` | `1.10 MB` (`1,152,044 B`, `6.00 s`, `sha256: e39bd3272944d4bb…`) | `local_file_processing_only` | Tidak *(dummy tes)* | Dipakai `BenchmarkScene.tsx` (Post-Phase 1) |
| Cache narasi Gemini TTS `Charon` (`aud01_raw.wav` + cache entry identik) | `2` | `1.64 MB` (`858,800 B` × 2, `17.73 s`, `sha256: a947aaea05fa881a…`) | Internal TTS API *(Phase 3B.2)* | Internal audisi | Sumber waktu absolut `AUD-01`; **jangan diubah** |
| Prototipe offline Phase 3D (`AUD01_audio_A/B/C.wav`) | `3` | `10.44 MB` (`3,648,078 B` × 3, `19.00 s`) | `local_file_processing_only` | Evaluasi internal | Output FFmpeg offline Phase 3D |
| Potongan analisis `rea-video` (`references/analysis/reference_01..03/rea/sfx/`) | `73` (`28+28+17`) | `4.26 MB` | `local_file_processing_only` | **TIDAK (DILARANG)** | Diekstrak lokal dari video referensi pribadi user untuk studi gaya Phase 2 |
| Contoh dokumentasi upstream `skills-sources/rea-video/docs/cases/` | `7` | `0.27 MB` | Upstream repo clone *(Apache-2.0)* | Tidak *(read-only upstream)* | Salinan upstream read-only |
| **TOTAL WORKSPACE AUDIO** | **`129`** (`43 + 86`) | — | — | — | **`0` file tanpa asal-usul** |

### C. File Sementara di Direktori *Scratch* Sesi (`scratch/audio_staging/` — Di Luar Workspace)

- Total file audio tingkat atas di `scratch/audio_staging/`: **`52` file** (`33` Mixkit, `17` BigSoundBank, `2` OpenGameArt).
  - **`43` file** cocok `SHA-256` dengan 43 aset terkatalog di workspace.
  - **`9` file** berstatus *staged-only* (ditolak saat audisi Phase 3C / cadangan — **tidak pernah masuk** `cartoon-short-kit/public/`): **`8` Mixkit** (`5` Music MP3 + `3` SFX WAV) + **`1` BigSoundBank** (`indoor-low-electric-drone-hum-01.wav`, ditolak karena suara quadcopter).
- Selain itu terdapat **`58` potongan pendek** di `scratch/audio_staging/listen_excerpts/` (`17.30 MB`, hasil `ffmpeg` lokal untuk audisi Phase 3C).

---

## 2. Pemisahan Mixkit vs Pixabay

### Mixkit (`25` file di workspace + `8` *staged-only* di scratch = `33` file pernah diunduh)
- Seluruh **`25` file workspace (`102.46 MB`)** sebelumnya **sudah dipindahkan keluar** dari `cartoon-short-kit/public/audio-library/` ke `docs/audio-library-governance/quarantine/mixkit_pending_review/` pada Phase 3C.1 (`6` BGM MP3 + `6` Ambience WAV + `4` SFX WAV + `9` Transitions WAV/MP3).
- **Status pemakaian pada proyek produksi:** **`0` episode, `0` komposisi Remotion, `0` prototipe Phase 3D.**
- **Referensi teks:** Hanya disebut di laporan historis Phase 3C/3C.1/3D, katalog `v1.1.0`, manifest karantina, `MIXKIT_TERMS_CLARIFICATION_DRAFT.md`, serta `1` catatan referensi umum di `.agents/skills/rea-video/references/audio.md` L95 (bukan kode pengunduh).

### Pixabay (`0` file di workspace · `0` file di scratch)
- **Tidak ditemukan satu pun file audio Pixabay** di seluruh workspace maupun di `scratch/audio_staging/`.
- Empat kemunculan kata `pixabay` di `audio_asset_catalog.json` semata-mata merupakan **catatan pengecualian tingkat platform** (`"Pixabay Music & Sound Effects (platform-level)"`, URL `https://pixabay.com/service/license-summary/`) yang mendokumentasikan bahwa Pixabay sengaja **dilewati** pada Phase 3C (hambatan Cloudflare & risiko klaim Content ID).

---

## 3. Hasil Pemeriksaan Metode Akuisisi & Daftar Script Downloader

### A. Di Dalam Root Repository (`D:\PORTOFOLIO\CLAUDE EDITING VIDEO`)
- **Jumlah script downloader / scraper Mixkit atau Pixabay:** **`0` file**.
- `scripts/`, `tts/`, `cartoon-short-kit/scripts/`, `cartoon-short-kit/audio-kit/`, dan `cartoon-short-kit/src/` **tidak mengandung** satu pun panggilan jaringan ke Mixkit, Pixabay, BigSoundBank, OpenGameArt, Freesound, Sonniss, atau ZapSplat.
- `cartoon-short-kit/audio-kit/` adalah synthesizer DSP prosedural lokal murni (upstream `cartoon-3d-short`).

### B. Di Direktori *Scratch* Sesi (`<appDataDir>/brain/e4094ff6-.../scratch/`)

| Script | Jenis Aktivitas Aktual | Domain yang Diakses | Fungsi Lokal yang Berguna | Klasifikasi Metode | Tindakan Phase B |
|---|---|---|---|---|---|
| `stage_and_verify_assets.py` (`401` baris) | Mengunduh langsung `47` biner audio + halaman HTML aset via `urllib.request` (serial 1-thread, delay `0.3–0.4 s`) | `mixkit.co`, `bigsoundbank.com`, `opengameart.org`, `creativecommons.org` | `is_html_bytes()` (cek HTML error lokal) | **`automated_site_download`** | **Nonaktifkan fungsi jaringan** (`fetch_cached`, `download_file`, main loop) |
| `fetch_missing_5.py` (`110` baris) | Mengunduh langsung `5` biner audio Mixkit + modal HTML via `urllib.request` (serial 1-thread, delay `0.4 s`) | `mixkit.co` | — | **`automated_site_download`** | **Nonaktifkan seluruh eksekusi jaringan** |
| `discover_candidates.py` (`201` baris) | Mengambil halaman daftar mood/kategori HTML & parsing JSON-LD secara otomatis (`0` audio biner diunduh) | `mixkit.co`, `bigsoundbank.com`, `opengameart.org`, `freesound.org` | Parsing teks HTML | **`automated_scraping`** *(metadata)* | **Nonaktifkan seluruh pengambilan halaman** |
| `discover_bsb.py` (`46` baris) | Mengambil halaman pencarian/kategori HTML BigSoundBank (`0` audio biner) | `bigsoundbank.com` | — | **`automated_scraping`** *(metadata)* | **Nonaktifkan** |
| `discover_bsb_extra.py` (`53` baris) | Mengambil `7` halaman kategori SFX HTML Mixkit/BigSoundBank (`0` audio biner) | `mixkit.co`, `bigsoundbank.com` | — | **`automated_scraping`** *(metadata)* | **Nonaktifkan** |
| `probe_sources.py` (`69` baris) | Memeriksa ketersediaan halaman terms/kategori awal (`0` audio biner) | `mixkit.co`, `bigsoundbank.com`, `opengameart.org`, `freesound.org` | `strip_html()` | **`automated_scraping`** *(probe HTML)* | **Nonaktifkan panggilan jaringan**, pertahankan `strip_html()` |
| `inspect_html_details.py` (`40` baris) | `GET` contoh HTML & `HEAD` check 3 URL (`0` audio biner) | `mixkit.co`, `bigsoundbank.com`, `freesound.org` | — | **`automated_scraping`** *(probe HTML)* | **Nonaktifkan** |
| `fetch_licenses.py` (`68` baris) | Mengambil snapshot halaman teks lisensi resmi (`0` audio biner) | `mixkit.co`, `bigsoundbank.com`, `creativecommons.org`, `freesound.org`, `freepd.com` | `strip_html()` | **`automated_site_download`** *(teks lisensi)* | **Nonaktifkan panggilan jaringan**, pertahankan `strip_html()` |
| `verify_bsb_oga.py` (`55` baris) | Memverifikasi metadata HTML BigSoundBank/OpenGameArt via `requests` (`0` audio biner) | `bigsoundbank.com`, `opengameart.org`, `freesound.org` | — | **`automated_scraping`** *(verifikasi HTML)* | **Nonaktifkan** |
| `capture_screenshots.py` (`98` baris) | Menjalankan Chrome `--headless` untuk mengambil screenshot PNG bukti lisensi & kategori (`0` audio biner) | `mixkit.co`, `bigsoundbank.com`, `opengameart.org`, `creativecommons.org`, `freesound.org` | — | **`automated_scraping`** *(browser bukti)* | **Nonaktifkan** `snap()` & main loop |
| `assemble_library.py`, `validate_staged.py`, `patch_authors.py`, `migrate_phase3c1.py`, `audit_phase3c1.py`, `build_phase3d_prototypes.py` | Pemrosesan file lokal, hash `SHA-256`, `ffprobe`/`ffmpeg`, pembuatan katalog & prototipe | Tidak ada *(100% lokal)* | Ya | **`local_file_processing_only`** | **Dipertahankan utuh** |

---

## 4. Pemeriksaan Mekanisme Pipeline `/buat-short`, Remotion & Mixing Saat Ini

- **`/buat-short` (`.agents/skills/buat-short/SKILL.md`):** Belum memiliki pemilih audio otomatis berbasis kode maupun downloader otomatis. STEP 5.4 & 5.7 baru memberi arahan konseptual (*beat sheet* 6 kanal dan catatan mixing BGM `18–22 dB` di bawah narasi).
- **Komposisi Remotion (`cartoon-short-kit/src/`):**
  - `BenchmarkScene.tsx` hanya memuat `staticFile("benchmark_dummy_6s.wav")` (audio sintetis lokal 6 detik).
  - `Bridge.tsx` dan `SmokeTestScene.tsx` tidak memuat file audio Mixkit, Pixabay, BigSoundBank, maupun OpenGameArt.
- **`production/content_registry.json`:** `items: []`, `daily_sessions: []` (**`0` episode produksi final**).
- **Audio Mixing Preset:** Disimpan di `docs/audio_mixing_config.json` (provisional `-1.0 dBTP`, `48 kHz` stereo `pcm_s16le`, vocal-pocket EQ + sidechain ducking) — **tidak diubah** pada Phase 3E.

---

## 5. Daftar Lengkap File & Metadata Aset Terkatalog

### 5.1 Aset Mixkit (`25` file — Karantina di Workspace)

| Asset ID | Nama File | Path Relatif Saat Ini | Format | Durasi (s) | Ukuran (B) | SHA-256 (16 char awal) | URL Sumber | Tgl Unduh | Metode Perolehan | Bukti Lisensi | Pemakaian Proyek | Status Legacy |
|---|---|---|---|---:|---:|---|---|---|---|---|---|---|
| `BGM-01` | `dark-ambient-selpan-drone-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/dark-ambient/dark-ambient-selpan-drone-01.mp3` | `mp3` | 193.62 | 6,197,797 | `3d46ec4a1572e00a…` | https://mixkit.co/free-stock-music/mood/eerie/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-01/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `BGM-03` | `psych-suspense-piano-horror-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/psychological-suspense/psych-suspense-piano-horror-01.mp3` | `mp3` | 113.00 | 3,617,898 | `f7ce9f4c051feacd…` | https://mixkit.co/free-stock-music/mood/eerie/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-03/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `BGM-04` | `investigation-feedback-dreams-02.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/psychological-suspense/investigation-feedback-dreams-02.mp3` | `mp3` | 149.31 | 4,780,080 | `13dff735e4cc2cc0…` | https://mixkit.co/free-stock-music/mood/mysterious/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-04/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `BGM-05` | `psych-suspense-echoes-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/investigation/psych-suspense-echoes-01.mp3` | `mp3` | 226.30 | 9,052,021 | `49842074dc06f05a…` | https://mixkit.co/free-stock-music/mood/eerie/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-05/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `BGM-07` | `escalation-torn-threads-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/escalation/escalation-torn-threads-01.mp3` | `mp3` | 115.99 | 3,714,156 | `1235607b51e5b94d…` | https://mixkit.co/free-stock-music/mood/eerie/ | `2026-12-06 15:35:02` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-07/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `BGM-08` | `dark-reveal-fallen-asper-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/bgm/dark-reveal/dark-reveal-fallen-asper-01.mp3` | `mp3` | 294.90 | 9,436,800 | `3d1d4ee42d13c167…` | https://mixkit.co/free-stock-music/atmospheres/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-08/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-01` | `dark-cinematic-room-tone-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/indoor/dark-cinematic-room-tone-01.wav` | `wav` | 75.00 | 13,230,730 | `13fef787b04d0340…` | https://mixkit.co/free-sound-effects/discover/suspense/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-01/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-04` | `wild-crickets-insects-ambience-02.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/outdoor/wild-crickets-insects-ambience-02.wav` | `wav` | 26.01 | 4,588,526 | `dcf4574791c8c49a…` | https://mixkit.co/free-sound-effects/discover/ambience/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-04/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-05` | `light-rain-loop-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/weather/light-rain-loop-01.wav` | `wav` | 15.00 | 2,646,730 | `0e90fa5f678cca69…` | https://mixkit.co/free-sound-effects/rain/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-05/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-06` | `scary-graveyard-wind-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/weather/scary-graveyard-wind-01.wav` | `wav` | 12.36 | 2,179,948 | `712e2f64ba56fed9…` | https://mixkit.co/free-sound-effects/horror/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-06/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-07` | `abandoned-suspense-ambience-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/abandoned-location/abandoned-suspense-ambience-01.wav` | `wav` | 62.50 | 11,025,704 | `bd10c956cbcb55d9…` | https://mixkit.co/free-sound-effects/discover/suspense/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-07/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `AMB-08` | `horror-night-woods-ambience-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/ambience/abandoned-location/horror-night-woods-ambience-01.wav` | `wav` | 82.14 | 14,490,224 | `9f623396410f8aba…` | https://mixkit.co/free-sound-effects/horror/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-08/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `SFX-10` | `footsteps-corridor-tunnel-loop-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/sfx/footsteps/footsteps-corridor-tunnel-loop-01.wav` | `wav` | 8.14 | 1,438,600 | `8df1ee4133fc84fc…` | https://mixkit.co/free-sound-effects/footsteps/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-10/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `SFX-12` | `heartbeat-slow-tension-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/sfx/psychological/heartbeat-slow-tension-01.wav` | `wav` | 45.34 | 7,998,100 | `822be1b3de5bdd07…` | https://mixkit.co/free-sound-effects/discover/heartbeat/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-12/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `SFX-14` | `electric-flicker-crackles-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/sfx/psychological/electric-flicker-crackles-01.wav` | `wav` | 1.90 | 335,956 | `535de5faed512010…` | https://mixkit.co/free-sound-effects/discover/electric/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-14/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `SFX-16` | `low-bass-rumble-hum-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/sfx/psychological/low-bass-rumble-hum-01.wav` | `wav` | 7.00 | 1,234,368 | `55db3ca5c1d5245a…` | https://mixkit.co/free-sound-effects/transition/ | `2026-12-06 15:35:02` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-16/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-01` | `cinematic-suspense-swell-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/risers/cinematic-suspense-swell-01.wav` | `wav` | 11.27 | 2,982,386 | `6cff66e20e1731cd…` | https://mixkit.co/free-sound-effects/discover/suspense/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-01/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-02` | `cinematic-subtle-riser-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/risers/cinematic-subtle-riser-01.wav` | `wav` | 2.58 | 454,958 | `66e155c95ef65f6f…` | https://mixkit.co/free-sound-effects/discover/riser/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-02/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-03` | `cinematic-whoosh-deep-impact-01.mp3` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/impacts/cinematic-whoosh-deep-impact-01.mp3` | `mp3` | 4.08 | 167,100 | `ac9ff0628580ef9b…` | https://mixkit.co/free-sound-effects/horror/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-03/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-04` | `deep-heartbeat-impact-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/impacts/deep-heartbeat-impact-01.wav` | `wav` | 3.47 | 612,052 | `6097c4b9350beb3f…` | https://mixkit.co/free-sound-effects/impact/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-04/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-05` | `suspense-cinematic-impact-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/impacts/suspense-cinematic-impact-01.wav` | `wav` | 10.98 | 1,936,372 | `15583cbc68c0f6c9…` | https://mixkit.co/free-sound-effects/impact/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-05/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-06` | `ghostly-whoosh-passing-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/whooshes/ghostly-whoosh-passing-01.wav` | `wav` | 3.76 | 663,484 | `38fd690ea73f1039…` | https://mixkit.co/free-sound-effects/whoosh/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-06/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-07` | `reverse-cinematic-whoosh-impact-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/whooshes/reverse-cinematic-whoosh-impact-01.wav` | `wav` | 10.08 | 2,666,456 | `a6a4ef9386147b40…` | https://mixkit.co/free-sound-effects/cinematic/ | `2026-12-06 15:35:02` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-07/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-08` | `tension-glass-hit-sting-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/stingers/tension-glass-hit-sting-01.wav` | `wav` | 4.72 | 1,248,626 | `75def6245c7235b8…` | https://mixkit.co/free-sound-effects/cinematic/ | `2026-12-06 15:35:02` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-08/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |
| `TRN-09` | `metallic-sweep-sting-01.wav` | `docs/audio-library-governance/quarantine/mixkit_pending_review/transitions/stingers/metallic-sweep-sting-01.wav` | `wav` | 4.15 | 732,898 | `35c1e1f83809f07e…` | https://mixkit.co/free-sound-effects/discover/suspense/ | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/TRN-09/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_automated_suspect` |

### 5.2 Aset OpenGameArt (`2` file — Non-Whitelist Phase 3E)

| Asset ID | Nama File | Path Relatif Saat Ini | Format | Durasi (s) | Ukuran (B) | SHA-256 (16 char awal) | URL Sumber | Tgl Unduh | Metode Perolehan | Bukti Lisensi | Pemakaian Proyek | Status Legacy |
|---|---|---|---|---:|---:|---|---|---|---|---|---|---|
| `BGM-02` | `dark-shrine-ambient-loop-cc0-01.mp3` | `cartoon-short-kit/public/audio-library/bgm/dark-ambient/dark-shrine-ambient-loop-cc0-01.mp3` | `mp3` | 56.61 | 905,717 | `2c4279f16ac57f3c…` | https://opengameart.org/content/dark-shrine-loop | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-02/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | AUD-01 Phase 3D offline prototype (`AUD01_audio_cue_sheet.json`) | `legacy_review` |
| `BGM-06` | `night-streets-suspense-cc0-01.mp3` | `docs/audio-library-governance/quarantine/melody_similarity_review/bgm/investigation/night-streets-suspense-cc0-01.mp3` | `mp3` | 163.68 | 3,273,734 | `4bb17590f70a0500…` | https://opengameart.org/content/night-of-the-streets-horrorsuspense | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/BGM-06/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_blocked` |

### 5.3 Aset BigSoundBank (`16` file — Domain Whitelist, Akuisisi Phase 3C via Script)

> **Catatan Kejujuran Penting:** Seluruh `16/16` file BigSoundBank di bawah ini memiliki salinan `page.html` yang **terverifikasi mengandung label `Free and Royalty Free`** (mengacu ke CC0 1.0 Universal pada `bigsoundbank_licenses.txt`). **Lisensi CC0 1.0 tersebut tidak otomatis dinyatakan batal** hanya karena metode pengunduhan Phase 3C dilakukan via script; namun sesuai kebijakan manual Phase 3E/3E.1, ke-16 aset ini **TIDAK otomatis diberi status `approved`**, melainkan tetap pada **`legacy_review`** menunggu pemeriksaan manual berdasarkan bukti aktual (atau pengunduhan ulang manual disertai *License Certificate* dari akun Favorites BigSoundBank).

| Asset ID | Nama File | Path Relatif Saat Ini | Format | Durasi (s) | Ukuran (B) | SHA-256 (16 char awal) | URL Sumber | Tgl Unduh | Metode Perolehan | Bukti Lisensi | Pemakaian Proyek | Status Legacy |
|---|---|---|---|---:|---:|---|---|---|---|---|---|---|
| `AMB-02` | `night-crickets-insects-01.wav` | `cartoon-short-kit/public/audio-library/ambience/outdoor/night-crickets-insects-01.wav` | `wav` | 14.13 | 1,358,054 | `42c0224410e44de2…` | https://bigsoundbank.com/song-of-nocturnal-insect-2-s0425.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-02/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `AMB-03` | `night-after-rain-outdoor-01.wav` | `cartoon-short-kit/public/audio-library/ambience/outdoor/night-after-rain-outdoor-01.wav` | `wav` | 67.08 | 12,879,880 | `af066ef5491d3726…` | https://bigsoundbank.com/night-after-rain-s0621.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/AMB-03/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | AUD-01 Phase 3D offline prototype (`AUD01_audio_cue_sheet.json`) | `legacy_review` |
| `SFX-01` | `wooden-door-creak-slow-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/wooden-door-creak-slow-01.wav` | `wav` | 6.42 | 1,132,998 | `4d878fc96907e248…` | https://bigsoundbank.com/long-creaking-door-s0306.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-01/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-02` | `door-closing-solid-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/door-closing-solid-01.wav` | `wav` | 3.83 | 1,105,868 | `61aeb872af64e624…` | https://bigsoundbank.com/apartment-door-closing-1-s1704.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-02/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-03` | `door-lock-old-key-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/door-lock-old-key-01.wav` | `wav` | 17.37 | 1,668,514 | `dcb34f8ceb05f5f3…` | https://bigsoundbank.com/lock-and-big-key-s0378.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-03/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-04` | `wooden-door-knock-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/wooden-door-knock-01.wav` | `wav` | 10.06 | 967,154 | `9564e16c82ca7249…` | https://bigsoundbank.com/door-knock-s0095.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-04/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-05` | `keys-drop-wooden-floor-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/keys-drop-wooden-floor-01.wav` | `wav` | 11.55 | 1,019,932 | `23286520b5f8b892…` | https://bigsoundbank.com/keys-thrown-on-wood-floors-1-s0083.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-05/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-06` | `glass-shatter-break-01.wav` | `cartoon-short-kit/public/audio-library/sfx/doors-and-objects/glass-shatter-break-01.wav` | `wav` | 8.17 | 785,318 | `49b2d6857fb2efce…` | https://bigsoundbank.com/broken-glass-s0771.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-06/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-07` | `footsteps-wooden-floor-01.wav` | `cartoon-short-kit/public/audio-library/sfx/footsteps/footsteps-wooden-floor-01.wav` | `wav` | 8.65 | 763,722 | `ed4009d9d94b0aa8…` | https://bigsoundbank.com/man-footsteps-on-the-wooden-floor-s0165.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-07/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-08` | `footsteps-wooden-stairs-01.wav` | `cartoon-short-kit/public/audio-library/sfx/footsteps/footsteps-wooden-stairs-01.wav` | `wav` | 54.23 | 15,618,086 | `1977eda10bb75c67…` | https://bigsoundbank.com/going-down-wooden-stairs-1-s3025.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-08/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-09` | `footsteps-stone-concrete-stairs-01.wav` | `cartoon-short-kit/public/audio-library/sfx/footsteps/footsteps-stone-concrete-stairs-01.wav` | `wav` | 26.51 | 2,545,950 | `0a1291ca97d6c63e…` | https://bigsoundbank.com/step-shoe-on-stone-staircase-s0606.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-09/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-11` | `clock-ticking-mechanical-01.wav` | `cartoon-short-kit/public/audio-library/sfx/psychological/clock-ticking-mechanical-01.wav` | `wav` | 43.21 | 6,223,478 | `a8bd1b1f7a58002b…` | https://bigsoundbank.com/tic-tac-mechanical-alarm-clock-s1372.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-11/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | AUD-01 Phase 3D offline prototype (`AUD01_audio_cue_sheet.json`) | `legacy_review` |
| `SFX-13` | `radio-static-crackles-01.wav` | `cartoon-short-kit/public/audio-library/sfx/psychological/radio-static-crackles-01.wav` | `wav` | 3.80 | 671,022 | `63084d47d325d454…` | https://bigsoundbank.com/crackling-radio-2-s0313.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-13/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-15` | `phone-vibration-alert-01.wav` | `cartoon-short-kit/public/audio-library/sfx/psychological/phone-vibration-alert-01.wav` | `wav` | 9.78 | 863,848 | `186bbfef1458986c…` | https://bigsoundbank.com/mobile-phone-vibrator-2-s0023.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-15/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | Belum dipakai di proyek/episode | `legacy_review` |
| `SFX-17` | `wooden-floorboard-creak-01.wav` | `cartoon-short-kit/public/audio-library/sfx/environmental/wooden-floorboard-creak-01.wav` | `wav` | 17.92 | 1,721,226 | `a19a55c06ba88860…` | https://bigsoundbank.com/floating-floor-squeaks-s0518.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-17/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | AUD-01 Phase 3D offline prototype (`AUD01_audio_cue_sheet.json`) | `legacy_review` |
| `SFX-18` | `distant-thunder-rumble-01.wav` | `cartoon-short-kit/public/audio-library/sfx/environmental/distant-thunder-rumble-01.wav` | `wav` | 5.03 | 725,418 | `88b9cc1944d63662…` | https://bigsoundbank.com/thunder-2-s3113.html | `2026-12-06 15:32:27` | `automated_site_download` | `docs/audio-library-governance/licenses/evidence/SFX-18/` (`page.html`, `asset_page.png`, `provenance.json`, `LICENSE_REFERENCE.txt`) | AUD-01 Phase 3D offline prototype (`AUD01_audio_cue_sheet.json`) | `legacy_review` |

### 5.4 File *Staged-Only* di `scratch/audio_staging/` (`9` file — Tidak Pernah Masuk `public/`)

| Filename (Scratch Staging) | Sumber Staging | Format | Durasi (s) | Ukuran (B) | SHA-256 (16 char awal) | Metode Perolehan | Status |
|---|---|---|---:|---:|---|---|---|
| `dark-ambient-unforgiven-drone-02.mp3` | `mixkit_music` | `mp3` | 133.75 | 4,281,618 | `2f93d59913fb8e79…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `dark-reveal-ode-to-loneliness-02.mp3` | `mixkit_music` | `mp3` | 119.00 | 3,810,160 | `406a03529dbe3198…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `escalation-fright-night-02.mp3` | `mixkit_music` | `mp3` | 101.29 | 3,243,407 | `144384cf2bcda807…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `horror-atmosphere-delirium-drone-01.mp3` | `mixkit_music` | `mp3` | 289.62 | 9,269,797 | `c5b38b0191bada42…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `indoor-low-electric-drone-hum-01.wav` | `bsb_cc0` | `wav` | 17.65 | 2,542,596 | `9fe78d796542fcf3…` | `automated_site_download` | `legacy_review` (staged-only, tidak masuk `public/`) |
| `investigation-dark-shadows-01.mp3` | `mixkit_music` | `mp3` | 106.12 | 3,398,179 | `e9268aa45b2f609b…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `reverse-suspense-swell-02.wav` | `mixkit_sfx` | `wav` | 12.44 | 3,292,586 | `e13786667aae969a…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `thick-wooden-door-knock-02.wav` | `mixkit_sfx` | `wav` | 1.15 | 203,474 | `705eb1407d996fe2…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |
| `wind-passing-eerie-gust-01.wav` | `mixkit_sfx` | `wav` | 54.98 | 9,697,816 | `b82375f350b46dfb…` | `automated_site_download` | `legacy_automated_suspect` (staged-only, tidak masuk `public/`) |

---

## 6. Aset yang Sudah Dipakai dalam Proyek / Prototipe

| Proyek / Prototipe | File Manifest | Asset ID Terpakai | Path Referensi (Wajib Tidak Rusak!) | Status |
|---|---|---|---|---|
| **Episode produksi `/buat-short`** | `production/content_registry.json` | *Belum ada (`0` episode)* | — | Kosong |
| **Post-Phase 1 Technical Benchmark** | `cartoon-short-kit/src/videos/smoke-test/BenchmarkScene.tsx` | `benchmark_dummy_6s.wav` *(sintetis lokal)* | `cartoon-short-kit/public/benchmark_dummy_6s.wav` | Pertahankan in-place |
| **Phase 3D Offline Audio Prototype (`AUD-01`)** | `production/audio-prototypes/phase3d/AUD01_audio_cue_sheet.json` | `BGM-02` *(OpenGameArt)*, `AMB-03`, `SFX-11`, `SFX-17`, `SFX-18` *(BigSoundBank)* | `cartoon-short-kit/public/audio-library/{bgm,ambience,sfx}/...` | **Pertahankan path lama in-place!** |

> **Keputusan Non-Destruktif (Sesuai §4 Phase B):** Karena `5` file di `cartoon-short-kit/public/audio-library/` direferensikan langsung oleh `AUD01_audio_cue_sheet.json`, dan `26` file karantina di `docs/audio-library-governance/quarantine/` direferensikan oleh `migration_sha256_manifest.json`, `PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md`, serta `MIXKIT_TERMS_CLARIFICATION_DRAFT.md`, **file biner asli TIDAK dipindahkan ulang atau diduplikasi**, melainkan didaftarkan & diblokir secara penuh melalui manifest karantina resmi di `production/audio-library/legacy-quarantine/`.

---

## 7. Aset yang Belum Diketahui Asal-Usulnya

- **Jumlah aset library dengan asal-usul tidak diketahui (`unknown`):** **`0` file**. Seluruh `43` aset library, `9` file *staged-only*, dan `86` file non-library memiliki asal-usul, hash `SHA-256`, dan konteks pembuatan yang terverifikasi.

---

## 8. Temuan Terkait Lisensi & Risiko

1. **Mixkit (`25` workspace + `8` staged-only):** Teks lisensi individual (*Mixkit Stock Music/SFX Free License*) valid untuk penggunaan komersial YouTube, namun **Clause 9.10 User Terms** (revisi `October 2, 2025`, `Shutterstock, Inc.`) membatasi *"scripts or bots to mass download Items (including... entire library and/or database)"* tanpa batas angka eksplisit. **Tidak dibuat kesimpulan hukum final**; seluruh `25` aset diblokir dari produksi baru (`legacy_automated_suspect`).
2. **Pixabay (`0` file):** Tidak ada risiko file lama karena tidak pernah diunduh; tetap dikeluarkan dari whitelist sumber baru.
3. **OpenGameArt `BGM-06` (`Night of the Streets`):** Badge lisensi resmi tunggal adalah `CC0 1.0 Universal`, tetapi komentar halaman tahun 2017 menyebut kemiripan melodi dengan serial TV *Moomins* (*bukan* tuduhan plagiarisme). Diblokir (`legacy_blocked`) menunggu keputusan pengguna.
4. **OpenGameArt `BGM-02` (`Dark Shrine`):** Berlisensi `CC0 1.0 Universal` (`qubodup`, remix `'Shrine'` oleh `yd` dengan komentar persetujuan `yd`), tetapi OpenGameArt tidak termasuk dalam 3 sumber whitelist Phase 3E (`Sonniss`, `BigSoundBank`, `ZapSplat`). Dipelihara hanya untuk referensi prototipe Phase 3D (`legacy_review`), tidak dipilih otomatis untuk episode baru.
5. **BigSoundBank (`16` file):** `16/16` terverifikasi mengandung label `Free and Royalty Free` (`CC0 1.0`). Namun `4` file berasal dari kontributor tamu (`SFX-01` & `SFX-13` `DenisChardonnet`, `SFX-05` `YuHirà`, `SFX-07` `DavidGreck`) sehingga `content_id_status` dipertahankan konservatif `unknown` (`12` lainnya karya `Joseph SARDIN` / co-author `Axeline T.` bertanda `not_registered_confirmed`). **Perlu dicatat:** status CC0 maupun `not_registered_confirmed` bukan jaminan mutlak bebas *false claim* pihak ketiga pada Content ID otomatis.
6. **File potongan `references/analysis/reference_01..03/rea/sfx/` (`73` WAV):** Merupakan ekstrak video referensi pribadi — **berisiko hak cipta tinggi jika pernah dipakai sebagai SFX produksi**. Wajib tetap terisolasi di folder `references/` dan tidak boleh diimpor ke `production/audio-library/`.

---

## 9. Rekomendasi Penanganan

1. **Blokir keras Mixkit & Pixabay** dari semua produksi baru via `source_registry.json` dan `production/audio-library/legacy-quarantine/`.
2. **Nonaktifkan seluruh 10 script jaringan Phase 3C di `scratch/`** tanpa menghapus histori atau merusak fungsi lokal murni (`strip_html`, `is_html_bytes`).
3. **Pertahankan file biner asli in-place** agar `0` referensi Phase 3C.1 / Phase 3D rusak dan tidak terjadi duplikasi `154.17 MB` biner.
4. **Opsional tindak lanjut pengguna atas Mixkit:** Kirim atau arsipkan [MIXKIT_TERMS_CLARIFICATION_DRAFT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/MIXKIT_TERMS_CLARIFICATION_DRAFT.md) (kontak `terms@help.envato.com`, subjek `Mixkit User Terms`).
5. **Opsional tindak lanjut pengguna atas 16 BigSoundBank CC0:** Tinjau secara manual atau unduh ulang lewat browser resmi (dengan akun gratis + *Favorites License Certificate* PDF) lalu impor via workflow baru `python -m audio_library import`.
6. **Untuk semua proyek baru:** Gunakan hanya 3 sumber resmi (*whitelist*) melalui pengunduhan manual oleh pengguna: **Sonniss GDC Game Audio Bundle**, **BigSoundBank**, dan **ZapSplat**.

---

## Lampiran — Daftar `SHA-256` Penuh (43 Aset Terkatalog)

| Asset ID | Sumber | Filename | SHA-256 Penuh (64-char) | Disk Cocok |
|---|---|---|---|:---:|
| `BGM-01` | Mixkit | `dark-ambient-selpan-drone-01.mp3` | `3d46ec4a1572e00a7da4b3e697067c7cbb07331bc5837758985ff95eda858267` | Ya |
| `BGM-03` | Mixkit | `psych-suspense-piano-horror-01.mp3` | `f7ce9f4c051feacd95b1fd429a1852f4ac1ed81eb51b43c61b432d6ccdc607fd` | Ya |
| `BGM-04` | Mixkit | `investigation-feedback-dreams-02.mp3` | `13dff735e4cc2cc0a36c29f3492d92799f8f14f1d9ddae28a8bcf2544cc1470c` | Ya |
| `BGM-05` | Mixkit | `psych-suspense-echoes-01.mp3` | `49842074dc06f05a40690c2b3af42bd32be76a5f6505a65cfe952b2fe1ccb5de` | Ya |
| `BGM-07` | Mixkit | `escalation-torn-threads-01.mp3` | `1235607b51e5b94dbf6b837f4ad00cd19ff370ca110e90e6a6c8b9dadf0e6241` | Ya |
| `BGM-08` | Mixkit | `dark-reveal-fallen-asper-01.mp3` | `3d1d4ee42d13c167dcba407e52b57073b4e402cf68718662bef9cbe0a2fb4ef4` | Ya |
| `AMB-01` | Mixkit | `dark-cinematic-room-tone-01.wav` | `13fef787b04d0340acd40a086eab44e6cbdaad502b14f624e0efb55622d161de` | Ya |
| `AMB-04` | Mixkit | `wild-crickets-insects-ambience-02.wav` | `dcf4574791c8c49a9e55d088b577a5132a7ae3bf14d0eadbefba8b8e789b8965` | Ya |
| `AMB-05` | Mixkit | `light-rain-loop-01.wav` | `0e90fa5f678cca6966e66477b75b8fe608bf845d54e4b3e3efff839b9cc6805e` | Ya |
| `AMB-06` | Mixkit | `scary-graveyard-wind-01.wav` | `712e2f64ba56fed9a2aaeb9a9d693e7bfad8ba79eef52ff498103b94a81bd53d` | Ya |
| `AMB-07` | Mixkit | `abandoned-suspense-ambience-01.wav` | `bd10c956cbcb55d9547d65545cc82b40a204b10264182745d2a115af5603e129` | Ya |
| `AMB-08` | Mixkit | `horror-night-woods-ambience-01.wav` | `9f623396410f8aba9ef85d7bc048272f6d5f2231c6bce51157db582d46625de4` | Ya |
| `SFX-10` | Mixkit | `footsteps-corridor-tunnel-loop-01.wav` | `8df1ee4133fc84fc985b3d768c22d167d6eab3cdda7e11231ad21e5afdd555c6` | Ya |
| `SFX-12` | Mixkit | `heartbeat-slow-tension-01.wav` | `822be1b3de5bdd0774173c0da82272addd7e6dde0ff46079d9b74e323a539627` | Ya |
| `SFX-14` | Mixkit | `electric-flicker-crackles-01.wav` | `535de5faed51201031124a2c4d2615dcb26a1865e2715ff932066f136f4836a0` | Ya |
| `SFX-16` | Mixkit | `low-bass-rumble-hum-01.wav` | `55db3ca5c1d5245a7c57a389843dd339556deb0518d05cba772bf6f3ec0a67fa` | Ya |
| `TRN-01` | Mixkit | `cinematic-suspense-swell-01.wav` | `6cff66e20e1731cd4ecd183795f7decc3cc5a0450fc4c87da98fe31641af6bcf` | Ya |
| `TRN-02` | Mixkit | `cinematic-subtle-riser-01.wav` | `66e155c95ef65f6fa34d3d4b238a505d5f4872c4599333178b1b6015af93e384` | Ya |
| `TRN-03` | Mixkit | `cinematic-whoosh-deep-impact-01.mp3` | `ac9ff0628580ef9bb969c9e8282e299016fc563352ae2d86bd82070f3fee8926` | Ya |
| `TRN-04` | Mixkit | `deep-heartbeat-impact-01.wav` | `6097c4b9350beb3f6af7cc078bc81c0dd28ba381315eca066063a1cf85507db2` | Ya |
| `TRN-05` | Mixkit | `suspense-cinematic-impact-01.wav` | `15583cbc68c0f6c93991aa06c288cc6e68dff28bb7bb35235fb06cc7f83bd2f7` | Ya |
| `TRN-06` | Mixkit | `ghostly-whoosh-passing-01.wav` | `38fd690ea73f10395eda31cc50c827d40887d79bf68d28af5a4fa89288e43967` | Ya |
| `TRN-07` | Mixkit | `reverse-cinematic-whoosh-impact-01.wav` | `a6a4ef9386147b409e38bac1a94c1feac9d9a32fd366dc8d6cafa774c3431843` | Ya |
| `TRN-08` | Mixkit | `tension-glass-hit-sting-01.wav` | `75def6245c7235b852b33125a3bd062f3d94bdade66f1c7235a571b368d3ff8c` | Ya |
| `TRN-09` | Mixkit | `metallic-sweep-sting-01.wav` | `35c1e1f83809f07e96705315d64d4bae659473c1d1d7c7ae4a9330b559462018` | Ya |
| `BGM-02` | OpenGameArt | `dark-shrine-ambient-loop-cc0-01.mp3` | `2c4279f16ac57f3ca80592944af4e93aa2a35ad68f5e2dbc98ddf331d74b23ce` | Ya |
| `BGM-06` | OpenGameArt | `night-streets-suspense-cc0-01.mp3` | `4bb17590f70a05007a236c9818604763dfb176c16e1348bb75a2d016d1c91e76` | Ya |
| `AMB-02` | BigSoundBank | `night-crickets-insects-01.wav` | `42c0224410e44de2451858154a91004c4f4dc6bea85b8e8c56596822bb5183a0` | Ya |
| `AMB-03` | BigSoundBank | `night-after-rain-outdoor-01.wav` | `af066ef5491d37262aea4aa932e4c9cd70ff28315d89980ab19f47f91a1768d7` | Ya |
| `SFX-01` | BigSoundBank | `wooden-door-creak-slow-01.wav` | `4d878fc96907e248eccb9caee03b18da150b65494c6f959e8ea179d92ed443e0` | Ya |
| `SFX-02` | BigSoundBank | `door-closing-solid-01.wav` | `61aeb872af64e624148dcbfa95189db46762c516a05020bd93b5cbcaee8fb41c` | Ya |
| `SFX-03` | BigSoundBank | `door-lock-old-key-01.wav` | `dcb34f8ceb05f5f3a37c7d821471b62b876ce42cfe93caf6d6bcef4bbe5b3ea0` | Ya |
| `SFX-04` | BigSoundBank | `wooden-door-knock-01.wav` | `9564e16c82ca724996b144a933bcc22ca5f1f99f9e5bf8f92249ea3949be13e5` | Ya |
| `SFX-05` | BigSoundBank | `keys-drop-wooden-floor-01.wav` | `23286520b5f8b8929a10255c63dc0c2f63432856b7bf6578c929be8d5bbcc6ff` | Ya |
| `SFX-06` | BigSoundBank | `glass-shatter-break-01.wav` | `49b2d6857fb2efce6d2c96c9126849b0618bdf5bc15aab8a5211dc657c398f7b` | Ya |
| `SFX-07` | BigSoundBank | `footsteps-wooden-floor-01.wav` | `ed4009d9d94b0aa8d87b2ec6209c72edbe8d1ae45b667f2e9a723d3096addad8` | Ya |
| `SFX-08` | BigSoundBank | `footsteps-wooden-stairs-01.wav` | `1977eda10bb75c677594c58749842eef6089d76a3158104928258b2e0e593aca` | Ya |
| `SFX-09` | BigSoundBank | `footsteps-stone-concrete-stairs-01.wav` | `0a1291ca97d6c63ea00777d20e27ff39cd48093c6a3a0da74dc47b21b9a56bf0` | Ya |
| `SFX-11` | BigSoundBank | `clock-ticking-mechanical-01.wav` | `a8bd1b1f7a58002b2a80ad1320679748f62416444ec2691aa00b5b29f6bf248b` | Ya |
| `SFX-13` | BigSoundBank | `radio-static-crackles-01.wav` | `63084d47d325d4547b915d70a7b202a71b2be2d02a19c6a2e6b73330c808ea9d` | Ya |
| `SFX-15` | BigSoundBank | `phone-vibration-alert-01.wav` | `186bbfef1458986ce19764fa17380d6d91a47933acc5fefe11ee369d5b4336ea` | Ya |
| `SFX-17` | BigSoundBank | `wooden-floorboard-creak-01.wav` | `a19a55c06ba888603c210eebff8dbc5c3efa606a897b67303cf720c767f777fb` | Ya |
| `SFX-18` | BigSoundBank | `distant-thunder-rumble-01.wav` | `88b9cc1944d63662da3989114683ac616b0e93480d8b5fe4547fca7f52de17c2` | Ya |
