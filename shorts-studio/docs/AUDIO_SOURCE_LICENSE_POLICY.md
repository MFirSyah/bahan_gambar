# Audio Source Whitelist & License Policy (Phase 3E.1.2)

- **Versi:** `1.3.0` (`2026-12-06` — disinkronkan pada **Phase 3E.1.2**)
- **Registry Mesin:** [source_registry.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/audio-library/manifests/source_registry.json)
- **Arah Audio Acuan:** **Voice B — Cinematic Mystery Narrator** *(tidak menggantikan [NARRATOR_VOICE_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md))*

> **Aturan Emas Whitelist:** Whitelist **hanya** mengizinkan sumber tersebut untuk pengunduhan **manual oleh pengguna melalui browser resmi**. Whitelist **TIDAK** otomatis memberikan status `approved` pada file mana pun, dan **TIDAK satu pun situs menjamin 100% bebas dari klaim hak cipta / *false claim* Content ID otomatis.**

---

## 1. Tiga Sumber Audio Resmi (*Whitelist*)

Tidak ada sumber baru lain yang boleh ditambahkan tanpa perubahan kebijakan eksplisit oleh pengguna.

### A. Sonniss `#GameAudioGDC` Game Audio Bundle *(Hanya Bundle GDC!)*
- **Cakupan ketat:** Whitelist **HANYA mencakup Sonniss `#GameAudioGDC` Bundle** (`source_specific.is_gdc_bundle = true`). **Jangan** menganggap produk berbayar, library marketplace, atau konten Sonniss lainnya memakai lisensi GDC Bundle yang sama.
- **Situs resmi:** https://gdc.sonniss.com/
- **Lisensi resmi:** https://sonniss.com/gdc-bundle-license/
- **Arsip versi terdahulu (*Previous Versions*):** https://sonniss.com/gdc-bundle-license/previous-versions/
- **Penentuan versi & revisi lisensi (WAJIB BERDASARKAN TANGGAL UNDUH AKTUAL):**
  - Versi & revisi ditentukan oleh **tanggal pengguna mengunduh bundle (`download_date`)**, **BUKAN** tahun bundle dibuat, bukan tanggal impor, dan bukan *creation/modification time* file.
  - **Riwayat 3 periode resmi (arsip `previous-versions/`):**
    - **`2023-10-22` s/d `2024-01-27`:** Version **`1.0`**, revisi **`pre_2024_amendment`** (`license_effective_date: null`, `license_amendment_date: null`). **`2023-10-22` adalah tanggal bukti arsip historis paling awal, BUKAN tanggal publikasi pertama** (Sonniss tidak menyatakan tanggal terbit pertama — jangan dikarang!). Teks ini **belum** memuat bagian eksplisit `NO AI TRAINING OR USAGE`, memuat **hak distribusi bebas SFX** dalam ruang lingkup yang disebutkan lisensi *(berbeda dari larangan menjual SFX dalam bentuk aslinya)*, dan **tidak** memuat larangan distribusi luas yang baru diperkenalkan pada Version `2.0`. Arsip resmi menegaskan **tidak ada versi yang pernah memberikan hak AI training**, dan kebijakan internal studio melarang AI training maupun distribusi SFX mentah mandiri.
    - **`2024-01-28` s/d `2026-08-26`:** Version **`1.0`**, revisi **`amended_2024-01-28`** (`license_effective_date: 2024-01-28`, `license_amendment_date: 2024-01-28`). Menambahkan klausul eksplisit **`NO AI TRAINING OR USAGE`** dan **menghapus hak distribusi bebas** dari teks sebelumnya *(jangan menyamakan penghapusan hak distribusi bebas tersebut dengan klausul larangan eksplisit yang lebih luas pada Version `2.0`!)*. *(Contoh: `2024-03-15` dan `2026-08-26` → `1.0` / `amended_2024-01-28`.)*
    - **`2026-08-27` dan setelahnya:** Version **`2.0`**, revisi **`effective_2026-08-27`** (`license_effective_date: 2026-08-27`, `license_amendment_date: null`). Memuat **larangan eksplisit** distribusi, publikasi, sublisensi, atau penyediaan SFX kepada pihak lain sebagai SFX sesuai cakupan teks lisensi, dengan pengecualian mengikuti **izin tertulis** yang disebutkan lisensi. *(Contoh: `GDC 2024` yang diunduh `2026-12-07` → `2.0` / `effective_2026-08-27`.)*
    - **Sebelum `2023-10-22`** *(mis. `2023-10-21`, `2018-04-10`)*: **`historical_version_unverified`** → tetap **`pending_review`** (jangan menebak!).
    - **Tanggal kosong / tidak valid:** **`download_date_missing`** → tetap **`pending_review`**.
  - Gunakan nomor versi **persis seperti dipublikasikan** (`"1.0"`, `"2.0"`), simpan variasi teks pada field terpisah **`license_revision`**.
- **File lisensi bawaan di dalam arsip:** Jika salinan di dalam ZIP/RAR berbeda dari lisensi resmi yang diterbitkan di situs Sonniss pada tanggal unduh, **versi resmi pada tanggal pengunduhan yang berlaku**. File bawaan arsip hanya disimpan sebagai bukti tambahan (`bundled_license_copy_paths`), **bukan** satu-satunya penentu versi (`license_evidence_source: "bundle_archive_only"` ditahan pada `pending_review`).
- **Hak penggunaan:** personal & komersial, proyek tanpa batas, tanpa atribusi, sinkronisasi ke proyek audiovisual (video, film, podcast, aplikasi, proyek interaktif), dan modifikasi audio sesuai batas lisensi.
- **Pemisahan WAJIB — Hak Lisensi (*License Rights*) vs. Kebijakan Internal Studio (*Internal Studio Policy*):**
  - **1. Hak & Batasan Lisensi (berdasarkan teks pada `download_date`):**
    - Menyinkronkan SFX ke dalam video final / proyek audiovisual (`audiovisual_project`, `synchronized_media`) **diperbolehkan** pada ketiga revisi sesuai cakupan lisensi.
    - **Menjual SFX dalam bentuk aslinya** (`sfx_resale`) dilarang dan **harus dibedakan** dari hak distribusi bebas.
    - **Hak distribusi non-penjualan SFX mentah berbeda antar revisi** — lihat tabel §1.A.1 di bawah; **jangan** menyamaratakan teks Version `2.0` ke Version `1.0`!
    - **Klaim kepemilikan:** tidak mengklaim sebagai pencipta rekaman asli.
    - **AI training:** klausul eksplisit `NO AI TRAINING OR USAGE` berlaku pada `1.0 (amended_2024-01-28)` dan `2.0 (effective_2026-08-27)`, **bukan** sebagai klausul eksplisit di `1.0 (pre_2024_amendment)` (namun arsip resmi menyatakan tidak ada versi yang pernah memberi hak AI training — lihat tabel §2).
    - **Catatan verifikasi teks verbatim (offline):** belum ada snapshot HTML/PDF verbatim halaman lisensi Sonniss yang disimpan di workspace (`verbatim_clause_text_verified_locally = false`). Jangan mengarang nomor/bunyi pasal; verifikasi langsung dari snapshot resmi `https://sonniss.com/gdc-bundle-license/` dan `https://sonniss.com/gdc-bundle-license/previous-versions/` saat mengunduh manual.
  - **2. Kebijakan Internal Studio (boleh lebih ketat daripada lisensi):**
    - Studio **secara internal melarang** pengemasan, publikasi, distribusi, atau penjualan SFX mentah sebagai produk tersendiri (`raw_sfx_distribution_allowed_by_studio = false`) untuk **seluruh sumber dan seluruh revisi** — termasuk Sonniss `1.0 (pre_2024_amendment)` dan aset CC0 (`BigSoundBank` / `ZapSplat CC0`) meskipun lisensinya memuat hak distribusi bebas.
    - Kebijakan internal studio **tidak boleh** disajikan seolah-olah merupakan larangan yang berasal dari teks lisensi Sonniss atau CC0.
    - *(Pemrosesan metadata teknis lokal seperti `SHA-256`, `ffprobe`, durasi, `sample_rate`, dan format file **bukan** AI training dan tetap diperbolehkan.)*

#### 1.A.1 Matriks Hak Distribusi 3 Revisi Sonniss vs. Kebijakan Internal Studio

| Revisi Sonniss (`download_date`) | Hak Distribusi Bebas di Teks Lisensi | Larangan Menjual SFX Bentuk Asli (`sfx_resale`) | Larangan Eksplisit Luas Distribusi / Publikasi / Sublisensi / Penyediaan sebagai SFX | Sumber Penolakan Mode Non-Sale Mentah (`raw_asset_pack`, dll.) | Sumber Penolakan `sfx_resale` | Penggunaan Tersinkronisasi (`audiovisual_project`) | Kebijakan Internal Studio (`raw_sfx_distribution_allowed_by_studio`) |
|---|:---:|:---:|:---:|---|---|:---:|:---:|
| **`1.0` — `pre_2024_amendment`** (`2023-10-22`..`2024-01-27`) | **Ada (`true`)** *(sesuai ruang lingkup lisensi; teks verbatim belum di-cache lokal)* | **Dilarang (`true`)** *(dibedakan dari hak distribusi bebas)* | **Tidak ada (`false`)** *(jangan mengklaim larangan luas v2.0)* | **`internal_studio_policy_only`** *(ditolak murni oleh kebijakan studio, bukan larangan luas lisensi)* | **`license_and_studio_policy`** | **Diizinkan** | **`false`** *(Dilarang studio)* |
| **`1.0` — `amended_2024-01-28`** (`2024-01-28`..`2026-08-26`) | **Dihapus (`false`)** | **Dilarang (`true`)** | **Tidak disamakan dengan v2.0 (`false`)** *(penghapusan hak ≠ klausul luas v2.0)* | **`license_right_removed_and_studio_policy`** *(kecuali ada bukti izin tertulis → tetap ditolak studio)* | **`license_and_studio_policy`** | **Diizinkan** | **`false`** *(Dilarang studio)* |
| **`2.0` — `effective_2026-08-27`** (`2026-08-27`+) | **Tidak ada (`false`)** | **Dilarang (`true`)** | **Ada (`true`)** *(pengecualian mengikuti izin tertulis yang disebutkan lisensi)* | **`license_and_studio_policy`** *(kecuali izin tertulis → `written_permission_exception_studio_still_prohibits`)* | **`license_and_studio_policy`** | **Diizinkan** | **`false`** *(Dilarang studio)* |

- **Prioritas peran audio:** *Cinematic impact*, *horror effects*, *foley*, *mechanical sounds*, *footsteps*, *doors*, *hits*, *transitions*, *environmental effects*, *cinematic sound effects*. **Jangan** menganggap seluruh isi bundle sebagai BGM.
- **Syarat minimum License Gate:** `is_gdc_bundle = true`, `bundle_name`, `download_date` (`YYYY-MM-DD`, tidak ditebak), `license_version` & `license_revision` cocok dengan resolver tanggal unduh (`version_verified`), `license_version_matches_download_date = true`, bukti lisensi resmi tersimpan (bukan `bundle_archive_only`), `intended_distribution_mode` berupa mode tersinkronisasi (`audiovisual_project` atau `synchronized_media`), field hak distribusi (bila diisi) tidak bertentangan dengan revisi pada `download_date`, `raw_sfx_distribution_allowed_by_studio = false`, `ai_usage_compliant = true` (dan tidak boleh mengubah `ai_training_allowed = true` tanpa bukti izin tertulis khusus), `commercial_use = "allowed"`, `reuse_allowed = "allowed"`, approval manual.

### B. BigSoundBank
- **Situs resmi:** https://bigsoundbank.com/
- **Lisensi resmi:** https://bigsoundbank.com/licenses.html
- **Pemeriksaan tingkat aset (bukan sekadar domain):** Hanya file yang halaman unduhannya menampilkan label **`Free and Royalty Free`** yang tersedia berdasarkan **CC0 1.0 Universal**. URL harus menunjuk ke **halaman aset spesifik** (homepage saja **ditolak**). Jika label tidak ada/tidak dapat dibuktikan → tetap **`pending_review`**.
- **License Certificate (opsional sangat disarankan — BUKAN syarat mutlak):** Pengguna dapat membuat akun gratis → tambahkan aset ke *Favorites* → unduh *signed License Certificate PDF* pada bagian *License Certificate*. Ketiadaan sertifikat **tidak** membuat aset otomatis tidak berlisensi bila bukti label CC0 pada halaman aset sudah memadai.
- **Penggunaan ulang & atribusi:** Boleh untuk proyek komersial & *reuse* lintas proyek; atribusi tidak wajib (kredit sukarela opsional tersedia di generator atribusi).
- **Kebijakan AI training & distribusi mentah (jujur & tidak mengarang):** Jangan mengarang larangan AI maupun larangan distribusi di dalam teks lisensi **CC0 1.0**. Metadata mencatat `ai_training_policy: "not_restricted_by_license_studio_disallows"` (`ai_training_restriction_source: "internal_studio_policy_only"`) dan `license_distribution_rights_status: "not_restricted_by_license_cc0"` (`distribution_restriction_source: "internal_studio_policy_only"`, `raw_sfx_distribution_allowed_by_studio: false`). Studio sendiri tidak melatih AI dan tidak mengemas ulang audio mentah sebagai produk mandiri.
- **Content ID (informasional, terpisah dari hak lisensi):** BigSoundBank menyatakan file berlabel `Free and Royalty Free` tidak didaftarkan oleh mereka ke Content ID; namun klaim keliru pihak ketiga tetap mungkin terjadi.
- **Catatan 16 aset legacy BigSoundBank (Phase 3C):** Tetap berstatus **`legacy_review`** (tidak otomatis `approved` karena diunduh via script Phase 3C), namun **tidak** dinyatakan bahwa lisensi CC0 1.0 otomatis batal hanya karena metode pengunduhan sebelumnya bukan manual.
- **Prioritas peran audio:** *Ambience*, *environmental sounds*, *nature*, *atmosphere*, *room tone*, *foley*, *field recordings*.

### C. ZapSplat
- **Situs resmi:** https://www.zapsplat.com/
- **Standard License:** https://www.zapsplat.com/license-type/standard-license/
- **CC0 1.0 Universal (subset tertentu):** https://www.zapsplat.com/license-type/cc0-1-0-universal/
- **FAQ:** https://www.zapsplat.com/faq/
- **How to Credit:** https://www.zapsplat.com/how-to-credit-us/
- **Akses otomatis dilarang eksplisit:** ZapSplat secara tegas melarang *bot*, *scraper*, *script*, dan *automated download*. Unduh manual melalui akun resmi.
- **Tiga jalur tier/lisensi di License Gate (default selalu `basic`):**
  1. **`basic` (Basic / Free — Standard License, asumsi default):**
     - Hak: personal & komersial, proyek tanpa batas jumlah, YouTube & audiovisual, perpetual sesuai ketentuan.
     - Kewajiban: **atribusi WAJIB** (format resmi: `Sound effects and music obtained from https://www.zapsplat.com`), format akses Basic **`mp3`**, konfirmasi eksplisit kepatuhan batas unduhan akun Basic (`source_specific.account_download_limit_respected === true`; `false` ditolak; `null`/hilang/`"unknown"` tetap **`pending_review`**!), dilarang distribusi file mentah atau produk standalone seperti *soundboard*.
     - AI training: **DILARANG** oleh Standard License (`ai_training_policy: "prohibited"`, `ai_training_restriction_source: "license_and_studio_policy"`, wajib `ai_usage_compliant = true`).
  2. **`premium` (Premium License — jangan diasumsikan!):**
     - Bebas atribusi **hanya** untuk file yang **benar-benar diunduh saat langganan Premium aktif** (`premium_period_start <= download_date <= premium_period_end`, plus file bukti langganan tersimpan & `premium_attribution_free_confirmed = true`).
     - Hak bebas atribusi untuk file yang diunduh saat Premium tetap **perpetual** meski langganan kemudian dibatalkan/diturunkan.
     - **Sebaliknya:** jangan menghapus atribusi untuk file yang diunduh ketika akun masih **Basic**, meskipun akun sekarang sudah Premium!
     - Format: `wav` atau `mp3`. AI training tetap **DILARANG** (`prohibited`).
  3. **`cc0` (Pengecualian aset CC0 spesifik — sebagian kecil saja):**
     - Hanya berlaku jika halaman aset **secara spesifik** membuktikan **CC0 1.0 Universal** (`zapsplat_cc0_verified = true` + bukti label CC0 lokal + `license_name` memuat `CC0`). Jangan menganggap seluruh aset ZapSplat adalah CC0!
     - Jika terbukti CC0: `attribution_required` boleh `false`, serta `ai_training_restriction_source` dan `distribution_restriction_source` dicatat sebagai `internal_studio_policy_only` (tidak mengarang larangan di dalam CC0 1.0). Jika bukti belum lengkap → kembali ke asumsi `basic` / `pending_review`.
- **Prioritas peran audio:** *Additional SFX*, *horror effects*, *atmosphere*, *environmental effects*, **BGM**, *suspense music*, *cinematic underscore*. Klasifikasikan berdasarkan **isi audio sebenarnya**.

---

## 2. Perbandingan Kebijakan AI Training Per Sumber

| Sumber / Revisi | Explicit AI Clause (`license_ai_training_clause_present`) | AI Right Granted (`license_ai_training_right_granted`) | `ai_training_policy` | `ai_training_restriction_source` | Studio Policy (`ai_usage_allowed_by_studio`) |
|---|:---:|:---:|---|---|:---:|
| **Sonniss `1.0` (`pre_2024_amendment`)** | **`false`** | **`false`** | `no_explicit_clause_no_right_granted_studio_prohibits` | `archive_no_grant_and_studio_policy` | **`false`** *(Prohibited)* |
| **Sonniss `1.0` (`amended_2024-01-28`)** | **`true`** | **`false`** | `prohibited_without_express_written_permission` | `license_and_studio_policy` | **`false`** *(Prohibited)* |
| **Sonniss `2.0` (`effective_2026-08-27`)** | **`true`** | **`false`** | `prohibited_without_express_written_permission` | `license_and_studio_policy` | **`false`** *(Prohibited)* |
| **ZapSplat Standard (`basic` / `premium`)** | **`true`** | **`false`** | `prohibited` | `license_and_studio_policy` | **`false`** *(Prohibited)* |
| **BigSoundBank (`CC0 1.0`)** | `false` | `null` | `not_restricted_by_license_studio_disallows` | `internal_studio_policy_only` | **`false`** *(Prohibited)* |
| **ZapSplat (`cc0` terverifikasi)** | `false` | `null` | `not_restricted_by_license_studio_disallows` | `internal_studio_policy_only` | **`false`** *(Prohibited)* |

> *Catatan: Pemrosesan teknis lokal seperti `SHA-256`, `ffprobe`, durasi, `sample_rate`, dan format file **bukan** AI training dan tetap diperbolehkan.*

---

## 3. Pemisahan Content ID dari Hak Lisensi

License Gate memisahkan secara tegas **`license_rights_valid`** (hak hukum lisensi) dari **`manual_review_flags`** (pemeriksaan Content ID):
- `content_id_status = "unknown"` → **TIDAK** membatalkan lisensi yang sudah terbukti valid.
- `content_id_status = "not_registered_confirmed"` → **TIDAK** menjamin nol *false claim* pihak ketiga.
- `content_id_status = "registered"` → memicu pemeriksaan manual (*bukan* tuduhan otomatis bahwa aset ilegal); dapat disetujui setelah `content_id_dispute_status = "resolved_cleared"`.
- `content_id_active_claim = true` (belum `resolved_cleared`) → ditahan sementara di `pending_review` sampai sengketa/review selesai.

---

## 4. Sumber yang Dihentikan / Non-Whitelist

| Sumber | Status | Aset Lama di Workspace | *Staged-Only* (Scratch) | Kebijakan |
|---|---|---:|---:|---|
| **Mixkit** | `deprecated_quarantined` | `25` | `8` | Diblokir dari akuisisi & produksi baru (tanpa kesimpulan hukum final atas Clause 9.10). |
| **Pixabay** | `deprecated_blocked` | `0` | `0` | Diblokir dari akuisisi & produksi baru; tidak pernah diunduh. |
| **OpenGameArt** | `non_whitelisted_legacy_only` | `2` (`BGM-02`, `BGM-06`) | `0` | Di luar 3 sumber whitelist Phase 3E; dipertahankan in-place. |
