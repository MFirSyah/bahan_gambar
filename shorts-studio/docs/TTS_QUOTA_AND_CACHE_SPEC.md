# Spesifikasi Kuota, Rate Limit, Retry & Cache Gemini TTS (Free Tier)

> **Status:** `DESIGN SPEC ONLY (PHASE 1)` — **Tidak ada panggilan API yang dijalankan pada PHASE 1.**

## 1. Tujuan Operasional
- Mendukung produksi hingga **maksimal 9 Shorts/hari** (`3 / 6 / 9 / custom 1–9`) pada **Google AI Studio / Gemini Developer API Free Tier**.
- Menggunakan **satu narator tunggal** (`docs/narrator_voice_config.json`) dengan target **1 request TTS = 1 Short utuh**.
- Menjamin tidak ada upgrade berbayar atau perpindahan ke Vertex AI / Enterprise Agent Platform tanpa persetujuan eksplisit user.

## 2. Bucket Kuota (Wajib Verifikasi Ulang pada Dashboard Project)
Angka yang pernah dilaporkan user (perlu diverifikasi ulang pada halaman *Rate Limits* Google AI Studio sebelum batch pertama):

| Model *(wajib verifikasi resmi)* | RPM | TPM | RPD | Status |
| :--- | :---: | :---: | :---: | :--- |
| `gemini-3.8-flash-tts` (utama) | `3` | `10K` | `10` | `PENDING_OFFICIAL_VERIFICATION` |
| `gemini-3.8-flash-lite-tts` (opsional) | `3` | `10K` | `10` | `PENDING_OFFICIAL_VERIFICATION` (nonaktif sampai audition lulus) |

- Kedua model memiliki **bucket terpisah**. Jangan menggabungkannya sebagai satu pool `20 RPD` yang bisa dipertukarkan.
- Untuk batch `9 Shorts` pada bucket `10 RPD` model utama, sisakan **minimal 1 request** untuk retake penting. Jangan menjanjikan semua 9 video pasti selesai bila terjadi error, retake ganda, atau pemecahan naskah.
- **Jangan mencampur** `Flash` dan `Flash-Lite` dalam batch yang sama tanpa persetujuan user karena karakter vokal bisa berbeda walau `voice_id` sama.

## 3. Estimasi Pre-Flight Sebelum Memanggil API
Sebelum memicu sintesis batch di PHASE 3:
1. Pastikan **judul** setiap video sudah disetujui eksplisit oleh user di `production/content_registry.json`.
2. Finalisasi `SCRIPT.md` dan `voice_direction.json`.
3. Estimasi per video: jumlah karakter/kata, estimasi input tokens, estimasi durasi audio (`~130–160 kata/menit` untuk narasi sinematik Bahasa Indonesia), dan jumlah request (`idealnya 1`).
4. Jika naskah melampaui batas 1 request dan harus dipecah pada batas paragraf/beat, hitung ulang total request. Jika melebihi kuota aman, **berhenti dan minta keputusan user** (kurangi batch, persingkat naskah, atau tunda job).
5. Tampilkan proyeksi pemakaian vs sisa kuota harian sebelum eksekusi.

## 4. Rate Limiter & Kebijakan Retry
- **Terpisah per model dan project.**
- **Scheduler serial konservatif** (bukan paralel). Jika `3 RPM` terkonfirmasi, sisipkan jeda minimal `21–25 detik` antar request pada model yang sama.
- Hormati header `Retry-After` atau petunjuk waktu reset dari respons API.
- Bedakan `429` akibat `RPM`, `TPM`, vs `RPD` **hanya jika** payload respons API menyatakan secara jelas; bila tidak jelas, gunakan exponential backoff konservatif.
- **Batas retry ketat** (mis. maks `2` retry untuk error transien). Jangan pernah retry tanpa batas.
- **Jangan mengirim ulang** request untuk video yang file WAV validnya sudah tersimpan.
- Jika kuota RPD model utama habis: simpan semua aset WAV yang sudah berhasil, tandai sisa video di `content_registry.json` sebagai `pending_quota` atau `blocked`, simpan state untuk resume, lalu berhenti dengan laporan jelas.

## 5. Persistent SHA-256 Cache & Resume
- Hitung hash `SHA-256` dari payload JSON kanonis berisi:
  1. Teks narasi yang dinormalisasi (whitespace/line endings konsisten)
  2. `provider`
  3. `endpoint` / `model_id`
  4. `voice_id`
  5. `language`
  6. Seluruh objek `voice_direction` / style metadata yang memengaruhi output
  7. Parameter format audio relevan
- Perubahan sekecil apa pun pada naskah, model, `voice_id`, atau arahan acting **wajib** menghasilkan cache key berbeda.
- **Cache hit:** Langsung salin/referensikan WAV tervalidasi tanpa memanggil API dan tanpa mengurangi kuota.
- **Lokasi gitignored:**
  - `production/.tts-cache/vo.cache.json`
  - `production/.tts-cache/.tts-quota-log.json`
  - Jangan pernah menyimpan `GEMINI_API_KEY` atau header Authorization di cache maupun log.

## 6. Rencana Mode CLI (Untuk Implementasi PHASE 3)
Saat script CLI TTS dibangun setelah verifikasi dokumentasi resmi, sediakan flag:
- `--dry-run` — menghitung hash cache, proyeksi token, proyeksi request, dan sisa kuota **tanpa pernah memanggil API**.
- `--batch <manifest>` — menjalankan sintesis serial dengan checkpoint per video & dukungan resume pasca-restart.
- `--quota` — menampilkan ringkasan penggunaan dari `.tts-quota-log.json` dan status cache hit/miss.
