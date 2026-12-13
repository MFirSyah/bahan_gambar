# MASTER SYNC BEAT SHEET — [Judul Episode] (`work/SYNC_BEAT_SHEET.md`)

- **Content ID:** `[content_id]`
- **FPS Timeline:** `30`
- **Rounding Policy:** `frameAt(seconds, 30) = Math.round(seconds * 30)` — **SELALU hitung dari timestamp absolut (`seconds`), BUKAN penjumlahan durasi shot sebelumnya** untuk mencegah cumulative drift.
- **Sumber Audio Absolut:** `[narration_master.wav — durasi XX.XX s = XXXX frame]`
- **Sumber Word Timings:** `[words.json — status alignment: verified | needs_review]`
- **Aturan Offset Eksplisit:**
  - Visual/reaksi: boleh `0` hingga `-3 frame` sebelum kata pemicu (harus dicatat di kolom Offset).
  - SFX: toleransi target `0–2 frame` terhadap aksi visual.
  - Anti-reveal prematur: objek/bukti/nama penting **tidak boleh** muncul sebelum kata pemicunya kecuali ditandai `[FORESHADOW]`.

## Pemetaan 6 Kanal Sinkronisasi

| Shot ID | Time Abs (s) | Frame Abs (`frameAt`) | Offset (f) | 1. Audio (Narasi / Jeda / BGM / SFX) | 2. Transisi | 3. Visual & Bukti (Anti-Prematur) | 4. Kamera (Move, Start→End, FOV) | 5. Acting 2.5D (Ekspresi, Gestur, Pose) | 6. Teks Layar (Subtitle, Posisi, Label/Plakat) | Alasan Naratif |
| :--- | :--- | :--- | :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `S01` | `0.00–3.20` | `0–96` | `0` | Narasi B01: `"..."` · BGM `-20 dB` ambient · SFX `[...]` @ `1.40s (f42)` | Hard open (Frame 0 = poster) | `[Lokasi, karakter, prop awal]` | `[Slow dolly push 0.25%/f, eye-level, fov 38]` | `[curious, idle breathing, blink @ f48]` | Subtitle `lower-middle`, Preset `[...]`, kata emphasis: `[...]` | Hook 0–3 detik |
| `S02` | `3.20–8.50` | `96–255` | `-2` | Narasi B02: `"..."` · Jeda `0.35s` @ `5.80s` | Hard cut @ `f96` | `[Reveal prop X @ 6.15s / f185]` | `[Pedestal up + subtle tilt]` | `[tense, head turn @ f183 (-2f)]` | Subtitle `lower-middle`, aman dari prop X | Membangun konteks & anomali |

## Cross-Channel & Creative Review QA Checklist (`Living History — Animated Worlds`)
- [ ] Semua frame dihitung dari `frameAt(seconds, 30)` absolut (nol cumulative drift).
- [ ] Durasi total `shots.json` == durasi `narration_master.wav` (tanpa speed/pitch change).
- [ ] Tidak ada scene repetitif/monoton atau sekadar mengganti latar tanpa perkembangan informasi/cerita.
- [ ] Jenis shot & gerak kamera bervariasi (wide, tracking, push-in/pull-out, close-up artefak, OTS, low/high angle, pan/tilt) dengan kurva halus (`smoothGlide`) dan motivasi naratif jelas.
- [ ] Setiap adegan memiliki kedalaman `FG / MG / BG` & aktivitas lingkungan yang autentik sesuai periode sejarah (tidak mencampur era).
- [ ] Karakter, kostum, ekspresi, dan properti konsisten lintas scene; tidak ada properti/bukti yang muncul terlalu cepat.
- [ ] Setiap SFX/BGM selaras dengan konteks periode & aksi visual (`0–2 frame`); keheningan digunakan secara artistik bila tepat.
- [ ] Subtitle no-box tidak menutupi wajah karakter, artefak penting, peta, atau teks layar; semua tanggal/label/peta lolos cek fakta.
- [ ] DOF nonaktif pada subjek utama, artefak bukti, teks, plakat, dan subtitle.
- [ ] Performa & jumlah mesh/partikel realistis untuk AMD Ryzen 5 2400G + Radeon RX 570 (`--gl angle`, preview `scale 0.5`).
