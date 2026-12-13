# Architectural & Design Decisions (`DECISIONS.md`)

Catatan keputusan teknis, arsitektur, dan editorial yang sudah ditetapkan untuk **Antigravity 3D Shorts Studio (`/buat-short`)**.

> **Prinsip Pengelolaan Keputusan:** Jangan mengubah keputusan lama yang sudah berjalan hanya karena preferensi implementasi baru. Perubahan keputusan harus didasarkan pada hambatan nyata yang terverifikasi, didiskusikan dengan pemilik proyek/reviewer, dan dicatat sebagai entri keputusan baru yang secara eksplisit menyatakan apa yang digantikan (*superseded*).

---

## D-001 — Single Unified Command `/buat-short` (8 Modes) & Isolasi `/cartoon-3d-short`
- **Status:** Active (`2026-12-13`)
- **Keputusan:** Menggabungkan `/shorts-studio-workflow` ke dalam `/buat-short` sebagai satu-satunya entry point produksi dengan 8 mode kerja terarah (`new_production`, `existing_episode_revision`, `full_visual_rebuild`, `resume_production`, `quality_audit`, `re_render`, `packaging`, `production_reporting`).
- **Isolasi:** `/cartoon-3d-short` tetap terpisah permanen sebagai command legacy upstream dan tidak boleh diubah atau dipanggil untuk produksi Bahasa Indonesia.
- **Referensi:** `COMMAND_CONSOLIDATION_REPORT.md`, `.agents/skills/buat-short/SKILL.md`.

## D-002 — Arah Visual `Living History — Animated Worlds` & Niche Sejarah Jarang Diberitakan
- **Status:** Active (`2026-12-13`)
- **Keputusan:** Mengarahkan identitas kreatif baru ke gaya **`Living History — Animated Worlds`** (hybrid depth-parallax WebGL di `cartoon-short-kit/src/lib/livingHistoryWorld.tsx`, tanpa outline kartun hitam tebal, tanpa DOF/blur default pada subjek/teks) dan 2 niche utama: **`Forgotten History`** (`forgotten_history`) serta **`History Revisited`** (`history_revisited`), tanpa membangun ulang fondasi teknis yang sudah berjalan.
- **Kompatibilitas:** Tiga niche legacy (`Horor & Misteri Psikologis`, `Urban Legend & Folklore`, `Kisah Nyata Misterius`) dipertahankan di registry/pipeline untuk revisi/QA/packaging batch lama.
- **Standar Akurasi:** Wajib prioritas sumber primer → ilmiah → museum/arsip → media kredibel, pemisahan fakta vs teori, serta pemisahan 4 jenis tanggal untuk `History Revisited`.
- **Referensi:** `PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md`, `docs/CHANNEL_VISUAL_BIBLE.md`.

## D-003 — GeraiKita AI (`elevenlabs-tts`) Forward-Only, Explicit Batch Voice (`Laura`/`Arnold`) & Proteksi Legacy Gemini
- **Status:** Active (`2026-12-08`, diperbarui `2026-12-13`)
- **Keputusan:**
  - Seluruh batch baru menggunakan **GeraiKita AI (`elevenlabs-tts`)** melalui `.env` (`GERAIKITA_API_KEY`) dengan wire allowlist ketat 4 field (`model`, `voice`, `input`, `response_format`), chunk target ~925 char (`<= 1000` batas keras), timeout 120s, dan cache SHA-256 terisolasi (`production/.tts-cache/geraikita/`).
  - Pemilihan voice dilakukan secara **eksplisit di tingkat batch** oleh pengguna dan **dibatasi pada `Laura` (`laura`) atau `Arnold` (`arnold`)** — menggantikan (*supersedes*) pemetaan otomatis kategori→suara (`fiction→callum`, `folklore→sarah`, `true_story→liam`). Satu voice konsisten untuk seluruh episode dalam satu batch; dilarang silent default dan dilarang mencampur voice.
  - **Proteksi permanen:** Episode historis `ep001`–`ep011` (`ep001`, `ep002`, `batch_20261207_siaran_0112`, `batch_20261207_flannan_1900`) terkunci permanen pada audio Gemini 3.8 Flash TTS yang sudah ada.
- **Referensi:** `docs/geraikita_tts_config.json`, `docs/GERAIKITA_ELEVENLABS_TTS_MIGRATION_REPORT.md`, `docs/BATCH_VOICE_OVER_SELECTION_REPORT.md`.

## D-004 — Narration-First Absolute Timeline (`frameAt`) & Audio-Reuse Guard (`0 GP`)
- **Status:** Active
- **Keputusan:** Audio narasi final (`narration_raw.wav` / `narration_master.wav` / `final_mix.wav`) adalah sumber kebenaran durasi absolut. Semua konversi waktu ke frame wajib melalui `frameAt(seconds, fps = 30) = Math.round(seconds * fps)` (`cartoon-short-kit/src/lib/timing.ts`) berdasarkan timestamp absolut (`faster-whisper` alignment), tanpa time-stretch/pitch-shift dan tanpa estimasi rata-rata suku kata.
- **Guardrail:** Revisi visual, full visual rebuild, re-render, QA, dan packaging **wajib** memakai ulang audio existing secara byte-for-byte (`0` TTS call / `0 GP`).

## D-005 — Aturan Mutlak Subtitle Dinamis No-Box (Presets A–F)
- **Status:** Active
- **Keputusan:** Subtitle wajib tampil sebagai teks karaoke word-by-word melayang langsung di atas video dengan outer stroke `#000000` (`paintOrder: "stroke fill"`) dan drop shadow halus. **Dilarang mutlak** memakai caption box, pill, background solid/semi-transparan, atau panel (ditegakkan secara programatik oleh `assertNoSubtitleBackground()`). Mendukung 6 preset deterministik (`PRESET_A`–`PRESET_F`), maks 2 baris, posisi default lower-middle, safe-zone `1080×1920` (kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`).

## D-006 — Build-All-First, Validate-All, Sequential Render Queue (`max_parallel_renders = 1`)
- **Status:** Active
- **Keputusan:** Pada produksi batch (hingga 9 episode), **seluruh** episode harus dibangun (`build-all`) dan lolos `validate-batch` sebelum satu pun MP4 dirender. Antrean render wajib berjalan sekuensial (`max_parallel_renders = 1`) untuk menjaga stabilitas RAM 16 GB & VRAM 4 GB (AMD RX 570), dengan persetujuan biaya tunggal di LANGKAH 4 (tanpa approval berulang per part).
- **Referensi:** `docs/BATCH_PRODUCTION_ARCHITECTURE_IMPLEMENTATION_REPORT.md`.

## D-007 — Chunked Lossless PNG + System FFmpeg Muxing & Single-Browser Render Lifecycle
- **Status:** Active (`2026-12-08`)
- **Keputusan:** Rendering final menggunakan chunked `renderFrames()` (lossless PNG, `chunk_size: 500`, `concurrency: 2`, `--gl angle`) + muxing async FFmpeg sistem (`libx264` CRF 20 `yuv420p` BT.709 `+faststart`, AAC `192k` 48 kHz stereo) dengan satu `openBrowser()` reusable, `runShutdownSequence()` terurut, staging `.tmp.mp4` + `ffprobe` pre-rename, dan `render_heartbeat.json`.
- **Alasan:** Menghindari crash native `@remotion/compositor` (`0xC0000005`) dan bug process hang pasca-render di Windows yang terverifikasi pada produksi awal.
- **Referensi:** `docs/video_render_config.json`, `docs/RENDER_PROCESS_LIFECYCLE_REPORT.md`.

## D-008 — `<CameraSync>` Sebelum `<EditorialPostStack>` & Kurva Kontinu `smoothGlide`
- **Status:** Active (`2026-12-13`)
- **Keputusan:** Komponen sinkronisasi kamera wajib dipasang sebagai anak pertama di dalam `<StageCanvas>` **sebelum** `<EditorialPostStack>` (`usePostComposerSync`), dan gerak kamera menggunakan kurva kontinu `smoothGlide` tanpa speed-ramp/whip-pan agresif atau camera shake tak bermotivasi.
- **Alasan:** Memecahkan akar masalah React `useEffect` execution-order cut-lag yang sebelumnya memicu spike jerk pada 25/26 shot di bawah `concurrency: 2` (turun menjadi 0/26 pasca-perbaikan).
- **Referensi:** `SOMERTON_FULL_VISUAL_REBUILD_REPORT.md`.

## D-009 — License-Gated Audio Library (Fail-Closed) + 21 Offline Procedural DSP Presets & Audible BGM Standard
- **Status:** Active (`2026-12-07`, mixing v2.0.0 `2026-12-13`)
- **Keputusan:**
  - Aset audio eksternal hanya boleh dipakai bila berstatus `approved` dengan bukti lisensi terverifikasi; aset `pending_review`/`quarantined`/`rejected`/`legacy_review` diblokir secara fail-closed.
  - Jalur default produksi saat aset eksternal belum disetujui adalah sintesis prosedural lokal 100% orisinal (`audio_engine/`, 21 preset).
  - Standar mixing v2.0.0 (`docs/audio_mixing_config.json`) menargetkan master `-16` hingga `-14 LUFS`, true peak `<= -1.0 dBTP`, BGM jelas terdengar di speaker ponsel (`-18` hingga `-12 dB` di bawah VO, default `-13.5 dB`) dengan vocal pocket EQ & sidechain ducking + pause lift.

## D-010 — Copy-Only Flat Packaging (`SIAP_UPLOAD/`) dengan Sequence Zero-Padded & SHA-256
- **Status:** Active (`2026-12-08`)
- **Keputusan:** Pemaketan hasil akhir ke `SIAP_UPLOAD/<Batch Folder>/` wajib **COPY ONLY** (tanpa memindahkan/menghapus sumber dan tanpa re-encode), 1 folder datar per batch, penamaan `[SEQUENCE]_[EPISODE TITLE].mp4` (`padding_width = max(2, digits(total))`), tepat 1 file `judul-deskripsi.txt`, serta verifikasi SHA-256 + `ffprobe`.
- **Referensi:** `docs/SIAP_UPLOAD_PACKAGING_REPORT.md`.

## D-011 — Proteksi Disk `C:` & Hardware Envelope (RX 570 4 GB)
- **Status:** Active
- **Keputusan:** `REMOTION_TMP` selalu diarahkan ke `cartoon-short-kit/.remotion-tmp` di drive `D:`. Intermediate PNG dan webpack temp bundle dihapus otomatis oleh `pipeline/cleanup.py` hanya setelah `QA_PASSED` (kecuali `--keep-intermediates`).

## D-012 — Strategi Repository GitHub & Kolaborasi AI
- **Status:** Active (`2026-12-13`)
- **Keputusan:** Source code, workflow `/buat-short`, konfigurasi, skema, test, dan dokumentasi disinkronkan ke repository private `MFirSyah/bahan_gambar` di bawah folder `shorts-studio/` (menjaga utuh 4 referensi visual 1080×1920 di root repository). Seluruh perubahan masuk lewat branch fitur + Pull Request ke `main`, tanpa secret, tanpa hasil render MP4, tanpa cache TTS, dan tanpa dependency/venv biner.
