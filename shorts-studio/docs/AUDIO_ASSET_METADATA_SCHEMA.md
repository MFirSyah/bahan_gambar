# Audio Asset Metadata & Requirement Schema Reference (Phase 3E.1.2)

- **Metadata Schema (JSON Schema Draft 2020-12):** [asset_metadata.schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/asset_metadata.schema.json)
- **Requirement Schema (JSON Schema Draft 2020-12):** [audio_requirement.schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/audio_requirement.schema.json)
- **Registry Utama:** [asset_registry.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/asset_registry.json)
- **Blocklist Audio Internal Terisolasi:** [internal_isolated_hashes.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/internal_isolated_hashes.json)

---

## 1. Aturan Pengisian Metadata

1. **Dilarang menebak / berasumsi:** nilai yang belum terverifikasi wajib `"unknown"`, `"pending"`, `"pending_review"`, atau `null`.
2. **Jangan mengganti `download_date`:** jika tanggal unduh tidak diketahui, biarkan `null` — jangan diisi tanggal impor atau *creation/modification time* file.
3. **Jangan mengarang versi lisensi:** gunakan nomor versi resmi seperti dipublikasikan (contoh Sonniss: `"2.0"`, `"1.0"` — **bukan** `GDC-2024-v1`).
4. **Dilarang menyimpan kredensial/rahasia:** `audio_library/license_gate.py` menolak API key, *Bearer/JWT token*, *private key*, *password*, atau *session cookie* (`SecretInMetadataError`).
5. **ID unik, stabil & *immutable*:** format `BGM-0001`, `SFX-0001`, `AMB-0001`, `FOL-0001`; `asset_id`, `sha256`, dan `original_filename` tidak dapat diedit langsung setelah impor.

---

## 2. Daftar Field Metadata Aset (`assets[]`)

| Field | Tipe | Nilai / Aturan | Keterangan |
|---|---|---|---|
| `asset_id` | `string` | `^(BGM\|SFX\|AMB\|FOL)-[0-9]{4}$` | ID unik permanen |
| `asset_type` | `string` | `bgm` \| `sound_effect` \| `ambience` \| `foley` | Berdasarkan isi audio aktual |
| `category` / `horror_subcategory` | `string` / `string\|null` | mis. `horror` / `psychological` | Klasifikasi makro & subkategori |
| `title` / `description` / `creator` | `string` | `creator` default `"unknown"` | Identitas deskriptif aset |
| `source_platform` | `string` | `Sonniss` \| `BigSoundBank` \| `ZapSplat` | Whitelist resmi (Sonniss = `#GameAudioGDC` saja) |
| `source_url` | `string` | URL halaman aset spesifik (atau `gdc.sonniss.com`) | Homepage saja ditolak untuk BigSoundBank & ZapSplat |
| `original_filename` / `stored_filename` / `file_path` | `string` | Relatif POSIX | `pending-review/` → `approved/<type>/` |
| `file_size_bytes` / `file_format` / `codec` / `bit_rate` | `int` / `str` | Dari `ffprobe` / `wave` | ZapSplat Basic wajib `mp3` |
| `duration_seconds` / `sample_rate` / `channels` | `number` / `int` | Probing lokal murni | Tanpa modifikasi file asli |
| `sha256` | `string` | 64 hex char lowercase | Integritas, deduplikasi & blocklist |
| `download_date` | `string \| null` | `YYYY-MM-DD` atau `null` | Tanggal unduh aktual (penentu versi Sonniss & cakupan ZapSplat Premium) |
| `acquisition_method` | `string` | `manual_browser_download` \| `automated_site_download` \| `automated_scraping` \| `local_file_processing_only` \| `unknown` | Hanya `manual_browser_download` yang lolos gate |
| `license_name` / `license_url` | `string` | Nama & URL resmi | — |
| `license_version` | `string \| null` | Mis. `"2.0"`, `"1.0"` | Wajib untuk Sonniss; dipetakan dari `download_date` (jangan diganti label buatan) |
| `license_revision` | `string \| null` | `pre_2024_amendment` \| `amended_2024-01-28` \| `effective_2026-08-27` \| `null` | Membedakan variasi teks Sonniss Version `1.0` & `2.0` secara terpisah |
| `license_amendment_date` | `string \| null` | `"2024-01-28"` atau `null` | Tanggal amendemen resmi bila berlaku |
| `license_checked_date` | `string \| null` | `YYYY-MM-DD` | Tanggal review manusia |
| `license_evidence_paths` | `string[]` | Path bukti lokal permanen | File bukti asli tidak dimodifikasi |
| `commercial_use` | `string` | `allowed` \| `not_allowed` \| `pending` \| `unknown` | Wajib `"allowed"` untuk approval |
| `attribution_required` / `attribution_text` | `boolean` / `string` | ZapSplat Basic default: `"Sound effects and music obtained from https://www.zapsplat.com"` | Wajib `true` untuk ZapSplat Basic |
| `reuse_allowed` | `string` | `allowed` \| `not_allowed` \| `pending_review` \| `unknown` | Wajib `"allowed"` untuk approval |
| `intended_distribution_mode` | `string` | `audiovisual_project` \| `synchronized_media` *(diizinkan)* vs `raw_asset_pack` \| `sound_library` \| `sfx_resale` \| `template_pack_raw_sfx` \| `standalone_soundboard` *(diblokir sesuai lisensi, penghapusan hak, dan/atau kebijakan internal studio)* | Memisahkan video final tersinkronisasi dari distribusi/penjualan SFX mentah |
| `license_free_distribution_right_present` | `boolean \| null` | `true` untuk Sonniss `1.0 (pre_2024_amendment)` *(dalam ruang lingkup lisensi)* & CC0 1.0; `false` untuk Sonniss `1.0 (amended_2024-01-28)`, `2.0`, & ZapSplat Standard; `null` bila belum terverifikasi | Fakta teks lisensi — terpisah dari kebijakan internal studio |
| `license_original_form_resale_prohibited` | `boolean \| null` | `true` untuk ketiga revisi Sonniss & ZapSplat Standard; `false` untuk CC0 1.0; `null` bila belum terverifikasi | Membedakan larangan menjual SFX bentuk asli (`sfx_resale`) dari hak distribusi bebas |
| `license_explicit_distribution_prohibition_present` | `boolean \| null` | `true` **hanya** untuk Sonniss `2.0 (effective_2026-08-27)` & ZapSplat Standard; `false` untuk Sonniss `1.0 (pre_2024_amendment)`, `1.0 (amended_2024-01-28)` *(jangan menyamakan penghapusan hak dengan klausul luas v2.0)*, & CC0 1.0 | Mencegah atribusi retroaktif larangan distribusi luas v2.0 ke revisi v1.0 |
| `license_distribution_rights_status` | `string \| null` | `free_distribution_right_present_resale_prohibited` \| `free_distribution_right_removed_resale_prohibited` \| `explicit_distribution_prohibition_absent_written_permission` \| `prohibited_by_standard_license` \| `not_restricted_by_license_cc0` \| `unverified` \| `null` | Ringkasan faktual status hak distribusi mandiri pada `download_date` |
| `distribution_restriction_source` | `string \| null` | `license_and_studio_policy` \| `license_right_removed_and_studio_policy` \| `license_only` \| `internal_studio_policy_only` \| `written_permission_exception_studio_still_prohibits` \| `unknown` \| `null` | Menjelaskan apakah penolakan distribusi mentah berasal dari lisensi, penghapusan hak distribusi, atau kebijakan internal studio semata |
| `raw_sfx_distribution_allowed_by_studio` | `boolean` | `false` *(kebijakan internal studio)* | Melarang pengemasan/penjualan audio mentah secara internal meski lisensi mengizinkan |
| `license_clause_text_verified_locally` | `boolean \| null` | `false` bila belum ada snapshot teks verbatim lokal; `true` setelah diverifikasi manual dari snapshot resmi | Menandai kejujuran verifikasi teks pasal verbatim |
| `license_ai_training_clause_present` | `boolean \| null` | `false` untuk Sonniss `pre_2024_amendment` & CC0; `true` untuk Sonniss `amended_2024-01-28`, `2.0`, & ZapSplat Standard | Memastikan tidak salah mengklaim klausul AI eksplisit pada teks sebelum `2024-01-28` |
| `license_ai_training_right_granted` | `boolean \| null` | `false` untuk **seluruh** revisi Sonniss & ZapSplat Standard; `null` untuk CC0 | Arsip resmi Sonniss menegaskan tidak ada versi yang pernah memberi hak AI training |
| `ai_training_allowed` | `boolean` | Flag operasional (`false` di studio) | Wajib dibaca bersama field di atas & di bawah |
| `ai_training_policy` | `string` | `prohibited_without_express_written_permission` \| `no_explicit_clause_no_right_granted_studio_prohibits` *(Sonniss pre-2024)* \| `prohibited` *(ZapSplat Standard)* \| `not_restricted_by_license_studio_disallows` *(CC0)* \| `permitted_with_express_written_permission` \| `unknown` | Membedakan kebijakan tiap sumber & revisi tanpa mengarang larangan |
| `ai_training_restriction_source` | `string` | `license_and_studio_policy` \| `archive_no_grant_and_studio_policy` \| `license_only` \| `internal_studio_policy_only` \| `written_permission_exception` \| `unknown` | Asal larangan AI |
| `ai_usage_allowed_by_studio` | `boolean` | `false` *(kebijakan internal studio)* | Pemrosesan teknis lokal (`SHA-256`, `ffprobe`) **bukan** AI training |
| `ai_usage_compliant` | `boolean \| null` | `true` wajib untuk Sonniss & ZapSplat Standard | Konfirmasi tidak dipakai melatih AI / dikirim ke AI eksternal |
| `ai_usage_evidence` | `string \| null` | Catatan/bukti opsional | — |
| `content_id_status` | `string` | `not_registered_confirmed` \| `registered` \| `unknown` \| `not_applicable` | **Informasional** — bukan pengganti cek lisensi |
| `content_id_active_claim` | `boolean` | Default `false` | Klaim aktif yang belum selesai menahan aset di `pending_review` |
| `content_id_dispute_status` | `string` | `none` \| `pending_manual_review` \| `dispute_in_progress` \| `resolved_cleared` \| `resolved_withdrawn` \| `unknown` | Status penyelesaian review / sengketa |
| `mood` / `intensity` / `atmosphere` / `sound_character` / `cinematic_function` / `scene_context` / `voice_b_beats` / `tags` | `string[]` / `string` | `intensity`: `very_low`..`peak`\|`unknown` | Pencarian deterministik Voice B (tanpa AI/embedding eksternal) |
| `used_in_projects` / `derived_files` | `object[]` | Riwayat *reuse* & file turunan | Original tetap *immutable* |
| `status` | `string` | `inbox` \| `pending_review` \| `approved` \| `rejected` \| `quarantined` \| `legacy_review` | Hanya `approved` yang bisa dipilih pipeline |
| `approval` / `possible_duplicates` / `notes` | `object\|null` / `object[]` / `string` | — | Diisi saat approval manual |

*(Kompatibilitas mundur: seluruh field baru yang ditambahkan pada Phase 3E.1, 3E.1.1, dan 3E.1.2 bersifat opsional di luar array `required` lama agar catatan metadata sebelumnya tetap valid tanpa reset ID, hash, atau migrasi destruktif.)*

---

## 3. Sub-objek `source_specific` per Sumber

- **Sonniss (`#GameAudioGDC`):** `is_gdc_bundle` (`boolean`, wajib `true`), `bundle_name`, `archive_filename`, `license_revision` (`"pre_2024_amendment"` | `"amended_2024-01-28"` | `"effective_2026-08-27"`), `license_amendment_date` (`"2024-01-28"` | `null`), `license_effective_date` (`null` untuk `pre_2024_amendment`, `"2024-01-28"` untuk `amended_2024-01-28`, `"2026-08-27"` untuk `2.0`), `license_version_matches_download_date` (`boolean`), `license_evidence_source` (`"official_website_snapshot"` | `"official_and_bundled"` | `"bundle_archive_only"`), `bundled_license_copy_paths` (`string[]`), `ai_usage_compliant` (`boolean`), `ai_training_written_permission_evidence_paths` (`string[]`), `distribution_written_permission_evidence_paths` (`string[]`, opsional untuk membuktikan pengecualian izin tertulis di level lisensi; kebijakan studio tetap melarang distribusi mentah).
- **BigSoundBank:** `free_and_royalty_free_verified` (`boolean`), `license_certificate_path` (`string | null`, **opsional** sangat disarankan).
- **ZapSplat:** `license_tier` (`"basic"` | `"premium"` | `"cc0"` — default `"basic"`), `account_download_limit_respected` (`boolean | null` — **khusus `basic` wajib eksplisit `true`**; `false` ditolak; `null`/hilang/`"unknown"` → `pending_review`!), `premium_subscription_evidence_paths` (`string[]`), `premium_period_start` (`YYYY-MM-DD`), `premium_period_end` (`YYYY-MM-DD | null`), `premium_attribution_free_confirmed` (`boolean`), `zapsplat_cc0_verified` (`boolean`), `ai_usage_compliant` (`boolean`).
