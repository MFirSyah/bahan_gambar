# Antigravity 3D Shorts Studio — Internal Engine, QA & Multi-Mode Runbook

> **Dokumen referensi internal milik `/buat-short`.** Seluruh standar, perintah CLI, override upstream, arah visual **`Living History — Animated Worlds`**, niche **Sejarah yang Jarang Diberitakan** (*Forgotten History* & *History Revisited*), arsitektur subtitle dinamis, optimasi hardware RX 570, dan prosedur revisi/rebuild/QA/packaging terintegrasi secara permanen di dalam arsitektur internal `/buat-short`.

---

## 1. Struktur Workspace & Peta File Utama

- `AGENTS.md` — Aturan selalu-aktif workspace (ringkas, `< 24 KB`).
- `.agents/skills/` — Skill aktif yang ditemukan Antigravity (termasuk `/buat-short` sebagai entry point utama studio dan `/cartoon-3d-short` sebagai command legacy independen).
- `skills-sources/` — 6 clone repository upstream **read-only** (dilarang edit destruktif).
- `cartoon-short-kit/` — Engine produksi Remotion + Three.js + React Three Fiber + postprocessing + Dynamic Subtitles (`src/subtitles/`).
- `references/` — Video referensi pribadi untuk PHASE 2 Style Research & `STYLE_BLUEPRINT.md`.
- `production/` — `content_registry.json`, `batches/<batch_id>/` (manifest, episode workspace, output, laporan), `backups/` (backup pre-revisi/pre-rebuild), template episode (`production/templates/`), dan reusable audio library lokal (`production/audio-library/` — 3 sumber whitelist manual: Sonniss, BigSoundBank, ZapSplat; aset lama Mixkit/Pixabay dikarantina di `legacy-quarantine/`).
- `SIAP_UPLOAD/` — Output packaging final siap upload YouTube (**aturan wajib:** 1 folder datar per batch/series berisi semua file `.mp4` bernomor urut `[SEQUENCE]_[EPISODE TITLE].mp4` dengan `padding_width = max(2, digits(total))` hasil **COPY ONLY** terverifikasi SHA-256 + tepat 1 file gabungan `judul-deskripsi.txt`; tanpa subfolder per video, tanpa TXT per video, tanpa TXT di root `SIAP_UPLOAD/`).
- `pipeline/` — Batch orchestrator, state machine, scaffolder, timeline SSOT, generic episode runner, sequential render queue (`max_parallel_renders = 1`), safe cleanup, packager `SIAP_UPLOAD`, dan QA runner (`python -m pipeline`).
- `audio_engine/` — Reusable offline procedural DSP (21 preset orisinal) & generic License-Gated Voice B cue-sheet mixer (`python -m audio_engine`).
- `audio_library/` — Paket Python offline murni untuk import audio lokal, SHA-256 deduplikasi, License Gate, pencarian metadata Voice B, perencanaan `audio_requirements.json`, tracking *reuse*, dan generator atribusi proyek (`scripts/audio_library.py` / `python -m audio_library`).
- `tts/` — GeraiKita AI (`elevenlabs-tts`, forward-only batch baru dengan pilihan eksplisit `Laura` / `Arnold`) & proteksi episode historis Gemini 3.8 Flash TTS, SHA-256 cache terisolasi, `QuotaManager`, canonical `voice_direction` v2, batch TTS authorization, Indonesian number normalizer, & local aligner (`python -m tts.cli`).
- `docs/` — `video_render_config.json`, `geraikita_tts_config.json`, `tts_quota_limits.json`, `CHANNEL_VISUAL_BIBLE.md`, `NARRATOR_VOICE_BIBLE.md`, `narrator_voice_config.json`, `narrator_performance_config.json`, `TTS_QUOTA_AND_CACHE_SPEC.md`, `audio_mixing_config.json`, `LICENSES_AND_ATTRIBUTIONS.md`, `AUDIO_SOURCE_LICENSE_POLICY.md`, `AUDIO_ASSET_IMPORT_GUIDE.md`, `VOICE_B_AUDIO_DIRECTION_INTEGRATION.md`.
- `scripts/` — Utilitas workspace (`content_registry.py`, `batch_pipeline.py`, `validate-skills.py`, `audio_library.py`, setup venv terisolasi).

---

## 2. Override Wajib Atas `cartoon-3d-short` Upstream

> **Catatan isolasi:** `/cartoon-3d-short` tetap dipertahankan sebagai command legacy mandiri dan tidak diubah. Tabel berikut berlaku khusus bagi produksi studio Bahasa Indonesia yang dijalankan melalui `/buat-short`.

| Aspek | Upstream (`cartoon-3d-short`) | Studio `/buat-short` (`bahan.md` — WAJIB) |
| :--- | :--- | :--- |
| Bahasa | English only | **Bahasa Indonesia** utama |
| Subtitle | No captions/labels | **Dynamic karaoke word-by-word, NO background box**, 6 preset A–F |
| Narator | Steady English tone | **Single narrator (`narrator_main`), POV orang ketiga**, adaptive direction (`voice_direction.json`) |
| Provider TTS (Batch Baru) | Bebas / lokal | **GeraiKita AI (`elevenlabs-tts`)**, pilihan eksplisit tingkat batch **hanya `Laura` (`laura`) / `Arnold` (`arnold`)**; episode historis `ep001`–`ep011` terkunci pada audio Gemini 3.8 Flash TTS lama |
| Audio Mix | Music `+3 dB`, SFX `-6 dB` | **BGM uji awal `18–22 dB` di bawah narasi** + ducking (dilarang `-6 dB` default) |
| Resolusi Default | 2K (`1440×2560`) wajib | **`1080×1920` @ 30 FPS H.264** (`1440×2560` hanya opsional pasca-benchmark) |
| DOF / Blur | Aktif ~1/3 durasi | **Nonaktif default** pada subjek utama, teks, plakat, & subtitle |
| Intermediate Frame | JPEG stills | **Lossless PNG** untuk mencegah kompresi lossy berulang |
| Audio Source | `voice.mp3` / `voice.wav` | `narration_raw.wav` / `narration_master.wav` / `final_mix.wav` (lossless WAV, tanpa time-stretch / pitch-shift) |

---

## 3. Arsitektur Subtitle Dinamis No-Box (`cartoon-short-kit/src/subtitles/`)

- `subtitle.types.ts` — Kontrak tipe yang mengunci `background: "none"` (dilarang background solid, semi-transparan, box, pill, panel, strip).
- `subtitle.palettes.ts` — 7 palet genre (`horror`, `supernatural`, `mystery`, `documentary`, `fantasy`, `emotional`, `action`) + WCAG `contrastRatio()` + `mixHexColors()`.
- `subtitle.presets.ts` — 6 preset wajib (`PRESET_A`..`PRESET_F`, default `PRESET_A` Kinetic Minimal), seluruhnya tanpa background.
- `subtitle.config.ts` — `resolveSubtitleConfig()` + runtime guard `assertNoSubtitleBackground()`.
- `subtitle.layout.ts` — Pengelompokan kata deterministik (jeda, tanda baca menempel, perubahan delivery, maks 2 baris), dynamic font scaling, active-word margin expansion, safe-zone clamping (`1080×1920`: kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`), `estimateCueBoundingRect()`.
- `subtitle.export.ts` — `exportToSrt()` & `exportToVtt()` (termasuk tag karaoke opsional).
- `DynamicSubtitle.tsx` — Komponen Remotion dengan `paintOrder: "stroke fill"` (`#000000` outer stroke sebelum fill), drop shadow halus, dan animasi 100% deterministik (`Math.random()` per frame dilarang).

Ganti preset tanpa membangun ulang animasi melalui `inputProps`:

```text
{ "preset": "PRESET_B", "themeGenre": "supernatural", "themeAccentVariant": 1, "subtitleEnabled": true }
```

---

## 4. Perintah Aktual Studio (Windows PowerShell)

Karena PowerShell ExecutionPolicy pada Windows memblokir `npm.ps1`, selalu gunakan **`npm.cmd`** dan **`npx.cmd`**, dan gunakan Python dari **`.venv-tts`** (`.\.venv-tts\Scripts\python.exe`).

```powershell
# --- Engine, Typecheck, Unit Tests & Look-Check Stills ---
npm.cmd --prefix cartoon-short-kit run typecheck
npm.cmd --prefix cartoon-short-kit run test:unit
npm.cmd --prefix cartoon-short-kit run export:subtitles
npm.cmd --prefix cartoon-short-kit run stills:smoke
npm.cmd --prefix cartoon-short-kit run stills:subtitles -- 64 0.5 twilight
.\.venv-tts\Scripts\python.exe cartoon-short-kit/scripts/make-contact-sheet.py
npm.cmd --prefix cartoon-short-kit run studio

# --- Generic Remotion Episode Scripts ---
npm.cmd --prefix cartoon-short-kit run export:episode-subs -- --words <words.json> --out-dir <dir> --shots <shots.json>
npm.cmd --prefix cartoon-short-kit run register:episode -- list
npm.cmd --prefix cartoon-short-kit run stills:episode -- --config <episode_config.json>
npm.cmd --prefix cartoon-short-kit run render:episode -- --config <episode_config.json>

# --- Validasi Skill & UX Schema ---
.\.venv-tts\Scripts\python.exe scripts/validate-skills.py
.\.venv-tts\Scripts\python.exe .agents/skills/buat-short/scripts/ux_flow.py --validate-schemas
.\.venv-tts\Scripts\python.exe .agents/skills/buat-short/scripts/ux_flow.py --simulate-all-modes

# --- Audio Asset Library Lokal (Offline Murni & License Gate) ---
.\.venv-tts\Scripts\python.exe -m audio_library status
.\.venv-tts\Scripts\python.exe -m audio_library verify-integrity
.\.venv-tts\Scripts\python.exe -m audio_library search --mood ominous --intensity high

# --- Procedural Audio Engine & Cue-Sheet Mixer (100% Offline) ---
.\.venv-tts\Scripts\python.exe -m audio_engine list-presets
.\.venv-tts\Scripts\python.exe -m audio_engine mix --episode-dir <dir> --cue-sheet <cs.json> --narration-raw <wav> --out <mix.wav>

# --- TTS Preflight, Voice Direction & GeraiKita (0 API calls / 0 GP offline) ---
.\.venv-tts\Scripts\python.exe -m tts.cli validate-voice-direction --file <voice_direction.json>
.\.venv-tts\Scripts\python.exe -m tts.cli synthesize --voice-direction <vd.json> --out <narration_raw.wav>
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-gate-status --batch-id <batch_id> --episode-id <ep_id>
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-preflight --voice laura --text "Contoh narasi."
node cartoon-short-kit/scripts/env-loader.mjs --check GERAIKITA_API_KEY

# --- Content Registry (Anti-Duplikasi Multipart-Aware) ---
.\.venv-tts\Scripts\python.exe scripts/content_registry.py check --title "<judul>" --premise "<premis>"

# --- Automated Batch Orchestrator (Build-All-First, Render-at-the-End) ---
.\.venv-tts\Scripts\python.exe -m pipeline create-batch --spec <batch_spec.json> --voice <laura|arnold> --register-registry --approve-registry
.\.venv-tts\Scripts\python.exe -m pipeline tts-preflight --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline authorize-tts --batch-dir production/batches/<batch_id> --max-live-requests <K>
.\.venv-tts\Scripts\python.exe -m pipeline build-episode --batch-dir production/batches/<batch_id> --episode-id <ep_id> --tts-mode skip_if_present
.\.venv-tts\Scripts\python.exe -m pipeline build-all --batch-dir production/batches/<batch_id> --tts-mode live
.\.venv-tts\Scripts\python.exe -m pipeline validate-batch --batch-dir production/batches/<batch_id> --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json
.\.venv-tts\Scripts\python.exe -m pipeline render-queue --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline reconcile-render --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline resume --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline qa-episode --config <episode_config.json>
.\.venv-tts\Scripts\python.exe -m pipeline verify-manifest --file <ASSET_MANIFEST.json>
.\.venv-tts\Scripts\python.exe -m pipeline package --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline verify-package --batch-dir production/batches/<batch_id> --verify-ffprobe
.\.venv-tts\Scripts\python.exe -m pipeline cleanup --batch-dir production/batches/<batch_id> --dry-run
.\.venv-tts\Scripts\python.exe -m pipeline status --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline report --batch-dir production/batches/<batch_id>
```

> **Proteksi disk `C:`:** Script renderer otomatis mengarahkan `TEMP`/`TMP` ke `cartoon-short-kit/.remotion-tmp` (di drive `D:`). Saat menjalankan `npx.cmd remotion render` secara manual, set `$env:TEMP` dan `$env:TMP` ke `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\cartoon-short-kit\.remotion-tmp` agar salinan webpack bundle tidak memenuhi partisi `C:`.

---

## 5. Optimasi Hardware & Gotcha Teknis (AMD Ryzen 5 2400G · 16 GB RAM · RX 570 4 GB)

1. **Tanpa asumsi NVIDIA CUDA:** gunakan backend WebGL Chromium terverifikasi `--gl angle` (Direct3D11 hardware **AMD Radeon RX 570 Series**, WebGL 2.0, `maxSamples: 8`, `maxTex: 16384`), lebih cepat dan bersih dibanding `swangle` (SwiftShader).
2. **Wajib untuk `@react-three/postprocessing@3.2+` + `@remotion/three@4.x`:** `<EffectComposer>` membentuk `composerState` secara asinkron dalam 3 siklus commit React. Selalu pasang hook **`usePostComposerSync(composerRef, minPasses)`** (`src/lib/postSync.ts`) dan `preserveDrawingBuffer: true` pada `gl` prop `<ThreeCanvas>` agar `renderStill` dan Frame 0 tidak menangkap kanvas kosong.
3. **Pencegahan Cut-Lag & Camera Ping-Pong (Pelajaran Full Visual Rebuild):** pasang komponen sinkronisasi kamera (`<CameraSync>`) sebagai anak **pertama** di dalam `<ThreeCanvas>` **sebelum** `<EditorialPostStack>`, perbarui `camera.position`/`lookAt`/`fov`/`fog` secara sinkron & melalui `useLayoutEffect`. Gunakan kurva gerak kamera C-infinity kontinu (`smoothGlide`) tanpa `whip_pan`, tanpa `speed_ramp` mendadak, dan tanpa camera shake agresif; pada `concurrency: 2`, hal ini menghilangkan spike cut-lag antar-shot.
4. **Isolasi `InkPass` & Layer `NOINK`:** tetapkan layer `NOINK` secara sinkron melalui callback ref pada `NoInkPlane` / objek 2D agar garis `InkPass` tidak berkedip pada frame 0 setiap potongan adegan dan tidak menembus karakter latar depan.
5. **Chunked PNG Render + System FFmpeg Muxing:** metode render default studio (`docs/video_render_config.json`) adalah `chunked_renderFrames_system_ffmpeg` (`chunk_size: 500`, `concurrency: 2`, `intermediate_image_format: "png"`, `max_parallel_renders: 1`) untuk menghindari crash `@remotion/compositor` (`0xC0000005`).
6. **Preview & Cleanup:** gunakan `--scale 0.5` (`540×960`) untuk iterasi look-check stills; bersihkan `cartoon-short-kit/.remotion-tmp/` atau `frames_png/` hanya ketika tidak ada proses render aktif dan setelah `QA_PASSED`.

---

## 6. Standar Audio Reuse, Revisi Visual & Full Visual Rebuild (Mode 2, 3, 6)

1. **Backup Pre-Revisi Wajib:** sebelum memodifikasi episode existing, buat backup aset/konfigurasi target di `production/backups/<batch_id>_pre_<tujuan>/`.
2. **Audio Reuse Byte-for-Byte (0 GP / 0 TTS Request):**
   - Catat SHA-256 pra-revisi untuk `narration_raw.wav`, `narration_master.wav`, `final_mix.wav`, `subtitles/words.json`, `words.ts`, dan `production/.tts-cache/geraikita/geraikita.cache.json`.
   - Dilarang memanggil TTS, melakukan time-stretch, pitch-shift, atau mengubah durasi narasi apabila user tidak meminta perubahan naskah/audio.
   - Verifikasi SHA-256 pasca-revisi identik 100% dengan pra-revisi.
3. **Full Visual Rebuild (0% Reuse Frame Lama):**
   - Bangun webpack bundle segar langsung dari source terbaru (`reused_serve_url: false`).
   - Pastikan direktori PNG sementara revisi bersih dari nol sehingga tidak ada chunk/frame render lama yang dipakai ulang.
   - Jalankan look-check stills + contact sheet + inspeksi visual agen + motion/cut-lag QA sebelum melaporkan hasil.
4. **Kejujuran Status Laporan:** bedakan secara eksplisit antara **`TECHNICAL_AND_VISUAL_QA_PASSED`** (lolos seluruh cek otomatis & inspeksi visual frame/stills) dengan **`COMPLETED_VERIFIED`** (telah melalui pemutaran audio-visual manusia oleh user bila diminta).

---

## 7. Standar Artistik `Living History — Animated Worlds` & Creative Review Pra-Render

Berlaku untuk seluruh episode baru pada niche **Sejarah yang Jarang Diberitakan** (*Forgotten History* & *History Revisited*), mengacu pada `PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md` dan `referensi_design_animasi_baru.png`:

1. **Metode Visual Hybrid Ramah RX 570 (`src/lib/livingHistoryWorld.tsx`):** hindari *pure procedural* balok geometris (`boxGeometry`/`coneGeometry`) atau figur kartun Canvas2D ber-outline hitam tebal. Gunakan aset visual stylized-3D kohesif (*hero plates* + *depth map*, atau *Blender CG insert* bila perlu rotasi 360°) yang diproyeksikan lewat `LivingHistoryDepthStage` (3D vertex depth-displacement, kamera `smoothGlide` + `<EditorialCameraSync>`, `LivingHistoryPostStack` ACES Filmic tanpa `InkPass` garis hitam kasar, serta berkas cahaya & partikel debu 3D berlapis kedalaman).
2. **Karakter Stylized 3D yang Ekspresif & Konsisten:** anatomi manusia meyakinkan, ekspresi natural yang sesuai emosi cerita (*bukan ekspresi generik/boneka*), kostum periodik akurat, dan konsistensi karakter antar-shot dijaga via *visual reference chaining*.
3. **Lingkungan Sejarah Organik, Berumur & Dihuni:** rancang ruang dalam 3 lapisan (`FG / MG / BG`) dengan kedalaman ruang nyata, material yang menunjukkan usia (batu berukir berlumut, kayu lapuk, kain tenun), vegetasi alami, serta aktivitas sosial latar yang autentik. Variasikan arsitektur, karakter, dan palet warna sesuai periode, lokasi, budaya, dan peristiwa sejarah setiap episode.
4. **Kamera Bermotivasi & Bervariasi:** kombinasikan *wide historical environment, over-the-shoulder storytelling, tracking, push-in/pull-out, expressive character close-up, artifact macro close-up, low/high angle,* dan *pan/tilt* dengan kurva halus kontinu (`smoothGlide`). Setiap shot wajib memiliki komposisi berbeda yang melayani storytelling (bukan sekadar menggeser posisi kamera di latar statis yang sama).
5. **Cahaya, Atmosfer & Review Bersih Pra-Subtitle:** gunakan pencahayaan natural sinematik, kabut, dan partikel halus secukupnya. Lakukan *look-dev* visual dalam mode bersih (`cleanReferenceMode: true`, tanpa teks/judul/label/subtitle) dan verifikasi visual secara langsung — **jangan** menyatakan desain lulus hanya karena `typecheck`/`pytest` lulus. Layer subtitle *no-box* produksi (`<DynamicSubtitle>`) dikompositkan terpisah pada tahap produksi episode.
6. **Akurasi Sejarah & Rekonstruksi:** pisahkan fakta kuat vs interpretasi/teori; untuk `history_revisited` bedakan tanggal peristiwa, penemuan/penggalian, publikasi penelitian, dan berita; jangan mencampur periode sejarah berbeda; tandai visual rekonstruksi sebagai ilustrasi rekonstruksi.
7. **Creative Review Wajib Sebelum Render Final:** audit stills & contact sheet terhadap kualitas desain karakter, kedalaman material/artefak, repetisi scene, motivasi kamera, kontinuitas karakter/lingkungan, kecocokan visual dengan narasi, dan stabilitas performa AMD Ryzen 5 2400G + Radeon RX 570 (`--gl angle`, `concurrency 2`).

---

## 8. Panduan Kondisional PHASE 2 (Style Research — Hanya Saat Diperintahkan)

1. User menaruh video referensi pribadi di `references/`.
2. Gunakan analisis **lokal** secara default (jangan upload video referensi ke cloud tanpa izin eksplisit).
3. Kombinasikan `watch` (lokal via `ffmpeg`), `rea-video` (terisolasi di `.venv-rea` agar tidak menimpa `opencv-python` global), dan `shot-director`.
4. Gunakan sampling frame **adaptif** (lebih rapat di batas shot, gerak kamera, aksi, cahaya, reveal — bukan hanya 1 FPS).
5. Hasilkan breakdown per video + pembaruan `references/STYLE_BLUEPRINT.md` + contact sheet. Referensi hanya untuk inspirasi teknis; dilarang menyalin karakter, naskah, atau urutan adegan kreator lain.
