# Project Brief — Antigravity 3D Shorts Studio (`/buat-short`)

## 1. Tujuan Proyek

**Antigravity 3D Shorts Studio** adalah sistem produksi otomatis-terkendali untuk menghasilkan video pendek vertikal (**YouTube Shorts**, `1080 × 1920`, `30 FPS`, durasi target `60–80 detik`, batas keras `90 detik`) berbahasa Indonesia secara episodik (standalone maupun multipart hingga 9 episode per batch).

Sistem ini dirancang agar seluruh alur — mulai dari perumusan ide, riset akurasi sejarah, sintesis voice-over, word-level alignment, pencampuran audio, rendering 3D/2.5D berbasis WebGL/Remotion, quality assurance otomatis, hingga pemaketan siap unggah (`SIAP_UPLOAD/`) — dapat dijalankan dari **satu entry point terpadu: `/buat-short`**.

---

## 2. Identitas Kreatif & Niche Aktif

- **Arah Visual:** **`Living History — Animated Worlds`**
  - Pedoman artistik: [`referensi_design_animasi_baru.png`](../referensi_design_animasi_baru.png), [`PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md`](../PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md), [`docs/CHANNEL_VISUAL_BIBLE.md`](CHANNEL_VISUAL_BIBLE.md), dan 4 preview still 1080×1920 di root repository (`../../shot1_establishing_wide.png` s.d. `../../shot4_carved_artifact.png`).
  - Ciri utama: karakter stylized 3D/2.5D ekspresif (tanpa outline kartun hitam tebal), lingkungan sejarah organik berlapis (`FG/MG/BG`), dunia yang dihuni aktivitas zamannya, pencahayaan natural-sinematik kontekstual, kamera halus bermotivasi (`smoothGlide`), tanpa DOF/blur pada subjek utama & teks.
- **Niche Utama — Sejarah yang Jarang Diberitakan:**
  1. **Forgotten History (`forgotten_history`)**: kerajaan/peradaban terlupakan, tokoh kurang dikenal, peristiwa yang tenggelam dari narasi populer, artefak/prasasti/kapal kuno, dan kehidupan sehari-hari masa lalu.
  2. **History Revisited (`history_revisited`)**: kisah sejarah lama yang ditinjau kembali karena adanya penelitian, penggalian arkeologi, arsip, atau informasi terbaru *(wajib memisahkan tanggal peristiwa, tanggal penemuan/penggalian, tanggal publikasi penelitian, dan tanggal berita)*.
- **Kompatibilitas Legacy:** Tiga niche lama (`Horor & Misteri Psikologis`, `Urban Legend & Folklore`, `Kisah Nyata Misterius`) serta 11 episode historis (`ep001`–`ep011`) tetap didukung penuh secara backward-compatible.

---

## 3. Batasan Hardware & Operasional

- **Mesin Produksi:** Windows 11 · **AMD Ryzen 5 2400G** · **16 GB RAM** · **AMD Radeon RX 570 4 GB** (non-NVIDIA / tanpa CUDA).
- **Konsekuensi Desain:**
  - Wajib `--gl angle` (Direct3D11 hardware WebGL 2.0), `concurrency: 2`, `chunk_size: 500`, `max_parallel_renders = 1`.
  - Render final memakai metode chunked lossless PNG (`renderFrames()`) + muxing FFmpeg sistem (menghindari crash `@remotion/compositor` `0xC0000005` pada Windows).
  - Direktori sementara Remotion (`REMOTION_TMP`) wajib diarahkan ke drive `D:` (`cartoon-short-kit/.remotion-tmp`) agar partisi `C:` tidak kehabisan ruang.
- **Pengendalian Biaya TTS:**
  - Batch baru memakai **GeraiKita AI (`elevenlabs-tts`)** dengan pilihan voice eksplisit tingkat batch (**`Laura`** atau **`Arnold`**), biaya terdokumentasi `100 GP / successful request` (chunk <= 1.000 karakter), cache SHA-256 terisolasi, dan gerbang persetujuan tunggal sebelum panggilan live.
  - Revisi visual, visual rebuild, QA, re-render, dan packaging **wajib 0 GP** (audio reuse byte-for-byte).

---

## 4. Model Kolaborasi AI

| Peran | Tanggung Jawab |
|---|---|
| **Pemilik Proyek (`MFirSyah`)** | Arah kreatif, persetujuan konsep/biaya/PR, human playback sign-off, dan keputusan publikasi. |
| **ChatGPT** | Penalaran tingkat tinggi, analisis, desain sistem, penyusunan spesifikasi, review kode & arsitektur berbasis repository GitHub ini. |
| **Google Antigravity** | Implementasi kode, eksekusi `/buat-short`, menjalankan test suite, rendering lokal, QA teknis/visual, serta sinkronisasi dokumentasi & PR ke GitHub. |
