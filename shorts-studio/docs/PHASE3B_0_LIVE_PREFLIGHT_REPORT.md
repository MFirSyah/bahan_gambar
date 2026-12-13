# PHASE 3B.0 — Live Gemini TTS Test Preflight Report

> **Tanggal:** `2026-12-06` (`21:12 WIB` / `14:13 UTC`)  
> **Lingkup:** Preflight audit 100% offline sebelum izin **live API call pertama** (`gemini-3.8-flash-tts`).  
> **Live Gemini API Calls:** **`0`** (kuota pengguna **100% utuh**; tidak ada sampel suara yang dikirim/dibuat).  
> **Status Kesiapan Infrastruktur:** **`READY (OFFLINE VERIFIED)`**  
> **Status Izin Live API:** **`BLOCKED — PENDING DASHBOARD QUOTA INPUT & USER APPROVAL`** *(fail-closed sesuai desain)*.

---

## 1. Status Keamanan — **PASS**

Seluruh pemeriksaan dilakukan tanpa mencetak atau membaca nilai secret `GEMINI_API_KEY` ke terminal, laporan, maupun log:

| Pemeriksaan | Hasil | Status |
| :--- | :--- | :---: |
| Keberadaan `.env` | `True` (`677 B`, mtime `2026-12-06 12:16:49`, tidak diubah; `3` key terdefinisi) | **PASS** |
| Keberadaan `GEMINI_API_KEY` non-empty di `.env` | `True` *(boolean only; nilai tidak pernah ditampilkan)* | **PASS** |
| `.env.example` bebas secret | `True` (`GEMINI_API_KEY=` kosong, `493 B`, mtime `12:17:51`) | **PASS** |
| `GEMINI_API_KEY` di shell/process env global sebelum load `.env` | `False` *(key hanya bersumber dari `.env` pada runtime ini)* | **PASS** |
| Perlindungan `.gitignore` terhadap `.env` & `.env.*` | `True` (`.env`, `.env.*`, `!.env.example`) | **PASS** |
| Perlindungan `.gitignore` terhadap cache & ledger kuota | `True` (`vo.cache.json`, `.tts-quota-log.json`, `**/.tts-cache/`) | **PASS** |
| Scan pola `AIza...` di `tts/`, `docs/`, `scripts/`, `production/`, `references/` | `[]` (`0` temuan) *(catatan: `tests/test_tts_infrastructure.py` memakai string dummy sintetis `AIzaSyFakeTestKey_9876543210ABCDEF` khusus untuk menguji redactor)* | **PASS** |
| Sensor otomatis di log, exception, metadata cache, & ledger | Terverifikasi (`SecretRedactingFilter`, `redact_text`, `redact_mapping`, `test_14` PASS) | **PASS** |

*Catatan audit kecil (non-blokir):* `load_env_safely()` di `tts/config.py` memanggil `load_dotenv(..., override=False)`. Saat ini `os.environ` tidak memiliki `GEMINI_API_KEY`, sehingga `.env` menjadi satu-satunya sumber. Jika suatu saat Anda mengekspor `GEMINI_API_KEY` secara manual di PowerShell, variabel shell tersebut akan mendahului `.env` kecuali `override=True` dipilih. Parameter `api_key=` pada `get_api_key()` hanya ditujukan untuk *in-memory mock testing* (bukan *hardcoding*).

---

## 2. Status Kuota — **BLOCKED (FAIL-CLOSED, MENUNGGU INPUT DASHBOARD)**

Hasil pemeriksaan [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) dan `python -m tts.cli quota`:

| Field | `gemini-3.8-flash-tts` (Primary) | `gemini-3.8-flash-lite-tts` (Optional) |
| :--- | :---: | :---: |
| `enabled` | `true` | `false` *(explicit only)* |
| `verified_from_dashboard` | **`false`** | **`false`** |
| `rpm` | **`null`** | **`null`** |
| `tpm` | **`null`** | **`null`** |
| `rpd` | **`null`** | **`null`** |
| `reserve_rpd_for_retakes` | `1` | `1` |
| `min_request_spacing_seconds` | `null` | `null` |
| Status `live_ready` | **`false` (TERBLOKIR AMAN)** | **`false` (TERBLOKIR AMAN)** |
| Penggunaan hari ini (`2026-12-06` PT) | `0` RPM · `0` TPM · `0` RPD | `0` RPM · `0` TPM · `0` RPD |
| Jadwal reset RPD (`America/Los_Angeles`) | `2026-12-07T00:00:00-08:00` (`08:00 UTC` / **`15:00 WIB`** saat PST; `07:00 UTC` / **`14:00 WIB`** saat PDT) | Sama (bucket terpisah!) |

> **Kepatuhan:** Tidak ada angka kuota asumsi yang ditulis ulang dan `verified_from_dashboard` **tetap `false`**. Mode `live` berhenti otomatis dengan `TTSQuotaNotConfiguredError` sebelum memuat API key atau membuat koneksi HTTP.

### Instruksi Manual untuk Mengisi Kuota Sebelum Live Test
1. Buka dashboard resmi Google AI Studio: **https://aistudio.google.com/rate-limit** (pastikan berada pada **project** yang sama dengan pemilik `GEMINI_API_KEY` di `.env`).
2. Pastikan status billing adalah **Free Tier** (kecuali Anda sengaja memilih tier lain).
3. Catat nilai aktual **RPM**, **TPM**, dan **RPD** untuk model **`gemini-3.8-flash-tts`** *(dan opsional `gemini-3.8-flash-lite-tts` pada baris terpisah; jangan menggabungkan keduanya ke satu pool)*.
4. Perbarui [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) (atau kirimkan angkanya ke saya saat Anda mengotorisasi Phase 3B.1):
   - Isi `project_id` dengan label non-secret project Anda.
   - Isi `rpm`, `tpm`, `rpd` dengan angka integer aktual dari dashboard.
   - Opsional: isi `min_request_spacing_seconds` (mis. `ceil(60 / rpm) + 2` untuk jeda konservatif serial).
   - Isi `verified_at` (tanggal ISO UTC) dan ubah `verified_from_dashboard` menjadi `true` **hanya** untuk model yang sudah dicek.
5. Verifikasi offline dengan `& '.\.venv-tts\Scripts\python.exe' -m tts.cli check` → pastikan `"primary_live_quota_ready": true`.

---

## 3. Status Konfigurasi & Kontrak Wire — **PASS**

Berkas yang diaudit: `tts/config.py`, `tts/client.py`, `tts/quota.py`, `tts/cache.py`, `docs/tts_quota_limits.json`, `.env` *(boolean-only)*, `.env.example`.

| Aspek | Kondisi Terverifikasi | Status |
| :--- | :--- | :---: |
| Isolated Runtime | `.venv-tts` (`CPython 3.12.16`), `google-genai==3.7.0` (`>= 2.25.0`), `faster-whisper==1.2.1` | **PASS** |
| Model Utama | `gemini-3.8-flash-tts` (`PRIMARY_MODEL`) | **PASS** |
| Proteksi Flash-Lite | Nonaktif default (`enabled: false`, `allow_flash_lite=False`); **0 auto-fallback** saat error | **PASS** |
| API Version | `v1beta` wajib (`validate_api_version()`, `GoogleGenAITransport`, `test_01b`, `test_01f`) | **PASS** |
| Wire Payload (Phase 3A.1) | `response_format: {"type": "audio", "mime_type": "audio/wav"}` (default unary WAV RIFF 24 kHz mono 16-bit PCM); `generation_config.speech_config: [{"voice": "<id>"}]`; **tanpa** `delivery`, `bit_rate`, `language`, `language_code` | **PASS** |
| Guard Kontrak Independen | `validate_wire_contract()` aktif di `build_interactions_payload()` & `GoogleGenAITransport.create_interaction()` | **PASS** |
| SDK Auto-Retry & Continuation | Dinonaktifkan (`retry_options: {"attempts": 1}`, `automatic_continuation=False`) agar kuota & timeout sepenuhnya dikendalikan `QuotaManager` | **PASS** |
| Cache & Ledger Siap | `production/.tts-cache/` bersih (`0` entri WAV, `0 B`), mekanisme lock & checksum teruji | **PASS** |
| Non-Secret Language Metadata | `language: "id-ID"` dipertahankan hanya secara lokal (aligner, `words.json`, metadata cache) | **PASS** |

---

## 4. Hasil Pengujian Offline (Anti-Regresi) — **PASS**

- **Pytest (`.venv-tts`, sandbox offline tanpa jaringan):** **`28 passed in 14.51s` (`PYTEST_EXIT=0`)** — seluruh 28 test (17 kategori wajib + snapshot wire contract Phase 3A.1 + `faster-whisper-small` offline via `wave` + CLI) lulus tanpa regresi.
- **CLI offline (`.venv-tts`, `exit 0`):**
  - `python -m tts.cli check` → `google_genai_sdk_ok: true`, `api_key_present: true`, `primary_live_quota_ready: false`, `entry_count: 0`.
  - `python -m tts.cli quota` → `day_pt: "2026-12-06"`, `reset_at_pt: "2026-12-07T00:00:00-08:00"`, `usage.rpd_used_today_pt: 0`, `live_ready: false`.
  - `python -m tts.cli cache` → `index_exists: false`, `entry_count: 0`, `total_wav_bytes: 0`.
  - `python -m tts.cli dry-run` → `sdk_schema_validated: true`, `api_version: "v1beta"`, `response_format: {"type": "audio", "mime_type": "audio/wav"}`, `speech_config: [{"voice": "Charon"}]`, `warnings: []`.
- **Validasi payload 4 naskah audition (`AUD-01`–`AUD-04`):** Lolos `build_interactions_payload()` + `validate_wire_contract()` + `CreateModelInteraction.model_validate()` secara offline *(0 live request)*.

---

## 5. Paket Persiapan Voice Audition Bahasa Indonesia *(Belum Dieksekusi)*

Seluruh naskah berikut **100% orisinal**, memakai **POV orang ketiga**, **single narrator**, Bahasa Indonesia natural, **teks verbatim** (arahan gaya diletakkan di `speech_metadata.style`, bukan di transcript), dan panjang target lunak **`~10–15 detik`** per sampel *(mengacu panduan awal non-kaku `~2–2,5 kata/detik` + jeda `<short pause>`; durasi final mengikuti hasil aktual Gemini TTS)*.

### A. Empat Naskah Uji Pendek

| ID | Kategori / Niche | Jumlah Kata Tulis | Estimasi Awal Lunak | `speech_metadata.style` | Verbatim `text` (dengan inline tag sesaat) |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **`AUD-01`** | **Narasi Misteri** *(kandidat utama Live Test #1)* | `26 kata` | `~11–14 dtk` | `calm, curious, measured, slightly eerie third-person Indonesian storyteller` | `Setiap tengah malam, lampu lantai tiga gedung tua itu selalu menyala sendiri. <short pause> Padahal listriknya sudah diputus total lima tahun lalu. Tidak ada yang tahu siapa pelakunya.` |
| **`AUD-02`** | **Horor Psikologis** *(+ 1 kutipan singkat oleh narator yang sama)* | `28 kata` | `~12–15 dtk` | `low, restrained, suspenseful, tense third-person narrator, controlled quiet intensity` | `Pria itu menahan napas di balik pintu kamar. <short pause> Langkah kaki di luar berhenti tepat di depan gagang pintu. Lalu suara pelan berbisik, "Jangan dibuka." <short pause> Padahal ia tinggal sendirian.` |
| **`AUD-03`** | **Dokumenter Kisah Nyata** | `27 kata` | `~11–14,5 dtk` | `serious, objective, clear editorial documentary third-person narrator, steady pacing` | `Arsip pelabuhan mencatat sebuah kapal kargo tiba tanpa awak di deknya. <short pause> Mesin masih menyala hangat, makanan utuh di meja, dan buku log berakhir mendadak tanpa tanda bahaya.` |
| **`AUD-04`** | **Angka, Waktu, Singkatan & Nama Tempat** *(stress test pelafalan & aligner)* | `30 token` *(>30 kata lisan saat angka dieja)* | `~12–15 dtk` | `clear, articulate, steady informative third-person Indonesian narrator` | `Pada 14 Agustus 1987, pukul 03.17 WIB, kamera CCTV di KM 42 jalur Yogyakarta menuju Semarang mendadak gelap. <short pause> Petugas hanya menemukan satu lembar KTP dan jam tangan yang berhenti tiba-tiba.` |

### B. Kandidat Prebuilt Voice Resmi (Dari `ai.google.dev/gemini-api/docs/speech-generation`)

> **Status:** `PENDING LIVE VERIFICATION & AUDITION`. Identitas suara **tidak dikunci** pada observasi pitch video referensi (`122–134 Hz`, sesuai rekonsiliasi Phase 2.1). Pemilihan final dilakukan oleh user setelah mendengarkan sampel aktual.

| Kandidat `voice` | Deskriptor Katalog Resmi | Alasan Relevansi Channel | Prioritas Uji |
| :--- | :--- | :--- | :-: |
| **`Charon`** | *Informative* | Cocok untuk kredibilitas dokumenter kisah nyata & misteri tenang *(kandidat utama Live Test #1)* | Prioritas 1 |
| **`Kore`** | *Firm* | Tegas & bersih; banyak dipakai di contoh resmi `gemini-3.8-flash-tts` (juga opsi suara wanita tegas jika diinginkan) | Prioritas 1 |
| **`Orus`** | *Firm* | Artikulasi mantap untuk suspense & folklore tanpa melodrama | Prioritas 2 |
| **`Algenib`** | *Gravelly* | Bertekstur gelap; potensial untuk horor psikologis / urban legend | Prioritas 2 |
| **`Enceladus`** | *Breathy* | Lembut & atmosferik; perlu diuji apakah artikulasi tetap jernih untuk aligner | Prioritas 3 (opsional) |
| **`Fenrir`** | *Excitable* | Lebih ekspresif; pembanding energi untuk kisah aksi/kejadian tak terduga | Prioritas 3 (opsional) |

*Tip hemat kuota RPD saat audition penuh (SETELAH Live Test #1 lulus):* Untuk menguji **4 kategori gaya** pada 1 kandidat voice tanpa menghabiskan 4 RPD, keempat blok `AUD-01`–`AUD-04` dapat digabung menjadi **1 single multi-block request** (`SpeechBlock` terpisah di dalam 1 `client.interactions.create`), sehingga 1 voice = **1 request**.

### C. Matriks Evaluasi Perbandingan Suara (Skor `1–5` per Kriteria)

Skala: `1` = Buruk · `2` = Kurang · `3` = Cukup · `4` = Baik · `5` = Sangat Baik.

| Kandidat Voice | Model | Sampel ID | Kejelasan Bahasa Indonesia (`1–5`) | Naturalness (`1–5`) | Konsistensi Suara (`1–5`) | Menyampaikan Ketegangan (`1–5`) | Emosi Tanpa Berlebihan (`1–5`) | Kenyamanan Didengar 60–90 dtk (`1–5`) | Total (`/30`) | Catatan Pelafalan / Artefak / Alignment |
| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| `Charon` | `gemini-3.8-flash-tts` | `AUD-01` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |
| `Kore` | `gemini-3.8-flash-tts` | `...` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |
| `Orus` | `gemini-3.8-flash-tts` | `...` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |
| `Algenib` | `gemini-3.8-flash-tts` | `...` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |
| `Enceladus` | `gemini-3.8-flash-tts` | `...` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |
| `Fenrir` | `gemini-3.8-flash-tts` | `...` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `PENDING LIVE AUDITION` |

---

## 6. Prosedur Live Test Pertama — **Phase 3B.1 (TEPAT 1 REQUEST, TANPA BATCH)**

> **JANGAN jalankan sebelum:** (a) `docs/tts_quota_limits.json` diisi nilai aktual dari dashboard AI Studio & `verified_from_dashboard: true`, dan (b) user memberikan **persetujuan eksplisit** untuk 1 panggilan live API.

### Parameter Uji Tunggal yang Diusulkan
- **Model:** `gemini-3.8-flash-tts` (primary, `v1beta`)
- **Kandidat Voice #1:** `Charon` *(atau ganti sesuai pilihan user sebelum eksekusi, mis. `Kore`)*
- **Naskah:** `AUD-01` (`26 kata`, estimasi `~11–14 detik`, 1 inline tag `<short pause>`)
- **Total Kuota Terpakai:** **Maksimal `1` request (`max_retries=0` disarankan pada smoke test pertama agar tidak pernah menghabiskan >1 RPD bila terjadi error!)**
- **Folder Output (gitignored / terisolasi):** `production/.tts-cache/live-test-01/` (tidak menyentuh `content_registry.json`)

### Tujuh Langkah Eksekusi Berurutan
1. **Prasyarat & Dry-Run Final (`0` kuota):**
   - Jalankan `python -m tts.cli check` → pastikan `primary_live_quota_ready: true`, `api_key_present: true`, `rpd_remaining_today_pt >= 1`.
   - Jalankan `python -m tts.cli dry-run` dengan `AUD-01` → catat SHA-256 `fingerprint` dan verifikasi payload wire bebas `delivery`/`language`.
2. **Kirim TEPAT 1 Request Live TTS (`mode="live"`, `max_retries=0`, no batch):**
   - Gunakan `GeminiTTSClient(mode="live", max_retries=0)` melalui `.venv-tts\Scripts\python.exe` *(catatan: eksekusi keluar ke `generativelanguage.googleapis.com` memerlukan izin jaringan `BypassSandbox: true` pada runner Windows)*.
   - Jika server mengembalikan HTTP `400/401/403/404/429/5xx` atau `Timeout`, **langsung berhenti**, catat detail error *secret-redacted*, dan **jangan** mengirim request kedua.
3. **Simpan WAV Asli Tanpa Modifikasi:**
   - Simpan bytes respons unary langsung ke `production/.tts-cache/live-test-01/aud01_raw.wav` (plus salinan otomatis di `production/.tts-cache/entries/<sha256>.wav`).
   - **Dilarang** menambah header WAV kedua, *resample* file raw, *time-stretch*, atau *pitch-shift*.
4. **Validasi Header & Isi WAV:**
   - Jalankan `validate_wav_file()` (cek `RIFF/WAVE`, bukan *double-wrapped*, `sample_rate == 24000`, `channels == 1`, `bits_per_sample == 16`, `num_frames > 0`, `is_all_zero == False`, durasi riil, `peak_abs`, `rms`, `sha256`) + cross-check `ffprobe`.
   - Periksa juga layout respons aktual (`output_audio` vs `steps` vs `outputs`) dan cek apakah respons membawa anotasi `WordInfo` native.
5. **Catat Konsumsi Kuota & Metadata Bebas Secret:**
   - Inspeksi `production/.tts-cache/.tts-quota-log.json` (`rpd_used_today_pt == 1`, `tokens_input`, `tokens_output`, `tokens_total` aktual) dan `<sha256>.meta.json`.
   - Verifikasi **0** kemunculan pola `AIza...` / API key di log, metadata, dan ledger.
   - *(Opsional uji cache hit `0` kuota: panggil ulang `synthesize()` dengan input identik dan pastikan `cache_hit=True`, `attempts=0`, `rpd_used_today_pt` tetap `1`!)*
6. **Jalankan Local Word-Level Alignment (`offline`):**
   - Panggil `align_wav_to_words_manifest()` memakai `faster-whisper-small` ter-cache (`local_files_only=True`, decode stdlib `wave` → `16 kHz mono float32`, `language="id-ID"`).
   - Simpan ke `production/.tts-cache/live-test-01/words.json` dan jalankan `validate_words_manifest()` + cek paritas Node.js `Math.round(seconds * 30)`.
   - Evaluasi terpisah: *(a)* exact transcript matching, *(b)* word timestamp generation, dan *(c)* **pengecekan manual user** atas kualitas suara & ketepatan batas waktu akustik Bahasa Indonesia!
7. **Susun Laporan Hasil Live Test:**
   - Buat `docs/PHASE3B_1_FIRST_LIVE_TEST_REPORT.md` berisi status HTTP, layout respons, metadata WAV, konsumsi kuota aktual, hasil alignment, catatan kebocoran secret (`0`), serta temuan untuk perbaikan sebelum voice audition multi-kandidat.

---

## 7. Risiko & Item yang Belum Terselesaikan

| # | Risiko / Item Terbuka | Tingkat | Mitigasi |
| :-: | :--- | :-: | :--- |
| 1 | **Kuota dashboard AI Studio belum diisi** (`rpm`/`tpm`/`rpd` = `null`, `verified_from_dashboard = false`) | **Blokir Live** | User mengisi angka aktual dari `aistudio.google.com/rate-limit` ke `docs/tts_quota_limits.json`. |
| 2 | **Kontrak wire server riil belum teruji** (`POST /v1beta/interactions` bisa memiliki keunikan respons `output_audio` vs `steps` atau validasi `mime_type` / `voice`) | Sedang | Mulai dengan **1 request** (`max_retries=0`) agar risiko maksimum hanya 1 RPD. |
| 3 | **`tts/cli.py` sengaja belum menyediakan flag `--live`** | Rendah | Disengaja untuk keamanan Phase 3A; saat Phase 3B.1 disetujui, jalankan 1-request script terukur via `GeminiTTSClient(mode="live", max_retries=0)` atau tambahkan subcommand `--live` tunggal yang fail-closed. |
| 4 | **Akurasi batas temporal `faster-whisper-small` pada audio TTS Bahasa Indonesia belum terukur** (terutama angka `1987`, `03.17 WIB`, singkatan `CCTV`/`KTP`, dan bisikan) | Sedang | Evaluasi langsung saat Phase 3B.1; `aligner.py` menolak membuat timestamp palsu dan menandai kata meragukan sebagai `needs_review`. Upgrade model (`medium` / WhisperX / `wav2vec2`) baru diusulkan jika diperlukan. |
| 5 | **Privasi Free Tier Google AI Studio** | Info | Sesuai dokumentasi Google (`narrator_voice_config.json`), input/output Free Tier dapat ditinjau untuk peningkatan produk — jangan kirim data pribadi/rahasia dalam teks uji. |
| 6 | **Kebijakan `load_dotenv(..., override=False)`** | Rendah | Saat ini env shell tidak memuat `GEMINI_API_KEY` (`False`). Jika user ingin `.env` selalu menimpa variabel shell, ubah menjadi `override=True` saat Phase 3B. |
| 7 | **Kebutuhan akses jaringan di luar sandbox Windows untuk live test** | Info | Semua uji offline tetap berjalan di sandbox; hanya 1 perintah live call nanti yang memerlukan izin `BypassSandbox: true`. |
| 8 | **Keputusan brand & suara tetap pending** | Info | Nama channel, token warna, siluet karakter (`~4.6–5.4` kepala), font, dan `voice_id` final belum dikunci. |

---

## 8. Konfirmasi Integritas Berkas (Tidak Diubah)

- `references/reference_01.mp4`: `7B5F43B997501E13` *(utuh)*
- `references/reference_02.mp4`: `B8438C0A135CE52C` *(utuh)*
- `references/reference_03.mp4`: `EEEB0E60FAD9C19D` *(utuh)*
- `production/content_registry.json`: `15A1FB1607F00823` *(utuh, kosong)*
- `docs/narrator_voice_config.json`: `3039D2B9DF52C580` *(utuh)*
- `docs/CHANNEL_VISUAL_BIBLE.md`: `18C345CCEAB364C3` *(utuh)*
- `references/STYLE_BLUEPRINT.md`: `636AA11CDBE0D7C2` *(utuh)*
- `.env` (`677 B`, `12:16:49`) & `.env.example` (`493 B`, `12:17:51`): *(utuh, nilai secret tidak ditampilkan)*
- `cartoon-short-kit/`, `.venv-rea`, Python global, `DECISION_LOG.md` *(tidak dibaca)*: *(utuh)*
- **Model alignment tambahan diunduh:** `0` (`local_files_only=True`).
- **Live Gemini API calls:** `0`.
