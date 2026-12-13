# Audio Library Governance Policy

> **[CATATAN MIGRASI PHASE 3E — `2026-12-06`]:** Sistem akuisisi audio baru telah dimigrasikan ke `production/audio-library/` dengan **3 sumber resmi (*whitelist*) berbasis unduhan manual oleh pengguna**: **Sonniss GDC Game Audio Bundle**, **BigSoundBank**, dan **ZapSplat**. **Mixkit dan Pixabay dihentikan** untuk produksi baru, dan seluruh script pengunduhan otomatis Phase 3C telah dinonaktifkan (`production/audio-library/legacy-quarantine/DISABLED_DOWNLOADERS_LOG.json`). Jangan jalankan downloader lama. File biner di `docs/audio-library-governance/` dan `cartoon-short-kit/public/audio-library/` dipertahankan utuh agar referensi Phase 3C.1 & Phase 3D tidak rusak. Lihat [PHASE3E_AUDIO_LIBRARY_MIGRATION.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE3E_AUDIO_LIBRARY_MIGRATION.md) dan [AUDIO_SOURCE_LICENSE_POLICY.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/AUDIO_SOURCE_LICENSE_POLICY.md).

- **Status:** Historical Phase 3C.1 Policy *(superseded for new acquisitions by Phase 3E)*
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Owner:** Antigravity 3D Shorts Studio (Indonesian Episodic Animated Shorts)
- **Catalog Reference:** [audio_asset_catalog.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/audio-library/catalog/audio_asset_catalog.json) (`schema_version: 1.1.0`)

---

## 1. Tujuan & Pemisahan Direktori

Direktori `cartoon-short-kit/public/` adalah root aset statis Remotion (`staticFile()`). Untuk mencegah aset yang sedang dikarantina atau dokumen bukti hukum internal ikut terpaket ke dalam bundle publik Remotion secara tidak sengaja, struktur dibagi menjadi dua zona terpisah:

```text
cartoon-short-kit/public/audio-library/       ← ZONA PUBLIK (Hanya aset ACTIVE + katalog)
├── bgm/                                      (1 aktif: BGM-02 CC0)
├── ambience/                                 (2 aktif: AMB-02, AMB-03 CC0)
├── sfx/                                      (14 aktif: SFX-01..09, 11, 13, 15, 17, 18 CC0)
├── transitions/                              (0 aktif saat ini; 9 Mixkit di karantina)
└── catalog/
    ├── audio_asset_catalog.json
    └── AUDIO_ASSET_CATALOG.md

docs/audio-library-governance/                ← ZONA NON-PUBLIK (Bukti hukum & karantina)
├── licenses/
│   ├── official/                             (Snapshot HTML, TXT, & PNG lisensi resmi)
│   └── evidence/<ASSET_ID>/                  (43 folder bukti asli, tidak dimodifikasi)
├── quarantine/
│   ├── mixkit_pending_review/                (25 aset Mixkit + QUARANTINE_MANIFEST.json)
│   └── melody_similarity_review/             (BGM-06 + QUARANTINE_MANIFEST.json)
├── migration_sha256_manifest.json            (Log SHA-256 pra/pasca-pemindahan 244 file)
├── MIXKIT_TERMS_CLARIFICATION_DRAFT.md       (Draf email resmi — BELUM dikirim)
└── AUDIO_LIBRARY_GOVERNANCE.md               (Dokumen ini)
```

---

## 2. Taksonomi Status Empat Dimensi (Tidak Boleh Dicampur)

Setiap entri dalam `audio_asset_catalog.json` wajib memisahkan **empat dimensi status**:

1. **`license_status`** — keabsahan teks lisensi dari halaman sumber resmi:
   - `valid_cc0_1_0` — dedikasi domain publik Creative Commons CC0 1.0 Universal.
   - `valid_mixkit_music_free_license` — lisensi royalty-free non-eksklusif Mixkit Stock Music.
   - `valid_mixkit_sfx_free_license` — lisensi royalty-free non-eksklusif Mixkit Sound Effects.
   - *(Dilarang menandai `license_status: invalid` hanya karena aset dikarantina akibat metode pengunduhan atau pemeriksaan kemiripan melodi.)*
2. **`acquisition_compliance_status`** — kepatuhan *cara perolehan* aset terhadap User Terms platform:
   - `verified_direct_download`
   - `pending_mixkit_terms_clause_9_10_review`
3. **`content_id_status`** — status pencatatan Content ID YouTube/platform:
   - `not_registered_confirmed` — **hanya** bila ada pernyataan tertulis eksplisit dari pemegang hak / pembuat rekaman (saat ini: 12 rekaman Joseph SARDIN pada BigSoundBank; tetap tidak menjamin nihil *false claim* pihak ketiga).
   - `unknown` — tidak ada verifikasi negatif tertulis independen (termasuk aset Mixkit, OpenGameArt CC0, dan 4 rekaman kontributor tamu BigSoundBank).
   - `registered` — dilarang masuk library produksi tanpa izin khusus.
   - `not_applicable`
4. **`usage_status`** — kelayakan pemakaian internal saat ini untuk prototype dan produksi:
   - `active` — **satu-satunya status yang boleh dipilih** untuk audio prototype & produksi.
   - `quarantined_pending_terms_review` — diblokir menunggu jawaban resmi platform atas User Terms.
   - `quarantined_melody_similarity_review` — diblokir menunggu review risiko kemiripan melodi.
   - `needs_manual_review` — memerlukan pemeriksaan manusia sebelum dipromosikan.
   - `rejected` — ditolak (tidak disimpan di `public/audio-library/`).

---

## 3. Aturan Kategori vs Lokasi File

- `subcategory` **wajib sama persis** dengan nama subfolder tempat file berada (`bgm/<subcategory>/<filename>`).
- Label konseptual/nuansa tambahan (mis. `horror-atmosphere` untuk `BGM-02` di `dark-ambient/` dan `BGM-04` di `psychological-suspense/`) wajib diletakkan di field terpisah **`thematic_subcategory`**.
- `relative_path` selalu menunjuk **lokasi aktual file** relatif terhadap root repository.
- `remotion_static_path` bernilai `"audio-library/..."` **hanya** jika `usage_status == "active"`, dan **`null`** untuk seluruh aset karantina agar kode Remotion tidak dapat memuatnya secara tidak sengaja.

---

## 4. Aturan Karantina & Syarat Pelepasan (*Exit Criteria*)

### A. `quarantine/mixkit_pending_review/` (`25` aset)
- **Status:** `quarantined_pending_terms_review`.
- **Dilarang:** dipakai pada audio prototype, video produksi, atau dipindahkan kembali ke `public/` sebelum salah satu syarat terpenuhi:
  1. Jawaban tertulis resmi dari Envato/Mixkit (`terms@help.envato.com`) mengonfirmasi bahwa 25 aset tersebut boleh digunakan di bawah lisensi individualnya; **ATAU**
  2. User mengunduh ulang aset satu per satu secara **manual** melalui browser pada halaman resmi Mixkit dengan klik tombol unduhan resmi (disertai pembaruan log tanggal/hash), bila itu yang direkomendasikan Envato/Mixkit atau dipilih oleh user sebagai opsi pencegahan.
- **Kebijakan ke depan:** **Dilarang** memakai script otomatis untuk mengunduh aset dari Mixkit. Pengadaan tambahan dari Mixkit wajib dilakukan manual melalui browser resmi.

### B. `quarantine/melody_similarity_review/` (`1` aset — `BGM-06`)
- **Status:** `quarantined_melody_similarity_review`.
- **Prinsip:** Komentar user tahun 2017 di OpenGameArt **bukan** tuduhan plagiarisme; `BGM-06` tetap berlisensi sah `CC0 1.0`. Namun **jangan** mengunduh soundtrack serial TV berhak cipta untuk perbandingan lokal.
- **Syarat pelepasan:** Keputusan eksplisit user setelah evaluasi risiko (mis. uji upload *Unlisted* pada YouTube untuk deteksi klaim otomatis dan/atau keputusan memilih pengganti CC0 lain).

---

## 5. SOP Perpindahan File (Wajib Lossless)

Setiap pemindahan aset audio atau bukti lisensi wajib mengikuti 5 tahap berurutan:
1. **Inventory & pre-hash (`SHA-256`)** pada lokasi sumber.
2. **Copy non-destruktif** (`copy2`, mempertahankan timestamp).
3. **Verifikasi `SHA-256` & ukuran byte independen** pada tujuan — **abort tanpa menghapus apa pun** jika 1 byte pun berbeda.
4. **Perbarui katalog & verifikasi semua referensi path** pada disk.
5. **Hapus salinan lama yang redundan** hanya setelah seluruh asersi langkah 3–4 lulus, dan simpan log JSON audit (`migration_sha256_manifest.json`).

**Bukti lisensi asli (`.html`, `.png`, `.txt`) tidak boleh diedit isinya** agar integritas hash bukti terjaga.

---

## 6. Aturan File Audio Sumber & True Peak

- **File sumber asli bersifat *immutable*:** dilarang melakukan normalisasi, resample, pemotongan, kompresi ulang, *time-stretch*, atau *pitch-shift* langsung pada file di `audio-library/` atau `quarantine/`.
- Setiap aset dengan **`source_true_peak_dbtp >= 0.0`** wajib ditandai `requires_gain_reduction: true`.
- Jangan menuliskan angka pengurangan gain tetap yang belum diuji pada tahap mixing nyata.
- **Kandidat sementara *limiter ceiling* final mix:** **`-1.0 dBTP`** *(belum menjadi standar final proyek sampai diuji melalui proses encode dan decode)*.
- **Larangan Content ID:** Dilarang keras mendaftarkan aset mana pun dari library ini (CC0 maupun royalty-free) ke YouTube Content ID atau sistem manajemen hak otomatis lainnya.
