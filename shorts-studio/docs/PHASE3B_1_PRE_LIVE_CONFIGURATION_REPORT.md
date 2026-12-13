# PHASE 3B.1 — Pre-Live Configuration Update & Quota Audit Report

> **Tanggal:** `2026-12-06` (`21:31 WIB` / `14:31 UTC`)  
> **Lingkup:** Pembaruan konfigurasi kuota aktual dari dashboard Google AI Studio pengguna, audit kode `QuotaManager` (dengan perbaikan minimal berbasis bukti), serta verifikasi kesiapan offline.  
> **Sumber Data Kuota:** Dashboard Google AI Studio (`https://aistudio.google.com/rate-limit`), diverifikasi oleh pengguna pada `2026-12-06`.  
> **Live Gemini API Calls:** **`0`** *(BELUM dijalankan — `primary_live_quota_ready: true` **BUKAN** izin memanggil live API!)*.  
> **Status Akhir:** **`PHASE 3B.1 — READY (OFFLINE VERIFIED; AWAITING EXPLICIT APPROVAL FOR LIVE TEST #1)`**

---

## 1. Ringkasan Perubahan Konfigurasi

- **Backup dibuat sebelum perubahan:** [docs/tts_quota_limits.json.pre-3b1.bak](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json.pre-3b1.bak) (`SHA256[0:16]: 6B0BAF1D9FFD3032`, identik dengan versi awal sebelum Phase 3B.1).
- **Konfigurasi diperbarui:** [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) (`SHA256[0:16]: 2CF9DF6296977F99`).
- **Project identifier dipertahankan:** `default_ai_studio_project` (tidak mengarang project ID baru; tercantum di top-level dan di kedua blok model).
- **Basis TPM dicatat eksplisit:** `"tpm_basis": "input_tokens_per_minute"` (sesuai dokumentasi resmi `https://ai.google.dev/gemini-api/docs/rate-limits`).
- **Kedua model tetap terpisah** menjadi dua bucket independen (`default_ai_studio_project::gemini-3.8-flash-tts` dan `default_ai_studio_project::gemini-3.8-flash-lite-tts`) — **tidak** digabung menjadi pool `20 RPD`.

---

## 2. Nilai RPM, TPM, dan RPD Kedua Model (Terpisah)

| Parameter | `gemini-3.8-flash-tts` *(Primary)* | `gemini-3.8-flash-lite-tts` *(Optional)* |
| :--- | :---: | :---: |
| `project_id` | `default_ai_studio_project` | `default_ai_studio_project` |
| `bucket_key` | `default_ai_studio_project::gemini-3.8-flash-tts` | `default_ai_studio_project::gemini-3.8-flash-lite-tts` |
| `enabled` | **`true`** | **`false`** *(tetap nonaktif!)* |
| `role` | `primary` | `optional_explicit_only` |
| **`rpm`** | **`3`** | **`3`** |
| **`tpm`** *(input tokens/min)* | **`10000`** | **`10000`** |
| **`rpd`** *(per PT day)* | **`10`** | **`10`** |
| `reserve_rpd_for_retakes` | **`1`** *(tetap)* | **`1`** *(tetap)* |
| `rpd_usable_without_reserve` | **`9`** | **`9`** *(saat dinonaktifkan: `0` diizinkan)* |
| `min_total_rpd_required_with_reserve` | **`2`** *(1 request + 1 reserve)* | **`2`** |
| `min_request_spacing_seconds` | **`22`** | **`22`** |
| `verified_from_dashboard` | **`true`** | **`true`** |
| `verified_at` | `2026-12-06T14:27:36Z` | `2026-12-06T14:27:36Z` |

---

## 3. Status `verified_from_dashboard`

- `gemini-3.8-flash-tts`: **`true`** (`verified_at: 2026-12-06T14:27:36Z`, diverifikasi pengguna dari dashboard AI Studio).
- `gemini-3.8-flash-lite-tts`: **`true`** (`verified_at: 2026-12-06T14:27:36Z`, diverifikasi pengguna — **namun `enabled` tetap `false`** sehingga tetap terblokir sampai diaktifkan secara eksplisit & lulus audition).

---

## 4. Hasil Audit `QuotaManager` (10 Butir + 2 Bug Nyata Diperbaiki Minimal)

Berkas diaudit: [tts/quota.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/quota.py), [tts/config.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/config.py), [tts/client.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/client.py), [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json).

### A. Dua Bug / Celah Nyata yang Ditemukan & Diperbaiki Minimal

1. **BUG #1 — TPM ikut menghitung token *output audio* (`tts/quota.py:585`):**
   - *Bukti:* `record_success()` sebelumnya menulis `rec["tokens"] = actual_total` (`input_tokens + output_tokens`) ke dalam `recent_requests` jendela rolling 60 detik TPM.
   - *Dasar dokumentasi resmi (`ai.google.dev/gemini-api/docs/rate-limits`):* TPM Gemini API menghitung **input tokens per minute** (termasuk cached input 1:1) — bukan output token audio.
   - *Dampak:* Audio TTS berdurasi ~60–80 dtk menghasilkan ribuan output token; mencampurnya ke jendela TPM input menyebabkan *false throttling* pada request valid berikutnya.
   - *Perbaikan minimal:* `tokens_input`, `tokens_output`, dan `tokens_total` tetap dicatat terpisah pada ledger harian & event log untuk transparansi penuh, tetapi jendela rolling 60 dtk TPM (`rec["input_tokens"]` / `rec["tokens"]`) kini direkonsiliasi **hanya dengan `input_tokens`** (atau tetap `reservation.estimated_tokens` jika `input_tokens` tidak dikembalikan). Teruji pada `test_10` (`output_tokens=3400` tidak mencemari jendela TPM `input_tokens=80`).

2. **BUG #2 — `respect_reserve` sebelumnya default `False` (`tts/quota.py:355` & `tts/client.py:828`):**
   - *Bukti:* `acquire(..., respect_reserve: bool = False)` dan `synthesize(..., respect_reserve: bool = False)` tidak melindungi `reserve_rpd_for_retakes: 1` secara default kecuali caller secara manual mengirim `respect_reserve=True`.
   - *Dampak:* Pemanggilan normal berisiko diam-diam menghabiskan slot ke-10 (cadangan retake).
   - *Perbaikan minimal:* Default diubah menjadi **`respect_reserve: bool = True`** pada `acquire()` dan `synthesize()`. Dengan `rpd=10` & `reserve=1`, maksimal **9 request normal** dapat dipakai; **minimal 2 slot total tersisa** (`1` request + `1` reserve) disyaratkan sebelum live test/request non-retake diizinkan (ditambah helper `has_capacity_for_request()` & field status eksplisit `rpd_usable_without_reserve`, `rpd_remaining_usable_today_pt`, `min_total_rpd_required_with_reserve`, `eligible_for_non_retake_request`). Retake eksplisit wajib mengirim `respect_reserve=False`.

- *Penguatan fail-closed tambahan (`tts/config.py`):* `ModelQuotaLimit.validate_for_live()` kini juga menolak tipe `bool` (karena di Python `isinstance(True, int)` adalah `True`), menolak `reserve_rpd_for_retakes >= rpd`, dan menolak `min_request_spacing_seconds < 0`.

### B. Ringkasan 10 Kriteria Audit

| # | Kriteria Audit | Status | Bukti |
| :-: | :--- | :-: | :--- |
| 1 | RPM, TPM, dan RPD dikendalikan secara terpisah | **PASS** | Blok independen langkah #2 (RPD), #3/#4 (spacing & RPM), #5 (TPM) di `QuotaManager.acquire()`. |
| 2 | Bucket kuota diidentifikasi berdasarkan `project_id` + `model_id` | **PASS** | `_bucket_key()` = `f"{pid}::{model_id}"` + `_resolve_project_id()` membaca `limit.project_id` (`test_08c`, `test_08e`). |
| 3 | RPM memakai rolling window 60 detik | **PASS** | `WINDOW_SECONDS = 60.0`, `_prune_recent()` (`test_09`). |
| 4 | TPM sesuai definisi resmi Gemini API (*input tokens/min*) | **PASS** | **Diperbaiki** (`tpm_basis: "input_tokens_per_minute"`, `test_10`). |
| 5 | Output audio tidak dihitung sebagai input token | **PASS** | **Diperbaiki** (`output_tokens` dicatat terpisah di `tokens_output_today_pt`, tidak masuk jendela TPM; `test_10`). |
| 6 | RPD mengikuti reset midnight `America/Los_Angeles` | **PASS** | `ZoneInfo("America/Los_Angeles")` via `tzdata==2026.6`, PST `08:00 UTC` (`15:00 WIB`) & PDT `07:00 UTC` (`14:00 WIB`), **tidak** reset saat midnight WIB (`test_08b`). |
| 7 | `reserve_rpd_for_retakes: 1` benar-benar diperhitungkan | **PASS** | **Diperbaiki** (`respect_reserve=True` default; maks `9` normal dari `10` RPD; butuh `>= 2` sisa slot total untuk 1 request non-retake; `test_08c`, `test_08e`). |
| 8 | Minimum request spacing `22` detik konsisten untuk serial | **PASS** | Dicek di langkah #3 `acquire()`; 4 request serial menghasilkan jeda `[0.0, 22.0, 22.0, 22.0]` dtk (`test_09`). |
| 9 | Thread lock & cross-process file lock berfungsi | **PASS** | `threading.RLock` + `msvcrt.locking` (Windows) + atomic temp write + `os.replace`; 12 thread paralel vs `rpd=4` meloloskan tepat `4` (`test_08d`). |
| 10 | Fail-closed saat konfigurasi tidak valid / tidak lengkap | **PASS** | Tolak `verified_from_dashboard=false`, `null`, `<= 0`, `bool`, `reserve >= rpd`, spacing negatif (`test_08`, `test_08e`). |

> **Perbedaan Kuota Konfigurasi vs. Penggunaan Aktual Dashboard:**  
> Ledger lokal (`.tts-quota-log.json`) **hanya** melacak request yang dikirim melalui studio ini (`0` hari ini). **Jangan mengasumsikan penggunaan dashboard Google AI Studio masih nol** bila API key / project tersebut pernah dipakai dari skrip lain atau playground AI Studio hari ini. `get_status()` dan `tts.cli check` kini selalu menyertakan field `local_ledger_disclaimer`.

---

## 5. Hasil Audit Minimum Spacing (`22 detik`)

- Dengan `rpm = 3` dan `min_request_spacing_seconds = 22`:
  - Request #1: `t = 0 s`
  - Request #2: `t = 22 s` (tunggu `22 s`)
  - Request #3: `t = 44 s` (tunggu `22 s` — 3 request dalam jendela 60 s)
  - Request #4: `t = 66 s` (`max(spacing=22 s, rpm_window=16 s) = 22 s` — 6 detik *setelah* #1 kedaluwarsa di `t = 60 s`)
- Teruji deterministik di `test_09_rpm_rolling_window_and_spacing` (`waits == [0.0, 22.0, 22.0, 22.0]`), memberi **margin aman 6 detik** di atas batas 3 RPM.

---

## 6. Status Primary & Optional Model

- **Primary (`gemini-3.8-flash-tts`):** `enabled: true` · `verified_from_dashboard: true` · **`live_ready: true`** · voice kandidat awal **`Charon`** *(status: `PENDING_LIVE_AUDITION`, belum final)*.
- **Optional (`gemini-3.8-flash-lite-tts`):** **`enabled: false`** · `verified_from_dashboard: true` · **`live_ready: false`** *(diblokir karena nonaktif)*.
- **Auto-fallback:** **`false`** (terverifikasi tidak pernah berpindah otomatis dari Flash ke Flash-Lite; `test_02`, `test_02b`).

---

## 7. Hasil Unit Test Offline (`29 / 29 PASSED`, `0` Regresi)

Dijalankan di dalam sandbox offline via `& '.\.venv-tts\Scripts\python.exe' -m pytest tests\test_tts_infrastructure.py -v --tb=short`:

- **Hasil:** **`29 passed in 13.93s` (`PYTEST_EXIT=0`)** *(seluruh 28 test eksisting + 1 test baru `test_08e_verified_project_quota_config_and_fail_closed_guards`)*.
- Tidak ada implementasi yang dilemahkan demi meloloskan test; `test_08` kini memakai `QuotaConfig.unconfigured_default()` untuk menguji fail-closed config kosong sementara `test_08e` mengaudit langsung `docs/tts_quota_limits.json` yang sudah diverifikasi, `test_08c` menguji default `respect_reserve=True`, `test_09` menambah verifikasi `22 s` spacing, dan `test_10` menguji *input-only TPM* (output audio `3400` token tidak mencemari TPM).

---

## 8. Hasil Seluruh CLI Offline (`.venv-tts`, `exit 0`)

| Perintah | Hasil Kunci |
| :--- | :--- |
| `python -m tts.cli check` | `google_genai_sdk_ok: true` (`3.7.0`) · `api_key_present: true` *(boolean)* · `primary_model: "gemini-3.8-flash-tts"` · `primary_voice_candidate: "Charon"` (`PENDING_LIVE_AUDITION`) · `primary_live_quota_ready: true` · `rpd_usable_without_reserve: 9` · `min_total_rpd_required_with_reserve: 2` · `min_request_spacing_seconds: 22` · `flash_lite_enabled: false` · `auto_fallback_enabled: false` · `entry_count: 0` |
| `python -m tts.cli quota --model gemini-3.8-flash-tts` | `bucket_key: default_ai_studio_project::gemini-3.8-flash-tts` · `tpm_basis: input_tokens_per_minute` · `day_pt: 2026-12-06` · `reset_at_pt: 2026-12-07T00:00:00-08:00` (`08:00 UTC` / `15:00 WIB`) · `rpd_used_today_pt: 0` · `rpd_remaining_today_pt: 10` · `rpd_remaining_usable_today_pt: 9` · `eligible_for_non_retake_request: true` · `live_ready: true` |
| `python -m tts.cli quota --model gemini-3.8-flash-lite-tts` | `bucket_key: default_ai_studio_project::gemini-3.8-flash-lite-tts` · `enabled: false` · `verified_from_dashboard: true` · `live_ready: false` · `eligible_for_non_retake_request: false` |
| `python -m tts.cli cache` | `index_exists: false` · `entry_count: 0` · `total_wav_bytes: 0` *(hanya 1 B `.tts-quota-log.json.lock` di `production/.tts-cache/`)* |
| `python -m tts.cli dry-run` *(`AUD-01`, tanpa `--voice`)* | `voice: "Charon"` *(default)* · `model: "gemini-3.8-flash-tts"` · `api_version: "v1beta"` · `sdk_schema_validated: true` · `warnings: []` · `spoken_word_count: 26` · `inline_vocal_tags: ["<short pause>"]` · `estimated_input_tokens: 113` · `estimated_duration_range_s: [10.4, 13.0]` · `fingerprint: df4fa42214ba587d34e408fc8e3b1244d114e59bbc0df6e9160bdab390eff584` · `response_format: {"type": "audio", "mime_type": "audio/wav"}` · `speech_config: [{"voice": "Charon"}]` |

- **Tidak ada flag `--live` ditambahkan** pada `tts/cli.py`.

---

## 9. Status Keamanan — **PASS**

- **Bukti jaringan offline sandbox:** `socket.create_connection(('generativelanguage.googleapis.com', 443))` → **`BLOCKED (gaierror)`** (isolasi jaringan fisik aktif sepanjang seluruh eksekusi Phase 3B.1).
- **`.env` & `.env.example`:** Tidak diubah (`677 B` @ `12:16:49` & `493 B` @ `12:17:51`); nilai key tidak pernah dibaca ke output/log (`api_key_present: true` boolean saja).
- **Scan pola `AIza...`:** **0 secret asli** ditemukan di seluruh repositori. *(Satu kecocokan regex pada `docs/PHASE3B_0_LIVE_PREFLIGHT_REPORT.md` berasal dari kutipan teks contoh string dummy palsu unit test `test_14`, bukan API key sungguhan.)*
- **Backup file (`tts_quota_limits.json.pre-3b1.bak`):** 100% non-secret (hanya berisi template `null`).

---

## 10. File yang Diubah dan Tidak Diubah

### Diubah / Dibuat (Phase 3B.1)
1. [docs/tts_quota_limits.json.pre-3b1.bak](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json.pre-3b1.bak) *(baru — backup identik `6B0BAF1D9FFD3032`)*
2. [docs/tts_quota_limits.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json) *(diperbarui → `2CF9DF6296977F99`)*
3. [tts/config.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/config.py) *(tambah `PRIMARY_VOICE_CANDIDATE`, `ModelQuotaLimit.project_id`, `usable_rpd_without_reserve()`, & penguatan fail-closed `bool`/`reserve >= rpd`/spacing negatif)*
4. [tts/quota.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/quota.py) *(perbaikan TPM input-only, default `respect_reserve=True`, `has_capacity_for_request()`, per-model `project_id`, status reserve & `local_ledger_disclaimer`)*
5. [tts/client.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/client.py) *(ubah default `synthesize(..., respect_reserve: bool = True)` — 1 baris)*
6. [tts/cli.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) *(tambah field readiness informatif di `check` & default voice kandidat `Charon` di `dry-run`; tanpa flag `--live`)*
7. [tests/test_tts_infrastructure.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_tts_infrastructure.py) *(update `test_08`, `test_08c`, `test_09`, `test_10`, `test_18` + tambah `test_08e`; total 29 tests)*
8. [docs/PHASE3B_1_PRE_LIVE_CONFIGURATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3B_1_PRE_LIVE_CONFIGURATION_REPORT.md) *(laporan ini — baru)*

### Tidak Diubah (Terverifikasi Hash SHA-256)
- `references/reference_01.mp4` (`7B5F43B997501E13`) · `reference_02.mp4` (`B8438C0A135CE52C`) · `reference_03.mp4` (`EEEB0E60FAD9C19D`)
- `production/content_registry.json` (`15A1FB1607F00823`, kosong)
- `docs/narrator_voice_config.json` (`3039D2B9DF52C580`)
- `docs/CHANNEL_VISUAL_BIBLE.md` (`18C345CCEAB364C3`)
- `references/STYLE_BLUEPRINT.md` (`636AA11CDBE0D7C2`)
- `.env` (`677 B`), `.env.example` (`493 B`), `cartoon-short-kit/`, `.venv-rea`, Python global, model alignment lokal (0 unduhan), `DECISION_LOG.md` *(tidak dibaca)*.

---

## 11. Risiko yang Masih Tersisa

1. **Penggunaan dashboard hari ini belum tersinkronisasi otomatis:** Ledger lokal mencatat `0/10`, namun jika ada pemakaian eksternal pada project AI Studio yang sama hari ini, sisa riil di server bisa `< 10` (pastikan sisa aktual di dashboard `>= 2` sebelum live test pertama).
2. **Kontrak wire server riil belum teruji live:** Bentuk respons aktual `POST /v1beta/interactions` (`output_audio` vs `steps`) dan penerimaan `voice: "Charon"` oleh `gemini-3.8-flash-tts` baru terkonfirmasi saat live call #1.
3. **`tts/cli.py` sengaja belum memiliki mekanisme `--live`:** Eksekusi live #1 pada Phase 3B.2 nanti dijalankan secara eksplisit melalui `GeminiTTSClient(mode="live", max_retries=0)` dengan izin jaringan `BypassSandbox: true`.
4. **Akurasi batas temporal `faster-whisper-small` pada audio TTS Bahasa Indonesia** baru dapat diukur setelah WAV Bahasa Indonesia aktual tersedia di Phase 3B.2.
5. **Privasi Free Tier Google AI Studio** dan **`load_dotenv(override=False)`** (saat ini `GEMINI_API_KEY` tidak ada di env shell).
6. **`Charon` masih berstatus kandidat awal (`PENDING_LIVE_AUDITION`)** — bukan keputusan final identitas suara narator.

---

## 12. Pernyataan Eksplisit Live API & Status Menunggu Persetujuan

> **PERNYATAAN EKSPLISIT:** Selama **PHASE 3B.1**, **TIDAK ADA SATU PUN live Gemini API call yang dijalankan** (`0` request keluar, `0` file audio dihasilkan, `0` kuota pengguna terpakai). Seluruh pengujian dieksekusi di dalam sandbox offline (`outbound_net_in_sandbox: BLOCKED (gaierror)`).

**Pekerjaan DIHENTIKAN di sini** menunggu persetujuan eksplisit pengguna untuk menjalankan **live test pertama (Phase 3B.2)**:
- **Model:** `gemini-3.8-flash-tts` (`v1beta`)
- **Voice:** `Charon` *(kandidat #1)*
- **Script:** `AUD-01` (`26 kata`, `~113` estimasi input token, fingerprint `df4fa42214ba...`)
- **Jumlah:** **tepat `1` request** (`max_retries=0`, tanpa batch)
- **Prasyarat kuota:** sisa aktual dashboard `>= 2` RPD (`1` live test + `1` cadangan retake).
