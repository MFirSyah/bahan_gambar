# Narrator Voice Bible — Living History: Animated Worlds

> **Status:** `ACTIVE EDITORIAL DIRECTION (GeraiKita Forward-Only; Legacy Gemini Episodes Protected)`  
> **Provider Aktif Batch Baru:** **GeraiKita AI (`elevenlabs-tts`)** dengan pilihan eksplisit tingkat batch **`Laura` (`laura`)** atau **`Arnold` (`arnold`)** (`docs/geraikita_tts_config.json`).  
> **Proteksi Legacy:** Episode historis `ep001`–`ep011` tetap terkunci permanen pada audio Gemini 3.8 Flash TTS yang sudah ada dan tidak boleh diregenerasi atau ditimpa.

## 1. Prinsip Dasar Audio Narator
- **Mode Default:** **Single Narrator** (satu suara konsisten untuk seluruh video & seluruh episode dalam satu batch).
- **Sudut Pandang (POV):** Orang ketiga (*third-person living history storytelling*).
- **Tanpa Multi-Speaker Dialog:** Karakter tidak memiliki *voice identity* terpisah dalam workflow default. Kutipan singkat atau pikiran tokoh disampaikan oleh narator yang sama melalui intonasi, jeda, dan penekanan alami.
- **Provider & Integrasi (Dipertahankan):**
  - **Batch baru (aktif):** GeraiKita AI (`POST https://ai.geraikita.com/v1/audio/speech`, model `elevenlabs-tts`, pilihan eksplisit user `Laura` / `Arnold`, tanpa pemetaan kategori otomatis, tanpa default diam-diam, hanya kirim `model`, `voice`, `input`, `response_format: "mp3"`).
  - **Legacy (read-only):** Google Gemini Developer API (`gemini-3.8-flash-tts`) khusus mempertahankan arsip episode historis `ep001`–`ep011`.
- **Narration-first:** Dilarang melakukan time-stretch, speed-up/slow-down, atau pitch-shift pada audio narasi hasil TTS.

## 2. Identitas Suara Narator Utama (`narrator_main`)
- **Narrator ID:** `narrator_main`
- **Provider:** `google_gemini_developer_api_free_tier`
- **Model Aktif:** `[TBD — isi setelah verifikasi resmi & audition]`
- **Voice ID Resmi:** `[TBD — pilih dari daftar voice resmi yang benar-benar didukung API]`
- **Bahasa & Aksen:** Bahasa Indonesia natural (`id-ID`), artikulasi jelas, tanpa aksen kaku/robotik.
- **Timbre / Warna Suara:** `[TBD — contoh: warm baritone / resonant neutral mid-low, tenang namun berwibawa]`
- **Pitch Baseline:** `[TBD — natural sedang-rendah, tidak dibuat-buat]`
- **Artikulasi:** Konsonan jelas pada kata kunci/nama tempat/angka; akhiran kalimat tidak terputus mendadak.
- **Karakter Dasar:** Pencerita sinematik yang meyakinkan — mampu terdengar penasaran, tenang, dingin/tegang, reflektif, maupun penuh empati tanpa menjadi karikatur.

## 3. Aturan Context-Aware Voice Acting (AI Voice Director)
Identitas suara (`voice_id`) **tetap sama**. Perubahan nuansa dilakukan melalui **instruksi acting per blok narasi** yang disimpan terpisah di `voice_direction.json` (bukan ditulis mentah ke teks yang diucapkan bila format API memisahkannya).

| Variabel | Nilai Referensi *(verifikasi dukungan aktual model)* | Catatan Penggunaan |
| :--- | :--- | :--- |
| `emotion` | `curious`, `suspenseful`, `afraid`, `relieved`, `sad`, `excited`, `serious`, `eerie` | Sesuaikan dengan makna adegan, hindari stereotip kaku |
| `delivery` | `conversational`, `whispering`, `restrained`, `urgent`, `emphatic`, `calm`, `documentary` | `whispering` dipakai selektif agar artikulasi tetap terbaca aligner |
| `prosody` | `rising_tension`, `flat_ominous`, `measured_editorial`, `falling_reveal`, `punch_emphasis` | Tentukan kata kunci yang diberi penekanan (*emphasis*) |
| `pacing` | `slow`, `measured`, `normal`, `brisk` | Atur lewat naskah/jeda model; **dilarang** time-stretch WAV hasil render |
| `intensity` | `low`, `medium`, `high` | Jaga dinamika tetap natural dan tidak clipping |

### Panduan Ekspresi Narasi Sejarah (`Living History — Animated Worlds`)
Narasi harus terdengar seperti **pencerita sejarah yang hidup** — bukan pembaca artikel ensiklopedia yang datar dan bukan dramatisasi berlebihan di setiap kalimat. Variasikan intensitas, ritme kalimat, dan jeda secara alami mengikuti 5 spektrum suasana (mengacu pada `referensi_design_animasi_baru.png`):

1. **Tegas** (*narasi penting, hook pembuka, fakta kunci & angka tahun*): artikulasi jernih, ritme mantap, meyakinkan.
2. **Tenang** (*penjelasan konteks sejarah, latar peradaban, kehidupan sehari-hari*): hangat, mengalir, mudah dicerna, tanpa terburu-buru.
3. **Antusias** (*penemuan menarik, keunikan artefak, terobosan riset baru*): energi naik secukupnya, memicu rasa takjub tanpa terdengar seperti iklan.
4. **Sedih / Reflektif** (*momen emosional, kejatuhan kerajaan, nasib tokoh yang terlupakan*): tempo melambat wajar, jeda lembut, empatik.
5. **Misterius** (*teka-teki sejarah tersembunyi, artefak tak terjelaskan, perdebatan peneliti*): terkendali, memancing rasa ingin tahu tanpa berbisik terus-menerus.

### Panduan Per Niche
1. **Forgotten History (`forgotten_history`):** Buka dengan fakta atau paradoks sejarah yang memancing rasa ingin tahu (*tegas/antusias*), bangun dunia masa lalu dengan nada hangat-mengalir (*tenang*), tekankan detail bukti/artefak secara jernih, dan tutup dengan makna sejarah yang reflektif.
2. **History Revisited (`history_revisited`):** Sampaikan narasi lama secara jernih (*tenang/terukur*), beri jeda singkat sebelum membalikkan pemahaman lewat temuan/riset terbaru (*antusias/tegas*), dan artikulasikan perbedaan tahun peristiwa vs tahun penemuan/publikasi dengan tegas agar penonton tidak keliru memahami linimasa.
3. **Kompatibilitas Niche Legacy (`fiction`, `folklore`, `true_story`):** Tetap mengikuti arahan penyampaian masing-masing bila merevisi/melanjutkan batch terdahulu (termasuk penanda tradisi lisan pada `folklore` dan pemisahan fakta/dramatisasi pada `true_story`).

## 4. Catatan Pelafalan (Pronunciation Notes)
Tambahkan daftar istilah yang sering keliru dilafalkan setelah audition berjalan:
- **Singkatan Indonesia:** contoh `CCTV`, `WIB`, `KM`, `KTP` → uji apakah perlu spasi/penulisan fonetik di teks input TTS (sementara `words.json` tetap menyimpan ejaan baku untuk subtitle).
- **Kata Asing / Serapan:** contoh *footage*, *urban legend*, *blackout* → verifikasi pelafalan agar tidak terdengar janggal.
- **Angka & Tahun:** contoh `1987`, `03.17 WIB`, `14 km` → pastikan model membacanya natural dalam Bahasa Indonesia.
- **Nama Daerah / Tokoh:** catat panduan pelafalan per episode di `SCRIPT.md` dan `voice_direction.json`.

## 5. Protokol Voice Audition (Sebelum Produksi Batch Pertama)
1. Verifikasi dokumentasi resmi Gemini Developer API: nama model aktif, endpoint, format output audio (WAV/PCM), batas input/output, daftar `voice_id`, dan halaman Rate Limits Free Tier.
2. Siapkan 4 kalimat uji pendek Bahasa Indonesia dengan **satu teks standar** yang mencakup:
   - Sampel 1: Misterius / hook 0–3 detik (`curious` + `restrained`)
   - Sampel 2: Informatif / dokumenter angka & tahun (`serious` + `documentary`)
   - Sampel 3: Tegang / eskalasi horor (`suspenseful` + `whispering` terkontrol)
   - Sampel 4: Emosional / reflektif ending (`sad` atau `relieved` + `calm`)
3. Uji kandidat `voice_id` resmi dan hitung pemakaian kuota sebelum memanggil API.
4. User memilih **satu** `voice_id` pemenang dan menyetujui `docs/narrator_voice_config.json`.
5. Jangan mengganti `voice_id` atau model di tengah produksi rutin tanpa audition ulang & persetujuan user.
