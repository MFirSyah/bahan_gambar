# PHASE 3C — CINEMATIC AUDIO LIBRARY ACQUISITION REPORT

- **Tanggal Penyelesaian (UTC):** `2026-12-06T15:42:41.324442+00:00`
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Status Fase:** **PHASE 3C — COMPLETED (43 VERIFIED & AUDITIONED ASSETS)**
- **Gemini API Call / Konsumsi Kuota TTS:** **`0` request** *(ledger lokal tetap `1/10` dari Phase 3B.2)*
- **Lokasi Library:** [audio-library/](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library)
- **Katalog JSON:** [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json)
- **Katalog Markdown:** [AUDIO_ASSET_CATALOG.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/AUDIO_ASSET_CATALOG.md)

---

## 1. Ringkasan Pekerjaan

Pengadaan pustaka aset audio sinematik legal dan gratis untuk **Antigravity 3D Shorts Studio** (karakter audio **Cinematic Mystery Narrator** dengan voice utama `Charon` / *Moody Editorial 2D-on-3D*) telah diselesaikan secara bertahap:

1. **Audit dokumentasi & workspace:** Membaca `AGENTS.md`, `CHANNEL_VISUAL_BIBLE.md`, `STYLE_BLUEPRINT.md`, `NARRATOR_VOICE_BIBLE.md`, `narrator_voice_config.json`, `LICENSES_AND_ATTRIBUTIONS.md`, `remotion.config.ts`, `package.json`, serta `.gitignore`. Menempatkan library di `cartoon-short-kit/public/audio-library/` agar langsung terbaca oleh Remotion (`staticFile('audio-library/...')`) tanpa mengubah konfigurasi engine apa pun.
2. **Verifikasi lisensi resmi langsung di sumber:** Mengunduh salinan HTML, teks ter-ekstrak, dan screenshot PNG halaman lisensi resmi **Mixkit** (`license`, `musicFree`, `sfxFree`, `terms`), **BigSoundBank** (`licenses.html`), **Creative Commons CC0 1.0 Universal**, dan **Freesound FAQ**.
3. **Penelusuran & seleksi berlapis:** Meninjau `57` kandidat Mixkit Music, `400+` kandidat Mixkit SFX, `168` kandidat BigSoundBank CC0 WAV, dan `29` kandidat OpenGameArt CC0; mengunduh **`52` kandidat terkurasi** ke folder staging sementara.
4. **Validasi teknis & audisi pendengaran langsung (`100%`):** Memeriksa seluruh `52` file dengan `ffprobe`, `ffmpeg volumedetect + ebur128`, `SHA-256`, cek anti-HTML, dan **mendengarkan langsung seluruh 52 kandidat** lewat 6 *preview reel* sementara (tanpa mengubah file asli). Menolak **`6` kandidat** akibat ketidakcocokan audio/vokal/kategori dan menyimpan **`3` kandidat** sebagai catatan cadangan de-duplikasi.
5. **Audit visual screenshot & akurasi kreator:** Mengambil **`39/39` screenshot PNG** (6 halaman lisensi resmi + 33 halaman aset/sumber unik) via headless Chrome dan menginspeksi screenshot secara visual — menangkap & memperbaiki atribusi aktual **5 aset kontributor/co-author BigSoundBank** (`DenisChardonnet`, `YuHirà`, `DavidGreck`, `Axeline T.`) dan **2 aset OpenGameArt** (`qubodup`, `nene`).
6. **Perakitan final verbatim:** Menyalin **`43` aset audio terverifikasi** secara *byte-for-byte* (nol normalisasi/konversi destruktif), memverifikasi ulang `SHA-256`, menyimpan folder bukti lisensi untuk **`43/43` aset**, dan menyusun katalog JSON + Markdown.

---

## 2. Jumlah Background Music (BGM) yang Berhasil Diunduh

- **Total BGM:** **`8` aset** *(target §4: `6–8` aset — **TERCAPAI**)*
- **Ukuran total BGM:** **`39.08 MB`** (`40,978,203` bytes)
- **Rincian subfolder & nuansa:**
  - `bgm/dark-ambient/`: **2 aset** (`BGM-01` low drone, `BGM-02` CC0 1.0 horror/folklore shrine drone loop)
  - `bgm/psychological-suspense/`: **2 aset** (`BGM-03` sparse horror piano, `BGM-04` dissonant ghostly ambience / horror atmosphere)
  - `bgm/investigation/`: **2 aset** (`BGM-05` minimal investigative bass pulse, `BGM-06` CC0 1.0 brooding night streets mystery)
  - `bgm/escalation/`: **1 aset** (`BGM-07` low gritty pulsing thriller tension)
  - `bgm/dark-reveal/`: **1 aset** (`BGM-08` ominous expansive dark reveal resolution)
- **Semua 6 kategori tematik §4 tercakup** (kategori *Horror Atmosphere* dipetakan ke `subcategory: horror-atmosphere` pada `BGM-02` & `BGM-04` sambil mempertahankan tepat 5 subfolder §6). **Nol** track bervokal/lirik.

---

## 3. Jumlah Environmental Ambience yang Berhasil Diunduh

- **Total Ambience:** **`8` aset** *(target §4: `5–8` aset — **TERCAPAI**)*
- **Ukuran total Ambience:** **`59.51 MB`** (`62,399,796` bytes) — seluruhnya **`.wav` PCM tak terkompresi**
- **Rincian subfolder (variasi indoor & outdoor):**
  - `ambience/indoor/`: **1 aset** (`AMB-01` dark cinematic room tone `75.0 s`)
  - `ambience/outdoor/`: **3 aset** (`AMB-02` CC0 nocturnal insects mono, `AMB-03` CC0 night after rain stereo `67.1 s`, `AMB-04` wide stereo wild crickets `26.0 s`)
  - `ambience/weather/`: **2 aset** (`AMB-05` light rain loop `15.0 s`, `AMB-06` scary graveyard wind `12.4 s`)
  - `ambience/abandoned-location/`: **2 aset** (`AMB-07` empty hall/building suspense ambience `62.5 s`, `AMB-08` horror night woods ambience `82.1 s`)

---

## 4. Jumlah Horror & Mystery SFX yang Berhasil Diunduh

- **Total SFX:** **`18` aset** *(target §4: `12–18` aset — **TERCAPAI**)*
- **Ukuran total SFX:** **`44.65 MB`** (`46,819,558` bytes) — seluruhnya **`.wav` PCM tak terkompresi** (`14` Tier A CC0 + `4` Tier B Mixkit)
- **Rincian subfolder:**
  - `sfx/doors-and-objects/`: **6 aset** *(100% Tier A CC0 WAV: creak pintu kayu, pintu menutup, kunci pintu besar, ketukan pintu, kunci jatuh di kayu, kaca pecah)*
  - `sfx/footsteps/`: **4 aset** *(3 Tier A CC0 WAV + 1 Mixkit WAV: lantai kayu, tangga kayu `54.2 s`, tangga batu/beton, lorong/terowongan bergema)*
  - `sfx/psychological/`: **6 aset** *(3 Tier A CC0 WAV + 3 Mixkit WAV: jam mekanik berdetak `43.2 s`, detak jantung lambat `45.3 s`, statis radio AM, percikan/kedip listrik, getar ponsel, low bass rumble)*
  - `sfx/environmental/`: **2 aset** *(100% Tier A CC0 WAV: decit papan lantai, guntur jauh menggema)*

---

## 5. Jumlah Cinematic Transitions & Stingers yang Berhasil Diunduh

- **Total Transitions:** **`9` aset** *(target §4: `6–10` aset — **TERCAPAI**)*
- **Ukuran total Transitions:** **`10.93 MB`** (`11,464,332` bytes) — `8` `.wav` (termasuk `4` 24-bit!) + `1` `.mp3` resmi Mixkit
- **Rincian subfolder:**
  - `transitions/risers/`: **2 aset** (`TRN-01` cinematic suspense swell, `TRN-02` subtle short riser)
  - `transitions/impacts/`: **3 aset** (`TRN-03` whoosh deep impact, `TRN-04` deep heartbeat impact, `TRN-05` suspense horror reveal impact)
  - `transitions/whooshes/`: **2 aset** (`TRN-06` ghostly passing whoosh, `TRN-07` reverse cinematic whoosh impact)
  - `transitions/stingers/`: **2 aset** (`TRN-08` glass hit suspense sting, `TRN-09` metallic sweep sting)

---

## 6. Total Ukuran Library

| Komponen | Jumlah File | Ukuran (bytes) | Ukuran (MB) |
|---|---:|---:|---:|
| Audio — BGM (`bgm/`) | 8 | 40,978,203 | 39.08 MB |
| Audio — Ambience (`ambience/`) | 8 | 62,399,796 | 59.51 MB |
| Audio — SFX (`sfx/`) | 18 | 46,819,558 | 44.65 MB |
| Audio — Transitions (`transitions/`) | 9 | 11,464,332 | 10.93 MB |
| **Subtotal Audio Mentah** | **43** (`34` WAV + `9` MP3) | **161,661,889** | **154.17 MB** |
| Bukti Lisensi (`licenses/official/` + `licenses/evidence/`) | 218 | 11,517,447 | 10.98 MB |
| Katalog (`catalog/*.json` & `*.md`) | 2 | 224,824 | 0.21 MB |
| **TOTAL KESELURUHAN LIBRARY** | **263** | **173,404,160** | **`165.37 MB`** |

> **Status Batas Ukuran:** **`165.37 MB` / `300.00 MB` (`55.1%` terpakai — AMAN DI BAWAH BATAS).**

---

## 7. Daftar Sumber dan Lisensi yang Digunakan

> **Klarifikasi Hukum Wajib:** *Royalty-free* **bukan** berarti bebas hak cipta (*Public Domain*). Di bawah ini, hanya aset **Tier A** (`CC0 1.0 Universal`) yang merupakan dedikasi domain publik; aset **Tier B** (`Mixkit Free License`) adalah lisensi **royalty-free non-eksklusif** dengan pemilik hak cipta tetap berada pada pemberi lisensi.

| Sumber | Tier | Nama Lisensi Resmi | URL Lisensi | Jumlah Aset | Komersial & YouTube | Atribusi Wajib | Batasan Utama |
|---|---|---|---|---:|---|---|---|
| **BigSoundBank** | **Tier A** | Creative Commons CC0 1.0 Universal (Public Domain Dedication) | https://bigsoundbank.com/licenses.html | **16** (`2` Amb, `14` SFX — semua WAV) | **Ya** | **Tidak** *(opsional dihargai)* | Jangan mengklaim sebagai pembuat asli; hindari klaim Content ID. |
| **OpenGameArt** | **Tier A** | Creative Commons CC0 1.0 Universal (Public Domain Dedication) | https://creativecommons.org/publicdomain/zero/1.0/ | **2** (`2` BGM MP3) | **Ya** | **Tidak** *(opsional dihargai)* | Badge tunggal CC0 1.0 diverifikasi langsung pada halaman masing-masing aset. |
| **Mixkit** (Stock Music) | **Tier B** | Mixkit Stock Music Free License *(royalty-free non-eksklusif)* | https://mixkit.co/license/#musicFree | **6** (`6` BGM MP3) | **Ya** *(dengan catatan klaim `*`)* | **Tidak** | **Dilarang** untuk CD/DVD, siaran TV/radio, video game, remix menjadi track musik mandiri, redistribusi stock, atau registrasi Content ID. |
| **Mixkit** (Sound Effects) | **Tier B** | Mixkit Sound Effects Free License *(royalty-free non-eksklusif)* | https://mixkit.co/license/#sfxFree | **19** (`6` Amb, `4` SFX, `9` Trans) | **Ya** *(dalam End Product)* | **Tidak** | Harus menjadi bagian dari karya akhir lebih besar; **dilarang** redistribusi standalone/stock/template atau registrasi Content ID. |

- **Total Tier A (`CC0 1.0`):** **`18` aset (`41.9%`)** · **Total Tier B (`Mixkit Free License`):** **`25` aset (`58.1%`)**.
- **Aset Non-Komersial (`CC-BY-NC` dll.):** **`0`** · **Aset Restricted License:** **`0`**.

---

## 8. Aset & Sumber yang Ditolak / Dilewati Beserta Alasannya

Tidak ada satu pun item di bawah ini yang dimasukkan ke library produksi `cartoon-short-kit/public/audio-library/`:

| # | Judul / Platform | Kreator | Sumber | Lisensi | Status | Alasan Penolakan / Dilewati |
|---:|---|---|---|---|---|---|
| 1 | Delirium (Mixkit #605) | Eugenio Mininni | Mixkit | Mixkit Stock Music Free License (Tier B) | `rejected_audio_fit` | Direct listening revealed loud industrial glitchy synth bleeps/noise (I=-9.1 LUFS, TPK=+0.4 dBFS) rather than atmospheric horror drone; would distract from third-person narration. |
| 2 | Dark Shadows (Mixkit #64) | Ahjay Stelino | Mixkit | Mixkit Stock Music Free License (Tier B) | `rejected_audio_fit` | Direct listening revealed distorted pitch-bending siren/horn wails (I=-10.3 LUFS); too chaotic and piercing under narration. |
| 3 | Fright Night (Mixkit #871) | Michael Ramir C. | Mixkit | Mixkit Stock Music Free License (Tier B) | `rejected_audio_fit` | Direct listening revealed playful pizzicato Halloween-style strings (cartoonish tone inconsistent with Moody Editorial 2D-on-3D horror/mystery). |
| 4 | Ode to Loneliness (Mixkit #520) | Diego Nava | Mixkit | Mixkit Stock Music Free License (Tier B) | `rejected_vocals` | Direct listening revealed prominent solo female vocalizing ('ooooh-aaaah'), violating §4 rule against BGM with vocals that compete with narrator voice. |
| 5 | Drone #1 (BigSoundBank s3545) | Joseph SARDIN | BigSoundBank | CC0 1.0 Universal (Tier A) | `rejected_category_mismatch` | Direct listening revealed a flying quadcopter drone propeller buzz, not a low-frequency electrical/ambient room drone. |
| 6 | Trailer cinematic suspense swell (Mixkit #678) | Mixkit contributor | Mixkit | Mixkit Sound Effects Free License (Tier B) | `rejected_audio_fit` | Direct listening revealed heavy rhythmic sci-fi action-trailer percussion; overly aggressive for calm narrative mystery pacing. |
| 7 | Mysterious Ambience (song21) | Yword | OpenGameArt | CC-BY 3.0 / CC-BY-SA 3.0 | `rejected_license` | Returned by CC0 search filter, but individual asset page audit showed CC-BY 3.0 / CC-BY-SA 3.0 (ShareAlike + attribution) rather than CC0. Not downloaded. |
| 8 | wooden door creak6 (Freesound #806585) | Alpaca_Audio | Freesound | CC0 1.0 Universal (Tier A) | `skipped_login_required` | Verified CC0 1.0 on asset page, but official original .wav download redirects HTTP 302 to /home/login/. Skipped without bypassing authentication. |
| 9 | Pixabay Music & Sound Effects (platform-level) | N/A | Pixabay | Pixabay Content License (Tier B) | `skipped_bot_protection` | HTTP client received HTTP 403 (bot/Cloudflare protection). Skipped without attempting to bypass anti-bot controls. |
| 10 | FreePD.com (platform-level) | Kevin MacLeod / Public Domain | FreePD | CC0 1.0 Universal | `skipped_site_closed` | Official site notice states FreePD.com permanently closed (2008-2025). |
| 11 | Unforgiven (Mixkit #890) | Michael Ramir C. | Mixkit | Mixkit Stock Music Free License (Tier B) | `reserve_not_included` | Valid license & clean solemn pad/wordless choir (133.7s, TPK -1.3 dBFS); kept out of active library only to stay strictly within curated 6-8 BGM target and minimize wordless-choir overlap with Charon. |
| 12 | Knocking on a thick wooden door (Mixkit #197) | Mixkit contributor | Mixkit | Mixkit Sound Effects Free License (Tier B) | `reserve_duplicate_slot` | Valid license & clean 1.1s dry knock; omitted in favor of Tier A CC0 BigSoundBank s0095 (SFX-04, 10.1s with richer room depth) to remain inside 12-18 SFX target. |
| 13 | Scary wind (Mixkit #1162) | Mixkit contributor | Mixkit | Mixkit Sound Effects Free License (Tier B) | `reserve_duplicate_slot` | Valid license & clean 55.0s wind gust (9.25 MB, TPK -3.0 dBFS); omitted because AMB-06 (Scary graveyard wind) already covers eerie wind slot cleanly. |

---

## 9. Aset yang Status Lisensinya Masih Belum Pasti

- **Jumlah aset berlisensi belum pasti di library produksi:** **`0` aset**.
- Seluruh `43/43` aset telah dibuka halaman resminya dan diverifikasi memiliki teks/badge lisensi komersial yang eksplisit (`CC0 1.0 Universal` atau `Mixkit Free License`).
- **Catatan kehati-hatian provenance (lisensi *pasti*, tetapi status Content ID tetap `unknown`):**
  - **4 aset kontributor tamu BigSoundBank** (`SFX-01` & `SFX-13` oleh `DenisChardonnet`, `SFX-05` oleh `YuHirà`, `SFX-07` oleh `DavidGreck`): halaman masing-masing secara eksplisit menampilkan `CC0 (public domain): Free and royalty-free`, namun `content_id_status` diset konservatif ke **`unknown`** karena bukan rekaman solo Joseph SARDIN.
  - **2 aset OpenGameArt CC0** (`BGM-02` oleh `qubodup` remix dari `yd`, `BGM-06` oleh `nene`): badge tunggal `PUBLIC DOMAIN CC0` terverifikasi (termasuk komentar persetujuan `yd` pada `BGM-02` di screenshot); khusus `BGM-06`, lihat catatan komentar kemiripan melodi di Bagian 12.

---

## Tabel Ringkasan Aset (Kolom Wajib §10)

| Asset ID | Filename | Category | Creator | Source | License | Content ID Status | Intended Use |
|---|---|---|---|---|---|---|---|
| `BGM-01` | `dark-ambient-selpan-drone-01.mp3` | `bgm/dark-ambient` | Eugenio Mininni | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Low atmospheric dark drone bed for eerie opening and slow mystery build-up |
| `BGM-02` | `dark-shrine-ambient-loop-cc0-01.mp3` | `bgm/horror-atmosphere` | qubodup (Iwan Gabovitch; remix of 'Shrine' by yd, OpenGameArt.org) | OpenGameArt | CC0 1.0 Universal (Tier A) | `unknown` | Loopable CC0 dark ambient shrine/folklore drone bed |
| `BGM-03` | `psych-suspense-piano-horror-01.mp3` | `bgm/psychological-suspense` | Francisco Alvear | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Sparse eerie horror piano over dark drone for psychological twist and haunting |
| `BGM-04` | `investigation-feedback-dreams-02.mp3` | `bgm/horror-atmosphere` | Eugenio Mininni | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Minimal ambient tension texture for documentary-style strange true stories |
| `BGM-05` | `psych-suspense-echoes-01.mp3` | `bgm/investigation` | Andrew Ev | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Uneasy atmospheric texture for psychological thriller and mystery narration |
| `BGM-06` | `night-streets-suspense-cc0-01.mp3` | `bgm/investigation` | nene (OpenGameArt.org) | OpenGameArt | CC0 1.0 Universal (Tier A) | `unknown` | CC0 horror/suspense night street mystery bed |
| `BGM-07` | `escalation-torn-threads-01.mp3` | `bgm/escalation` | Ahjay Stelino | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Controlled tense electronic/rhythmic escalation toward climax |
| `BGM-08` | `dark-reveal-fallen-asper-01.mp3` | `bgm/dark-reveal` | Eugenio Mininni | Mixkit | Mixkit Stock Music Free License (Tier B) | `unknown` | Ominous cinematic atmosphere for dark reveal and eerie resolution |
| `AMB-01` | `dark-cinematic-room-tone-01.wav` | `ambience/indoor` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Low-level continuous dark indoor room tone for silent narration pauses |
| `AMB-02` | `night-crickets-insects-01.wav` | `ambience/outdoor` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Realistic outdoor night insects and crickets bed for village folklore and night scenes |
| `AMB-03` | `night-after-rain-outdoor-01.wav` | `ambience/outdoor` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Quiet damp night ambience after rain for eerie outdoor scenes |
| `AMB-04` | `wild-crickets-insects-ambience-02.wav` | `ambience/outdoor` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Backup outdoor crickets ambience loop if WAV is too large |
| `AMB-05` | `light-rain-loop-01.wav` | `ambience/weather` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Steady light rain loop for melancholic mystery and nighttime storytelling |
| `AMB-06` | `scary-graveyard-wind-01.wav` | `ambience/weather` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Cold eerie night wind ambience for open outdoor dread and urban legends |
| `AMB-07` | `abandoned-suspense-ambience-01.wav` | `ambience/abandoned-location` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Unsettling empty hall / abandoned building atmosphere bed |
| `AMB-08` | `horror-night-woods-ambience-01.wav` | `ambience/abandoned-location` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Dark eerie woods/night location ambience for folklore and supernatural arcs |
| `SFX-01` | `wooden-door-creak-slow-01.wav` | `sfx/doors-and-objects` | DenisChardonnet (via BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `unknown` | Slow tense wooden door creak opening in dark room or old house |
| `SFX-02` | `door-closing-solid-01.wav` | `sfx/doors-and-objects` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Natural indoor door closing for entrance/exit or abrupt isolation cue |
| `SFX-03` | `door-lock-old-key-01.wav` | `sfx/doors-and-objects` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Metallic old key turning and locking a heavy door |
| `SFX-04` | `wooden-door-knock-01.wav` | `sfx/doors-and-objects` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Clear midnight knocking on door for suspense/hook beat |
| `SFX-05` | `keys-drop-wooden-floor-01.wav` | `sfx/doors-and-objects` | YuHirà (via BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `unknown` | Metallic keys dropping on wooden floor during shock or clue moment |
| `SFX-06` | `glass-shatter-break-01.wav` | `sfx/doors-and-objects` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Sharp glass breaking sound for sudden intrusion or accident |
| `SFX-07` | `footsteps-wooden-floor-01.wav` | `sfx/footsteps` | DavidGreck (via BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `unknown` | Footsteps on wooden floorboards inside an old house |
| `SFX-08` | `footsteps-wooden-stairs-01.wav` | `sfx/footsteps` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Slow footsteps descending a wooden staircase |
| `SFX-09` | `footsteps-stone-concrete-stairs-01.wav` | `sfx/footsteps` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Hard-soled footsteps on stone/concrete stairs |
| `SFX-10` | `footsteps-corridor-tunnel-loop-01.wav` | `sfx/footsteps` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Echoing footsteps in empty concrete corridor or tunnel |
| `SFX-11` | `clock-ticking-mechanical-01.wav` | `sfx/psychological` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Steady mechanical clock ticking for midnight waiting and psychological pressure |
| `SFX-12` | `heartbeat-slow-tension-01.wav` | `sfx/psychological` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Slow restrained heartbeat pulse under narration during escalating dread |
| `SFX-13` | `radio-static-crackles-01.wav` | `sfx/psychological` | DenisChardonnet (via BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `unknown` | Analog radio static and crackle for lost signal, CCTV, or archive cue |
| `SFX-14` | `electric-flicker-crackles-01.wav` | `sfx/psychological` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Electrical spark/flicker for malfunctioning hallway lights or power cut |
| `SFX-15` | `phone-vibration-alert-01.wav` | `sfx/psychological` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Phone vibrating at night for sudden eerie text/call reveal |
| `SFX-16` | `low-bass-rumble-hum-01.wav` | `sfx/psychological` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Subtle low-frequency rumble for unseen presence or subterranean unease |
| `SFX-17` | `wooden-floorboard-creak-01.wav` | `sfx/environmental` | Joseph SARDIN (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Subtle single floorboard squeak as if someone stepped in another room |
| `SFX-18` | `distant-thunder-rumble-01.wav` | `sfx/environmental` | Joseph SARDIN & Axeline T. (BigSoundBank.com) | BigSoundBank | CC0 1.0 Universal (Tier A) | `not_registered_confirmed` | Distant natural thunder rumble for storm beat and dark revelation |
| `TRN-01` | `cinematic-suspense-swell-01.wav` | `transitions/risers` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Controlled suspense swell leading into critical clue or pre-twist silence |
| `TRN-02` | `cinematic-subtle-riser-01.wav` | `transitions/risers` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Gradual cinematic riser for tension build-up before climax cut |
| `TRN-03` | `cinematic-whoosh-deep-impact-01.mp3` | `transitions/impacts` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Dark whoosh into deep cinematic boom for hook hit or title card |
| `TRN-04` | `deep-heartbeat-impact-01.wav` | `transitions/impacts` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Deep visceral heartbeat sub-impact for chilling realization |
| `TRN-05` | `suspense-cinematic-impact-01.wav` | `transitions/impacts` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Low dark cinematic boom impact after final twist reveal |
| `TRN-06` | `ghostly-whoosh-passing-01.wav` | `transitions/whooshes` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Subtle ghostly passing whoosh for flashback cut or shadow movement |
| `TRN-07` | `reverse-cinematic-whoosh-impact-01.wav` | `transitions/whooshes` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Reverse whoosh suction into crisp transition hit |
| `TRN-08` | `tension-glass-hit-sting-01.wav` | `transitions/stingers` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Minimal eerie glass/tonal tension hit for disturbing clue appearance |
| `TRN-09` | `metallic-sweep-sting-01.wav` | `transitions/stingers` | Mixkit (unattributed contributor; not listed on SFX page) | Mixkit | Mixkit Sound Effects Free License (Tier B) | `unknown` | Cold metallic sweep stinger for horror twist or sudden discovery |

---

## 10. Hasil Pemeriksaan Teknis Setiap File (`ffprobe`, `ebur128`, `SHA-256`)

- **File HTML salah simpan:** **`0`** · **File kosong/rusak:** **`0`** · **Duplikasi hash SHA-256:** **`0`** · **Pemrosesan destruktif:** **`Tidak ada`** *(file asli utuh 100%)*.
- **Format:** **`34` WAV** (`pcm_s16le` / `pcm_s24le`, `44.1 / 48 kHz`) dan **`9` MP3** (`8` BGM + `TRN-03` format unduhan resmi Mixkit).
- **Catatan True Peak:** **`9` file** memiliki *inter-sample True Peak* `>= 0.0 dBFS` (`+0.0` s/d `+1.0 dBFS`) akibat mastering/normalisasi sumber asli — tidak terdengar distorsi kasar saat diaudisi, **file asli tetap tidak dimodifikasi**, dan wajib diberi *headroom* (`-3 dB` atau lebih sesuai level mix) saat produksi.

| Asset ID | Format / Codec | Sample Rate | Ch | Dur (s) | Size (MB) | Int. LUFS | LRA (LU) | True Peak (dBFS) | SHA-256 (16 hex) | Flag |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| `BGM-01` | `MP3` / `mp3` | 44100 Hz | 2 | 193.62 | 5.91 | -11.2 | 8.8 | +0.0 | `3d46ec4a1572e00a` | OK |
| `BGM-02` | `MP3` / `mp3` | 44100 Hz | 2 | 56.61 | 0.86 | -22.4 | 6.7 | -7.4 | `2c4279f16ac57f3c` | OK |
| `BGM-03` | `MP3` / `mp3` | 44100 Hz | 2 | 113.00 | 3.45 | -16.8 | 10.9 | -0.1 | `f7ce9f4c051feacd` | OK |
| `BGM-04` | `MP3` / `mp3` | 44100 Hz | 2 | 149.31 | 4.56 | -17.8 | 12.7 | -0.1 | `13dff735e4cc2cc0` | OK |
| `BGM-05` | `MP3` / `mp3` | 44100 Hz | 2 | 226.30 | 8.63 | -17.6 | 9.8 | -1.0 | `49842074dc06f05a` | OK |
| `BGM-06` | `MP3` / `mp3` | 44100 Hz | 2 | 163.68 | 3.12 | -19.3 | 9.4 | -0.7 | `4bb17590f70a0500` | OK |
| `BGM-07` | `MP3` / `mp3` | 44100 Hz | 2 | 115.99 | 3.54 | -13.2 | 6.5 | -0.1 | `1235607b51e5b94d` | OK |
| `BGM-08` | `MP3` / `mp3` | 44100 Hz | 2 | 294.90 | 9.00 | -14.6 | 7.0 | -0.1 | `3d1d4ee42d13c167` | OK |
| `AMB-01` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 75.00 | 12.62 | -16.1 | 0.8 | -1.0 | `13fef787b04d0340` | OK |
| `AMB-02` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 14.13 | 1.30 | -11.7 | 0.7 | -3.1 | `42c0224410e44de2` | OK |
| `AMB-03` | `WAV` / `pcm_s16le` | 48000 Hz | 2 | 67.08 | 12.28 | -28.9 | 4.5 | -9.9 | `af066ef5491d3726` | OK |
| `AMB-04` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 26.01 | 4.38 | -24.2 | 1.0 | -12.1 | `dcf4574791c8c49a` | OK |
| `AMB-05` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 15.00 | 2.52 | -25.6 | 1.0 | +0.4 | `0e90fa5f678cca69` | Inter-sample peak >=0 |
| `AMB-06` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 12.36 | 2.08 | -19.5 | 10.8 | -0.6 | `712e2f64ba56fed9` | OK |
| `AMB-07` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 62.50 | 10.51 | -21.5 | 10.2 | -8.9 | `bd10c956cbcb55d9` | OK |
| `AMB-08` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 82.14 | 13.82 | -16.0 | 9.1 | -2.8 | `9f623396410f8aba` | OK |
| `SFX-01` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 6.42 | 1.08 | -12.1 | 3.4 | +0.1 | `4d878fc96907e248` | Inter-sample peak >=0 |
| `SFX-02` | `WAV` / `pcm_s24le` | 48000 Hz | 1 | 3.83 | 1.05 | -25.9 | 0.0 | +0.6 | `61aeb872af64e624` | Inter-sample peak >=0 |
| `SFX-03` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 17.37 | 1.59 | -26.7 | 7.5 | +0.0 | `dcb34f8ceb05f5f3` | Inter-sample peak >=0 |
| `SFX-04` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 10.06 | 0.92 | -30.5 | 4.7 | -0.3 | `9564e16c82ca7249` | OK |
| `SFX-05` | `WAV` / `pcm_s16le` | 44100 Hz | 1 | 11.55 | 0.97 | -19.0 | 3.5 | +1.0 | `23286520b5f8b892` | Inter-sample peak >=0 |
| `SFX-06` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 8.17 | 0.75 | -26.3 | 6.5 | -3.9 | `49b2d6857fb2efce` | OK |
| `SFX-07` | `WAV` / `pcm_s16le` | 44100 Hz | 1 | 8.65 | 0.73 | -34.3 | 4.0 | -7.1 | `ed4009d9d94b0aa8` | Natural quiet level |
| `SFX-08` | `WAV` / `pcm_s24le` | 48000 Hz | 2 | 54.23 | 14.89 | -26.6 | 25.9 | -2.2 | `1977eda10bb75c67` | OK |
| `SFX-09` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 26.51 | 2.43 | -36.7 | 10.8 | +0.1 | `0a1291ca97d6c63e` | Low RMS; Inter-sample peak >=0 |
| `SFX-10` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 8.14 | 1.37 | -34.1 | 2.5 | -3.2 | `8df1ee4133fc84fc` | Natural quiet level |
| `SFX-11` | `WAV` / `pcm_s24le` | 48000 Hz | 1 | 43.21 | 5.94 | -24.6 | 1.9 | +0.9 | `a8bd1b1f7a58002b` | Inter-sample peak >=0 |
| `SFX-12` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 45.34 | 7.63 | -16.1 | 1.8 | -0.2 | `822be1b3de5bdd07` | OK |
| `SFX-13` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 3.80 | 0.64 | -18.4 | 1.9 | -1.9 | `63084d47d325d454` | OK |
| `SFX-14` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 1.90 | 0.32 | -11.8 | 0.0 | -1.0 | `535de5faed512010` | OK |
| `SFX-15` | `WAV` / `pcm_s16le` | 44100 Hz | 1 | 9.78 | 0.82 | -17.3 | 10.2 | -3.7 | `186bbfef1458986c` | OK |
| `SFX-16` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 7.00 | 1.18 | -12.3 | 5.9 | -0.3 | `55db3ca5c1d5245a` | OK |
| `SFX-17` | `WAV` / `pcm_s16le` | 48000 Hz | 1 | 17.92 | 1.64 | -32.0 | 2.9 | +0.1 | `a19a55c06ba88860` | Low RMS; Inter-sample peak >=0 |
| `SFX-18` | `WAV` / `pcm_s24le` | 48000 Hz | 1 | 5.03 | 0.69 | -22.3 | 1.9 | -1.8 | `88b9cc1944d63662` | OK |
| `TRN-01` | `WAV` / `pcm_s24le` | 44100 Hz | 2 | 11.27 | 2.84 | -13.0 | 20.4 | -0.1 | `6cff66e20e1731cd` | OK |
| `TRN-02` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 2.58 | 0.43 | -22.3 | 0.0 | -6.3 | `66e155c95ef65f6f` | OK |
| `TRN-03` | `MP3` / `mp3` | 44100 Hz | 2 | 4.08 | 0.16 | -13.2 | 18.2 | -0.4 | `ac9ff0628580ef9b` | OK |
| `TRN-04` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 3.47 | 0.58 | -16.2 | 8.0 | -0.7 | `6097c4b9350beb3f` | OK |
| `TRN-05` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 10.98 | 1.85 | -9.5 | 8.8 | -0.7 | `15583cbc68c0f6c9` | OK |
| `TRN-06` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 3.76 | 0.63 | -17.3 | 0.0 | -0.5 | `38fd690ea73f1039` | OK |
| `TRN-07` | `WAV` / `pcm_s24le` | 44100 Hz | 2 | 10.08 | 2.54 | -12.1 | 7.0 | +0.4 | `a6a4ef9386147b40` | Inter-sample peak >=0 |
| `TRN-08` | `WAV` / `pcm_s24le` | 44100 Hz | 2 | 4.72 | 1.19 | -16.1 | 10.8 | -0.9 | `75def6245c7235b8` | OK |
| `TRN-09` | `WAV` / `pcm_s16le` | 44100 Hz | 2 | 4.15 | 0.70 | -17.4 | 0.2 | -1.0 | `35c1e1f83809f07e` | OK |

*(SHA-256 penuh 64 karakter hex untuk setiap aset tercatat di [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json) dan [AUDIO_ASSET_CATALOG.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/AUDIO_ASSET_CATALOG.md).)*

---

## 11. Jumlah File dengan Bukti Lisensi yang Tersimpan

- **Bukti halaman aset (`licenses/evidence/<asset_id>/asset_page.png`):** **`43 / 43` aset (`100%`)**.
- **Bukti metadata & tautan resmi (`provenance.json` + `LICENSE_REFERENCE.txt`):** **`43 / 43` aset (`100%`)**.
- **Bukti HTML sumber (`page.html` untuk BigSoundBank/OpenGameArt; `modal.html` + `evidence.json` untuk Mixkit):** **`43 / 43` aset (`100%`)**.
- **Salinan halaman lisensi resmi bersama (`licenses/official/`):** **`6` screenshot PNG** + salinan **HTML & TXT** (`mixkit_license`, `mixkit_music_free_license`, `mixkit_sfx_free_license`, `mixkit_terms`, `bigsoundbank_licenses`, `cc0_1_0_deed`, `freesound_faq`).
- **Inspeksi visual screenshot:** Dilakukan langsung pada sampel `mixkit_music_free_license.png`, `bsb_0306.png`, `oga_dark_shrine.png`, `oga_night_streets.png`, dan `mm_eerie.png` — seluruhnya tajam, terbaca, dan menampilkan badge/teks lisensi resmi.

---

## 12. Daftar Aset yang Berpotensi Memiliki Risiko Content ID

| Status Content ID | Jumlah | Aset | Dasar Penetapan & Mitigasi |
|---|---:|---|---|
| `not_registered_confirmed` | **12** | `AMB-02`, `AMB-03`, `SFX-02`, `SFX-03`, `SFX-04`, `SFX-06`, `SFX-08`, `SFX-09`, `SFX-11`, `SFX-15`, `SFX-17`, `SFX-18` | Rekaman Joseph SARDIN (termasuk co-recording `SFX-18`) pada BigSoundBank yang secara tertulis dikonfirmasi **tidak didaftarkan Content ID** di `bigsoundbank.com/licenses.html`. *(Catatan: klaim keliru pihak ketiga tetap mungkin secara teoretis; dapat disanggah memakai tautan lisensi & sertifikat PDF bertanda tangan gratis dari BigSoundBank.)* |
| `unknown` — **BGM Mixkit** *(risiko moderat tertinggi untuk klaim otomatis)* | **6** | `BGM-01`, `BGM-03`, `BGM-04`, `BGM-05`, `BGM-07`, `BGM-08` | Modal resmi `musicFree` memuat catatan: `* If you receive a claim, please forward the details to team@mixkit.co for assistance.` Musik durasi panjang secara alami paling sering memicu pencocokan Content ID otomatis; uji upload *Unlisted* lebih dulu sebelum publikasi. |
| `unknown` — **BGM OpenGameArt CC0** | **2** | `BGM-02`, `BGM-06` | Tidak ada verifikasi Content ID resmi di OpenGameArt. **Perhatian khusus `BGM-06` (`Night of the Streets`):** komentar tahun 2017 di halaman aset menyinggung kemiripan kebetulan dengan melodi serial TV lama (*Moomins*; penulis menegaskan murni kebetulan). Disarankan uji upload *Unlisted* YouTube sebelum dipakai untuk video monetisasi utama. |
| `unknown` — **SFX/Amb/Trans Mixkit** | **19** | `AMB-01`, `AMB-04..08`, `SFX-10`, `SFX-12`, `SFX-14`, `SFX-16`, `TRN-01..09` | Risiko praktis lebih rendah daripada BGM (khususnya efek pendek di bawah narasi), namun tidak ada konfirmasi negatif per-aset sehingga tetap dicatat `unknown`. |
| `unknown` — **SFX tamu BigSoundBank** | **4** | `SFX-01`, `SFX-05`, `SFX-07`, `SFX-13` | Diset `unknown` secara konservatif karena dikontribusikan penulis tamu (`DenisChardonnet`, `YuHirà`, `DavidGreck`) walau berlabel CC0 di BigSoundBank. |
| `registered` | **0** | — | Tidak ada aset terkonfirmasi Content ID yang dimasukkan. |

---

## 13. Lokasi Akhir Library dan Katalog

### Lokasi Akhir
```text
cartoon-short-kit/public/audio-library/
├── bgm/
│   ├── dark-ambient/              (2 files)
│   ├── psychological-suspense/    (2 files)
│   ├── investigation/             (2 files)
│   ├── escalation/                (1 file)
│   └── dark-reveal/               (1 file)
├── ambience/
│   ├── indoor/                    (1 file)
│   ├── outdoor/                   (3 files)
│   ├── weather/                   (2 files)
│   └── abandoned-location/        (2 files)
├── sfx/
│   ├── doors-and-objects/         (6 files)
│   ├── footsteps/                 (4 files)
│   ├── psychological/             (6 files)
│   └── environmental/             (2 files)
├── transitions/
│   ├── risers/                    (2 files)
│   ├── impacts/                   (3 files)
│   ├── whooshes/                  (2 files)
│   └── stingers/                  (2 files)
├── licenses/
│   ├── official/                  (6 PNG + HTML/TXT official license snapshots)
│   └── evidence/<ASSET_ID>/       (43 folders: asset_page.png, provenance.json, LICENSE_REFERENCE.txt, HTML)
└── catalog/
    ├── audio_asset_catalog.json
    └── AUDIO_ASSET_CATALOG.md
```

## 14. Perubahan File Proyek yang Dilakukan (Audit Integritas)
- **File baru yang dibuat:** `cartoon-short-kit/public/audio-library/**` (`263` file) dan `docs/PHASE3C_AUDIO_LIBRARY_ACQUISITION_REPORT.md`.
- **TIDAK diubah (terverifikasi SHA-256 / ledger):**
  - `references/reference_01.mp4` (`7B5F43B997501E13`), `reference_02.mp4` (`B8438C0A135CE52C`), `reference_03.mp4` (`EEEB0E60FAD9C19D`)
  - `production/content_registry.json` (`15A1FB1607F00823`)
  - `docs/narrator_voice_config.json` (`3039D2B9DF52C580`) & `docs/NARRATOR_VOICE_BIBLE.md`
  - `docs/tts_quota_limits.json` (`2CF9DF6296977F99`)
  - `cartoon-short-kit/remotion.config.ts` (`AFA089E201B5390F`), `package.json` (`DBFA38E55026D14B`), seluruh `src/`
  - `.env`, `.env.example`, `.gitignore`, `tts/`
  - `production/.tts-cache/.tts-quota-log.json` *(tetap `requests_succeeded: 1`, `tokens_input: 42`, `tokens_output: 444` — nol panggilan Gemini API)*
- **Catatan Git:** `.gitignore` **belum** diubah. Karena folder `cartoon-short-kit/public/audio-library/` berukuran **`165.37 MB`**, jika repositori akan di-push ke remote GitHub di masa depan, pertimbangkan memakai Git LFS atau mengabaikan biner audio sambil tetap men-track `catalog/` dan `licenses/` (tunggu keputusan user).

---

## 15. Masalah & Keterbatasan yang Ditemukan

1. **Pixabay HTTP `403`:** Halaman `pixabay.com` menolak klien HTTP otomatis karena proteksi bot/Cloudflare. Tidak di-bypass sesuai kebijakan keamanan.
2. **Freesound login wall:** File `.wav` orisinal CC0 di `freesound.org` mengembalikan `302 /home/login/` tanpa akun login. Tidak di-bypass; kebutuhan `.wav` CC0 1.0 dialihkan ke **BigSoundBank** yang legal & dapat diunduh langsung tanpa akun.
3. **FreePD.com tutup permanen:** Domain resmi menampilkan pengumuman penutupan layanan (`2008–2025`).
4. **Halaman tunggal Mixkit tidak tersedia:** Mixkit menampilkan musik/SFX di dalam halaman grid kategori + modal download (`/download/{id}/`). Bukti `asset_page.png` merekam halaman kategori resmi tempat item diverifikasi, dilengkapi `modal.html` dan `evidence.json` (berisi `JSON-LD` penuh untuk BGM).
5. **Kontributor SFX Mixkit anonim:** Halaman SFX Mixkit tidak mencantumkan nama artis individu (berbeda dengan halaman BGM yang memiliki `byArtist`). Dicatat jujur tanpa mengarang nama.
6. **Indoor low electrical hum murni:** Kandidat `BigSoundBank s3545` (*Drone #1*) ternyata suara quadcopter dan ditolak. Kebutuhan lantai suara indoor saat ini ditopang oleh `AMB-01` (*Dark cinematic room tone*, `75.0 s`), `SFX-14` (*Static electric crackles*), dan `SFX-16` (*Low bass rumble hum*). Jika nanti diperlukan dengung lampu neon/kulkas murni, dapat ditambah di batch kecil berikutnya.
7. **Inter-sample True Peak sumber:** `9` file sumber memiliki `TPK >= 0.0 dBFS` (maks `+1.0 dBFS` pada `SFX-05` dan `+0.9 dBFS` pada `SFX-11`). File asli dibiarkan utuh; beri atenuasi pada tahap mixing.
8. **Audisi berbasis cuplikan *reel*:** Untuk BGM durasi 2–5 menit, audisi langsung menyimak cuplikan `9 s` pada segmen utama (`t=18–27 s`), ambience `6 s` (`t=2–8 s`), dan SFX/transitions `4.5–5 s` awal (penuh untuk file pendek). Saat memilih segmen BGM di luar `t=18–27 s` untuk episode produksi, dengarkan bagian yang akan dipotong secara penuh terlebih dahulu.

---

## Rekomendasi 3–5 Aset Terbaik per Kebutuhan Cerita *(Berdasarkan Audisi Langsung)*

### 1. Psychological Mystery *(tegang halus, aneh, introspektif)*
- **`BGM-03` (`psych-suspense-piano-horror-01.mp3`)** — Piano gelap jarang-jarang di atas drone sunyi; memberi ruang napas lebar untuk bariton `Charon`.
- **`BGM-05` (`psych-suspense-echoes-01.mp3`)** — Petikan bass/pulse investigatif yang hipnotis dan tidak agresif.
- **`AMB-01` (`dark-cinematic-room-tone-01.wav`)** — Lantai ruang gelap `75 s` yang mulus menjaga keheningan tetap hidup.
- **`SFX-11` (`clock-ticking-mechanical-01.wav`, CC0)** — Detak jam mekanik tajam untuk rasa menunggu tengah malam.
- **`SFX-15` (`phone-vibration-alert-01.wav`, CC0)** — Getar ponsel nyata di ruang sunyi untuk pemicu pesan/petunjuk janggal.

### 2. Supernatural Horror *(angker, kehadiran tak kasat mata, lokasi terbengkalai)*
- **`BGM-01` (`dark-ambient-selpan-drone-01.mp3`)** — Drone gelap hangat berfrekuensi rendah yang langsung menyetel atmosfer mencekam.
- **`BGM-04` (`investigation-feedback-dreams-02.mp3`)** — Tekstur *feedback*/lonceng metalik hantu untuk ruangan angker (mix `-20 s/d -24 dB`).
- **`AMB-07` (`abandoned-suspense-ambience-01.wav`)** — Resonansi gedung kosong/koridor gelap (`62.5 s`, sangat cocok dengan premis `AUD-01`).
- **`SFX-01` (`wooden-door-creak-slow-01.wav`, CC0)** — Decit engsel pintu kayu lambat yang autentik tanpa reverb buatan.
- **`SFX-14` (`electric-flicker-crackles-01.wav`)** — Percikan/kedip lampu listrik pendek untuk koridor gedung tua.

### 3. Urban Legend & Folklore *(desa malam, hutan, tempat keramat, tradisi lisan)*
- **`BGM-02` (`dark-shrine-ambient-loop-cc0-01.mp3`, CC0)** — Pad bernuansa tempat suci/gelap yang khidmat dan mudah di-loop (`56.6 s`).
- **`AMB-03` (`night-after-rain-outdoor-01.wav`, CC0)** — Malam sehabis hujan yang lembap & sunyi (`67.1 s` stereo).
- **`AMB-04` (`wild-crickets-insects-ambience-02.wav`)** — Paduan jangkrik malam stereo lebar *(atau `AMB-02` CC0 untuk nuansa lebih dekat/intim)*.
- **`AMB-08` (`horror-night-woods-ambience-01.wav`)** — Atmosfer hutan malam kelam berdurasi `82.1 s` (cukup untuk 1 Short penuh).
- **`SFX-04` (`wooden-door-knock-01.wav`, CC0)** — Ketukan pintu kayu malam hari yang realistis untuk hook klasik.

### 4. Suspense Escalation *(membangun detak dari Act 2 ke klimaks)*
- **`BGM-07` (`escalation-torn-threads-01.mp3`)** — Pulse bass elektronik gelap yang menaikkan tekanan secara terkendali.
- **`SFX-12` (`heartbeat-slow-tension-01.wav`)** — Detak jantung lambat teredam (`45.3 s`), aman di bawah artikulasi narasi.
- **`SFX-10` (`footsteps-corridor-tunnel-loop-01.wav`)** — Langkah kaki bergema di lorong beton *(atau `SFX-08` CC0 tangga kayu)*.
- **`TRN-01` (`cinematic-suspense-swell-01.wav`)** — *Swell* 24-bit halus (`11.3 s`) menuju *intentional silence* sebelum twist.
- **`TRN-02` (`cinematic-subtle-riser-01.wav`)** — *Riser* ringkas (`2.6 s`) untuk transisi cepat menuju cut penting.

### 5. Final Reveal & Twist *(potong musik sejenak → jeda hening → satu aksen tepat)*
- **`BGM-08` (`dark-reveal-fallen-asper-01.mp3`)** — Atmosfer sinematik gelap & luas untuk penutup yang membekas.
- **`TRN-04` (`deep-heartbeat-impact-01.wav`)** — Sub-impact detak jantung rendah yang menahan elegan tanpa menutupi kalimat penutup.
- **`TRN-08` (`tension-glass-hit-sting-01.wav`)** — Pukulan kaca dingin 24-bit yang tajam untuk penyingkapan bukti/kontradiksi.
- **`TRN-09` (`metallic-sweep-sting-01.wav`)** — Sapuan metalik dingin untuk *psychological chill* di akhir kalimat.
- **`TRN-03` (`cinematic-whoosh-deep-impact-01.mp3`)** — *Whoosh* gelap menuju *sub-boom* untuk hook pembuka atau pukulan twist tegas.

---

## Acceptance Criteria Check (§11)

- [x] Library folder sudah tersedia (`cartoon-short-kit/public/audio-library/`).
- [x] Aset BGM berhasil diunduh (`8` aset; target `6–8`).
- [x] Aset SFX berhasil diunduh (`18` aset; target `12–18`).
- [x] Ambience (`8`; target `5–8`) dan transitions (`9`; target `6–10`) tersedia & lolos audisi.
- [x] Seluruh aset memiliki sumber dan informasi lisensi yang tercatat.
- [x] Tidak ada aset dengan lisensi non-komersial yang digunakan (`0`).
- [x] Tidak ada aset dengan lisensi tidak diketahui yang masuk library produksi (`0`).
- [x] Seluruh `43/43` file lolos pemeriksaan teknis (`ffprobe`, `ebur128`, non-HTML, non-empty, 0 duplikat).
- [x] `SHA-256` penuh sudah dicatat untuk seluruh `43/43` aset.
- [x] Katalog JSON (`audio_asset_catalog.json`) dan Markdown (`AUDIO_ASSET_CATALOG.md`) tersedia.
- [x] Bukti lisensi tersimpan untuk **`43/43` aset (`100%`)** beserta `6` screenshot lisensi resmi.
- [x] Laporan akhir tersedia (`docs/PHASE3C_AUDIO_LIBRARY_ACQUISITION_REPORT.md`).
- [x] **Tidak ada Gemini API call atau penggunaan kuota (`0` request).**
- [x] Tidak ada perubahan pada sistem produksi TTS, Remotion, atau subtitle.
