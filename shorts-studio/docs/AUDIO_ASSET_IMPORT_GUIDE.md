# Audio Asset Import, Approval & Reuse Guide (Phase 3E.1.2)

Panduan operasional lengkap untuk **Project-Based Audio Acquisition & Reusable Asset Library** (100% lokal & manual melalui browser resmi — tanpa downloader, scraper, atau browser automation). Seluruh contoh perintah di bawah telah disinkronkan dengan parser CLI aktual di [cli.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_library/cli.py).

Jalankan dari root workspace `D:\PORTOFOLIO\CLAUDE EDITING VIDEO` menggunakan `.\.venv-tts\Scripts\python.exe`.

---

## 1. Struktur Folder `production/audio-library/`

```text
production/audio-library/
├── inbox/
│   ├── sonniss/           <- File/ZIP/RAR Sonniss #GameAudioGDC unduhan manual
│   ├── bigsoundbank/      <- File BigSoundBank unduhan manual
│   └── zapsplat/          <- File ZapSplat unduhan manual
├── approved/
│   ├── bgm/               <- Hanya aset BGM-XXXX berstatus approved
│   ├── sfx/               <- Hanya aset SFX-XXXX berstatus approved
│   ├── ambience/          <- Hanya aset AMB-XXXX berstatus approved
│   └── foley/             <- Hanya aset FOL-XXXX berstatus approved
├── pending-review/        <- Semua aset baru masuk sini dulu (NO auto-approve)
├── rejected/              <- Aset ditolak secara manual
├── derived/               <- Salinan hasil trim/normalisasi (file original utuh)
├── legacy-quarantine/     <- Manifest karantina read-only (25 Mixkit, 0 Pixabay, 2 OGA, 16 BSB Phase 3C + 9 staged-only)
├── manifests/
│   ├── asset_registry.json
│   ├── source_registry.json
│   ├── internal_isolated_hashes.json  <- Isolasi 73 potongan referensi, TTS cache, prototipe, dummy benchmark
│   ├── asset_metadata.schema.json
│   └── audio_requirement.schema.json
└── evidence/
    ├── sonniss/           <- Salinan permanen bukti lisensi (utuh, 0 modifikasi)
    ├── bigsoundbank/
    └── zapsplat/
```

---

## 2. Langkah 1 — Unduh Manual & Cek Versi Lisensi

> **Target efisiensi internal:** usahakan **≤ ~10 aset baru per proyek** (bukan batas lisensi atau jaminan hukum). Selalu cek approved library terlebih dahulu dengan `search` atau `plan`.

1. **Sonniss `#GameAudioGDC` Bundle** — https://gdc.sonniss.com/
   - Whitelist **hanya** untuk `#GameAudioGDC` Bundle (bukan library berbayar marketplace Sonniss).
   - **Cek versi lisensi berdasarkan TANGGAL UNDUH AKTUAL (bukan tahun bundle!):**
     ```powershell
     .\.venv-tts\Scripts\python.exe -m audio_library resolve-sonniss-version 2026-12-07
     .\.venv-tts\Scripts\python.exe -m audio_library resolve-sonniss-version 2024-03-15 --claimed-revision amended_2024-01-28
     ```
     - **`2026-08-27` dan setelahnya** → Version **`2.0`**, revisi **`effective_2026-08-27`** (`effective_date: 2026-08-27`; memuat larangan eksplisit distribusi/publikasi/sublisensi/penyediaan sebagai SFX tanpa izin tertulis; https://sonniss.com/gdc-bundle-license/).
     - **`2024-01-28` s/d `2026-08-26`** → Version **`1.0`**, revisi **`amended_2024-01-28`** (`amendment_date: 2024-01-28`; memuat klausul `NO AI TRAINING OR USAGE` dan menghapus hak distribusi bebas — tidak disamakan dengan klausul luas v2.0; https://sonniss.com/gdc-bundle-license/previous-versions/).
     - **`2023-10-22` s/d `2024-01-27`** → Version **`1.0`**, revisi **`pre_2024_amendment`** (`effective_date: null` — `2023-10-22` bukti arsip paling awal, *bukan* tanggal terbit pertama; belum ada klausul AI eksplisit namun tidak ada hak AI training diberikan; masih memuat hak distribusi bebas dalam ruang lingkup lisensi, terpisah dari larangan menjual SFX bentuk asli; studio tetap melarang distribusi mentah & AI training secara internal).
     - **Sebelum `2023-10-22`** → `historical_version_unverified` (`pending_review`, jangan menebak!).
   - **Simpan bukti lisensi resmi (teks verbatim) dari situs Sonniss pada tanggal unduh.** Workspace tidak menyertakan salinan *cached* teks verbatim Sonniss (`verbatim_clause_text_verified_locally = false`). Jika di dalam ZIP ada file lisensi bawaan bundle, simpan sebagai **bukti tambahan** (`--bundled-license-copy`), bukan satu-satunya penentu versi.
   - *(Arsip `.zip` diekstrak lokal native via Python `zipfile` dengan proteksi Zip-Slip. Untuk `.rar`, jika `7z`/`unrar` tidak terpasang, ekstrak manual terlebih dahulu ke `inbox/sonniss/`.)*
2. **BigSoundBank** — https://bigsoundbank.com/
   - Pastikan halaman aset spesifik menampilkan **`Free and Royalty Free`** (CC0 1.0). Simpan HTML/screenshot halaman aset.
   - *Opsional sangat disarankan (bukan syarat mutlak):* akun gratis → *Favorites* → unduh *signed License Certificate PDF*.
3. **ZapSplat** — https://www.zapsplat.com/
   - Akses otomatis dilarang eksplisit oleh ZapSplat. Unduh manual sesuai limit akun.
   - Default asumsi adalah **`basic`** (format **MP3**, **atribusi wajib**). Hanya gunakan **`premium`** jika ada bukti langganan aktif yang mencakup tanggal unduh, atau **`cc0`** jika halaman aset secara spesifik membuktikan CC0 1.0.

---

## 3. Langkah 2 — Impor Lokal ke `pending-review/`

File asli di `inbox/` **tidak diubah dan tidak dihapus**. Remote URL (`https://...`) **selalu ditolak**. Jika `--download-date` tidak diketahui, **jangan** mengisinya dengan tanggal impor atau *mtime* file — biarkan kosong agar aset ditahan di `pending_review`.

### Contoh A — Impor Arsip ZIP Sonniss `#GameAudioGDC` *(Bundle 2024 diunduh `2026-12-07` → Version `2.0`!)*
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library import-sonniss-zip `
  "production\audio-library\inbox\sonniss\Sonniss_GDC_2024_Selected.zip" `
  --bundle-name "GDC 2024 Special" `
  --download-date 2026-12-07 `
  --license-version "2.0" `
  --license-effective-date 2026-08-27 `
  --license-version-matches-date `
  --ai-usage-compliant `
  --commercial-use allowed `
  --reuse-allowed allowed `
  --evidence "production\audio-library\inbox\sonniss\sonniss_license_2026-12-07.pdf"
```
*(Opsional bila ada salinan lisensi bawaan di dalam ZIP: tambahkan `--bundled-license-copy "...\license_inside_zip.pdf" --evidence-source official_and_bundled`. Default `--distribution-mode` adalah `audiovisual_project` untuk penggunaan tersinkronisasi; mode distribusi SFX mentah ditolak dengan label asal penolakan lisensi vs. kebijakan internal studio. Untuk impor file tunggal Sonniss via `import`, sertakan flag `--is-gdc-bundle`.)*

### Contoh B — Impor BigSoundBank (`CC0 1.0`)
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library import `
  "production\audio-library\inbox\bigsoundbank\rain_night.wav" `
  --source BigSoundBank `
  --type ambience `
  --title "Night Rain Street" `
  --category environmental `
  --creator "Joseph SARDIN" `
  --source-url "https://bigsoundbank.com/sound-0621-rain-night.html" `
  --download-date 2026-12-07 `
  --license-name "Creative Commons CC0 1.0 Universal" `
  --evidence "production\audio-library\inbox\bigsoundbank\sound-0621.html" `
  --bsb-free-verified `
  --commercial-use allowed `
  --reuse-allowed allowed `
  --mood ominous,lonely `
  --intensity low `
  --atmosphere rainy_night,abandoned_building `
  --cinematic-function atmosphere_setup `
  --beats mystery,reveal_payoff
```
*(Opsional sertifikat: tambahkan `--bsb-certificate "...\certificate.pdf"`.)*

### Contoh C — Impor ZapSplat Basic (MP3, Atribusi Wajib)
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library import `
  "production\audio-library\inbox\zapsplat\dark_tension.mp3" `
  --source ZapSplat `
  --type bgm `
  --title "Dark Tension Underscore" `
  --category horror `
  --source-url "https://www.zapsplat.com/music/dark-tension-underscore/" `
  --download-date 2026-12-07 `
  --license-name "ZapSplat Standard License (Basic)" `
  --evidence "production\audio-library\inbox\zapsplat\zapsplat_page.png" `
  --zapsplat-tier basic `
  --zapsplat-limit-respected true `
  --attribution-required true `
  --attribution-text "Sound effects and music obtained from https://www.zapsplat.com" `
  --ai-usage-compliant `
  --commercial-use allowed `
  --reuse-allowed allowed `
  --mood ominous,tense `
  --intensity medium `
  --cinematic-function tension_building `
  --beats hook,mystery,escalation
```

### Contoh D — Impor ZapSplat Premium *(Bebas Atribusi Hanya Jika Tanggal Unduh di Dalam Periode Aktif)*
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library import `
  "production\audio-library\inbox\zapsplat\sub_riser.wav" `
  --source ZapSplat `
  --type sound_effect `
  --title "Sub Horror Riser" `
  --source-url "https://www.zapsplat.com/music/sub-horror-riser/" `
  --download-date 2026-12-07 `
  --license-name "ZapSplat Standard License (Premium)" `
  --evidence "production\audio-library\inbox\zapsplat\riser_page.png" `
  --zapsplat-tier premium `
  --zapsplat-premium-proof "production\audio-library\inbox\zapsplat\invoice_2026-12.pdf" `
  --zapsplat-premium-start 2026-12-01 `
  --zapsplat-premium-end 2026-12-31 `
  --zapsplat-premium-attr-free `
  --attribution-required false `
  --ai-usage-compliant `
  --commercial-use allowed `
  --reuse-allowed allowed
```

### Contoh E — Impor ZapSplat Aset CC0 Spesifik *(Jika Halaman Membuktikan CC0 1.0)*
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library import `
  "production\audio-library\inbox\zapsplat\door_knock_cc0.mp3" `
  --source ZapSplat `
  --type sound_effect `
  --title "Wooden Door Knock" `
  --source-url "https://www.zapsplat.com/music/door-knock-cc0/" `
  --download-date 2026-12-07 `
  --license-name "Creative Commons CC0 1.0 Universal" `
  --evidence "production\audio-library\inbox\zapsplat\door_knock_page.html" `
  --zapsplat-tier cc0 `
  --zapsplat-cc0-verified `
  --attribution-required false `
  --commercial-use allowed `
  --reuse-allowed allowed
```

---

## 4. Langkah 3 — Periksa License Gate & Approval Manual

```powershell
.\.venv-tts\Scripts\python.exe -m audio_library check-gate AMB-0001
.\.venv-tts\Scripts\python.exe -m audio_library approve AMB-0001 --approved-by user --notes "Verified label & listened"
```

Output `check-gate` memisahkan tiga lapisan secara tegas: `license_rights_valid` / `license_reasons` (hak & batasan teks lisensi), `studio_policy_compliant` / `studio_policy_reasons` (kebijakan internal studio yang bisa lebih ketat daripada lisensi, disertai `distribution_restriction_source`), serta `manual_review_flags` (Content ID / klaim aktif).

Penolakan / karantina manual:
```powershell
.\.venv-tts\Scripts\python.exe -m audio_library reject SFX-0002 --reason "Kualitas rekaman pecah"
.\.venv-tts\Scripts\python.exe -m audio_library quarantine SFX-0003 --reason "Perlu cek ulang sumber"
```

---

## 5. Langkah 4 — Pencarian, Perencanaan Voice B, Reuse & Atribusi

```powershell
.\.venv-tts\Scripts\python.exe -m audio_library search --mood ominous --intensity medium --atmosphere abandoned_building
.\.venv-tts\Scripts\python.exe -m audio_library plan "production\ep_001\scenes.json" --project-id ep_001 --output "production\ep_001\audio_requirements.json"
.\.venv-tts\Scripts\python.exe -m audio_library validate-plan "production\ep_001\audio_requirements.json"
.\.venv-tts\Scripts\python.exe -m audio_library record-usage --project-id ep_001 --asset-id BGM-0001 --scene-id SCENE-001 --usage-type bgm --start-ms 0 --end-ms 62000 --manifest "production\ep_001\audio_usage_manifest.json"
.\.venv-tts\Scripts\python.exe -m audio_library generate-credits "production\ep_001\audio_usage_manifest.json"
.\.venv-tts\Scripts\python.exe -m audio_library verify-integrity
```

### Proteksi Blocklist & Duplikasi (`130` Hash Unik Terblokir)
- **Hash identik di `assets[]`:** mengembalikan `asset_id` yang sudah ada (nol ID baru).
- **Hash identik di `legacy-quarantine/` (`43` workspace + `9` *staged-only* = `52` file: `33` Mixkit, `17` BigSoundBank Phase 3C, `2` OpenGameArt):** **ditolak** otomatis pada `import`.
- **Hash identik di `internal_isolated_hashes.json` (`78` hash unik: `73` potongan analisis video referensi, cache TTS `Charon`, `3` prototipe Phase 3D, `benchmark_dummy_6s.wav`):** **ditolak** otomatis pada `import`.
- **Hash berbeda tetapi durasi (±0,35 s) & judul mirip (`>= 0.78`):** dicatat pada `possible_duplicates` tanpa menghapus file mana pun.
