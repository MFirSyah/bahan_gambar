# SOMERTON FULL VISUAL REBUILD REPORT

- **Episode:** `ep012_pria_somerton_1948` — *Misteri Pria Somerton: Sobekan Tamám Shud dan Sandi yang Tak Terpecahkan (1948)*
- **Batch:** `batch_20261213_pria_somerton`
- **Composition ID:** `PriaSomerton1948`
- **Tanggal Selesai Rebuild (UTC):** `2026-12-13`
- **Status Akhir (Jujur):** `TECHNICAL_AND_VISUAL_QA_PASSED — PENDING_USER_MANUAL_PLAYBACK_AND_AUDIO_REVIEW`
  - *Catatan kejujuran:* Seluruh pemeriksaan teknis (TypeScript, 9/9 unit test, `validate-batch`, 18/18 Auto QA, FFprobe, frame pacing, `+faststart`, decode check), pemeriksaan visual langsung (27 stills resolusi tinggi + 15 stills pass 2 + 9 stills pass 3 + 6 stills temporal fix + 12 native `1080×1920` frame dari MP4 final + contact sheet 26 shot), serta pemeriksaan temporal motion QA (`0/26` shot high-jerk, 10 strip Start–Mid–End dari preview 30 FPS) telah dijalankan dan lolos. Namun **pemutaran penuh audio-visual secara langsung oleh manusia (manual listening & human playback sign-off)** belum dilakukan oleh pengguna, dan status publikasi YouTube tetap `BELUM DIPUBLIKASIKAN`. Oleh karena itu status belum ditulis sebagai `COMPLETED_VERIFIED`.

---

## 1. Source dan Perubahan Desain

### 1.1 Source Material Terbaru yang Digunakan
Seluruh materi cerita, timeline, alignment, dan audio diambil dari produksi terbaru pada `production/batches/batch_20261213_pria_somerton/` (tanpa mengambil materi proyek lama):
- `production/batches/batch_20261213_pria_somerton/batch_manifest.json`
- `production/batches/batch_20261213_pria_somerton/episodes/part_01/episode_config.json`
- `production/batches/batch_20261213_pria_somerton/episodes/part_01/SCRIPT.md`, `STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`, `EPISODE_OUTLINE.md`, `SYNC_BEAT_SHEET.md`, `voice_direction.json`, `upload_metadata.json`
- `production/batches/batch_20261213_pria_somerton/episodes/part_01/shots.json` (26 shot: `S01`–`S26`)
- `production/batches/batch_20261213_pria_somerton/episodes/part_01/timeline.json` & `cartoon-short-kit/src/videos/batch_20261213_pria_somerton/part_01/timeline.ts`
- `production/batches/batch_20261213_pria_somerton/episodes/part_01/subtitles/words.json` & `cartoon-short-kit/src/videos/batch_20261213_pria_somerton/part_01/words.ts`
- Referensi visual internal yang disetujui (read-only): `batch_20261207_flannan_1900` & `batch_20261207_siaran_0112` (tidak dimodifikasi).

### 1.2 File dan Komponen yang Diperbarui
Semua perubahan dibatasi strictly pada folder source episode `cartoon-short-kit/src/videos/batch_20261213_pria_somerton/` (tidak menyentuh shared engine `editorial25d.tsx` maupun batch lain):
1. **`cartoon-short-kit/src/videos/batch_20261213_pria_somerton/shared/characters.ts`** — Redesign menyeluruh konstruksi anatomi karakter 2D editorial + 4 ilustrasi properti/siluet khusus baru.
2. **`cartoon-short-kit/src/videos/batch_20261213_pria_somerton/shared/evidenceTextures.ts`** — Upgrade menyeluruh 14 kartu bukti & tekstur dunia (kulit koper seamless tanpa grid, teks tanpa clipping, kontur properti organik).
3. **`cartoon-short-kit/src/videos/batch_20261213_pria_somerton/shared/stages.tsx`** — Upgrade 9 stage 3D/2.5D dengan geometri membulat (`ExtrudeGeometry`), properti multi-part, dan lapisan `NOINK` sinkron.
4. **`cartoon-short-kit/src/videos/batch_20261213_pria_somerton/shared/cameraRig.ts` (BARU)** — Sistem camera motion sinematik halus (`smoothGlide`, C-infinity kontinu) untuk seluruh 26 shot.
5. **`cartoon-short-kit/src/videos/batch_20261213_pria_somerton/part_01/Ep012PriaSomerton1948Scene.tsx`** — Integrasi `<SomertonCameraSync>` sinkron sebelum `<EditorialPostStack>`, wiring karakter & tekstur baru, dan animasi kontinyu tanpa snap.

### 1.3 Desain Karakter Sebelum vs Sesudah & Perbaikan Anatomi
| Aspek | Sebelum Revisi | Sesudah Revisi |
|---|---|---|
| **Konstruksi lengan & kaki** | Segmen garis/balok terpisah, beberapa karakter kehilangan lengan kedua (Detektif, Prof. Cleland, Saksi Glenelg), patahan tajam di siku/lutut | Helper `drawOrganicLimb()` kontur tunggal kontinu (`shoulder -> elbow -> wrist` & `hip -> knee -> ankle`) dengan tonjolan otot/kain alami, lipatan sendi, dan **tutup deltoid setengah lingkaran tangent-continuous** (`shoulderOuter: "L" \| "R"`) tanpa sudut kotak di bahu |
| **Tangan & jari** | Oval datar/hilang pada beberapa pose | Helper `drawEditorialHand()` (`relaxed`, `grip`, `hold_book`, `open_reach`) lengkap dengan pergelangan, telapak, ibu jari berlawanan, dan kontur jari |
| **Kebersihan outline tinta** | `drawShoe()` lama mengubah `strokeStyle = pal.rim` tanpa `save()/restore()`, membocorkan garis luar cyan/emas ke badan & kepala karakter | Isolasi ketat `ctx.save()/restore()` di semua primitif — seluruh outline tubuh selalu hitam pekat (`#0C1018`–`#12151C`), rim light terbatas pada sisi terang terklip |
| **Pria Somerton (`S01`, `S02`, `S03`, `S25`)** | Pelvis melayang di atas bayangan pasir, lengan kanan belakang terpotong, celah leher-bahu kaku | Pelvis duduk menyatu langsung dengan bayangan pasir pantai, kedua lengan + tangan lengkap di atas paha, kaki menyilang realistis, kepala editorial 1948 + leher meruncing menyatu kerah, rokok tak menyala di kerah kanan |
| **Detektif 1948 (`S03`, `S06`, `S15`)** | Satu lengan hilang, kaki balok, mata terlalu lebar/terkejut, langkah berhenti mendadak (`boolean`) | Kedua lengan utuh, trench coat bahu raglan menyatu mulus, ikat pinggang + gesper kuningan, ekspresi investigatif tenang, buku catatan / senter / tangan menerima buku utuh, `walkBlend` halus `0..1` |
| **Prof. Sir John Cleland (`S11`, `S12`)** | Jas lab seperti balok kaku, hanya 1 lengan, S12 OTS hanya silinder/kotak abu-abu melayang | Jas lab bahu melengkung + rompi + dasi kupu-kupu + kacamata kawat + kumis perak + 2 lengan utuh + kaca pembesar kuningan; di `S12`, siluet bahu OTS kurva organik + ilustrasi tangan & pinset menarik gulungan `"Tam..."` dari saku jam celana |
| **Saksi Glenelg (`S15`)** | Lengan kiri hilang, terpotong di tepi kiri layar | Kedua lengan & tangan lengkap, jas tweed herringbone, topi pet 1949, menyerahkan buku *Rubáiyát* dengan margin 9:16 lega di kedua sisi |
| **Siluet Mata-Mata Perang Dingin (`S20`)** | Topi melayang di atas persegi panjang | `drawColdWarSpySilhouette()` — siluet anatomi utuh (kepala, fedora, bahu, trench coat, tas kerja, kaki melangkah) berjalan mulus di balik kaca buram `"ARSIP RAHASIA"` |
| **Cetakan Gips & Peneliti 2022 (`S22`)** | Bola putih dengan kerucut hidung + stik hitam | `drawPlasterCastBust()` (patung gips polisi 1948 proporsional menyamai fitur wajah Pria Somerton + plakat `"GIPS POLISI · SAPOL 1948"`) + `drawForensicHandForceps()` (lengan jas lab & tangan bersarung nitril biru memegang pinset baja menarik helai rambut dari pelipis rambut) |

### 1.4 Perbaikan Geometri, Objek, Properti, Layering & Masking
- **Koper Cokelat Stasiun Adelaide (`S07`):** Mengganti kubus tajam dengan `createRoundedBoxGeometry()` (`ExtrudeGeometry` sudut membulat), pelindung sudut kuningan, sabuk kulit & gesper, pegangan melengkung (`TorusGeometry`), lapisan interior kotak-kotak, pakaian terlipat bersudut lembut, kumparan kayu multi-part untuk benang lilin oranye langka, tekstur kulit seamless tanpa pola kotak diagonal (`makeLeatherTex`), serta kalibrasi sudut tutup (`-0.56 -> -1.18 rad`) dan tinggi isi agar tidak pernah menembus tutup koper sejak frame pertama.
- **Mobil Sedan Australia 1948 (`S15`, `S16`):** Mengganti kotak mobil lama dengan profil fastback melengkung `create1948SedanBodyGeo()`, fender lengkung roda (`createFenderGeo()`), lis krom samping, gagang pintu, bumper depan/belakang, lampu bulat berlensa krom, ban whitewall + dop krom, jendela depan dipangkas rapi di dalam pilar-A, jendela belakang terbuka memperlihatkan interior cokelat hangat, serta lintasan buku *Rubáiyát* terbebas total dari clipping atap maupun ambang jendela.
- **Kartu Bukti & Tekstur (`S04`, `S05`, `S08`, `S09`, `S10`, `S13`, `S14`, `S17`, `S18`, `S19`, `S21`, `S23`, `S24`, `S26`):**
  - Menghilangkan garis hitam melintang pada tiket kereta `S04` (memisahkan `beginPath()` notch kiri & kanan).
  - Memperbaiki arah sinar senter `S06` (`-Math.PI * 0.5`) agar memancar ke depan, bukan ke belakang.
  - Memperbaiki arah gagang kaca pembesar `S09`, gunting jahit & kerah `S05`, kumparan kayu `S08`, label binatu kain `S10`, sobekan kertas deckle-edge `S13`/`S17`, relief pensil `S18`, pemindaian kosinus halus `S19`, potret Carl Webb `S23` selaras wajah Pria Somerton, dan padding stempel/teks `S24` (nol clipping).
- **Perbaikan Layering & InkPass:**
  - `NoInkPlane` menggunakan callback ref sinkron (`m.layers.set(NOINK)`) sehingga garis `InkPass` tidak berkedip pada frame 0 setiap potongan adegan.
  - Heliks DNA 3D pada `S22` dipindahkan ke layer `NOINK` sehingga outline hitam `InkPass` tidak tembus ke atas lengan jas lab putih peneliti di latar depan.
  - Gembok kuningan pada `S26` dirender sebagai emblem `NOINK` bersih tanpa goresan wireframe.
- **Gaya Visual Dipertahankan:** Tetap setia pada identitas **Moody Editorial 2D-on-3D** (kontras warm amber vs cold coastal blue, painterly textures, outline tinta bersih tajam tanpa blur/DOF).

---

## 2. Kamera dan Animasi

### 2.1 Akar Masalah Sebelum Revisi
Audit kode dan scan frame-by-frame pada `FINAL.mp4` lama mengungkap 5 akar masalah yang membuat video lama terasa patah-patah:
1. **React `useEffect` Execution-Order Cut-Lag (Kritis):** `<EditorialPostStack>` (komponen anak) menjalankan `usePostComposerSync` (`advance()`) **sebelum** `<StageContent>` (komponen induk) memperbarui `camera.position`/`lookAt`/`fov` di `useEffect`. Di bawah Remotion `concurrency: 2`, hal ini menyebabkan 1–2 frame pose kamera lama bocor/ping-pong di hampir setiap cut (**25 dari 26 shot** memicu spike jerk hingga `87.90`).
2. **Kurva Agresif & Speed Ramp:** `editorial25d.tsx` memakai `easeOutQuart`, `speed_ramp`, `whip_pan`, dan `triggerProgress01` (`0.42` vs `0.52`) yang menimbulkan lompatan framing di tengah shot.
3. **Kamera Shake & Tracking Bob:** Getaran lateral `impact.hit` dan osilasi tracking membuat gerak terasa gelisah.
4. **Snap Boolean Animasi Karakter:** Pada `S03`, `walking: u < 0.75` memutus langkah kaki detektif dalam 1 frame.
5. **Gimbal Twist pada Top-Down `S26`:** Pergeseran `dx` horizontal di dekat sumbu vertikal `lookAt` memutar kamera terlalu tajam pada awal/akhir `S26`.

### 2.2 Sistem Kamera Baru & Baseline
- **Baseline:** Meniru kestabilan kamera terkendali dari produksi tersertifikasi `batch_20261207_flannan_1900` dan `batch_20261207_siaran_0112` (restrained slow push-in, slow pull-out, gentle lateral pan, controlled subtle orbit).
- **Sinkronisasi Deterministik:** `<SomertonCameraSync>` dipasang sebagai komponen anak **pertama** di dalam `<StageCanvas>` (sebelum `<EditorialPostStack>`) dan memperbarui kamera + proyeksi + fog + background secara sinkron & melalui `useLayoutEffect` sebelum `EffectComposer` merender frame.
- **Kurva Kontinu:** `smoothGlide(u) = 0.38 * u + 0.62 * (0.5 - 0.5 * cos(pi * u))` di `shared/cameraRig.ts` (akselerasi & deselerasi halus, tanpa overshoot, tanpa speed-ramp/whip-pan/camera shake).
- **Animasi Karakter Halus:** `walkBlend` kontinu pada `S03` & `S06`, napas halus deterministik (`Math.sin`), tarikan pinset bertahap pada `S12` & `S22`, penyerahan buku lembut pada `S15`, lemparan parabola buku tanpa clipping pada `S16`, dan top-down `S26` dead-level bebas gimbal (`dx = 0`).

### 2.3 Hasil Motion QA (Sebelum vs Sesudah pada MP4 `1080×1920` Final)
| Metrik Temporal | MP4 Lama (Sebelum) | MP4 Baru `revisi_visual` (Sesudah) | Perubahan |
|---|---:|---:|---|
| **Jumlah shot high-jerk / cut-lag spike** | **25 / 26** | **0 / 26** | **-100% (nol spike)** |
| **Puncak jerk / cut-lag internal (`MAX_IN` terburuk)** | `87.90` (`S26`) | `3.87` (`S12`, gerak tangan terencana) | Bebas lag cut |
| **Puncak akselerasi antar-frame (`JERK_MAX` maks seluruh 2.220 frame)** | `> 60` (`S17`, `S26`) | **`0.52`** (`S16`, `S17`) | **>100× lebih mulus** |
| **Mean motion diff intra-scene** | `1.88+` (dengan spike) | `1.186` (merata `0.28`–`1.75`) | Kontinu, tidak statis & tidak meloncat |
| **Cut-lag `NEAR[a -> a+1]` seluruh 26 shot** | `15`–`88` (ping-pong) | **`0.10`–`0.76`** | **Nol ping-pong pada seluruh 26 cut** |

**Daftar shot dengan perbaikan gerakan paling menonjol (terverifikasi numerik & strip Start–Mid–End):**
- `S01` (`JERK_MAX 0.06`), `S02` (`0.09`), `S03` (detektif masuk & berhenti halus tanpa snap stride, `0.28`), `S06` (tracking koridor stabil tanpa cut-lag `29.22 -> 0.07`), `S07` (tutup koper membuka mulus tanpa tembus benang, `0.22`), `S11` (`0.06`), `S12` (ekstraksi OTS berlapis halus, `0.47`), `S13` (`38.08 -> 0.12`), `S15` (pan latar jalan Glenelg super halus, `0.05`), `S16` (parabola buku ke jendela sedan tanpa clipping, `25.13 -> 0.52`), `S17` (`63.13 -> 0.52`), `S19` (tanpa speed-ramp jump, `0.11`), `S20` (orbit tenang & siluet mata-mata berjalan mulus, `0.07`), `S22` (pinset mulai tepat di rambut pelipis & heliks DNA berputar halus, `0.26`), `S23` (`25.41 -> 0.13`), `S25` (sapuan bayangan wajah tenang, `0.12`), `S26` (pull-out top-down bebas gimbal, **`87.90 -> 0.07`**).

---

## 3. Audio

- **Voice ID aktual episode ini:** `laura` (Provider: GeraiKita, Model: `elevenlabs-tts`, aset lama dipertahankan utuh).
- **Voice default sistem untuk produksi mendatang:** `sarah` (konfigurasi global sistem **tidak diubah** kembali ke Laura; `docs/geraikita_tts_config.json` terverifikasi tidak berubah dengan SHA-256 `d14ef1dde4ed62d0...`).
- **Jumlah request TTS baru pada revisi ini:** `0`
- **Biaya GP tambahan dari TTS:** `0 GP`
- **Status reuse audio mix & alignment:** **100% REUSED BYTE-FOR-BYTE** (tanpa time-stretch, tanpa pitch-shift, tanpa regenerasi TTS, tanpa penulisan ulang cache Laura).

### Verifikasi Integritas Aset Audio & Alignment (SHA-256 Identik Pra vs Pasca Rebuild)
| Aset Audio / Alignment | Lokasi | Durasi / Format | SHA-256 | Status |
|---|---|---|---|---|
| Narasi Raw Laura | `production/batches/batch_20261213_pria_somerton/episodes/part_01/audio/narration_raw.wav` | `72.818 s`, 24 kHz mono PCM | `6035d3c12e02a8ff7361cc85df819e971a30e1754bb8c04e15b93de6f31d25b7` | Utuh (unchanged) |
| Narasi Master Laura | `production/batches/batch_20261213_pria_somerton/episodes/part_01/audio/narration_master.wav` | 48 kHz stereo PCM | `4449cd921932c638bb348f0d6b0282b301ef853d86ad3ebeea63155d92cf2e6f` | Utuh (unchanged) |
| Final Mix (VO Laura + BGM + 12 SFX) | `production/batches/batch_20261213_pria_somerton/episodes/part_01/audio/final_mix.wav` | `74.020 s`, 48 kHz stereo PCM | `9a7c6ae25f887e64c24a1e33ef73a310e69ceb5ce66def765e404b9990b96f37` | Utuh & dimux ke MP4 baru |
| Word Alignment JSON | `production/batches/batch_20261213_pria_somerton/episodes/part_01/subtitles/words.json` | 150 kata terverifikasi | `33f55bc0efbd8020bd2e71643abd769b104463c394eb6f0e17d841477c097264` | Utuh (unchanged) |
| Word Alignment TS | `cartoon-short-kit/src/videos/batch_20261213_pria_somerton/part_01/words.ts` | TS mirror | `e5294bd0b0e7e248687f4dcf8c3d92eedf52cb94a4f387522cc9fe8c679c22f8` | Utuh (unchanged) |
| Cache TTS GeraiKita Laura | `production/.tts-cache/geraikita/geraikita.cache.json` | Index cache SHA-256 | Identik dengan salinan backup Phase 0 (`cache_match: True`) | Utuh (unchanged) |

---

## 4. Full Rebuild

- **Jumlah shot yang dibangun ulang:** **Seluruh 26 shot** (`S01`–`S26`).
- **Jumlah frame yang dirender ulang:** **`2,221` lossless PNG frame baru** (`0..2220`) — seluruh 5 chunk (`0-499`, `500-999`, `1000-1499`, `1500-1999`, `2000-2220`) berstatus `skipped_resume: false`. Video terenkode berisi `2,220` frame tepat mengikuti durasi audio Laura `74.02 s` (`-shortest`).
- **Durasi akhir:** `74.02 s` (`74.020 s`, cocok presisi dengan `final_mix.wav`).
- **Resolusi & aspek rasio:** `1080 × 1920` (9:16).
- **FPS:** `30 FPS` (`r_frame_rate: 30/1`, `avg_frame_rate: 30/1`).
- **Codec & warna:** Video `H.264` (`libx264`, High profile, `yuv420p`, `BT.709`, CRF 20, `+faststart` moov atom di byte 36); Audio `AAC` stereo `48,000 Hz` `192 kbps`.
- **Ukuran MP4 final:** `19,631,251` bytes (`18.72 MB`).
- **Penggunaan source scene terbaru:** `reused_serve_url: false` (webpack bundle baru dibangun langsung dari source terbaru; `browser_error_count: 0`, `browser_warning_count: 0`).
- **Status cache render lama:** Folder PNG temporer revisi (`revisi_visual_final/frames_png`) dibuat kosong dari nol sebelum render sehingga **tidak ada satu pun frame atau chunk render lama yang dipakai ulang**; folder temporer PNG dibersihkan setelah seluruh QA lolos.
- **Status render sequential:** Dijalankan sequential tunggal (`max_parallel_renders = 1`, `concurrency = 2`, `chunk_size = 500`, `gl = angle` D3D11 pada Radeon RX 570 4 GB, total wall time `339.33 s` / `5m 39s`).
- **Lokasi build revisi terpisah:** `production/batches/batch_20261213_pria_somerton/revisi_visual/out/FINAL.mp4`.

---

## 5. Quality Assurance

| Pemeriksaan | Hasil | Detail Terverifikasi |
|---|---|---|
| **TypeScript (`tsc --noEmit`)** | **PASS** | Exit code `0`, `0` error |
| **Engine & Subtitle Unit Tests (`test:unit`)** | **PASS** | `9 / 9` test lolos (zero drift, no-box enforcement, safe-zone `1080×1920`, preset A–F) |
| **Batch Validation (`validate-batch`)** | **PASS** | `"valid": true`, `global_errors: []`, `errors: []` |
| **Character Integrity QA (Visual Inspeksi)** | **PASS** | Audit visual 26 shot + 3 putaran polish pada resolusi besar (`810×1440` & `1080×1920`): anatomi 2 lengan/tangan utuh, tutup bahu deltoid mulus tanpa sudut kotak, proporsi & siluet konsisten, nol bocor outline rim, kaki/pelvis menapak solid |
| **Object Integrity QA (Visual Inspeksi)** | **PASS** | Koper 1948 kulit seamless tanpa tembus tutup, sedan 1948 lengkung tanpa overhang jendela & buku bebas clipping, meja forensik & pinset S12, patung gips & sarung tangan nitril S22, 14 kartu bukti tanpa teks terpotong |
| **Motion QA (Numerik + Strip Start–Mid–End)** | **PASS** | `0 / 26` shot high-jerk pada MP4 final `1080×1920`; `JERK_MAX` maks `0.52`; 10 strip Start–Mid–End diinspeksi langsung (memperbaiki 3 kasus awal: tutup koper S07, posisi awal pinset S22, dan gimbal S26) |
| **Visual Style QA** | **PASS** | Moody Editorial 2D-on-3D terjaga, outline bersih tanpa blur/DOF, palet warm amber & cold blue selaras dengan referensi internal |
| **Auto QA (`pipeline.qa_runner`)** | **PASS (18/18)** | `passed: true`, `failures: []`, `warnings: []`, `subtitle_no_box: true`, `subtitle_zero_clipping: true`, `subtitle_zero_drift: true`, `footage_and_sync_qa: true`, `bgm_audio_quality_gate: true`, `asset_manifest_sha256: true` |
| **Audio Sync, Loudness & True Peak** | **PASS (Teknis)** | `74.020 s` tepat sinkron dengan `final_mix.wav`; Integrated Loudness `-15.4 LUFS`, LRA `2.4 LU`, True Peak `-1.1 dBTP` (bebas clipping) |
| **Frame Pacing (`ffprobe` PTS)** | **PASS** | `2,220` frame, `min_delta = 0.033333 s`, `max_delta = 0.033334 s`, **`irregular_frames = 0`** |
| **Decode Error, Black/White/Frozen Scan** | **PASS** | `full_decode_error_count: 0`, `black_frame_count: 0`, `unplanned_white_count: 0`, `frozen_spans: []`, `unplanned_frozen_spans: []` |
| **Inspeksi Visual MP4 Final `1080×1920`** | **PASS** | 12 frame native `1080×1920` (`S01`, `S02`, `S03`, `S06`, `S07`, `S11`, `S12`, `S15`, `S16`, `S20`, `S22`, `S26`) + `per_shot_contact_sheet.png` (seluruh 26 shot) diekstrak langsung dari MP4 final dan diperiksa visual |
| **Manual Human Playback & Listening Review** | **BELUM DILAKUKAN** | Menunggu peninjauan audio-visual langsung oleh pengguna sebelum upload (`audio_qa_status: MANUAL_AUDIO_REVIEW_REQUIRED`) |

---

## 6. Packaging

- **Folder output baru:** `SIAP_UPLOAD/Misteri Pria Somerton - Revisi Visual/`
- **Struktur isi (flat, tanpa subfolder, tanpa TXT per video):**
  1. **MP4:** `SIAP_UPLOAD/Misteri Pria Somerton - Revisi Visual/01_Misteri Pria Somerton.mp4` (COPY ONLY dari `revisi_visual/out/FINAL.mp4`)
     - Ukuran: `19,631,251` bytes (`18.72 MB`)
     - SHA-256 paket: `eb86fc2136a9200b6090ceb050b10b2177c02384d287c738ac7cce0154b6944c`
     - SHA-256 sumber (`revisi_visual/out/FINAL.mp4`): `eb86fc2136a9200b6090ceb050b10b2177c02384d287c738ac7cce0154b6944c` (**MATCH: `True`**)
  2. **TXT gabungan:** `SIAP_UPLOAD/Misteri Pria Somerton - Revisi Visual/judul-deskripsi.txt`
     - SHA-256: `86b1839b8a73062c5a454c93de11b441799639ac06b2dc0bfae90ad1946aa5d0`
     - Judul YouTube tanpa nomor urut; status publikasi tetap `YOUTUBE: BELUM DIPUBLIKASIKAN`.
- **Status folder lama (rollback):**
  - `SIAP_UPLOAD/Misteri Pria Somerton/01_Misteri Pria Somerton.mp4` **100% UTUH** (`19,695,338` bytes, SHA-256 `9f6e6139cecd99d77b6eb8adada36d5f416f0f3dc43560d261fad04f28b16104`).
  - `production/batches/batch_20261213_pria_somerton/episodes/part_01/out/FINAL.mp4` **100% UTUH** (SHA-256 `9f6e6139cecd99d77b6eb8adada36d5f416f0f3dc43560d261fad04f28b16104`).
- **Status backup Phase 0:** Tersimpan lengkap beserta manifest hash 25 file di `production/backups/batch_20261213_pria_somerton_pre_visual_rebuild/` (`production_batch/`, `kit_src/`, `tts_cache_geraikita/`, `backup_sha256_manifest.json`).
- **Daftar aset yang dipertahankan tanpa perubahan:**
  - Seluruh audio Laura (`narration_raw.wav`, `narration_master.wav`, `final_mix.wav`), cache TTS Laura (`production/.tts-cache/geraikita/`), `words.json`, `words.ts`, `timeline.json`, `timeline.ts`, `shots.json`, `SCRIPT.md`, `STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`.
  - Konfigurasi global TTS Sarah (`docs/geraikita_tts_config.json`, `tts/geraikita.py`).
  - Batch produksi lain (`batch_20261207_siaran_0112`, `batch_20261207_flannan_1900`), engine shared (`cartoon-short-kit/src/lib/editorial25d.tsx`), dan `skills-sources/`.
  - Catatan transparan: `production/batches/batch_20261213_pria_somerton/batch_manifest.json` hanya memperbarui field timestamp `last_updated` (`2026-12-13T08:51:11Z` -> `2026-12-13T09:49:24Z`) saat menjalankan perintah `validate-batch` sebelum render; seluruh data batch/episode/voice tidak berubah.
