---
name: buat-short
description: >-
  Unified single entry point for Antigravity 3D Shorts Studio (Indonesian Living History —
  Animated Worlds episodic YouTube Shorts: Sejarah yang Jarang Diberitakan — Forgotten History
  & History Revisited, with full backward compatibility for existing studio batches). Consolidates
  the native click-based `ask_question` batch launcher and the complete studio engine, QA,
  subtitle, audio, hardware (AMD RX 570 4GB), and packaging runbook into one self-contained
  command. Supports 8 work modes routed by user intent and project state: (1) New Production,
  (2) Existing Episode Revision, (3) Full Visual Rebuild, (4) Resume Production,
  (5) Quality Audit, (6) Re-render, (7) Packaging (SIAP_UPLOAD), and (8) Production Reporting.
  Enforces GeraiKita elevenlabs-tts explicit batch voice selection (Laura/Arnold), legacy
  Gemini episode protection, audio-reuse guards, no-box dynamic karaoke subtitles (Presets A-F),
  Build-All-First / Validate-All / Sequential Render Queue (max_parallel_renders=1), and Auto QA.
---

# `/buat-short` — Unified Antigravity 3D Shorts Studio Command

Satu-satunya entry point terpadu untuk seluruh operasi produksi **Antigravity 3D Shorts Studio** — video pendek animasi Bahasa Indonesia bergaya **`Living History — Animated Worlds`** dengan niche utama **Sejarah yang Jarang Diberitakan** (*Forgotten History* & *History Revisited*), sembari tetap mendukung penuh revisi, resume, QA, re-render, dan packaging batch studio yang sudah ada.

Skill ini mengintegrasikan secara penuh dan mandiri:
1. **Launcher Produksi Batch Interaktif berbasis klik native (`ask_question`)** untuk 1–9 Shorts per batch.
2. **Router 8 Mode Kerja** agar perintah revisi, visual rebuild, resume, QA, re-render, packaging, dan pelaporan tidak pernah salah masuk ke intake batch baru atau meregenerasi TTS tanpa izin.
3. **Engine, Subtitle, Audio, Hardware RX 570 & QA Runbook lengkap** (mengorkestrasi `pipeline/`, `tts/`, `audio_engine/`, `audio_library/`, `scripts/content_registry.py`, dan `cartoon-short-kit/` secara langsung tanpa bergantung pada slash command lain).

> **Batas isolasi permanen:** `/cartoon-3d-short` adalah command legacy independen yang terpisah sepenuhnya dari `/buat-short`. Jangan mengubah atau memanggil `/cartoon-3d-short` untuk pekerjaan studio Bahasa Indonesia ini.

---

## Router Mode Kerja (8 Mode Terpadu)

Saat `/buat-short` dipanggil, **wajib tentukan mode kerja terlebih dahulu** berdasarkan instruksi pengguna dan kondisi proyek sebelum memicu langkah interaktif atau perintah eksekusi:

| # | Mode ID | Ruang Lingkup | Jalur Eksekusi | Aturan Keselamatan Khusus |
|---|---|---|---|---|
| 1 | `new_production` | Membuat cerita & batch baru (`1–9` video, standalone/multipart) | `PRA-LANGKAH` → `LANGKAH 1` → `2` → `3A` → `3B` → `4` → `EKSEKUSI OTOMATIS` (Phase A–E) | Wajib persetujuan cerita, pilihan eksplisit voice batch (`Laura`/`Arnold`), & 1× konfirmasi biaya GP sebelum `create-batch` / live TTS. |
| 2 | `existing_episode_revision` | Memperbaiki episode/batch existing (visual, kamera, timing, subtitle, audio mix, atau naskah parsial) | Langsung ke **Mode 2** (LEWATI `LANGKAH 1–3` intake batch baru!) | **Dilarang** regenerasi TTS bila revisi visual/kamera/subtitle atau user meminta reuse audio. Wajib backup pre-revisi + cek SHA-256 audio/alignment. |
| 3 | `full_visual_rebuild` | Membangun ulang seluruh visual/scene/shot episode dari source terbaru | Langsung ke **Mode 3** (LEWATI `LANGKAH 1–3`!) | 0% reuse PNG/chunk lama, `reused_serve_url: false`, `<CameraSync>` sebelum `<EditorialPostStack>`, motion/cut-lag QA, audio reuse byte-for-byte (`0 GP`) bila audio dipertahankan. |
| 4 | `resume_production` | Melanjutkan batch yang terhenti (build belum selesai, `RENDERING` basi, `RENDER_FAILED`, `QA_FAILED`, atau packaging tertunda) | Langsung ke **Mode 4** (`reconcile-render` → `build-all` / `validate-batch` → `resume`) | Baca `manifest["tts"]` tersimpan — **jangan** tanya ulang voice, **dilarang** ubah voice batch, **dilarang** menyentuh episode legacy Gemini (`ep001`–`ep011`). |
| 5 | `quality_audit` | Memeriksa kualitas kode, visual, motion, audio, timeline, subtitle, manifest, dan paket MP4 | Langsung ke **Mode 5** (`typecheck`, `test:unit`, `validate-batch`, `qa-episode`, `stills:*`, contact sheet, `verify-manifest`, `verify-package`) | Read-only terhadap aset sumber; **0 TTS call / 0 GP**, tidak merender MP4 final baru. |
| 6 | `re_render` | Render ulang sesuai ruang lingkup revisi (1 episode spesifik atau batch queue) | Langsung ke **Mode 6** (`render:episode` / `render-queue` / `resume`) | Tetap sequential (`max_parallel_renders = 1`), staging `.tmp.mp4` + `ffprobe` + atomic rename, Auto QA wajib sebelum cleanup PNG, **0 TTS call** bila audio tidak berubah. |
| 7 | `packaging` | Menghasilkan atau memverifikasi paket upload `SIAP_UPLOAD/` | Langsung ke **Mode 7** (`package` → `verify-package --verify-ffprobe`) | **COPY ONLY** + SHA-256 identik, 1 folder datar per batch, penamaan `[SEQUENCE]_[EPISODE TITLE].mp4` zero-padded, tepat 1 `judul-deskripsi.txt`, tanpa encode ulang. |
| 8 | `production_reporting` | Menghasilkan laporan status/QA/produksi batch atau episode | Langsung ke **Mode 8** (`status` → `report` → ringkasan terverifikasi) | Read-only (0 TTS / 0 render); wajib membedakan `TECHNICAL_AND_VISUAL_QA_PASSED` vs `COMPLETED_VERIFIED` secara jujur. |

### Aturan Guardrail Routing (Mutlak)

1. **Jangan jalankan intake batch baru (`LANGKAH 1–3`)** ketika pengguna meminta revisi episode existing, full visual rebuild, resume, audit QA, re-render, packaging, atau laporan produksi.
2. **Jangan pernah regenerasi TTS atau membelanjakan GP** apabila pengguna meminta penggunaan ulang audio yang sudah tersedia, atau saat menjalankan revisi visual murni, full visual rebuild, re-render, QA, packaging, maupun pelaporan.
3. **Prompt kosong (`/buat-short` saja):** langsung masuk **Mode 1 (`new_production`)** untuk menjaga alur klik 4-langkah yang ringkas (atau tanyakan tujuan bila user secara eksplisit bertanya daftar mode).
4. **Prompt menargetkan batch/episode yang belum disebutkan jelas pada Mode 2–8:** inspeksi cepat daftar `production/batches/` lalu gunakan **1 panggilan `ask_question`** untuk memilih batch/episode target.

---

## Kontrak Wajib Tool Native `ask_question`

Seluruh keputusan dengan pilihan tetap **WAJIB** memanggil tool native **`ask_question`** sesuai schema aktual Antigravity (jangan mengarang nama tool atau parameter baru):

```json
{
  "questions": [
    {
      "question": "Teks pertanyaan ringkas",
      "options": [
        "(Recommended) Opsi utama tanpa nomor",
        "Opsi kedua tanpa nomor"
      ],
      "is_multi_select": false
    }
  ]
}
```

### Aturan Strict UX & Schema

1. **Hanya gunakan parameter aktual:** `questions` (array wajib), dengan tiap item **hanya** berisi `question` (`string`, wajib), `options` (`string[]`, wajib), dan `is_multi_select` (`boolean`, opsional). **DILARANG** mengarang field seperti `type`, `placeholder`, `free_text`, `min`, `max`, `default`, `header`, atau `allow_custom`.
2. **Jangan duplikasi pilihan ke teks Markdown:** saat memanggil `ask_question`, **DILARANG** mencetak ulang daftar opsi sebagai *bullet list* atau *numbered list* di badan chat. Tampilkan hanya konteks/ringkasan singkat, lalu langsung panggil `ask_question`.
3. **Tanpa nomor & tanpa opsi `"Other"` buatan:** UI Antigravity otomatis memberi nomor dan menambahkan kolom input `"Other"`. Letakkan opsi rekomendasi di urutan pertama dengan awalan `(Recommended)`.
4. **Satu kelompok pertanyaan per giliran:** tampilkan **hanya satu** langkah/kelompok pertanyaan pada satu waktu. Jangan pernah menumpuk pertanyaan LANGKAH 1–4 sekaligus.
5. **Input teks HANYA untuk 3 hal:** (a) ide cerita sendiri, (b) catatan revisi cerita, atau (c) angka `Custom` (`1–9`). Karena `ask_question` tidak memiliki parameter dedicated text/number input, minta input teks dengan **1 kalimat singkat** di chat *(atau langsung proses teks bila user sudah mengetikkannya lewat kolom `Other` bawaan UI atau saat memanggil `/buat-short`)*.
6. **Ingat jawaban sebelumnya (nol pertanyaan ulang):** simpan state jawaban sepanjang sesi (`work_mode`, `story_mode`, `niche`, `story_idea`, `video_count`, `batch_type`, `voice_id`, `voice_name`, `story_approved`, `production_confirmed`). Jika user sudah menyebutkannya di pesan awal (mis. `"6 part"`, `"3 video standalone"`, `"rekomendasikan horor"`), **lewati pertanyaan yang sudah terjawab** — **KECUALI pilihan voice-over batch (`Laura` / `Arnold`)** yang **selalu** diminta secara eksplisit 1× per batch baru (tidak pernah ditebak dari isi cerita dan tidak punya default diam-diam). Saat **resume** batch yang sudah memiliki `manifest["tts"]` valid, gunakan voice tersimpan dan **jangan** tanyakan ulang.
7. **Fallback darurat (HANYA jika runtime mengembalikan error bahwa tool `ask_question` tidak tersedia):** baru tampilkan opsi bernomor singkat sebagai teks biasa dan tunggu balasan angka. Jangan pernah memakai fallback ini saat `ask_question` tersedia.

---

## PRA-LANGKAH (Otomatis & Diam-Diam) — Auto-Load Konteks & Deteksi Mode

Saat user menjalankan `/buat-short`, baca konteks workspace secara langsung tanpa meminta user mengulang informasi yang sudah tersedia:

1. **Deteksi Mode Kerja & Target:** klasifikasikan pesan awal user ke salah satu dari 8 mode (`new_production` | `existing_episode_revision` | `full_visual_rebuild` | `resume_production` | `quality_audit` | `re_render` | `packaging` | `production_reporting`) menggunakan aturan router (terverifikasi lewat `.agents/skills/buat-short/scripts/ux_flow.py --route "<prompt>"`). Deteksi pula flag `reuse_existing_audio` dan target `batch_id`/`episode_id` bila disebutkan.
2. **Visual & Style:** `docs/CHANNEL_VISUAL_BIBLE.md` (arah aktif **`Living History — Animated Worlds`**), `PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md`, referensi visual `referensi_design_animasi_baru.png`, `references/STYLE_BLUEPRINT.md` (bila ada), serta referensi EP001 `production/ep001_kamar_nomor_tujuh/` (*read-only — dilarang dimodifikasi*).
3. **Konfigurasi Produksi:** `docs/video_render_config.json`, `docs/geraikita_tts_config.json`, `docs/tts_quota_limits.json`, `docs/audio_mixing_config.json`, `docs/narrator_performance_config.json`, `docs/narrator_voice_config.json`.
4. **Status TTS GeraiKita & Cache Terisolasi (0 API call / 0 GP):** `.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check` *(hanya cek boolean `GERAIKITA_API_KEY` di `.env`, tidak pernah mencetak key)*.
5. **Status Audio Library & License Gate:** `.\.venv-tts\Scripts\python.exe -m audio_library status`
   - Bila `approved_selectable_count == 0`, **jangan hentikan produksi** — gunakan jalur sintesis prosedural lokal 100% orisinal offline (`audio_engine`, 21 preset). Aset `pending_review`, `rejected`, `quarantined`, dan `legacy_review` tetap dilarang.
6. **Subtitle & Registry:** preset *no-box* `PRESET_A`..`PRESET_F` (`cartoon-short-kit/src/subtitles/subtitle.presets.ts`) & `production/content_registry.json`.
7. **Anti-auto-read arsip lama:** jangan membaca `DECISION_LOG.md` atau arsip kronologis/rollback proyek lama kecuali diminta eksplisit.
8. **Cabang Pasca PRA-LANGKAH:**
   - **Jika Mode 1 (`new_production`):** ekstrak parameter awal (ide, niche, jumlah `1..9`, `multipart`/`standalone`), tampilkan **1–2 baris status studio ringkas** *(tanpa daftar pilihan Markdown)*, lalu **di giliran yang sama** langsung panggil `ask_question` sesuai state pertama yang belum terisi di `LANGKAH 1`–`4`.
   - **Jika Mode 2–8:** **LEWATI `LANGKAH 1–4` intake batch baru** dan langsung jalankan prosedur pada bagian **Prosedur Operasional Mode 2–8**.

---

## LANGKAH 1 — Mulai Cerita

*(Berlaku untuk Mode 1: `new_production`)*

### 1A. Pilih Sumber Ide *(lewati bila user sudah menulis ide atau sudah meminta rekomendasi + niche)*

Panggil `ask_question`:

```json
{
  "questions": [
    {
      "question": "Bagaimana Anda ingin memulai cerita?",
      "options": [
        "(Recommended) Saya punya ide cerita sendiri",
        "Rekomendasikan ide cerita untuk saya"
      ],
      "is_multi_select": false
    }
  ]
}
```

### 1B. Cabang Berdasarkan Pilihan Klik

- **Jika klik `Saya punya ide cerita sendiri`:**
  - *(Jika user sudah menulis idenya lewat kolom `Other` bawaan UI, langsung pakai tanpa bertanya ulang.)*
  - Jika belum ada teks ide, kirim **1 kalimat prompt singkat** meminta user mengetik ide/topik cerita *(boleh sekaligus menyebut jumlah part, mis. `"6 part"`)*, lalu berhenti menunggu input teks.
- **Jika klik `Rekomendasikan ide cerita untuk saya`:**
  - *(Lewati bila user sudah menyebutkan niche.)*
  - Langsung panggil `ask_question` pemilihan niche:

```json
{
  "questions": [
    {
      "question": "Pilih niche cerita yang ingin direkomendasikan:",
      "options": [
        "(Recommended) Forgotten History",
        "History Revisited"
      ],
      "is_multi_select": false
    }
  ]
}
```

> **Fokus editorial dua kelompok niche utama (Sejarah Indonesia maupun Dunia):**
> - **Forgotten History** (`forgotten_history`): kerajaan/peradaban terlupakan, tokoh sejarah kurang dikenal, peristiwa yang tenggelam dari narasi populer, artefak/prasasti/naskah/kapal kuno, dan kisah kehidupan masyarakat sehari-hari masa lalu.
> - **History Revisited** (`history_revisited`): kisah sejarah lama yang ditinjau kembali karena adanya penelitian, temuan arkeologis, arsip, atau publikasi/informasi terbaru *(wajib memisahkan secara tegas tanggal peristiwa, tanggal penemuan/penggalian, tanggal publikasi penelitian, dan tanggal berita)*.
> - *(Kompatibilitas legacy: apabila user secara eksplisit meminta niche lama seperti `Horor & Misteri Psikologis`, `Urban Legend & Folklore`, atau `Kisah Nyata Misterius`, sistem tetap menerimanya tanpa merusak alur.)*

### Pengembangan Konsep, Riset Sejarah & Rancangan Visual Kreatif (Internal, Tanpa Coding / Tanpa Batch / Tanpa TTS)

Setelah ide atau niche diterima:
1. Kembangkan **premis**, **niche & `story_type`** (`forgotten_history` | `history_revisited`, atau legacy `fiction` | `folklore` | `true_story` bila diminta eksplisit), **hook** (0–3 detik, POV orang ketiga, *single narrator* bergaya pencerita sejarah yang hidup — ekspresif sesuai beat: *tegas, tenang, antusias, sedih, atau misterius* — dengan voice pilihan batch pada LANGKAH 3B), **konflik / pertanyaan penemuan & klimaks**, **ending / makna sejarah** (atau *cliffhanger* tiap part + payoff akhir), **karakter & lokasi sejarah** utama, serta **rekomendasi format** (`Standalone Batch` vs `Multipart Series`).
   - **Standar riset & akurasi sejarah wajib (`forgotten_history`, `history_revisited`, `true_story`):**
     - Prioritaskan urutan sumber: **(1) Sumber primer** (prasasti, arsip, dokumen, catatan sezaman, artefak, katalog koleksi) → **(2) Publikasi ilmiah & penelitian arkeologi/sejarah** → **(3) Museum, universitas, lembaga penelitian, arsip nasional & kebudayaan** → **(4) Institusi sejarah & media kredibel**.
     - Setiap klaim penting, nama tokoh, lokasi, angka, tanggal, artefak, teks layar, dan peta wajib bersumber dan dapat diperiksa.
     - Pisahkan dengan tegas **fakta kuat**, **interpretasi peneliti**, **teori**, dan **hal yang masih diperdebatkan** — jangan mengubah dugaan menjadi fakta pasti dan jangan mengarang tokoh, dialog, kutipan, tanggal, atau detail peristiwa.
     - Untuk **`history_revisited`** / topik pembaruan informasi: wajib pisahkan secara eksplisit **(a) tanggal peristiwa sejarah**, **(b) tanggal penemuan/penggalian**, **(c) tanggal publikasi penelitian**, dan **(d) tanggal berita/pembaruan**. Jangan menyebut temuan lama sebagai "penemuan terbaru" tanpa bukti pembaruan aktual.
     - Jangan mencampur elemen beberapa periode sejarah dalam satu visual seolah terjadi bersamaan. Jika visual adalah rekonstruksi karena ketiadaan dokumentasi langsung, tandai sebagai **ilustrasi rekonstruksi**, bukan bukti dokumentasi asli.
     - Untuk legacy `folklore`: beri label jelas bahwa cerita adalah tradisi/legenda, bukan otomatis fakta terverifikasi.
2. **Rancangan visual kreatif per scene (`Living History — Animated Worlds`):** sebelum menulis kode scene, tentukan untuk setiap adegan: (a) informasi/emosi utama, (b) subjek visual yang paling relevan dengan narasi (karakter, lingkungan, artefak bukti, atau kombinasi), (c) sudut & gerak kamera yang bermotivasi (*wide/establishing, tracking, push-in/pull-out, close-up/detail, over-the-shoulder, low/high angle, pan/tilt*), (d) lapisan ruang `FG/MG/BG` & aktivitas sosial masa lalu yang autentik, (e) palet warna natural-sinematik sesuai era/cuaca/suasana (bukan oranye-biru seragam di semua episode), dan (f) transisi halus yang menyatu dengan aksi.
3. Jalankan cek duplikasi *multipart-aware* terhadap `production/content_registry.json` (+ tinjauan konseptual manual untuk parafrase sinonim):
   ```powershell
   .\.venv-tts\Scripts\python.exe scripts/content_registry.py check --title "<judul>" --premise "<premis>" [--series-id <sid> --part-number <n> --conflict "<konflik>"]
   ```
4. Siapkan rancangan 4 dokumen perencanaan minimal: `STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`, dan `EPISODE_OUTLINE.md` *(belum menulis ke `production/batches/` sebelum cerita & produksi disetujui!)*.

---

## LANGKAH 2 — Persetujuan Cerita

*(Berlaku untuk Mode 1: `new_production`)*

Tampilkan ringkasan konsep secara jelas:
- Judul, niche & `story_type`, hook, premis, konflik, klimaks, ending.
- Daftar karakter & lokasi (termasuk *shared assets* bila multipart).
- **Jika multipart:** tampilkan **outline SELURUH part** (Part 1 sampai Part terakhir), bukan hanya Part 1.
- Hasil cek `content_registry.json` (& sumber bila `true_story`/`folklore`).

**Di giliran yang sama**, langsung panggil `ask_question` *(jangan membuat batch sebelum klik `Setujui cerita`!)*:

```json
{
  "questions": [
    {
      "question": "Keputusan untuk konsep dan perencanaan cerita ini?",
      "options": [
        "(Recommended) Setujui cerita",
        "Revisi cerita",
        "Ganti cerita"
      ],
      "is_multi_select": false
    }
  ]
}
```

### Cabang Hasil Klik LANGKAH 2

- **`Setujui cerita`:** kunci `story_approved = true` → langsung lanjut ke **LANGKAH 3** *(jika jumlah & jenis produksi sudah diketahui di awal, lewati 3A dan langsung masuk **3B — Pilih Voice-Over Batch**!)*.
- **`Revisi cerita`:** minta catatan revisi dengan **1 kalimat singkat** *(kecuali sudah tertulis via `Other`)*. Perbarui konsep & outline sambil **mempertahankan seluruh jawaban sebelumnya** (`niche`, `video_count`, `batch_type`, `voice_id`), tampilkan ulang, lalu panggil lagi `ask_question` LANGKAH 2.
- **`Ganti cerita`:** catat ide yang ditolak ke `production/content_registry.json` (`status: "rejected"` via `scripts/content_registry.py propose` + `reject`), buat konsep baru yang **berbeda secara substantif** di niche yang sama *(jangan tanya ulang niche kecuali user meminta)*, lalu panggil lagi `ask_question` LANGKAH 2.

---

## LANGKAH 3 — Pilihan Batch

*(Berlaku untuk Mode 1: `new_production`)*

### 3A. Pilih Jumlah Cerita & Jenis Produksi

**Aturan anti-pertanyaan-ulang:** hanya masukkan pertanyaan yang **belum** dijawab user pada langkah sebelumnya!
- Jika user sudah menyebut `"6 part"`, `"3 part"`, `"serial 4 bagian"`, dsb. → **otomatis `video_count = N` dan `batch_type = "multipart"`** → lewati **3A**, langsung ke **3B (Pilih Voice-Over Batch)**.
- Jika user sudah menyebut `"1 video"` → **otomatis `video_count = 1` dan `batch_type = "standalone"`** → lewati **3A**, langsung ke **3B (Pilih Voice-Over Batch)**.
- Jika **keduanya** belum diketahui → gabungkan dalam **SATU panggilan `ask_question`** *(letakkan opsi rekomendasi cerita di posisi pertama dengan awalan `(Recommended)`)*.

Contoh payload saat cerita direkomendasikan **Multipart Series** (keduanya belum diketahui):

```json
{
  "questions": [
    {
      "question": "Pilih jumlah video untuk batch ini:",
      "options": [
        "(Recommended) 6 video",
        "1 video",
        "3 video",
        "9 video",
        "Custom"
      ],
      "is_multi_select": false
    },
    {
      "question": "Pilih jenis produksi batch:",
      "options": [
        "(Recommended) Multipart Series",
        "Standalone Batch"
      ],
      "is_multi_select": false
    }
  ]
}
```

*(Saat cerita direkomendasikan **Standalone**, pindahkan awalan `(Recommended)` ke `1 video` atau `3 video` dan ke `Standalone Batch`. Jika salah satu sudah diketahui, kirim array `questions` berisi **1 item saja** yang masih kosong.)*

- **Jika klik `1 video`:** otomatis set `batch_type = "standalone"` tanpa menanyakan jenis produksi lagi.
- **Jika klik `Custom`:** kirim **1 kalimat prompt singkat** meminta user mengetik satu **angka bulat `1–9`** *(jika sudah diketik via `Other`, langsung validasi)*. Tolak input kosong, `0`, negatif, desimal, bukan angka, atau `> 9` lalu minta ulang secara ringkas.

### 3B. Pilih Voice-Over Batch (Wajib — Hanya Laura / Arnold)

**Tepat setelah jumlah cerita ditentukan**, tanyakan pilihan voice-over **satu kali untuk seluruh batch** menggunakan `ask_question` *(tanpa awalan `(Recommended)` agar tidak ada default diam-diam)*:

```json
{
  "questions": [
    {
      "question": "Pilih voice-over untuk seluruh batch produksi ini.",
      "options": [
        "Laura — voice_id: laura (GeraiKita · elevenlabs-tts)",
        "Arnold — voice_id: arnold (GeraiKita · elevenlabs-tts)"
      ],
      "is_multi_select": false
    }
  ]
}
```

**Aturan mutlak pilihan voice batch:**
- Hanya tersedia **dua** voice: **`Laura` (`laura`)** dan **`Arnold` (`arnold`)** melalui **GeraiKita** (`POST https://ai.geraikita.com/v1/audio/speech`, model `elevenlabs-tts`, API key `GERAIKITA_API_KEY` di `.env`). Dilarang memakai API ElevenLabs langsung atau provider TTS lain.
- **Dilarang** memilih voice otomatis atau memasang default diam-diam. Jika user belum memilih, **jangan lanjut** ke produksi.
- **Satu voice untuk semua episode & semua kategori dalam batch yang sama** (`forgotten_history`, `history_revisited`, maupun legacy `fiction`, `folklore`, `true_story`). **Tidak ada pemetaan voice otomatis berdasarkan kategori.** Dilarang mencampur `laura` dan `arnold` dalam satu batch, dan seluruh chunk TTS satu episode wajib memakai voice ID yang sama.
- **Saat resume batch yang sudah ada:** baca voice dari `batch_manifest.json["tts"]`. Jika valid, **lewati 3B** (jangan tanyakan ulang dan tolak perubahan voice). Jika batch lama tidak memiliki metadata `tts`, **jangan** menebak atau menimpa episode lama.
- **Setelah user memilih**, tampilkan konfirmasi eksplisit sebelum produksi dimulai:

```text
Konfirmasi:
Seluruh <N> cerita dalam batch ini akan menggunakan <Laura|Arnold>.
Provider: GeraiKita
Model: elevenlabs-tts
Voice ID: <laura|arnold>
```

- **Jika user memilih `Multipart Series` (`N > 1`) padahal outline pada LANGKAH 2 baru 1 part:** kembangkan outline penuh Part 1..`N` lalu minta konfirmasi cepat 1× dengan `ask_question` LANGKAH 2 sebelum masuk LANGKAH 4 *(sambil tetap menyimpan `video_count`, `batch_type`, dan `voice_id` tanpa menanyakan ulang!)*.

---

## LANGKAH 4 — Konfirmasi Produksi (1× untuk Seluruh Batch)

*(Berlaku untuk Mode 1: `new_production`)*

Jalankan pengecekan kesiapan GeraiKita & cache terisolasi **read-only** (0 panggilan API / 0 GP, belum menulis `authorize-tts`):
```powershell
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
```

Tampilkan **SATU ringkasan produksi** yang wajib memuat seluruh butir berikut:

- **Judul cerita:** judul utama *(+ ringkasan judul Part 1..N bila multipart)*
- **Jumlah video:** `N` video
- **Jenis produksi:** `Standalone Batch` atau `Multipart Series` *(+ `series_id`)*
- **Konfirmasi voice-over batch:** `Seluruh N cerita dalam batch ini akan menggunakan <Laura|Arnold>.` (`Provider: GeraiKita`, `Model: elevenlabs-tts`, `Voice ID: <laura|arnold>`, berlaku untuk seluruh kategori)
- **Durasi target:** `60–80 detik` per video *(batas keras `<= 90 detik`, narration-first tanpa time-stretch)*
- **Kebutuhan TTS & estimasi GP:** estimasi `K` chunk/live request baru + `M` cache hit (`~925` kar/chunk, batas keras `1.000` kar, tarif terdokumentasi `100 GP/request sukses`, estimasi `K × 100 GP`; biaya aktual dibaca dari header `X-Geraikita-GP-Charged`)
- **Status cache terisolasi:** jumlah entri SHA-256 cache pada `production/.tts-cache/geraikita/geraikita.cache.json` (kunci cache memuat `provider`, `model`, `voice`, `response_format`, `narration_hash`, `chunk_index`, `chunk_sha256` — cache `laura`, `arnold`, voice lama, dan Gemini WAV tidak pernah tercampur)
- **Status saldo GP yang harus diperiksa pengguna:** **JANGAN PERNAH mengklaim estimasi lokal sebagai saldo GP provider terkonfirmasi** — pastikan saldo GP akun GeraiKita mencukupi sebelum menyetujui.
- **Estimasi jalur audio & render:** jalur audio pendukung (`audio_engine` prosedural lokal 21 preset dan/atau `audio_library` `approved`), estimasi render sequential RX 570 (`~N × 8,7 menit`, `max_parallel_renders = 1`, `~3,7 GiB` PNG temp per video di drive `D:`, otomatis dibersihkan pasca `QA_PASSED`).

**Di giliran yang sama**, langsung panggil `ask_question` checkpoint konfirmasi tunggal:

```json
{
  "questions": [
    {
      "question": "Apakah Anda menyetujui pilihan voice-over, estimasi biaya GP GeraiKita, dan eksekusi batch otomatis ini?",
      "options": [
        "(Recommended) Saya sudah memeriksa saldo GP GeraiKita dan menyetujui produksi",
        "Saya ingin membatalkan atau menunda"
      ],
      "is_multi_select": false
    }
  ]
}
```

### Cabang Hasil Klik LANGKAH 4

- **`Saya ingin membatalkan atau menunda`:** **BERHENTI** dengan aman. Jangan membuat batch produksi, jangan mencatat `authorize-tts`, jangan mengirim request TTS, dan jangan merender MP4.
- **`Saya sudah memeriksa saldo GP GeraiKita dan menyetujui produksi`:** **persetujuan tunggal ini berlaku untuk seluruh batch.** Langsung jalankan seluruh eksekusi otomatis di bawah **tanpa** meminta persetujuan kreatif, pilihan voice ulang, atau otorisasi TTS terpisah per episode!

---

## EKSEKUSI OTOMATIS (Tanpa Approval per Episode)

Inisialisasi batch dengan `--voice <laura|arnold>` (menyimpan blok `tts` di `batch_manifest.json` sejak batch dibuat) & catat 1× otorisasi TTS batch:

```powershell
.\.venv-tts\Scripts\python.exe -m pipeline create-batch --spec <batch_spec.json> --voice <laura|arnold> --register-registry --approve-registry
.\.venv-tts\Scripts\python.exe -m pipeline tts-preflight --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline authorize-tts --batch-dir production/batches/<batch_id> --max-live-requests <K>
```

Format metadata `tts` yang dibekukan di `batch_manifest.json`:

```text
{
  "tts": {
    "provider": "geraikita",
    "model": "elevenlabs-tts",
    "voice_name": "Laura",
    "voice_id": "laura"
  }
}
```

Lalu jalankan berurutan tanpa jeda konfirmasi per part:

### PHASE A — BUILD-ALL-FIRST (`PLANNED → BUILDING → BUILT`)
- Simpan 4 dokumen final (`STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`, `EPISODE_OUTLINE.md`) ke `production/batches/{batch_id}/planning/`. *(Opsional: simpan juga `planning/upload_metadata.json` berisi judul utama, 3 alternatif judul, deskripsi unik per episode, 5–8 hashtag, dan URL YouTube bila sudah terpublikasi; jika tidak ada, packager otomatis menyusun metadata unik per episode dari `SCRIPT.md` dengan status `BELUM DIPUBLIKASIKAN`.)*
- Kerjakan **Part 1 sampai Part N satu per satu**: `SCRIPT.md` (termasuk sumber sejarah & pemisahan 4 tanggal bila `history_revisited`), `CHARACTER_BIBLE.md` (konsistensi siluet, ekspresi, kostum & properti periodik), `voice_direction.json` (kanonis v2.0.0, `single_block_single_request`, dinamika narasi sejarah: tegas/tenang/antusias/sedih/misterius tanpa monoton), TTS via `authorize-tts` tunggal + cache SHA-256 + sentinel single-shot, alignment `faster-whisper` (normalisasi angka Indonesia + RMS onset snap, pertahankan `needs_review`), audio pendukung (`audio_library` berlisensi/berizin lebih dahulu lalu `audio_engine` prosedural lokal + `audio_mixing_config.json`; keheningan diperbolehkan sebagai pilihan artistik), `shots.json` (memuat `visual_plate_path`, `depth_plate_path`, `depth_relief`, `camera_move`/`camera_spec`, & `living_history_fx` per adegan) + `SYNC_BEAT_SHEET.md`, timeline SSOT (`timeline.json` + `timeline.ts`), ekspor subtitle *no-box* (`.srt`, karaoke `.vtt`, `subtitle_audit.json`), scene TSX khusus cerita bergaya **`Living History — Animated Worlds`** menggunakan **`LivingHistoryShell` + `LivingHistoryTimelineStage` / `LivingHistoryDepthStage` (`src/lib/livingHistoryWorld.tsx`)** (3D depth-parallax ramah RX 570, kurva kamera `smoothGlide`, atmosfer WebGL hidup, tanpa outline kartun `InkPass` dan tanpa `boxGeometry` primitif; *`editorial25d.tsx` dipertahankan khusus batch legacy*), & registrasi Remotion composition (`register-composition.mjs`).
- **Creative Review Wajib (Sebelum Final Render):** periksa stills & contact sheet untuk memastikan tidak ada scene repetitif/monoton, kamera memiliki motivasi jelas & halus (tanpa gerak patah-patah atau efek berlebih), karakter/kostum/lingkungan konsisten antar-scene, detail visual sesuai periode sejarah & teks/peta/angka akurat, serta performa render stabil pada AMD Ryzen 5 2400G + RX 570. Revisi adegan yang terasa statis atau hanya mengganti latar tanpa perkembangan cerita sebelum masuk Phase C.
- Jalankan `python -m pipeline build-episode` / `build-all --tts-mode live`.
- **Aturan mutlak `BUILD-ALL-FIRST, RENDER-AT-THE-END`:** **DILARANG** merender MP4 di fase ini. **DILARANG** berhenti meminta persetujuan setelah setiap part.

### PHASE B — VALIDATE-ALL (`BUILT → VALIDATED`)
```powershell
npm.cmd --prefix cartoon-short-kit run typecheck
.\.venv-tts\Scripts\python.exe -m pipeline validate-batch --batch-dir production/batches/<batch_id> --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json
```
- Hentikan bila `valid: false` (jangan mulai render jika ada blocker).

### PHASE C — SEQUENTIAL RENDER QUEUE & AUTO QA (`VALIDATED → QUEUED → RENDERING → RENDER_ARTIFACTS_COMPLETE → RENDER_PROCESS_CLEANUP → RENDERED → QA_RUNNING → QA_PASSED`)
```powershell
.\.venv-tts\Scripts\python.exe -m pipeline render-queue --batch-dir production/batches/<batch_id>
# Inspeksi / pemulihan aman status RENDERING basi tanpa render ulang bila MP4+benchmark+frame lengkap:
.\.venv-tts\Scripts\python.exe -m pipeline reconcile-render --batch-dir production/batches/<batch_id>
# Resume bila ada part RENDER_FAILED / QA_FAILED / RECOVERY_REQUIRED atau packaging terhenti:
.\.venv-tts\Scripts\python.exe -m pipeline resume --batch-dir production/batches/<batch_id>
```
- `max_parallel_renders = 1` (terkunci via `.render_queue.lock`) dengan supervisor + inactivity watchdog (`render_heartbeat.json` & `render_supervisor.json`), explicit reusable Chromium cleanup (`render-lifecycle.mjs`), staging `.tmp.mp4` + validasi `ffprobe` sebelum rename atomik ke `FINAL.mp4`.
- Output sumber terpisah per part: `production/batches/{batch_id}/episodes/part_{NN}/out/FINAL.mp4`.
- Auto QA (`pipeline/qa_runner.py`) & cleanup intermediate aman **hanya** setelah `QA_PASSED`. Jika 1 part gagal, catat error, pertahankan intermediate-nya, **jangan** jalankan packaging `SIAP_UPLOAD`, dan lanjut ke part berikutnya secara aman.

### PHASE D — AUTO-PACKAGING `SIAP_UPLOAD` (Otomatis Pasca Semua `QA_PASSED`)
- Dijalankan **otomatis** oleh `render-queue`, `resume`, dan `run-all` segera setelah **seluruh** episode dalam batch berstatus `QA_PASSED` (**tanpa** approval tambahan dan **tanpa** meminta user menjalankan script manual).
- **Aturan penamaan MP4 WAJIB (bernomor urut zero-padded):** `[SEQUENCE]_[EPISODE TITLE].mp4` dengan `padding_width = max(2, digits(total_episodes))` (`01_`..`06_`, `01_`..`10_`, `001_`..`100_`). Urutan **selalu** berasal dari manifest kanonis (`part_number` untuk Multipart Series, `episode_order` untuk Standalone Batch) — **bukan** urutan alfabet atau waktu selesai render. Prefix angka file **tidak** dimasukkan otomatis ke judul YouTube (`JUDUL UTAMA` / `ALTERNATIF JUDUL`).
- **Struktur folder WAJIB (satu batch = tepat satu folder datar):**
  ```text
  SIAP_UPLOAD/
  └── <Nama Folder Batch>/
      ├── 01_<Judul Video 1>.mp4
      ├── 02_<Judul Video 2>.mp4
      └── judul-deskripsi.txt
  ```
  - **Multipart Series (`N > 1`):** `[Judul Series] ([N] Parts)`
  - **Standalone Batch (`N > 1`):** `[Nama Batch] ([N] Videos)`
  - **Single Video (`N = 1`):** `[Judul Video]` (berisi `01_<Judul Video>.mp4` + `judul-deskripsi.txt`)
  - **DILARANG:** membuat subfolder per video, membuat file `.txt` terpisah per video, meletakkan `judul-deskripsi.txt` gabungan di root `SIAP_UPLOAD/`, menggabungkan video menjadi satu MP4, memindahkan/menghapus file sumber, atau me-render/encode ulang.
- Salinan dilakukan dengan mode **COPY ONLY** + verifikasi **SHA-256 identik** antara sumber dan hasil copy; state resume disimpan di `production/batches/{batch_id}/reports/packaging_state.json` (bukan di dalam folder `SIAP_UPLOAD`).
- Untuk re-verifikasi atau resume packaging manual bila terjadi error disk/konflik file:
  ```powershell
  .\.venv-tts\Scripts\python.exe -m pipeline package --batch-dir production/batches/<batch_id>
  .\.venv-tts\Scripts\python.exe -m pipeline verify-package --batch-dir production/batches/<batch_id> --verify-ffprobe
  ```

### TTS Batch Baru — GeraiKita AI (`elevenlabs-tts`, Forward-Only)
- **Proteksi episode historis:** 9 video lama (`batch_20261207_siaran_0112` `ep003`–`ep008` dan `batch_20261207_flannan_1900` `ep009`–`ep011`) beserta `ep001`–`ep002` **terkunci permanen** pada audio Gemini 3.8 Flash TTS yang sudah ada dan tidak pernah diregenerasi atau ditulis ulang.
- **API Key manual:** user menaruh `GERAIKITA_API_KEY` secara manual di `.env` lokal (gitignored). Agent **dilarang** meminta, mencetak, mencatat, atau meng-hardcode API key.
- **Pilihan voice tingkat batch (hanya 2 opsi; TANPA pemetaan kategori otomatis):**
  - `Laura` (`voice_id: "laura"`)
  - `Arnold` (`voice_id: "arnold"`)
  - Seluruh kategori (`forgotten_history`, `history_revisited`, maupun legacy `fiction`, `folklore`, `true_story`) memakai voice batch yang dipilih pengguna di **LANGKAH 3B**. Tidak ada default diam-diam, tidak boleh mencampur voice dalam satu batch, dan `resume` selalu mempertahankan `manifest["tts"]` tanpa bertanya ulang.
- **Timeout default:** `120 detik` (melindungi latensi `arnold` ~61,6 dtk agar tidak memicu false timeout `UNKNOWN_REMOTE_RESULT`).
- **Alur produksi batch baru GeraiKita:** (1) pilih/setujui cerita → (2) pilih jumlah cerita (`1/3/6/9/Custom`) → (3) **pilih voice batch (`Laura` / `Arnold`)** & tampilkan konfirmasi → (4) estimasi chunk (`~925` karakter, batas keras `1.000` karakter) & estimasi biaya (`100 GP/request sukses`, dibedakan dari header `X-Geraikita-GP-Charged`) → (5) **1× otorisasi tingkat batch** → (6) generate MP3 biner mentah (`POST https://ai.geraikita.com/v1/audio/speech`, *hanya* kirim `model`, `voice`, `input`, `response_format: "mp3"`, **dilarang** kirim `speed`/SSML/emosi) dengan cache terisolasi (`production/.tts-cache/geraikita/`) → (7) rakit MP3 ke WAV kanonis via FFmpeg → (8) align subtitle lokal → (9) lanjutkan alur build/validate/render/QA/packaging.
- **Perintah preflight offline (0 API call / 0 GP):**
  ```powershell
  .\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
  .\.venv-tts\Scripts\python.exe -m tts.cli geraikita-gate-status --batch-id <batch_id> --episode-id <ep_id>
  .\.venv-tts\Scripts\python.exe -m tts.cli geraikita-preflight --voice laura --text @<script.txt>
  ```

### PHASE E — FINAL REPORT
```powershell
.\.venv-tts\Scripts\python.exe -m pipeline report --batch-dir production/batches/<batch_id>
```
- Tampilkan status seluruh part, lokasi folder batch di `SIAP_UPLOAD/`, daftar file MP4 + `judul-deskripsi.txt`, hasil verifikasi SHA-256, link clickable setiap `FINAL.mp4`, durasi & spesifikasi video/audio, status QA, render time per part & total, pemakaian TTS vs cache hit, dan error/intervensi. Jangan menyatakan batch selesai & siap upload jika ada part yang belum `QA_PASSED` atau status packaging bukan `COMPLETED`.

---

## Prosedur Operasional Mode 2–8 (Non-Intake — Tanpa Menjalankan Batch Baru)

Saat router mendeteksi salah satu mode berikut, **JANGAN menjalankan LANGKAH 1–4 intake batch baru**.

### Mode 2 — `existing_episode_revision` (Revisi Episode Existing)
1. **Identifikasi Target & Backup Pre-Revisi:** baca `batch_manifest.json` & `episode_config.json` target; buat snapshot backup ke `production/backups/<batch_id>_pre_revision/` sebelum mengedit file apa pun.
2. **Kunci Audio Reuse (Default `0 GP / 0 TTS`):** catat SHA-256 pra-revisi untuk `narration_raw.wav`, `narration_master.wav`, `final_mix.wav`, `subtitles/words.json`, `words.ts`, dan `geraikita.cache.json`. Jangan regenerasi TTS kecuali user secara eksplisit meminta ubah naskah suara & menyetujui biaya GP baru (tetap dilarang pada episode historis `ep001`–`ep011`).
3. **Terapkan Revisi Terisolasi:** batasi perubahan hanya pada folder source episode target (`cartoon-short-kit/src/videos/<batch_id>/...`), subtitle (`export:episode-subs`), atau mix audio (`python -m audio_engine mix ...`) tanpa merusak batch lain atau shared engine.
4. **Verifikasi Visual & Teknis:** jalankan `typecheck`, `test:unit`, `stills:episode` (`--scale 0.5`), buat contact sheet (`make-contact-sheet.py`), **inspeksi screenshot secara visual**, lalu lanjutkan ke **Mode 6 (`re_render`)** → **Mode 5 (`quality_audit`)** → **Mode 7 (`packaging`)** bila revisi memengaruhi MP4 final.

### Mode 3 — `full_visual_rebuild` (Bangun Ulang Visual Menyeluruh dari Source Terbaru)
1. **Backup & Kunci Aset Audio/Timeline:** backup batch target ke `production/backups/<batch_id>_pre_visual_rebuild/` dan catat SHA-256 seluruh file audio + alignment (`narration_raw.wav`, `narration_master.wav`, `final_mix.wav`, `words.json`, `words.ts`, `geraikita.cache.json`). **0 request TTS baru / 0 GP** bila audio dipertahankan.
2. **Bangun Ulang Scene & Aset dari Source Terbaru:** perbarui karakter, tekstur/bukti, stage 3D/2.5D, layer `NOINK` sinkron, dan pasang `<CameraSync>` sebagai anak pertama `<ThreeCanvas>` **sebelum** `<EditorialPostStack>` dengan kurva kamera kontinu (`smoothGlide`, tanpa cut-lag/whip-pan/camera shake agresif).
3. **Look-Check Bertahap + Inspeksi Visual:** jalankan `typecheck`, `test:unit`, `stills:episode` di seluruh shot kritis + contact sheet, dan verifikasi visual langsung untuk anatomi karakter, clipping, keterbacaan teks/subtitle no-box, dan kebersihan `InkPass`.
4. **Render Segar (0% Reuse Frame Lama):** kosongkan direktori PNG sementara revisi, pastikan webpack bundle baru (`reused_serve_url: false`), render seluruh frame ulang (`render:episode` atau `render-queue`, `max_parallel_renders = 1`), lalu jalankan Auto QA + Motion/Cut-Lag QA + verifikasi SHA-256 audio identik pra vs pasca rebuild.
5. **Packaging & Laporan Jujur:** kemas hasil ke `SIAP_UPLOAD/` (COPY ONLY + SHA-256) dan bedakan status `TECHNICAL_AND_VISUAL_QA_PASSED` vs `COMPLETED_VERIFIED` (human playback sign-off).

### Mode 4 — `resume_production` (Lanjutkan Produksi Terhenti)
1. **Inspeksi Status & Pemulihan Stale Render (Read-Only dulu):**
   ```powershell
   .\.venv-tts\Scripts\python.exe -m pipeline status --batch-dir production/batches/<batch_id>
   .\.venv-tts\Scripts\python.exe -m pipeline reconcile-render --batch-dir production/batches/<batch_id>
   ```
   Bila ada episode `RENDERING` basi dengan artefak lengkap, terapkan `--apply` tanpa render ulang sia-sia.
2. **Pertahankan Voice Terkunci:** baca `manifest["tts"]` — **jangan tanyakan ulang voice** dan tolak penggantian voice. Untuk batch legacy Gemini (`ep001`–`ep011`), jangan pernah menetapkan metadata voice GeraiKita.
3. **Lanjutkan Tahap yang Tertunda:**
   - Jika masih ada episode belum `BUILT`: `build-all --batch-dir ... --tts-mode skip_if_present` *(atau `--tts-mode live` hanya bila `authorize-tts` batch sudah sah)* → `validate-batch`.
   - Jika sudah `VALIDATED` / `RENDER_FAILED` / `QA_FAILED` / packaging tertunda: `.\.venv-tts\Scripts\python.exe -m pipeline resume --batch-dir production/batches/<batch_id>`.

### Mode 5 — `quality_audit` (Audit Kualitas Menyeluruh — 0 TTS / 0 Full Render)
Jalankan rangkaian pemeriksaan sesuai ruang lingkup yang diminta:
```powershell
npm.cmd --prefix cartoon-short-kit run typecheck
npm.cmd --prefix cartoon-short-kit run test:unit
.\.venv-tts\Scripts\python.exe scripts/validate-skills.py
.\.venv-tts\Scripts\python.exe -m audio_library verify-integrity
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
.\.venv-tts\Scripts\python.exe -m pipeline validate-batch --batch-dir production/batches/<batch_id> --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json
.\.venv-tts\Scripts\python.exe -m pipeline qa-episode --config <episode_config.json>
.\.venv-tts\Scripts\python.exe -m pipeline verify-manifest --file <ASSET_MANIFEST.json>
.\.venv-tts\Scripts\python.exe -m pipeline verify-package --batch-dir production/batches/<batch_id> --verify-ffprobe
```
Untuk audit visual/subtitle stills: gunakan `stills:smoke`, `stills:subtitles -- 64 0.5 twilight`, atau `stills:episode -- --config <episode_config.json>` + `make-contact-sheet.py` lalu **wajib periksa gambar secara visual**.

### Mode 6 — `re_render` (Render Ulang Sesuai Ruang Lingkup Revisi)
1. **Validasi Pra-Render:** jalankan `typecheck` & `validate-batch` (pastikan `valid: true`, 0 TTS regeneration bila audio tidak berubah).
2. **Render Sequential (`max_parallel_renders = 1`):**
   - **1 Episode spesifik:** `npm.cmd --prefix cartoon-short-kit run render:episode -- --config <episode_config.json>` lalu `python -m pipeline qa-episode --config <episode_config.json>`.
   - **Batch / multi-part:** `.\.venv-tts\Scripts\python.exe -m pipeline render-queue --batch-dir production/batches/<batch_id>` *(atau `resume` untuk hanya episode yang belum `QA_PASSED`)*.
3. **Cleanup Aman:** jalankan `python -m pipeline cleanup --batch-dir ... --dry-run` sebelum menghapus PNG sementara; hanya bersihkan episode berstatus `QA_PASSED` saat tidak ada proses render aktif.

### Mode 7 — `packaging` (Paket Upload `SIAP_UPLOAD`)
```powershell
.\.venv-tts\Scripts\python.exe -m pipeline package --batch-dir production/batches/<batch_id> [--verify-ffprobe] [--update-metadata-txt]
.\.venv-tts\Scripts\python.exe -m pipeline verify-package --batch-dir production/batches/<batch_id> --verify-ffprobe
```
- Wajib seluruh episode berstatus `QA_PASSED`, mode **COPY ONLY** dengan SHA-256 identik, penamaan `[SEQUENCE]_[EPISODE TITLE].mp4`, 1 folder datar per batch, tepat 1 `judul-deskripsi.txt`, tanpa encode ulang.

### Mode 8 — `production_reporting` (Laporan Produksi)
```powershell
.\.venv-tts\Scripts\python.exe -m pipeline status --batch-dir production/batches/<batch_id>
.\.venv-tts\Scripts\python.exe -m pipeline report --batch-dir production/batches/<batch_id>
```
- Menghasilkan `reports/batch_qa_report.json` dan `reports/FINAL_BATCH_REPORT.md` serta ringkasan eksekutif jujur (status per part, link clickable `FINAL.mp4` & folder `SIAP_UPLOAD/`, verifikasi SHA-256, durasi, pemakaian GP/cache hit, serta pembedaan tegas antara Auto/Visual QA vs Manual Playback Sign-Off).

---

## Standar Engine, Subtitle, Hardware & Runbook Teknis Studio (Terintegrasi)

Seluruh standar teknis di bawah ini terintegrasi langsung di dalam `/buat-short` *(referensi mendalam juga tersedia di [.agents/skills/buat-short/references/STUDIO_ENGINE_RUNBOOK.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/references/STUDIO_ENGINE_RUNBOOK.md))*.

### 1. Override Wajib Studio atas `cartoon-3d-short` Upstream

| Aspek | Upstream (`cartoon-3d-short`) | Studio `/buat-short` (`bahan.md` — WAJIB) |
| :--- | :--- | :--- |
| Bahasa | English only | **Bahasa Indonesia** utama |
| Subtitle | No captions/labels | **Dynamic karaoke word-by-word, NO background box**, 6 preset A–F |
| Narator | Steady English tone | **Single narrator (`narrator_main`), POV orang ketiga**, adaptive direction (`voice_direction.json`) |
| Audio Mix | Music `+3 dB`, SFX `-6 dB` | **BGM uji awal `18–22 dB` di bawah narasi** + ducking (jangan `-6 dB` default) |
| Resolusi Default | 2K (`1440×2560`) wajib | **`1080×1920` @ 30 FPS H.264** (`1440×2560` hanya opsional pasca-benchmark) |
| DOF / Blur | Aktif ~1/3 durasi | **Nonaktif default** pada subjek utama, teks, plakat, & subtitle |
| Intermediate Frame | JPEG stills | **Lossless PNG** untuk mencegah kompresi lossy berulang |
| Audio Source | `voice.mp3` / `voice.wav` | `narration_raw.wav` / `narration_master.wav` / `final_mix.wav` (lossless WAV, tanpa time/pitch shift) |

### 2. Arsitektur Subtitle Dinamis No-Box (`cartoon-short-kit/src/subtitles/`)
- **Aturan Mutlak No-Box:** `subtitle.types.ts` mengunci `background: "none"` dan `subtitle.config.ts` menjalankan `assertNoSubtitleBackground()`. Dilarang memasang background solid, semi-transparan, caption box, pill, panel, atau strip.
- **Preset & Palet:** 6 preset wajib (`PRESET_A`..`PRESET_F`, default `PRESET_A` Kinetic Minimal) di `subtitle.presets.ts` + 7 palet genre WCAG (`horror`, `supernatural`, `mystery`, `documentary`, `fantasy`, `emotional`, `action`) di `subtitle.palettes.ts`.
- **Render & Layout Deterministik:** `DynamicSubtitle.tsx` (`paintOrder: "stroke fill"`, `#000000` outer stroke sebelum fill, drop shadow halus, tanpa `Math.random()` per frame), `subtitle.layout.ts` (maks 2 baris, safe-zone `1080×1920`: kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`), `subtitle.export.ts` (`.srt` & karaoke `.vtt`).
- **Ganti preset tanpa rebuild animasi** via `inputProps`: `{ "preset": "PRESET_B", "themeGenre": "supernatural", "themeAccentVariant": 1, "subtitleEnabled": true }`.

### 3. Perintah Aktual Engine, Audio & Preview (Windows PowerShell)
Selalu gunakan `npm.cmd`, `npx.cmd`, dan `.\.venv-tts\Scripts\python.exe`.
```powershell
# Engine checks, preview stills & Remotion Studio
npm.cmd --prefix cartoon-short-kit run typecheck
npm.cmd --prefix cartoon-short-kit run test:unit
npm.cmd --prefix cartoon-short-kit run export:subtitles
npm.cmd --prefix cartoon-short-kit run stills:smoke
npm.cmd --prefix cartoon-short-kit run stills:subtitles -- 64 0.5 twilight
.\.venv-tts\Scripts\python.exe cartoon-short-kit/scripts/make-contact-sheet.py
npm.cmd --prefix cartoon-short-kit run studio

# Generic episode Remotion scripts
npm.cmd --prefix cartoon-short-kit run export:episode-subs -- --words <words.json> --out-dir <dir> --shots <shots.json>
npm.cmd --prefix cartoon-short-kit run register:episode -- list
npm.cmd --prefix cartoon-short-kit run stills:episode -- --config <episode_config.json>
npm.cmd --prefix cartoon-short-kit run render:episode -- --config <episode_config.json>

# Audio library (offline license gate) & Procedural DSP mixer
.\.venv-tts\Scripts\python.exe -m audio_library status
.\.venv-tts\Scripts\python.exe -m audio_library verify-integrity
.\.venv-tts\Scripts\python.exe -m audio_library search --mood ominous --intensity high
.\.venv-tts\Scripts\python.exe -m audio_engine list-presets
.\.venv-tts\Scripts\python.exe -m audio_engine mix --episode-dir <dir> --cue-sheet <cs.json> --narration-raw <wav> --out <mix.wav>

# Voice direction & env check (offline)
.\.venv-tts\Scripts\python.exe -m tts.cli validate-voice-direction --file <voice_direction.json>
node cartoon-short-kit/scripts/env-loader.mjs --check GERAIKITA_API_KEY
.\.venv-tts\Scripts\python.exe scripts/validate-skills.py
```
- **Proteksi disk `C:`:** arahkan `TEMP`/`TMP` ke `cartoon-short-kit/.remotion-tmp` (di drive `D:`) pada setiap render manual.

### 4. Optimasi Hardware & Gotcha Teknis (AMD Ryzen 5 2400G · 16 GB RAM · RX 570 4 GB)
- Jangan berasumsi NVIDIA CUDA tersedia; gunakan `--gl angle` (AMD Radeon RX 570 Direct3D11 hardware WebGL 2.0, lebih cepat & bersih dibanding `swangle`).
- **Wajib untuk `@react-three/postprocessing@3.2+` + `@remotion/three@4.x`:** selalu pasang `usePostComposerSync(composerRef, minPasses)` (`src/lib/postSync.ts`) dan `preserveDrawingBuffer: true` pada `gl` prop `<ThreeCanvas>` agar Frame 0 / `renderStill` tidak kosong.
- **Anti Cut-Lag Kamera:** pasang `<CameraSync>` sebelum `<EditorialPostStack>` (`useLayoutEffect` / sinkron) dan gunakan kurva kamera halus (`smoothGlide`) untuk mencegah 1–2 frame camera ping-pong pada `concurrency: 2`.
- Gunakan `--scale 0.5` (`540×960`) untuk look-check stills, `concurrency: 2`, `chunk_size: 500`, `max_parallel_renders = 1`, dan metode chunked PNG + system FFmpeg muxing.

### 5. Panduan Kondisional PHASE 2 (Style Research — Hanya Saat Diminta User)
1. User menaruh video referensi pribadi di `references/`.
2. Gunakan analisis **lokal** secara default (jangan upload ke cloud tanpa izin).
3. Kombinasikan `watch` (lokal via `ffmpeg`), `rea-video` (terisolasi di `.venv-rea`), dan `shot-director`.
4. Gunakan sampling frame **adaptif** (rapat di batas shot, gerak kamera, aksi, cahaya, reveal) lalu perbarui breakdown per video + `references/STYLE_BLUEPRINT.md` + contact sheet.

---

## Helper State Machine, Router 8 Mode & Validasi Schema Offline

Modul pendamping [.agents/skills/buat-short/scripts/ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py) mendefinisikan router 8 mode kerja (`detect_work_mode`, `build_mode_action_plan`), payload kanonis `ask_question`, parser jawaban awal anti-pertanyaan-ulang, validator angka `Custom` (`1–9`), dan formatter ringkasan biaya GP lokal yang mematuhi disclaimer non-provider.

```powershell
.\.venv-tts\Scripts\python.exe .agents/skills/buat-short/scripts/ux_flow.py --validate-schemas
.\.venv-tts\Scripts\python.exe .agents/skills/buat-short/scripts/ux_flow.py --simulate-all-modes
.\.venv-tts\Scripts\python.exe .agents/skills/buat-short/scripts/ux_flow.py --route "/buat-short revisi visual ep012 gunakan ulang audio"
```

> **Fallback darurat (hanya bila tool `ask_question` gagal/tidak tersedia di runtime):** cetak tepat 1 pertanyaan dari langkah aktif dengan pilihan bernomor singkat dan berhenti menunggu jawaban user — jangan tampilkan langkah berikutnya sekaligus.
