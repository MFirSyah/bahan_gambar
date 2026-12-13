# System Architecture — Antigravity 3D Shorts Studio

Dokumen ini menjelaskan arsitektur faktual sistem produksi `/buat-short`, hubungan antarmodul, kontrak data utama, serta alur produksi video dari input hingga paket siap unggah.

---

## 1. Gambaran Besar Arsitektur

Sistem terdiri dari 6 subsistem modular yang diorkestrasi oleh skill `/buat-short` dan CLI `python -m pipeline`:

```mermaid
flowchart TD
    U["User / Antigravity (/buat-short)"] --> R["UX & Mode Router\n(.agents/skills/buat-short/scripts/ux_flow.py)"]
    R -->|"Mode 1: new_production"| G["4-Step Approval Gate\n(Concept -> Count/Voice -> GP Confirm)"]
    R -->|"Mode 2-8: Revision / Rebuild / Resume / QA / Render / Package / Report"| P["Batch Orchestrator\n(pipeline/)"]
    G --> P

    P --> REG["Content Registry\n(production/content_registry.json)"]
    P --> TTS["TTS & Alignment Layer\n(tts/: GeraiKita + Legacy Gemini + faster-whisper)"]
    P --> AUD["Audio Layer\n(audio_library/ License Gate + audio_engine/ 21 DSP Presets)"]
    P --> KIT["Video Engine\n(cartoon-short-kit/: Remotion + Three.js + R3F)"]

    TTS -->|"narration_raw.wav + words.json"| TL["Timeline SSOT\n(pipeline/timeline.py -> timeline.json)"]
    AUD -->|"final_mix.wav (48 kHz stereo)"| TL
    TL -->|"timeline.ts + words.ts + Scene TSX"| KIT

    KIT -->|"Chunked PNG + System FFmpeg"| MP4["Episode MP4\n(1080x1920 @ 30 FPS H.264)"]
    MP4 --> QA["Auto QA & Accuracy QA\n(pipeline/qa_runner.py + accuracy_qa.py + short_qa.py)"]
    QA -->|"QA_PASSED"| PKG["Copy-Only Packager\n(pipeline/packager.py -> SIAP_UPLOAD/)"]
    QA -->|"Cleanup Intermediates"| CLN["Safe Cleanup\n(pipeline/cleanup.py)"]
```

---

## 2. Pemetaan Komponen & Tanggung Jawab

### A. Agent Skill & Interactive Router (`.agents/skills/buat-short/`)
- `SKILL.md`: Kontrak tunggal 8 mode kerja (`/buat-short`), guardrail audio-reuse, standar riset sejarah, dan aturan tool native `ask_question`.
- `references/STUDIO_ENGINE_RUNBOOK.md`: Runbook teknis engine, subtitle no-box, perintah PowerShell Windows, optimasi AMD RX 570, dan protokol PHASE 2.
- `scripts/ux_flow.py`: State machine interaktif `BuatShortUXSession`, router deterministik `detect_work_mode()`, validator schema `ask_question`, dan simulasi offline seluruh 8 mode (`--validate-schemas`, `--route`, `--simulate-all-modes`).
- *Catatan isolasi:* `.agents/skills/cartoon-3d-short/` dipertahankan permanen sebagai command legacy independen dan tidak dipanggil oleh `/buat-short`.

### B. Batch Orchestrator & State Machine (`pipeline/`)
- `cli.py` & `orchestrator.py`: Subcommand `create-batch`, `tts-preflight`, `authorize-tts`, `build-episode`, `build-all`, `validate-batch`, `render-queue`, `reconcile-render`, `resume`, `qa-episode`, `verify-manifest`, `package`, `verify-package`, `cleanup`, `status`, `report`.
- `manifest.py`: Pengelolaan `batch_manifest.json` (status batch, state per episode, kebijakan TTS terkunci, metadata packaging).
- `scaffolder.py`: Pembuatan direktori batch, dokumen perencanaan (`STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`, `EPISODE_OUTLINE.md`, `SCRIPT.md`, `SYNC_BEAT_SHEET.md`), serta stub komposisi Remotion.
- `timeline.py`: Pembangun Single Source of Truth `timeline.json` dari `words.json` dan `shots.json` berbasis timestamp absolut (`frameAt(seconds, 30)`).
- `episode_runner.py`: Pembangunan aset per episode (TTS → alignment → timeline → audio mix → export `words.ts`/`timeline.ts` → registrasi komposisi) **tanpa** merender MP4.
- `render_queue.py`: Eksekusi antrean render sekuensial (`max_parallel_renders = 1`), supervisor proses Node.js, pemantauan `render_heartbeat.json`, inactivity watchdog, dan pemulihan state `RENDERING` basi tanpa render ulang yang tidak perlu.
- `qa_runner.py` & `accuracy_qa.py`: Validasi teknis MP4 (`ffprobe`, decode error, durasi, loudness, black/frozen frames, `+faststart`, SHA-256 manifest) serta pemeriksaan akurasi sejarah (pemisahan tanggal `History Revisited`, sumber, fakta vs interpretasi).
- `packager.py`: Pemaketan **COPY ONLY** ke `SIAP_UPLOAD/<Batch Folder>/` dengan penamaan zero-padded `[SEQUENCE]_[EPISODE TITLE].mp4`, tepat satu `judul-deskripsi.txt`, dan verifikasi SHA-256 + `ffprobe`.
- `cleanup.py`: Pembersihan aman intermediate PNG dan temp webpack bundle **hanya setelah** episode berstatus `QA_PASSED`.

### C. TTS & Alignment Layer (`tts/`)
- `geraikita.py`: Adapter **GeraiKita AI (`elevenlabs-tts`)** (`POST https://ai.geraikita.com/v1/audio/speech`), strict 4-field wire allowlist (`model`, `voice`, `input`, `response_format`), chunking ~925 karakter (`<= 1000` batas keras), timeout 120 detik, penanganan HTTP `400/401/402/403/404/429/502/503` + status `UNKNOWN_REMOTE_RESULT` (dilarang blind retry saat timeout), decoding MP3→WAV 24 kHz mono via FFmpeg, serta cache SHA-256 terisolasi (`production/.tts-cache/geraikita/`).
- `client.py`, `quota.py`, `cache.py`, `voice_direction.py`: Infrastruktur legacy **Gemini 3.8 Flash TTS** yang tetap dipertahankan khusus untuk kompatibilitas & proteksi permanen episode historis `ep001`–`ep011`.
- `batch_auth.py`: Otorisasi tunggal tingkat batch dan kebijakan forward-only gate (mengunci `ep001`–`ep011` pada Gemini dan membuka batch baru hanya untuk GeraiKita dengan pilihan eksplisit `Laura`/`Arnold`).
- `numbers_id.py`: Normalisasi angka/tanggal Bahasa Indonesia untuk pelafalan TTS.
- `aligner.py`: Word-level alignment lokal memakai `faster-whisper`, menghasilkan `words.json` dengan timestamp absolut dan skor confidence.
- `redact.py`: Sanitasi rahasia/API key dari log dan pesan error.

### D. Audio Library & Procedural Audio Engine (`audio_library/` & `audio_engine/`)
- `audio_library/`: Registry dan license gate fail-closed (menolak impor remote/scraping otomatis, memblokir aset `pending_review`, `rejected`, `quarantined`, dan `legacy_review`, memverifikasi SHA-256 dan bukti lisensi).
- `audio_engine/`:
  - `dsp.py`: 21 preset sintesis prosedural DSP 100% offline dan orisinal (BGM atmosferik, ambience, spot SFX, transition whoosh) — digunakan sebagai jalur produksi utama saat `approved_selectable_count == 0`.
  - `mixer.py`: Mixer non-destruktif berbasis cue-sheet (`docs/templates/audio_cue_sheet.template.json` & `docs/audio_mixing_config.json` v2.0.0) menghasilkan `final_mix.wav` 48 kHz stereo dengan vocal pocket EQ, sidechain ducking + pause lift, loudness `-16` hingga `-14 LUFS`, dan true-peak limiter `<= -1.0 dBTP`.

### E. Remotion + Three.js + R3F Video Engine (`cartoon-short-kit/`)
- `src/Root.tsx` & `src/videos/episodeRegistry.ts`: Registrasi komposisi statis (`StudioSmokeTest`, `SubtitlePresetA..F`, `Ep001KamarNomorTujuh`, `LivingHistoryPreview`, `BridgeShort`) dan dinamis (`registeredEpisodes.generated.ts` / `registeredEpisodes.index.json` via `scripts/register-composition.mjs`).
- `src/lib/`:
  - `timing.ts`: Fungsi tunggal `frameAt(seconds, fps = 30) = Math.round(seconds * fps)` (zero cumulative drift).
  - `livingHistoryWorld.tsx`: Engine visual `Living History — Animated Worlds` (`LivingHistoryDepthStage`, subdivisi displacement depth-map, ACES Filmic tone mapping tanpa garis tinta kartun tebal, partikel/cahaya atmosferik deterministik).
  - `editorial25d.tsx`: Shared primitives 2D-on-3D untuk batch editorial/legacy.
  - `postSync.ts`: `usePostComposerSync` untuk sinkronisasi `@react-three/postprocessing@3.2+` dengan `@remotion/three@4.x` (`preserveDrawingBuffer: true`).
  - `clipping.ts` & `timeline.ts`: Audit visual clipping & pembacaan timeline episode.
- `src/subtitles/`:
  - `subtitle.presets.ts`: 6 preset deterministik `PRESET_A`–`PRESET_F`.
  - `subtitle.palettes.ts`: 7 palet warna genre dengan kontras terverifikasi.
  - `subtitle.config.ts`: Penegakan mutlak `assertNoSubtitleBackground()` (dilarang box/pill/panel).
  - `subtitle.layout.ts`: Grouping kata berbasis jeda/tanda baca (maks 2 baris), ekspansi margin kata aktif, dan safe-zone `1080×1920` (kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`).
  - `DynamicSubtitle.tsx`: Renderer teks melayang dengan `paintOrder: "stroke fill"` + outer stroke `#000000`.
  - `subtitle.export.ts`: Ekspor SRT & WebVTT.
- `scripts/render-episode.mjs` & `scripts/render-lifecycle.mjs`:
  - Render chunked lossless PNG (`renderFrames()`, `chunk_size: 500`, `concurrency: 2`, `--gl angle`, single reusable `openBrowser()`).
  - Ordered shutdown sequence (`runShutdownSequence()`) untuk mencegah hang proses Node.js/Chromium.
  - Async FFmpeg muxing ke `.tmp.mp4` → `ffprobe` pre-rename check → atomic rename ke MP4 final.
  - Penulisan live `render_heartbeat.json` untuk supervisor Python.

---

## 3. Alur Produksi End-to-End (Build-All-First, Render-at-the-End)

1. **Intake & Approval (Mode 1 — `/buat-short`):**
   - `PRA-LANGKAH`: Deteksi mode, cek offline GeraiKita (`0 GP`), cek status `audio_library`.
   - `LANGKAH 1–2`: Penentuan ide/niche (`Forgotten History` / `History Revisited`), riset akurasi sejarah, persetujuan konsep & outline lengkap.
   - `LANGKAH 3A–3B`: Jumlah video (`1–9`), tipe batch (`standalone`/`multipart`), dan pilihan voice eksplisit (`Laura` atau `Arnold`).
   - `LANGKAH 4`: Preflight offline estimasi chunk & GP → 1× konfirmasi produksi tunggal.
2. **Phase A — Scaffold & Authorize:** `create-batch --voice` → `tts-preflight` → `authorize-tts`.
3. **Phase B — Build All Episodes (`build-all`, 0 MP4 Render):**
   - Untuk tiap Part `1..N`: normalisasi teks → sintesis TTS (atau cache hit) → decode WAV → alignment `faster-whisper` (`words.json`) → `SYNC_BEAT_SHEET.md` & `shots.json` → `timeline.json` SSOT → mixing audio procedural (`final_mix.wav`) → export `timeline.ts`/`words.ts` → authoring scene TSX + `register:episode`.
4. **Phase C — Validate All (`validate-batch`):**
   - Memastikan **seluruh** episode berstatus `BUILT`, `timeline.json` sinkron, durasi `<= 90s`, komposisi terdaftar, dan menghasilkan `render_queue.json`.
5. **Phase D — Sequential Render Queue (`render-queue`, `max_parallel_renders = 1`):**
   - Render satu episode penuh pada satu waktu → chunked PNG → system FFmpeg mux → pre-rename `ffprobe` → atomic rename.
6. **Phase E — Auto QA, Packaging & Report:**
   - `qa-episode` + inspeksi visual frame/contact sheet → `cleanup` intermediate PNG/temp bundle → `package` COPY ONLY + SHA-256 ke `SIAP_UPLOAD/` → `verify-package --verify-ffprobe` → `report` (`batch_qa_report.json` + `FINAL_BATCH_REPORT.md`).

---

## 4. Kontrak Data & Schema Utama

| Artefak / Schema | Lokasi | Peran |
|---|---|---|
| `video_render_config.json` | `docs/video_render_config.json` | SSOT encoding video/audio, parameter Remotion RX 570, batas QA |
| `geraikita_tts_config.json` | `docs/geraikita_tts_config.json` | Wire contract GeraiKita, pilihan voice `Laura`/`Arnold`, forward-only gate |
| `audio_mixing_config.json` | `docs/audio_mixing_config.json` | Standar mixing v2.0.0 (audible BGM, ducking, vocal pocket EQ, limiter) |
| `content_registry.schema.json` | `production/templates/content_registry.schema.json` | Skema validasi `production/content_registry.json` |
| `voice_direction.schema.json` | `production/templates/voice_direction.schema.json` | Skema arahan narasi v2 per episode |
| `audio_cue_sheet.template.json` | `docs/templates/audio_cue_sheet.template.json` | Kontrak cue-sheet BGM/ambience/SFX/transisi untuk `audio_engine` |
| `batch_manifest.json` | `production/batches/<batch_id>/` *(lokal, gitignored)* | State machine batch & episode, frozen TTS policy, packaging hashes |
| `registeredEpisodes.index.json` | `cartoon-short-kit/src/videos/` | Indeks komposisi Remotion yang terdaftar secara dinamis |
