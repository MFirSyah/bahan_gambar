# Laporan Instalasi PHASE 1 — Antigravity 3D Shorts Studio

**Tanggal:** 2026-12-06  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Lingkup:** PHASE 1 — Installation, Configuration & Smoke Test (**hanya PHASE 1**; PHASE 2 & PHASE 3 belum dijalankan)

---

## 1. Ringkasan Status

**Status:** **`complete`** *(seluruh kriteria inti PHASE 1 selesai dan terverifikasi; item opsional khusus PHASE 2/3 seperti `yt-dlp`, venv terisolasi `rea-video`, aset CC0 Kenney GLB, `GEMINI_API_KEY`, dan verifikasi/audition resmi Gemini TTS sengaja ditunda sesuai batasan PHASE 1 dan dicatat pada bagian 11).*

- **API berbayar / Gemini TTS dipanggil:** Tidak ada (`0` request, `0` biaya).
- **Video referensi / episode / `voice.mp3` dibuat:** Tidak ada.
- **Arsip proyek lama (`DECISION_LOG.md`, backup, folder lama) dibaca/diubah/dihapus:** Tidak ada.

---

## 2. Workspace dan Lokasi Instalasi

```text
D:\PORTOFOLIO\CLAUDE EDITING VIDEO\
├── bahan.md                                    # Dokumen instruksi sumber
├── AGENTS.md                                   # Aturan selalu-aktif workspace (8.386 byte)
├── .gitignore                                  # Mengabaikan .env, vo.cache.json, .tts-quota-log.json, .remotion-tmp, out, dll.
├── .env.example                                # Template variabel lingkungan (tanpa key asli)
├── .agents\skills\                             # 19 skill aktif yang terdeteksi Antigravity (17 upstream + 2 lokal)
├── skills-sources\                             # 6 clone repository upstream read-only (110,61 MB)
├── cartoon-short-kit\                          # Engine Remotion + Three.js + R3F + Dynamic Subtitles
│   ├── package.json
│   ├── tsconfig.json
│   ├── remotion.config.ts
│   ├── src\index.ts
│   ├── src\Root.tsx
│   ├── src\lib\{timing.ts,types.ts,clipping.ts,postSync.ts}
│   ├── src\subtitles\{subtitle.types.ts,subtitle.palettes.ts,subtitle.presets.ts,subtitle.config.ts,subtitle.layout.ts,subtitle.export.ts,DynamicSubtitle.tsx}
│   ├── src\data\dummy-narration.ts
│   ├── src\videos\bridge\                      # Scaffold utuh dari claude-animated-shorts/templates/bridge
│   ├── src\videos\smoke-test\SmokeTestScene.tsx
│   ├── audio-kit\                              # Salinan referensi claude-animated-shorts/templates/audio
│   ├── scripts\                                # Renderer still PNG, contact sheet, unit test, SRT/VTT exporter, helper bridge
│   ├── out\smoke\                              # 14 PNG lossless + 2 contact sheet + smoke_render_report.json
│   ├── out\subtitles\                          # dummy_preset_a.{srt,vtt} + dummy_preset_a_karaoke.vtt
│   └── .remotion-tmp\                          # Temp dir webpack bundle di drive D: (205,26 MB)
├── references\README.md                        # Folder video referensi pribadi (PHASE 2)
├── production\
│   ├── content_registry.json                   # Registry kosong (0 items, 0 daily_sessions)
│   └── templates\                              # 10 template (schema, STORY_BIBLE, EPISODE_OUTLINE, SCRIPT, CHARACTER_BIBLE, CONTINUITY, SYNC_BEAT_SHEET, voice_direction, words, shots)
├── docs\
│   ├── CHANNEL_VISUAL_BIBLE.md
│   ├── NARRATOR_VOICE_BIBLE.md
│   ├── narrator_voice_config.json
│   ├── TTS_QUOTA_AND_CACHE_SPEC.md
│   ├── LICENSES_AND_ATTRIBUTIONS.md
│   └── PHASE1_INSTALLATION_REPORT.md
└── scripts\
    ├── validate-skills.py
    └── setup-rea-video-venv.ps1                # Helper PHASE 2 (belum dijalankan)
```

---

## 3. Repository Sumber (6/6 Diaudit & Di-clone)

Clone dilakukan ke `skills-sources\` menggunakan `git -c http.sslBackend=openssl clone --depth 1` agar menghormati `GIT_SSL_CAINFO` lingkungan secara aman (tanpa menonaktifkan verifikasi TLS). Semua salinan upstream dipertahankan utuh tanpa edit destruktif.

| # | Repository | URL | Path Lokal | Commit | Lisensi | Catatan Audit |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `claude-animated-shorts` | `https://github.com/mromidev/claude-animated-shorts` | `skills-sources\claude-animated-shorts` | `e3b817b` | MIT | Skill + template repo (tidak berisi `package.json`). Di-scaffold ke `cartoon-short-kit\`. Aturan upstream (no captions, English only, BGM `+3 dB`, 2K wajib) di-override oleh `AGENTS.md` & `shorts-studio-workflow`. |
| 2 | `threejs-skills` | `https://github.com/CloudAI-X/threejs-skills` | `skills-sources\threejs-skills` | `0e18186` | MIT | Berisi 13 skill referensi (`three@0.186`). 11 skill relevan dipasang; `threejs-interaction` dan `threejs-asset-pipeline` dilewati (tetap di `skills-sources\`). |
| 3 | `claude-video` *(induk `skills/watch`)* | `https://github.com/bradautomates/claude-video` | `skills-sources\claude-video` | `03ceb42` | MIT | URL subfolder `tree/main/skills/watch` ditangani via clone repo induk. Preflight `setup.py --json`: `ffmpeg`/`ffprobe` OK, `yt-dlp` belum terpasang. |
| 4 | `rea-video` | `https://github.com/JuneYaooo/rea-video` | `skills-sources\rea-video` | `93fd51c` | Apache-2.0 + `NOTICE` | Skill dipasang lengkap dengan `LICENSE` & `NOTICE`. CLI Python butuh `opencv-python-headless>=4.8,<5`, `videomd>=1.2`, `onnxruntime>=1.16` (berbenturan dengan `opencv-python==5.0.0.93` global → disiapkan helper `.venv-rea`). |
| 5 | `cinematic-skills` | `https://github.com/AustinZ21/cinematic-skills` | `skills-sources\cinematic-skills` | `0e5b3fe` | MIT + `NOTICE.md` | Berisi `shot-director` & `still-to-film` (0,85 MB, selektif). Keduanya memiliki `:` tanpa kutip di `description:` YAML frontmatter; diperbaiki menjadi `description: >-` hanya pada salinan `.agents\skills\`. |
| 6 | `anthropics/skills` *(induk `skills/webapp-testing`)* | `https://github.com/anthropics/skills` | `skills-sources\anthropics-skills` | `c82f95b` | Apache-2.0 (`LICENSE.txt`) | URL subfolder `tree/main/skills/webapp-testing` ditangani via clone repo induk. Hanya `webapp-testing` dipasang; 17 skill lain (`docx`, `pdf`, `xlsx`, dll.) dilewati. |

---

## 4. Skills Terpasang & Bukti Discovery Antigravity

- **Lokasi resmi:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\.agents\skills\<name>\SKILL.md`
- **Validasi YAML ketat (`python scripts/validate-skills.py`):** **19 valid, 0 error, 0 duplikasi.**
- **Bukti discovery langsung di Antigravity:** Instans subagent `research` baru (`dfc112b8-160d-47d8-b72f-5c3fd29f4720`) mengonfirmasi **19/19 skill** terinjeksi otomatis ke blok `<skills>` dan `AGENTS.md` termuat otomatis di `<user_rules>`.
- **Mekanisme `/buat-short`:** Sesuai dokumentasi bawaan Antigravity (`agy-customizations` & `migrate-workflows`), `.agents\skills\buat-short\SKILL.md` mendukung pemanggilan slash command `/buat-short` secara langsung dan menggunakan tool pilihan interaktif native **`ask_question`** (dengan fallback daftar bernomor). Belum dieksekusi di PHASE 1 sesuai Execution Control.

**Daftar 19 skill aktif:**
1. `buat-short` *(lokal — launcher interaktif `/buat-short`)*
2. `shorts-studio-workflow` *(lokal — runbook & override engine reusable)*
3. `cartoon-3d-short` *(upstream — dengan `STYLE_BIBLE.md` & `reports/`, tanpa duplikasi 16 MB frame JPG)*
4. `rea-video`
5. `shot-director` *(fix YAML `description: >-`)*
6. `still-to-film` *(selektif, fix YAML `description: >-`)*
7. `watch`
8. `webapp-testing`
9–19. `threejs-animation`, `threejs-fundamentals`, `threejs-geometry`, `threejs-lighting`, `threejs-loaders`, `threejs-materials`, `threejs-performance`, `threejs-postprocessing`, `threejs-react-three-fiber`, `threejs-shaders`, `threejs-textures`

---

## 5. Status Engine (`cartoon-short-kit`)

- **Komposisi terdaftar di `src/Root.tsx`:**
  - `StudioSmokeTest` (`1080×1920`, `30 FPS`, `372 frame` / `12,4 s`, mendukung pergantian preset/tema/toggle subtitle via `inputProps`)
  - `SubtitlePresetA` s.d. `SubtitlePresetF` (preview satu klik di Remotion Studio)
  - `BridgeShort` (`1080×1920`, `30 FPS`, template upstream `claude-animated-shorts`)
- **Temuan teknis & perbaikan penting:**
  - Pada `@react-three/postprocessing@3.2.2` + `@remotion/three@4.0.548`, `<EffectComposer>` menginisialisasi `composerState` secara asinkron lintas 3 commit React, menyebabkan `renderStill` pertama kali menangkap kanvas WebGL kosong (11,1 KB).
  - **Solusi reusable:** dibuat `src/lib/postSync.ts` (`usePostComposerSync` berbasis `delayRender` + `advance()` setelah `composer.passes` siap) ditambah `preserveDrawingBuffer: true` pada `gl` di `SmokeTestScene.tsx` dan salinan scaffold `Bridge.tsx`. Hasil: kedua komposisi ter-render penuh dengan tajam.
- **Konversi waktu & anti-clipping:**
  - `src/lib/timing.ts`: `frameAt(seconds, 30) = Math.round(seconds * 30)`, `validateZeroCumulativeDrift()` teruji pada 180 beat × 0,35 s = tepat `1890` frame (vs penjumlahan naif yang drift ke `1980` frame / `+3,0 s`).
  - `src/lib/clipping.ts`: `auditVisualClipping()` dan `projectBox3ToScreenRect()` dengan safe-zone default `left: 84, right: 84, top: 200, bottom: 360` pada `1080×1920`.

---

## 6. Versi Dependency & Tooling

| Komponen | Versi Aktual | Catatan |
| :--- | :--- | :--- |
| OS | Windows 11 (`NT 10.0.26200.0`) | `npm.ps1` diblokir ExecutionPolicy → gunakan `npm.cmd` / `npx.cmd` |
| Node.js / npm | `v24.18.0` / `11.16.0` | `npm install` menambahkan 272 paket (638,06 MB di `node_modules`) |
| Python / uv | `3.14.6` (64-bit) / `0.13.9` | Global Python tidak diubah |
| Git | `2.55.0.windows.3` | Pakai `-c http.sslBackend=openssl` saat clone di balik proxy CA |
| FFmpeg / ffprobe | `9.0.2-full_build-www.gyan.dev` | Mendukung `libx264`, `amf`, `d3d11va`, `whisper` |
| Chrome / Edge | Terpasang | `C:\Program Files\Google\Chrome\Application\chrome.exe` dipakai Remotion |
| `remotion` (`cli`/`bundler`/`renderer`/`three`) | `4.0.548` | |
| `react` / `react-dom` | `19.3.1` | |
| `three` / `@types/three` | `0.179.1` / `0.179.0` | Kompatibel penuh dengan `templates/bridge` & `postprocessing` |
| `@react-three/fiber` | `9.8.2` | |
| `@react-three/postprocessing` / `postprocessing` | `3.2.2` / `6.39.6` | |
| `typescript` / `tsx` / `esbuild` | `5.9.3` / `4.23.15` / `0.28.1` | `@esbuild/win32-x64@0.28.1` tersedia (tanpa postinstall warning error) |
| Paket Python relevan (sudah ada global) | `pillow 12.2.0`, `playwright 1.62.0`, `faster-whisper 1.2.1`, `google-genai 3.2.0`, `numpy 2.5.1`, `scipy 1.18.0`, `opencv-python 5.0.0.93`, `PyYAML 6.0.3`, `torch 2.13.0` | `yt-dlp` & `rea-video` belum terpasang |

---

## 7. Sistem Subtitle Dinamis (No-Box)

- **Aturan No-Box:** Terkunci di level tipe (`background: "none"`), dicek runtime (`assertNoSubtitleBackground()`), dan diverifikasi visual pada semua still. Menggunakan outer stroke `#000000` dengan urutan stroke sebelum fill (`paintOrder: "stroke fill"`) + drop shadow ganda halus.
- **Keenam preset (`src/subtitles/subtitle.presets.ts`):**
  - `PRESET_A` — **Kinetic Minimal** *(default)*: bold sans, putih `#FFFFFF`, highlight `#FFE14D` (emphasis `#FFF08A`), scale `1.14`, lift `5 px`.
  - `PRESET_B` — **Horror Cinematic**: condensed uppercase, off-white `#EDE6DC`, highlight `#E53946` (emphasis `#FF4D5A`), scale `1.11`, lift `3 px`, tanpa shaking/flashing.
  - `PRESET_C` — **Mystery / Thriller**: semi-condensed, `#E3E9F0`, highlight `#38D9F5` (emphasis `#F59E0B`), scale `1.12`, lift `4 px`.
  - `PRESET_D` — **Documentary / True Story**: editorial clean, putih `#FFFFFF`, highlight `#F6D34A` (emphasis `#FDE047`), scale `1.06`, lift `1.5 px` (tanpa bounce berlebihan).
  - `PRESET_E` — **Emotional / Dramatic**: Georgia serif (`56 px` pasca-penyesuaian safe zone), `#F8F3EC`, highlight `#F7B28B` (emphasis `#F3C167`), scale `1.09`, lift `3.5 px`.
  - `PRESET_F` — **Action / High Energy**: heavy black uppercase, putih `#FFFFFF`, highlight `#FF6B1A` (emphasis `#2EA8FF`), scale `1.18`, lift `6 px`.
- **Palet tema:** 7 genre (`horror`, `supernatural`, `mystery`, `documentary`, `fantasy`, `emotional`, `action`) + `contrastRatio()` & `mixHexColors()`.
- **Edge cases teruji (`src/data/dummy-narration.ts`):** jeda `0,68 s` (subtitle bersih di `f=112`), tanda baca (`,`, `.`, `…`, `?`), guard singkatan Bahasa Indonesia (`No. 4B,` tidak terpecah menjadi dua cue), perubahan delivery (`restrained` → `whispering` → `documentary` → `emphatic`), kata campuran miring (`error.`, `blackout…`, `footage`), angka & satuan (`03.17 WIB`, `1987`, `14 km`), dynamic font fitting, dan ekspansi margin horizontal untuk kata aktif yang membesar.
- **Status ekspor SRT / WebVTT:** **`implemented & verified`** (`dummy_preset_a.srt`, `dummy_preset_a.vtt`, `dummy_preset_a_karaoke.vtt`).
- **Belum selesai / opsional fase mendatang:** Font brand kustom berlisensi (saat ini memakai font sistem lokal aman agar offline); pengujian audio narasi Bahasa Indonesia asli & forced alignment (menunggu PHASE 3).

---

## 8. Smoke Test & Hasil Visual QA

Perintah yang dijalankan dan lulus (`exit code 0`):
1. `python scripts/validate-skills.py` → `19 valid, 0 errors`.
2. `npm.cmd --prefix cartoon-short-kit run typecheck` → lulus, 0 error TypeScript (termasuk seluruh file `src/videos/bridge/`).
3. `npm.cmd --prefix cartoon-short-kit run test:unit` → **9/9 unit tests PASS**.
4. `npm.cmd --prefix cartoon-short-kit run export:subtitles` → 3 file ekspor dibuat (4 cue 2-baris seimbang).
5. Probe Playwright WebGL Chromium → GPU **AMD Radeon RX 570 Series (`0x000067DF`, Direct3D11 via ANGLE)** terkonfirmasi aktif (`WebGL 2.0`, `maxSamples: 8`, `maxTex: 16384`).
6. `node cartoon-short-kit/scripts/render-smoke-stills.mjs --scale 0.5 --gl angle` (putaran 1 mencakup `BridgeShort`, putaran 2 pasca-perbaikan visual dengan `--skip-bridge`):
   - 13 still `StudioSmokeTest` (`540×960`, lossless PNG `rgb24`, **0 browser error**, `~4,1–5,2 s/frame`, ukuran `129–170 KB`).
   - 1 still `BridgeShort` (`bridge_template_f100.png`, `540×960`, `582,2 KB`, `11,33 s`; 26 warning/error 404 **hanya** untuk prop opsional `public/bridge/kenney/*.glb` yang tidak diunduh).
7. `python cartoon-short-kit/scripts/make-contact-sheet.py`:
   - `cartoon-short-kit\out\smoke\contact_sheet_presets_A_to_F.png` (`1324×1610`, `401,5 KB`)
   - `cartoon-short-kit\out\smoke\contact_sheet_timeline.png` (`1440×1324`, `682,7 KB`)
8. `ffprobe` pada `subtitle_preset_a_f64.png` dan `bridge_template_f100.png` → terverifikasi `codec_name=png`, `width=540`, `height=960`, `pix_fmt=rgb24`.

**Perbaikan hasil inspeksi visual yang telah diterapkan & diverifikasi ulang:**
1. Kanvas WebGL kosong (putaran awal) → diperbaiki dengan `usePostComposerSync` + `preserveDrawingBuffer: true`.
2. Lentera kiri atas terpotong tepi frame 9:16 → digeser ke `x=-1.55, z=-3.9` sehingga utuh di dalam frame.
3. Baris 1 `PRESET_E` (Georgia serif) terlalu mepet batas safe-zone kiri/kanan → `baseFontSizePx` `62→56` & tambah `isSerif` factor `0.64`.
4. `belt` non-null pada `toon.ts` menggambar selempang silang militer → diubah ke `null` untuk jas netral; label contact sheet diperjelas untuk warna `emphasis`.
5. Singkatan `No.` memicu pemecahan cue prematur → ditambahkan daftar `ABBREVIATION_SET` di `subtitle.layout.ts`.

---

## 9. Hardware & Performa

- **GPU terverifikasi di Chromium:** `ANGLE (AMD, Radeon RX 570 Series (0x000067DF) Direct3D11 vs_5_0 ps_5_0, D3D11)` (`WebGL 2.0`, `maxSamples: 8`, `maxTex: 16384`).
- **Logical CPU cores:** `8` (CIM/WMI dibatasi di dalam sandbox sehingga string model CPU & total RAM tidak diambil via `Get-CimInstance`).
- **Ruang disk tersisa:** `C:\` **20,64 GB bebas** (dari 236,67 GB) · `D:\` **153,24 GB bebas** (dari 223,56 GB).
- **Perhatian disk:** `.remotion-tmp` di drive `D:` sudah menyimpan `205,26 MB` hanya dari beberapa bundle smoke test. Tetap wajib arahkan `REMOTION_TMP`/`TEMP`/`TMP` ke `D:` agar `C:` tidak kehabisan ruang.
- **Rekomendasi:** Pertahankan `--scale 0.5` untuk iterasi still, `concurrency: 2`, default export `1080×1920 @ 30 FPS`, dan benchmark `1440×2560` hanya jika dibutuhkan nanti.

---

## 10. Keamanan & Biaya

- **Biaya yang terjadi pada PHASE 1:** \$0 (tidak ada panggilan API berbayar maupun Free Tier TTS).
- **Credential yang belum dikonfigurasi:** `GEMINI_API_KEY` (lihat `.env.example`; `.env` belum dibuat dan masuk `.gitignore`).
- **Cache & quota log:** path `production/.tts-cache/vo.cache.json` dan `.tts-quota-log.json` telah masuk `.gitignore`.
- **Risiko biaya masa depan:** Saat PHASE 3, pastikan project Google AI Studio tetap di **Free Tier**, jangan aktifkan paid billing / Vertex AI tanpa persetujuan eksplisit, dan cek ketentuan lisensi komersial Remotion (`https://www.remotion.dev/license`).

---

## 11. Blocker / Manual Setup yang Perlu Anda Lakukan

Tidak ada blocker kritis untuk PHASE 1. Item opsional berikut disiapkan untuk fase selanjutnya:

1. **Untuk PHASE 2 (`watch` URL download — opsional):** `yt-dlp` belum terpasang (`winget install --id yt-dlp.yt-dlp --exact`). Untuk file video **lokal** di `references\`, `ffmpeg` sudah siap.
2. **Untuk PHASE 2 (`rea-video` CLI — opsional bila memakai otomatisasi penuh):** Jalankan `powershell -ExecutionPolicy Bypass -File scripts\setup-rea-video-venv.ps1` untuk membuat venv terisolasi `.venv-rea` (Python 3.12 via `uv`) agar tidak menimpa `opencv-python==5.0.0.93` global.
3. **Untuk `BridgeShort` demo lengkap (opsional):** 26 file CC0 Kenney `.glb` tidak diunduh ke `cartoon-short-kit\public\bridge\kenney\`. Tidak dibutuhkan untuk episode orisinal Anda.
4. **Untuk PHASE 3 (Gemini TTS Free Tier):**
   - Salin `.env.example` ke `.env` dan isi `GEMINI_API_KEY` dari Google AI Studio.
   - Verifikasi pada dokumentasi & halaman *Rate Limits* Google AI Studio bahwa `gemini-3.8-flash-tts` (dan opsional `gemini-3.8-flash-lite-tts`) tersedia di Free Tier, beserta batas RPM/TPM/RPD aktualnya.
   - Lakukan *voice audition* Bahasa Indonesia untuk memilih satu `voice_id` final di `docs\narrator_voice_config.json`.
5. **Opsional `npm approve-scripts`:** `npm 11.16` menampilkan warning bahwa `esbuild@0.28.1` memiliki `postinstall` script yang belum disetujui; binary `@esbuild/win32-x64` sudah terpasang dan `tsx`/Remotion bekerja normal tanpa perlu menjalankannya.
6. **Opsional Git root:** Workspace root belum diinisialisasi sebagai repository Git (`git init`). Tidak wajib, namun `.gitignore` sudah siap bila Anda ingin memakai version control.

---

## 12. Rekomendasi Sebelum PHASE 2

1. Letakkan **1–3+ video referensi pribadi** (`.mp4`/`.mov`/`.mkv`) ke `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\references\`.
2. Tinjau kedua contact sheet hasil PHASE 1 untuk memilih preset subtitle awal favorit Anda:
   - `cartoon-short-kit\out\smoke\contact_sheet_presets_A_to_F.png`
   - `cartoon-short-kit\out\smoke\contact_sheet_timeline.png`
3. Bila ingin melihat preview interaktif di browser, jalankan `npm.cmd --prefix cartoon-short-kit run studio` (di luar sandbox bila membuka dari browser lokal).
4. Setelah video referensi siap, perintahkan secara eksplisit untuk menjalankan **PHASE 2 (Style Research)** agar agent menganalisis secara lokal (sampling adaptif) dan menyusun `references\STYLE_BLUEPRINT.md`.
