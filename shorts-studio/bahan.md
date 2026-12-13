# BAHAN PROYEK — ANTIGRAVITY 3D SHORTS STUDIO

> **Tujuan dokumen:** Menjadi satu sumber instruksi utama untuk membangun studio produksi animasi short-form episodik di Google Antigravity. Dokumen ini menggabungkan enam repository GitHub, Companion Prompts dari tutorial *Antigravity 3D Shorts Studio*, kebutuhan khusus proyek, serta pelajaran teknis yang telah diperoleh dari percobaan produksi sebelumnya.
>
> **Pemisahan penting:** Bagian *Production Lessons from Previous Project* di bawah ini berisi aturan operasional aktif yang relevan. Arsip kronologis/Decision Log lama bukan instruksi kerja harian dan tidak boleh dibaca otomatis. Jangan menganggap semua implementasi, path, atau status dari proyek lama masih ada atau cocok untuk engine baru.
>
> **Cara menggunakan:** Letakkan file `bahan.md` di root workspace Antigravity, lalu kirim prompt: **“Baca seluruh file `bahan.md`. Pahami semua instruksi dan sumbernya. Untuk sekarang, kerjakan PHASE 1 saja sesuai bagian EXECUTION CONTROL. Jangan menjalankan fase berikutnya sebelum saya memerintahkannya.”**

---

# EXECUTION CONTROL — WAJIB DIBACA PERTAMA

## Tujuan saat ini

Bangun fondasi **Indonesian Episodic Animated Shorts Studio** yang dapat digunakan kembali. Studio menggunakan pendekatan animasi **2.5D / 2D-on-3D**, dengan Remotion sebagai pengatur komposisi dan rendering video, Three.js sebagai engine dunia 3D, serta React Three Fiber bila sesuai dengan arsitektur template.

Jangan memperlakukan tugas ini sebagai sekadar mengunduh enam repository. Audit, pilih, dan integrasikan komponen yang benar-benar diperlukan; pertahankan sumber aslinya; verifikasi bahwa skill terdeteksi oleh Antigravity; dan uji hasilnya.

## Urutan eksekusi

### PHASE 1 — INSTALLATION, CONFIGURATION & SMOKE TEST (KERJAKAN SEKARANG)

Kerjakan hanya hal-hal berikut:

1. Baca seluruh dokumen ini sebelum melakukan perubahan.
2. Periksa struktur workspace, sistem operasi, versi Node.js/npm, Python, Git, FFmpeg, ruang disk, dan perangkat yang tersedia.
3. Audit keenam repository pada bagian **SOURCE REPOSITORIES**.
4. Clone repository sumber ke folder workspace yang aman.
5. Identifikasi file `SKILL.md`, dependensi, lisensi, instalasi, dan struktur setiap skill.
6. Pasang skill yang relevan ke lokasi yang benar-benar dapat ditemukan Google Antigravity.
7. Scaffold engine produksi `cartoon-short-kit` berdasarkan repository `claude-animated-shorts` setelah memeriksa struktur dan lisensi repository tersebut.
8. Buat konfigurasi proyek, instruksi lokal, struktur folder, dan template data sesuai dokumen ini.
9. Implementasikan fondasi subtitle di Remotion dan **uji keenam preset** menggunakan audio/timing dummy lokal. Jangan gunakan API berbayar untuk pengujian ini.
10. Verifikasi TypeScript, dependensi Python yang diperlukan, Remotion, Three.js, dan render test stills.
11. Simpan konfigurasi dan workflow yang dapat digunakan kembali sebagai skill lokal/workspace yang dapat ditemukan Antigravity.
12. Buat skill interaktif `/buat-short` di `.agents/skills/buat-short/SKILL.md` sesuai bagian **3.16. Interactive Production Launcher**. Pastikan skill dapat ditemukan/dipanggil melalui mekanisme Antigravity yang benar-benar tersedia.
13. Buat template kosong `production/content_registry.json` dengan schema yang dijelaskan pada bagian 3.16; jangan mengarang riwayat konten lama.
14. Buat laporan instalasi terperinci, tuliskan blocker yang belum selesai, lalu berhenti.

15. Perlakukan workspace ini sebagai instalasi baru. Jangan menganggap source code, engine, script, cache, credential, atau aset dari proyek lama tersedia di workspace ini. Jangan menyalin atau memigrasikan proyek lama secara otomatis.
16. Jangan mencari, membaca, mengindeks, atau memuat `DECISION_LOG.md`, arsip kronologis, backup, atau catatan rollback lama secara otomatis. Ringkasan pelajaran aktif pada bagian **3.15** adalah satu-satunya konteks historis yang perlu diterapkan dalam pekerjaan normal. Arsip lengkap hanya boleh dibaca bila saya secara eksplisit meminta audit riwayat atau rollback.
17. Jangan menghapus, membersihkan, menimpa, atau merapikan folder/aset proyek lama. Tidak ada operasi migrasi atau cleanup dalam PHASE 1.

**Pada PHASE 1, jangan:**

- Menjalankan Companion Prompt 2 atau menganalisis video referensi.
- Membuat ide, naskah, atau episode produksi.
- Membuat atau mengharuskan file `voice.mp3`.
- Memanggil Gemini TTS atau API berbayar.
- Mengunduh, membuat, atau mengunggah aset produksi yang tidak diperlukan untuk smoke test.
- Merender episode penuh.
- Mengubah konfigurasi sistem, credential, atau instalasi global tanpa kebutuhan yang jelas dan tanpa menjelaskan dampaknya.

Implementasi fondasi subtitle pada PHASE 1 diperbolehkan dan diwajibkan; pengujian harus menggunakan data dummy lokal, bukan TTS berbayar.

Setelah PHASE 1 selesai, **STOP** dan tampilkan laporan. Tunggu instruksi saya sebelum melanjutkan.

### PHASE 2 — STYLE RESEARCH (JANGAN DIJALANKAN SEKARANG)

Dijalankan hanya setelah saya memerintahkannya. Analisis video yang saya letakkan di `references/`, gunakan Watch, REA Video, dan Shot Director sesuai kebutuhan, lalu hasilkan `references/STYLE_BLUEPRINT.md` dan breakdown masing-masing video.

### PHASE 3 — CONTENT SELECTION, NARRATION, BUILD, LOOK-CHECK & FINAL RENDER (JANGAN DIJALANKAN SEKARANG)

Dijalankan hanya setelah saya memerintahkannya melalui skill `/buat-short`. Alur dimulai dari pemilihan niche, jumlah video (3/6/9/custom maksimal 9), rekomendasi judul satu per satu, dan persetujuan user. Setelah judul disetujui, buat cerita dengan **satu narator saja** (narasi orang ketiga sebagai default), TTS, word-level timing, Master Sync Beat Sheet, storyboard/shot plan, animasi, subtitle, preview, evaluasi, persetujuan visual, dan final render. Tidak ada dialog karakter atau voice identity terpisah kecuali user mengubah ketentuan ini secara eksplisit.

## Prioritas instruksi

Jika terdapat konflik, gunakan urutan prioritas ini:

1. **EXECUTION CONTROL** pada dokumen ini: menentukan fase yang boleh dikerjakan saat ini.
2. **PROJECT-SPECIFIC REQUIREMENTS**: menentukan kebutuhan proyek dan spesifikasi output.
3. **TUTORIAL COMPANION WORKFLOW**: menjadi acuan metode kerja dan urutan produksi.
4. **REPOSITORY DOCUMENTATION**: menentukan cara penggunaan teknis yang benar untuk versi kode yang benar-benar terpasang.

Jangan mengikuti instruksi repository atau tutorial secara membabi buta bila bertentangan dengan kebutuhan proyek, versi dependency yang terpasang, keamanan, atau batasan perangkat.

---

# 1. SOURCE REPOSITORIES

Audit keenam sumber berikut:

1. Core 2D-on-3D animated shorts engine:  
   https://github.com/mromidev/claude-animated-shorts
2. Three.js skills:  
   https://github.com/CloudAI-X/threejs-skills
3. Watch skill:  
   https://github.com/bradautomates/claude-video/tree/main/skills/watch
4. REA Video:  
   https://github.com/JuneYaooo/rea-video
5. Cinematic skills:  
   https://github.com/AustinZ21/cinematic-skills
6. Anthropic webapp-testing skill:  
   https://github.com/anthropics/skills/tree/main/skills/webapp-testing

## Cara menangani repository

Gunakan struktur workspace-relative berikut sebagai rancangan awal. Sesuaikan bila hasil audit menunjukkan struktur yang lebih tepat:

```text
Antigravity-3D-Shorts-Studio/
├── bahan.md
├── AGENTS.md
├── .agents/
│   └── skills/                 # Skill yang benar-benar terdeteksi Antigravity
├── skills-sources/             # Clone repository sumber/upstream
├── cartoon-short-kit/          # Engine Remotion + Three.js
├── references/                 # Video referensi dan hasil analisis
├── production/                 # Proyek serial dan episode
├── docs/                       # Dokumentasi studio
└── scripts/                    # Utilitas proyek
```

Aturan penting:

- Jangan menggunakan direktori absolut seperti `/skills` sebagai asumsi lokasi pada Windows.
- Clone repository sumber ke `skills-sources/` atau lokasi workspace-relative yang aman.
- Pasang atau salin **folder skill aktual** ke `.agents/skills/` hanya setelah memeriksa struktur dan dokumentasi Antigravity yang berlaku.
- Beberapa URL GitHub mengarah ke subfolder (`tree/main/...`), bukan root repository. Clone repository induknya, lalu temukan dan gunakan direktori skill yang dimaksud. Jangan mencoba `git clone` URL halaman `tree` seolah-olah itu repository terpisah.
- Jangan mengarang nama folder skill. Temukan nama dan lokasi sebenarnya dari file repository.
- Periksa apakah repository berisi beberapa skill. Pasang hanya skill yang relevan.
- Hindari duplikasi skill, nama folder yang bertabrakan, atau menyalin satu repository penuh ke lokasi skill bila format Antigravity mengharuskan satu folder skill per direktori.
- Pertahankan salinan upstream terpisah dari modifikasi proyek. Jangan mengedit source upstream secara destruktif.
- Periksa lisensi masing-masing repository dan catat kewajiban atribusi atau batasan penggunaan.
- Verifikasi bahwa Antigravity benar-benar dapat menemukan skill yang dipasang; keberadaan folder saja bukan bukti skill aktif.

## Peran masing-masing sumber

- `claude-animated-shorts`: fondasi utama engine karakter 2D/Canvas di lingkungan 3D, `toon.ts`, scene, Remotion, dan workflow render. Audit kode aktual sebelum melakukan scaffold.
- `threejs-skills`: referensi implementasi Three.js dan praktik API. Ikuti versi dependency proyek; jangan upgrade otomatis hanya karena skill mendokumentasikan versi lain.
- `watch`: pemeriksaan dan pemahaman video referensi melalui frame, visual, audio, atau transkrip sesuai kemampuan aktual skill.
- `rea-video`: analisis/reverse-engineering video per shot dan pembuatan breakdown terstruktur.
- `cinematic-skills`: bahasa sinematografi dan arahan kamera. Gunakan skill yang relevan, misalnya shot planning/directing; gunakan still-to-film secara selektif bila memang diperlukan.
- `webapp-testing`: otomasi browser dan pengujian web menggunakan Playwright. Ini bukan pengganti penilaian artistik; agent tetap harus memeriksa screenshot secara visual.

Jangan memaksa semua skill berjalan pada setiap episode. Gunakan masing-masing sesuai kebutuhan.

---

# 2. TUTORIAL COMPANION WORKFLOW

Bagian ini mempertahankan metode inti dari tutorial video **Antigravity 3D Shorts Studio** dan Companion Prompts-nya. Companion Prompts 2 dan 3 adalah workflow untuk fase mendatang; jangan jalankan pada PHASE 1.

## Companion Prompt 1 — Install Skills & Engine

Clone dan audit repository yang tercantum pada bagian **SOURCE REPOSITORIES**. Scaffold studio Remotion + Three.js + React Three Fiber dengan pendekatan 2D-on-3D, menggunakan `claude-animated-shorts` sebagai fondasi setelah memeriksa struktur aktualnya.

Verifikasi:

- TypeScript dan konfigurasi build.
- Node.js/npm dan dependency proyek.
- Python dan dependency yang benar-benar diperlukan.
- Remotion dan kemampuan render.
- Three.js dan React Three Fiber.
- FFmpeg bila diperlukan oleh pipeline.
- Test stills dan contact sheet sederhana.
- Skill dapat ditemukan Antigravity.

Simpan setup workspace dan instruksi produksi sebagai konfigurasi/skill lokal yang dapat digunakan kembali.

## Companion Prompt 2 — Reverse-Engineer Any Style (Style Blueprint)

**Jangan jalankan pada PHASE 1.** Saat saya memerintahkannya nanti:

- Periksa video di `@references` menggunakan Watch, REA Video, dan Shot Director.
- Jangan hanya mengandalkan sampling 1 FPS.
- Gunakan ekstraksi frame padat dan adaptif pada batas shot, gerakan kamera, aksi karakter, perubahan pencahayaan, dan reveal penting.
- Jangan memproses setiap frame hasil decode secara literal bila tidak memberi manfaat; pilih metode yang seimbang dengan waktu dan resource.
- Buat breakdown per video dan `references/STYLE_BLUEPRINT.md`.

Style blueprint perlu mencakup:

- Geometri dunia 3D, cel-shading, ink outlines, dan aturan karakter 2D.
- Pergerakan kamera, pacing shot, easing curves, dan depth of field.
- Pencahayaan dinamis dan perubahan warna sesuai beat cerita.
- Acting karakter, idle motion, dan properti close-up yang relevan dengan dunia cerita.
- Hook, ritme eskalasi, twist, musik, dan sound design.
- Gaya tipografi, subtitle, posisi subtitle, serta animasi highlight kata bila tampak pada referensi.

Gunakan hasil analisis sebagai inspirasi teknis, bukan untuk menyalin karakter, desain, naskah, atau urutan visual kreator lain.

`STYLE_BLUEPRINT.md` menjadi salah satu sumber arahan visual untuk proyek/serial terkait, tetapi tidak boleh mengalahkan identitas orisinal channel yang ditetapkan di Channel Visual Bible.

## Companion Prompt 3 — Build, Look-Check & Render

**Jangan jalankan pada PHASE 1.** Saat saya memerintahkannya nanti:

1. Gunakan script, audio final, `words.json`, `shots.json`, dan style bible yang relevan.
2. Sejajarkan shot dan animasi dengan audio aktual pada 30 FPS tanpa mengubah speed, pitch, atau durasi audio sumber.
3. Kembangkan karakter channel yang orisinal melalui `toon.ts` atau sistem karakter yang sesuai dengan engine.
4. Buat scene Three.js/Remotion dan animasi karakter.
5. Integrasikan subtitle dinamis word-by-word.
6. Render test stills dan contact sheet terlebih dahulu.
7. Jalankan pengujian browser/preview yang tersedia. Gunakan Webapp Testing/Playwright untuk otomasi browser bila sesuai, kemudian agent memeriksa hasil screenshot secara visual.
8. Perbaiki framing, clipping, lighting, continuity, subtitle, timing, dan masalah audio yang ditemukan.
9. Tampilkan preview melalui Remotion Studio dan tunggu persetujuan eksplisit saya.
10. Setelah disetujui, render final, lakukan audio mix, dan validasi file MP4.

Jangan mengasumsikan script npm seperti `npm run stills:...` atau `npm run studio` pasti ada. Periksa `package.json` dan gunakan script yang benar-benar disediakan proyek.

---

# 3. PROJECT-SPECIFIC REQUIREMENTS

## 3.1. Creative identity, positioning, dan niche

Identitas payung channel: **Misteri, Horor & Kisah Tak Terduga** (*Mystery, Horror & Unexpected Stories*).

Bangun studio reusable untuk cerita animasi short-form episodik dengan tiga pilihan niche utama yang akan ditawarkan oleh skill `/buat-short`:

1. **Horor & Misteri Psikologis** — horor fiksi, supernatural, suspense psikologis, misteri tempat/kejadian, dan twist.
2. **Urban Legend & Folklore** — legenda Nusantara maupun dunia, cerita rakyat, mitos budaya, dan urban legend. Beri label yang jelas bahwa legenda/mitos adalah tradisi atau cerita yang beredar, bukan otomatis fakta terverifikasi.
3. **Kisah Nyata Misterius (*Strange True Stories*)** — misteri sejarah, penemuan tak biasa, kejadian terdokumentasi, dan peristiwa nyata yang mengejutkan.

Kategori komedi, fantasi, action, atau genre lain hanya digunakan bila mendukung niche payung dan user memintanya; jangan menjadikannya pilihan utama launcher.

Bahasa utama: **Bahasa Indonesia**. Bahasa asing boleh muncul bila benar-benar sesuai dengan latar atau sumber cerita, tetapi narasi utama tetap Bahasa Indonesia kecuali user meminta lain.

Gaya channel: cinematic storytelling dengan satu narator. Karakter divisualisasikan melalui animasi, ekspresi, gestur, kamera, dan lingkungan; karakter tidak berbicara langsung dalam konfigurasi default.

Jaga dua lapisan konsistensi visual:

1. **Channel Visual Bible:** identitas karakter visual, desain orisinal, gaya visual channel, palet/brand, tipografi, dan elemen yang membuat channel dikenali.
2. **Story Style Blueprint:** arahan tambahan untuk cerita/serial berdasarkan niche, referensi, dan suasana cerita.

Referensi adalah bahan pembelajaran. Jangan menyalin karakter, skrip, desain khas, atau rangkaian adegan kreator lain.

## 3.2. Spesifikasi video

Default:

- Resolusi: 1080 × 1920.
- Aspect ratio: 9:16.
- Frame rate: 30 FPS.
- Durasi maksimum: 90 detik per episode.
- Target awal yang disarankan: 60–80 detik bila sesuai dengan cerita.
- Output: MP4, H.264.
- Subtitle Bahasa Indonesia aktif secara default dan dapat diubah/dimatikan.
- Audio final stereo bila sesuai dengan pipeline.

1440 × 2560 boleh menjadi opsi high-quality setelah benchmark. Jangan mewajibkan 2K jika membuat kualitas animasi, stabilitas, atau waktu render menjadi tidak realistis untuk perangkat yang tersedia.

## 3.3. Story development, retention, dan originality

Sebelum animasi dibuat, kembangkan cerita terlebih dahulu. Workflow harian dipicu melalui skill `/buat-short` dan harus mengikuti bagian **3.16. Interactive Production Launcher**.

Prinsip storytelling:

1. Buat hook yang kuat dalam 0–3 detik pertama.
2. Hindari intro panjang, exposition yang tidak diperlukan, dan repetisi narasi.
3. Setiap Short harus memiliki satu premis utama, konflik/pertanyaan, eskalasi, dan payoff yang jelas.
4. Gunakan twist bila sesuai; jangan memaksakan twist yang tidak masuk akal.
5. Untuk cerita serial multi-part, rancang alur keseluruhan dan akhir cerita sebelum menulis episode rinci. Setiap part harus memberi perkembangan dan payoff kecil; cliffhanger hanya untuk part non-final bila memang relevan.
6. Untuk cerita standalone, utamakan ending yang memuaskan daripada cliffhanger buatan.
7. CTA harus alami dan tidak memotong payoff.

Setelah user memilih niche dan jumlah produksi, AI hanya boleh mengusulkan **satu judul/ide pada satu waktu**. Setiap usulan harus disertai premis singkat, hook 0–3 detik, konflik/pertanyaan utama, potensi twist/payoff, serta klasifikasi fiksi/legenda/kisah nyata. Tunggu persetujuan eksplisit user sebelum mengembangkan naskah final, memanggil TTS, atau mengerjakan animasi. Jika ditolak, catat sebagai `rejected` lalu usulkan ide lain yang berbeda secara substantif.

Buat dokumen berikut untuk setiap cerita/serial:

- `STORY_BIBLE.md` bila diperlukan untuk serial.
- `EPISODE_OUTLINE.md` bila cerita multi-part.
- `SCRIPT.md` untuk naskah narasi.
- `CHARACTER_BIBLE.md` untuk kontinuitas visual karakter.
- `CONTINUITY.md` bila ada kesinambungan antar-part.

Untuk cerita nyata/sejarah, lakukan riset dan pisahkan fakta terverifikasi dari dramatisasi/fiksi. Pertahankan sumber rujukan; jangan menyajikan detail rekaan sebagai fakta. Untuk urban legend/folklore, identifikasi tradisi/varian asal bila dapat diverifikasi dan jangan mengklaimnya sebagai kejadian nyata tanpa bukti.

Sebelum menawarkan judul, periksa `production/content_registry.json` dan riwayat percakapan yang tersedia. Cek duplikasi judul **dan kemiripan premis**, bukan hanya pencocokan string. Jangan menjanjikan ide belum pernah dibuat di seluruh internet; cukup klaim telah diperiksa terhadap registry/riwayat yang tersedia.

## 3.4. Visual direction dan 2.5D animation

Gunakan `claude-animated-shorts` sebagai fondasi utama, khususnya workflow Remotion + Three.js + karakter 2D/Canvas di dalam world 3D, sesuai kemampuan aktual source code.

Konsep visual yang dituju:

- Karakter 2D/Canvas yang konsisten.
- Lingkungan, properti, dan dunia 3D.
- Kamera 3D yang terkendali.
- Pencahayaan dan bayangan sesuai genre.
- Cel-shading/ink outline bila didukung dan sesuai style.
- React Three Fiber sebagai integrasi React untuk scene 3D bila cocok dengan versi engine.

Gunakan Three.js Skills sebagai referensi API, bukan alasan untuk meng-upgrade seluruh dependency. Periksa versi Three.js, React Three Fiber, Drei, Remotion, dan TypeScript yang benar-benar digunakan template. Hindari upgrade besar tanpa alasan dan tanpa tes kompatibilitas.

Jangan membuat slideshow yang hanya berpura-pura menjadi animasi. Gunakan gerakan kamera, parallax, environmental motion, character acting, perubahan fokus, atau gerakan objek yang memang mendukung cerita.

Sesuaikan art direction dengan genre. Horor tidak harus terlihat seperti kartun ceria. Hindari menyalin desain khas channel referensi.

## 3.5. Karakter dan continuity

Buat reusable character library. Setiap karakter berulang perlu memiliki identitas yang konsisten:

- Bentuk wajah dan proporsi tubuh.
- Siluet.
- Pakaian dan aksesori.
- Palet warna.
- Ekspresi.
- Gaya gerak dan idle behavior.
- Kontinuitas visual dan ekspresi; karakter tidak memiliki voice identity sendiri dalam workflow default karena seluruh cerita disampaikan oleh satu narator.

Jangan mengubah karakter yang sama secara acak antar-episode. Kustomisasi outfit dan palet karakter utama agar channel memiliki identitas orisinal.

## 3.6. Single-narrator voice system — Google Gemini TTS

**Konfigurasi audio default adalah satu narator untuk seluruh video.** Jangan membuat dialog karakter, voice identity terpisah untuk setiap karakter, atau multi-speaker TTS dalam workflow normal. Karakter tetap boleh tampil di layar, tetapi ucapan/pikirannya disampaikan melalui narator (narration), bukan rekaman dialog karakter.

POV narasi utama adalah **orang ketiga**. Narator menceritakan kejadian, tindakan, dan reaksi karakter dari sudut pandang luar. Gunakan gaya narasi yang sinematik, alami, dan imersif. Bila perlu, narator boleh menyampaikan kutipan atau isi pikiran karakter sebagai bagian dari narasi, tetapi tetap dibacakan oleh narator yang sama—bukan berganti menjadi dubber/voice karakter.

Gunakan Google Gemini TTS sebagai provider utama yang direncanakan. Model target yang perlu diverifikasi:

- `gemini-3.8-flash-tts`
- Opsional: `gemini-3.8-flash-lite-tts`

**Wajib verifikasi dokumentasi resmi Google sebelum implementasi.** Periksa ketersediaan model, nama model, endpoint/API, autentikasi, format audio, batas input/output, biaya, kuota, dan status model yang berlaku saat implementasi. Jangan mengarang nama model atau parameter. Jika model/endpoint berubah atau tidak tersedia pada Free Tier, laporkan blocker dan usulkan padanan resmi; jangan mengaktifkan billing.

**Akun yang dituju:** Google AI Studio / Gemini Developer API Free Tier melalui endpoint resmi yang didukung. Jangan mengganti ke Vertex AI, Enterprise Agent Platform, atau paid tier tanpa persetujuan eksplisit user. Simpan API key secara aman di environment/secret store lokal; jangan taruh di frontend, Git, log, atau dokumen publik.

### Voice identity narator

Gunakan **satu voice identity narator utama** yang konsisten untuk seluruh channel dan seluruh tiga niche. Pilih suara melalui voice audition Bahasa Indonesia sebelum produksi rutin. Simpan konfigurasi di:

- `NARRATOR_VOICE_BIBLE.md`
- `narrator_voice_config.json`

Konfigurasi minimal: provider/model, voice ID yang benar-benar tersedia, bahasa/aksen, timbre, pitch baseline, artikulasi, karakter dasar, pronunciation notes, serta konfigurasi gaya yang disetujui. Jangan mengubah voice ID atau model secara acak antar-video. Perubahan provider/model harus melewati audition dan persetujuan user karena dapat mengubah warna suara.

### Context-aware voice acting / intonasi adaptif

Identitas suara narator tetap sama, tetapi performa vokalnya harus menyesuaikan naskah dan konteks adegan. Jangan mengunci stereotip seperti anak-anak selalu pitch tinggi, orang tua selalu serak, atau antagonis selalu berat. AI bertindak sebagai **Voice Director** yang membaca naskah dan menentukan arahan delivery berdasarkan makna, emosi, tempo, dan suasana.

Variabel yang boleh diarahkan jika didukung model:

- Emotion: curious, suspenseful, afraid, relieved, sad, excited, serious, atau padanan yang benar-benar didukung.
- Delivery: conversational, whispering, restrained, urgent, emphatic, calm, atau gaya lain yang didukung.
- Prosody: intonation contour, emphasis, rhythm, phrasing, dan jeda.
- Pacing: tempo narasi serta jeda antarkalimat—tanpa mengubah durasi/speed audio setelah dihasilkan.
- Intensity/volume expression: variasi performa yang tetap natural dan tidak berlebihan.

Simpan arahan akting per blok narasi di `voice_direction.json` atau bagian terkait pada manifest narasi. Instruksi gaya harus dipisahkan dari teks yang benar-benar diucapkan bila format API memerlukannya. Verifikasi vocal tags dan style metadata aktual; jangan menggunakan tag yang tidak didukung.

### Voice audition dan konsistensi

Sebelum produksi batch, buat sampel pendek dengan voice ID yang tersedia dan beberapa arahan akting (misterius, informatif, tegang, emosional). User memilih satu identitas narator. Setelah dipilih, gunakan voice ID/model yang sama sebagai default. Perubahan intonasi berasal dari instruksi acting, bukan pemilihan suara baru setiap kalimat.

Jangan otomatis berpindah Flash ↔ Flash-Lite di tengah satu batch tanpa persetujuan dan pengujian. Walaupun voice ID sama, karakteristik hasil antar-model dapat berbeda. Bila model utama kehabisan kuota, utamakan menyimpan job dan pause/resume; gunakan model alternatif hanya jika telah diuji dan disetujui.

## 3.7. Narration-first audio production

Audio narasi final ditetapkan sebelum timing animasi difinalisasi. Semua konten default hanya menggunakan **satu narator**. Tidak ada kebutuhan untuk membuat audio stem per karakter atau menyusun dialog multi-speaker.

Workflow audio per Short:

1. Finalisasi naskah narasi dan estimasi jumlah request/token.
2. Jalankan Voice Director untuk menentukan intonasi/delivery per paragraf atau blok narasi.
3. Sintesis narasi menggunakan satu voice identity narator.
4. Simpan source audio WAV/lossless sesuai format asli API.
5. Buat dan verifikasi word-level timestamps.
6. Buat `narration_master.wav` (atau pertahankan file hasil API jika sudah menjadi master yang tidak perlu dirakit).
7. Gunakan audio final sebagai sumber waktu absolut untuk shot, ekspresi visual, subtitle, SFX, dan transisi.

Target optimasi adalah **satu request TTS per Short**, selama panjang naskah sesuai batas input/output model. Jangan memecah setiap kalimat menjadi request terpisah. Jika naskah terlalu panjang atau API mengharuskan pemecahan, pecah seminimal mungkin pada batas paragraf/beat yang wajar dan hitung kebutuhan request sebelum memanggil API.

Jangan mempercepat, memperlambat, pitch-shift, atau mengubah durasi source narration untuk mengejar animasi. Animasi yang mengikuti audio, bukan sebaliknya. Untuk jeda dramatik, atur struktur naskah, jeda yang memang dapat dihasilkan model, atau timeline visual/audio non-destructive; jangan mengubah speed rekaman sumber.

Simpan:

- File sumber narasi per Short, misalnya `narration.wav`.
- `narration_master.wav` bila ada proses assembly.
- `words.json` berisi token/kata, start/end time, start/end frame, dan confidence/status alignment bila tersedia.
- `voice_direction.json` berisi arahan acting per blok narasi.
- Marker jeda, SFX, BGM, dan event visual bila diperlukan.

Untuk word timestamp, gunakan alignment yang sesuai dengan Bahasa Indonesia. Jika TTS tidak menghasilkan timestamp kata, gunakan forced alignment atau metode alignment akustik yang tepat, lalu verifikasi bagian meragukan. Jangan menyatakan timing akurat bila hanya tersedia timing kalimat. Tandai estimasi untuk diperiksa.

WAV/lossless menjadi intermediate yang diutamakan bila sesuai output API. Verifikasi format aktual provider dan konversi dengan FFmpeg hanya bila diperlukan. Simpan source audio secara terpisah dan jangan menimpa hasil generasi asli.

**Override terhadap tutorial:** workflow proyek ini menggunakan satu file narasi per Short, `words.json`, `voice_direction.json`, dan `shots.json`. `voice.mp3` bukan syarat wajib; gunakan file WAV/lossless yang dihasilkan provider sebagai sumber utama.

## 3.8. Dynamic Subtitle & Word-Highlight System — WAJIB

Buat sistem subtitle khusus yang terintegrasi dengan Remotion. Subtitle harus mengikuti narasi secara word-by-word/karaoke highlight, memiliki beberapa preset gaya, dan warna highlight menyesuaikan genre serta visual cerita.

### Aturan visual mutlak: tanpa background

Subtitle harus tampil langsung di atas video.

Dilarang menggunakan:

- Kotak/background solid.
- Background semi-transparan.
- Caption box.
- Pill/rounded container.
- Panel subtitle.
- Strip lebar di belakang teks.
- Text background block.

Text outline/stroke dan text shadow yang halus diperbolehkan untuk menjaga keterbacaan. Jangan menambahkan background box hanya karena frame terang atau ramai; gunakan outline, shadow, posisi, atau penyesuaian warna.

### Word-by-word karaoke highlighting

Implementasikan highlight pada kata yang sedang diucapkan berdasarkan `words.json` dan waktu frame Remotion.

Perilaku yang diharapkan:

- Kata tampil mengikuti waktu narasi.
- Kata yang sedang diucapkan mendapat warna highlight yang jelas.
- Highlight berpindah secara progresif ke kata berikutnya.
- Kata yang belum diucapkan tidak boleh ikut ter-highlight.
- Kata yang sudah diucapkan kembali ke warna normal atau state sekunder sesuai preset.
- Pertahankan tanda baca, kapitalisasi, dan susunan kalimat.
- Tangani jeda, perubahan intonasi/delivery narator, kata campuran Indonesia/asing, angka, singkatan, dan tanda baca.
- Jangan menampilkan satu paragraf panjang sekaligus.
- Default maksimal satu atau dua baris per kelompok subtitle.

Gunakan `words.json` sebagai sumber timing kata utama. Jangan menyamakan timing kalimat dengan timing setiap kata. Jika timing belum akurat, tandai untuk koreksi sebelum final render.

### Enam preset subtitle wajib

Semua preset harus tanpa background.

**PRESET A — KINETIC MINIMAL**

- Untuk storytelling umum.
- Sans-serif modern, bold.
- Kata normal putih.
- Kata aktif menggunakan warna aksen cerah.
- Sedikit scale-up atau emphasis pada kata aktif.
- Animasi minimal dan center-aligned.
- Jadikan preset default.

**PRESET B — HORROR CINEMATIC**

- Untuk horor, supernatural, dan cerita gelap.
- Tipografi bold/condensed sinematik.
- Warna normal off-white.
- Highlight crimson, deep red, muted blood red, atau aksen supernatural sesuai scene.
- Perubahan scale/opacity halus dan transisi sedikit lebih lambat.
- Jangan memakai shaking, flashing, atau efek agresif secara konstan.

**PRESET C — MYSTERY / THRILLER**

- Untuk misteri, psychological suspense, investigasi, dan konspirasi.
- Tipografi clean/condensed.
- Warna normal putih atau cool-gray.
- Highlight cyan, amber, gold, atau aksen sesuai tema.
- Emphasis terkontrol pada penemuan penting.

**PRESET D — DOCUMENTARY / TRUE STORY**

- Untuk sejarah, peristiwa nyata, dan edukasi.
- Tipografi editorial yang bersih.
- Warna normal putih.
- Highlight warm yellow atau editorial gold.
- Animasi minimal, posisi stabil, keterbacaan tinggi.
- Hindari efek bouncing berlebihan.

**PRESET E — EMOTIONAL / DRAMATIC**

- Untuk percakapan emosional, tragedi, dan pengungkapan karakter.
- Sans-serif elegan atau tipografi sinematik.
- Warna normal soft white.
- Highlight warm gold, soft peach, atau soft pink sesuai tema.
- Transisi halus dan emphasis selektif.

**PRESET F — ACTION / HIGH ENERGY**

- Untuk aksi, kejar-kejaran, komedi, dan adegan energik.
- Tipografi bold/heavy.
- Warna normal putih.
- Highlight warna kontras seperti orange atau electric blue sesuai tema.
- Scale/position transition lebih energik tetapi tetap terbaca.

Semua preset harus dapat diedit dan diperluas. Jangan hardcode styling ke masing-masing scene.

### Theme-aware color palette

Buat sistem palet warna per genre sebagai titik awal:

- Horror: crimson, dark red, muted blood red.
- Supernatural: violet, cyan, spectral blue.
- Mystery: amber, cyan, gold.
- Documentary: warm yellow, editorial gold.
- Fantasy: turquoise, emerald, enchanted gold.
- Emotional: warm gold, peach, soft pink.
- Action: orange, electric blue, atau aksen kontras lain.

Warna final harus mengambil inspirasi dari Channel Visual Bible, Story Style Blueprint, dan frame aktual. Pastikan highlight tetap kontras dan terbaca pada video. Hindari beberapa warna highlight yang saling bersaing kecuali memang dibutuhkan oleh arahan kreatif.

### Posisi dan tata letak

Dukung:

- Bottom-center.
- Lower-middle.
- Center.
- Upper-middle.
- Custom coordinates.

Default: lower-middle, dengan jarak aman dari area UI bawah platform short-form.

Hormati safe zones YouTube Shorts, TikTok, dan Instagram Reels. Jangan menutupi wajah karakter, objek penting, reveal, aksi utama, atau detail penting cerita. Posisi boleh berubah per shot bila diperlukan.

Gunakan line wrapping yang wajar. Hindari pemenggalan kata yang buruk, tanda baca terpisah, overflow, dan ukuran teks yang terlalu kecil. Font size harus dapat menyesuaikan jumlah teks dan resolusi.

### Animasi subtitle

Sediakan parameter yang dapat diatur:

- Active-word scale.
- Opacity transition.
- Highlight color transition.
- Subtle vertical movement.
- Word entrance.
- Line entrance/exit.
- Emphasis kata tertentu.
- Easing curve dan durasi.

Animasi harus deterministik dan kompatibel dengan Remotion. Jangan gunakan random animation per frame. Subtitle tidak boleh mengalahkan perhatian dari cerita.

### Konfigurasi dan output subtitle

Buat konfigurasi terpusat, misalnya `subtitle.config.ts`, dengan:

- Selected preset.
- Font family dan font weight.
- Base font size.
- Active highlight color.
- Inactive text color.
- Text outline dan text shadow.
- Active-word scale.
- Animation duration/easing.
- Line spacing dan character spacing.
- Subtitle position.
- Safe-zone settings.
- Maximum line count.
- Language.
- Punctuation behavior.

Sediakan preview untuk membandingkan enam preset menggunakan narasi dan frame contoh yang sama. Pengguna harus dapat mengganti preset tanpa membangun ulang keseluruhan animasi bila arsitektur Remotion memungkinkan.

Dukung:

- Burned-in subtitles pada MP4.
- Ekspor SRT opsional.
- Ekspor WebVTT opsional.
- Subtitle dapat dimatikan.
- Struktur yang dapat diperluas untuk bahasa lain.

### Subtitle quality control

Sebelum render final, periksa:

- Akurasi sinkronisasi kata.
- Kata hilang/duplikat.
- Ejaan dan tanda baca Bahasa Indonesia.
- Kapitalisasi.
- Line break.
- Keterbacaan font.
- Text clipping dan safe zone.
- Kontras warna highlight.
- Tumpang tindih dengan wajah/objek penting.
- Flicker dan posisi yang tidak konsisten.
- Background box yang tidak sengaja muncul.

Buat preview still/contact sheet subtitle dan perbaiki masalah sebelum final render.

## 3.9. Style Blueprint dan reference video

Saat PHASE 2 dimulai, analisis video di `references/` dengan:

- Watch untuk pemahaman video serta inspeksi audio/visual.
- REA Video untuk technical shot-by-shot breakdown.
- Shot Director untuk instruksi kamera yang dapat diterapkan.
- Still-to-Film hanya bila efek depth/parallax dari still image memang berguna.

Jangan mengandalkan 1 FPS sampling saja. Gunakan sampling adaptif yang lebih rapat pada batas shot, gerakan kamera, aksi, perubahan ekspresi, lighting, dan reveal. Jangan memproses setiap frame bila tidak diperlukan.

Hasilkan:

- `VIDEO.md` atau breakdown individual per video.
- `STYLE_BLUEPRINT.md`.
- Contact sheet.
- Spesifikasi gerakan kamera.
- Lighting dan color.
- Acting dan animasi karakter.
- Audio, pacing, dan sound design.
- Subtitle typography, posisi, dan word-highlight style.

Gunakan analisis lokal secara default untuk video referensi pribadi. Jangan mengunggah materi lokal ke layanan cloud tanpa persetujuan saya.

## 3.10. Shot planning, timing, dan rendering

Gunakan dua data utama:

- `words.json`: timing kata/narasi.
- `shots.json`: struktur shot dan timing shot.

Pertahankan format native engine (misalnya `story.ts` atau ekuivalen) sebagai sumber implementasi animasi bila diperlukan. `words.json` dan `shots.json` harus diintegrasikan secara konsisten, bukan menjadi dua sumber timeline yang saling bertentangan.

Gunakan audio aktual untuk menyinkronkan:

- Reaksi karakter.
- Ekspresi wajah.
- Gerakan kamera.
- Pergantian shot.
- Interaksi objek.
- Reveal visual.
- Word-level subtitle highlight.

Periksa `package.json` sebelum menjalankan perintah npm. Jangan mengarang script. Gunakan perintah yang benar-benar tersedia.

Urutan produksi episode di masa mendatang:

1. Kembangkan dan setujui cerita serta naskah.
2. Finalisasi satu voice identity narator dan arahan voice acting.
3. Buat satu audio narasi per Short (usahakan satu request TTS).
4. Verifikasi audio narasi dan susun master audio bila diperlukan.
5. Verifikasi `words.json` berdasarkan audio aktual.
6. Buat `work/SYNC_BEAT_SHEET.md` untuk memetakan audio, transisi, visual/bukti, kamera, acting, dan teks layar pada timeline absolut.
7. Buat dan verifikasi `shots.json` berdasarkan beat sheet; hindari dua sumber timing yang saling bertentangan.
8. Bangun scene dan animasi.
9. Integrasikan subtitle dinamis.
10. Render still preview beresolusi rendah.
11. Preview keenam preset subtitle dan palet warna.
12. Buat contact sheet.
13. Lakukan visual, audio, timing, dan subtitle critique.
14. Perbaiki hasil dan tampilkan preview di Remotion Studio.
15. Tunggu persetujuan eksplisit saya.
16. Render final dan verifikasi file.

Jangan melewati approval sebelum full render.

## 3.11. Visual critique dan QA

Gunakan Webapp Testing/Playwright bila Remotion Studio atau preview tersedia melalui browser lokal. Ambil screenshot dan browser diagnostics.

Periksa secara visual:

- Framing dan clipping.
- Konsistensi proporsi karakter.
- Lighting.
- Camera collision.
- Posing dan acting.
- Asset hilang.
- Continuity visual.
- Subtitle readability dan clipping.
- Highlight color.
- Word timing.
- Tumpang tindih subtitle dengan wajah/objek penting.
- Background subtitle yang tidak sengaja muncul.

Webapp Testing adalah otomasi browser, bukan artistic judgment otomatis. Agent harus benar-benar melihat dan menilai screenshot. Perbaiki masalah, render ulang still, dan bandingkan sebelum meminta persetujuan saya.

Periksa file hasil video dengan alat yang sesuai, misalnya FFmpeg/ffprobe bila tersedia:

- Resolusi.
- Frame rate.
- Durasi.
- Codec/container.
- Audio track.
- Frame hitam/korup yang tidak diharapkan.
- Audio hilang/clipping.
- File dapat diputar.

Jangan melaporkan render berhasil sebelum file output dan propertinya benar-benar diverifikasi.

## 3.12. Music dan sound design

Gunakan musik orisinal atau musik/SFX yang memiliki lisensi sesuai. Pisahkan stem narasi, musik, dan SFX.

Prioritaskan kejernihan narasi. Gunakan dynamic ducking dan loudness management yang sesuai, bukan aturan mutlak bahwa semua musik harus tepat -6 dB di bawah suara. Boleh membuat jeda hening sebelum twist bila memperkuat momen. Jangan mengubah source narration untuk menyelesaikan masalah mixing.

## 3.13. Perangkat dan batas performa

Spesifikasi PC saat ini:

- CPU: AMD Ryzen 5 2400G.
- RAM: 16 GB.
- GPU: Radeon RX 570 4 GB.

Optimalkan pipeline untuk hardware tersebut:

- Gunakan preview resolusi rendah.
- Optimalkan texture dan geometry.
- Batasi shadow quality dan efek mahal.
- Kelola penggunaan RAM/VRAM.
- Perhatikan ruang disk untuk temporary render.
- Jangan mengasumsikan NVIDIA CUDA tersedia.
- Jangan memasang dependency GPU berat tanpa alasan.
- Jika preview WebGL memakai Chromium/Playwright pada Windows, periksa apakah GPU AMD benar-benar digunakan atau render jatuh ke software renderer seperti SwiftShader. Benchmark backend akselerasi yang kompatibel (misalnya ANGLE/D3D11 bila tersedia) sebelum menetapkan flag; jangan memaksakan opsi yang tidak stabil.
- 2K menjadi opsi setelah benchmark, bukan default wajib.

Utamakan instalasi terisolasi dan kompatibel. Jangan mengubah instalasi global Node/Python tanpa alasan. Periksa efek script sebelum menjalankannya.

## 3.14. Keamanan dan biaya

- Jangan menaruh API key, token, atau credential di source code, frontend, Git, log, atau dokumen yang dibagikan.
- Gunakan environment variables atau credential store yang aman.
- Jangan membuat credential palsu.
- Jangan memanggil API berbayar tanpa persetujuan dan konfigurasi yang benar.
- Jangan mengunggah file lokal/private ke layanan cloud tanpa persetujuan.
- Jangan menjalankan perintah destruktif atau menghapus konfigurasi lama.
- Buat backup sebelum perubahan besar.
- Catat dependency dan lisensi.
- Bila ada langkah yang memerlukan login, persetujuan, atau input manual pengguna, laporkan dengan jelas.


## 3.15. Production Lessons from Previous Project — ATURAN AKTIF

Bagian ini merangkum pelajaran operasional dari percobaan produksi sebelumnya. Terapkan prinsip yang relevan pada engine baru, tetapi **jangan menyalin implementasi lama secara membabi buta**. Proyek terdahulu pernah menggunakan engine khusus `cartoon-audio-short` berbasis Three.js/WebGL, Canvas 2.5D, Python, Playwright, dan FFmpeg; tutorial baru menggunakan fondasi Remotion + Three.js + React Three Fiber. Audit kompatibilitas sebelum menggunakan ulang script, struktur, angka konfigurasi, atau teknik lama.

Jangan menganggap bahwa file seperti `scripts/generate-vo-gemini.mjs`, `scripts/align-whisper.py`, `assets/voice-config.json`, `vo.cache.json`, `.tts-quota-log.json`, `web/subtitles.js`, `web/main.js`, `toon.ts`, atau folder engine lama sudah tersedia. Buat hanya bila dibutuhkan dan setelah memeriksa engine baru. Jangan mengimpor atau memigrasikan proyek lama tanpa instruksi eksplisit.

### 3.15.1. Master Sync Beat Sheet dan 6-Channel Sync

Sebelum coding scene atau full render, buat dokumen kerja `work/SYNC_BEAT_SHEET.md` (atau lokasi setara) yang menjadi peta sinkronisasi seluruh episode.

Petakan enam kanal produksi terhadap satu timeline absolut:

1. **Audio:** narasi satu narator, jeda, BGM, dan SFX.
2. **Transisi:** cut, dissolve, reveal, dan perpindahan adegan.
3. **Visual dan bukti:** karakter, properti, lokasi, objek, data, serta fakta yang terlihat.
4. **Kamera:** framing, gerakan kamera, fokus, dan perubahan sudut.
5. **Acting:** ekspresi wajah, gestur, pose, dan reaksi karakter 2.5D.
6. **Teks layar:** subtitle, label, angka, plakat, title, dan teks faktual/diegetik.

Gunakan word-level timestamp dari audio final sebagai acuan waktu utama. Setiap event harus memiliki timestamp/durasi yang jelas dan alasan naratif. Jangan menampilkan objek, bukti, nama, lokasi, atau informasi penting terlalu awal jika hal tersebut merupakan reveal yang baru disebut kemudian, kecuali memang sengaja dirancang sebagai foreshadowing.

Setiap kanal harus diperiksa silang. Contohnya: SFX harus bertepatan dengan aksi yang terlihat; ekspresi visual karakter harus cocok dengan beat narasi; subtitle tidak boleh menutupi properti/bukti; transisi dan kamera tidak boleh mendahului beat narasi secara tidak sengaja.

### 3.15.2. Akurasi frame dan pencegahan cumulative drift

Gunakan 30 FPS sebagai timeline produksi default. Ubah waktu absolut ke frame menggunakan satu fungsi terpusat, misalnya:

```js
const frameAt = (seconds, fps = 30) => Math.round(seconds * fps);
```

Aturan:

- Hitung setiap event dari timestamp absolut, bukan dengan menjumlahkan durasi shot sebelumnya. Ini mencegah cumulative drift.
- Dokumentasikan rounding policy dan gunakan secara konsisten di `words.json`, `shots.json`, Remotion, subtitle, dan audio cue.
- Jangan menerapkan offset universal secara membabi buta. Visual tertentu boleh mulai 0–3 frame sebelum kata pemicu jika dibutuhkan secara naratif; SFX harus disejajarkan dengan aksi dengan toleransi target sekitar 0–2 frame bila memungkinkan. Semua offset harus eksplisit dalam beat sheet.
- Jangan mengubah speed, pitch, sample rate, atau durasi source narration hanya untuk menyesuaikan visual.
- Periksa batas frame pada awal/akhir kata, jeda napas, pergantian kalimat/paragraf, cut, dan transisi.
- Pastikan konversi detik, frame, sample audio, dan durasi komposisi menggunakan satu sumber waktu yang konsisten.

### 3.15.3. Word-level alignment — jangan menebak timing kata

Jangan membagi durasi satu kalimat secara rata berdasarkan jumlah kata atau jumlah suku kata. Jangan menggunakan rasio panjang kalimat sebagai pengganti pengukuran akustik.

Jika TTS tidak menghasilkan timestamp kata:

- Gunakan forced alignment atau speech alignment yang sesuai dengan bahasa dan jenis audio.
- Periksa dukungan model/alignment tool terhadap Bahasa Indonesia dan audio narasi satu speaker.
- Voice activity detection (VAD) dapat digunakan untuk memperbaiki batas segmen/jeda, tetapi jangan menganggap VAD sendirian menghasilkan onset setiap kata yang presisi.
- Pertimbangkan acoustic onset snapping berbasis energi/RMS pada resolusi pendek (misalnya jendela 10 ms) sebagai koreksi, bukan sebagai satu-satunya sumber kebenaran.
- Token alignment berbasis dynamic programming dapat dipertimbangkan untuk mencocokkan transkrip dengan hasil ASR, tetapi harus diuji pada data proyek.
- Jangan mengaktifkan atau menonaktifkan parameter seperti `vad_filter` secara dogmatis. Bandingkan hasil pada sampel audio yang telah diperiksa telinga dan waveform-nya.
- Jangan menebak waktu kata yang hilang dengan pembagian suku kata.
- Tandai confidence/quality setiap segmen dan minta pemeriksaan manual untuk timestamp yang meragukan.

Sediakan proses pemeriksaan minimal pada: awal kata setelah jeda, kata pendek, nama/tempat, angka, kata campuran Indonesia/asing, akhir kalimat, narasi cepat, perubahan delivery, dan bisikan.

`words.json` harus menyimpan setidaknya token/teks, narrator ID, start time, end time, start frame, end frame, dan status/quality alignment bila tersedia. Pastikan tanda baca terikat ke token yang tepat dan tidak menciptakan token suara palsu.

### 3.15.4. Subtitle no-box, keterbacaan, dan safe zone

Aturan no-background pada bagian 3.8 tetap mutlak. Gunakan pendekatan teks melayang/transparan di atas video dengan:

- Fill teks normal yang kontras (umumnya putih/off-white).
- Outer stroke hitam pekat `#000000` bila diperlukan, dengan urutan stroke sebelum fill agar bagian dalam glyph tidak tertutup.
- Drop shadow yang terkontrol untuk keterbacaan, bukan sebagai glow berlebihan.
- Active-word highlight mengikuti warna tema dan kontras frame.
- Animasi deterministik; tidak menggunakan `Math.random()` per frame.

Sebagai titik awal pada kanvas 1080 × 1920, pertahankan safe margin sekurang-kurangnya: kiri/kanan 84 px, atas 200 px, bawah 360 px. Angka ini adalah baseline konservatif, bukan pengganti pengecekan UI platform terbaru atau komposisi aktual. Pastikan area subtitle tidak menutupi wajah, objek bukti, teks diegetik, atau aksi utama.

Batas default maksimal dua baris. Jika active word membesar, hitung ulang ruang antar-kata agar tidak bertabrakan. Pop scale sekitar 1.12×–1.18× dan lift sekitar 4.5–6 px boleh dipakai sebagai titik awal, tetapi harus dapat dikonfigurasi dan diuji pada ukuran final; kurangi efek bila menimbulkan collision atau jitter.

Jangan menghidupkan kembali gaya lama yang menggunakan sliding pill, background card, atau container, karena bertentangan dengan aturan no-box proyek saat ini. Enam preset pada bagian 3.8 dan Channel/Story Visual Bible tetap menjadi sumber gaya subtitle yang aktif.

### 3.15.5. Visual integrity: anti-clipping, anti-glitch, dan ketajaman

Setiap preview harus melewati pemeriksaan visual sebelum full render.

- Periksa bounding box karakter, kepala, tangan, rambut, properti yang dipegang, dan efek partikel; hindari clipping yang tidak disengaja pada tekstur karakter maupun viewport 9:16.
- Hitung framing berdasarkan aspect ratio dan jarak kamera aktual; jangan mengandalkan koordinat kamera tetap yang tidak diuji pada rasio vertikal.
- Sisakan margin untuk gerakan pose dan properti yang menjulur keluar tubuh.
- Jaga jarak Z antar-layer/plane untuk mencegah z-fighting; gunakan render order/polygon offset hanya bila sesuai engine dan sudah diuji.
- Gerakan idle, kamera, dan karakter harus halus dan deterministik. Hindari quantization kasar, flip kiri-kanan per frame, jitter, strobe, atau getaran konstan yang tidak disengaja.
- Teks, subtitle, plakat, dan karakter utama harus tajam. Jangan menerapkan DOF/blur pada elemen yang wajib terbaca. DOF dinonaktifkan secara default pada subjek/teks penting dan hanya boleh digunakan dengan pengecualian kreatif yang diuji.
- Render frame intermediate dengan format lossless (misalnya PNG) bila memungkinkan. Hindari rantai kompresi lossy berulang seperti JPEG intermediate lalu encode ulang.
- Validasi kualitas codec dan warna output. CRF/encoding setting harus diuji pada engine yang digunakan; nilai dari proyek lama bukan kewajiban universal.
- Sediakan fungsi/tes clipping audit yang setara dengan `auditVisualClipping()` bila dapat diimplementasikan di engine baru. Jangan menganggap fungsi lama dapat langsung dipindahkan.
- Edge clipping hanya diperbolehkan bila disengaja (misalnya transisi karakter masuk/keluar, lanskap, atau zoom tertentu) dan harus dinyatakan dalam shot plan.

Buat contact sheet yang menampilkan awal, tengah, akhir, pose ekstrem, properti penting, setiap transisi, dan frame subtitle. Periksa juga hasil render penuh dengan deteksi black/frozen/corrupt frame, tetapi jangan menganggap deteksi otomatis menggantikan pemeriksaan visual manusia/agent.

### 3.15.6. Audio mix dan loudness

Narasi harus tetap menjadi elemen audio paling jelas.

- Simpan source narration dan stem audio secara terpisah.
- Gunakan BGM sebagai ambient bed, bukan pesaing narasi.
- Gunakan ducking otomatis berdasarkan aktivitas narasi bila sesuai.
- Kisaran awal BGM sekitar 18–22 dB di bawah level narasi dapat dijadikan titik uji, bukan angka wajib untuk semua track.
- Jangan menerapkan `-6 dB` sebagai aturan default. Pengalaman sebelumnya menunjukkan BGM pada level tersebut terasa terlalu keras untuk format naratif yang diuji.
- Atur SFX berdasarkan konteks dan peak; jangan biarkan transient menutupi fonem penting.
- Ukur loudness hasil mix dan true peak bila tool tersedia. Target loudness harus berupa konfigurasi yang dapat diubah dan diverifikasi terhadap platform/output, bukan angka yang diasumsikan benar untuk semua video.
- Sisakan silent drop sebelum reveal/twist bila mendukung cerita.
- Pastikan transisi audio tidak menghasilkan click, gap, clipping, atau perubahan level mendadak yang tidak disengaja.

### 3.15.7. Gemini TTS Free Tier: single narrator, target maksimal 9 Shorts/hari, quota, batching, retry, dan cache

Target operasional yang diminta user adalah **maksimal 9 Shorts per hari**, dengan pilihan batch 3, 6, atau 9 video (atau custom maksimal 9). TTS harus dirancang untuk Free Tier dan tidak boleh mengandalkan upgrade berbayar.

**Strategi suara final:** satu narator dengan satu voice identity konsisten untuk semua Shorts. Tidak ada dialog karakter, multi-speaker TTS, atau request per karakter dalam workflow default. Perbedaan genre/adegan disampaikan melalui intonasi, prosodi, emosi, penekanan, tempo, dan jeda yang diarahkan AI Voice Director—bukan dengan mengganti voice ID.

**Jalur API yang dituju:** Gemini Developer API melalui Google AI Studio Free Tier, satu project, satu integrasi API. Jangan mengganti ke Gemini Enterprise Agent Platform/Vertex AI atau paid tier kecuali user secara eksplisit meminta dan menyetujui.

Model yang perlu diverifikasi pada project user:
- `gemini-3.8-flash-tts` sebagai model utama yang diuji lebih dahulu.
- `gemini-3.8-flash-lite-tts` sebagai alternatif hanya setelah voice audition menunjukkan hasil yang dapat diterima.

**Kuota kerja yang pernah dilaporkan user:** masing-masing model pernah tampil dengan `3 RPM`, `10K TPM`, dan `10 RPD`. Dengan asumsi dashboard project masih menunjukkan nilai tersebut, terdapat 10 request/hari per model dan 20 request/hari secara teoritis jika kedua model dihitung. Namun kedua model memiliki bucket terpisah. Jangan memperlakukan 20 request sebagai satu pool yang bisa dipertukarkan, dan jangan menganggap angka ini universal. Baca ulang halaman Rate Limits project saat implementasi dan catat nilai aktual, tier, serta waktu reset.

**Perencanaan 9 Shorts/hari:**
- Target ideal adalah **1 request TTS untuk 1 Short**, dengan satu narasi utuh, jika naskah berada dalam batas input/output model.
- Untuk 9 Shorts, rencanakan hingga 9 request pada model narator utama jika kuota dashboard benar-benar menunjukkan 10 RPD. Sisakan minimal 1 request pada bucket model utama untuk satu retake yang benar-benar penting; sistem tidak boleh menjamin sembilan video selesai bila ada request gagal atau naskah perlu dipecah.
- Jangan membagi setiap kalimat menjadi request tersendiri. Finalisasi naskah dan voice direction sebelum TTS.
- Bila suatu naskah melebihi batas satu request dan membutuhkan pemecahan, hitung kebutuhan request total terlebih dahulu. Jika proyeksi melampaui kuota aman, beri tahu user dan minta keputusan untuk mengurangi batch, mempersingkat naskah, atau menunda job. Jangan diam-diam menghabiskan kuota.
- Jangan otomatis menggunakan Flash untuk sebagian video dan Flash-Lite untuk video lain dalam batch yang sama. Walau voice ID sama, hasil antar-model dapat terdengar berbeda. Alternatif model harus diuji melalui audition dan disetujui untuk menjaga konsistensi channel.
- Jangan menjanjikan 9 video per hari selalu aman; produksi bergantung pada kuota aktual, panjang naskah, jumlah retake, error, dan keberhasilan render.

**Estimasi sebelum menjalankan batch:**
- Setelah user memilih jumlah video, buat naskah/estimasi panjang untuk tiap ide yang disetujui sebelum memanggil TTS.
- Perkirakan jumlah request, input tokens, durasi audio, dan kebutuhan retake.
- Tampilkan proyeksi pemakaian dan sisa kuota sebelum mulai sintesis batch.
- Jangan panggil TTS sampai setiap judul yang diproduksi telah disetujui user.

**Rate limit dan retry:**
- Rate limiter terpisah per model dan project.
- Baca RPM, TPM, RPD, concurrency, dan reset aktual dari dashboard/dokumentasi.
- Default scheduler serial dan konservatif; bila 3 RPM terkonfirmasi, jaga jarak request pada model yang sama sesuai limit (misalnya sekitar 21–25 detik), bukan menjalankan request paralel.
- Hormati `Retry-After`/reset hints bila tersedia.
- Bedakan 429 RPM/TPM/RPD hanya jika respons memberi informasi yang memadai. Jika tidak, gunakan backoff konservatif.
- Batasi retry; jangan retry tanpa batas. Jangan mengirim ulang request yang sudah menghasilkan WAV valid.
- Jika bucket model utama habis, simpan job yang belum selesai dan pause/resume. Jangan otomatis berganti model/provider tanpa persetujuan.

**Persistent cache dan resume:**
- Gunakan SHA-256 cache untuk teks narasi yang dinormalisasi beserta seluruh parameter yang memengaruhi output: provider, endpoint/model, voice ID, bahasa, voice direction/style, dan konfigurasi audio relevan.
- Cache key harus berubah bila naskah, model, voice ID, atau arahan acting berubah.
- Cache hit tidak memanggil API dan tidak memakai kuota.
- Simpan output WAV yang berhasil meskipun proses video lain gagal.
- Setelah restart, lanjutkan job tanpa mengulang request yang sudah berhasil.
- Catat request success/failure, model, perkiraan tokens/karakter, timestamp, cache hit, dan sisa kuota; jangan simpan credential.
- Simpan cache dan quota log di lokasi yang masuk `.gitignore`.

Sediakan mode `--dry-run`, `--batch`, dan `--quota` bila CLI memang diimplementasikan. `--dry-run` tidak boleh memanggil API.

PHASE 1 hanya membangun desain/config template dan smoke test lokal. Tidak boleh memanggil TTS API atau menghabiskan kuota.

### 3.15.8. Perlindungan aset dan perubahan non-destruktif

Pengalaman sebelumnya menunjukkan pembersihan proyek yang salah dapat menghapus voiceover, stem, BGM, SFX, cache, dan konfigurasi yang masih dibutuhkan.

Karena itu:

- Jangan menghapus aset audio, voice config, cache TTS, file script, log, atau backup tanpa instruksi eksplisit.
- Jangan melakukan cleanup otomatis berdasarkan ekstensi atau nama folder saja.
- Untuk operasi cleanup/migrasi di masa depan, buat audit inventory dan dry-run report terlebih dahulu; tunggu persetujuan eksplisit saya sebelum menghapus atau memindahkan file.
- Pertahankan file sumber audio dan checksum bila melakukan copy/migrasi yang memang disetujui.
- Jangan menimpa konfigurasi lama; buat konfigurasi baru dengan backup atau nama baru.
- Jangan menganggap path proyek historis adalah path workspace saat ini.
- Catat lisensi dan attribution text untuk BGM/SFX. Jika track berlisensi CC BY atau lisensi atribusi lain digunakan, simpan kreditnya dan sertakan pada metadata/deskripsi publikasi.

### 3.15.9. Arsip Decision Log — jangan dibaca otomatis

Arsip kronologis proyek lama adalah **arsip historis**, bukan instruksi aktif. Jangan membuat agent membaca atau mengindeks arsip tersebut pada startup, setiap percakapan, atau setiap produksi video. Jangan memindahkan seluruh arsip ke `AGENTS.md` atau skill yang otomatis dimuat.

Baca arsip lengkap hanya jika saya secara eksplisit meminta salah satu hal berikut:

- Audit riwayat keputusan.
- Menelusuri penyebab perubahan lama.
- Membandingkan keputusan lama dan baru.
- Rollback atau pemulihan konfigurasi.

Status seperti `DIPAKAI` atau `REVISI` pada arsip hanya menjelaskan status historis ketika catatan dibuat. Status tersebut tidak membuktikan kode/fitur masih ada, masih berfungsi, atau kompatibel dengan engine saat ini. Verifikasi file dan implementasi aktual sebelum mengambil tindakan.

---

### 3.16. Interactive Production Launcher — skill `/buat-short`

Buat satu skill workspace bernama **`buat-short`** yang dipanggil user dengan `/buat-short`. Lokasi yang dituju: `.agents/skills/buat-short/SKILL.md`. Periksa dokumentasi dan struktur skill Antigravity aktual; pastikan nama, frontmatter, dan lokasi sesuai mekanisme discovery yang benar-benar didukung. Jangan mengarang nama tool interaktif. Gunakan native question / user-input / ask-question mechanism yang tersedia pada Antigravity. Jika tidak ada pilihan klik native, tampilkan pilihan bernomor yang jelas, ajukan satu pertanyaan pada satu waktu, dan tunggu jawaban user.

Skill ini adalah launcher produksi harian, bukan bagian dari proses instalasi yang langsung dijalankan. Pada PHASE 1, buat file skill dan registry template saja; jangan menjalankan workflow produksi.

#### STEP 1 — Pilih niche (single-select)

Saat `/buat-short` dipanggil, tanyakan niche menggunakan pilihan interaktif tepat satu pilihan:

1. **Horor & Misteri Psikologis** — horor fiksi, supernatural, suspense psikologis, misteri, dan twist.
2. **Urban Legend & Folklore** — legenda Nusantara/dunia, cerita rakyat, mitos, dan urban legend.
3. **Kisah Nyata Misterius** — misteri sejarah, penemuan aneh, peristiwa terdokumentasi, dan kejadian nyata yang mengejutkan.

Tunggu pilihan user. Jangan menebak atau memilihkan niche secara otomatis.

#### STEP 2 — Pilih jumlah video (single-select)

Setelah niche dipilih, tanyakan jumlah Shorts:

- 3 video.
- 6 video.
- 9 video.
- Custom.

Jika Custom dipilih, minta input angka bulat. Batas minimum 1 dan maksimum 9 video per sesi/hari. Tolak angka kosong, nol, negatif, desimal, atau di atas 9; jelaskan batasnya dan minta input ulang. Jumlah pilihan adalah target produksi, bukan izin untuk melampaui kuota TTS.

#### STEP 3 — Usulkan satu judul setiap kali

Sebelum mengusulkan ide, baca `production/content_registry.json` dan gunakan riwayat percakapan yang tersedia. Usulkan **tepat satu judul pada satu waktu**, disesuaikan dengan niche terpilih.

Tampilkan ringkas:
- Judul yang disarankan.
- Premis cerita 2–4 kalimat.
- Hook 0–3 detik.
- Konflik/pertanyaan utama.
- Potensi twist/payoff.
- Status: fiksi, folklore/legenda, atau kisah nyata.
- Untuk kisah nyata: sumber awal yang mendukung premis.

Jangan membuat seluruh naskah atau memanggil TTS sebelum judul disetujui. Periksa judul dan premis terhadap registry. Hindari pengulangan ide meskipun judulnya diubah. Jangan menyatakan ide unik secara global; hanya klaim lolos pemeriksaan pada registry dan riwayat yang benar-benar tersedia.

#### STEP 4 — Minta persetujuan judul

Tampilkan pilihan interaktif:

1. **Setujui judul ini — lanjutkan produksi.**
2. **Buat ide baru — saya tidak cocok dengan ide ini.**

Jika ditolak, simpan ide dengan status `rejected`, lalu buat ide baru yang berbeda secara substantif. Jangan menawarkan ide yang sama berulang-ulang.

Jika disetujui, simpan status `approved` dan lanjutkan produksi satu Short tersebut. Persetujuan judul tidak menggantikan checkpoint preview/Look-Check dan persetujuan final render yang sudah diwajibkan pada bagian lain.

#### STEP 5 — Ulangi sampai jumlah terpenuhi

Untuk batch 3/6/9/custom, lakukan loop satu video pada satu waktu:

1. Usulkan satu judul.
2. Tunggu persetujuan/penolakan.
3. Setelah disetujui, kembangkan naskah narasi.
4. Produksi TTS narator tunggal, sinkronisasi, animasi, subtitle, preview, dan render setelah approval.
5. Perbarui status registry.
6. Baru usulkan judul untuk video berikutnya.

Jangan otomatis membuat serial multi-part untuk semua ide. Setiap Shorts dapat berdiri sendiri kecuali user meminta kelanjutan atau cerita memang memerlukan beberapa part.

#### STEP 6 — Content registry

Buat dan pertahankan `production/content_registry.json`. Inisialisasi sebagai registry kosong bila belum ada; jangan membuat riwayat palsu.

Setiap record minimal berisi:
- `content_id` unik.
- `title`.
- `premise`.
- `niche`.
- `hook`.
- `story_type` (`fiction`, `folklore`, atau `true_story`).
- `date_proposed`.
- `date_approved` bila disetujui.
- `status` (`proposed`, `rejected`, `approved`, `scripted`, `tts_complete`, `preview`, `rendered`, `published`, atau `blocked`).
- Source references bila factual.
- Output path bila sudah diproduksi.

Simpan ide yang ditolak agar tidak disarankan ulang. Gunakan exact title matching serta pemeriksaan kemiripan premis/semantic similarity jika tool yang tersedia mendukung. Jika tidak ada semantic similarity engine, lakukan pemeriksaan konseptual dan catat keterbatasannya.

#### STEP 7 — Report dan kontrol harian

Pada akhir batch, laporkan niche, jumlah yang diminta, judul disetujui/ditolak, jumlah video selesai/tertunda, request TTS yang digunakan per model, cache hit, kegagalan, dan lokasi render.

Jika kuota TTS tidak cukup, jangan melewati batas dan jangan mengaktifkan paid billing. Simpan aset dan job yang selesai, tandai sisanya `blocked` atau `pending_quota`, lalu berhenti dengan laporan.

Jangan menghasilkan dua pertanyaan sekaligus. Setiap pilihan user harus diikuti dan diproses sebelum pertanyaan berikutnya.

# 4. PHASE 1 — ACCEPTANCE CRITERIA

PHASE 1 baru boleh dinyatakan selesai jika kondisi berikut telah diperiksa. Jika ada yang gagal, tuliskan sebagai blocker/partial; jangan mengklaim selesai.

## Repository dan skill

- [ ] Keenam repository telah diaudit.
- [ ] Repository sumber yang diperlukan telah di-clone atau alasan tidak memasangnya telah dicatat.
- [ ] URL subfolder GitHub telah ditangani melalui repository induk.
- [ ] Struktur skill aktual telah diperiksa.
- [ ] Skill yang dipasang berada di lokasi Antigravity yang benar.
- [ ] Antigravity dapat menemukan/memuat skill yang dipasang.
- [ ] Tidak ada duplikasi atau konflik nama skill yang diketahui.
- [ ] Lisensi dan catatan penggunaan telah diperiksa.

## Engine dan dependency

- [ ] `cartoon-short-kit` telah di-scaffold dari core repository berdasarkan struktur aktual.
- [ ] Versi Node.js/npm, Python, TypeScript, Remotion, Three.js, React Three Fiber, dan dependency relevan dicatat.
- [ ] Dependency yang tidak diperlukan tidak dipasang.
- [ ] Build/TypeScript check berhasil atau kegagalannya dijelaskan.
- [ ] Python dependency check berhasil atau kegagalannya dijelaskan.
- [ ] Remotion dapat menghasilkan test still atau render singkat.
- [ ] FFmpeg tersedia bila pipeline memerlukannya.

## Project configuration

- [ ] `AGENTS.md` atau instruksi proyek setara dibuat.
- [ ] Struktur folder dasar dibuat.
- [ ] `Channel Visual Bible` template dibuat.
- [ ] Story/character/continuity templates disiapkan.
- [ ] `NARRATOR_VOICE_BIBLE.md` dan `narrator_voice_config.json` template disiapkan tanpa membutuhkan API call.
- [ ] Subtitle configuration dibuat.
- [ ] Enam subtitle preset A–F tersedia.
- [ ] Semua preset tidak menggunakan background/box/panel.
- [ ] Word-by-word highlight bekerja dengan data dummy.
- [ ] Theme-aware highlight palette bekerja.
- [ ] Subtitle preview stills dibuat untuk keenam preset.
- [ ] Subtitle SRT/WebVTT export capability dicatat statusnya (implemented, planned, atau blocked).
- [ ] Safe-zone baseline dan anti-overlap subtitle diuji pada kanvas 1080 × 1920.
- [ ] Word-highlight diuji dengan timing dummy yang mencakup jeda, tanda baca, perubahan delivery narator, dan kata campuran.
- [ ] Fungsi konversi timestamp absolut ke frame diuji agar tidak mengakumulasi drift.
- [ ] Template Master Sync Beat Sheet enam kanal dibuat atau statusnya dicatat.
- [ ] Skill `.agents/skills/buat-short/SKILL.md` dibuat dengan instruksi niche, jumlah video, rekomendasi judul, approval, dan loop batch.
- [ ] Mekanisme pemanggilan `/buat-short` dan interaksi pilihan user diverifikasi sesuai kemampuan Antigravity aktual.
- [ ] `production/content_registry.json` dibuat sebagai registry kosong dengan schema yang benar.
- [ ] Test still diperiksa untuk clipping, z-fighting/glitch, dan ketajaman teks/subtitle.
- [ ] TTS quota/rate-limit/cache hanya didokumentasikan atau diuji lokal; tidak ada API berbayar yang dipanggil.
- [ ] Tidak ada aset, cache, credential, atau arsip proyek lama yang dibaca/dihapus/diubah otomatis.

## Smoke test dan laporan

- [ ] Test stills/contact sheet berhasil dibuat atau blocker dicatat.
- [ ] Smoke test tidak menggunakan paid TTS/API.
- [ ] Output test diperiksa secara visual.
- [ ] Hasil dan properti output diverifikasi.
- [ ] Laporan instalasi dibuat.
- [ ] Agent berhenti setelah laporan dan menunggu instruksi berikutnya.

---

# 5. FORMAT LAPORAN AKHIR PHASE 1

Setelah PHASE 1, tampilkan laporan dalam Bahasa Indonesia dengan format:

1. **Ringkasan status:** complete / partial / blocked.
2. **Workspace dan lokasi instalasi:** path aktual setiap komponen.
3. **Repository:** hasil audit, clone, dan status masing-masing dari enam sumber.
4. **Skills:** nama skill aktual, lokasi, dan bukti skill terdeteksi Antigravity.
5. **Engine:** status `cartoon-short-kit`, Remotion, Three.js, React Three Fiber.
6. **Dependency:** versi Node/npm, Python, TypeScript, FFmpeg, dan dependency relevan.
7. **Subtitle:** keenam preset, word highlighting, theme colors, hasil preview, dan fitur yang belum selesai.
8. **Smoke test:** perintah yang benar-benar dijalankan dan hasilnya.
9. **Hardware/performance:** keterbatasan yang ditemukan.
10. **Security/cost:** credential/API yang belum dikonfigurasi dan potensi biaya.
11. **Blocker/manual setup:** langkah yang harus saya lakukan sendiri.
12. **Rekomendasi fase selanjutnya:** apa yang perlu disiapkan sebelum PHASE 2.

Sertakan path file/folder yang benar-benar ada. Jangan menyebut fitur sudah dibuat, dipasang, atau diuji bila belum diverifikasi.

**Setelah laporan ditampilkan, berhenti. Jangan otomatis melanjutkan ke PHASE 2 atau PHASE 3.**

---

# FINAL DIRECTIVE

Bangun studio produksi animasi short-story yang dapat digunakan berulang kali, bukan sekadar kumpulan skill yang terpasang.

Prioritas utama:

1. Storytelling orisinal dengan retention yang kuat.
2. Identitas visual channel dan karakter yang konsisten.
3. Animasi 2.5D/2D-on-3D yang sinematik dan terkontrol.
4. Satu narator Bahasa Indonesia dengan intonasi, prosodi, emosi, dan delivery yang adaptif terhadap naskah.
5. Subtitle karaoke word-by-word, tanpa background, dengan enam preset dan highlight warna yang menyesuaikan tema.
6. Sinkronisasi audio, animasi, dan subtitle yang akurat.
7. Preview dan quality control sebelum final rendering.
8. Workflow yang stabil, aman, hemat resource, dan dapat digunakan kembali.

Ambil keputusan teknis yang masuk akal jika aman. Bila ada ketidakpastian, ketidakcocokan, atau fitur yang tidak didukung, jelaskan secara terbuka dan jangan berpura-pura bahwa fitur tersebut sudah berfungsi.
