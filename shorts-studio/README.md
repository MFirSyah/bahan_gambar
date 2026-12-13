# Antigravity 3D Shorts Studio (`/buat-short`)

Pusat source code, workflow agent, konfigurasi, skema, automated tests, dan dokumentasi arsitektur untuk **Antigravity 3D Shorts Studio** — studio produksi YouTube Shorts animasi Bahasa Indonesia bergaya **`Living History — Animated Worlds`** dengan niche utama **Sejarah yang Jarang Diberitakan** (*Forgotten History* & *History Revisited*).

Repository ini (`MFirSyah/bahan_gambar`, folder `shorts-studio/`) disiapkan sebagai **sumber kebenaran bersama (single source of truth)** untuk kolaborasi antara:
- **Pemilik Proyek** — pengarah kreatif, persetujuan konsep/biaya, dan final review.
- **ChatGPT** — penalaran, analisis, desain sistem, penyusunan spesifikasi, dan code/architecture review.
- **Google Antigravity** — eksekusi implementasi, modifikasi kode, orkestrasi `/buat-short`, pengujian, dan rendering lokal.

> **Referensi visual di root repository:** Empat file referensi visual bersih 1080×1920 di root repository (`../shot1_establishing_wide.png`, `../shot2_ots_courtyard.png`, `../shot3_expressive_closeup.png`, `../shot4_carved_artifact.png`) serta `referensi_design_animasi_baru.png` di folder ini dipertahankan utuh sebagai acuan arah visual `Living History — Animated Worlds`.

---

## Panduan Cepat Kolaborasi AI (Baca Wajib Sebelum Mulai)

1. [`docs/CURRENT_STATE.md`](docs/CURRENT_STATE.md) — Kondisi faktual proyek saat ini, batch yang selesai/berjalan, bug diketahui, dan hasil test terbaru.
2. [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) — Arsitektur modular dan alur produksi end-to-end.
3. [`docs/DECISIONS.md`](docs/DECISIONS.md) — Keputusan arsitektur, audio/TTS, visual, dan operasional yang sudah ditetapkan.
4. [`docs/PROJECT_BRIEF.md`](docs/PROJECT_BRIEF.md) — Ringkasan visi kreatif, niche, dan batasan hardware.
5. [`AGENTS.md`](AGENTS.md) — Aturan kerja wajib untuk Google Antigravity & kolaborasi AI.

---

## Fungsi Utama

- **Single Entry Point `/buat-short` (8 Mode Kerja):**
  1. `new_production` — Produksi batch baru (1–9 Shorts, standalone/multipart) melalui 4 langkah klik native (`ask_question`) dan eksekusi otomatis end-to-end.
  2. `existing_episode_revision` — Revisi episode existing dengan backup pre-revisi dan proteksi audio-reuse (`0 GP`).
  3. `full_visual_rebuild` — Pembangunan ulang visual penuh dari source terbaru tanpa reuse PNG lama dan dengan audio reuse byte-for-byte.
  4. `resume_production` — Melanjutkan batch yang tertunda/gagal dengan mempertahankan konfigurasi voice tersimpan.
  5. `quality_audit` — Audit read-only (kode, visual, subtitle, audio, timeline, manifest, paket MP4) tanpa panggilan TTS atau render ulang.
  6. `re_render` — Render ulang terkendali (`max_parallel_renders = 1`) dengan staging `.tmp.mp4` + `ffprobe` + Auto QA.
  7. `packaging` — Pemaketan non-destruktif (`COPY ONLY` + SHA-256) ke struktur datar `SIAP_UPLOAD/`.
  8. `production_reporting` — Pelaporan status batch/episode yang membedakan `TECHNICAL_AND_VISUAL_QA_PASSED` vs `COMPLETED_VERIFIED`.
- **Narration-First TTS & Word-Level Alignment:**
  - Batch baru memakai **GeraiKita AI (`elevenlabs-tts`)** dengan pilihan voice eksplisit tingkat batch (**`Laura`** atau **`Arnold`**), cache SHA-256 terisolasi, dan pemisahan estimasi vs biaya aktual GP.
  - Episode legacy historis (`ep001`–`ep011`) terkunci permanen pada audio **Gemini 3.8 Flash TTS** yang sudah ada.
  - Alignment lokal berbasis `faster-whisper` menghasilkan `words.json` dan `timeline.json` berbasis timestamp absolut (`frameAt(seconds, 30)`).
- **Audio Engine & License-Gated Audio Library:**
  - `audio_library/` menegakkan verifikasi lisensi ketat (fail-closed untuk aset yang belum disetujui).
  - `audio_engine/` menyediakan 21 preset sintesis prosedural DSP offline orisinal serta mixer cue-sheet (master `-16` hingga `-14 LUFS`, true peak `<= -1.0 dBTP`, sidechain ducking + vocal pocket EQ).
- **Engine Animasi 2.5D/3D & Subtitle No-Box (`cartoon-short-kit/`):**
  - Remotion + Three.js + React Three Fiber dengan komponen `LivingHistoryDepthStage`, `EditorialCameraSync`, dan `usePostComposerSync`.
  - 6 preset subtitle karaoke word-by-word **tanpa background/box** (`PRESET_A`–`PRESET_F`), 7 palet genre, dan audit safe-zone + clipping otomatis.
- **Hardware-Safe Batch Render Queue & Auto QA:**
  - Pola **Build-All-First → Validate-All → Sequential Render Queue (`max_parallel_renders = 1`) → Auto QA → Packaging → Cleanup**.
  - Render chunked lossless PNG (`renderFrames()`) + muxing FFmpeg sistem untuk stabilitas di Windows + AMD RX 570 4 GB.

---

## Teknologi yang Digunakan

| Lapisan | Teknologi & Versi Terverifikasi |
|---|---|
| **Video Composition & Render** | Remotion `4.0.548` (`remotion`, `@remotion/cli`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/three`) |
| **3D & Post-Processing** | Three.js `0.179.0`, React `19.0.0`, `@react-three/fiber ^9.7.0`, `@react-three/postprocessing ^3.2.2`, `postprocessing ^6.37.0` |
| **TypeScript Tooling** | TypeScript `5.8.0`, `tsx ^4.19.0`, Node.js + npm |
| **Python Orchestration & TTS** | Python 3.12 (`.venv-tts`), `google-genai >=2.25.0`, `python-dotenv >=1.0.0`, `pydantic >=2.7.0`, `numpy >=1.26.0`, `faster-whisper >=1.1.0`, `pytest >=8.0.0` |
| **Media Encoding & QA** | System `ffmpeg` / `ffprobe` (H.264 `libx264` CRF 20 `yuv420p` BT.709 `+faststart`, AAC `192k` 48 kHz stereo) |
| **Target Hardware** | Windows 11 · AMD Ryzen 5 2400G · 16 GB RAM · AMD Radeon RX 570 4 GB (`--gl angle`, `concurrency: 2`) |

---

## Struktur Direktori Aktual

Struktur di bawah ini mempertahankan tata letak modular asli proyek (tanpa pemindahan atau duplikasi source code) agar seluruh import, script, dan automated tests tetap kompatibel:

```text
shorts-studio/
├── README.md                                  # Panduan proyek & kolaborasi AI
├── AGENTS.md                                  # Aturan kerja Antigravity & kolaborasi AI
├── CHANGELOG.md                               # Riwayat milestone terverifikasi
├── .gitignore                                 # Pengecualian secret, render, cache, venv
├── .env.example                               # Template variabel lingkungan (tanpa secret)
├── PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md# Direktif gaya Living History & niche sejarah
├── COMMAND_CONSOLIDATION_REPORT.md            # Laporan konsolidasi ke /buat-short
├── SOMERTON_FULL_VISUAL_REBUILD_REPORT.md     # Laporan rebuild visual & motion QA
├── bahan.md                                   # Spesifikasi awal pembangunan studio
├── referensi_design_animasi_baru.png          # Acuan artistik Living History (2.7 MB)
│
├── .agents/skills/                            # 18 workspace skills Antigravity
│   ├── buat-short/                            # Entry point tunggal terpadu (SKILL.md, runbook, ux_flow.py)
│   ├── cartoon-3d-short/                      # Command legacy independen (terisolasi)
│   └── ...                                    # shot-director, still-to-film, rea-video, watch, threejs-*
│
├── docs/                                      # Dokumentasi kolaborasi AI, konfigurasi JSON, & laporan fase
│   ├── PROJECT_BRIEF.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── CURRENT_STATE.md
│   ├── DECISIONS.md
│   ├── handoffs/INITIAL_SYNC_HANDOFF.md
│   ├── CHANNEL_VISUAL_BIBLE.md
│   ├── video_render_config.json
│   ├── geraikita_tts_config.json
│   ├── audio_mixing_config.json
│   ├── templates/audio_cue_sheet.template.json
│   └── audio-library-governance/              # Dokumen tata kelola & manifest SHA-256 (tanpa audio quarantine)
│
├── pipeline/                                  # Batch orchestrator, state machine, timeline SSOT, QA, packager
├── tts/                                       # GeraiKita & legacy Gemini TTS client, cache, quota, aligner
├── audio_engine/                              # Offline procedural DSP (21 preset) & cue-sheet mixer
├── audio_library/                             # License-gated audio registry, planner & verification
├── scripts/                                   # Utilitas workspace (content_registry, validate-skills, setup venv)
├── tests/                                     # 11 suite automated test (pytest)
│
├── cartoon-short-kit/                         # Engine Remotion + Three.js + R3F + Dynamic Subtitles
│   ├── package.json & tsconfig.json
│   ├── src/                                   # lib/, subtitles/, data/, videos/ (tanpa media public/)
│   ├── scripts/                               # render-episode, render-lifecycle, short_qa, env-loader, dll.
│   └── audio-kit/                             # Modul audio helper & cue synthesis
│
├── production/
│   ├── content_registry.json                  # Metadata registry episode & sesi (tanpa media biner)
│   └── templates/                             # JSON schema & template dokumen episode
│
└── references/                                # Dokumen analisis & STYLE_BLUEPRINT.md (tanpa video MP4)
```

> **Catatan pengecualian:** File sensitif (`.env`), cache TTS (`production/.tts-cache/`), hasil render MP4 (`SIAP_UPLOAD/`, `production/batches/`), audio hasil sintesis/quarantine, `node_modules/`, `.venv-*`, `.remotion-tmp/`, dan `skills-sources/` sengaja tidak dimasukkan ke repository.

---

## Cara Instalasi (Windows PowerShell)

1. **Prasyarat Sistem:**
   - Node.js (disarankan LTS 20/22) + npm
   - Python 3.12+
   - `ffmpeg` dan `ffprobe` tersedia di `PATH`
   - Google Chrome terpasang (default: `C:/Program Files/Google/Chrome/Application/chrome.exe`)

2. **Siapkan File Environment:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Isi `GERAIKITA_API_KEY` (dan opsional `REMOTION_TMP` diarahkan ke drive `D:` agar partisi `C:` tidak penuh). **Jangan pernah commit `.env`.**

3. **Pasang Environment Python Terisolasi (`.venv-tts`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\setup-tts-venv.ps1
   ```
   *(Opsional untuk PHASE 2 style research: `scripts\setup-rea-video-venv.ps1`)*

4. **Pasang Dependensi Node.js / Remotion:**
   ```powershell
   Push-Location cartoon-short-kit
   npm.cmd install
   Pop-Location
   ```

---

## Cara Menjalankan Aplikasi

- **Melalui Antigravity (Utama):** Panggil slash command `/buat-short` sesuai kebutuhan (Mode 1–8 otomatis dideteksi oleh router di `.agents/skills/buat-short/SKILL.md` dan `ux_flow.py`).
- **Pemeriksaan Kesehatan Offline (0 API Call / 0 GP):**
  ```powershell
  .\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
  .\.venv-tts\Scripts\python.exe -m audio_library status
  .\.venv-tts\Scripts\python.exe scripts\validate-skills.py
  .\.venv-tts\Scripts\python.exe .agents\skills\buat-short\scripts\ux_flow.py --validate-schemas --simulate-all-modes
  ```
- **Menjalankan Pipeline CLI:**
  ```powershell
  .\.venv-tts\Scripts\python.exe -m pipeline --help
  .\.venv-tts\Scripts\python.exe -m audio_engine list-presets
  ```
- **Menjalankan Remotion Studio (Preview Interaktif):**
  ```powershell
  Push-Location cartoon-short-kit
  npm.cmd run studio
  Pop-Location
  ```

---

## Cara Menjalankan Testing

1. **Automated Python Test Suite (`pytest`):**
   ```powershell
   .\.venv-tts\Scripts\python.exe -m pytest -q
   ```
2. **TypeScript Typecheck & Subtitle/Timing Unit Tests (`cartoon-short-kit`):**
   ```powershell
   Push-Location cartoon-short-kit
   npm.cmd run typecheck
   npm.cmd run test:unit
   Pop-Location
   ```
3. **Validasi Workspace Skills:**
   ```powershell
   .\.venv-tts\Scripts\python.exe scripts\validate-skills.py
   ```

Lihat [`docs/CURRENT_STATE.md`](docs/CURRENT_STATE.md) untuk hasil pengujian aktual terbaru beserta daftar kegagalan/error yang sudah teridentifikasi.
