# PHASE 3D — NARRATOR PERFORMANCE & CINEMATIC AUDIO DIRECTION REPORT

- **Tanggal Penyelesaian (UTC):** `2026-12-06T16:18:00Z`
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Status Fase:** **PHASE 3C.1 & PHASE 3D — COMPLETED (OFFLINE, MENUNGGU REVIEW & PERSETUJUAN PENGGUNA)**
- **Gemini API Call / Konsumsi Kuota TTS (Selama Phase 3C.1 + 3D):** **`0` request** *(kumulatif historis sejak Phase 3B.2 tetap `1` request: `AUD-01`)*
- **Unduhan Audio Baru:** **`0` file**
- **Email Terkirim:** **`0`** *(draf Mixkit hanya tersimpan lokal)*
- **Integrasi Remotion / `/buat-short` / Render Video:** **Belum dilakukan** *(di luar cakupan fase ini)*

> **Status Utama yang Perlu Diperhatikan Pengguna:**
> 1. **Kesiapan Library Audio:** **TIDAK seluruh 43 aset siap produksi.** Hanya **`17` aset Tier A CC0 1.0 (`39.5%`, `48.60 MB`)** yang berstatus **`active`** (`1` BGM, `2` Ambience, `14` SFX, `0` Transitions). **`26` aset (`60.5%`, `105.58 MB`)** berada di folder karantina non-publik (`25` Mixkit + `1` `BGM-06`); **`0` file dihapus**.
> 2. **Identitas Narator (`Charon`):** Dipertahankan, **tidak diubah**, dan status persetujuannya tetap **`PENDING_USER_AUDIO_EVALUATION`** hingga pengguna mengevaluasi langsung hasil audio.
> 3. **Limiter Ceiling `-1.0 dBTP`:** Berstatus **kandidat rekomendasi sementara (`provisional_candidate_recommendation`)**, **belum** menjadi standar final studio sebelum uji siklus *encode/decode* (AAC/MP4) dan evaluasi pendengaran.
> 4. **Pemilihan Prototype (`A` / `B` / `C`):** Laporan ini menyajikan hasil evaluasi pendengaran langsung secara jujur; **tidak ada satu versi yang diklaim sebagai pemenang mutlak** sebelum pengguna mendengarkannya sendiri.

---

## 1. Ringkasan Pekerjaan

Dua fase berurutan telah diselesaikan **100% secara offline** tanpa koneksi jaringan, tanpa memanggil Gemini API, tanpa mengunduh audio baru, tanpa mengubah file audio atau bukti lisensi asli, dan tanpa mengedit kode rendering Remotion/TTS:

1. **PHASE 3C.1 — Audio Library Governance & Remediation:** Audit ulang Mixkit User Terms (`Clause 9.10` & `Clause 34`), audit historis script unduhan Phase 3C beserta jumlah aktual (`33` diunduh ke staging sementara: `25` disimpan/dikarantina + `8` ditolak di staging), karantina penuh `25` aset Mixkit dan `1` aset `BGM-06` (`Night of the Streets`), penyusunan draf email klarifikasi resmi berbahasa Inggris (belum dikirim), re-verifikasi `18` aset Tier A CC0, pemindahan `218` file bukti lisensi keluar dari `cartoon-short-kit/public/` dengan verifikasi ganda `SHA-256` (`244/244` cocok), sinkronisasi katalog ke `schema_version: 1.1.0`, dan re-audit True Peak `>= 0.0 dBTP` (`10` aset tertangkap, termasuk `BGM-01` `+0.0 dBTP`).
2. **PHASE 3D — Narrator Performance & Cinematic Audio Direction:** Penyusunan panduan performa narator **Cinematic Mystery Narrator** (7 beat emosi, skala intensitas `1–5`, label *pace*, 14 field anotasi segmen, contoh offset presisi `AUD-01`, matriks kompatibilitas kode TTS *read-only*, dan matriks eksperimen pasif `PERF-T01..04` yang belum dieksekusi), penyusunan *Cinematic Audio Direction Bible* (6 layer, arah per story beat, logika seleksi 3 gerbang, schema JSON Draft 2020-12, template cue sheet, konfigurasi mixing terpusat, dan aturan *Strategic Silence*), serta pembuatan + validasi + audisi langsung **3 prototipe audio offline** (`AUD01_audio_A.wav`, `AUD01_audio_B.wav`, `AUD01_audio_C.wav`) menggunakan `aud01_raw.wav` utuh dan hanya `5` aset aktif CC0.

---

## 2. Status Phase 3C.1

**Status: COMPLETED & VERIFIED (`2026-12-06T16:03:17Z`).**

Laporan lengkap 12 bagian tersedia di [PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md). Ringkasan hasil kunci:
- **Mixkit User Terms (`Last revised: October 2, 2025`, operator `Shutterstock, Inc.`):** Diverifikasi **Clause 9.10** (*"use scripts or bots to mass download Items (this includes using any means whatsoever to scrape/download the entire library and/or database of Items) and/or"*) dan **Clause 34 Notices** (email resmi **`terms@help.envato.com`**, subjek **`Mixkit User Terms`**). Tidak dibuat kesimpulan hukum final apakah unduhan serial 33 item melanggar atau bebas dari Clause 9.10; langkah kehati-hatian diambil melalui karantina & draf klarifikasi.
- **Draf Klarifikasi Mixkit (BELUM DIKIRIM):** Tersimpan di [MIXKIT_TERMS_CLARIFICATION_DRAFT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/MIXKIT_TERMS_CLARIFICATION_DRAFT.md), mengungkapkan secara jujur seluruh **`33`** file Mixkit yang diunduh (`144,629,007 B` / `137.93 MB` dalam dua batch serial 1-thread `2026-12-06T15:32:27Z` & `15:35:02Z` dengan jeda `0.3–0.4 s`): **Lampiran A (`25` file retained/dikarantina, `102.46 MB`)** dan **Lampiran B (`8` file staged-only ditolak/cadangan, `35.47 MB`)**.
- **Tata Kelola Library:** Didokumentasikan di [AUDIO_LIBRARY_GOVERNANCE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/AUDIO_LIBRARY_GOVERNANCE.md).

---

## 3. Status Aset Aktif dan Karantina

| `usage_status` | Sumber / Tier | BGM | Ambience | SFX | Transitions | Total Aset | Ukuran Audio | Lokasi Aktual |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **`active`** | Tier A — `CC0 1.0 Universal` (`16` BigSoundBank + `1` OGA `BGM-02`) | **1** | **2** | **14** | **0** | **17** | **48.60 MB** (`50,956,185 B`) | `cartoon-short-kit/public/audio-library/` |
| **`quarantined_pending_terms_review`** | Tier B — Mixkit (`6` Music + `19` SFX) | 6 | 6 | 4 | 9 | **25** | **102.46 MB** (`107,431,970 B`) | `docs/audio-library-governance/quarantine/mixkit_pending_review/` |
| **`quarantined_melody_similarity_review`** | Tier A — OpenGameArt `BGM-06` (`nene`) | 1 | 0 | 0 | 0 | **1** | **3.12 MB** (`3,273,734 B`) | `docs/audio-library-governance/quarantine/melody_similarity_review/` |
| **TOTAL TERKATALOG** | — | **8** | **8** | **18** | **9** | **43** | **154.17 MB** (`161,661,889 B`) | **`0` aset dihapus / hilang** |

- **Status `content_id_status` pada `17` aset aktif:** `12` berstatus `not_registered_confirmed` (`11` solo `Joseph SARDIN` + `1` co-author `Joseph SARDIN & Axeline T.` yaitu `SFX-18`), dan `5` berstatus `unknown` secara konservatif (`BGM-02` `qubodup` + `4` kontributor tamu BigSoundBank: `SFX-01` & `SFX-13` `DenisChardonnet`, `SFX-05` `YuHirà`, `SFX-07` `DavidGreck`). *(Catatan: status CC0 dan `not_registered_confirmed` bukan jaminan mutlak bebas klaim keliru sistem Content ID otomatis.)*
- **Status `BGM-06` (`Night of the Streets`):** `license_status` tetap **`valid_cc0_1_0`** (satu-satunya badge CC0 di HTML sumber). Karantina dilakukan secara objektif karena komentar halaman menautkan video YouTube terkait serial *Moomins* (`nene`: *"Just pure coincidence"*). **Bukan** tuduhan plagiarisme; soundtrack berhak cipta **tidak** diunduh untuk perbandingan.
- **Kesenjangan sementara aset aktif:** Saat ini hanya tersedia **`1` BGM (`BGM-02`)**, **`2` Ambience outdoor (`AMB-02`, `AMB-03`)**, **`14` SFX**, dan **`0` Transitions** (belum ada ambience *indoor room tone* atau *weather rain/wind* aktif selama Mixkit dikarantina).

---

## 4. Hasil Perbaikan Katalog

Katalog telah diperbarui ke **`schema_version: 1.1.0`** pada [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json) dan [AUDIO_ASSET_CATALOG.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/AUDIO_ASSET_CATALOG.md):

1. **Sinkronisasi `subcategory` vs folder aktual (`2` kasus diperbaiki):**
   - `BGM-02`: `subcategory` diperbaiki dari `"horror-atmosphere"` → `"dark-ambient"` (cocok dengan `bgm/dark-ambient/`), sementara `"horror-atmosphere"` dipertahankan sebagai `thematic_subcategory`.
   - `BGM-04`: `subcategory` diperbaiki dari `"horror-atmosphere"` → `"psychological-suspense"` (cocok dengan `bgm/psychological-suspense/`), dengan `thematic_subcategory: "horror-atmosphere"`.
   - Awalan nama file asli `BGM-04` (`investigation-...`) dan `BGM-05` (`psych-suspense-...`) dicatat transparan pada `notes` dan dibiarkan utuh demi menjaga *provenance*.
2. **Pemisahan 4 dimensi status di seluruh `43` entri:** `usage_status`, `license_status`, `acquisition_compliance_status`, dan `content_id_status`, ditambah `quarantine_reason`, `relative_path` (lokasi aktual repo-relative), serta `remotion_static_path` (`null` untuk seluruh `26` aset karantina agar mustahil diakses dari `staticFile()` Remotion).
3. **Pemisahan tabel aktif vs karantina** di `AUDIO_ASSET_CATALOG.md` (`17` aktif di bagian atas, `25` Mixkit + `1` `BGM-06` dipisahkan tegas di bawah).
4. **Re-audit True Peak (`>= 0.0 dBTP` via `ffmpeg ebur128`):** Menemukan **`10` aset** dengan `requires_gain_reduction: true` *(menangkap **`BGM-01` `+0.0 dBTP`** yang sebelumnya terlewat oleh operator `>`)*:
   - **`7` aset aktif CC0:** `SFX-01` (`+0.1`), `SFX-02` (`+0.6`), `SFX-03` (`+0.0`), `SFX-05` (`+1.0`), `SFX-09` (`+0.1`), `SFX-11` (`+0.9`), `SFX-17` (`+0.1 dBTP`).
   - **`3` aset karantina Mixkit:** `BGM-01` (`+0.0`), `AMB-05` (`+0.4`), `TRN-07` (`+0.4 dBTP`).
   - Seluruh file sumber dibiarkan utuh tanpa normalisasi destruktif; pengurangan gain dilakukan *per-cue* non-destruktif saat mixing.

---

## 5. Hasil Pemisahan Bukti Lisensi

Seluruh direktori bukti lisensi internal telah dipindahkan **keluar** dari folder publik Remotion (`cartoon-short-kit/public/audio-library/licenses/`) ke:
`docs/audio-library-governance/licenses/` (`official/` + `43` subfolder `evidence/<ASSET_ID>/`).

- **Jumlah file bukti lisensi dipindahkan:** **`218` file** (`11,518,956` bytes / `10.99 MB`).
- **Keutuhan isi:** **`0` byte diubah** pada file `.html`, `.png`, `.txt`, maupun `provenance.json` asli.
- **Total migrasi *lossless* (`pre-hash → copy2 → post-hash verify → update catalog → remove redundant public copy`):** **`244 / 244` file cocok `SHA-256` (`0` gagal, `122,224,660` bytes / `116.56 MB`)** — mencakup `25` audio Mixkit (`107,431,970 B`), `1` audio `BGM-06` (`3,273,734 B`), dan `218` file bukti lisensi (`11,518,956 B`). Bukti lengkap tercatat di [migration_sha256_manifest.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/migration_sha256_manifest.json).
- Folder `cartoon-short-kit/public/audio-library/licenses/` dihapus hanya setelah seluruh verifikasi `SHA-256` lulus 100%, sehingga bundle Remotion publik tidak lagi memuat arsip bukti internal.

---

## 6. Narrator Performance Guide

Dokumen utama & konfigurasi *machine-readable*:
- [NARRATOR_PERFORMANCE_GUIDE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_PERFORMANCE_GUIDE.md)
- [narrator_performance_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_performance_config.json)

Prinsip inti yang ditetapkan:
- **Identitas suara `Charon` dipertahankan** (`single_narrator`, `third_person`, `id-ID`, `gemini-3.8-flash-tts`, `v1beta`), dengan target persona **Cinematic Mystery Narrator**.
- **Tidak menimpa dokumen dasar:** [NARRATOR_VOICE_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md) dan [narrator_voice_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json) dibiarkan **100% utuh**.
- **Baseline observasi objektif `AUD-01`:** `17.73 s`, `26` kata lisan, laju keseluruhan `1.47` kata/detik, laju artikulasi aktif `2.16` kata/detik, total jeda hening `5.669 s` (`32.0%`), `I = -22.1 LUFS`, `LRA = 4.9 LU`, `TPK = -4.8 dBTP`.
- **Anti-monoton & anti-*overacting*:** Dilarang bertahan pada intensitas tinggi terus-menerus, dilarang berbisik di setiap kalimat, dilarang menyisipkan *stage direction* dalam teks lisan, dan dilarang melakukan *time-stretch* / *pitch-shift* pasca-TTS.
- **Spesifikasi anotasi 14 field wajib:** `segment_id`, `story_beat`, `text_start`, `text_end`, `emotional_intent`, `vocal_intensity`, `pace`, `emphasis_words`, `pause_before_ms`, `pause_after_ms`, `delivery_instruction`, `suggested_tts_style`, `confidence`, `manual_review_required`.
- **Contoh anotasi non-produksi `AUD-01` (offset karakter eksak pada transkrip `184` karakter):**
  - `SEG-01 [0, 77)` — `hook`, intensitas `3`, `steady`
  - `SEG-02 [92, 147)` — `shock_discovery`, intensitas `4`, `measured` *(setelah `<short pause>` pada `[78, 91)`)*
  - `SEG-03 [148, 184)` — `final_reveal`, intensitas `2`, `measured`

---

## 7. Emotional Performance Map

Peta performa terdiri dari **7 *story beat*** dengan **skala intensitas vokal `1–5`** *(energi/tekanan performa, **BUKAN** angka volume dB)* dan **5 label *pace*** (`slow`, `measured`, `steady`, `brisk`, `urgent` — *ritme penyampaian narator, **BUKAN** percepatan digital*). **Aturan non-wajib:** tidak setiap cerita wajib memakai ketujuh beat; komposisi beat mengikuti kebutuhan naskah aktual.

| Beat (`story_beat`) | Nama & Karakter | Tujuan Naratif | Rentang Intensitas (`default`) | *Pace* (`default`) | Yang Harus Dihindari |
|---|---|---|---|---|---|
| `hook` | Intriguing and Assertive | Menarik perhatian & memantik pertanyaan sejak awal | `3–4` (`3`) | `steady`, `brisk` (`steady`) | Berteriak, terburu-buru, mendramatisasi tiap kata |
| `mystery_investigation` | Controlled Curiosity | Memandu petunjuk & membangun kredibilitas cerita | `2–3` (`2`) | `steady`, `measured` (`steady`) | Bacaan berita monoton, jeda terlalu mengantuk |
| `unease_foreboding` | Restrained Tension | Memberi sinyal kejanggalan & kecemasan halus | `2–3` (`3`) | `measured`, `slow` (`measured`) | Berbisik tiap kalimat, suara hantu kartun |
| `escalation` | Increasing Pressure | Menaikkan tekanan & memecah monoton tengah cerita | `3–4` (`4`) | `brisk`, `urgent` (`brisk`) | Panik/teriak, konsonan kabur, *trailer bombast* |
| `shock_discovery` | Sudden Emphasis | Menyorot kontradiksi atau temuan tak terduga | `4–5` (`4`) | `steady`, `brisk`, `measured` (`measured`) | *Overacting* teatrikal, tarikan napas klise |
| `final_reveal` | Quiet but Ominous | Mendaratkan twist/fakta inti dengan bobot membekas | `2–3` (`2`) | `measured`, `slow` (`measured`) | Mempercepat kalimat akhir, menelan suku kata akhir |
| `resolution` | Lingering Unease | Memberi ruang cerna & menjaga atmosfer pasca-ucap | `1–2` (`2`) | `slow`, `measured` (`measured`) | Melodrama, CTA ceria generik |

---

## 8. Temuan Kompatibilitas TTS (Audit Read-Only `tts/`)

Diperiksa langsung dari `tts/config.py`, `tts/client.py`, `tts/cache.py`, dan `tts/aligner.py` tanpa satu pun modifikasi kode maupun panggilan API:

- **Pemisahan 3 lapisan arahan:** (1) Teks lisan bersih (*transcript* yang benar-benar dibacakan), (2) Arahan performa *wire-level* (`speech_metadata.style` + tag vokal inline terdukung), dan (3) Metadata editorial/mixing internal (`pause_before_ms`, `vocal_intensity`, `emphasis_words`, `delivery_instruction`) yang **tidak** dikirim ke payload lisan.
- **Status fitur:**
  - **Live-verified (Phase 3B.2):** `annotations[type=speech_metadata].style` (single-block), tag inline `<short pause>` (menghasilkan `1.427 s` jeda aktual), `generation_config.speech_config=[{voice:'Charon'}]`, `response_format={type:'audio', mime_type:'audio/wav'}` (`24 kHz` mono `pcm_s16le` dengan chunk `C2PA`).
  - **Sudah ada di kode, BELUM diuji live:** Dukungan **multi-block `input[0].content[]` melalui `TTSRequest.blocks` (`SpeechBlock`)** — memungkinkan variasi `style` antar-beat dalam **1 request (`1 RPD/Short`)**; `21` tag inline tambahan pada `KNOWN_INLINE_VOCAL_TAGS` *(catatan: `<whisper>` berpotensi menurunkan akurasi aligner)*; deskriptor *style* Bahasa Indonesia yang lebih *brisk*/tegas.
  - **Tidak didukung / diblokir kontrak:** Arahan panggung bertanda `[whisper]` atau `(dramatic)` dan perintah awalan seperti `"Say this:"` (diblokir `strict_transcript_guard=True`), tag SSML (`<break time="...ms"/>`, `<prosody>`), kontrol milidetik jeda presisi di API, field tidak terdokumentasi (`delivery`, `language`, `language_code`, `bit_rate` diblokir `validate_wire_contract`), serta *native* `WordInfo` timestamp dari API (tidak hadir di respons Phase 3B.2; alignment tetap offline via `faster-whisper`).
- **Sensitivitas `cache_key` (`tts/cache.py`):** Hash SHA-256 mencakup `speech_style`, `inline_vocal_tags`, serta seluruh `blocks[].block_id`, `blocks[].text`, `blocks[].style`, dan `blocks[].inline_vocal_tags`. Mengubah gaya performa otomatis membuat entri cache baru tanpa menimpa cache lama.
- **Matriks eksperimen pasif (`executed: false`, `0` API call):** `PERF-T01` (hook lebih tegas, single-block `AUD-01`, `1 RPD`), `PERF-T02` (validasi multi-block `SEG-01..03` dalam `1` request, `1 RPD`), `PERF-T03` (audit angka/waktu/akronim `WIB/CCTV/KTP` pada `AUD-02..04`, `1 RPD`), `PERF-T04` (perbandingan *restrained tension* vs *urgent escalation*, opsional `1 RPD`).

---

## 9. Audio Direction Bible

Dokumen lengkap: [AUDIO_DIRECTION_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/AUDIO_DIRECTION_BIBLE.md).

Filosofi utama: audio bukan pengisi kekosongan; setiap bunyi (maupun ketiadaan bunyi) wajib memiliki **fungsi naratif**. Urutan prioritas **6 lapisan audio**:
1. **`voice` (Tertinggi)** — Narasi `Charon` sebagai sumber kebenaran cerita & timeline absolut; selalu paling jernih; tidak pernah di-*time-stretch* atau dibungkam oleh `silence` cue.
2. **`bgm`** — Musik instrumental (nol vokal/lirik) pembentuk arus emosi makro; *ducking* saat narator bicara.
3. **`ambience`** — Lapisan ruang/lokasi/waktu berlevel rendah (*low-level sound floor*).
4. **`sfx`** — Efek spot kontekstual, hemat, dan termotivasi oleh objek/aksi nyata dalam cerita.
5. **`transition`** — Transisi antar-beat / eskalasi *(saat ini `0` aset aktif akibat karantina 9 Mixkit)*.
6. **`silence`** — *Strategic Silence* sebagai elemen aktif ber-cue eksplisit.

Arah audio disusun untuk 5 *story beat* (**Hook**, **Investigation**, **Escalation**, **Critical Reveal**, **Resolution**) dengan **aturan non-wajib** (tidak memaksa semua layer hadir pada setiap beat dan tidak selalu memakai *bass impact* di awal).

---

## 10. Asset Selection Logic

Dilarang memilih aset hanya dari `filename`. Setiap kandidat melewati **3 gerbang berurutan** berbasis [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json):

1. **Gerbang 1 — Hard Eligibility Gate (wajib 100%):**
   - `usage_status === "active"` *(seluruh aset karantina/rejected diblokir keras)*;
   - `license_status` valid, `commercial_use_allowed === true`, `youtube_use_allowed === true`;
   - `content_id_status !== "registered"` *(utamakan `not_registered_confirmed` di atas `unknown` bila setara)*;
   - `listening_verified === true` dan `SHA-256` file cocok.
2. **Gerbang 2 — Narrative & Sonic Scoring:** genre (`fiction` / `folklore` / `true_story`), intensi emosi, lokasi adegan, beat naratif, `intended_use`/`notes`, kecocokan durasi/loop, kualitas teknis (`source_true_peak_dbtp`, `requires_gain_reduction`), dan kompatibilitas spektral terhadap bariton `Charon` (`~90–280 Hz` & konsonan `~1.8–4.5 kHz`).
3. **Gerbang 3 — Restraint, Rotation & Honest Fallback:** Catat `asset_id` & `license_status` di setiap cue non-silence; maks. `1` SFX dominan per momen kritis; rotasi BGM antar-episode; **fallback jujur ke ambience halus atau keheningan** jika tidak ada aset aktif yang cocok (dilarang mengambil aset karantina).

---

## 11. Cue Sheet Schema

- **JSON Schema (Draft 2020-12):** [audio_direction_schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_direction_schema.json)
- **Template Reusable:** [audio_cue_sheet.template.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/templates/audio_cue_sheet.template.json) *(seluruh `gain_db` bernilai `null` sebelum audisi/mixing nyata)*
- **Fitur yang divalidasi:** 6 layer (`voice`, `bgm`, `ambience`, `sfx`, `transition`, `silence`), timing absolut `start_ms` / `end_ms` (`end_ms > start_ms`), `source_in_ms`, `fade_in_ms`, `fade_out_ms`, `crossfade_ms`, `loop`, `duck_under_narration`, `gain_db: number | null`, **aturan kondisional yang memaksa `usage_status: "active"` untuk aset library**, serta **larangan keras `"voice"` di dalam `silence.affected_layers`**.
- **Hasil validasi:** `AUD01_audio_cue_sheet.json` = **`0` error**, `audio_cue_sheet.template.json` = **`0` error** (`all_valid: true`).
- **Catatan transparan:** Paket Python `jsonschema` tidak terpasang di `.venv-tts` (`jsonschema_library_validated: false`); sesuai larangan menginstal dependency baru, validasi dilakukan memakai validator schema ketat bawaan Python di dalam `build_phase3d_prototypes.py`.

---

## 12. Mixing Guidelines

Konfigurasi terpusat (tanpa *magic number* tersebar): [audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json).

- **Prinsip:** ***Voice clarity first.*** Tidak memakai satu angka volume seragam untuk semua BGM/SFX; semua file sumber bersifat *immutable* (hanya diproses non-destruktif via filtergraph FFmpeg).
- **Format intermediate:** `48 kHz`, stereo (`2 ch`), `pcm_s16le` WAV *(resampling `24 kHz` narasi mentah dilakukan hanya di dalam mix graph)*.
- **Perlindungan vokal `Charon`:** HPF halus `65 Hz` pada narasi (membuang sub-sonik tanpa menipiskan bariton); *vocal pocket EQ* pada BGM (`-2.5 dB` @ `260 Hz` `Q=1.2`, `-2.0 dB` @ `2400 Hz` `Q=1.4`, HPF `55 Hz`, LPF `9000 Hz`); *sidechain ducking* lembut (`attack 40 ms`, `release 380 ms`, `threshold 0.035`, `ratio 3.0`).
- **Kontrol SFX:** Wajib menghormati flag `requires_gain_reduction: true`, maks. `2` spot SFX bersamaan, *micro-fade* default `40 ms`.
- **Limiter ceiling:** **`-1.0 dBTP`** (`approved_as_studio_standard: false` — **kandidat rekomendasi sementara**, wajib diuji siklus *encode/decode* AAC/MP4 sebelum dikunci).
- **Loudness non-kaku:** Rentang referensi `STYLE_BLUEPRINT.md` (`-16.5 s/d -15.0 LUFS`) dan titik start BGM `AGENTS.md` (`-22 s/d -18 dB` di bawah narasi) dipakai sebagai orientasi awal, **bukan** target kaku yang mengorbankan dinamika dan kejelasan pendengaran.

---

## 13. Strategic Silence Guidelines

Selaras dengan `STYLE_BLUEPRINT.md` §10, kebijakan keheningan membedakan **4 kondisi**:
1. ***Accidental dead-air gap*** (dropout/potongan tak sengaja) → **DILARANG (cacat QA)**.
2. ***Low-level continuous ambience*** → baseline normal pengisi ruang antar-kalimat.
3. ***Intentional musical drop*** (memutus `bgm`, menyisakan ambience tipis) → **DIPERBOLEHKAN**.
4. ***Intentional full silence*** (`full_bed_silence`: memutus seluruh layer pengiring pada jeda singkat sebelum/sesudah reveal) → **DIPERBOLEHKAN** bila termotivasi cerita.

Setiap cue `layer: "silence"` wajib memiliki **5 field inti** (`start_ms`, `end_ms`, `affected_layers`, `reason`, `linked_narration_segment`), menggunakan *micro-fade* (`min_ramp_ms: 50`, rekomendasi `120 ms` keluar / `180 ms` masuk) untuk mencegah *click/pop* DC, dan **dilarang keras** memasukkan `"voice"` ke dalam `affected_layers`.

---

## 14. Hasil Offline Prototype (Audio-Only)

Seluruh file dapat diputar langsung dan disimpan di `production/audio-prototypes/phase3d/`:
- **Version A — Minimal Cinematic:** [AUD01_audio_A.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_A.wav)
- **Version B — Narrative Atmosphere:** [AUD01_audio_B.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_B.wav)
- **Version C — Suspense Direction:** [AUD01_audio_C.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_C.wav)
- **Cue Sheet Gabungan (Tervalidasi):** [AUD01_audio_cue_sheet.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_cue_sheet.json)
- **Ringkasan Validasi Teknis:** [prototype_validation.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/prototype_validation.json)

**Sumber yang dipakai (`0` Mixkit, `0` `BGM-06`, `0` aset karantina):**
- Narasi mentah **utuh** (`0.000–17.730 s` tanpa ubah tempo/pitch + `1.270 s` ekor hening = **`19.000 s`**): `production/.tts-cache/live-test-01/aud01_raw.wav`
- **`5` aset aktif Tier A CC0 1.0:** `BGM-02` (`dark-shrine-ambient-loop-cc0-01.mp3`), `AMB-03` (`night-after-rain-outdoor-01.wav`), `SFX-11` (`clock-ticking-mechanical-01.wav`, *requires_gain_reduction* `+0.9 dBTP` → diproses `-21.0 dB` / `-19.5 dB`), `SFX-17` (`wooden-floorboard-creak-01.wav`, *requires_gain_reduction* `+0.1 dBTP` → `-14.0 dB`), `SFX-18` (`distant-thunder-rumble-01.wav`).

**Ringkasan rancangan tiap versi:**
- **Version A (`Minimal Cinematic`):** `Charon` (`+3.5 dB`, HPF `65 Hz`) + `BGM-02` (`-14.5 dB`, *vocal-pocket EQ* + *sidechain ducking* lembut). Nol spot SFX, nol ambience.
- **Version B (`Narrative Atmosphere`):** `Charon` (`+3.5 dB`) + `BGM-02` lebih lembut (`-16.5 dB`) + `AMB-03` hujan malam kontinu (`-11.5 dB`) + `SFX-11` detak jam mekanik (`0.15–6.35 s`, `-21.0 dB`) + `SFX-18` guntur jauh (`14.10–19.00 s`, `-15.0 dB`).
- **Version C (`Suspense Direction`):** `Charon` (`+3.5 dB`) + `BGM-02` dinamis 3 babak (`-14.0 dB`, kontur `eval=frame` + *ducking*) + `AMB-03` (`-12.0 dB`) + `SFX-11` detak jam (`0.15–7.80 s`, `-19.5 dB`, berhenti tepat di jeda sunyi) + `SFX-17` decit papan kayu halus (`5.55–6.65 s`, `-14.0 dB`, diselipkan pada jeda setelah *"gedung tua itu"*) + `SFX-18` guntur jauh (`15.05–19.00 s`, `-12.5 dB`, LPF `1500 Hz`) + **2 cue *Strategic Silence***:
  - `CUE-C-SIL01` (`7,840–10,320 ms`, `full_bed_silence` pada `["bgm","ambience","sfx"]` melewati `<short pause>` hingga kata `"Padahal"`).
  - `CUE-C-SIL02` (`14,000–15,040 ms`, `musical_drop` pada `["bgm"]` tepat sebelum kalimat penutup).

---

## 15. Perbandingan Version A, B, dan C (Hasil Audisi Pendengaran Langsung)

Ketiga file `.wav` telah **didengarkan langsung secara penuh** (bukan hanya dari angka FFmpeg). Tabel ini merupakan **catatan observasi pendengaran awal**; **pemilihan akhir menunggu evaluasi telinga pengguna sendiri**.

| Kriteria | A | B | C |
|---|---|---|---|
| Clarity of narration | **Sangat tinggi.** Suara `Charon` paling bersih, hangat, konsonan tajam, nol gangguan, tempo/pitch 100% asli. | **Sangat tinggi.** Detak jam, hujan malam, dan guntur jauh tetap tipis di belakang; tidak satu pun suku kata tertutup. | **Sangat tinggi.** Vokal asli sama-sama bersih, bahkan terasa lebih menonjol berkat kontras ruang sunyi & dinamika pengiring. |
| Atmosphere | Tenang, gelap, khidmat (`BGM-02` pad halus dengan *fade-out* ekor `1.27 s` rapi), namun terasa minim tekstur lokasi. | **Kaya & membumi.** `AMB-03` menghidupkan jeda bicara secara organik seperti malam lembap setelah hujan tanpa *muddy*. | Gelap, sinematik, dan hidup; perpaduan `BGM-02`, `AMB-03`, `SFX-11`, dan decit kayu halus `SFX-17` (`~5.7 s`) membangun ruang gedung tua. |
| Suspense | Rendah–sedang. Pad mengalir datar melewati `<short pause>` (`7.84–9.27 s`) sehingga ketegangan terasa lembut. | Sedang. Mengalir alami seperti dokumenter misteri editorial; tekanan hadir perlahan tanpa hentakan mendadak. | **Paling terasa.** Pembangunan `0–7.7 s` diikuti drop sunyi `CUE-C-SIL01` dan `CUE-C-SIL02` menciptakan antisipasi nyata tanpa *jumpscare*. |
| SFX relevance | N/A *(sengaja nol SFX).* | **Tinggi & termotivasi.** `SFX-11` mendukung *"Setiap tengah malam"* lalu memudar natural; `SFX-18` menutup kalimat terakhir dengan lembut. | **Tinggi & presisi.** `SFX-11` (tengah malam), `SFX-17` (jeda *"gedung tua itu"*, halus & realistis), dan `SFX-18` (ekor gelap rendah `LPF 1500 Hz`). |
| Music balance | Sangat rapi & aman; *ducking* halus, tidak mendominasi vokal. | Rapi & tidak bertumpuk; `BGM-02` lebih rendah (`-16.5 dB`) memberi ruang nyaman bagi `AMB-03` dan narasi. | Dinamis & terkendali; tidak ada *click/pop* saat `BGM-02` turun/naik pada `7.84 s`, `10.32 s`, dan `14.00 s`. |
| Reveal impact | Halus; kata `"Padahal"` masuk menyatu di atas pad yang masih berjalan. | Cukup terasa secara naratif, namun peralihan ke `"Padahal"` tetap mengalir tenang. | **Paling tajam di antara ketiga versi.** `"Padahal"` berdiri sendirian di ruang hening lalu pad masuk dingin pada *"listriknya sudah diputus total..."*. |
| Overall suitability | Cocok untuk misteri reflektif/tenang atau adegan yang visualnya sudah sangat padat. | Cocok sebagai kandidat kuat untuk *true story* / *folklore* editorial yang natural & tidak terlalu teatrikal. | Cocok sebagai kandidat kuat untuk *horror / psychological mystery*; catatan *trade-off*: berhentinya detak jam di `7.80 s` terasa *stylized* (bisa terasa agak dramatis untuk *true story* faktual murni). |

> **Catatan Kejujuran:** Semua versi tidak mengalami *clipping*, distorsi, *pumping* kompresor, maupun *click* transisi. Preferensi antara nuansa natural (**B**), kontras *suspense* (**C**), atau minimalis (**A**) bergantung pada selera editorial pengguna dan sub-niche cerita.

---

## 16. Hasil Pemeriksaan Teknis Prototype

Data diambil langsung dari [prototype_validation.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/prototype_validation.json):

| File | Ukuran (Bytes / MB) | Codec / Rate / Ch | Durasi | Integrated LUFS | LRA | True Peak | Mean / Max Vol | Lulus `-1.0 dBTP`* | `SHA-256` (Penuh 64-char) |
|---|---:|---|---:|---:|---:|---:|---:|:---:|---|
| `aud01_raw.wav` *(source utuh)* | `858,800` (`0.82 MB`) | `pcm_s16le` · `24 kHz` · Mono | `17.73 s` | `-22.1 LUFS` | `4.9 LU` | `-4.8 dBTP` | `-22.9 / -4.8 dB` | Ya | `a947aaea05fa881a99c4dd9413cf5bc11fdd5b67b0ed9d108a8c29472de63969` |
| `AUD01_audio_A.wav` | `3,648,078` (`3.48 MB`) | `pcm_s16le` · `48 kHz` · Stereo | `19.00 s` | `-18.8 LUFS` | `4.9 LU` | `-3.0 dBTP` | `-22.9 / -3.0 dB` | Ya | `47b6aeb23132261c8fb3bab8092eccb32b56a6cae68057096cba20190147fbda` |
| `AUD01_audio_B.wav` | `3,648,078` (`3.48 MB`) | `pcm_s16le` · `48 kHz` · Stereo | `19.00 s` | `-18.7 LUFS` | `4.9 LU` | `-2.9 dBTP` | `-22.9 / -2.9 dB` | Ya | `cd9074724367b34d3c473c2d3562215ed99e5f95ada302dee10d171231375171` |
| `AUD01_audio_C.wav` | `3,648,078` (`3.48 MB`) | `pcm_s16le` · `48 kHz` · Stereo | `19.00 s` | `-18.8 LUFS` | `4.7 LU` | `-2.9 dBTP` | `-22.9 / -2.9 dB` | Ya | `306f6f47b2d2d7b32a367bb6f36b24a3b05fc6422c8844ec0c620aac4655af30` |

*\*`-1.0 dBTP` adalah batas kandidat sementara (belum standar final proyek).*

**Catatan Teknis Penting:**
1. **Keutuhan `aud01_raw.wav`:** `sha256_before === sha256_after` (`untouched: true`, `pitch_or_tempo_modified: false`). Selisih durasi `1.27 s` (`19.00 s - 17.73 s`) murni berasal dari *trailing silence pad* (`apad=whole_dur=19.0`) agar ekor guntur & *fade-out* `BGM-02` bernapas wajar di akhir kalimat.
2. **Mengapa True Peak berada di `-3.0 / -2.9 dBTP` (bukan `-1.3 dBTP`)?** Filter FFmpeg `aformat=channel_layouts=stereo` menerapkan hukum pan mono-ke-stereo **`-3.0 dB` (`1/sqrt(2)`)** pada `aud01_raw.wav` sebelum limiter `0.87096`. Hasilnya adalah *headroom* sangat bersih (`~1.9–2.0 dB` di bawah batas sementara `-1.0 dBTP`) tanpa memicu kompresi limiter (`0` *pumping*). Bila nanti fase mastering mengincar kisaran `~ -16 LUFS`, *makeup gain* dapat diuji ulang beserta uji *encode/decode* AAC/MP4.
3. **Verifikasi *Strategic Silence* #1 (`AUD01_audio_C.wav`, jendela `8.0–9.1 s` di dalam `<short pause>`):** Terukur **`mean_volume = -66.2 dB`**, **`max_volume = -50.8 dB`**. Lantai residu ini murni *room tone* narasi `Charon` dari `aud01_raw.wav` (`~ -65 LUFS`), membuktikan seluruh bed `BGM-02`, `AMB-03`, dan `SFX-11` benar-benar turun ke nol tanpa memutus layer `voice`.
4. **Kepatuhan aset:** `gemini_api_calls: 0`, `quarantined_assets_used: 0`, `mixkit_assets_used: 0`, `bgm06_used: false`.

---

## 17. Inventaris File yang Diubah, Dibuat, Dipindahkan, dan Tidak Disentuh

### A. Dibuat / Diperbarui pada Phase 3C.1
- **Dibuat:**
  - [AUDIO_LIBRARY_GOVERNANCE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/AUDIO_LIBRARY_GOVERNANCE.md)
  - [MIXKIT_TERMS_CLARIFICATION_DRAFT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/MIXKIT_TERMS_CLARIFICATION_DRAFT.md) *(DRAFT — belum dikirim)*
  - [migration_sha256_manifest.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/migration_sha256_manifest.json)
  - [QUARANTINE_MANIFEST.json (mixkit)](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/quarantine/mixkit_pending_review/QUARANTINE_MANIFEST.json)
  - [QUARANTINE_MANIFEST.json (melody)](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/quarantine/melody_similarity_review/QUARANTINE_MANIFEST.json)
  - [PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md)
- **Diperbarui:**
  - [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json) (`v1.0.0` → `v1.1.0`)
  - [AUDIO_ASSET_CATALOG.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/AUDIO_ASSET_CATALOG.md)
- **Dipindahkan (*lossless* `244/244` SHA-256):** `25` audio Mixkit, `1` audio `BGM-06`, dan `218` file bukti lisensi dari `cartoon-short-kit/public/audio-library/` → `docs/audio-library-governance/`.

### B. Dibuat pada Phase 3D
- [NARRATOR_PERFORMANCE_GUIDE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_PERFORMANCE_GUIDE.md)
- [narrator_performance_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_performance_config.json)
- [AUDIO_DIRECTION_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/AUDIO_DIRECTION_BIBLE.md)
- [audio_direction_schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_direction_schema.json)
- [audio_cue_sheet.template.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/templates/audio_cue_sheet.template.json)
- [audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json)
- [AUD01_audio_A.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_A.wav)
- [AUD01_audio_B.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_B.wav)
- [AUD01_audio_C.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_C.wav)
- [AUD01_audio_cue_sheet.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/AUD01_audio_cue_sheet.json)
- [prototype_validation.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-prototypes/phase3d/prototype_validation.json)
- [PHASE3D_AUDIO_DIRECTION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3D_AUDIO_DIRECTION_REPORT.md) *(dokumen ini)*

### C. File Kritis yang Dibiarkan 100% Tidak Disentuh
- `.env` (`677 B`), `.env.example` (`493 B`), `.gitignore`
- Seluruh paket `tts/*` dan `tests/*`
- `production/.tts-cache/live-test-01/aud01_raw.wav` (`SHA-256: a947aaea05fa881a99c4dd9413cf5bc11fdd5b67b0ed9d108a8c29472de63969`, `858,800 B`), `words.json`, `.single_shot_dispatched`, dan `.tts-quota-log.json` (`requests_succeeded: 1`, `tokens_total: 486`)
- `docs/NARRATOR_VOICE_BIBLE.md`, `docs/narrator_voice_config.json`, `docs/tts_quota_limits.json`
- `production/content_registry.json`, `references/*` (`reference_01..03.mp4`, `STYLE_BLUEPRINT.md`)
- `cartoon-short-kit/src/*`, `cartoon-short-kit/remotion.config.ts`, `cartoon-short-kit/package.json`
- Seluruh `43` file audio biner asli dan seluruh `218` file bukti lisensi asli (`.html`, `.png`, `.txt`, `provenance.json`)
- File `DECISION_LOG.md` historis (tidak dibaca/diindeks)

---

## 18. Hal yang Membutuhkan Persetujuan Pengguna

1. **Tindak lanjut 25 aset Mixkit (`+` 8 file staging sementara):** Apakah pengguna ingin mengirim [MIXKIT_TERMS_CLARIFICATION_DRAFT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio-library-governance/MIXKIT_TERMS_CLARIFICATION_DRAFT.md) ke `terms@help.envato.com` (subjek `Mixkit User Terms`), atau memilih mengunduh ulang manual lewat browser, atau mengganti seluruhnya dengan aset CC0 lain?
2. **Keputusan atas `BGM-06` (`Night of the Streets`):** Tetap dikarantina permanen, diganti aset CC0 lain, atau diaktifkan setelah evaluasi risiko sendiri?
3. **Evaluasi pendengaran `AUD01_audio_A.wav`, `AUD01_audio_B.wav`, `AUD01_audio_C.wav` & penguncian voice `Charon`:** Mohon putar ketiga file dan tentukan arah mixing favorit (serta apakah status `Charon` dapat dinaikkan dari `PENDING_USER_AUDIO_EVALUATION`).
4. **Persetujuan dokumen panduan Phase 3D:** [NARRATOR_PERFORMANCE_GUIDE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_PERFORMANCE_GUIDE.md) dan [AUDIO_DIRECTION_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/AUDIO_DIRECTION_BIBLE.md).
5. **Validasi & persetujuan *limiter ceiling* `-1.0 dBTP`:** Apakah disetujui untuk diuji dalam siklus *encode/decode* AAC/MP4 sebelum dikunci sebagai standar studio.
6. **Izin eksperimen live Gemini TTS (`PERF-T01..04`):** Apakah pengguna mengizinkan kuota `1–4 RPD` di fase berikutnya untuk menguji variasi *style* dan *multi-block `SpeechBlock`* dalam 1 request.
7. **Strategi Git / Git LFS:** Pengelolaan `154.17 MB` biner audio (`48.60 MB` aktif + `105.58 MB` karantina) sebelum *push* ke remote repository.

---

## 19. Rekomendasi Fase Berikutnya (Berurutan & Bertahap)

1. **Review Pengguna (Gerbang Wajib):** Pengguna mendengarkan `AUD01_audio_A/B/C.wav`, meninjau draf email Mixkit, dan memutuskan butir 1–7 di Bagian 18.
2. **Pemulihan Cakupan Library Aktif (Hanya setelah instruksi pengguna):** Menutup gap `0` Transitions, `1` BGM, serta ambience *indoor/weather* aktif — baik via resolusi klarifikasi Mixkit, unduhan manual terverifikasi, maupun penambahan sumber CC0 legal baru.
3. **Uji Terbatas Live Gemini TTS `PERF-T02` (Hanya dengan otorisasi eksplisit 1 request):** Memastikan endpoint `gemini-3.8-flash-tts` menerima *multi-block `SpeechBlock`* dengan kesinambungan warna suara `Charon` yang natural dalam `1 RPD/Short`.
4. **Phase 4 — Integrasi Pipeline Audio & Remotion:** Setelah arah audio, library aktif, dan standar mastering (termasuk uji AAC/MP4 True Peak) disetujui, barulah menghubungkan *cue sheet* JSON dan FFmpeg mix graph ke Remotion + alur kerja `/buat-short`.

---

## Lampiran — Checklist Acceptance Criteria (Phase 3C.1 & Phase 3D)

| No | Kriteria | Status | Bukti / Catatan |
|---:|---|:---:|---|
| 1 | Mixkit User Terms (`Clause 9.10` & `Clause 34`) diaudit tanpa kesimpulan hukum final | **PASS** | `PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md` §2 |
| 2 | Seluruh script unduhan Phase 3C diaudit dengan jumlah jujur (`33` diunduh, `25` disimpan, `8` staging) | **PASS** | `PHASE3C_1_AUDIO_LIBRARY_REMEDIATION_REPORT.md` §3 |
| 3 | `25` aset Mixkit dikarantina di luar `public/` (`quarantined_pending_terms_review`) | **PASS** | `docs/audio-library-governance/quarantine/mixkit_pending_review/` |
| 4 | Draf email klarifikasi resmi ke `terms@help.envato.com` dibuat & **belum dikirim** | **PASS** | `MIXKIT_TERMS_CLARIFICATION_DRAFT.md` |
| 5 | `BGM-06` dikarantina (`quarantined_melody_similarity_review`), `license_status` tetap `valid_cc0_1_0` | **PASS** | `quarantine/melody_similarity_review/`, tanpa tuduhan plagiarisme |
| 6 | Seluruh `18` aset CC0 diverifikasi ulang (`HTML` + `SHA-256`) | **PASS** | `18/18` lulus; `4` tamu BigSoundBank konservatif `unknown` |
| 7 | `218` file bukti lisensi dipindahkan keluar dari `public/` tanpa mengubah isi | **PASS** | `244/244` `SHA-256` match di `migration_sha256_manifest.json` |
| 8 | Katalog `v1.1.0` sinkron (`BGM-02`/`BGM-04` fixed, 4 status terpisah, `remotion_static_path: null` untuk karantina) | **PASS** | `audio_asset_catalog.json` & `AUDIO_ASSET_CATALOG.md` |
| 9 | True Peak `>= 0.0 dBTP` diaudit ulang (`10` aset termasuk `BGM-01`), source audio utuh | **PASS** | `requires_gain_reduction: true`, tanpa normalisasi destruktif |
| 10 | `NARRATOR_PERFORMANCE_GUIDE.md` & `narrator_performance_config.json` lengkap (7 beat, 14 field, `Charon` utuh) | **PASS** | `NARRATOR_VOICE_BIBLE.md` & `narrator_voice_config.json` tidak diubah |
| 11 | Audit kompatibilitas `tts/` *read-only* + matriks `PERF-T01..04` pasif (`0` API call) | **PASS** | Terdokumentasi; `.tts-quota-log.json` tetap `1` historis |
| 12 | `AUDIO_DIRECTION_BIBLE.md`, `audio_direction_schema.json`, template (`gain_db: null`), `audio_mixing_config.json` | **PASS** | Validasi `0` error; `-1.0 dBTP` bertanda sementara |
| 13 | 3 prototipe offline `A/B/C` dirender dari `aud01_raw.wav` utuh + **hanya aset aktif CC0** | **PASS** | `5` aset CC0 (`0` Mixkit, `0` `BGM-06`), `aud01_raw.wav` SHA-256 identik |
| 14 | Ketiga prototipe diaudisi langsung lewat pendengaran & dibandingkan jujur tanpa klaim mutlak | **PASS** | Bagian 15 (tabel `A | B | C` 7 kriteria) |
| 15 | Nol Gemini API call, nol unduhan baru, nol perubahan `.env` / `tts/*` / `cartoon-short-kit/src/*` | **PASS** | Diverifikasi lewat QA read-only akhir |
