# PHASE 3E.1.1 — SONNISS VERSION 1.0 AMENDMENT HISTORY FIX & FINAL LICENSE GATE HARDENING

> **[CATATAN HISTORIS & TINDAK LANJUT PHASE 3E.1.2 — `2026-12-06`]:** Dokumen ini dipertahankan sebagai **catatan patch historis Phase 3E.1.1** (bukan keadaan kode/kebijakan terbaru). Pada **Phase 3E.1.2**, perbedaan hak distribusi tiga revisi Sonniss diklarifikasi serta dipisahkan dari kebijakan internal studio (`license_rights_valid` vs. `studio_policy_compliant`), perbedaan jumlah baseline `40` (di laporan ini) vs. `45` (Phase 3E.1) direkonsiliasi penuh, dan status tiga script pembantu di folder *scratch* diaudit. Jangan menjalankan ulang `write_phase3e1_1_report.py` karena akan menimpa catatan ini. Lihat [PHASE3E_1_2_SONNISS_DISTRIBUTION_RIGHTS_AND_INTEGRITY_AUDIT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3E_1_2_SONNISS_DISTRIBUTION_RIGHTS_AND_INTEGRITY_AUDIT.md) dan [AUDIO_SOURCE_LICENSE_POLICY.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/AUDIO_SOURCE_LICENSE_POLICY.md).

- **Tanggal Penyelesaian (UTC):** `2026-12-06T18:14:00Z`
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Status:** **COMPLETED & VERIFIED (OFFLINE, TARGETED PATCH)**
- **Live Gemini API Call / Kuota TTS Terpakai:** **`0` request** *(kumulatif historis tetap `requests_reserved=1, requests_succeeded=1`)*
- **Unduhan Audio Baru / Penghapusan File Lama:** **`0` / `0`**
- **File Dilindungi Tidak Berubah:** **`40 / 40`** *(plus `audio_library/attribution.py` tidak perlu diubah)*

---

## 1. Temuan Baru

1. **Resolver Sonniss Phase 3E.1 hanya memiliki 1 entri `Version 1.0`** dengan `earliest_verified_date: 2026-08-26`, sehingga belum membedakan **dua variasi teks resmi Version `1.0`** pada arsip `https://sonniss.com/gdc-bundle-license/previous-versions/` dan keliru mengklasifikasikan tanggal seperti `2024-03-15` sebagai `historical_version_unverified`.
2. **Klausul AI training pada Version `1.0` pra-amendemen** belum dipisahkan dari versi pasca-amendemen (`2024-01-28`) dan Version `2.0` (`2026-08-27`).
3. **Validasi batas unduhan ZapSplat Basic terlalu longgar:** ditemukan langsung di kode `audio_library/registry.py` L499 (`spec.setdefault("account_download_limit_respected", True)`) dan `audio_library/license_gate.py` L621 (`if spec.get(...) is False:`), yang diam-diam menganggap nilai kosong/`null`/`unknown` sebagai patuh.

---

## 2. Dua Variasi Teks Sonniss Version `1.0` & Riwayat Tanggal Resmi

Referensi resmi: https://sonniss.com/gdc-bundle-license/ dan https://sonniss.com/gdc-bundle-license/previous-versions/

| Periode `download_date` | `license_version` | `license_revision` | `license_effective_date` | `license_amendment_date` | Catatan Teks Lisensi |
|---|---|---|---|---|---|
| **`2023-10-22` s/d `2024-01-27`** | **`1.0`** | **`pre_2024_amendment`** | `null` *(tidak dikarang)* | `null` | `2023-10-22` adalah **tanggal bukti arsip historis paling awal**, **bukan** tanggal publikasi pertama. Belum ada bagian eksplisit `NO AI TRAINING OR USAGE`; masih memuat hak distribusi bebas yang dihapus pada `2024-01-28`. |
| **`2024-01-28` s/d `2026-08-26`** | **`1.0`** | **`amended_2024-01-28`** | **`2024-01-28`** | **`2024-01-28`** | Menambahkan klausul eksplisit `NO AI TRAINING OR USAGE`, menghapus hak distribusi bebas, dan menambahkan hak sinkronisasi yang diperbarui. |
| **`2026-08-27` dan setelahnya** | **`2.0`** | **`effective_2026-08-27`** | **`2026-08-27`** | `null` | Versi resmi saat ini. |
| **Sebelum `2023-10-22`** | `null` | `null` (`historical_version_unverified`) | `null` | `null` | Tetap **`pending_review`**; tidak menebak tanggal publikasi pertama. |
| **Kosong / tidak valid** | `null` | `null` (`download_date_missing`) | `null` | `null` | Tetap **`pending_review`**; tidak diisi dari tanggal impor / *mtime* file. |

Koreksi contoh yang sebelumnya keliru: **`2024-03-15`** kini terpetakan ke **`1.0` / `amended_2024-01-28`** *(bukan `historical_version_unverified`)*; `2023-10-22`, `2023-12-01`, dan `2024-01-27` → `1.0 / pre_2024_amendment`; `2023-10-21` & `2018-04-10` → `historical_version_unverified`.

---

## 3. Perbedaan Klausul AI Sebelum & Sesudah Amendemen

| Revisi Sonniss | `license_ai_training_clause_present` | `license_ai_training_right_granted` | `ai_training_policy` | `ai_training_restriction_source` | `ai_usage_allowed_by_studio` |
|---|:---:|:---:|---|---|:---:|
| Version `1.0` (`pre_2024_amendment`) | **`false`** | **`false`** | `no_explicit_clause_no_right_granted_studio_prohibits` | `archive_no_grant_and_studio_policy` | **`false`** *(Prohibited)* |
| Version `1.0` (`amended_2024-01-28`) | **`true`** | **`false`** | `prohibited_without_express_written_permission` | `license_and_studio_policy` | **`false`** *(Prohibited)* |
| Version `2.0` (`effective_2026-08-27`) | **`true`** | **`false`** | `prohibited_without_express_written_permission` | `license_and_studio_policy` | **`false`** *(Prohibited)* |

- Arsip resmi Sonniss menegaskan **tidak ada versi lisensinya yang pernah memberikan hak AI training**.
- License Gate **menolak** klaim palsu `license_ai_training_clause_present = true` pada `pre_2024_amendment` serta menolak `license_ai_training_right_granted = true` atau `ai_usage_allowed_by_studio = true` tanpa bukti izin tertulis khusus.
- Pemrosesan teknis lokal (`SHA-256`, `ffprobe`, durasi, `sample_rate`, format file) **bukan** AI training.

---

## 4. Perubahan Metadata (Backward-Compatible)

Field opsional baru ditambahkan pada [asset_metadata.schema.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/asset_metadata.schema.json) tanpa mengubah `required` lama, tanpa mereset ID/hash, dan tanpa mengubah `asset_registry.json`:
- `license_revision` (`"pre_2024_amendment"` | `"amended_2024-01-28"` | `"effective_2026-08-27"` | `null`)
- `license_amendment_date` (`YYYY-MM-DD` | `null`)
- `license_ai_training_clause_present` (`boolean` | `null`)
- `license_ai_training_right_granted` (`boolean` | `null`)
- `ai_usage_allowed_by_studio` (`boolean`, default `false`)
- Nilai enum baru pada `ai_training_policy` (`no_explicit_clause_no_right_granted_studio_prohibits`) dan `ai_training_restriction_source` (`archive_no_grant_and_studio_policy`).
- URL resmi CC0 ZapSplat (`https://www.zapsplat.com/license-type/cc0-1-0-universal/`) ditambahkan ke `models.py`, `source_registry.json`, `registry.py`, dan dokumentasi.

---

## 5. Perubahan License Gate & CLI

- **Sonniss (`license_gate.py`, `cli.py`):**
  - `resolve_sonniss_license_version()` kini menerima `claimed_revision` dan mengembalikan `version_mismatch` bila revisi yang diklaim tidak cocok dengan tanggal unduh.
  - Menolak `license_effective_date` buatan pada `pre_2024_amendment` (harus `null`) dan memverifikasi `license_amendment_date == "2024-01-28"` untuk `amended_2024-01-28`.
  - CLI menambahkan `--claimed-revision` pada `resolve-sonniss-version`, serta `--license-revision` dan `--license-amendment-date` pada `import` & `import-sonniss-zip`.
- **ZapSplat Basic (`registry.py`, `license_gate.py`, `cli.py`):**
  - Menghapus default diam-diam `account_download_limit_respected = True` di `registry.py` (kini default `None` khusus `tier == "basic"`).
  - Pemeriksaan `account_download_limit_respected` dipindahkan **khusus ke `tier == "basic"`**: `true` lolos; `false` ditolak (`download limit violation`); `null`, hilang, atau `"unknown"` ditahan pada **`pending_review`**.
  - CLI menambahkan `--zapsplat-limit-respected {true,false}` (default `None`).

---

## 6. Hasil Pengujian & Regresi Aktual

| Perintah | Hasil |
|---|---|
| `.\.venv-tts\Scripts\python.exe -m pytest tests/test_audio_library.py -v` *(termasuk seluruh 19 tes baru §7)* | **`22 passed`** (`10.73 s`)* |
| `.\.venv-tts\Scripts\python.exe -m pytest tests/test_tts_infrastructure.py -q` | **`29 passed`** (`13.21 s`) |
| `python scripts/test-content-registry.py` | **`7 / 7 PASS`** |
| `.\.venv-tts\Scripts\python.exe scripts/validate-skills.py` | **`19 / 19 VALID`** (`0` error) |
| `.\.venv-tts\Scripts\python.exe scripts/audio_library.py status` | **Exit `0`** (`0` approved, `43` legacy, `130` blocked hashes) |
| `.\.venv-tts\Scripts\python.exe scripts/audio_library.py verify-integrity` | **Exit `0`** (`ok: true`, `43/43` legacy match) |
| `.\.venv-tts\Scripts\python.exe scripts/audio_library.py resolve-sonniss-version 2024-03-15` | **Exit `0`** (`version_verified`, `1.0`, `amended_2024-01-28`, `explicit_ai_clause_present: true`) |
| `.\.venv-tts\Scripts\python.exe scripts/audio_library.py resolve-sonniss-version 2023-12-01` | **Exit `0`** (`version_verified`, `1.0`, `pre_2024_amendment`, `explicit_ai_clause_present: false`) |
| `python phase3e1_1_final_qa.py` *(Draft 2020-12 untuk 3 revisi + baseline 40 file + quota + secret)* | **Exit `0`** (`40/40` utuh, Draft 2020-12 PASSED, `0` leak) |

*\*Run pertama mencatat `21 passed, 1 failed` murni karena substring assertion pesan error lama di `test_sonniss_07` belum memuat `(effective_2026-08-27)`; diperbarui lalu run ulang `22 passed`.*

---

## 7. Daftar File yang Berubah & Baseline `SHA-256`

### A. File yang Diubah (`12` file + laporan baru ini)

| File (`12` diubah) | SHA-256 Sebelum | SHA-256 Sesudah | Ukuran Akhir (B) |
|---|---|---|---:|
| `audio_library/__init__.py` | `42fa2c794ce188ccec6aa2cec62a10b1f70af88c38c73a5195dfd4833bdbba5a` | `92f50825a8da2181f9047aa3e058819836c354a0c06f48c0591379822fe1dfd5` | 3,426 |
| `audio_library/models.py` | `3c5dc165967e48581bb17b970d3b4f4c18c58e71d4b090c9efda648cd8c5201e` | `7a0974bdb5af42578a033e6e1d689cdf1c4957268d075145099524557142240e` | 12,733 |
| `audio_library/license_gate.py` | `728fa263c391a32f7ff3fcaab057d58f9b21c78746083708218041813bb35293` | `4d3a1817b0b544f8e749d228ac18d48ef905d38562d8f5a83f975a75c18f1286` | 42,036 |
| `audio_library/registry.py` | `212acb29d48ce19b20f7015f5aa37d33b5502276da1de86e5b30fd3368154be7` | `30b99020fa0d2b452cb7e7df973de424759353f10f56e285194ffb65d0c46bc5` | 58,885 |
| `audio_library/cli.py` | `82d1ec414a6efe26d5b9461a1d7a79ebeb71d4a4cbbc71d15335ad75ca1cf4aa` | `cc2b697aa769f30fd2e591d0eb3ef898e5f185dc5685df27f558c4846bf54af9` | 26,935 |
| `production/audio-library/manifests/source_registry.json` | `9d04063d130598e7d855925e06a204e84ed8c4510ada8a9f0b7a0576f184b387` | `03db1aaba5b090758791bc79fa3016f68acd14d35329643726e41189725158e6` | 14,410 |
| `production/audio-library/manifests/asset_metadata.schema.json` | `761ed259f0964c29003d07becd95b3bcbcd05cce33995f0ccf8d743e531ee831` | `28502237897629c29729614c61606470f41a0fb587cdc592080da09906655756` | 9,713 |
| `tests/test_audio_library.py` | `b528394061db6bd020b28ba33c9d8748f4b0b72c418ddcb71be3d15bc177328e` | `579a8ae31b0bd87dbf44f992cdbbe69232b9daeb070e9a0e31d88e1c5fff2834` | 55,711 |
| `docs/AUDIO_SOURCE_LICENSE_POLICY.md` | `b4c582390e3a76933eea84c65bc61373172d0b2c8f0cc91b0afe18b062200b76` | `6474da061cec37c40bd7dcb73f0b780c24a0139038180e968de6d4b4ecf87410` | 13,211 |
| `docs/AUDIO_ASSET_IMPORT_GUIDE.md` | `e95536d94968284361d635dc4104fde9ae3db60befee51db73fc713f6cc4327e` | `6dea5f36d30a05fcb5c68146b63e07e1e4eea682d55b03b1a780fc656b4c416c` | 11,440 |
| `docs/AUDIO_ASSET_METADATA_SCHEMA.md` | `ec651811213f1e702b5bb2e75376ebaaf64402a2f8516f783fac453345d7a0aa` | `2a99f25de3ae33cb233ea65194fd755a4cb2bbc980b1fd3ef0336a23100823ee` | 9,146 |
| `docs/PHASE3E_1_FINAL_LICENSE_GATE_AUDIT.md` | `a9dec18d4a0701f58f1743d7eab13159586c355206d8b6a6ba38e8d5dd4077a6` | `3534615f940416ae663b1e51d1238b39b168918739352a10049cc30599dd349f` | 31,112 |

### B. File Dilindungi & Tidak Diubah (`41` file — `SHA-256` Identik)

| File Dilindungi (`40` + `1` target tidak diubah) | SHA-256 (Sebelum = Sesudah) |
|---|---|
| `audio_library/attribution.py` | `19008307a2edc8b13e70513c7bbd62d42c99c2f40fbedd19d76c8e22aa69f310` |
| `.env` | `036f6784410bb9268450a153417c8e0b73b50075b58d0bc647fa34d2c358be8a` |
| `.env.example` | `f9b0eacde6cf12eb0f1efb499aef1efaa712566f9e3ecf024e86a67116345e1d` |
| `.gitignore` | `775baeb390ffc79b807b8ad8ce1d84606d48d3dcbc73420b4c2f27fc0d573661` |
| `production/content_registry.json` | `15a1fb1607f00823566db81ff734be0a3444e8bca822edc962da947862285565` |
| `production/.tts-cache/.tts-quota-log.json` | `5c3b669941dd8017a6d8b7d76405443e0873c0f62fb63a7fb398ee2c4cdd31c3` |
| `production/.tts-cache/live-test-01/aud01_raw.wav` | `a947aaea05fa881a99c4dd9413cf5bc11fdd5b67b0ed9d108a8c29472de63969` |
| `production/audio-library/manifests/asset_registry.json` | `c1243250b15bee84c2905c233b61ace3767562c930171c4528951ab5658eb804` |
| `production/audio-library/manifests/audio_requirement.schema.json` | `95fab6ceaae799b276fdcb3a2268b5d0f1973b62a118d06e0f6ef86ea9b0ae35` |
| `production/audio-library/manifests/internal_isolated_hashes.json` | `2e50aebf3a4485345e9800fca013df2a887cced92fbc4002aa6a3681c0a3005b` |
| `production/audio-library/legacy-quarantine/LEGACY_QUARANTINE_INDEX.json` | `78e87d11305d2a5893605aec4cb4d56f848d01152a3d91598b785fdffae4bc62` |
| `production/audio-library/legacy-quarantine/DISABLED_DOWNLOADERS_LOG.json` | `57d8b3889dfe657f09e414cc9eb80331df66d8a7ad3d2660856aa7416b6860f4` |
| `production/audio-library/legacy-quarantine/mixkit/LEGACY_QUARANTINE_MANIFEST.json` | `a265f3f9c8adc095cc2570121ec7b8211351c04c522237cd60b754336f69c952` |
| `production/audio-library/legacy-quarantine/pixabay/LEGACY_QUARANTINE_MANIFEST.json` | `d90ae1da2092ab0e04419d8831b0205d836a653540ab64fb8670d9d6cf646177` |
| `production/audio-library/legacy-quarantine/unknown/LEGACY_QUARANTINE_MANIFEST.json` | `13f80c00f1c949a05ab5b4981882df0e2647ff4d6065626c00e7c9ff7485c2c5` |
| `audio_library/media.py` | `f0765f66480736ce77ae7543ac786a3c61f714bf1b672ad69535f09f2845c927` |
| `audio_library/planner.py` | `1d9b9fecfe82ab71c1b7c1ff36711555750e5f9d8ae5197e96b03387bfd03728` |
| `audio_library/pipeline.py` | `b2d460975d3ad1d7210b800961fad6b7a44e13cacd034fcddde493f2f0b50f36` |
| `scripts/audio_library.py` | `67d3d3616e28370e5130e6c72f92bcd3542ae483acc8df1dcfb11d74bc7ac3cd` |
| `docs/NARRATOR_VOICE_BIBLE.md` | `ef5d7257cf5804d7865802450526e617ad956434a790b1dc6d78b3317951c4bc` |
| `docs/narrator_voice_config.json` | `3039d2b9df52c580aee8248abd0d5682716d1b5b38f917d26da3428209c2d187` |
| `docs/audio_mixing_config.json` | `5cc79ff2d6be13761a4ff0dd864f8a61227eeec871e77cd5049a3cfb34efeaff` |
| `docs/tts_quota_limits.json` | `2cf9df6296977f990f17cca79ccb46b4e4157722d2632eaee6102a7b09ca1312` |
| `docs/VOICE_B_AUDIO_DIRECTION_INTEGRATION.md` | `3370955a21c9de1e7f3fd6ba7b0180aae8287d31ddd32bf0ee5251d95a6d8da7` |
| `docs/PHASE3E_AUDIO_LIBRARY_MIGRATION.md` | `fc048644bcb941e6f39b8e296f244b29131474e3da7399113d93e9dd22ad95a3` |
| `docs/PHASE3E_LEGACY_AUDIO_AUDIT.md` | `30b63e564da094cf81324110a7a02337035c3f306f0aee8f65a728fc3b6da19b` |
| `cartoon-short-kit/public/benchmark_dummy_6s.wav` | `e39bd3272944d4bb287ff5d6522ba850202c2aa63cbd3116497ffe458c3d90cf` |
| `cartoon-short-kit/remotion.config.ts` | `afa089e201b5390f43c0816c9e71ad641364802b7a617ea74e25de5463b293ec` |
| `cartoon-short-kit/package.json` | `dbfa38e55026d14b5a0490401eebf44135bdd06a6d2f28bc89d9480b90249077` |
| `.agents/skills/buat-short/SKILL.md` | `f26f485b65fbabbc8174f6f809f8045905db709b9b94e094239366b431f22d32` |
| `.agents/skills/shorts-studio-workflow/SKILL.md` | `7662108f80a8ba093c59ac9d1c8e94d360a13aac4088479516e92fa89f400b55` |
| `tts/__init__.py` | `819f93dac439507c4ba04a3a296ce99ffa4ddb955820fb79e7452d90099037fc` |
| `tts/aligner.py` | `7a3047f48371e4473800be3ba971c870feda92a7e485740ed4e6e2443ffd5f91` |
| `tts/cache.py` | `5cda1c7aab93996805d503c9de7a78a6c02959984081dbf3c5378de07d1f230e` |
| `tts/cli.py` | `c04fd8fa9df975457607635f5163ccbb63e917fccb8fa47be5a945be751db5a7` |
| `tts/client.py` | `3911f34c660850680180a92f1c5f6fcc13de81409c1281bda67d2fc9a1bd38a3` |
| `tts/config.py` | `ca368c7962f17fca2810e9dd09228269ab2e2fc45a78276e7683c3f5e865136d` |
| `tts/errors.py` | `0d14de8ffc05545f9416b6c6fbf83bccb4fa5a5d4cb9dbecbc4a5c07f81c7cd8` |
| `tts/quota.py` | `5ad888acd505716d86455a9c12c0b679ef2dd68e842f49c6c62eb6deb0301062` |
| `tts/redact.py` | `df0e5de96ef7a9547dad988cd27f9494e1ee8edeb898d2aae4be3b30580f8fb0` |
| `tts/wav_utils.py` | `9efb3483374329e060c94fabc596c878247d08b3853da371be2bb9f3545c3f9b` |

---

## 8. Checklist Definition of Done (§10)

- [x] Resolver memahami dua variasi Version `1.0` (`pre_2024_amendment` & `amended_2024-01-28`) serta Version `2.0` (`effective_2026-08-27`).
- [x] `2024-03-15` tidak lagi dinyatakan `historical_version_unverified` (terpetakan ke `1.0 / amended_2024-01-28`).
- [x] Tanggal sebelum bukti arsip paling awal (`< 2023-10-22`, mis. `2023-10-21`, `2018-04-10`) tetap `pending_review`.
- [x] Kebijakan AI training tidak salah mengklaim klausul eksplisit pada teks sebelum `2024-01-28`.
- [x] ZapSplat Basic mewajibkan konfirmasi eksplisit `account_download_limit_respected = true` (`null`/hilang/`unknown` → `pending_review`, `false` → ditolak).
- [x] Dokumentasi, metadata, JSON Schema Draft 2020-12, CLI, dan kode konsisten.
- [x] Seluruh tes baru (`22 passed`) dan regression tests lulus (`0` error).
- [x] Tidak ada perubahan pada TTS, `Charon`, Voice Bible, mixing, subtitle, rendering, `asset_registry.json`, maupun `legacy-quarantine/`.
