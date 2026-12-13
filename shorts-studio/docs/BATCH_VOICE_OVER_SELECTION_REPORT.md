# Batch-Level Voice-Over Selection Report (Laura / Adam)

**Tanggal:** 2026-12-08  
**Workspace:** `d:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Status:** Selesai & Terverifikasi Offline (`0` live API calls, `0 GP` terpakai)

---

## Ringkasan Eksekutif

Workflow `/buat-short`, adapter TTS GeraiKita (`tts/`), dan orchestrator batch (`pipeline/`) telah diperbarui agar pengguna **wajib memilih satu voice-over secara eksplisit per batch** tepat setelah menentukan jumlah cerita, terbatas hanya pada dua pilihan via **GeraiKita (`elevenlabs-tts`)**:

| Display Name | GeraiKita `voice_id` | Provider | Model | Endpoint |
| --- | --- | --- | --- | --- |
| **Laura** | `laura` | GeraiKita (`geraikita`) | `elevenlabs-tts` | `POST https://ai.geraikita.com/v1/audio/speech` |
| **Adam** | `adam` | GeraiKita (`geraikita`) | `elevenlabs-tts` | `POST https://ai.geraikita.com/v1/audio/speech` |

Pemetaan otomatis kategori → voice (`fiction → callum`, `folklore → sarah`, `true_story → liam`) telah **dinonaktifkan sepenuhnya**. Seluruh episode dan kategori dalam satu batch mengikuti pilihan voice tunggal yang dibekukan di `batch_manifest.json`. API key tetap diambil dari `GERAIKITA_API_KEY` di `.env` (tanpa API ElevenLabs langsung atau provider TTS lain). Kontrak payload ketat 4-field tetap dipertahankan (`model`, `voice`, `input`, `response_format: "mp3"`).

> **Catatan teknis timeout:** `GERAIKITA_DEFAULT_TIMEOUT_S` dinaikkan dari `60.0 s` menjadi **`120.0 s`** karena hasil audisi 21-voice live sebelumnya mencatat latensi `adam` sebesar `63.6 s` pada naskah 782 karakter, sehingga timeout `60 s` berisiko memicu false `UNKNOWN_REMOTE_RESULT`.

---

## 1. Daftar File yang Dibuat & Dimodifikasi

### A. File Baru (2 file)

- [test_batch_voice_selection.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_batch_voice_selection.py) — 12 test item offline mencakup pemilihan voice, konsistensi batch & multi-kategori, multi-chunk, resume/recovery, isolasi cache, CLI, regresi end-to-end mock, dan deteksi tamper.
- [BATCH_VOICE_OVER_SELECTION_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/BATCH_VOICE_OVER_SELECTION_REPORT.md) — Laporan implementasi & verifikasi ini.

### B. File Dimodifikasi (17 file)

| Lapisan | File | Ringkasan Perubahan |
| --- | --- | --- |
| TTS Adapter | [geraikita.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/geraikita.py) | `VOICE_OPTIONS` (`laura`, `adam`), `GERAIKITA_MANIFEST_PROVIDER = "geraikita"`, `GERAIKITA_DEFAULT_TIMEOUT_S = 120.0`, nonaktifkan `CATEGORY_VOICE_MAP = {}`, `resolve_voice_for_category()` selalu raise `TTSConfigError`, helper `build_manifest_tts_metadata()` / `validate_manifest_tts_metadata()`, verifikasi `response_format` & `chunk_sha256` pada cache lookup, validasi voice pada `GeraiKitaBatchAuthorization` & `GeraiKitaTTSClient`. |
| TTS Schema | [voice_direction.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/voice_direction.py) | `validate_voice_direction()` menerima provider `geraikita` / `geraikita_elevenlabs` dengan `model_id == "elevenlabs-tts"` dan `voice_id in {"laura", "adam"}`; validasi Gemini lama tidak diubah. |
| TTS Exports | [__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/__init__.py) | Ekspor simbol baru dari `tts.geraikita`. |
| TTS CLI | [cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) | `geraikita-check` menampilkan `voice_options`, `voice_selection_mode`, `automatic_category_mapping_enabled: false`, `default_timeout_seconds: 120.0`; `geraikita-preflight` mewajibkan `--voice` dan menjadikan `--category` opsional (editorial). |
| Konfigurasi | [geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json) | Skema `2.0.0`: `manifest_provider_id: "geraikita"`, `default_timeout_seconds: 120`, blok `voice_selection`, `voice_options` (`laura`, `adam`), `documented_model_voices_21`, dan pemetaan lama diarsipkan sebagai `historical_superseded_category_voice_map_inactive`. |
| Dokumentasi | [GERAIKITA_ELEVENLABS_TTS_MIGRATION_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/GERAIKITA_ELEVENLABS_TTS_MIGRATION_REPORT.md) | Menambahkan catatan supersede di bagian atas tanpa menghapus isi historis. |
| Pipeline Manifest | [manifest.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/manifest.py) | Tambahan `is_geraikita_batch_manifest()`, `get_batch_tts_config()`, `has_partial_or_complete_tts()`, `needs_batch_voice_selection()`, `assert_batch_voice_unchanged()`, dan `set_batch_tts_voice()`. |
| Scaffolder | [scaffolder.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/scaffolder.py) | Menerima `tts_metadata` opsional untuk menulis metadata GeraiKita (`Laura`/`Adam`) ke `STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `SCRIPT.md`, dan `voice_direction.json`; mendukung `story_type` / `niche` per episode dalam batch standalone lintas-kategori. |
| Episode Runner | [episode_runner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/episode_runner.py) | Menambahkan dukungan `batch_tts`, `geraikita_cache_dir`, `geraikita_auth`, `geraikita_transport`, validasi kesesuaian `voice_direction.json` dengan `batch_tts["voice_id"]`, serta pencatatan `chunk_voices` & metadata GP di `narration_meta.json`. |
| Orchestrator | [orchestrator.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/orchestrator.py) | `create_batch(..., voice_id)` mewajibkan `voice_id` saat gerbang GeraiKita terbuka (`UNLOCKED_FOR_NEW_BATCHES`), `get_resume_voice_state()`, `tts_preflight()`, `authorize_batch_tts()`, penjaga `assert_batch_voice_unchanged()` pada `build_single_episode()` & `run_render_queue()`, serta audit `voice_consistency` pada `validate_batch()`. |
| Pipeline CLI | [cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/cli.py) | Opsi `--voice` pada `create-batch`, `authorize-tts`, `build-episode`, `build-all`, dan `resume`; `status` menampilkan `tts_provider` & `tts`. |
| Pipeline Exports | [__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/__init__.py) | Ekspor helper manifest & orchestrator baru. |
| `/buat-short` UX | [ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py) | Impor langsung `VOICE_OPTIONS` dari `tts.geraikita`; state `LANGKAH_3_VOICE`, `build_step3_voice_question()` tanpa `(Recommended)`, `parse_voice_selection()`, `format_voice_confirmation()`, `from_existing_manifest()`, dan guard di `can_create_batch()`, `can_dispatch_tts()`, serta `answer_step4_confirmation()`. |
| `/buat-short` Skill | [SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md) | Menambahkan sub-langkah `3B` setelah `3A` (tanpa merusak urutan heading wajib), memperbarui `LANGKAH 4` & `EKSEKUSI OTOMATIS` (`--voice <laura\|adam>`), dan menghapus instruksi pemetaan voice lama. |
| Studio Workflow | [SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md) | Memperbarui contoh `geraikita-preflight` agar menggunakan `--voice laura`. |
| Test Adapter | [test_geraikita_tts.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_geraikita_tts.py) | Diperbarui sesuai kontrak `laura`/`adam` eksplisit dan penonaktifan category voice mapping. |
| Test UX | [test_buat_short_interactive_ux.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_buat_short_interactive_ux.py) | Diperbarui mencakup state `LANGKAH_3_VOICE`, validasi skema seluruh blok `ask_question` JSON di `SKILL.md`, dan blokir produksi bila voice kosong. |

---

## 2. Lokasi Tahap Pemilihan Voice di `/buat-short`

Tahap pemilihan voice ditempatkan di dalam **`## LANGKAH 3 — Pilihan Batch`** sebagai **`### 3B. Pilih Voice-Over Batch (Wajib — Hanya Laura / Adam)`** pada [SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md#L204-L238) dan state mesin `LANGKAH_3_VOICE` pada [ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py), **tepat setelah** pengguna memilih jumlah cerita (`3A`: `1 / 3 / 6 / 9 / Custom`):

- **Pertanyaan `ask_question`:** `"Pilih voice-over untuk seluruh batch produksi ini."`
- **Dua opsi (tanpa awalan `(Recommended)` agar tidak ada default diam-diam):**
  1. `Laura — voice_id: laura (GeraiKita · elevenlabs-tts)`
  2. `Adam — voice_id: adam (GeraiKita · elevenlabs-tts)`
- **Tanpa pemilihan otomatis:** `parse_initial_prompt()` tidak menebak voice dari teks ide cerita (nama tokoh seperti "Laura" atau "Adam" di dalam prompt tidak memilih voice).
- **Konfirmasi eksplisit pasca-pilihan** (dan diulang pada ringkasan `LANGKAH 4`):
  ```text
  Konfirmasi:
  Seluruh <N> cerita dalam batch ini akan menggunakan <Laura|Adam>.
  Provider: GeraiKita
  Model: elevenlabs-tts
  Voice ID: <laura|adam>
  ```
- **Hard gate:** Jika pilihan voice kosong/belum diisi atau di luar `{"laura", "adam"}`, `can_create_batch()`, `can_dispatch_tts()`, `answer_step4_confirmation()`, `create_batch()`, dan CLI `pipeline create-batch` memblokir lanjut ke produksi.
- **Satu kali per batch:** Tidak ada prompt pemilihan voice per episode.

---

## 3. Penyimpanan Pilihan Voice di `batch_manifest.json`

Sejak batch dibuat melalui `create_batch(..., voice_id=<laura|adam>)` atau `python -m pipeline create-batch --spec <spec.json> --voice <laura|adam>`, `batch_manifest.json` menyimpan blok `tts` dengan skema persis berikut:

```json
{
  "tts": {
    "provider": "geraikita",
    "model": "elevenlabs-tts",
    "voice_name": "Laura",
    "voice_id": "laura"
  }
}
```

Nilai yang sama disinkronkan ke `tts_provider_policy` dan `tts_authorization` (`voice_id`, `voice_name`, `voice`). Validasi skema dikawal oleh `validate_manifest_tts_metadata()` dan diperiksa ulang saat `validate_batch()`.

---

## 4. Konfirmasi Seluruh Kategori Mengikuti Pilihan Batch

- `CATEGORY_VOICE_MAP` dikosongkan (`{}`); pemetaan lama dipindahkan ke `HISTORICAL_CATEGORY_VOICE_MAP` (non-aktif) dan `historical_superseded_category_voice_map_inactive` di [geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json).
- `resolve_voice_for_category()` selalu melempar `TTSConfigError`.
- Batch berisi episode **`fiction`**, **`folklore`**, maupun **`true_story`** (termasuk batch campuran multi-kategori) seluruhnya memakai **satu `voice_id` batch** (`laura` atau `adam`).
- Seluruh chunk dalam satu episode menggunakan `voice_id` yang sama (`chunk_voices` dicatat di `narration_meta.json`). Percobaan mencampur voice atau memodifikasi `voice_direction.json` satu episode akan gagal di `validate_batch()` dengan error `voice_consistency`.
- Pemindaian file skill aktif ([buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md), [ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py), [shorts-studio-workflow/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md)) mengonfirmasi **0** referensi tersisa ke `callum`, `sarah`, maupun `liam`.

---

## 5. Konfirmasi Resume & Recovery Mempertahankan Voice

- `batch_manifest.json["tts"]` bertindak sebagai satu-satunya source of truth.
- `BuatShortUXSession.from_existing_manifest()` memuat voice yang sudah terkunci dan **melewati** `LANGKAH_3_VOICE` (tidak menanyakan ulang).
- `get_resume_voice_state()` dan `assert_batch_voice_unchanged()` menolak mismatch voice saat `build_single_episode()`, `build_all_episodes()`, `run_render_queue()`, dan perintah CLI (`--voice` berbeda).
- `set_batch_tts_voice()` menolak menimpa voice yang sudah ada, menolak perubahan setelah TTS parsial/selesai (`has_partial_or_complete_tts()`), dan menolak menulis ulang batch legacy tanpa metadata `tts`.
- Pemulihan render terhenti (`reconcile_stale_rendering_episode()`) mempertahankan blok `manifest["tts"]` secara identik.
- Kedua manifest batch legacy nyata (`batch_20261207_flannan_1900` dan `batch_20261207_siaran_0112`) tetap memiliki `has_tts_key: false` tanpa ditebak atau diubah.

---

## 6. Konfirmasi Isolasi Cache TTS

- Cache GeraiKita terisolasi di `production/.tts-cache/geraikita/geraikita.cache.json` (terpisah dari cache Gemini WAV `vo.cache.json`).
- `GeraiKitaCacheKey` menghitung hash SHA-256 dari payload kanonis yang memuat `provider`, `model`, `voice`, `response_format`, `narration_hash`, `chunk_index`, `total_chunks`, dan `chunk_sha256`.
- `GeraiKitaChunkCache.lookup()` juga memverifikasi ulang kecocokan `response_format` dan `chunk_sha256`.
- `normalize_geraikita_voice(..., allow_documented_legacy=True)` hanya dipakai untuk membaca fingerprint cache voice historis (`callum`, `sarah`, `liam`, dst.) tanpa mengizinkannya dipilih pada batch baru.
- Pengujian `test_d1_d2_d3_cache_isolation_laura_adam_legacy_and_gemini` membuktikan 6 kunci SHA-256 unik untuk teks identik (`laura`, `adam`, `callum`, `sarah`, `liam`, dan Gemini `Charon` WAV), tidak ada tabrakan/reuse lintas voice, dan seluruh entri cache lama tetap utuh di disk.

---

## 7. Hasil Automated Tests (100% Offline & Mocked)

### A. Targeted Suite (45 / 45 PASSED)

| File Test | Hasil | Cakupan Utama |
| --- | :---: | --- |
| [test_batch_voice_selection.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_batch_voice_selection.py) | **12 / 12 PASSED** | Seksi A (pilih Laura/Adam, konfirmasi, blokir kosong/invalid, skema manifest), B (6× Laura, 3× Adam, `fiction`/`folklore`/`true_story`, multi-chunk, blokir campur), C (resume, lock pasca TTS parsial, stale render recovery, batch legacy tidak diubah), D (isolasi cache 6-arah), E (CLI + end-to-end mock + deteksi tamper `voice_consistency`). |
| [test_geraikita_tts.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_geraikita_tts.py) | **20 / 20 PASSED** | Allowlist 4-key payload, redaksi secret, opsi voice eksplisit, chunking, sanitasi tag inline, validasi MP3→WAV, mapping error HTTP, timeout `UNKNOWN_REMOTE_RESULT`, isolasi cache, gerbang aktivasi legacy. |
| [test_buat_short_interactive_ux.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_buat_short_interactive_ux.py) | **13 / 13 PASSED** | Validasi skema seluruh blok JSON `ask_question` di `SKILL.md`, `validate-skills.py`, preset `1/3/6/9` & `Custom`, `LANGKAH_3_VOICE`, `LANGKAH 4`, tanpa approval per episode. |

### B. Verifikasi CLI Offline

- `ux_flow.py --validate-schemas` → exit `0` (`all_valid: true`, `checked_count: 9`).
- `python -m tts.cli geraikita-check` → exit `0` (`api_key_present: true`, `voice_selection_mode: "explicit_batch_level"`, `automatic_category_mapping_enabled: false`, `default_timeout_seconds: 120.0`, `live_calls_made: 0`, `new_batch_gate_status: "UNLOCKED_FOR_NEW_BATCHES"`).
- `python -m tts.cli geraikita-preflight --voice laura --category fiction --text "..."` → exit `0` (`voice: "laura"`, `voice_name: "Laura"`, `live_calls_made: 0`, `estimated_gp_uncached: 100`).
- `python -m tts.cli geraikita-preflight --voice adam --category folklore --text "..."` → exit `0` (`voice: "adam"`, `voice_name: "Adam"`, `live_calls_made: 0`, `estimated_gp_uncached: 100`).
- `python -m tts.cli geraikita-preflight --voice callum --text "..."` → exit `2` (ditolak: `TTSConfigError`).
- `python -m tts.cli geraikita-preflight --category fiction --text "..."` *(tanpa `--voice`)* → exit `2` (ditolak: `required: --voice`).

---

## 8. Hasil Regression Tests Penuh (`pytest -q --tb=line tests/`)

Total: **144 passed, 1 failed (pra-eksisting, tidak terkait), 1 warning** dari **145** test (`94.62s`). **0 regresi baru.**

| File Test | Lulus / Total | Catatan |
| --- | :---: | --- |
| `tests/test_audio_library.py` | 32 / 32 | 1 `RuntimeWarning` pada `test_22_no_network_imports_and_disabled_legacy_downloaders` (skip probe folder scratch sesi sebelumnya yang dibatasi). |
| `tests/test_batch_production_system.py` | 9 / 10 | **1 gagal pra-eksisting (tidak terkait):** `test_6_episode_001_integrity_untouched` baris 1354 (`assert real_idx["entries"] == []`) karena 9 episode produksi selesai (`ep003`–`ep011`) memang terdaftar di `cartoon-short-kit/src/videos/registeredEpisodes.index.json`. Integritas EP001 sendiri lulus penuh (`31/31` SHA-256). |
| `tests/test_batch_voice_selection.py` | 12 / 12 | Lulus penuh. |
| `tests/test_buat_short_interactive_ux.py` | 13 / 13 | Lulus penuh. |
| `tests/test_geraikita_tts.py` | 20 / 20 | Lulus penuh. |
| `tests/test_render_lifecycle.py` | 17 / 17 | Lulus penuh. |
| `tests/test_siap_upload_packaging.py` | 12 / 12 | Lulus penuh. |
| `tests/test_tts_infrastructure.py` | 29 / 29 | Lulus penuh (alur Gemini legacy pada gerbang terkunci tetap kompatibel). |

---

## 9. Konfirmasi Nol Live API Request & Nol Kebocoran Secret

- **Live API calls:** **`0`** (tidak ada request ke `https://ai.geraikita.com/v1/audio/speech` atau endpoint TTS eksternal mana pun).
- **Saldo GP terpakai:** **`0 GP`**.
- **Folder cache baru:** `production/.tts-cache/geraikita/` tidak dibuat (`exists: false`).
- **Batch produksi / render MP4 baru:** **`0`** (seluruh pengujian menggunakan `tmp_path` + mock transport).
- **Audit secret:** Pemindaian in-memory terhadap nilai 2 API key di `.env` (tanpa pernah mencetak nilai atau potongan key) pada seluruh 18 file kode/konfigurasi/skill/dokumen/test yang dibuat atau diubah menghasilkan **`secret_leak_files: []` (0 kebocoran)**.

---

## 10. Konfirmasi Aset Produksi Lama & Sample Sebelumnya Tidak Berubah

Perbandingan langsung terhadap [baseline_snapshot.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/voice_samples/geraikita_all_voices/2026-12-08/baseline_snapshot.json) mengonfirmasi:

| Aset / Lokasi | Hasil Verifikasi |
| --- | --- |
| Baseline SHA-256 (`42` file terlacak) | **39 / 42 identik**; tepat **3 file berubah** adalah file yang memang diedit (`docs/geraikita_tts_config.json`, `tts/cli.py`, `tts/geraikita.py`); `0` file hilang. |
| `.env` | **Identik** (`size: 740 bytes`, `mtime_ns: 1796696374021998500`, `env_stat_match: true`). |
| `production/batches/` | **Identik** — hanya `batch_20261207_flannan_1900` (3 ep, `COMPLETED_VERIFIED`, `has_tts_key: false`) dan `batch_20261207_siaran_0112` (6 ep, `COMPLETED_VERIFIED`, `has_tts_key: false`). |
| `production/ep001_kamar_nomor_tujuh/ASSET_MANIFEST.json` | **Identik** (`31 / 31` file lulus SHA-256). |
| `production/content_registry.json` | **Identik** (termasuk dalam 39/42 hash baseline yang tidak berubah). |
| `production/.tts-cache/` | **Identik** (`31 / 31` file cocok persis; subdirektori `geraikita/` belum ada). |
| `SIAP_UPLOAD/` | **Identik** (`11 / 11` file cocok persis). |
| Sample 3-voice & prep full-shorts (`artifacts/voice_samples/geraikita/`, `indonesian_full_shorts/`) | **Identik** (`13 / 13` file cocok persis). |
| Audisi 21-voice (`artifacts/voice_samples/geraikita_all_voices/2026-12-08/`) | **Utuh** (`27` file tidak diubah). |
