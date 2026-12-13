# Narrator Performance Guide — Cinematic Mystery Narrator

- **Versi:** `1.0.0` (`DRAFT FOR USER REVIEW — PHASE 3D`, `2026-12-06`)
- **Konfigurasi Mesin:** [narrator_performance_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_performance_config.json)
- **Identitas Suara Tetap:** `Gemini 3.8 Flash TTS` (`v1beta`) — **`Charon`** *(single narrator, POV orang ketiga, Bahasa Indonesia `id-ID`)*
- **Catatan Non-Destruktif:** Dokumen ini adalah spesifikasi baru untuk direview user dan **tidak** menimpa [NARRATOR_VOICE_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md) maupun [narrator_voice_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json). Status final penguncian voice tetap mengikuti persetujuan eksplisit user.

---

## 1. Filosofi & Baseline `AUD-01`

**Prinsip utama:** *Jangan mengganti identitas suara Charon — buat cara penyampaian ceritanya lebih hidup, terarah, dan sinematik.*

### Temuan Baseline Aktual (`AUD-01` Live Test Phase 3B.2)
- **Kelebihan yang wajib dipertahankan:** Bariton pria dewasa, *low register*, hangat, tenang, berwibawa, artikulasi Bahasa Indonesia bersih (`26/26` exact ASR), nuansa misterius meyakinkan, `LRA = 4.9 LU`, `TPK = -4.8 dBFS`.
- **Gap dinamika yang diatasi oleh panduan ini:** Dengan satu blok `speech_metadata.style` tunggal (`calm, curious, measured, slightly eerie`), total durasi menjadi **`17.73 s`** untuk `26` kata (`1.47 kata/dtk` keseluruhan karena **`5.67 s` / `32.0%`** berupa 7 interval hening; laju artikulasi aktif sebenarnya sudah **`2.16 kata/dtk`**). Jika diputar kering tanpa musik/SFX atau dipakai datar untuk seluruh 70 detik Short, narasi terasa terlalu lambat dan kurang kontras antar-beat.

### Target Karakter: **Cinematic Mystery Narrator**
- Terdengar seperti **pencerita ulung** yang menahan rasa penasaran, menuntun penonton menemukan kejanggalan, membangun tekanan secara bertahap, lalu membiarkan fakta terakhir menggantung.
- **Tiga hal yang dilarang:**
  1. Selalu lambat/datar dari detik 0 hingga akhir.
  2. Selalu berbisik *(mengganggu kejernihan di speaker HP & menurunkan akurasi word aligner)*.
  3. Selalu berintensitas tinggi seperti trailer film aksi/horor murahan.

---

## 2. Narrator Emotional Performance Map (7 Story Beats)

> **Aturan fleksibilitas:** **Tidak setiap cerita wajib memakai ketujuh kategori ini secara berurutan.** Pilih hanya beat yang benar-benar ada dalam struktur naskah aktual.

| # | `story_beat` | Label | Tujuan Naratif | Rentang `vocal_intensity` (`1–5`) | `pace` Default | Ciri Performa | Yang Harus Dihindari |
|---:|---|---|---|:---:|---|---|---|
| 1 | `hook` | **Intriguing and Assertive** | Menarik perhatian 0–4 detik pertama, memicu pertanyaan, menghentikan *scroll* | `3` *(ops. `3–4`)* | `steady` / `brisk` | Lebih tegas, tempo hidup, artikulasi tajam, tekan kata kunci paradoks/anomali | Berteriak, terlalu cepat terburu-buru, mendramatisasi setiap kata |
| 2 | `mystery_investigation` | **Controlled Curiosity** | Mengajak penonton menelusuri bukti, menanam detail penting & rasa janggal | `2` *(ops. `2–3`)* | `steady` / `measured` | Tenang, kredibel, sedikit penasaran, jeda singkat sebelum detail ganjil | Datar seperti membaca berita kaku atau terlalu lambat mengantuk |
| 3 | `unease_foreboding` | **Restrained Tension** | Menandakan ada sesuatu yang salah, menumbuhkan ketidaknyamanan | `2–3` | `measured` | Intensitas naik terkendali, kalimat tertentu sedikit diperlambat, nada dingin | Mengubah semua kalimat menjadi bisikan |
| 4 | `escalation` | **Increasing Pressure** | Menunjukkan bahaya/anomali makin dekat; memecah kesan monoton | `3–4` | `brisk` / `urgent` | Energi meningkat, tekanan konsonan kuat, jeda antar-klausa lebih rapat | Panik berlebihan, kehabisan napas, kehilangan artikulasi jelas |
| 5 | `shock_discovery` | **Sudden Emphasis** | Menonjolkan temuan atau kejadian tak terduga secara seketika | `4–5` *(singkat!)* | `steady` / `brisk` | Penekanan mendadak & tegas pada frasa inti, natural, kontras dengan beat sebelumnya | Suara kaget kartunis / *over-acting* teatrikal |
| 6 | `final_reveal` | **Quiet but Ominous** | Membuat twist/fakta terakhir terasa tajam dan membekas | `2–3` *(bobot tinggi, bukan keras)* | `measured` / `slow` | Terkendali, jernih, dingin/ominous, beri ruang jeda sebelum kata penentu | Mempercepat kalimat terakhir atau menenggelamkan intonasi akhir |
| 7 | `resolution` | **Lingering Unease** | Memberi ruang penonton memproses akhir & menahan atmosfer seusai cerita | `1–2` | `slow` / `measured` | Natural, kalem, berwibawa, penutup berbobot emosional | Melodramatis berlebihan atau menutup dengan CTA ceria |

### Skala `vocal_intensity` (`1–5`) — **Energi Performa, BUKAN Volume Audio**
- **`1` — Very restrained:** Hampir tanpa tekanan dramatis; hening, dingin, reflektif.
- **`2` — Calm:** Terkontrol, hangat/serius, ritme bercerita stabil.
- **`3` — Focused:** Tegas, aktif, penuh rasa ingin tahu atau tekanan halus (baseline ideal hook & inti cerita).
- **`4` — Intense:** Mendesak, tekanan vokal tinggi, pakai selektif di eskalasi/temuan utama.
- **`5` — Dramatic peak:** Puncak singkat (maks. 1–2 segmen per Short); **dilarang** memasang `4` atau `5` di seluruh cerita.

### Skala `pace` — **Tempo Penyampaian, BUKAN *Time-Stretch* Digital**
- `slow` · `measured` · `steady` · `brisk` · `urgent`
- Pengaturan tempo dilakukan **hanya** melalui pilihan kalimat, tanda baca, inline tag jeda, dan `speech_metadata.style` saat sintesis TTS. **Dilarang keras** mempercepat/memperlambat atau *pitch-shift* WAV hasil TTS secara digital.

### Kalibrasi Kontras Per Niche Channel
- **Horor & Misteri Psikologis (`fiction`):** `hook (3)` → `unease_foreboding (2–3)` → `escalation (4)` → `final_reveal (2)` → `resolution (1–2)`.
- **Urban Legend & Folklore (`folklore`):** `hook (3)` → `mystery_investigation (2)` → `unease_foreboding (3)` → `shock_discovery (4)` → `resolution (2)` *(jelas menandai kisah sebagai tradisi lisan)*.
- **Kisah Nyata Misterius (`true_story`):** `hook (3)` → `mystery_investigation (2–3)` → `escalation (3–4)` → `final_reveal (3)` → `resolution (2)` *(kredibel, editorial, tegas pada tahun/lokasi/fakta)*.

---

## 3. Spesifikasi Anotasi Per Segmen Narasi

Setiap segmen dalam file anotasi performa (JSON) wajib memuat **14 field minimum**:

| Field | Tipe | Keterangan |
|---|---|---|
| `segment_id` | `string` | ID unik berurutan (`SEG-01`, `SEG-02`, ...). |
| `story_beat` | `enum` | Salah satu dari 7 beat pada Bagian 2. |
| `text_start` | `integer` | Indeks karakter awal (`0`-based, inklusif) pada transkrip referensi. |
| `text_end` | `integer` | Indeks karakter akhir (eksklusif) pada transkrip referensi. |
| `emotional_intent` | `string` | Deskripsi singkat maksud emosi (Bahasa Inggris/Indonesia ringkas). |
| `vocal_intensity` | `integer (1..5)` | Skala energi performa (BUKAN dB volume!). |
| `pace` | `enum` | `slow` \| `measured` \| `steady` \| `brisk` \| `urgent`. |
| `emphasis_words` | `string[]` | Kata kunci yang diharapkan mendapat tekanan prosodi. |
| `pause_before_ms` | `integer (>=0)` | Target jeda editorial **sebelum** segmen *(catatan: tidak langsung menjadi parameter ms pada wire API — lihat Bagian 4)*. |
| `pause_after_ms` | `integer (>=0)` | Target jeda editorial **sesudah** segmen. |
| `delivery_instruction` | `string` | Arahan manusiawi bagi penulis naskah / voice director. |
| `suggested_tts_style` | `string` | String kandidat untuk `annotations[].style` (`speech_metadata`). |
| `confidence` | `number (0..1)` | Keyakinan pemetaan anotasi terhadap naskah. |
| `manual_review_required` | `boolean` | `true` bila segmen sensitif (reveal, angka, singkatan, kata asing, atau intensitas `>=4`). |

### Contoh Anotasi Berdasarkan `AUD-01` *(Bukan Naskah Produksi Baru)*

Transkrip referensi verbatim `AUD-01` (`184` karakter, termasuk `<short pause>` pada `[78, 91)`):
> `Setiap tengah malam, lampu lantai tiga gedung tua itu selalu menyala sendiri. <short pause> Padahal listriknya sudah diputus total lima tahun lalu. Tidak ada yang tahu siapa pelakunya.`

1. **`SEG-01` (`[0, 77)` — `hook`):** `"Setiap tengah malam, lampu lantai tiga gedung tua itu selalu menyala sendiri."`
   - `vocal_intensity: 3` (`Focused`), `pace: "steady"`, `emphasis_words: ["tengah malam", "lantai tiga", "sendiri"]`, `pause_before_ms: 0`, `pause_after_ms: 900` *(aktual di `aud01_raw.wav`: `1,427 ms` via `<short pause>`)*.
   - `suggested_tts_style`: `"intriguing, assertive, clear third-person Indonesian storyteller, steady engaging pace, subtle mystery"` *(UNTESTED — dibanding baseline `AUD-01` yang memakai `calm, curious, measured, slightly eerie`)*.
2. **`SEG-02` (`[92, 147)` — `shock_discovery`):** `"Padahal listriknya sudah diputus total lima tahun lalu."`
   - `vocal_intensity: 4` (`Intense` terkendali), `pace: "measured"`, `emphasis_words: ["Padahal", "diputus total", "lima tahun"]`, `pause_before_ms: 900`, `pause_after_ms: 750` *(aktual `aud01_raw.wav`: `1,274 ms`)*.
   - `suggested_tts_style`: `"serious, slightly tense third-person Indonesian storyteller, deliberate emphasis on the contradiction, no shouting"`.
3. **`SEG-03` (`[148, 184)` — `final_reveal`):** `"Tidak ada yang tahu siapa pelakunya."`
   - `vocal_intensity: 2` (`Calm` namun berbobot), `pace: "measured"`, `emphasis_words: ["Tidak ada", "pelakunya"]`, `pause_before_ms: 750`, `pause_after_ms: 450` *(aktual `aud01_raw.wav`: `437 ms` ekor hening)*.
   - `suggested_tts_style`: `"quiet, ominous, restrained third-person Indonesian storyteller, measured weight on the final words"`.

*(Lihat representasi JSON lengkap 14-field di [narrator_performance_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_performance_config.json).)*

---

## 4. Audit Kompatibilitas TTS *(Read-Only atas `tts/` & Phase 3A.1 / 3B.2)*

### Pemisahan Tegas Tiga Lapisan Arahan

| Lapisan | Pemilik | Contoh | Dikirim ke Gemini API? |
|---|---|---|:---:|
| **1. Arahan performa penulis naskah** | Scriptwriter / Director | `story_beat`, `vocal_intensity (1–5)`, `emphasis_words`, `pause_*_ms`, `delivery_instruction` | **Tidak langsung** |
| **2. Instruksi gaya wire TTS** | `tts/client.py` (`build_interactions_payload`) | `annotations: [{"type": "speech_metadata", "style": "..."}]` + inline tag `<short pause>` | **Ya** *(sesuai allowlist Phase 3A.1)* |
| **3. Pengaturan mixing pasca-TTS** | FFmpeg / Audio Director | Gain narasi, HPF/EQ halus, BGM ducking, *strategic silence* pada layer musik, limiter `-1.0 dBTP` | **Tidak** *(offline)* |

### Matriks Status Dukungan Aktual (`tts/config.py`, `tts/client.py`, `tts/cache.py`)

| Fitur / Parameter | Status di Kode (`tts/`) | Status Verifikasi API Live | Catatan & Batasan |
|---|---|---|---|
| `annotations: [{"type": "speech_metadata", "style": "<string>"}]` | **Didukung penuh** (`SpeechBlock.to_text_content_dict`, `client.py:106–113`) | **TERVERIFIKASI LIVE** *(1 string di Phase 3B.2)* | Free-text deskriptif Bahasa Inggris terbukti tidak dibacakan & memengaruhi warna suara `Charon`. Konsistensi label emosi kompleks tetap perlu diuji. |
| Inline vocal tag `<short pause>` | **Didukung** (`KNOWN_INLINE_VOCAL_TAGS`, `config.py:74–97`) | **TERVERIFIKASI LIVE** *(Phase 3B.2: jeda `1.427 s`)* | Tidak dibacakan sebagai teks; otomatis dihapus dari teks referensi aligner (`strip_inline_vocal_tags`). |
| Inline vocal tag lain (`<long pause>`, `<pause>`, `<sigh>`, `<gasp>`, `<breath>`, `<deep breath>`, `<inhale>`, `<exhale>`, `<whisper>`, `<chuckle>`, dll. — 21 tag lain) | **Didukung di allowlist regex** (`config.py:74–99`) | **BELUM DIUJI LIVE** | Gunakan sangat hemat. `<whisper>` berpotensi menurunkan confidence `faster-whisper-small`; hindari `<scream>`/`<giggle>` kecuali relevan. |
| Multi-block input (`TTSRequest.blocks: tuple[SpeechBlock, ...]`) dalam **1 request** (`1 RPD`) | **Sudah terimplementasi** (`client.py:132, 283–303`) → `input[0].content[]` beberapa item `TextContent` | **BELUM DIUJI LIVE** | Cara paling hemat kuota (`1 RPD/Short`) untuk memberi `style` berbeda pada *hook*, *escalation*, dan *reveal* tanpa memecah request per kalimat! |
| Cache fingerprint deterministik (`CacheKeyInput.sha256`, `cache.py:75–136`) | **Aktif** | **TERVERIFIKASI LIVE** | Menghash `transcript`, `speech_style`, `inline_vocal_tags`, **`blocks` (`block_id`, `text`, `style`, `inline_vocal_tags`)**, `model`, `voice`, `api_version`, `output_format`, `language`. Mengubah `style` otomatis menghasilkan key baru (tidak menimpa cache lama). |
| Stage direction `[whisper]` / `(dramatic)` / `"Say this:"` di dalam teks lisan | **DITOLAK** oleh `strict_transcript_guard=True` (`client.py:76–87, 292–302`) | **Dilarang** | Mencegah instruksi panggung ikut dibacakan oleh model. |
| SSML `<break time="500ms"/>`, `<prosody rate="...">`, kontrol durasi ms eksak | **TIDAK DIDUKUNG** | **Tidak didukung** | `pause_before_ms` / `pause_after_ms` hanya panduan editorial; jeda aktual ditentukan model TTS & dapat dilengkapi jeda mixing **antar-segmen** hanya jika aman (jangan pernah *time-stretch* ucapan!). |
| Field wire tidak terdokumentasi (`delivery`, `language`, `language_code`, `bit_rate`) | **DIBLOKIR** (`validate_wire_contract`, `client.py:360–465`) | **Dilarang** | Audit Phase 3A.1; payload tidak diubah di Phase 3D. |
| Native `WordInfo` timestamp dari response TTS | **Tidak tersedia** | **TERKONFIRMASI ABSEN** *(Phase 3B.2)* | Wajib tetap memakai alignment lokal offline (`faster-whisper`). |
| Multi-speaker / ganti voice per karakter | **DIBLOKIR default** (`allow_multi_speaker=False`) | Kebijakan channel | Tetap satu narator (`Charon`). |

> **Observasi kecil tanpa ubahan kode:** `SpeechBlock` tidak menaikkan request count (tetap 1 panggilan HTTP `POST /v1beta/interactions`), namun `tts/client.py:234` memperkirakan input token secara konservatif (`(text_chars + style_chars) / 3.2 + 32`). Pada `AUD-01`, estimasi `113` vs aktual `42` token — aman jauh di bawah batas `10,000 TPM`.

---

## 5. Matriks Kandidat Pengujian TTS Fase Berikutnya *(BELUM DIEKSEKUSI — `0` API CALL)*

> **PENTING:** Matriks di bawah ini adalah **rencana uji pasif**. **Jangan** dijalankan sebelum user memberi persetujuan eksplisit dan memeriksa sisa kuota harian (`10 RPD`, `reserve = 1`) di `https://aistudio.google.com/rate-limit`.

| Test ID | Tujuan Uji | Struktur Request | Perkiraan Kuota | Kandidat `speech_metadata.style` / Tag | Metrik Evaluasi |
|---|---|---|---:|---|---|
| `PERF-T01` | Menguji apakah `hook` `Charon` bisa sedikit lebih hidup (`~1.8–2.3 kata/dtk`) tanpa terdengar terburu-buru | 1 blok (`AUD-01`) | `1 RPD` | `"intriguing, assertive, engaging third-person Indonesian storyteller, natural steady pace, crisp articulation, subtle mystery"` | Durasi total vs baseline `17.73 s`, kejernihan, naturalness |
| `PERF-T02` | **Uji kritis:** apakah multi-block `input[0].content[]` (3 `SpeechBlock` dalam **1 request**) benar-benar mengubah dinamika *hook → contradiction → quiet reveal* secara mulus tanpa artefak sambungan | 3 blok (`SEG-01..03` dari `AUD-01`) dalam **1 request** | `1 RPD` | 3 style terpisah (`hook`, `shock_discovery`, `final_reveal` dari Bagian 3) | Transisi timbre/kontinuitas antar-blok, kontras `LRA`, `HTTP 200` server acceptance |
| `PERF-T03` | Menguji inline tag `<pause>` vs `<breath>` / `<sigh>` & ketahanan pelafalan angka/singkatan (`1987`, `03.17 WIB`, `CCTV`, `KTP`) | 1 request multi-block (`AUD-02` + `AUD-03` + `AUD-04`) | `1 RPD` | `documentary/serious`, `suspenseful/restrained`, `calm/reflective` | Akurasi pelafalan Indonesia, confidence `faster-whisper`, tidak ada tag terbaca |
| `PERF-T04` *(opsional)* | Perbandingan variasi `escalation` (`urgent` terkontrol vs `restrained tension`) | 1 request 2 blok | `1 RPD` | `"urgent, escalating tension..."` vs `"restrained ominous pressure..."` | Tidak terdengar panik/trailer murahan, artikulasi konsonan tetap bersih |

- **Total estimasi bila seluruh uji opsional disetujui suatu hari nanti:** `3–4 RPD` (bisa dieksekusi **1 per sesi** atau terpisah antar-hari dengan jarak minimal `>= 22 detik` dan tetap menjaga `reserve = 1 RPD`).
