# Channel Visual Bible — Living History: Animated Worlds

> **Status:** `ACTIVE — LIVING HISTORY VISUAL & NICHE UPDATE (2026-12-13)`  
> **Arah Visual Aktif:** **`Living History — Animated Worlds`** (mengacu pada [PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md) dan acuan artistik [referensi_design_animasi_baru.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/referensi_design_animasi_baru.png)).  
> **Prinsip Referensi:** `referensi_design_animasi_baru.png` adalah pedoman arah desain (tampilan karakter, lingkungan organik, komposisi, cahaya, kamera, transisi, suasana) — **bukan** aset yang disalin mentah-mentah. Dilarang menyalin karakter, lokasi, atau detail sejarah dari gambar apabila tidak sesuai dengan topik episode.  
> **Prioritas:** Channel Visual Bible memegang prioritas identitas tertinggi di atas `references/STYLE_BLUEPRINT.md`. Seluruh sistem teknis produksi (Remotion + Three.js + R3F, `/buat-short`, GeraiKita TTS `Laura`/`Arnold`, subtitle no-box A–F, audio library/engine, render 1080×1920 @ 30 FPS pada AMD Ryzen 5 2400G + RX 570) tetap dipertahankan.

---

## 1. Identitas Payung Channel

- **Arah Gaya Animasi:** **`Living History — Animated Worlds`** — menghidupkan masa lalu melalui dunia animasi 3D/2.5D yang terasa nyata, organik, dihuni, emosional, dan akurat secara sejarah.
- **Niche Utama:** **Sejarah yang Jarang Diberitakan** — kisah sejarah Indonesia maupun dunia yang terlupakan, kurang dikenal, tersembunyi, atau ditinjau kembali karena adanya penelitian, temuan arkeologis, arsip, maupun informasi terbaru.
- **Bahasa Utama:** Bahasa Indonesia natural, artikulasi jelas, pelafalan nama tokoh/kerajaan/tempat terverifikasi.
- **Format Teknis (Dipertahankan):** 9:16 Vertikal (`1080 × 1920` default, `30 FPS`, H.264 MP4; intermediate frame lossless PNG; `1440 × 2560` hanya opsional pasca-benchmark).
- **Durasi:** Target utama **`60–80 detik`** per episode; batas keras **`90 detik`**.
- **Narasi & TTS (Dipertahankan):**
  - **Single-narrator storytelling (POV orang ketiga)** via **GeraiKita AI (`elevenlabs-tts`)** dengan pilihan eksplisit tingkat batch **`Laura` (`laura`)** atau **`Arnold` (`arnold`)**.
  - Penyampaian terdengar seperti pencerita sejarah yang hidup — ekspresif dan bervariasi secara alami mengikuti emosi beat (*tegas, tenang, antusias, sedih, misterius*), bukan pembaca artikel yang datar dan bukan dramatisasi berlebihan di setiap kalimat.
  - **Narration-first (tanpa time-stretch / pitch-shift):** durasi visual selalu mengikuti audio narasi final (`narration_raw.wav` / `narration_master.wav`).

---

## 2. Dua Kelompok Konten Utama & Fokus Editorial

| Kelompok Konten | `story_type` | Fokus Editorial | Preset Subtitle Awal | Arah Suasana & Pencahayaan |
| :--- | :--- | :--- | :--- | :--- |
| **Forgotten History** | `forgotten_history` | Kerajaan/peradaban terlupakan, tokoh sejarah kurang dikenal, peristiwa tertimbun narasi populer, artefak/prasasti/kapal kuno, kehidupan sehari-hari masa lalu | `PRESET_D` (Documentary / Editorial Gold) atau `PRESET_A` | Natural-sinematik sesuai era & lokasi (cahaya matahari hangat, kabut pagi/senja, batu/kayu organik, bayangan dingin lembut) |
| **History Revisited** | `history_revisited` | Kisah sejarah lama yang ditinjau kembali karena penelitian, temuan arkeologis, ekskavasi, arsip, atau publikasi terbaru | `PRESET_D` (Documentary / Editorial Gold) | Kontras lintas masa (masa lalu yang hidup vs situs ekskavasi/arsip/artefak terukur dengan penanda tanggal jelas) |

> **Kompatibilitas Batch Legacy:** Tiga niche proyek terdahulu (`Horor & Misteri Psikologis` / `fiction`, `Urban Legend & Folklore` / `folklore`, `Kisah Nyata Misterius` / `true_story`) tetap dipertahankan di registry dan pipeline khusus untuk revisi, resume, QA, re-render, dan packaging batch lama tanpa merusak data historis.

### Standar Akurasi & Pemisahan Tanggal Sejarah (Wajib)
1. **Urutan prioritas sumber:** (1) Sumber primer (prasasti, arsip, catatan sezaman, artefak, katalog koleksi) → (2) Publikasi ilmiah & riset arkeologi/sejarah → (3) Museum, universitas, lembaga penelitian, arsip nasional & kebudayaan → (4) Institusi sejarah & media kredibel.
2. **Pemisahan fakta vs interpretasi:** bedakan dengan tegas fakta terverifikasi, interpretasi peneliti, teori, dan perdebatan; dilarang mengubah dugaan menjadi fakta pasti atau mengarang tokoh, dialog, kutipan, tanggal, maupun artefak.
3. **Pemisahan 4 jenis tanggal (`History Revisited`):** selalu bedakan **(a) tanggal peristiwa sejarah terjadi**, **(b) tanggal penemuan/penggalian dilakukan**, **(c) tanggal penelitian dipublikasikan**, dan **(d) tanggal berita/pembaruan diterbitkan**. Jangan melabeli temuan lama sebagai "penemuan terbaru" tanpa bukti pembaruan aktual.
4. **Anti-anakronisme & label rekonstruksi:** dilarang menggabungkan beberapa periode sejarah dalam satu visual seolah terjadi bersamaan. Visual yang merupakan reka ulang wajib diperlakukan & ditandai sebagai **ilustrasi rekonstruksi**, bukan bukti dokumentasi asli.

---

## 3. Prinsip Visual & Metode Pembuatan `Living History — Animated Worlds`

### 3.0 Metode Pembuatan Visual (Hybrid 3D Depth-Parallax + Atmospheric WebGL di Engine Existing)
> **Koreksi Arah Artistik:** Pendekatan *pure procedural* Three.js `boxGeometry`/`coneGeometry` + figur Canvas2D ber-outline hitam tebal **tidak cukup** untuk mencapai standar film animasi sejarah sinematik (`Living History — Animated Worlds`) dan **dilarang** menjadi metode utama episode sejarah baru.

Gunakan fondasi engine yang sudah ada (`cartoon-short-kit/` — Remotion + Three.js + R3F) dengan jalur produksi visual hybrid ramah **AMD Ryzen 5 2400G + Radeon RX 570 4 GB**:
1. **Aset Visual Berkualitas Film Animasi Stylized 3D:** hasilkan *hero art plates* / aset visual 9:16 yang kohesif lintas shot (konsisten identitas karakter, kostum, arsitektur era, material berumur, dan arah cahaya — tanpa outline kartun hitam tebal) atau *insert CG Blender* apabila adegan memerlukan rotasi objek 3D penuh 360°.
2. **Proyeksi Kedalaman 3D & Atmosfer Hidup di Three.js (`src/lib/livingHistoryWorld.tsx`):** gunakan `LivingHistoryDepthStage` (mesh 3D ter-subdivisi dengan *depth-map displacement* nyata, kurva kamera kontinu `smoothGlide` + `<EditorialCameraSync>`, *ACES Filmic Tone Mapping* tanpa `InkPass` garis hitam kasar, berkas cahaya matahari volumetrik, partikel debu/kabut berlapis kedalaman `z` secara deterministik).
3. **Review Visual Bersih Pra-Subtitle:** evaluasi look-dev & referensi visual dalam `cleanReferenceMode: true` (**tanpa judul, label, badge, atau subtitle**) sebelum lapisan subtitle *no-box* produksi (`<DynamicSubtitle>`) dikompositkan terpisah.
4. **Anti-Template Lintas Episode:** jangan menerapkan satu desain bangunan, satu karakter, atau satu palet warna yang sama ke semua episode — setiap cerita wajib menyesuaikan arsitektur, kostum, vegetasi, material, cuaca, dan warna sesuai periode, lokasi, budaya, dan peristiwa sejarahnya.

### 3.1 Karakter Stylized 3D yang Ekspresif
- **Anatomi & kualitas permukaan:** Proporsi manusia dewasa stylized 3D yang meyakinkan (*painterly* 3D shading, kulit hangat dengan pantulan cahaya/bayangan natural, helai rambut terukur, lipatan kain periodik, tanpa outline kartun hitam tebal).
- **Ekspresi mengikuti emosi cerita:** `curious`, `concerned`, `awed`, `serious`, `sad`, `surprised`, `focused` — ekspresi halus dan natural (bukan senyum generik atau wajah kaku).
- **Konsistensi antar-scene:** Karakter, wajah, rambut, kostum, dan properti khas wajib konsisten di seluruh episode (terdokumentasi di `CHARACTER_BIBLE.md` dan dijaga lewat *visual reference chaining*), kecuali perubahan memang dijelaskan oleh cerita.

### 3.2 Lingkungan 3D Organik, Kaya Detail & Dihuni
- **Tiga lapisan kedalaman (`FG / MG / BG`):** setiap adegan dirancang memiliki elemen *foreground* (gerbang, pilar, bahu OTS, dedaunan, tepi meja/kapal), *midground* (karakter utama, aktivitas sosial, artefak/bukti), dan *background* (arsitektur kota/candi/pelabuhan, lanskap, gunung, langit & kabut atmosferik) untuk menghasilkan kedalaman dan paralaks nyata.
- **Dunia yang terasa dihuni:** hadirkan aktivitas latar yang relevan dengan zaman (pedagang di pasar, pengrajin, pelaut di dermaga, warga melintas) — hindari dunia yang kosong, steril, atau terasa seperti pameran aset 3D kaku.
- **Material & artefak natural:** gunakan tekstur prosedural organik (batu berukir, relief/prasasti, kayu lapuk, tanah, kain tenun, air, dedaunan) yang ringan untuk GPU **AMD Radeon RX 570 4 GB**.

### 3.3 Bahasa Kamera, Komposisi & Transisi
- **Kamera selalu punya motivasi naratif** (memperkenalkan skala, mengikuti aksi, menyingkap artefak, atau menekankan emosi).
- **Variasi shot wajib (jangan satu tipe shot untuk semua scene):**
  - *Establishing / wide shot* (skala kota, situs, lanskap, atau peristiwa)
  - *Tracking shot* (mengikuti karakter atau aktivitas sosial)
  - *Push-in / pull-out* (menekankan penemuan, detail penting, atau perubahan emosi)
  - *Close-up / detail shot* (artefak, prasasti, naskah, wajah, tangan)
  - *Over-the-shoulder (OTS)* (mengajak penonton mengamati dari sudut pandang orang ketiga)
  - *Low angle / high angle* (skala, kekuasaan, kerentanan, konteks ruang)
  - *Pan / tilt* (memperkenalkan detail lingkungan bertahap)
- **Kehalusan gerak:** gunakan kurva kontinu `smoothGlide` + `<EditorialCameraSync>` tepat sebelum `<EditorialPostStack>` agar bebas cut-lag. Hindari gerakan patah-patah, zoom berulang tanpa alasan, dan kamera yang terus bergerak melelahkan.
- **Transisi menyatu dengan cerita:** *hard cut* bermotivasi gerak/narasi, *match cut*, *reveal*, *fade*, atau perpindahan kamera halus — hindari transisi template berlebihan.
- **Ketajaman & DOF:** DOF/blur tetap **NONAKTIF secara default** pada subjek utama, wajah karakter, artefak, prasasti, teks/peta layar, dan subtitle.

### 3.4 Pencahayaan, Efek Atmosfer & Palet Warna Adaptif
- **Efek secukupnya untuk atmosfer:** sinar matahari alami (*sunlight/golden hour/overcast*), bayangan terarah, kabut tipis, asap/debu ringan di berkas cahaya, dedaunan, hujan ringan, atau riak air bila relevan. Dilarang glow berlebihan atau ledakan partikel tanpa alasan.
- **Palet warna kontekstual (bukan aturan kaku satu warna):**
  - Kecenderungan acuan referensi (`referensi_design_animasi_baru.png`): warna bumi & natural sinematik — kayu/tanah hangat (`#5C3E2E`, `#8B5E3C`), dedaunan/lumut (`#4D5944`, `#8B9E7C`), batu pasir/perkamen (`#D6B98C`, `#C4A57B`), cahaya matahari hangat/terakota (`#C47B46`, `#E5A95E`), dan langit/bayangan biru-slate dingin (`#5E83A8`, `#2C3E55`).
  - **Wajib adaptif per cerita:** sesuaikan karakter warna dengan era, geografi, cuaca, waktu (pagi, siang terik, senja, mendung, malam lentera, interior arsip/museum), dan emosi cerita. **Jangan memberi semua episode palet oranye-biru yang seragam.**

---

## 4. Tipografi & Aturan Mutlak Subtitle (Dipertahankan)

- **Aturan No-Box Mutlak:** Dilarang memakai background solid, semi-transparan, caption box, pill/rounded container, panel, strip lebar, atau text background block (`background: "none"`).
- **Keterbacaan:** Outer stroke `#000000` dengan urutan `paintOrder: "stroke fill"` + drop shadow halus.
- **Highlight & Sinkronisasi:** Karaoke word-by-word deterministik dari `words.json` dan `frameAt(seconds, 30)` — 6 preset `PRESET_A`..`PRESET_F` (rekomendasi awal sejarah: `PRESET_D` editorial gold atau `PRESET_A` kinetic minimal).
- **Posisi & Safe Zone (`1080 × 1920`):** `lower-middle`, maks 2 baris; kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`.
- **Teks layar & label sejarah:** Peta, tahun, lokasi, dan label rekonstruksi wajib lolos pemeriksaan fakta dan bebas clipping.

---

## 5. Creative Review & Guardrail QA Pra-Render

1. **Frame 0 = Poster:** Frame pertama harus langsung menampilkan komposisi dunia sejarah yang tajam, hidup, dan menarik (bukan layar hitam kosong).
2. **Anti-Monoton & Anti-Slideshow:** Sebelum render final, periksa setiap scene: apakah ada adegan yang berulang, statis tanpa tujuan, tidak sinkron dengan narasi, atau hanya mengganti latar tanpa perkembangan informasi? Revisi sebelum render.
3. **Intentional Stillness vs Unintentional Freeze:** Tahan kamera singkat (*locked/micro-glide*) tetap sah untuk inspeksi artefak, prasasti, atau momen emosional; animasi beku tak disengaja tetap cacat QA.
4. **Audio & Keheningan:** Pertahankan sistem `audio_library` (cek aset berlisensi lebih dulu + reuse + catat atribusi) & `audio_engine`; BGM tidak menutupi narasi; keheningan diperbolehkan sebagai pilihan artistik saat tepat.
5. **Kesiapan Hardware RX 570 4 GB:** Pertahankan level detail & jumlah partikel/mesh yang realistis (`--gl angle`, preview `--scale 0.5`, `concurrency: 2`, `max_parallel_renders: 1`).
