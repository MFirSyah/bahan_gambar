# Post-Phase 1 Validation Report — Antigravity 3D Shorts Studio

**Tanggal:** 2026-12-06  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Cakupan:** Audit validasi terfokus pasca-PHASE 1 (Tasks 1–7). Tidak ada reinstall repo, tidak ada penghapusan/migrasi file, tidak ada eksekusi Phase 2/3, tidak ada panggilan Gemini TTS API, tidak ada aktivasi billing, dan tidak ada episode produksi dibuat.

---

## Ringkasan Status per Task

| Task | Nama | Status | Ringkasan Bukti Utama |
| :-: | :--- | :---: | :--- |
| **1** | `/buat-short` Interactive Test | **PARTIALLY PASS** | 3 klik live `ask_question` sukses di aplikasi Antigravity (`Horor & Misteri Psikologis` → `6 video` → `Approve [DRY-RUN]`); persistensi sesi & fallback teks bernomor ditambahkan ke `SKILL.md`. Ketikan manual `/buat-short` di chat input belum diuji user & cabang UI `Custom`/`Reject` diuji terprogram. |
| **2** | Content Registry | **PARTIALLY PASS** | 7/7 uji terisolasi lulus (`jsonschema` Draft 2020-12, duplikat judul exact/normalisasi, overlap leksikal `0.6304`, terminal `rejected`, approval gate, lifecycle status, persistensi lintas proses). **Gap:** belum ada neural semantic embedding offline (parafrase sinonim murni lolos dgn skor leksikal `0.1496`). `production/content_registry.json` tetap kosong. |
| **3** | Rendering Fallback (`BridgeShort`) | **PASS** | 26 error HTTP 404 Kenney GLB diturunkan menjadi **`0` error, `0` warning** lewat `public/bridge/kenney/manifest.json` + manifest-aware `loadKit()` di `src/videos/bridge/world.ts`. `f=1` (`578,9 KB`) & `f=100` (`582,2 KB`) diverifikasi visual tanpa artefak. |
| **4** | Disk & Temporary Storage | **PARTIALLY PASS** | Semua script repo (`studio` via `run-studio.mjs`, `bridge-stills.mjs`, `render-smoke-stills.mjs`, `render-subtitle-presets.mjs`, `run-mp4-benchmark.mjs`) kini otomatis ke `D:\...\.remotion-tmp`. Saat benchmark MP4, `C:` `20,64→20,64 GB` dan `0` kebocoran di `C:\Users\...\Temp`. **Gap:** env global OS `REMOTION_TMP` masih kosong (sengaja tidak diubah); `.remotion-tmp` menumpuk `340,15 MB` tanpa auto-prune. |
| **5** | Short MP4 Benchmark (6 s) | **PASS** *(catatan sandbox)* | `benchmark_6s_1080x1920.mp4` (`1080×1920`, `30 FPS`, H.264 High + AAC 48 kHz stereo dummy WAV + Preset A subtitle, AMD ANGLE D3D11): **`61,38 s` (`2,93 fps`)**, `0,78 MB`, `0` error. Validasi `ffprobe`/`ffmpeg` lulus (`0` black/frozen, `mean -26,7 dB`, `max -12,0 dB`), 4 frame dicek visual. *Catatan:* `renderMedia()` butuh host non-sandbox karena MinGW DLL `compositor\ffmpeg.exe` crash `0xC0000005` di sandbox. |
| **6** | TTS Readiness Audit *(no API)* | **FAIL** | Nama model (`gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`) & SDK `google-genai 3.2.0` cocok dgn dok resmi (`v1beta`, `SpeechMetadata.style`), mismatch `48000→24000 Hz` diperbaiki di config template. **Namun 6/9 komponen eksekutabel belum ada:** client TTS, `GEMINI_API_KEY`, rate limiter, quota tracker, SHA-256 cache, dan handler HTTP 429 baru berupa spesifikasi dokumen. |
| **7** | Reference Analysis Readiness | **PARTIALLY PASS** | 4 skill terdeteksi; `watch.py --engine local --no-whisper` teruji **`EXIT=0`** pada MP4 lokal (tanpa `yt-dlp`). **Namun** `yt-dlp`, `deno`, `rea-video` CLI, `.venv-rea`, `videomd`, `rapidocr`, `sherpa-onnx`, `whisperx` belum terpasang; konflik `opencv-python 5.0.0.93` vs `<5`. |

---

## Detail Audit & Bukti per Task

### TASK 1 — `/buat-short` Interactive Test → `PARTIALLY PASS`
- **File diaudit & diperbarui:** `.agents\skills\buat-short\SKILL.md`, `production\templates\content_registry.schema.json`
- **Temuan konkret & perbaikan:**
  - Persyaratan 1–6 (3 niche, 3/6/9/Custom maks 9, 1 judul per giliran, approve/reject, catat `rejected` & blokir ulang, catat `approved` sebelum produksi) sudah ada.
  - **Celah persyaratan 7 (persistensi sepanjang sesi):** sebelumnya `daily_sessions` baru ditulis di STEP 7 (akhir batch). Diperbaiki agar sesi aktif (`session_status: "in_progress"`, `current_index`, `niche`, `requested_count`) ditulis segera setelah STEP 1 & STEP 2 dan diperbarui setiap STEP 4/5.
  - Ditambahkan **Template Fallback Teks Bernomor** eksplisit untuk STEP 1, STEP 2, dan STEP 4 bila `ask_question` tidak tersedia di client lain.
  - `python scripts/validate-skills.py`: **`Total valid skills: 19 | Errors: 0`**.
- **Uji live runtime `ask_question` (aplikasi Antigravity nyata, dry-run tanpa TTS/render):**
  - **STEP 1/3 (`53s`):** User mengklik `Horor & Misteri Psikologis — horor fiksi, supernatural, suspense psikologis, misteri, dan twist.`
  - **STEP 2/3 (`12s`):** User mengklik `6 video`
  - **STEP 3/3 (`18s`):** User menerima 1 judul placeholder (*Rekaman Kosong Lift B2*) dan mengklik `Setujui judul ini — lanjutkan produksi. (DRY-RUN ONLY)`
  - Persistensi sesi dry-run disimpan ke scratch terisolasi (`scratch\dry_run_session_registry.json`) dan lolos `content_registry.py validate`.
- **Belum diuji langsung di UI:** mengetik literal `/buat-short` di kotak chat oleh user, serta klik cabang `Custom` dan `Reject` di UI (keduanya sudah lulus uji otomatis di `test-content-registry.py`).

### TASK 2 — Content Registry → `PARTIALLY PASS`
- **File baru:** `scripts\content_registry.py`, `scripts\test-content-registry.py`
- **Perintah & bukti (`python scripts/test-content-registry.py`):**
  - `[PASS] 1.` `production\content_registry.json` valid terhadap Draft 2020-12 (`jsonschema 4.26.0`) dan tetap kosong (`items=0`, `sessions=0`).
  - `[PASS] 2.` Record cacat ditolak (`8 violations caught`).
  - `[PASS] 3.` Validasi `requested_count` menolak `0`, `-1`, `10`, `2.5`, `True`.
  - `[PASS] 4.` Item `rejected` memblokir judul duplikat exact/normalisasi (`lift lantai 13 - rekaman jam tiga!`) dan overlap premis leksikal beda judul (`composite_score=0.6304`).
  - `[INFO] 4c.` **Bukti keterbatasan semantic similarity:** parafrase sinonim murni (*"Satpam begadang menonton video kamera pengawas kabin naik-turun menuju tingkat ganjil terlarang..."*) menghasilkan `allowed=True, lexical_score=0.1496` — membuktikan belum ada neural embedding similarity offline (butuh tinjauan konseptual agent atau model embedding tambahan).
  - `[PASS] 5.` Transisi ke `scripted` sebelum `approved` ditolak; `rejected` bersifat terminal; lifecycle penuh (`approved → scripted → pending_quota → tts_complete → preview → rendered → published`) lulus.
  - `[PASS] 6.` Persistensi pasca-restart teruji lintas subprocess Python terpisah (`PERSIST_OK items=2 sessions=1`) dengan penulisan atomik (`os.replace`).
  - `[PASS] 7.` `production\content_registry.json` nyata **tidak berubah** (`sha256=15a1fb1607f00823...`, `items=0`, `sessions=0`).

### TASK 3 — Rendering Fallback (`BridgeShort`) → `PASS`
- **Akar masalah:** `loadKit()` pada `cartoon-short-kit\src\videos\bridge\world.ts` langsung memanggil `GLTFLoader.loadAsync()` untuk 26 nama model `KENNEY` tanpa memeriksa ketersediaan file → memicu **26 error HTTP 404** di log browser.
- **Audit `build.ts` (26 nama `KENNEY`):**
  - **11 vegetasi** (`tree_oak`, `tree_default`, `tree_detailed`, `tree_fat`, `tree_cone`, `tree-high-round`, `tree`, `plant_bushLarge`, `plant_bushDetailed`, `plant_bush`, `hedge`) sudah digambar secara **prosedural** (`VEG` + `addVeg()`).
  - **2 banner** (`banner-red`, `banner-green`) sudah digambar secara **prosedural** (`bannerProp()`).
  - **13 prop dekoratif opsional** (`flower_redA/yellowA/purpleA`, `grass_large`, `grass`, `lily_large`, `lantern`, `cart`, `stall-red/green/bench`, `windmill`, `canoe`) dilewati aman (`if (!o) return;`).
- **Solusi aman:** ditambahkan `cartoon-short-kit\public\bridge\kenney\manifest.json` (`"available": []`) dan diperbarui `loadKit()` di `cartoon-short-kit\src\videos\bridge\world.ts` (salinan upstream `skills-sources\` tetap utuh) agar hanya memuat `.glb` yang tercantum pada `available`.
- **Bukti verifikasi (`benchmark_report.json` + inspeksi visual):**
  - `out\benchmark\bridge_fallback_f1.png` (`592.750` byte / `578,9 KB`, wide shot) — town, pohon kartun prosedural, jembatan rantai, sungai, pasukan 2D tampil tajam utuh.
  - `out\benchmark\bridge_fallback_f100.png` (`596.153` byte / `582,2 KB`, close-up) — identik secara visual & ukuran dengan render sebelumnya.
  - **`browserErrorCount: 0`, `browserWarningCount: 0`** (turun dari `26` error).

### TASK 4 — Disk & Temporary Storage → `PARTIALLY PASS`
- **Konfigurasi OS aktual (read-only, TIDAK diubah):**
  - `Process`: `TEMP` & `TMP` = `C:\Users\mfirm\AppData\Local\Temp`, `REMOTION_TMP` = *(kosong)*
  - `User` (registry): `TEMP` & `TMP` = `C:\Users\mfirm\AppData\Local\Temp`, `REMOTION_TMP` = *(kosong)*
  - `Machine` (registry): `TEMP` & `TMP` = `C:\WINDOWS\TEMP`, `REMOTION_TMP` = *(kosong)*
  - `C:\Users\mfirm\.remotion` & `C:\Users\mfirm\AppData\Local\remotion`: tidak ada.
- **Isu konkret ditemukan & diperbaiki di level repo:**
  - `package.json` `"studio"` sebelumnya langsung memanggil `remotion studio src/index.ts` tanpa redirect temp → diganti ke `node scripts/run-studio.mjs` (mengatur `TEMP`, `TMP`, `REMOTION_TMP` ke `D:\...\.remotion-tmp`).
  - `scripts/bridge-stills.mjs` sebelumnya hanya redirect bila `process.env.REMOTION_TMP` diset → kini default ke `D:\...\.remotion-tmp`.
- **Bukti empiris selama benchmark MP4 (`renderMedia` verbose + `benchmark_report.json`):**
  - Remotion menulis `remotion-webpack-bundle-*`, `remotion-v4.0.548-assets*`, dan `react-motion-render*` ke `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\cartoon-short-kit\.remotion-tmp`.
  - `C:\` free sebelum/sesudah: **`20,64 GB → 20,64 GB`** (`0,00 GB` berubah); `C:\Users\mfirm\AppData\Local\Temp` entri `remotion|puppeteer`: **`[] → []`**.
  - `D:\` free sebelum/sesudah: **`153,13 GB → 153,07 GB`**.
- **Alasan `PARTIALLY PASS`:** env global `REMOTION_TMP` belum diset di OS (membutuhkan izin user bila ingin mengubah env global) dan `.remotion-tmp` menahan **`340,15 MB`** bundle lama (`~51–55 MB` per bundle, belum ada auto-cleanup).

### TASK 5 — Short MP4 Benchmark (6 s) → `PASS` *(dengan catatan sandbox)*
- **File:** `public\benchmark_dummy_6s.wav` (`1.125 KB`, `6,00 s`, 48 kHz stereo sintetis non-TTS), `src\videos\smoke-test\BenchmarkScene.tsx`, `scripts\run-mp4-benchmark.mjs`, output `out\benchmark\benchmark_6s_1080x1920.mp4`, laporan `out\benchmark\benchmark_report.json`.
- **Temuan sandbox:** di dalam terminal sandbox, `@remotion/compositor-win32-x64-msvc\ffmpeg.exe` & `remotion.exe` (build MinGW shared-DLL `n7.1`) crash dengan `EXIT=-1073741819` (`0xC0000005`), menyebabkan `Error: write EOF` pada `renderMedia()`. Di luar sandbox (lingkungan host normal), `ffmpeg.exe -version` (`EXIT=0`) dan `renderMedia()` berjalan mulus dengan **`0` error & `0` warning**.
- **Metrik terukur (180 frame, `1080×1920`, `30 FPS`, H.264 `crf 20`, PNG intermediate, `concurrency=2`, AMD ANGLE D3D11):**
  - Bundle duration: **`7,87 s`**
  - Render duration: **`61,38 s`** (**`2,93 fps`** → estimasi Short 60–80 s ≈ `~10–14 menit` pada 1080p)
  - Peak Node RSS: **`197,9 MB`**
  - Midpoint `chrome.exe` total working set (`tasklist`): **`2.792,4 MB`** *(mencakup semua proses `chrome.exe` yang aktif di host)*
  - Temp disk delta (`D:\...\.remotion-tmp`): **puncak `+131,06 MB`**, **tertahan `+55,07 MB`**
  - Ukuran MP4 final: **`813.158` byte (`0,78 MB`)**
- **Validasi `ffprobe` & `ffmpeg`:**
  - Video stream 0: `h264` (`High`), `1080×1920`, `yuv420p`, `30/1 fps`, `180` frame, `6.000000 s`, `883.764 bps`
  - Audio stream 1: `aac` (`LC`), `48000 Hz`, `2 ch` (`stereo`), `6.016000 s` *(padding standar frame AAC)*, `189.375 bps`, `284` frame
  - `blackdetect` / `freezedetect`: **0 frame hitam, 0 span beku**
  - `volumedetect`: `mean_volume: -26.7 dB`, `max_volume: -12.0 dB` (audio aktif, nol clipping)
- **Inspeksi visual 4 frame hasil decode MP4:** `mp4_frame_0080.png` (`"03.17"` aktif), `mp4_frame_0213.png` (`"CCTV"` aktif), `mp4_frame_0375.png` (jeda bersih + ekspresi `nervous` + camera push), `mp4_frame_0580.png` (`"No. 4B,"` utuh + `"blackout…"` aktif italic) — seluruhnya tajam, tanpa box subtitle, tanpa artefak kompresi berat.

### TASK 6 — TTS Readiness Audit *(Tanpa API Call)* → `FAIL`
| Komponen | Status | Bukti / Diskrepansi vs Dokumentasi Resmi Google |
| :--- | :---: | :--- |
| Gemini API client implementation | **FAIL** | Belum ada script client TTS (`generate-vo-gemini.*`) di workspace. Hanya ada `docs/` & `voice_direction.template.json`. Python SDK `google-genai==3.2.0` sudah terpasang dan memiliki `SpeechConfig`, `VoiceConfig`, `PrebuiltVoiceConfig`, `SpeechMetadata(style=...)`, `Part.speech_metadata`. |
| Model identifiers | **PASS (doc match)** / **NOT TESTED (live)** | `gemini-3.8-flash-tts` & `gemini-3.8-flash-lite-tts` cocok dengan dokumentasi Google (`v1beta`). |
| `GEMINI_API_KEY` handling | **FAIL** | `.env` belum ada (`False`), `Process` env `False`, `User` env `False`. Template `.env.example` & `.gitignore` sudah siap. |
| Free Tier configuration | **PARTIALLY PASS** | Template `docs\narrator_voice_config.json` mengunci `free_tier_only` & `allow_auto_switch_to_vertex_or_paid: false`. **Catatan dok resmi:** batas `8.192` input / `16.384` output token per request, RPD reset midnight Pacific Time per project, data Free Tier dapat ditinjau manusia / dipakai melatih produk Google. Angka `3 RPM / 10K TPM / 10 RPD` belum diverifikasi di dashboard project user. |
| Rate limiter | **FAIL** | Hanya spesifikasi dokumen (`TTS_QUOTA_AND_CACHE_SPEC.md`); belum diimplementasikan di kode. |
| Daily quota tracking | **FAIL** | `.tts-quota-log.json` masuk `.gitignore`, tetapi belum ada kode pencatat kuota. |
| SHA-256 caching | **FAIL** | `vo.cache.json` masuk `.gitignore`, tetapi belum ada kode hashing/cache. |
| HTTP 429 handling | **FAIL** | Belum ada kode retry/backoff/`Retry-After`. |
| Audio WAV output handling | **PARTIALLY PASS (fixed in template)** | **Diskrepansi ditemukan & diperbaiki di `docs\narrator_voice_config.json`:** sebelumnya tertulis `sample_rate_hz_target: 48000`, padahal output native Gemini 3.8 TTS adalah **`24.000 Hz` mono 16-bit PCM** (`audio/wav` ber-header RIFF untuk unary, `audio/l16` raw untuk streaming). `api_version: "v1beta"` juga ditambahkan. *Penting:* `Part.text` adalah **verbatim transcript**; instruksi gaya harus masuk ke `Part.speech_metadata.style` + inline tags (`<short pause>`, `<long pause>`, dll.). |

### TASK 7 — Reference Analysis Readiness → `PARTIALLY PASS`
- **Skills terpasang & terdeteksi:** `watch`, `rea-video`, `shot-director`, `still-to-film` (terverifikasi `validate-skills.py` & subagent discovery).
- **External tools terpasang:** `ffmpeg 9.0.2`, `ffprobe 9.0.2`, Google Chrome, Microsoft Edge, `uv 0.13.9`. **Belum terpasang:** `yt-dlp`, `deno` (untuk YouTube EJS), `rea-video` CLI binary.
- **Python environments:** hanya global `Python 3.14.6` (`C:\Python314\python.exe`). Isolated `.venv-rea` **belum dibuat** (`False`). Paket terpasang: `numpy 2.5.1`, `Pillow 12.2.0`, `PyYAML 6.0.3`, `onnxruntime 1.32.0`, `faster-whisper 1.2.1`, `opencv-python 5.0.0.93`, `torch 2.13.0`, `scipy 1.18.0`, `playwright 1.62.0`. **Hilang:** `videomd`, `rapidocr`, `sherpa-onnx`, `whisperx`, `yt-dlp`. **Konflik versi:** global `opencv-python 5.0.0.93` vs syarat `rea-video` `opencv-python-headless>=4.8,<5`.
- **Analisis video lokal (teruji empiris):** `python .agents\skills\watch\scripts\watch.py benchmark_6s_1080x1920.mp4 --engine local --no-whisper --detail efficient --max-frames 4` → **`WATCH_EXIT=0`** (berhasil ekstrak 3 frame via `ffmpeg` walau `yt-dlp` absen!). *Catatan:* `watch\scripts\setup.py --check` tetap melapor `can_proceed: false` karena memasukkan `yt-dlp` di `REQUIRED_BINARIES`. Sementara itu, `rea-video decompose` **belum dapat dijalankan** (kurang `videomd`, `rapidocr`, `sherpa-onnx`).
- **Unduhan video online:** **BELUM SIAP** — butuh `yt-dlp` (+ `deno` untuk YouTube), atau `GEMINI_API_KEY` jika memakai `watch --engine gemini` (upload cloud butuh izin eksplisit user).

---

## Sisa Blocker Sebelum PHASE 2 (dan PHASE 3)

### Sebelum PHASE 2 (Style Research)
1. **Belum ada video referensi** di `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\references\`.
2. **`rea-video` CLI belum terpasang di venv terisolasi** *(diperlukan bila ingin dekomposisi shot otomatis oleh `rea-video`)* → jalankan manual `powershell -ExecutionPolicy Bypass -File scripts\setup-rea-video-venv.ps1` (membuat `.venv-rea` Python 3.12 via `uv`, tanpa mengganggu `opencv-python` global).
3. **`yt-dlp` (dan `deno` untuk YouTube) belum terpasang** *(hanya blocker jika sumber referensi berupa URL online; untuk file `.mp4` lokal, `watch.py --engine local` + `ffmpeg` sudah siap!)*.

### Catatan Non-Blocker / Persiapan Sebelum PHASE 3
4. **Sistem TTS Gemini belum dibangun & belum teruji live** (client Python/Node `v1beta` dengan `SpeechMetadata.style`, rate limiter serial, `.tts-quota-log.json`, SHA-256 `vo.cache.json`, HTTP 429 retry, `GEMINI_API_KEY` di `.env`, verifikasi dashboard Rate Limits, dan *voice audition* Bahasa Indonesia).
5. **Semantic similarity berbasis neural embedding belum ada** di `scripts\content_registry.py` (saat ini leksikal/n-gram + review konseptual agent).
6. **Opsional env global Windows `REMOTION_TMP`** (saat ini unset; disarankan set ke `D:\PORTOFOLIO\CLAUDE EDITING VIDEO\cartoon-short-kit\.remotion-tmp` jika Anda sering menjalankan `npx.cmd remotion ...` manual di luar npm scripts) + pembersihan berkala `.remotion-tmp` (`340,15 MB`).
7. **Render MP4 `renderMedia()` wajib dijalankan di luar terminal sandbox** (pada host normal / `BypassSandbox: true`) karena binary MinGW `compositor\ffmpeg.exe` crash `0xC0000005` di dalam sandbox.
8. **Ketik `/buat-short` secara langsung di chat input** saat ingin memverifikasi autocomplete slash-command serta cabang UI `Custom (1–9)` dan `Reject`.
