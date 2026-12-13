# PHASE 3A.1 — Gemini TTS Wire Contract Audit

> **Tanggal:** `2026-12-06`  
> **Lingkup:** Audit terbatas kontrak wire `POST /v1beta/interactions` terhadap dokumentasi resmi Google terkini sebelum otorisasi Phase 3B (*live API testing*), penguatan unit tests, serta klarifikasi akurasi word-level alignment.  
> **Live API Calls:** **`0`** (seluruh audit & pengujian berjalan 100% offline; **`0` kuota terpakai**).  
> **Status Akhir:** **`PHASE 3A.1 — VERIFIED`**

---

## 1. Referensi Dokumentasi Resmi yang Digunakan

1. **Speech Generation (Gemini API):** `https://ai.google.dev/gemini-api/docs/speech-generation`
2. **Model Reference (`gemini-3.8-flash-tts`):** `https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts`
3. **Rate Limits (Gemini API):** `https://ai.google.dev/gemini-api/docs/rate-limits`

> **Temuan penting tentang SDK Pydantic (`google-genai 3.7.0`):**  
> Model Pydantic internal SDK (`AudioResponseFormat`, `SpeechConfig`, `CreateModelInteraction`) **lebih permisif** daripada kontrak resmi `gemini-3.8-flash-tts` karena dipakai bersama model audio lain (mis. `lyria-3.5` memakai `response_format.delivery`) dan endpoint speech legacy (`language`). Terbukti langsung pada `test_01e`: `CreateModelInteraction.model_validate()` **meloloskan** `delivery: "inline"` dan `language: "id-ID"`, padahal keduanya tidak didokumentasikan pada contoh request TTS unary resmi. Karena itu, **validasi SDK Pydantic tidak boleh dianggap bukti penerimaan server**; ditambahkan guard independen `validate_wire_contract()` berbasis allowlist dokumentasi resmi. *(Verifikasi penerimaan server riil tetap menunggu Phase 3B.)*

---

## 2. Parameter Request: Sebelum vs. Sesudah Audit

### A. Matriks Perubahan Field

| Lokasi Payload | Field | Sebelum (Phase 3A) | Sesudah (Phase 3A.1) | Keputusan & Dasar Dokumentasi Resmi |
| :--- | :--- | :--- | :--- | :--- |
| Endpoint / routing | `api_version` | `"v1beta"` | **`"v1beta"`** | **Dipertahankan.** Wajib untuk Gemini 3.8 TTS via Interactions API (`POST /v1beta/interactions`). |
| Top-level | `model` | `"gemini-3.8-flash-tts"` *(atau explicit `flash-lite`)* | **`"gemini-3.8-flash-tts"`** *(tetap dapat dikonfigurasi)* | **Dipertahankan.** Didokumentasikan pada halaman `models/gemini-3.8-flash-tts`. |
| `input[0]` | `type` | `"user_input"` | **`"user_input"`** | **Dipertahankan.** Sesuai contoh Python SDK & REST `cURL` pada `speech-generation`. |
| `input[0].content[]` | `type`, `text` | `"text"`, verbatim + `<inline tag>` | **`"text"`, verbatim + `<inline tag>`** | **Dipertahankan.** Transcript berisi teks yang diucapkan saja; inline tag sesaat (`<short pause>`, `<sigh>`) diperbolehkan. |
| `input[0].content[].annotations[]` | `type`, `style` | `{"type": "speech_metadata", "style": "..."}` | **`{"type": "speech_metadata", "style": "..."}`** | **Dipertahankan.** Instruksi gaya berkelanjutan dikirim lewat `speech_metadata.style` (bukan di dalam teks transcript). |
| `response_format` | `type` | `"audio"` | **`"audio"`** | **Dipertahankan.** Diskriminator wajib objek `response_format` audio pada Interactions API. |
| `response_format` | `mime_type` | `"audio/wav"` | **`"audio/wav"`** | **Dipertahankan.** Didokumentasikan eksplisit sebagai format unary standar (WAV lengkap dengan header RIFF, 24 kHz, mono, 16-bit PCM). |
| `response_format` | `sample_rate` | Selalu dikirim (`24000`) | **Di-omit untuk default `24000` Hz; dikirim hanya jika override (`16000` / `8000` Hz)** | **Disederhanakan.** Default unary server sudah `24000` Hz; `sample_rate` (`24000`/`16000`/`8000`) adalah parameter opsional (`speech-generation`). Meng-omit nilai default meminimalkan permukaan wire. |
| `response_format` | **`delivery`** | `"inline"` | **DIHAPUS dari wire payload & `TTSRequest`** | **Dihapus.** Tidak didokumentasikan untuk request TTS unary di `speech-generation` maupun `models/gemini-3.8-flash-tts` (field generik `AudioResponseFormat` untuk model lain seperti `lyria-3.5`). Diblokir oleh `validate_wire_contract()`. |
| `response_format` | `bit_rate` | Tidak dikirim | **Tetap tidak dikirim & diblokir** | **Diblokir** untuk WAV uncompressed (hanya relevan untuk format terkompresi MP3/Opus). |
| `generation_config.speech_config` | Bentuk | Array `[{...}]` | **Array `[{"voice": "..."}]`** | **Dipertahankan.** Dokumentasi resmi single-speaker Interactions API menggunakan array `[{"voice": "<id>"}]`. |
| `generation_config.speech_config[0]` | **`language`** | `"id-ID"` | **DIHAPUS dari wire payload** *(dipertahankan hanya sebagai metadata internal aplikasi)* | **Dihapus dari wire.** Dokumentasi `speech-generation` menyatakan bahasa dideteksi otomatis (>130 bahasa Flash TTS, >100 bahasa Flash-Lite TTS) dan contoh resmi hanya mengirim `{"voice": "..."}`. `req.language` (`"id-ID"`) tetap disimpan lokal untuk hint `faster-whisper`, metadata `words.json`, dan isolasi metadata cache. |
| `rate-limits` | Reset & bucket | Midnight PT, per-project & per-model, fail-closed `null` | **Tidak berubah** | **Terverifikasi.** Sesuai `ai.google.dev/gemini-api/docs/rate-limits` (midnight Pacific Time, enforced per project). |

### B. Snapshot JSON Payload: Sebelum vs. Sesudah

**Sebelum (Phase 3A):**
```json
{
  "model": "gemini-3.8-flash-tts",
  "input": [
    {
      "type": "user_input",
      "content": [
        {
          "type": "text",
          "text": "Malam itu <short pause> pintu garasi terbuka perlahan.",
          "annotations": [
            {
              "type": "speech_metadata",
              "style": "suspenseful, restrained"
            }
          ]
        }
      ]
    }
  ],
  "response_format": {
    "type": "audio",
    "mime_type": "audio/wav",
    "sample_rate": 24000,
    "delivery": "inline"
  },
  "generation_config": {
    "speech_config": [
      {
        "voice": "Kore",
        "language": "id-ID"
      }
    ]
  }
}
```

**Sesudah (Phase 3A.1 — terverifikasi langsung dari `python -m tts.cli dry-run`):**
```json
{
  "model": "gemini-3.8-flash-tts",
  "input": [
    {
      "type": "user_input",
      "content": [
        {
          "type": "text",
          "text": "Malam itu <short pause> pintu garasi terbuka perlahan.",
          "annotations": [
            {
              "type": "speech_metadata",
              "style": "suspenseful, restrained"
            }
          ]
        }
      ]
    }
  ],
  "response_format": {
    "type": "audio",
    "mime_type": "audio/wav"
  },
  "generation_config": {
    "speech_config": [
      {
        "voice": "Kore"
      }
    ]
  }
}
```
*(Jika caller memilih `sample_rate=16000` atau `8000`, `response_format` menjadi `{"type": "audio", "mime_type": "audio/wav", "sample_rate": 16000}` — tetap tanpa `delivery`.)*

---

## 3. Klarifikasi Word-Level Alignment (Tanpa Mengganti Model)

Model alignment tetap **`faster-whisper-small` lokal (`local_files_only=True`)** melalui decode stdlib `wave` → `16 kHz mono float32` (melewati bug `PyAV 19.0.2`). Dokumentasi [PHASE3_TTS_IMPLEMENTATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3_TTS_IMPLEMENTATION_REPORT.md) diperjelas agar membedakan tiga hal yang berbeda:

1. **Exact transcript matching (pencocokan teks):** Apakah kata yang dikenali cocok urutannya dengan transcript referensi. Hasil `16/16` (`ratio=1.0`) pada klip uji lokal `reference_02_16k.wav` (Bahasa Inggris) **hanya** membuktikan pencocokan teks dan kelancaran pipeline.
2. **Word timestamp generation (pembentukan timestamp):** Apakah sistem menghasilkan pasangan `start`/`end`/`duration` monoton + `start_frame`/`end_frame` (`Math.round(seconds * 30)`) dari audio WAV aktual **tanpa** timestamp buatan/interpolasi (`fake_timestamps_generated=False`).
3. **Actual temporal boundary accuracy (akurasi batas waktu akustik riil):** Seberapa presisi milidetik awal/akhir tiap kata terhadap *onset/offset* fonem aktual yang terdengar manusia. **Angka `16/16` kata cocok BUKAN bukti akurasi batas waktu kata.** Validasi presisi timing **Bahasa Indonesia** pada audio **Gemini TTS aktual** masih **menunggu Phase 3B**.

---

## 4. Hasil Pengujian Offline (`28 / 28 PASSED`, `12.87 s`, `exit code 0`)

Dijalankan di dalam sandbox offline via `& '.\.venv-tts\Scripts\python.exe' -m pytest tests\test_tts_infrastructure.py -v --tb=short`:

| Aspek Penguatan Audit (Phase 3A.1) | Test Function | Status |
| :--- | :--- | :---: |
| Request menggunakan `v1beta` (tolak `v1` + cek dispatch `transport`) | `test_01_*`, `test_01b_*`, `test_01f_*` | **PASS** |
| Snapshot penuh payload wire final & `response_format` hanya field didukung (`type`, `mime_type`, opsional non-default `sample_rate`) | `test_01_sdk_version_and_interactions_request_construction`, `test_01f_*` | **PASS** |
| Single-speaker `speech_config` berbentuk array `[{"voice": "..."}]` (tolak bentuk dict) | `test_01_*`, `test_01e_*` | **PASS** |
| Blokir field tak terdokumentasi (`delivery`, `bit_rate`, `language`, `language_code`, extra annotation/top-level) **meski Pydantic SDK meloloskannya** | `test_01e_wire_contract_blocks_undocumented_fields_beyond_sdk_pydantic` | **PASS** |
| Model & voice tetap dapat dikonfigurasi (`flash`, explicit `flash-lite`, voice prebuilt & custom ID) + `language: "id-ID"` tetap tersimpan di metadata cache lokal | `test_01f_*`, `test_02_*`, `test_03_*` | **PASS** |
| Perilaku cache (`SHA-256`, hit/miss, invalidasi non-destruktif), quota manager (RPM/TPM/RPD, reset midnight PT PST/PDT, concurrency), WAV validation (double-WAV guard), error handling (`400/401/403/404/429/500/503/timeout`), redaction, alignment & CLI | `test_04_*` s.d. `test_18_*` (`22` test lain) | **PASS** |

- **Total:** **`28 passed in 12.87s` (`PYTEST_EXIT=0`)**.
- **CLI snapshot `tts.cli dry-run`:** Mengeluarkan `request_payload` bersih tanpa `delivery`, tanpa `language`, dan `live_quota_ready: false` *(tetap fail-closed)*.

---

## 5. Daftar File yang Diubah & Konfirmasi Non-Modifikasi

### File yang Diubah / Dibuat pada Phase 3A.1
1. [tts/config.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/config.py) — hapus `DEFAULT_DELIVERY`; tambah konstanta allowlist dokumentasi (`DOCUMENTED_TOP_LEVEL_KEYS`, `DOCUMENTED_RESPONSE_FORMAT_KEYS`, `DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS`, `DOCUMENTED_SPEECH_CONFIG_MULTI_KEYS`, `DOCUMENTED_SPEECH_METADATA_SINGLE_KEYS`, `DOCUMENTED_SPEECH_METADATA_MULTI_KEYS`, `UNDOCUMENTED_TTS_WIRE_FIELDS`).
2. [tts/client.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/client.py) — hapus `delivery` dari `TTSRequest`, wire `response_format`, & `request_to_cache_key()`; hapus `language` dari wire `generation_config.speech_config` *(tetap disimpan sebagai metadata internal aplikasi)*; omit default `sample_rate=24000` (kirim hanya jika `16000`/`8000`); tambah `validate_wire_contract()` dipanggil di `build_interactions_payload()` **dan** `GoogleGenAITransport.create_interaction()`.
3. [tts/cache.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cache.py) — hapus `"delivery": "inline"` dari default factory `CacheKeyInput.output_format` *(perilaku hit/miss, invalidasi non-destruktif, dan SHA-256 8-dimensi tidak berubah; `production/.tts-cache` memiliki `0` entri tersimpan)*.
4. [tts/\_\_init\_\_.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/__init__.py) — ekspor `validate_wire_contract`.
5. [tests/test_tts_infrastructure.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_tts_infrastructure.py) — perbarui `test_01` dengan snapshot JSON eksak + tambah `test_01e` & `test_01f` (`26 → 28` tests).
6. [docs/PHASE3_TTS_IMPLEMENTATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3_TTS_IMPLEMENTATION_REPORT.md) — perbarui contoh payload §2, catat keterbatasan Pydantic SDK, dan pisahkan 3 dimensi evaluasi word-level alignment di §5 & §6.
7. [docs/PHASE3A_1_WIRE_CONTRACT_AUDIT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3A_1_WIRE_CONTRACT_AUDIT.md) — laporan audit ini *(baru)*.

### Konfirmasi Integritas & Batasan (`0` Live API Call)
- **Live Gemini API calls:** **`0`** (kuota pengguna 100% utuh; tidak ada voice audition).
- **`.env` & `.env.example`:** Tidak dibaca ke output, tidak diubah (`2026-12-06 12:16:49` `677 B` / `12:17:51` `493 B`).
- **Python global & `.venv-rea`:** Tidak diubah (`global google-genai=3.2.0`, `.venv-rea cv2=4.14.0`).
- **Video, subtitle, registry, blueprint, referensi:** Tidak diubah — `reference_01.mp4` (`7B5F43B997501E13`), `reference_02.mp4` (`B8438C0A135CE52C`), `reference_03.mp4` (`EEEB0E60FAD9C19D`), `content_registry.json` (`15A1FB1607F00823`), `narrator_voice_config.json` (`3039D2B9DF52C580`), `CHANNEL_VISUAL_BIBLE.md` (`18C345CCEAB364C3`), `STYLE_BLUEPRINT.md` (`636AA11CDBE0D7C2`).
- **Historical `DECISION_LOG.md`:** Tidak dicari, tidak dibaca, tidak diubah.

---

**`PHASE 3A.1 — VERIFIED`**
