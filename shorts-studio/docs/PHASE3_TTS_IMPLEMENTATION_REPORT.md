# PHASE 3A — Gemini TTS Infrastructure Implementation Report

> **Tanggal:** `2026-12-06`  
> **Lingkup:** Implementasi infrastruktur Gemini 3.8 TTS & local word-level alignment + pengujian unit offline **tanpa live Gemini API call**.  
> **Status Live API:** **BELUM DIUJI (0 live API call, 0 kuota terpakai).** Hanya mock & fixture lokal yang diuji pada tahap ini.  
> **Status Akhir:** **`PHASE 3A — IMPLEMENTATION COMPLETE`**

---

## 1. Ringkasan Eksekutif & Acuan Kreatif

Infrastruktur Text-to-Speech untuk Antigravity 3D Shorts Studio telah dibangun pada paket Python terisolasi `tts/` dengan virtual environment khusus **`.venv-tts`** (`CPython 3.12.16`, `google-genai==3.7.0 >= 2.25.0`, `faster-whisper==1.2.1`), mengacu penuh pada:
- [STYLE_BLUEPRINT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/STYLE_BLUEPRINT.md) *(Phase 2.1 VERIFIED)*
- [CHANNEL_VISUAL_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/CHANNEL_VISUAL_BIBLE.md) *(Phase 2.1 VERIFIED)*
- [NARRATOR_VOICE_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md), [narrator_voice_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json), dan [TTS_QUOTA_AND_CACHE_SPEC.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/TTS_QUOTA_AND_CACHE_SPEC.md)

Prinsip inti yang dipertahankan secara teknis:
- **Single narrator** sebagai default (`third_person`, Bahasa Indonesia `id-ID`; multi-speaker diblokir kecuali `allow_multi_speaker=True`).
- **Model primary `gemini-3.8-flash-tts`**; `gemini-3.8-flash-lite-tts` nonaktif secara default dan **tidak pernah** dipakai sebagai auto-fallback tanpa konfigurasi eksplisit (`allow_flash_lite=True`).
- **Panduan durasi lunak** (`60–80 detik`, maks `90 detik`, estimasi awal `~2–2,5 kata/detik` / `~120–200 kata` hanya dicatat sebagai panduan informatif pada `dry_run()`, **bukan** pemaksaan jumlah kata/kecepatan).
- **Narration-first:** WAV asli disimpan langsung dari respons unary (`RIFF/WAVE` tervalidasi, **tanpa** menambahkan header WAV kedua); **tidak ada** *time-stretch* atau *pitch-shift*.

---

## 2. Verifikasi Kompatibilitas API & SDK (`google-genai 3.7.0`)

Hasil verifikasi terhadap dokumentasi resmi Google (`ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts`, `speech-generation`, `rate-limits`) dan introspeksi langsung skema Pydantic `google.genai.interactions.CreateModelInteraction` pada SDK terpasang:

- **API version:** `v1beta` (wajib; versi lain ditolak oleh `validate_api_version()`).
- **Model terdaftar di enum SDK:** `gemini-3.8-flash-tts` dan `gemini-3.8-flash-lite-tts`.
- **Struktur payload Interactions API (`client.interactions.create`):**
  ```json
  {
    "model": "gemini-3.8-flash-tts",
    "input": [
      {
        "type": "user_input",
        "content": [
          {
            "type": "text",
            "text": "Malam itu, <short pause> pintu garasi terbuka perlahan. <sigh>",
            "annotations": [
              {
                "type": "speech_metadata",
                "style": "suspenseful, restrained, calm third-person narrator"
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
        { "voice": "<AUDITIONED_VOICE_ID>" }
      ]
    }
  }
  ```
  *(Updated in **Phase 3A.1 Wire Contract Audit** — see [PHASE3A_1_WIRE_CONTRACT_AUDIT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3A_1_WIRE_CONTRACT_AUDIT.md): removed undocumented `response_format.delivery` and `speech_config[].language` from the wire payload; default `sample_rate` 24 kHz is omitted unless overriding with `16000`/`8000` Hz. Internal `id-ID` metadata remains preserved locally for aligner/cache/`words.json`.)*
- **Pengamanan khusus `google-genai 3.x`:**
  - `automatic_continuation=False` agar SDK tidak memicu hop lanjutan tak terbudget pada kuota Free Tier.
  - `http_options={"api_version": "v1beta", "retry_options": {"attempts": 1}}` agar retry internal SDK tidak memotong kontrol `QuotaManager` / handler `429 RPD` / guard `timeout`.
  - Validasi payload ganda (100% offline): (1) allowlist ketat `validate_wire_contract()` berdasarkan dokumentasi resmi `ai.google.dev` (menolak field lintas-model seperti `delivery`/`language`/`bit_rate`), dan (2) cross-check `CreateModelInteraction.model_validate(payload)`. **Catatan:** validasi SDK Pydantic **bukan** bukti bahwa server menerima setiap field opsional — verifikasi server aktual menunggu Phase 3B.
  - Mendukung blok majemuk (`voice_direction.json` → beberapa `TextContent` dalam **1 request tunggal per Short**) dengan tetap memakai **satu** `voice` narator.
  - Guard transcript verbatim menolak instruksi panggung tak terpisah seperti `[whispered]`, `(suspenseful)`, `"Say this:"`, atau `"Bacakan dengan gaya:"`, sambil mengizinkan inline vocal tags sesaat (`<short pause>`, `<sigh>`, `<breath>`, dll.).
  - Ekstraksi audio mendukung ketiga layout `Interaction` (`output_audio`, `steps[*].content[*]`, `outputs[*]`).

---

## 3. Arsitektur & Daftar Berkas yang Dibuat / Diubah

Seluruh berkas baru bersifat aditif; tidak ada file engine video, subtitle, registry, atau referensi yang diubah.

| Berkas | Ukuran | Peran |
| :--- | --: | :--- |
| [tts/\_\_init\_\_.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/__init__.py) | `3,547 B` | Ekspor publik API paket `tts`. |
| [tts/config.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/config.py) | `15,828 B` | Loader `.env` aman (*boolean-only status*, mendaftarkan secret ke redactor), `NarratorProfileConfig`, `QuotaConfig` (fail-closed `None` default), cek versi `google-genai >= 2.25.0`, allowlist model & `v1beta`, helper `<inline tag>`. |
| [tts/redact.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/redact.py) | `4,810 B` | Redaksi `GEMINI_API_KEY`, pola `AIza...`, header `x-goog-api-key` / `Authorization` / `Bearer`, query `?key=`, `SecretRedactingFilter` untuk `logging`, dan `redact_mapping()` rekursif untuk metadata & ledger. |
| [tts/errors.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/errors.py) | `17,442 B` | Hierarki exception terketik: HTTP `400`, `401/403`, `404`, `429 RESOURCE_EXHAUSTED` (klasifikasi `rpd` / `rpm` / `tpm` / `unknown` + parser `Retry-After` numerik/HTTP-date & `RetryInfo.retryDelay`), `500/503`, `Timeout` (`server_state_unknown=True`), `ConnectionError` (`pre_send` vs mid-flight), `InvalidAudioError`, `ContinuationError`. |
| [tts/wav_utils.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/wav_utils.py) | `16,687 B` | Parser & validator `RIFF/WAVE` ketat (mendukung subchunk `JUNK`/`LIST`, cek silang stdlib `wave`, **deteksi double-wrapped WAV** `data[:12] == RIFF....WAVE`, cek truncasi/PCM mentah/all-zero), simpan WAV atomik verbatim tanpa header kedua, decoder stdlib `wave` → `16 kHz mono float32` (melewati PyAV!). |
| [tts/cache.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cache.py) | `15,048 B` | Cache `SHA-256` persisten (`production/.tts-cache/`, sudah di-`.gitignore`): canonical JSON (`transcript`, `blocks`, `model`, `voice`, `speech_style`, `inline_vocal_tags`, `api_version`, `output_format`, `language`), simpan `.wav` + `.meta.json` + indeks `vo.cache.json`. Deteksi file korup/checksum mismatch **tanpa pernah menghapus cache yang ada**. |
| [tts/quota.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/quota.py) | `30,909 B` | `QuotaManager` timezone-aware (`ZoneInfo("America/Los_Angeles")`, reset RPD midnight Pacific Time otomatis PST/PDT!), rolling 60s RPM & TPM (termasuk rekonsiliasi token aktual), isolasi bucket `(project_id, model_id)`, ledger `.tts-quota-log.json`, lock `RLock` + file lock lintas proses (`msvcrt.locking` Windows / `fcntl.flock` POSIX), **fail-closed** memblokir mode `live` bila limit dashboard belum diisi/terverifikasi. |
| [tts/client.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/client.py) | `37,673 B` | `GeminiTTSClient`, `GoogleGenAITransport`, `build_interactions_payload()`, `dry_run()`, `synthesize()` dengan integrasi cache, guard kuota live, validasi WAV, retry terbatas (`Retry-After` / exponential backoff), halt instan pada `429 RPD`, dan **nol blind retry** pada `Timeout` / status server tak diketahui. |
| [tts/aligner.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/aligner.py) | `23,279 B` | Aligner lokal berbasis `wave` → `float32 16 kHz mono` + `faster-whisper` (`local_files_only=True`), pencocokan urutan kata ke transcript asli (termasuk kata ulang `tiba-tiba` & *order-preserving monotonic fuzzy DP*), **tanpa mengarang timestamp palsu** untuk kata yang hilang/mismatch, keluaran dual-kompatibel (`start`/`end`/`duration`/`index`/`word` + seluruh field `WordTiming`/`WordsManifest` Remotion dengan `frame_at(s, fps) = math.floor(s * fps + 0.5)` setara JS `Math.round`). |
| [tts/cli.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) | `6,646 B` | CLI aman (`check`, `quota`, `cache`, `dry-run`, `align`) — default offline, nol cetak secret. |
| [tts/requirements.txt](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/requirements.txt) | `301 B` | Daftar dependensi terisolasi untuk `.venv-tts`. |
| [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) | `1,594 B` | Konfigurasi kuota **non-secret** (`rpm: null, tpm: null, rpd: null, verified_from_dashboard: false` — wajib diisi dari dashboard AI Studio sebelum mode live). |
| [scripts/setup-tts-venv.ps1](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/setup-tts-venv.ps1) | `972 B` | Skrip reproduksi `.venv-tts` (`Python 3.12` via `uv`). |
| [tests/test_tts_infrastructure.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_tts_infrastructure.py) | `54,089 B` | Suite 26 unit/integration test offline (mencakup seluruh 17 kategori wajib + smoke test CLI). |

---

## 4. Runtime & Dependensi Terisolasi

- **Environment baru:** `.venv-tts` (`CPython 3.12.16`, ter-ignore oleh `.gitignore` baris `27`: `.venv-*/`).
- **Pemeriksaan konsistensi:** `uv pip check --python .venv-tts\Scripts\python.exe` → **`Checked 49 packages in 25ms — All installed packages are compatible` (0 warning)**.
- **Paket inti terpasang di `.venv-tts`:** `google-genai==3.7.0`, `faster-whisper==1.2.1`, `ctranslate2==4.9.2`, `onnxruntime==1.32.0`, `av==19.0.2`, `numpy==2.5.5`, `pydantic==2.14.4`, `python-dotenv==1.2.4`, `tzdata==2026.6`, `pytest==9.2.0`, `httpx2==2.18.0`.
- **Isolasi terverifikasi:**
  - Python global (`C:\Python314`): **tidak diubah** (`google-genai==3.2.0` tetap).
  - `.venv-rea` (`Python 3.12.16`): **tidak diubah** (`cv2==4.14.0` OK).
  - `.env` & `.env.example`: **tidak diubah** (`.env` terdeteksi ada & `GEMINI_API_KEY` non-empty via status boolean saja — nilai key tidak pernah dibaca ke output/log).

---

## 5. Hasil Pengujian Offline (`26 / 26 PASSED`, `0` Live API Call)

Dijalankan di dalam sandbox offline (`& '.\.venv-tts\Scripts\python.exe' -m pytest tests\test_tts_infrastructure.py -v --tb=short`): **`26 passed in 15.84s` (`exit code 0`)**.

| # | Kategori Wajib | Test Function(s) | Status | Catatan |
| :-: | :--- | :--- | :---: | :--- |
| 1 | API client request construction | `test_01_sdk_version_and_interactions_request_construction`, `test_01b_*`, `test_01c_*`, `test_01d_*` | **PASS** | Lolos `CreateModelInteraction.model_validate` (`google-genai 3.7.0`), `v1beta`, multi-block 1 request, 3 layout respons audio, blokir stage directions di transcript. |
| 2 | Pemilihan model | `test_02_model_selection_guards`, `test_02b_no_auto_fallback_from_flash_to_lite_on_error` | **PASS** | Primary `gemini-3.8-flash-tts`; Flash-Lite ditolak tanpa `allow_flash_lite=True`; nol auto-fallback saat error 503. |
| 3 | Pemilihan voice & style | `test_03_voice_style_and_single_narrator_default` | **PASS** | Single narrator default, multi-speaker ditolak, `speech_metadata.style` terpisah, kompatibel dengan `narrator_voice_config.json`. |
| 4 | WAV validation | `test_04_wav_validation_and_double_wav_guard` | **PASS** | Validasi RIFF/WAVE, subchunk `JUNK`, tolak empty/raw PCM/truncated/zero-data/silent, **tolak double-wrapped WAV**, simpan bytes verbatim. |
| 5 | Cache hit / miss | `test_05_cache_hit_and_miss` | **PASS** | Hit kedua: `attempts=0`, mock count tetap `1`, konsumsi RPD tetap `1`, metadata lengkap & bebas secret. |
| 6 | Cache invalidation | `test_06_cache_invalidation_non_destructive` | **PASS** | Checksum mismatch, WAV korup, JSON korup, field hilang, fingerprint mismatch → semua `hit=False` & **file tidak dihapus**. |
| 7 | SHA-256 consistency | `test_07_sha256_fingerprint_consistency` | **PASS** | Normalisasi CRLF/spasi konsisten; ubah transcript/model/voice/style/inline tag/api_version/sample_rate/language menghasilkan hash berbeda. |
| 8 | Daily quota tracking | `test_08_*`, `test_08b_*`, `test_08c_*`, `test_08d_*` | **PASS** | Mode `live` diblokir saat config unverified/null; `mock` & `dry_run` tetap jalan; reset RPD tepat midnight Pacific Time (PST `08:00 UTC` & PDT `07:00 UTC`, **tidak** reset saat midnight WIB `17:00 UTC`); isolasi per-model & per-project; persistensi lintas restart; 12 thread paralel vs `rpd=4` meloloskan tepat `4`. |
| 9 | RPM limiting | `test_09_rpm_rolling_window_and_spacing` | **PASS** | Rolling window 60 detik + optional `min_request_spacing_seconds` presisi (deterministic fake clock). |
| 10 | TPM limiting | `test_10_tpm_rolling_window_and_reconciliation` | **PASS** | Tolak single request > TPM; rolling window 60s + rekonsiliasi `usage.total_tokens` aktual. |
| 11 | HTTP 429 handling | `test_11_http_429_parsing_and_rpd_immediate_halt` | **PASS** | Bedakan `rpd`/`rpm`/`tpm`/`unknown`; baca `Retry-After` (angka & HTTP-date) + `RetryInfo.retryDelay`; `429 RPD` langsung stop (`0` retry) hingga midnight PT atau rekonfigurasi limit. |
| 12 | Retry & backoff + error HTTP | `test_12_retry_backoff_and_http_error_mapping` | **PASS** | `429 RPM` patuhi `Retry-After=9s`; `500/503` exponential backoff `2s, 4s` lalu stop di `max_retries=2`; `400/401/403/404`/empty audio gagal tanpa retry; `pre_send` connect error retry terbatas; mid-flight disconnect tidak blind retry. |
| 13 | Timeout | `test_13_timeout_refuses_blind_retry_and_preserves_rpd` | **PASS** | `server_state_unknown=True`, `attempts=1` (**0 blind retry**), slot RPD tetap tereservasi secara konservatif. |
| 14 | Secret redaction | `test_14_secret_redaction_across_logs_errors_cache_and_ledger` | **PASS** | `AIza...`, `Bearer`, `x-goog-api-key`, `?key=`, & custom secret tersensor di log, exception, metadata cache, dan ledger kuota; `.env` diverifikasi boolean-only. |
| 15 | Word-level alignment | `test_15_*`, `test_15b_real_cached_faster_whisper_on_local_dummy_wav` | **PASS** | Decode `wave` → `16 kHz mono float32` (24k mono & 48k stereo, WAV asli utuh); compound `tiba-tiba` & strip `<short pause>`; **`faster-whisper-small` lokal berjalan sukses tanpa PyAV crash**. |
| 16 | Transcript mismatch | `test_16_transcript_mismatch_never_fabricates_timestamps` | **PASS** | Kata hilang/tak cocok masuk `unaligned_reference_words` (`start=None, end=None, duration=None`), `fake_timestamps_generated=False`, `status="needs_review"`, monotonic fuzzy DP cocokkan `"padam" ↔ "padan"` meski panjang blok `replace` tak sama (`2 vs 3`). |
| 17 | Subtitle `words.json` compat | `test_17_subtitle_words_json_compatibility_and_js_math_round` | **PASS** | Paritas JS `Math.round` (`frame_at(2.5, 1) == 3`), seluruh field Phase 3 & `WordTiming`/`WordsManifest` hadir, deteksi drift aktif. |
| + | CLI offline smoke test | `test_18_cli_offline_commands` | **PASS** | `tts.cli check` & `tts.cli dry-run` berjalan offline (`exit 0`, nol secret). |

### Uji Tambahan *Real-Speech Alignment* & Paritas Node.js (100% Offline)
- Sampel lokal `6.2 detik` dari WAV scratch `reference_02_16k.wav` (Bahasa Inggris) dengan `faster-whisper-small` (`local_files_only=True`):
  - **Exact transcript matching (pencocokan teks):** **`16/16` kata cocok eksak** terhadap transcript referensi (`status=aligned`, `ratio=1.0`, `fuzzy=0`, `low_conf=0`, `val_errs=0`).
  - **Word timestamp generation (pembentukan timestamp):** Menghasilkan timestamp `start`/`end`/`duration` monoton dari audio WAV aktual tanpa crash PyAV dan **tanpa timestamp buatan** (`fake_timestamps_generated=False`), serta lolos paritas **Node.js v24.18.0** (`NODE_MATH_ROUND_PARITY ok=true words=16 dur_frame_ok=true`).
  - **Actual temporal boundary accuracy (akurasi batas waktu akustik riil): BELUM DIVERIFIKASI.** Kecocokan `16/16` kata **hanya** membuktikan pencocokan teks dan kelancaran pipeline; presisi batas milidetik awal/akhir kata terhadap *ground-truth* fonem/pendengaran manusia — khususnya pada **audio Gemini TTS Bahasa Indonesia aktual** — **masih menunggu Phase 3B**.

*(Catatan perbaikan saat test run #1 → #2: 24/26 lulus langsung; `test_16` menyingkap peningkatan penting pada `tts/aligner.py` untuk memasangkan kata fuzzy secara monoton pada blok `replace` berpanjang tak sama, dan `test_18` memiliki typo hitung `6 → 5` kata. Setelah diperbaiki, 26/26 lulus penuh.)*

---

## 6. Keterbatasan & Rekomendasi (Sebelum Phase 3B Live Audition)

1. **Integrasi live API belum diuji (sesuai batasan Phase 3A):** Semua hasil sukses di atas berasal dari validasi skema SDK + mock transport lokal. Kontrak wire aktual server Google (termasuk apakah `gemini-3.8-flash-tts` mengisi `interaction.output_audio` vs `steps`, format detail payload `429` riil, dan kualitas pelafalan Bahasa Indonesia) baru dapat diverifikasi setelah live testing/audition disetujui.
2. **Konfigurasi kuota live sengaja `null` (fail-closed):** Sebelum live testing, isi nilai aktual `rpm`, `tpm`, dan `rpd` dari [Google AI Studio Rate Limits](https://aistudio.google.com/rate-limit) pada [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) dan ubah `verified_from_dashboard: true`.
3. **Keterbatasan aligner lokal (`faster-whisper-small` CPU `int8`) — bedakan 3 dimensi evaluasi:**
   - **Exact transcript matching:** Diuji offline (`16/16` pada klip bahasa Inggris lokal `reference_02_16k.wav`), **bukan** bukti akurasi batas waktu.
   - **Word timestamp generation:** Menghasilkan `start`/`end`/`duration` monoton & bebas crash PyAV (`wave` → `float32 16 kHz mono`), tanpa mengarang timestamp bagi kata hilang/mismatch.
   - **Actual temporal boundary accuracy:** **Belum diukur / belum tervalidasi.** Timestamp DTW Whisper `small` lazim memiliki deviasi batas kata `~30–80 ms` (~1–2 frame @ 30 FPS) dan dapat terpengaruh bisikan cepat, istilah lokal/folklore, atau angka (`03.17 WIB`). **Validasi timing Bahasa Indonesia pada audio Gemini TTS aktual menunggu Phase 3B.**
   - **Opsi peningkatan jika akurasi audition ID nanti kurang memadai *(belum diunduh — butuh persetujuan ukuran model)*:**
     1. Uji apakah respons live Gemini 3.8 TTS menyertakan anotasi `WordInfo` native (terlihat di tipe SDK `google-genai 3.7.0`, belum terkonfirmasi di server TTS).
     2. Naikkan model `faster-whisper` ke `medium` (`~1.5 GB`) atau `large-v3-turbo` (`~1.6 GB`).
     3. Tambahkan *phoneme forced aligner* (WhisperX / `wav2vec2` Bahasa Indonesia / MMS-300M) untuk mengunci batas kata ketat terhadap transcript referensi.
4. **Catatan `PyAV 19.0.2`:** Terpasang di `.venv-tts` sebagai dependensi transitif `faster-whisper 1.2.1`, namun **dilewati sepenuhnya** oleh `decode_wav_to_16k_mono_float32()` (stdlib `wave` + `numpy`).
5. **Resampler ringan di `.venv-tts`:** `scipy` tidak diinstal untuk menjaga ukuran `.venv-tts` ramping; `decode_wav_to_16k_mono_float32()` memakai `np.interp` untuk konversi `24 kHz → 16 kHz` (cukup baik untuk ASR; WAV asli `24 kHz` untuk video **tidak pernah** diubah).
6. **File lock `production/.tts-cache/.tts-quota-log.json.lock`:** 1 byte otomatis terbuat saat `tts.cli check` membaca status kuota (sudah masuk `.gitignore` via `**/.tts-cache/`).

---

## 7. Status Acceptance Criteria Phase 3A

| Acceptance Criterion | Status | Bukti |
| :--- | :---: | :--- |
| TTS client dapat membangun request valid | **PASS** | `build_interactions_payload()` lolos `CreateModelInteraction.model_validate` (`test_01*`). |
| API version telah benar menggunakan `v1beta` | **PASS** | Ditegakkan di `validate_api_version()`, `GoogleGenAITransport`, dan `test_01b`. |
| Output WAV validator berfungsi | **PASS** | Validasi RIFF/WAVE + blokir double-WAV (`test_04`). |
| Rate limiter & quota manager lolos unit tests | **PASS** | RPM, TPM, RPD, reset midnight PT (PST/PDT), thread safety, fail-closed (`test_08*`–`test_10`). |
| SHA-256 cache lolos unit tests | **PASS** | Hit/miss, invalidasi non-destruktif, konsistensi 8 dimensi hash (`test_05`–`test_07`). |
| Error handling lolos unit tests | **PASS** | 400, 401/403, 404, 429 (RPD vs RPM/TPM + `Retry-After`), 500/503, timeout, connection, empty audio (`test_11`–`test_13`). |
| Word-level alignment dapat diuji secara lokal | **PASS** | Decode stdlib `wave` + `faster-whisper-small` offline (`test_15`, `test_15b`, `test_16`, + klip riil 16/16 eksak). |
| Subtitle `words.json` kompatibel | **PASS** | Dual fields + JS `Math.round` parity via Node.js v24 (`test_17` + parity check). |
| Tidak ada API key yang bocor ke log | **PASS** | Tersensor di log, error, cache meta, & ledger; `.env` boolean-only (`test_14`). |
| Semua unit tests lulus | **PASS** | `26 passed in 15.84s` (`exit code 0`). |
| Tidak ada live API call | **PASS** | Dijalankan penuh di sandbox offline; `0` panggilan API, `0` kuota terpakai. |

---

## 8. Konfirmasi Integritas & Non-Modifikasi

- **Video referensi (untouched):** `reference_01.mp4` (`7B5F43B997501E13`), `reference_02.mp4` (`B8438C0A135CE52C`), `reference_03.mp4` (`EEEB0E60FAD9C19D`).
- **Content registry (untouched):** [content_registry.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/content_registry.json) (`15A1FB1607F00823`, `items=0`, `daily_sessions=0`).
- **Blueprint & voice config (untouched):** `STYLE_BLUEPRINT.md` (`636AA11CDBE0D7C2`), `CHANNEL_VISUAL_BIBLE.md` (`18C345CCEAB364C3`), `docs/narrator_voice_config.json` (`3039D2B9DF52C580`).
- **Engine video (`cartoon-short-kit/src/`):** 0 file dimodifikasi.
- **`.env` & `.env.example`:** Tidak dimodifikasi dan isi secret tidak dicetak.
- **Historical `DECISION_LOG.md`:** Tidak dicari, tidak dibaca, tidak diubah.

---

**`PHASE 3A — IMPLEMENTATION COMPLETE`**
