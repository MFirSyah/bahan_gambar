# PHASE 3B.2 — FIRST LIVE GEMINI TTS TEST REPORT

- **Tanggal / Waktu Eksekusi (UTC):** `2026-12-06T14:50:05.861638+00:00` (`21:50:05 WIB`)
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Status Fase:** **PHASE 3B.2 — COMPLETED (1 LIVE REQUEST SUCCEEDED, HTTP 200)**
- **Status Voice `Charon`:** **`PENDING_USER_AUDIO_EVALUATION`** *(belum dikunci sebagai voice final channel)*
- **Total Live Gemini API Request Terkirim:** **`1`** *(retry `0`, tanpa batch, tanpa fallback)*

> **Artefak yang Dapat Diperiksa / Diputar Langsung (terlindungi `.gitignore` via `**/.tts-cache/`):**
> - Audio mentah verbatim: [aud01_raw.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/aud01_raw.wav) (`17.73 s`, `858,800 B`, `24 kHz`, mono, `16-bit PCM`)
> - Manifest alignment kata: [words.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/words.json) (`26` kata, `fps=30`, `532` frame)
> - Metadata & shape response ter-redaksi: [live_test_01_meta.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/live_test_01_meta.json)
> - Cache index & ledger kuota lokal: [vo.cache.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/vo.cache.json) · [.tts-quota-log.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/.tts-quota-log.json)

---

## 1. Status Prasyarat

Seluruh pemeriksaan offline pra-koneksi (`task-792`, sandboxed, `exit 0`) dijalankan menggunakan interpreter terisolasi `.venv-tts` (`CPython 3.12.16`, `google-genai==3.7.0`, `faster-whisper==1.2.1`) sebelum request live dikirim:

| Pemeriksaan | Perintah / Sumber | Hasil | Status |
|---|---|---|---:|
| SDK & environment check | `python -m tts.cli check` | `google_genai_sdk_ok: true` (`3.7.0`), `env_file_exists: true`, `api_key_present: true` *(boolean only)* | **PASS** |
| Kesiapan kuota model utama | `docs/tts_quota_limits.json` (`2CF9DF6296977F99`) | `primary_live_quota_ready: true`, `verified_from_dashboard: true` (`2026-12-06T14:27:36Z`) | **PASS** |
| Kebijakan model sekunder | `tts/config.py` & `docs/tts_quota_limits.json` | `flash_lite_enabled: false`, `auto_fallback_enabled: false` | **PASS** |
| Status kuota lokal awal | `python -m tts.cli quota --model gemini-3.8-flash-tts` | `0` RPM, `0` TPM, `0` RPD (`10` total / `9` usable, `reserve=1`, `spacing=22 s`, reset `2026-12-07T00:00:00-08:00` / `08:00 UTC` / `15:00 WIB`) | **PASS** |
| Status cache awal | `python -m tts.cli cache` | `index_exists: false`, `entry_count: 0`, `total_wav_bytes: 0` | **PASS** |
| Validasi payload & dry-run | `python -m tts.cli dry-run` (`AUD-01`, `Charon`) | `sdk_schema_validated: true`, `cache_hit: false` (`miss_not_found`), `warnings: []`, wire payload bersih sesuai Phase 3A.1 | **PASS** |
| Inisialisasi transport offline | `GoogleGenAITransport` (dummy key offline) | `client_init_ok=True`, `http_options.api_version=v1beta`, `retry_options.attempts=1`, `automatic_continuation=False`, `validate_wire_contract=True` | **PASS** |

---

## 2. Status Request HTTP

| Field | Nilai Aktual |
|---|---|
| **Outcome** | **`SUCCESS`** |
| **HTTP Status** | **`200`** |
| **Waktu Dispatch (UTC)** | `2026-12-06T14:50:05.861638+00:00` |
| **Timestamp Server (`created` / `updated`)** | `2026-12-06T14:50:12Z` |
| **Waktu Pencatatan Ledger (UTC)** | `2026-12-06T14:50:15.590356+00:00` |
| **API Latency End-to-End** | **`9.715 detik`** *(durasi total task shell: `14 s`)* |
| **Interaction ID** | `v1_ChdIM1lWYS1pWUY2dXo2OTRQemNudnFRNBIXSDNZVmEtaVlGNnV6Njk0UHpjbnZxUTQ` |
| **Interaction Status** | `completed` |
| **Service Tier** | `standard` |
| **Warnings** | `[]` *(nol peringatan)* |

---

## 3. Jumlah Live Request yang Benar-Benar Dilakukan

- **Total live Gemini API request terkirim pada Phase 3B.2:** **`1` (tepat satu)**.
- Runner one-shot menulis file **sentinel persisten** sebelum dispatch:
  `production/.tts-cache/live-test-01/.single_shot_dispatched` (tetap dipertahankan dan **tidak** dihapus untuk mencegah eksekusi ulang secara tidak sengaja).
- Validasi WAV, `ffprobe`, `ffmpeg`, scan keamanan, alignment `faster-whisper-small`, dan uji paritas frame Node.js dijalankan sepenuhnya di mode **offline sandboxed** (`BypassSandbox: false`, tanpa akses jaringan).
- Tidak ada request kedua, tidak ada pengujian ulang, tidak ada pemanggilan cache-refresh ke server, tidak ada batch, dan tidak ada fallback.

---

## 4. Konfirmasi Retry `0`

| Lapisan Pengendali | Konfigurasi / Nilai Aktual |
|---|---|
| Aplikasi (`tts/client.py` / runner) | `max_retries = 0` |
| Google GenAI SDK (`http_options.retry_options`) | `attempts = 1` *(total 1 percobaan = 0 retry)* |
| Automatic continuation | `automatic_continuation = false` |
| Percobaan yang dilaporkan runner | `attempts_reported = 1` |
| Event pada `.tts-quota-log.json` | `1` event (`id: 9e2878836e74`, `status: success`) |
| Kegagalan / status tak pasti | `requests_failed = 0`, `requests_unknown_state = 0` |

---

## 5. Model dan Voice

| Parameter | Nilai |
|---|---|
| **Provider** | Google Gemini Developer API (AI Studio Free Tier) |
| **API Version** | `v1beta` *(Interactions API, unary)* |
| **Model Utama** | `gemini-3.8-flash-tts` |
| **Model Sekunder (`gemini-3.8-flash-lite-tts`)** | `enabled: false`, **tidak dipanggil**, auto-fallback `false` |
| **Voice Diuji** | `Charon` *(kandidat uji pertama)* |
| **Mode Narasi** | `single_narrator` (POV orang ketiga, `id-ID`) |
| **Status Voice** | **`PENDING_USER_AUDIO_EVALUATION`** — tidak dikunci sebelum evaluasi pendengaran user |
| **`docs/narrator_voice_config.json`** | Tidak diubah (`SHA-256` prefix `3039D2B9DF52C580`) |

---

## 6. Fingerprint Naskah

- **Script ID:** `AUD-01`
- **Request Cache Fingerprint (`SHA-256`):**
  `df4fa42214ba587d34e408fc8e3b1244d114e59bbc0df6e9160bdab390eff584`
- **Transcript `SHA-256`:**
  `4c145a33c11f88c6ede46c06f075b055e9b9679cac4e7b4ff2353313445a4ffe` (`184` karakter)
- **Spoken Word Count (tanpa tag vokal inline):** **`26` kata**
- **Inline Vocal Tags:** `["<short pause>"]`
- **Teks Verbatim yang Dikirim:**
  > `Setiap tengah malam, lampu lantai tiga gedung tua itu selalu menyala sendiri. <short pause> Padahal listriknya sudah diputus total lima tahun lalu. Tidak ada yang tahu siapa pelakunya.`
- **`speech_metadata.style` Verbatim:**
  > `calm, curious, measured, slightly eerie third-person Indonesian storyteller`
- **Ringkasan Wire Payload (sesuai audit Phase 3A.1):**
  - `response_format`: `{"type": "audio", "mime_type": "audio/wav"}` *(tanpa field `delivery`, tanpa `sample_rate` eksplisit karena default `24000 Hz`)*
  - `generation_config.speech_config`: `[{"voice": "Charon"}]` *(tanpa field `language`)*
  - Payload diterima server pada percobaan pertama (`HTTP 200`, tanpa warning).

---

## 7. Struktur Response Aktual

Berdasarkan inspeksi objek SDK `google-genai==3.7.0` pada [live_test_01_meta.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/live_test_01_meta.json):

```json
{
  "__class__": "Interaction",
  "object": "interaction",
  "id": "v1_ChdIM1lWYS1pWUY2dXo2OTRQemNudnFRNBIXSDNZVmEtaVlGNnV6Njk0UHpjbnZxUTQ",
  "model": "gemini-3.8-flash-tts",
  "status": "completed",
  "service_tier": "standard",
  "created": "2026-12-06T14:50:12Z",
  "updated": "2026-12-06T14:50:12Z",
  "output_text": "",
  "output_audio": {
    "type": "audio",
    "mime_type": "audio/wav",
    "data": "<str len=1145068>"
  },
  "steps": [
    {
      "type": "model_output",
      "content": [
        {
          "type": "audio",
          "mime_type": "audio/wav",
          "data": "<str len=1145068>"
        }
      ]
    }
  ],
  "usage": {
    "initial_input_tokens": 42,
    "input_tokens_by_modality": [{ "modality": "text", "tokens": 42 }],
    "output_tokens_by_modality": [{ "modality": "audio", "tokens": 444 }],
    "total_cached_tokens": 0,
    "total_input_tokens": 42,
    "total_output_tokens": 444,
    "total_thought_tokens": 0,
    "total_tool_use_tokens": 0,
    "total_tokens": 486
  }
}
```

**Temuan penting struktur response live:**
1. **`present_response_containers`:** `["output_audio", "steps"]` — **keduanya** berisi payload base64 `audio/wav` dengan panjang identik (`1,145,068` karakter base64 → `858,800` byte WAV). Field `outputs` **tidak** hadir; `output_text` berupa string kosong `""`.
2. **Tidak ada `WordInfo` / timestamp kata native:** Response TTS unary hanya mengembalikan blok audio tanpa anotasi timing kata. Oleh karena itu, pipeline alignment lokal offline (`faster-whisper`) tetap **wajib** dipertahankan.
3. **Ekstraksi audio bersih:** `tts/client.py` berhasil membaca WAV mentah secara langsung tanpa *double-wrapping* header WAV.

---

## 8. Metadata WAV

File [aud01_raw.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/aud01_raw.wav) disimpan **verbatim** dari response unary API (tanpa resample, tanpa normalisasi, tanpa trim, tanpa time-stretch, tanpa pitch-shift).

### 8.1 Parameter Teknis (`validate_wav_file` & `ffprobe`)

| Properti | Nilai Aktual | Validasi |
|---|---|---:|
| **Ukuran File (`byte_size`)** | `858,800` bytes (`838.67 KiB`) | Cocok `RIFF` declared size |
| **Format Container** | `RIFF` / `WAVE` (`probe_score: 99`) | Valid |
| **Audio Format / Codec** | `1` (`PCM`), `pcm_s16le` (`s16`) | Sesuai spesifikasi |
| **Channels** | `1` (mono) | Sesuai spesifikasi |
| **Sample Rate** | `24,000 Hz` | Sesuai spesifikasi unary WAV |
| **Bits per Sample** | `16 bit` | Sesuai spesifikasi |
| **Byte Rate / Stream Bit Rate** | `48,000 B/s` (`384,000 bps`; container `387,501 bps`) | Sesuai (`24000 × 1 × 2`) |
| **Block Align** | `2` bytes | Sesuai |
| **Data Offset / Data Size** | `44` / `851,040` bytes (`end = 851,084`) | `data_starts_with_riff = False` *(bukan double-WAV)* |
| **Jumlah Sample Frame** | `425,520` (`425,520 / 24,000 = 17.730000 s`) | Eksak |
| **Durasi Aktual** | **`17.73 detik`** (`532` frame @ `30 FPS`) | Eksak |
| **`is_all_zero`** | `false` | Audio berisi sinyal valid |
| **SHA-256 (raw & setelah alignment)** | `a947aaea05fa881a99c4dd9413cf5bc11fdd5b67b0ed9d108a8c29472de63969` | `wav_untouched_after_align = True` |

### 8.2 RIFF Chunk Walk (Read-Only)

| # | Chunk ID | Offset Header | Offset Payload | Ukuran Payload (bytes) | End Offset | Keterangan |
|---:|---|---:|---:|---:|---:|---|
| 1 | `b'fmt '` | `12` | `20` | `16` | `36` | Header PCM linear standar |
| 2 | `b'data'` | `36` | `44` | `851,040` | `851,084` | Sampel audio mentah (`data_starts_with_riff=False`) |
| 3 | `b'C2PA'` | `851,084` | `851,092` | `7,708` | `858,800` | **Chunk provenance/Content Credentials C2PA** (`8` B header + `7,708` B payload = `7,716` trailing bytes) |

> **Catatan:** `7,716` byte setelah chunk `data` bukanlah *corruption* atau *padding* liar, melainkan chunk **`C2PA`** resmi dari Google Gemini 3.8 Flash TTS. File `aud01_raw.wav` **tidak** dimodifikasi sehingga provenance bytes tetap utuh; `wave` stdlib, `ffprobe`, dan `ffmpeg` membacanya tanpa error.

### 8.3 Statistik Loudness & Dinamika (`ffmpeg ebur128` + `validate_wav_file`)

| Metrik | Nilai Aktual | Catatan |
|---|---:|---|
| **Integrated Loudness (`I`)** | **`-22.1 LUFS`** | Threshold `-33.4 LUFS` *(raw TTS; gain-staging ke `~ -16.5 s/d -15.0 LUFS` dilakukan pada salinan `narration_master.wav` saat tahap produksi, bukan mengubah raw WAV)* |
| **Loudness Range (`LRA`)** | **`4.9 LU`** | Threshold `-43.6 LUFS` *(konsisten & terkendali)* |
| **True Peak (`TPK`)** | **`-4.8 dBFS`** | Headroom aman, **nol clipping** |
| **Sample Peak (`peak_abs`)** | **`0.576508`** (`≈ -4.8 dBFS`) | Sejalan dengan True Peak |
| **RMS Level** | **`0.071645`** (`≈ -22.9 dBFS`) | Stabil tanpa drop drastis |

### 8.4 Segmen Hening Akustik (`ffmpeg silencedetect`)

| # | Mulai (s) | Selesai (s) | Durasi (s) | Konteks pada Naskah |
|---:|---:|---:|---:|---|
| 1 | `0.737` | `0.997` | `0.261` | Jeda singkat setelah `"Setiap"` |
| 2 | `1.901` | `2.948` | `1.047` | Jeda koma setelah `"malam,"` |
| 3 | `5.733` | `6.234` | `0.501` | Jeda napas/penekanan antara `"itu"` dan `"selalu"` |
| 4 | `7.839` | `9.266` | **`1.427`** | **Realisasi tag `<short pause>` setelah `"sendiri."`** |
| 5 | `9.881` | `10.604` | `0.723` | Jeda dramatis setelah `"Padahal"` |
| 6 | `13.901` | `15.175` | `1.274` | Jeda titik akhir kalimat setelah `"lalu."` |
| 7 | `17.293` | `17.730` | `0.437` | Ekor hening (*trailing room tone*) setelah `"pelakunya."` |

- **Total durasi hening terdeteksi:** `5.669 s` (`≈ 32.0%` dari total `17.730 s`).
- **Durasi bicara aktif (non-silence):** `12.061 s` (`≈ 68.0%`).
- **Kecepatan bicara keseluruhan (*overall speaking rate*):** `26 / 17.73 =` **`1.47 kata/detik`** *(jauh lebih lambat daripada estimasi awal `2–2.5 kata/detik` karena 6 jeda internal yang panjang + gaya misteri terukur)*.
- **Kecepatan artikulasi (*articulation rate*, tanpa hening):** `26 / 12.061 =` **`2.16 kata/detik`** *(berada tepat di dalam kisaran awal `2–2.5 kata/detik`)*.

---

## 9. Konsumsi Kuota dan Token

### 9.1 Token Aktual vs Estimasi Pra-Flight

| Metrik Token | Estimasi Pra-Flight | Aktual Server (`interaction.usage`) | Rasio / Catatan |
|---|---:|---:|---|
| Input tokens (`text`) | `113` | **`42`** | Estimasi konservatif `2.69×` lebih tinggi (margin aman untuk TPM gate) |
| Output tokens (`audio`) | — | **`444`** | **`≈ 25.04 audio token/detik`** (`444 / 17.73 s`) |
| Cached / Thought / Tool tokens | `0` | **`0`** | — |
| Total tokens | — | **`486`** | `42 + 444` |

### 9.2 Status Quota Ledger Lokal (`default_ai_studio_project::gemini-3.8-flash-tts`)

| Parameter | Limit Terkonfigurasi | Terpakai (Lokal) | Sisa (Lokal) | Keterangan |
|---|---:|---:|---:|---|
| **RPM** (rolling 60s) | `3` | `1` *(saat selesai)* | `2` | Kembali `0` setelah 60 detik |
| **TPM** (rolling 60s, **input-only**) | `10,000` | **`42`** (`0.42%`) | `9,958` | **Perbaikan Phase 3B.1 terverifikasi live:** `444` output audio token **tidak** dicampur ke jendela TPM input |
| **RPD** (hari PT `2026-12-06`) | `10` | **`1`** | **`9` total / `8` usable** | `reserve_rpd_for_retakes = 1` tetap terlindungi (`min_total_rpd_required_with_reserve = 2`) |
| **Reset RPD berikutnya** | — | — | — | `2026-12-07T00:00:00-08:00` (`2026-12-07T08:00:00Z` / `15:00 WIB`) |

> **Pembedaan Wajib — Ledger Lokal vs Dashboard Aktual:**
> Angka `1/10` di atas adalah catatan **ledger lokal studio** ([.tts-quota-log.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/.tts-quota-log.json)) untuk request yang dikirim melalui workspace ini saja. Ledger lokal **tidak** otomatis mengetahui penggunaan lain pada project Google AI Studio yang sama (misalnya uji manual di browser/playground). Sebelum mengirim request live berikutnya di fase mendatang, verifikasi sisa kuota aktual langsung di dashboard Google AI Studio: `https://aistudio.google.com/rate-limit`.

---

## 10. Status Cache

- **Saat request dikirim:** `cache_hit: false` (`miss_not_found`, cache kosong).
- **Setelah request sukses:** **`1` entri tersimpan** secara persisten di direktori ter-gitignore `production/.tts-cache/`:
  - Index: [vo.cache.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/vo.cache.json) (`619 B`, `schema_version: 1.0.0`, `updated_at_utc: 2026-12-06T14:50:15.618180+00:00`)
  - WAV cache: [df4fa422...eff584.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/entries/df4fa42214ba587d34e408fc8e3b1244d114e59bbc0df6e9160bdab390eff584.wav) (`858,800 B`)
  - Metadata cache: [df4fa422...eff584.meta.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/entries/df4fa42214ba587d34e408fc8e3b1244d114e59bbc0df6e9160bdab390eff584.meta.json) (`1,360 B`)
- **Paritas byte cache vs `aud01_raw.wav`:** **`cache_wav_sha256_match = True`** (SHA-256 identik: `a947aaea05fa881a99c4dd9413cf5bc11fdd5b67b0ed9d108a8c29472de63969`).
- **Catatan minor non-blocking:** Pada `.meta.json`, field `request_info.transcript_word_count` mencatat `28` karena *whitespace split* string mentah ikut menghitung `<short` dan `pause>` sebagai 2 token (`26 + 2 = 28`), sedangkan `spoken_word_count` aktual dan `words.json` keduanya benar = **`26` kata**. Tidak memengaruhi fingerprint, payload, maupun alignment.

---

## 11. Hasil Alignment

Alignment dijalankan secara **100% offline** (`local_files_only=True`, tanpa unduh model baru) menggunakan `faster-whisper-small` (`language="id-ID"`, didekode lewat `wave` stdlib ke `16 kHz mono float32`, tanpa mengubah `aud01_raw.wav`). Output tersimpan di [words.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/words.json).

### 11.1 Ringkasan 7 Butir Evaluasi Alignment

1. **Kesesuaian transcript:** **`26/26` kata cocok eksak** (`match_ratio: 1.0`, `exact_ratio: 1.0`, `fuzzy_match_count: 0`, `mismatches: []`, `status: "aligned"`).
2. **Jumlah kata terdeteksi:** `asr_word_count: 26` vs `reference_word_count: 26`.
3. **Kelengkapan kata:** `aligned_word_count: 26`, `unaligned_reference_count: 0`, `extra_asr_count: 0`. Tag `<short pause>` bersih dikecualikan dari `words[]` (tidak muncul sebagai kata lisan).
4. **Timestamp awal / akhir kata:** Monotonik penuh (`order_monotonic: true`), `fake_timestamps_generated: false`, rentang `0.000 s` (`f=0`) hingga `17.140 s` (`f=514`) dari total durasi audio `17.730 s` (`f=532`). Confidence berada di rentang **`0.8480 – 0.9987`** (`low_confidence_count: 0`). Validasi schema `validate_words_manifest()` menghasilkan `[]` (0 error). Paritas frame Python ↔ Node.js (`Math.round(seconds * 30)`): **`NODE_MATH_ROUND_PARITY ok=true words=26 dur_frame_ok=true`**.
5. **Penanganan tanda baca:** Seluruh tanda baca referensi dipertahankan utuh menempel pada kata sumbernya (`"malam,"`, `"sendiri."`, `"lalu."`, `"pelakunya."`).
6. **Jeda pada `<short pause>`:** Gap timestamp antara `"sendiri."` (`end = 7.720 s`) dan `"Padahal"` (`start = 9.200 s`) tercatat **`1.480 s`**, selaras dekat dengan jeda hening akustik `ffmpeg silencedetect` (`7.839 -> 9.266 s`, **`1.427 s`**; onset `"Padahal"` `~66 ms` lebih awal).
7. **Kata yang memerlukan pemeriksaan manual *(meski `auto_aligned` & `confidence >= 0.848`)*:**
   > **Peringatan Penting:** **Exact transcript matching (`26/26`) ≠ akurasi batas temporal (*temporal boundary accuracy*) aktual.** Perbandingan silang antara timestamp `faster-whisper-small` dan `ffmpeg silencedetect` menemukan **3 segmen penyerapan hening (*silence absorption*)** yang wajib dicek/disesuaikan saat dipakai untuk subtitle karaoke produksi:
   - **`[09] selalu` (`5.560 -> 6.740 s`, `dur = 1.180 s`):** Menyerap penuh jeda hening `#3` (`5.733 -> 6.234 s`, `0.501 s`) antara `"itu"` dan `"selalu"`. Highlight karaoke berpotensi menyala **`~0.67 s` terlalu cepat** saat narator masih diam.
   - **`[12] Padahal` (`9.200 -> 10.200 s`, `dur = 1.000 s`) & `[13] listriknya` (`10.200 -> 11.200 s`, `dur = 1.000 s`):** Menyerap penuh jeda dramatis `#5` (`9.881 -> 10.604 s`, `0.723 s`). Ekor `"Padahal"` melebar `~0.32 s` ke dalam hening, dan `"listriknya"` mulai **`~0.40 s` sebelum onset akustik `10.604 s`**.
   - **`[20] Tidak` (`14.860 -> 15.400 s`, `dur = 0.540 s`):** Mulai **`~0.31 s` lebih awal** sebelum jeda kalimat `#6` berakhir (`15.175 s`).
   - *(Offset minor lainnya: `[00] Setiap` / `[01] tengah` melintasi hening `#1` `0.737–0.997 s`, `[03] lampu` mulai `~88 ms` sebelum `2.948 s`.)*
   - *(Confidence relatif terendah namun masih tinggi: `listriknya` `0.8480`, `tahu` `0.8531`, `menyala` `0.8594`, `lima` `0.8740`, `lantai` `0.8957`.)*

### 11.2 Tabel Timestamp Lengkap (26 Kata, `30 FPS`)

| Idx | Kata | Start (s) | End (s) | Dur (s) | Frame (`Math.round`) | Conf | Match | Catatan Batas Akustik |
|---:|---|---:|---:|---:|---:|---:|---|---|
| 00 | `Setiap` | 0.000 | 0.840 | 0.840 | 0..25 | 0.9624 | exact | Ekor masuk hening #1 (`0.737–0.997 s`) |
| 01 | `tengah` | 0.840 | 1.320 | 0.480 | 25..40 | 0.9776 | exact | Onset `~157 ms` sebelum `0.997 s` |
| 02 | `malam,` | 1.320 | 1.920 | 0.600 | 40..58 | 0.9755 | exact | Diikuti jeda `0.940 s` (akustik `1.047 s`) |
| 03 | `lampu` | 2.860 | 3.660 | 0.800 | 86..110 | 0.9740 | exact | Onset `~88 ms` sebelum `2.948 s` |
| 04 | `lantai` | 3.660 | 4.140 | 0.480 | 110..124 | 0.8957 | exact | — |
| 05 | `tiga` | 4.140 | 4.520 | 0.380 | 124..136 | 0.9074 | exact | — |
| 06 | `gedung` | 4.520 | 4.860 | 0.340 | 136..146 | 0.9700 | exact | — |
| 07 | `tua` | 4.860 | 5.140 | 0.280 | 146..154 | 0.9725 | exact | — |
| 08 | `itu` | 5.140 | 5.560 | 0.420 | 154..167 | 0.9919 | exact | — |
| 09 | `selalu` | 5.560 | 6.740 | **1.180** | 167..202 | 0.9817 | exact | **Review manual:** menyerap hening #3 (`5.733–6.234 s`) |
| 10 | `menyala` | 6.740 | 7.200 | 0.460 | 202..216 | 0.8594 | exact | — |
| 11 | `sendiri.` | 7.200 | 7.720 | 0.520 | 216..232 | 0.9887 | exact | Diikuti `<short pause>` `1.480 s` (akustik `1.427 s`) |
| 12 | `Padahal` | 9.200 | 10.200 | **1.000** | 276..306 | 0.9801 | exact | **Review manual:** ekor masuk hening #5 (`9.881–10.604 s`) |
| 13 | `listriknya` | 10.200 | 11.200 | **1.000** | 306..336 | 0.8480 | exact | **Review manual:** onset `~0.40 s` sebelum `10.604 s` |
| 14 | `sudah` | 11.200 | 11.440 | 0.240 | 336..343 | 0.9824 | exact | — |
| 15 | `diputus` | 11.440 | 11.960 | 0.520 | 343..359 | 0.9850 | exact | — |
| 16 | `total` | 11.960 | 12.340 | 0.380 | 359..370 | 0.9750 | exact | — |
| 17 | `lima` | 12.340 | 13.100 | 0.760 | 370..393 | 0.8740 | exact | — |
| 18 | `tahun` | 13.100 | 13.460 | 0.360 | 393..404 | 0.9987 | exact | — |
| 19 | `lalu.` | 13.460 | 13.980 | 0.520 | 404..419 | 0.9968 | exact | Diikuti jeda `0.880 s` (akustik `1.274 s`) |
| 20 | `Tidak` | 14.860 | 15.400 | 0.540 | 446..462 | 0.9797 | exact | **Review manual:** onset `~0.31 s` sebelum `15.175 s` |
| 21 | `ada` | 15.400 | 15.540 | 0.140 | 462..466 | 0.9941 | exact | — |
| 22 | `yang` | 15.540 | 15.700 | 0.160 | 466..471 | 0.9982 | exact | — |
| 23 | `tahu` | 15.700 | 16.140 | 0.440 | 471..484 | 0.8531 | exact | — |
| 24 | `siapa` | 16.140 | 16.580 | 0.440 | 484..497 | 0.9842 | exact | — |
| 25 | `pelakunya.` | 16.580 | 17.140 | 0.560 | 497..514 | 0.9814 | exact | Ekor hening #7 (`17.293–17.730 s`) |

**Jeda `>= 0.25 s` pada `words.json`:**
- `0.940 s` antara `'malam,'` (`1.920 s`) dan `'lampu'` (`2.860 s`) — akustik `1.047 s`
- `1.480 s` antara `'sendiri.'` (`7.720 s`) dan `'Padahal'` (`9.200 s`) — akustik `1.427 s` (`<short pause>`)
- `0.880 s` antara `'lalu.'` (`13.980 s`) dan `'Tidak'` (`14.860 s`) — akustik `1.274 s`

---

## 12. Evaluasi Suara `Charon`

> **Status Resmi:** **`PENDING_USER_AUDIO_EVALUATION`**
> Evaluasi di bawah adalah observasi teknis dan pendengaran awal agent terhadap [aud01_raw.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/aud01_raw.wav). Keputusan penerimaan/penolakan serta penilaian akhir **wajib dilakukan langsung oleh user** dengan mendengarkan file audio mentah tersebut.

| # | Kriteria | Observasi Awal (Objektif) | Skor User (`1–5`) |
|---:|---|---|---:|
| 1 | **Kejelasan Bahasa Indonesia** | Tinggi — seluruh 26 kata terucap lengkap, verbatim, dan artikulasi konsonan bersih tanpa kata terpotong atau tertukar (`26/26` ASR exact). | _Menunggu user_ |
| 2 | **Naturalness & karakter vokal** | Bariton pria dalam, hangat, tenang, berwibawa; prosodi Bahasa Indonesia terasa natural tanpa kesan robotik kaku. | _Menunggu user_ |
| 3 | **Konsistensi suara** | Stabil dari awal hingga akhir (timbre, pitch, dan level konsisten; `LRA = 4.9 LU`). | _Menunggu user_ |
| 4 | **Kepatuhan terhadap `speech_metadata.style` & tag** | Baik — tag `<short pause>` dan instruksi `style` **tidak** dibacakan sebagai teks; keduanya diterjemahkan menjadi jeda hening `1.427 s` dan warna vokal tenang-misterius. | _Menunggu user_ |
| 5 | **Penyampaian rasa penasaran & misteri** | Kuat — penekanan halus pada `"malam,"`, `"sendiri."`, `"total"`, serta intonasi dingin/tenang pada penutup `"Tidak ada yang tahu siapa pelakunya."`. | _Menunggu user_ |
| 6 | **Tempo & pacing untuk Shorts** | **Sangat terukur / lambat** (`1.47 kata/dtk` keseluruhan; `32.0%` durasi berupa jeda). Sangat atmosferik, namun perlu dinilai user apakah cukup dinamis untuk menjaga *retention* Shorts `60–80 dtk`. | _Menunggu user_ |
| 7 | **Pelafalan tanda baca & kealamian jeda** | Jeda logis mengikuti struktur kalimat: setelah `"malam,"` (`1.047 s`), `<short pause>` setelah `"sendiri."` (`1.427 s`), jeda dramatis setelah `"Padahal"` (`0.723 s`), dan akhir `"lalu."` (`1.274 s`). | _Menunggu user_ |
| 8 | **Kenyamanan didengar** | Nyaman, tidak menusuk telinga, tidak *over-acting*, cocok untuk pendengaran berulang. | _Menunggu user_ |
| 9 | **Artefak audio** | Tidak terdeteksi clipping (`TPK = -4.8 dBFS`), tidak terdengar distorsi digital keras atau glitch menonjol; terdapat *soft breath* alami antar kalimat. | _Menunggu user_ |

---

## 13. Pemeriksaan Keamanan & Integritas Workspace

### 13.1 Audit Kebocoran Secret (Regex + Exact Raw `.env` Key Byte Scan in Memory)

Seluruh file output, cache, metadata, dan ledger dipindai secara offline terhadap pola prefix Google API key (`AIza*`) **dan** kecocokan byte eksak nilai mentah `.env` di memori (tanpa mencetak nilai key ke terminal/log/laporan):

| File | Ukuran (bytes) | `regex_hit` | `exact_key_hit` | Status |
|---|---:|---:|---:|---:|
| `production/.tts-cache/live-test-01/aud01_raw.wav` | `858,800` | `False` | `False` | **CLEAN** |
| `production/.tts-cache/entries/df4fa422...eff584.wav` | `858,800` | `False` | `False` | **CLEAN** |
| `production/.tts-cache/entries/df4fa422...eff584.meta.json` | `1,360` | `False` | `False` | **CLEAN** |
| `production/.tts-cache/vo.cache.json` | `619` | `False` | `False` | **CLEAN** |
| `production/.tts-cache/.tts-quota-log.json` | `1,648` | `False` | `False` | **CLEAN** |
| `production/.tts-cache/live-test-01/live_test_01_meta.json` | `5,706` | `False` | `False` | **CLEAN** |

- API key hanya dibaca dari `.env`, tidak pernah dicetak ke terminal, laporan, exception, maupun metadata cache.
- Seluruh output live berada di dalam `production/.tts-cache/` yang sudah dilindungi `.gitignore`.

### 13.2 Integritas File Workspace yang Tidak Boleh Diubah

| File | SHA-256 Prefix / Metadata | Status |
|---|---|---:|
| `references/reference_01.mp4` | `7B5F43B997501E13` | **Untouched** |
| `references/reference_02.mp4` | `B8438C0A135CE52C` | **Untouched** |
| `references/reference_03.mp4` | `EEEB0E60FAD9C19D` | **Untouched** |
| `production/content_registry.json` | `15A1FB1607F00823` | **Untouched** |
| `docs/narrator_voice_config.json` | `3039D2B9DF52C580` | **Untouched** |
| `docs/tts_quota_limits.json` | `2CF9DF6296977F99` | **Untouched** |
| `.env` | `677 B` · `2026-12-06 12.16.49` | **Untouched** |
| `.env.example` | `493 B` · `2026-12-06 12.17.51` | **Untouched** |

---

## 14. Keterbatasan Hasil

1. **Cakupan sampel tunggal:** Hanya menguji `AUD-01` (`26` kata, `17.73 s`) pada `1` voice (`Charon`). Belum menguji `AUD-02` s/d `AUD-04` (mis. pelafalan angka tahun, jam `WIB`, singkatan seperti `CCTV`/`KTP`, nama tempat Indonesia, serta dinamika horor/folklore/true-story durasi penuh `60–80 s`).
2. **Tempo aktual lebih lambat dari panduan awal:** Gaya `calm, curious, measured, slightly eerie` menghasilkan `1.47 kata/dtk` keseluruhan (`17.73 s` vs perkiraan kasar `10.4–13.0 s`). Temuan ini memperkuat aturan Phase 2.1 bahwa `2–2.5 kata/dtk` (`120–200 kata`) adalah **panduan awal fleksibel**, bukan formula kaku — dengan gaya setenang ini, Short `60–80 s` diperkirakan hanya menampung sekitar `~90–125 kata` kecuali arahan `style` meminta tempo sedikit lebih gesit.
3. **Presisi batas temporal Whisper:** `faster-whisper-small` menyerap 2 jeda hening internal (`#3` dan `#5`) serta mengawali beberapa kata sebelum onset akustik (`selalu`, `listriknya`, `Tidak`). Akurasi milidetik untuk subtitle karaoke perlu *silence-trimming / boundary snapping* atau peninjauan manual sebelum produksi episode.
4. **Loudness mentah `-22.1 LUFS`:** Masih lebih pelan dari target tayang YouTube Shorts (`~ -16.5 s/d -15.0 LUFS` untuk narasi) dan memerlukan gain-staging/mastering pada file turunan `narration_master.wav` saat mixing (file raw tetap tidak diubah).
5. **Tidak ada `WordInfo` native dari API:** Pipeline bergantung pada aligner lokal offline.
6. **Belum ada verifikasi silang dashboard:** Status kuota `1/10` baru mencerminkan ledger lokal; angka riil pada Google AI Studio perlu diperiksa manual oleh user.
7. **Kandidat voice lain belum diuji:** Belum ada perbandingan langsung antar-voice (`Charon` vs kandidat lain di `docs/NARRATOR_VOICE_BIBLE.md`).

---

## 15. Rekomendasi Tahap Berikutnya

1. **Evaluasi pendengaran langsung oleh user (wajib sebelum tahap lanjut):**
   - Putar [aud01_raw.wav](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/live-test-01/aud01_raw.wav).
   - Isi penilaian `1–5` pada 9 kriteria di Bagian 12 (khususnya: karakter suara `Charon`, nuansa misteri, dan apakah tempo `1.47 kata/dtk` terlalu lambat atau sudah pas).
2. **Cek silang kuota aktual Google AI Studio:**
   - Buka `https://aistudio.google.com/rate-limit` untuk memastikan sisa RPD riil sejalan dengan ledger lokal (`9` total / `8` usable, `reserve = 1`).
3. **Opsi jika melanjutkan Voice Audition (setelah izin eksplisit user):**
   - Untuk menghemat RPD (`10/hari`), **gabungkan `AUD-01..04` dalam 1 request multi-block per voice** (`1 RPD / voice`), sehingga 2–4 kandidat voice tetap jauh di bawah batas harian dan menjaga `reserve = 1`.
   - Jika `Charon` disukai tetapi terasa terlalu lambat, uji variasi arahan `speech_metadata.style` yang sedikit lebih *crisp/engaging* (tanpa pernah melakukan *time-stretch* pada WAV!).
4. **Perbaikan teknis opsional di fase offline berikutnya (sebelum produksi episode pertama):**
   - Tambahkan langkah *acoustic silence-snapping* / penandaan otomatis `needs_review` di `tts/aligner.py` saat durasi kata hasil Whisper tumpang tindih dengan interval hening (seperti temuan `selalu`, `Padahal`/`listriknya`, dan `Tidak` di Bagian 11.1).
   - Selaraskan field observability `request_info.transcript_word_count` di metadata cache agar memisahkan hitungan token mentah (`28`) vs `spoken_word_count` (`26`).
5. **Hentikan di sini — menunggu keputusan user:**
   - Belum ada audition multi-voice, belum ada penguncian voice, belum ada request API tambahan, dan belum ada produksi video sebelum ada instruksi eksplisit dari user.
