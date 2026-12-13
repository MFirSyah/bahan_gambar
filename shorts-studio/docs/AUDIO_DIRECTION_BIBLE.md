# Cinematic Audio Direction Bible

- **Versi:** `1.0.0` (`DRAFT FOR USER REVIEW — PHASE 3D`, `2026-12-06`)
- **Schema Validasi:** [audio_direction_schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_direction_schema.json)
- **Template Cue Sheet:** [audio_cue_sheet.template.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/templates/audio_cue_sheet.template.json)
- **Konfigurasi Mixing Terpusat:** [audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json)
- **Sumber Metadata Aset:** [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json) (`v1.1.0`)
- **Identitas Audio Channel:** **Cinematic Mystery Narrator** *(narator tunggal `Charon`, POV orang ketiga, visual `Moody Editorial 2D-on-3D`)*

---

## 1. Filosofi & Hierarki Enam Lapisan Audio

Audio **bukan** pengisi kekosongan. Setiap bunyi — maupun ketiadaan bunyi — wajib memiliki **fungsi naratif yang jelas**.

| Prioritas | Layer (`layer`) | Peran Utama | Aturan Dasar |
|---:|---|---|---|
| **1 (Tertinggi)** | `voice` *(Narration)* | Sumber kebenaran cerita & timeline absolut (`narration.wav` / `words.json`) | Wajib paling jernih setiap saat; **dilarang** *time-stretch* / *pitch-shift*; jangan pernah dibungkam oleh `silence` cue saat bicara berlangsung. |
| **2** | `bgm` *(Background Music)* | Membentuk arus emosi & atmosfer makro cerita | Selalu instrumental (nol vokal/lirik); mundur saat narator bicara (*ducking*); boleh naik sedikit di jeda atau diputus total sebelum reveal. |
| **3** | `ambience` *(Environmental)* | Menancapkan lokasi, waktu (malam/hujan/indoor/luar), dan kontinuitas ruang | Halus & berkesinambungan (*low-level sound floor*); jangan menumpuk frekuensi dengan BGM. |
| **4** | `sfx` *(Contextual Spot SFX)* | Mempertegas objek, aksi fisik, atau detail spesifik dalam adegan | **Hemat & termotivasi:** hanya muncul saat ada kejadian/objek relevan pada cerita atau visual. |
| **5** | `transition` *(Cinematic Transitions)* | Mendukung perpindahan beat, *time-skip*, eskalasi, atau penekanan twist | Terkendali; jangan memakai *bass boom* di setiap cut. *(Catatan: `0` aset transition aktif selama 9 aset Mixkit dikarantina.)* |
| **6** | `silence` *(Strategic Silence)* | Membangun antisipasi, kejanggalan, dan bobot emosional pada reveal | Elemen aktif dengan cue eksplisit (`start_ms`, `end_ms`, `affected_layers`, `reason`). |

---

## 2. Audio Direction by Story Beat

> **Aturan non-wajib:** Tidak ada kewajiban memakai semua layer pada setiap beat, maupun memaksa kelima beat hadir di setiap cerita. Desain audio mengikuti struktur naskah aktual.

| Story Beat | Fungsi Audio | Kemungkinan Elemen | Catatan Disiplin |
|---|---|---|---|
| **Hook** | Menarik perhatian 0–4 detik pertama tanpa memekakkan telinga | Atmosfer misterius halus, satu SFX kontekstual adegan (mis. ketukan pintu / detak jam), *atau* opening impact singkat bila tersedia | **Jangan selalu memakai bass impact.** Biarkan kalimat pembuka `Charon` langsung terdengar jernih. |
| **Investigation** | Membangun rasa ingin tahu & kredibilitas editorial | Ambient bed rendah, subtle drone, `clock ticking` *hanya* jika ada unsur waktu/tengah malam, room tone lokasi, SFX kecil saat bukti ditemukan | Beri ruang frekuensi lebar untuk angka, tahun, nama tempat, dan fakta kunci. |
| **Escalation** | Meningkatkan tekanan secara bertahap & memecah monoton | BGM naik perlahan, pulse halus, `footsteps` saat relevan dengan aksi, *riser* menuju perubahan adegan, pergeseran ambience | **Jangan memasukkan semua elemen bersamaan**; bangun secara bertingkat (*staggered layering*). |
| **Critical Reveal** | Memaksimalkan dampak fakta/twist utama | Turunkan/putus BGM, sisipkan **strategic silence** singkat sebelum informasi kunci, satu SFX tepat *sesudah* atau *saat* detail terungkap | Keheningan `0.45–1.4 s` sering jauh lebih kuat daripada *jumpscare* keras. |
| **Resolution** | Melindungi beat akhir agar cerita terus terngiang | Low ambient bed, tekstur tonal gelap tipis, *fade-out* terkendali, ruang hening pendek sesudah kalimat terakhir | Jangan memotong ekor emosi dengan SFX ceria atau musik keras mendadak. |

---

## 3. Asset Selection Logic (Berbasis `audio_asset_catalog.json`)

Pemilihan aset **dilarang** hanya melihat `filename`. Setiap kandidat wajib dievaluasi melalui gerbang berikut secara berurutan:

### Gerbang 1 — Hard Eligibility Gate *(Wajib Lulus 100%)*
1. **`usage_status === "active"`** — aset `quarantined_pending_terms_review`, `quarantined_melody_similarity_review`, `needs_manual_review`, atau `rejected` **diblokir keras** dari prototype dan produksi.
2. **`license_status` valid & `commercial_use_allowed === true` & `youtube_use_allowed === true`**.
3. **`content_id_status !== "registered"`** *(prioritaskan `not_registered_confirmed` di atas `unknown` bila kualitas & kecocokan setara)*.
4. **`listening_verified === true`** dan file aktual lulus cek `SHA-256`.

### Gerbang 2 — Narrative & Sonic Scoring *(Kontekstual)*
- **Story genre** (`fiction`, `folklore`, `true_story`) & **emotional intention**.
- **Scene location** (`indoor`, `outdoor`, `abandoned`, `weather`, `night`).
- **Narrative beat** & **asset description / `intended_use` / `notes`**.
- **Duration & loop suitability** *(hindari loop pendek yang terasa repetitif pada durasi 60–80 s)*.
- **Technical quality** (`sample_rate`, `channels`, `codec`, `source_true_peak_dbtp`, `requires_gain_reduction`).
- **Spectral compatibility with `Charon`** *(hindari instrumen/tekstur ramai di fundamental bariton `~90–280 Hz` dan kejelasan konsonan `~1.8–4.5 kHz`)*.

### Gerbang 3 — Restraint & Rotation Rules
- **Catat `asset_id` dan `license_status`** pada setiap cue non-silence.
- **Batas kepadatan SFX:** jangan memakai SFX hanya karena tersedia; pilih maks. `1` SFX dominan per momen kritis.
- **Rotasi BGM antar-episode:** hindari memakai BGM yang sama berturut-turut *(catatan: selama hanya ada `1` BGM aktif `BGM-02` akibat karantina Mixkit/BGM-06, prioritaskan variasi layering ambience + silence dan selesaikan klarifikasi/pengadaan CC0 sebelum batch massal)*.
- **Fallback jujur:** jika tidak ada aset aktif yang cocok secara konteks, **gunakan ambience halus atau keheningan** — jangan memaksakan aset yang tidak relevan atau mengambil aset karantina.

---

## 4. Spesifikasi Audio Cue Sheet & Validasi Schema

Setiap episode / prototype menggunakan satu file JSON cue sheet yang **divalidasi** terhadap [audio_direction_schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_direction_schema.json) (JSON Schema Draft 2020-12).

### Field Wajib Tingkat Dokumen
- `story_id`, `audio_direction_version` (`"1.0"`), `catalog_version`, `mixing_profile_ref`, `fps` (`30`), `timeline_source` (referensi audio narasi & `sha256`), `narrator` (`voice`, `performance_guide`, `voice_status`), `cues[]`.

### Dukungan Fitur Cue
- **6 jenis layer:** `voice`, `bgm`, `ambience`, `sfx`, `transition`, `silence`.
- **Timing absolut (ms):** `start_ms`, `end_ms` (`end_ms > start_ms`), opsional `source_in_ms` untuk memotong segmen spesifik dari file WAV panjang tanpa mengubah file sumber.
- **Dinamika & amplop:**
  - `gain_db`: **`number | null`** — **WAJIB bernilai `null` pada tahap desain/template** sebelum audisi & mixing nyata! Dilarang mengarang angka gain sebelum diuji dengar.
  - `fade_in_ms`, `fade_out_ms`, `crossfade_ms` *(untuk sambungan antar-cue layer yang sama)*.
  - `loop` (`boolean`), `duck_under_narration` (`boolean`), opsional `duck_target_db` (`number | null`).
- **Provenance & legalitas (wajib untuk semua cue selain `silence`):**
  - `asset_id` (atau `"NARRATION_SOURCE"` untuk layer `voice`), `license_status`, `usage_status` (`"active"` dipaksa oleh schema untuk aset library!), `content_id_status`, `purpose`.
- **Strategic Silence (wajib khusus `layer: "silence"`):**
  - `start_ms`, `end_ms`, `affected_layers` (non-empty array dari `["bgm", "ambience", "sfx", "transition"]` — **`"voice"` DILARANG oleh schema!**), `reason`, `linked_narration_segment`.

---

## 5. Pedoman Mixing (*Voice Clarity First*)

Semua parameter mixing yang dapat diatur disimpan terpusat di [audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json), bukan tersebar sebagai *magic number* di berbagai file.

### Prinsip Utama
1. **Jangan memakai satu angka volume seragam** untuk seluruh BGM atau SFX — setiap aset memiliki *integrated LUFS*, kepadatan spektral, dan `source_true_peak_dbtp` berbeda.
2. **Lindungi register suara `Charon`:**
   - Terapkan *high-pass filter* halus pada narasi hanya untuk membuang gemuruh sub-sonik (`< ~65 Hz`), **bukan** menipiskan kehangatan bariton.
   - Potong sub-bass berlebihan & beri *gentle dip* di area kehadiran vokal (`~250–350 Hz` lumpur rendah dan `~1.5–3.5 kHz` bila perlu) pada BGM/ambience agar tidak bertabrakan dengan artikulasi `Charon`.
3. **Hindari penumpukan BGM + Ambience:** jika BGM sudah penuh di *low-mid*, pilih ambience yang lebih ringan/berudara (atau kurangi level ambience di bawah BGM).
4. **Kontrol transien SFX:** untuk `10` aset dengan `requires_gain_reduction: true` (`source_true_peak_dbtp >= 0.0 dBTP`), pastikan gain diturunkan **sebelum** bus penjumlahan dan jangan biarkan SFX mengagetkan penonton secara tidak disengaja.
5. **Jaga file sumber *immutable*:** seluruh pemrosesan dilakukan *non-destructive* melalui filtergraph FFmpeg menuju file output turunan.
6. **True Peak Limiter Ceiling (Sementara):** **`-1.0 dBTP`** adalah **kandidat rekomendasi sementara** untuk mencegah *clipping* pasca-encode (AAC/Opus/MP4). Belum menjadi standar final proyek sebelum pengujian siklus encode + decode.
7. **Target Loudness:** baseline panduan `STYLE_BLUEPRINT.md` berada di kisaran `~ -16.5 s/d -15.0 LUFS` untuk master Shorts penuh (dengan BGM awal `~18–22 dB` di bawah narasi sebagai titik start audisi `AGENTS.md` §7), namun **jangan** memaksakan angka loudness kaku tanpa pengujian pendengaran pada cerita aktual.

---

## 6. Strategic Silence sebagai Elemen Audio

Selaras dengan kebijakan keheningan `STYLE_BLUEPRINT.md` §10, bedakan 4 kondisi:
1. ***Accidental dead-air gap*** (dropout/potongan tak sengaja) → **DILARANG (cacat QA)**.
2. ***Low-level continuous ambience*** → baseline normal agar jeda antar-kalimat tidak kering.
3. ***Intentional musical drop*** (memutus BGM sambil menyisakan ambience tipis atau suara narator) → **DIPERBOLEHKAN**.
4. ***Intentional full silence*** (memutus seluruh layer pengiring pada jeda bicara singkat tepat sebelum/sesudah reveal) → **DIPERBOLEHKAN** bila termotivasi cerita.

### Contoh Pola Penggunaan yang Efektif
- **Pre-reveal vacuum:** BGM & ambience *fade-out* cepat (`80–180 ms`) tepat saat kalimat premis berakhir → hening pada jeda `<short pause>` → narator masuk sendiri untuk kalimat kontradiksi (`"Padahal..."`).
- **Realization drop:** Ambience menghilang saat tokoh menyadari kejanggalan, diikuti satu SFX halus *setelah* hening selesai.
- **Aftermath hold:** Narator menyelesaikan kalimat terakhir, biarkan hening `0.4–1.0 s` (atau gema sangat tipis) sebelum video berakhir.

### Aturan Penjaga
- **Dilarang** mematikan layer `voice` ketika narasi masih berlangsung.
- **Dilarang** memasang keheningan buatan di setiap kalimat hanya demi efek dramatis.
- Gunakan *micro-fade* (`>= 30–120 ms`) saat masuk/keluar `silence` cue agar tidak menimbulkan bunyi *click/pop* DC digital.
