# Panduan Pembaruan Gaya Animasi dan Niche

> **Jenis dokumen:** Instruksi perubahan terbatas untuk Google Antigravity  
> **Referensi visual wajib:** `referensi_design_animasi_baru.png`  
> **Ruang lingkup:** Mengubah arah visual animasi dan niche konten saja.  
> **Prinsip utama:** Pertahankan sistem produksi yang sudah berjalan. Jangan membangun ulang proyek.

---

## 1. Tujuan Pembaruan

Proyek video Shorts yang sudah terpasang dan berjalan tidak perlu dirombak. Pembaruan ini hanya mengarahkan proyek ke identitas kreatif baru:

- **Gaya animasi:** `Living History — Animated Worlds`.
- **Niche utama:** sejarah yang jarang diberitakan, terlupakan, tersembunyi, kurang dikenal, atau kembali menarik perhatian karena adanya penemuan maupun informasi terbaru.

Gunakan gambar `referensi_design_animasi_baru.png` sebagai acuan utama untuk memahami tampilan karakter, lingkungan, komposisi gambar, pencahayaan, pergerakan kamera, transisi, dan suasana visual. Gambar tersebut adalah pedoman arah desain, bukan aset yang harus ditiru mentah-mentah. Jangan menyalin karakter, lokasi, atau detail sejarah dari gambar apabila tidak sesuai dengan topik episode yang sedang dibuat.

## 2. Kondisi Sistem yang Wajib Dipertahankan

Sistem saat ini telah berjalan. Karena itu, lakukan perubahan secara minimal dan hanya pada bagian yang memang terkait dengan gaya visual dan niche.

| Bagian | Ketentuan |
|---|---|
| Komputer produksi | Tetap menggunakan PC saat ini: AMD Ryzen 5 2400G dan Radeon RX 570. |
| Platform pengerjaan | Tetap menggunakan Google Antigravity. |
| Perintah produksi | Tetap satu perintah utama: `/buat-short`. |
| Skill | Pertahankan hasil penggabungan skill yang sudah dilakukan. Jangan menghidupkan kembali alur dua skill/perintah terpisah. |
| TTS | Tetap menggunakan GeraiKita. |
| Audio | Pertahankan sistem audio, library, metadata, dan mekanisme penggunaan ulang yang sudah ada. |
| Render dan ekspor | Pertahankan konfigurasi, alur render, validasi, dan struktur hasil ekspor yang sudah berjalan. |
| Subtitle dan sinkronisasi | Pertahankan sistem subtitle, timing, sinkronisasi audio-visual, serta aturan safe zone yang sudah ada. |
| Dependensi dan struktur proyek | Jangan mengganti framework, engine, dependensi, atau struktur utama hanya demi menerapkan gaya baru. |

**Larangan perubahan yang tidak diminta:**

- Jangan membuat ulang proyek dari awal.
- Jangan mengganti atau menambah perintah produksi baru.
- Jangan memisahkan kembali skill `/buat-short` menjadi dua alur pengguna.
- Jangan mengganti GeraiKita dengan penyedia TTS lain.
- Jangan menghapus, mengganti, atau memigrasikan sistem audio yang sudah ada.
- Jangan mengubah konfigurasi render, resolusi, frame rate, format ekspor, subtitle, atau sistem sinkronisasi kecuali ditemukan hambatan nyata yang secara langsung mencegah penerapan gaya baru. Jika hambatan seperti itu ditemukan, jelaskan dan minta persetujuan sebelum mengubahnya.
- Jangan melakukan refactor besar, instalasi dependensi baru, atau pembersihan file yang tidak berkaitan.
- Jangan mengasumsikan spesifikasi RAM, penyimpanan, atau komponen PC lain yang tidak disebutkan.

## 3. Arah Desain Baru: Living History — Animated Worlds

### 3.1 Identitas visual

Bangun ulang **arah artistik**, bukan fondasi teknis sistem. Hasil akhirnya harus terasa seperti penonton sedang memasuki kembali dunia pada masa lampau, bukan sekadar melihat rangkaian gambar sejarah.

Karakteristik visual yang dituju:

1. **Karakter 3D bergaya stylized dan ekspresif.** Proporsi dapat sedikit distilisasi, tetapi gerak, ekspresi wajah, gestur, pakaian, dan material tetap meyakinkan.
2. **Lingkungan 3D yang organik dan kaya detail.** Arsitektur, lanskap, interior, pasar, jalan, kapal, artefak, dan lingkungan sosial harus terasa memiliki kedalaman serta konteks zamannya.
3. **Tampilan sinematik yang natural.** Gunakan pencahayaan, bayangan, kabut, atmosfer, tekstur, dan kedalaman ruang untuk membangun suasana. Hindari tampilan yang terlalu bersih, kosong, kaku, atau seperti demonstrasi aset 3D.
4. **Dunia yang terasa dihuni.** Tambahkan aktivitas latar yang relevan, seperti orang bekerja, berdagang, berjalan, membuat benda, berlayar, atau melakukan kegiatan sehari-hari pada periode tersebut.
5. **Konsistensi visual.** Karakter, kostum, properti, arsitektur, warna, serta kondisi lingkungan harus konsisten dalam satu episode, kecuali perubahan memang dijelaskan oleh cerita.

### 3.2 Karakter dan lingkungan

- Buat karakter dengan siluet, wajah, kostum, dan gestur yang mudah dibaca pada layar ponsel.
- Ekspresi harus mengikuti emosi cerita: penasaran, khawatir, takjub, serius, sedih, atau terkejut bila memang sesuai.
- Gerakan tidak boleh terasa seperti boneka atau sekadar berpindah posisi. Gunakan gerak tubuh kecil yang wajar ketika karakter sedang mengamati, berjalan, bekerja, atau berinteraksi.
- Rancang lokasi dengan lapisan foreground, midground, dan background agar kamera dapat menghasilkan kedalaman dan paralaks.
- Berikan detail yang relevan dengan periode sejarah, bukan dekorasi acak yang hanya membuat gambar ramai.
- Jaga kesinambungan desain karakter dan lingkungan antar-scene. Gunakan ulang aset yang memang mewakili objek atau tempat yang sama.

### 3.3 Kamera dan komposisi

Pergerakan kamera harus membantu penonton memahami cerita, menemukan informasi, atau merasakan emosi. Jangan menggerakkan kamera tanpa alasan.

Variasikan pendekatan shot sesuai kebutuhan adegan, misalnya:

- **Establishing / wide shot:** memperkenalkan kota, bangunan, lanskap, atau skala peristiwa.
- **Tracking shot:** mengikuti karakter atau aktivitas yang sedang berlangsung.
- **Push-in / pull-out:** menekankan penemuan, detail penting, atau perubahan emosi.
- **Close-up / detail shot:** memperlihatkan artefak, tulisan, wajah, tangan, atau bukti sejarah.
- **Over-the-shoulder:** mengajak penonton mengamati sesuatu dari sudut pandang karakter.
- **Low angle / high angle:** memperkuat kesan skala, kekuasaan, kerentanan, atau konteks ruang.
- **Pan / tilt:** memperkenalkan detail lingkungan secara bertahap.

Aturan kamera:

- Pergerakan harus halus dan memiliki awal, tujuan, serta akhir yang jelas.
- Hindari gerakan patah-patah, perubahan kecepatan mendadak, zoom berulang tanpa alasan, dan kamera yang terus bergerak sehingga melelahkan.
- Jangan menggunakan satu jenis shot untuk semua scene.
- Setiap perpindahan shot harus mempertahankan orientasi ruang dan kesinambungan aksi.
- Komposisi harus tetap terbaca dalam format video vertikal.

### 3.4 Efek, pencahayaan, dan transisi

Efek visual digunakan untuk mendukung suasana, bukan menjadi pusat perhatian.

Gunakan seperlunya:

- Sinar matahari, pantulan cahaya, dan bayangan yang sesuai dengan lokasi serta waktu.
- Kabut, asap, debu, hujan, partikel, dedaunan, atau gerakan air ketika relevan.
- Perubahan atmosfer untuk memperkuat peralihan waktu, lokasi, atau emosi.
- Transisi yang menyatu dengan aksi atau objek, seperti match cut, cut berdasarkan gerakan, reveal, fade, atau perpindahan kamera.

Hindari efek berlebihan, ledakan partikel tanpa alasan, glow berlebihan, gerakan kamera agresif, transisi template yang terlalu sering, dan efek yang membuat detail sejarah sulit dilihat.

### 3.5 Warna dan suasana

Gunakan palet yang mengikuti konteks lokasi, era, cuaca, waktu, dan emosi cerita. Referensi visual menunjukkan kecenderungan warna natural dan sinematik: warna bumi, hijau lingkungan, batu dan kayu, cahaya hangat, serta bayangan yang lebih dingin.

Palet tersebut bukan aturan kaku. Jangan memberi semua episode warna oranye-biru yang sama. Setiap cerita harus memiliki karakter warna yang sesuai dengan dunia dan suasananya.

## 4. Niche Baru: Sejarah yang Jarang Diberitakan

### 4.1 Fokus editorial

Pilih cerita sejarah yang mempunyai nilai penemuan atau sudut pandang menarik, terutama:

1. Kerajaan, peradaban, kota, komunitas, dan tokoh yang kurang dikenal.
2. Peristiwa yang terlupakan, jarang dibahas, atau tenggelam dalam narasi sejarah populer.
3. Artefak, prasasti, naskah, bangunan, kapal, situs, dan peninggalan yang menyimpan cerita.
4. Fakta sejarah yang sudah lama diketahui tetapi baru dipahami dari sudut pandang berbeda.
5. Temuan arkeologi, penelitian, arsip, atau publikasi baru yang memperbarui pemahaman terhadap masa lalu.
6. Kisah kehidupan masyarakat sehari-hari yang jarang mendapat ruang dalam pembahasan sejarah.

Niche ini bukan berarti semua cerita harus sensasional atau konspiratif. Utamakan cerita yang benar-benar menarik karena bukti, konteks, atau maknanya.

### 4.2 Dua kelompok konten utama

**A. Forgotten History**  
Kisah, tokoh, tempat, budaya, atau peristiwa yang jarang dikenal maupun terlupakan.

**B. History Revisited**  
Kisah sejarah lama yang ditinjau kembali karena adanya penelitian, temuan, arsip, atau informasi baru.

Keduanya dapat membahas sejarah Indonesia maupun dunia. Pilih topik berdasarkan kekuatan cerita dan ketersediaan sumber yang dapat diverifikasi.

### 4.3 Penanganan informasi terbaru

Ketika suatu topik berkaitan dengan penemuan atau berita baru, bedakan secara tegas:

- Tanggal peristiwa sejarah terjadi.
- Tanggal penemuan atau penggalian dilakukan.
- Tanggal penelitian atau hasil penelitian dipublikasikan.
- Tanggal berita atau pembaruan informasi diterbitkan.

Jangan menyebut suatu temuan sebagai penemuan terbaru apabila sumbernya sudah lama atau tidak ada pembaruan yang dapat dibuktikan. Periksa tanggal publikasi sumber dan tanggal kejadian yang dibahas.

## 5. Standar Riset dan Akurasi Sejarah

Perubahan niche tidak boleh menurunkan standar akurasi sistem yang sudah ada. Pertahankan mekanisme riset dan pemeriksaan fakta yang telah tersedia, lalu arahkan pemilihan topik serta penyajian informasinya ke niche baru.

Urutan sumber yang diprioritaskan:

1. Sumber primer: prasasti, arsip, dokumen, catatan sezaman, artefak, atau katalog koleksi.
2. Publikasi ilmiah dan penelitian arkeologi/sejarah yang dapat ditelusuri.
3. Museum, universitas, lembaga penelitian, arsip nasional, dan lembaga kebudayaan.
4. Publikasi institusi sejarah dan media kredibel sebagai sumber konteks atau petunjuk awal.

Aturan wajib:

- Setiap klaim penting harus memiliki sumber yang bisa diperiksa.
- Bedakan fakta yang kuat, interpretasi peneliti, teori, dan hal yang masih diperdebatkan.
- Jangan mengubah dugaan menjadi fakta pasti.
- Jangan menciptakan tokoh, dialog, kutipan, tanggal, lokasi, artefak, atau detail peristiwa.
- Jangan menggabungkan beberapa periode sejarah menjadi satu visual seolah-olah terjadi pada waktu yang sama.
- Jika visual berupa rekonstruksi karena tidak ada dokumentasi langsung, perlakukan sebagai ilustrasi rekonstruksi, bukan bukti visual asli.
- Pastikan teks di layar, peta, label, angka, dan tanggal juga lolos pemeriksaan fakta.
- Jika sumber tidak cukup kuat, ganti topik atau sampaikan batas kepastian dengan jelas.

## 6. Narasi dan Penggunaan GeraiKita

Pertahankan GeraiKita sebagai penyedia TTS. Yang diperbarui adalah arahan penyampaian narasinya agar sesuai dengan cerita sejarah.

- Gunakan narator **sudut pandang orang ketiga**.
- Narasi harus terdengar seperti pencerita sejarah yang hidup, bukan pembaca artikel atau suara dokumentasi yang datar.
- Gunakan Bahasa Indonesia yang wajar, artikulasi jelas, intonasi natural, dan pelafalan nama tempat/tokoh yang diperiksa.
- Ekspresi suara menyesuaikan beat cerita: penasaran, informatif, tegang, serius, takjub, atau reflektif.
- Gunakan jeda secara wajar agar informasi mudah dicerna dan momen penting terasa kuat.
- Jangan memaksakan semua kalimat terdengar dramatis. Variasikan intensitas secara alami.
- Jangan mengubah provider, konfigurasi integrasi, atau mekanisme TTS yang sudah berjalan hanya karena perubahan gaya ini.

## 7. Kreativitas dan Pencegahan Hasil yang Monoton

Antigravity harus bertindak sebagai tim kreatif, bukan sekadar menjalankan template scene yang sama berulang kali.

Sebelum produksi setiap episode, buat rancangan visual per scene yang mempertimbangkan:

- Apa informasi atau emosi utama yang harus diterima penonton?
- Apa yang sebaiknya terlihat pada saat narasi tersebut disampaikan?
- Apakah scene membutuhkan karakter, lingkungan, objek bukti, atau kombinasi ketiganya?
- Sudut kamera dan komposisi apa yang paling kuat untuk scene ini?
- Apa yang berubah secara visual dari scene sebelumnya?
- Bagaimana perpindahan ke scene berikutnya terasa alami?

Variasikan ukuran shot, sudut kamera, jarak karakter, aktivitas lingkungan, waktu, pencahayaan, dan cara mengungkap informasi. Jangan memakai urutan visual yang sama di setiap episode hanya karena mudah dibuat.

**Creative review wajib:** sebelum render final, periksa apakah ada scene yang terasa berulang, statis, tidak relevan dengan narasi, atau hanya mengganti latar tanpa perkembangan cerita. Revisi scene tersebut dengan pendekatan visual yang lebih tepat.

Kreativitas tetap harus tunduk pada akurasi sejarah. Jangan menambahkan detail dramatis yang tidak didukung sumber.

## 8. Alur Audio, SFX, dan BGM

Pertahankan audio library dan sistem yang sudah berjalan. Terapkan aturan editorial berikut tanpa membangun ulang infrastrukturnya:

- Pilih BGM dan SFX berdasarkan konteks, suasana, periode, dan kebutuhan adegan.
- Periksa lebih dahulu apakah koleksi audio yang tersedia memiliki aset yang sesuai dan berlisensi/berizin untuk digunakan.
- Gunakan ulang aset yang cocok agar koleksi dapat berkembang secara konsisten.
- Cari atau unduh aset baru hanya ketika koleksi yang tersedia tidak memiliki pilihan yang tepat.
- Catat sumber, lisensi, atribusi, kategori, dan metadata aset sesuai sistem yang sudah ada.
- Jangan memaksakan BGM atau SFX pada setiap scene. Keheningan juga dapat menjadi pilihan artistik.
- Pastikan audio tidak menutupi narasi dan semua elemen tetap sinkron.

## 9. Instruksi Implementasi untuk Antigravity

Lakukan pekerjaan dengan urutan berikut.

### Tahap 1 — Audit sebelum mengubah

1. Baca dokumen ini sampai selesai.
2. Buka dan analisis gambar `referensi_design_animasi_baru.png` yang disediakan pengguna.
3. Periksa kondisi proyek, skill gabungan, dan implementasi `/buat-short` yang saat ini benar-benar digunakan.
4. Identifikasi bagian yang mengatur gaya visual, prompt kreatif, pemilihan niche/topik, riset, serta rancangan scene.
5. Bedakan konfigurasi yang perlu disesuaikan dari komponen yang harus tetap dipertahankan.
6. Laporkan ringkasan file/komponen yang akan disentuh sebelum melakukan perubahan besar. Perubahan harus tetap terbatas; jangan menunggu atau meminta persetujuan untuk pekerjaan kecil yang jelas berada dalam cakupan ini.

### Tahap 2 — Terapkan pembaruan secara minimal

1. Perbarui arahan visual agar sesuai dengan `Living History — Animated Worlds`.
2. Perbarui aturan pemilihan topik dan ide cerita agar sesuai dengan niche sejarah baru.
3. Sesuaikan prompt/rancangan scene agar mendukung kamera sinematik, karakter ekspresif, lingkungan organik, dan variasi visual.
4. Pertahankan narasi orang ketiga dan integrasi GeraiKita yang sudah berjalan.
5. Pertahankan sistem audio, sinkronisasi, subtitle, render, ekspor, dan validasi.
6. Pertahankan satu pintu produksi pengguna, yaitu `/buat-short`.
7. Ubah hanya file yang diperlukan. Jangan membuat sistem pengganti jika bagian yang ada masih dapat digunakan.

### Tahap 3 — Validasi

- Pastikan `/buat-short` tetap dapat dipanggil dengan cara yang sama.
- Pastikan alur produksi lama tetap berfungsi.
- Pastikan integrasi GeraiKita tidak berubah.
- Pastikan sistem audio, subtitle, sinkronisasi, render, dan ekspor tidak rusak.
- Buat satu rancangan/preview scene untuk memeriksa penerapan gaya baru sebelum menganggap perubahan selesai.
- Periksa performa pada Ryzen 5 2400G dan RX 570. Jangan menambahkan teknik visual berat secara serampangan; gunakan level detail dan efek yang realistis untuk perangkat ini.
- Jalankan tes yang relevan dan tes proyek yang sudah tersedia.

### Tahap 4 — Laporan perubahan

Setelah selesai, berikan laporan yang memuat:

1. File yang diubah dan alasan perubahan.
2. Bagian yang sengaja tidak diubah.
3. Ringkasan penerapan visual baru.
4. Ringkasan penerapan niche baru.
5. Hasil pemeriksaan `/buat-short` dan tes terkait.
6. Masalah atau batasan yang masih ada.

Jangan menyatakan tes berhasil apabila belum benar-benar dijalankan.

---

## 10. Prompt Utama Siap Pakai untuk Antigravity

Salin prompt berikut setelah meletakkan dokumen ini dan gambar referensi di workspace proyek.

```text
Baca PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md sampai selesai dan analisis gambar referensi_design_animasi_baru.png.

Saya ingin memperbarui proyek Shorts yang SUDAH BERJALAN, bukan membuat proyek baru. Terapkan perubahan TERBATAS hanya pada:
1. Arah gaya animasi menjadi "Living History — Animated Worlds" sesuai gambar referensi.
2. Niche konten menjadi sejarah yang jarang diberitakan, terlupakan/tersembunyi, kurang dikenal, atau sejarah lama yang memperoleh pembaruan informasi berdasarkan riset dan temuan yang dapat diverifikasi.

PERTAHANKAN seluruh sistem lain yang sudah berjalan. PC tetap Ryzen 5 2400G + RX 570. Tetap gunakan Google Antigravity, satu perintah produksi /buat-short (hasil penggabungan skill yang sekarang), GeraiKita untuk TTS, serta seluruh sistem audio, subtitle, sinkronisasi, render, ekspor, dan validasi yang ada.

Jangan membuat ulang proyek, jangan memisahkan skill gabungan, jangan menambah command produksi baru, jangan mengganti provider TTS, jangan memigrasikan engine/framework, jangan melakukan refactor besar, dan jangan mengubah konfigurasi yang tidak berkaitan. Jangan menghapus file atau aset lama. Jika menurutmu ada perubahan teknis lain yang mutlak diperlukan, jelaskan dulu alasan dan dampaknya; jangan mengerjakannya diam-diam.

Gunakan gambar sebagai acuan artistik, bukan sebagai template yang disalin mentah-mentah. Terapkan karakter stylized 3D yang ekspresif, lingkungan sejarah 3D yang organik dan kaya detail, pencahayaan natural-sinematik, komposisi dengan kedalaman, kamera yang bergerak halus dan punya motivasi, transisi yang bervariasi, serta efek visual secukupnya. Dunia harus terasa hidup dan sesuai periode sejarah. Hindari scene monoton, kamera statis terus-menerus, gerakan patah-patah, dan efek berlebihan.

Semua cerita memakai narasi orang ketiga dengan GeraiKita. Gunakan Bahasa Indonesia yang natural, pelafalan jelas, dan intonasi yang ekspresif sesuai emosi cerita. Jaga agar visual yang ditampilkan sesuai dengan narasi dan bukti sejarah.

Utamakan akurasi: verifikasi klaim, tanggal, tokoh, lokasi, benda, arsitektur, kostum, dan teks di layar. Bedakan tanggal peristiwa, tanggal penemuan, dan tanggal publikasi/pembaruan. Jangan mengarang detail sejarah demi dramatisasi. Tandai rekonstruksi sebagai ilustrasi apabila detail visualnya tidak dapat dipastikan.

Buat variasi kreatif pada rancangan scene setiap episode. Sebelum render final, periksa repetisi visual, motivasi kamera, kesinambungan karakter/lingkungan, ketepatan terhadap narasi, dan performa pada Ryzen 5 2400G + RX 570.

Mulai dengan audit kondisi proyek dan identifikasi titik perubahan paling kecil. Kemudian terapkan pembaruan hanya pada bagian visual dan niche yang relevan, uji bahwa /buat-short dan sistem lama tetap berjalan, lalu laporkan file yang diubah, file yang dipertahankan, serta hasil tes yang benar-benar dilakukan.
```

## 11. Kriteria Selesai

Pembaruan dianggap selesai apabila:

- Identitas visual episode baru konsisten dengan arah `Living History — Animated Worlds`.
- Topik dan naskah mengikuti niche sejarah yang jarang diberitakan atau sejarah yang ditinjau kembali berdasarkan informasi baru.
- Visual mendukung narasi dan tetap akurat terhadap periode serta bukti sejarah.
- Narasi tetap menggunakan GeraiKita dan terdengar natural serta ekspresif.
- Perintah `/buat-short` tetap menjadi satu-satunya pintu produksi pengguna.
- Sistem produksi lama tetap berfungsi tanpa perubahan yang tidak diminta.

**Pegangan akhir:** yang berubah adalah *apa yang diceritakan* dan *bagaimana dunia ceritanya divisualisasikan*. Sistem produksi yang sudah berjalan tetap menjadi fondasinya.
