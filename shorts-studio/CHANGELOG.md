# Changelog — Antigravity 3D Shorts Studio (`/buat-short`)

Catatan kronologis milestone dan perubahan terverifikasi yang diekstrak dari laporan implementasi aktif di workspace.

---

## [2026-12-13] — Initial GitHub Sync (`shorts-studio/`)

### Added
- Sinkronisasi awal terkurasi ke repository private `MFirSyah/bahan_gambar` di bawah folder `shorts-studio/` (branch `feature/initial-shorts-studio-sync`) tanpa mengubah 4 file referensi visual yang sudah ada di root repository.
- Dokumentasi kolaborasi AI (ChatGPT ↔ Antigravity): `README.md`, `AGENTS.md` (dengan aturan kolaborasi AI §0), `CHANGELOG.md`, `docs/PROJECT_BRIEF.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/CURRENT_STATE.md`, `docs/DECISIONS.md`, dan `docs/handoffs/INITIAL_SYNC_HANDOFF.md`.
- Penguatan `.gitignore` untuk memastikan `.env`, cache TTS, hasil render MP4, audio biner, quarantine, `node_modules`, `.venv-*`, dan `.remotion-tmp/` tidak pernah terunggah.

---

## [2026-12-13] — Living History Visual & Niche Update

### Changed
- Pembaruan arah visual ke **`Living History — Animated Worlds`** (`PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md`, `docs/CHANNEL_VISUAL_BIBLE.md`, acuan artistik `referensi_design_animasi_baru.png`).
- Penambahan engine hybrid depth-parallax WebGL di `cartoon-short-kit/src/lib/livingHistoryWorld.tsx` (`LivingHistoryDepthStage`) dan preview scene `LivingHistoryPreviewScene.tsx`.
- Pembaruan niche utama `/buat-short` ke **Sejarah yang Jarang Diberitakan** (`Forgotten History` / `forgotten_history` & `History Revisited` / `history_revisited`) sambil mempertahankan kompatibilitas penuh untuk 3 niche legacy.
- Penambahan verifikasi akurasi sejarah (`pipeline/accuracy_qa.py`) dan test suite `tests/test_living_history_update.py`.
- Inisiasi batch sejarah pertama `batch_20261213_lobu_tua` (3 part, `Forgotten History`, voice `Arnold`) — saat ini berstatus `BUILD_FAILED` pasca HTTP 502 GeraiKita (`0 GP` tertagih), siap dilanjutkan via Mode 4 `resume_production`.

---

## [2026-12-13] — Somerton Full Visual Rebuild & Motion QA

### Fixed
- Mengatasi **cut-lag / camera ping-pong** (25/26 shot sebelumnya) dengan menempatkan `<SomertonCameraSync>` secara sinkron sebelum `<EditorialPostStack>` dan memperkenalkan kurva gerak kontinu `smoothGlide` (`shared/cameraRig.ts`), menurunkan spike cut-lag menjadi **0/26 shot**.
- Rebuild anatomi karakter, properti 3D membulat (`ExtrudeGeometry`), kartu bukti, dan sinkronisasi layer `NOINK` untuk `ep012_pria_somerton_1948` dengan audio reuse byte-for-byte (`0 GP`).
- Didokumentasikan di `SOMERTON_FULL_VISUAL_REBUILD_REPORT.md` dengan status jujur `TECHNICAL_AND_VISUAL_QA_PASSED — PENDING_USER_MANUAL_PLAYBACK_AND_AUDIO_REVIEW`.

---

## [2026-12-13] — Command Consolidation (`/buat-short` + `/shorts-studio-workflow`)

### Changed
- Menggabungkan `/shorts-studio-workflow` ke dalam `/buat-short` sebagai **single unified entry point** dengan **8 Mode Kerja** (`new_production`, `existing_episode_revision`, `full_visual_rebuild`, `resume_production`, `quality_audit`, `re_render`, `packaging`, `production_reporting`).
- Menambahkan referensi internal `.agents/skills/buat-short/references/STUDIO_ENGINE_RUNBOOK.md` dan memperluas router deterministik di `.agents/skills/buat-short/scripts/ux_flow.py` (`--route`, `--simulate-all-modes`).
- Mempertahankan `/cartoon-3d-short` secara permanen sebagai command legacy terisolasi.
- Diverifikasi lewat `tests/test_command_consolidation.py` (`COMMAND_CONSOLIDATION_REPORT.md`).

---

## [2026-12-13] — Audio-Visual Quality Upgrade & Audible BGM Standard

### Changed
- Pembaruan `docs/audio_mixing_config.json` (v2.0.0) ke standar **audible BGM** (`-13.5 dB` default / rentang `-18` hingga `-12 dB` di bawah narasi, vocal pocket EQ 260 Hz & 2600 Hz, sidechain ducking + pause lift, master target `-16` hingga `-14 LUFS`, true peak `<= -1.0 dBTP`).
- Produksi batch GeraiKita selesai dan terpaketkan: `batch_20261213_pria_somerton` (1 ep, Laura), `batch_20261213_orang_bunian` (2 ep, Laura), `batch_20261213_roll_film` (3 ep, Arnold).
- Didokumentasikan di `docs/VOICE_AUDIO_VISUAL_QUALITY_UPGRADE_REPORT.md` dan diuji di `tests/test_audio_visual_quality_upgrade.py`.

---

## [2026-12-08] — Master Implementation: Packaging, GeraiKita TTS, Flannan Repair & Render Lifecycle

### Added
- **GeraiKita AI (`elevenlabs-tts`) adapter** (`tts/geraikita.py`, `docs/geraikita_tts_config.json`) dengan strict 4-key wire allowlist, chunking ~925 char (`<= 1000`), MP3→WAV FFmpeg assembly, cache SHA-256 terisolasi, forward-only gate (mengunci permanen `ep001`–`ep011` pada Gemini), dan kemudian diperbarui ke **pemilihan voice eksplisit tingkat batch `Laura` / `Arnold`** (`docs/BATCH_VOICE_OVER_SELECTION_REPORT.md`, `tests/test_batch_voice_selection.py`).
- **Remotion Render Lifecycle Fix** (`cartoon-short-kit/scripts/render-lifecycle.mjs`, `pipeline/render_queue.py`): single reusable `openBrowser()`, ordered `runShutdownSequence()`, async FFmpeg staging + pre-rename `ffprobe`, `render_heartbeat.json`, dan stale-`RENDERING` recovery (`0` hangs).
- **Sequential `SIAP_UPLOAD` Packaging** (`pipeline/packager.py`): `[SEQUENCE]_[EPISODE TITLE].mp4` zero-padded, COPY ONLY + SHA-256, 1 folder datar per batch, tepat 1 `judul-deskripsi.txt`.
- Perbaikan visual terarah 3 episode `batch_20261207_flannan_1900` dengan 100% audio reuse (`0 TTS calls`).

---

## [2026-12-06 – 2026-12-07] — Studio Foundation, Audio Governance & Batch Production Architecture

### Added
- **PHASE 1:** Pemasangan engine `cartoon-short-kit` (Remotion + Three.js + R3F), 6 preset subtitle no-box (`PRESET_A`–`PRESET_F`), `frameAt()` timing SSOT, `content_registry.json`, dan validasi skill.
- **PHASE 2:** Style research dan penyusunan `references/STYLE_BLUEPRINT.md`.
- **PHASE 3:** Infrastruktur TTS Gemini + cache SHA-256 + `QuotaManager` + local `faster-whisper` aligner (`tts/`), audio library berlisensi ketat (`audio_library/`), dan offline procedural DSP engine 21 preset (`audio_engine/`).
- **Batch Production System (`pipeline/`):** Build-All-First, Validate-All, Sequential Render Queue (`max_parallel_renders = 1`), Auto QA, dan produksi sukses `ep001_kamar_nomor_tujuh`, `batch_20261207_siaran_0112` (6 part), serta `batch_20261207_flannan_1900` (3 part).
