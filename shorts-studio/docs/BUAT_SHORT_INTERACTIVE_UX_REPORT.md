# `/buat-short` Interactive UX Correction Report
## Native Click-Based Workflow (`ask_question`)

- **Tanggal:** `2026-12-07` (`WIB` / `UTC+7`)
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Cakupan:** Hanya UX & integrasi skill `/buat-short` — **tidak ada perubahan** pada `pipeline/`, `tts/`, `audio_engine/`, `cartoon-short-kit/`, `scripts/content_registry.py`, Episode 001, Episode 002, `production/content_registry.json`, `.tts-quota-log.json`, maupun `vo.cache.json`.
- **Mode Verifikasi:** 100% simulasi offline (`0` live Gemini TTS request, `0` render MP4, `0` batch produksi dibuat).

---

## 1. Schema Aktual Tool Native `ask_question`

Diverifikasi langsung dari deklarasi runtime Antigravity:

- **Nama tool:** `ask_question`
- **Parameter top-level:** hanya `questions` (`array`, wajib)
- **Parameter tiap item `questions[]`:**
  - `question` (`string`, wajib — tanpa frasa *"select all that apply"*)
  - `options` (`string[]`, wajib — tanpa nomor & tanpa opsi `"Other"` buatan karena UI menambahkan keduanya otomatis; opsi rekomendasi diletakkan pertama berawalan `(Recommended)`)
  - `is_multi_select` (`boolean`, opsional — selalu `false` untuk pilihan tunggal)
- **Keterbatasan faktual schema (jujur):** `ask_question` **tidak** memiliki field dedicated text/number widget (`type`, `placeholder`, `free_text`, `min`, `max`, `default`, `header` tidak ada dan **tidak** dikarang). Input teks murni (ide cerita sendiri, catatan revisi, angka `Custom` `1–9`) diminta lewat **1 kalimat singkat di chat** *(atau langsung diproses bila user mengetikkannya melalui kolom `Other` bawaan UI / pesan awal `/buat-short`)*.

---

## 2. Alur Interaksi 4 Langkah Berbasis Klik

| Langkah | Mekanisme UI | Opsi Klik / Input | Guardrail Utama |
| :--- | :--- | :--- | :--- |
| **PRA-LANGKAH** | Diam-diam (otomatis) | Auto-load bible, config, `tts.cli check`, `audio_library status`, EP001 (*read-only*), `content_registry.json`, & parse pesan awal user | Tidak mencetak daftar pilihan Markdown; melewati pertanyaan yang sudah dijawab di pesan awal |
| **LANGKAH 1A — Mulai cerita** | `ask_question` (1 grup) | `(Recommended) Saya punya ide cerita sendiri` · `Rekomendasikan ide cerita untuk saya` | Mendukung ketik ide langsung lewat `Other` bawaan UI |
| **LANGKAH 1B — Cabang** | Teks (ide sendiri) / `ask_question` (rekomendasi) | Niche: `(Recommended) Horor & Misteri Psikologis` · `Urban Legend & Folklore` · `Kisah Nyata Misterius` | Tanpa coding, tanpa buat batch, tanpa panggil TTS |
| **LANGKAH 2 — Persetujuan cerita** | `ask_question` (1 grup) | `(Recommended) Setujui cerita` · `Revisi cerita` · `Ganti cerita` | Menampilkan outline **seluruh part** jika multipart; **dilarang** membuat batch sebelum klik `Setujui cerita`; revisi/ganti tetap menyimpan jawaban sebelumnya |
| **LANGKAH 3 — Pilihan batch** | `ask_question` (1 panggilan, hanya field kosong) | Jumlah: `1 video`, `3 video`, `6 video`, `9 video`, `Custom` *(input bulat `1–9`)* · Jenis: `Multipart Series`, `Standalone Batch` | Otomatis dilewati bila user sudah menyebut `"6 part"` / `"3 part"` / `"1 video"`; `1 video` otomatis `standalone`; outline 1 part diekspansi ke `N` part bila memilih multipart |
| **LANGKAH 4 — Konfirmasi produksi** | Ringkasan + `ask_question` (1× untuk seluruh batch) | `(Recommended) Saya sudah memeriksa dashboard kuota dan menyetujui produksi` · `Saya ingin membatalkan atau menunda` | Memuat 7 butir wajib (judul, jumlah, jenis, durasi target, kebutuhan TTS, status cache & ledger lokal terpisah `succeeded`/`failed`/`reserved`, URL `https://aistudio.google.com/rate-limit`). **Secara eksplisit menyatakan ledger lokal BUKAN kuota provider terkonfirmasi.** |
| **EKSEKUSI OTOMATIS** | Tanpa interaksi per episode | `BUILD_ALL_FIRST → VALIDATE_ALL → SEQUENTIAL_RENDER_QUEUE → AUTO_QA → FINAL_REPORT` | `max_parallel_renders = 1`; 0 approval kreatif & 0 otorisasi TTS terpisah per part |

---

## 3. File yang Dibuat & Diubah

| Status | File | Keterangan |
| :---: | :--- | :--- |
| **Diubah** | [.agents/skills/buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md) | Diperbarui ke alur klik native `ask_question` dengan payload JSON eksak untuk LANGKAH 1–4, larangan duplikasi daftar teks Markdown, aturan anti-pertanyaan-ulang, & disclaimer kuota non-provider. |
| **Baru** | [.agents/skills/buat-short/scripts/ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py) | Validator schema `ask_question` ketat, parser prompt awal (`"6 part"`, niche, jenis), validator `Custom` (`1–9`), formatter ringkasan Step 4, & state machine `BuatShortUXSession`. |
| **Baru** | [tests/test_buat_short_interactive_ux.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_buat_short_interactive_ux.py) | Suite simulasi offline 13 test case mencakup seluruh 8 alur uji + validasi semua blok JSON di `SKILL.md`. |
| **Diubah** | [tests/test_batch_production_system.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_batch_production_system.py) | Penyelarasan nama heading `## LANGKAH 1..4` pada `test_1_buat_short_skill_workflow_and_yaml_valid` saja. |
| **Baru** | [docs/BUAT_SHORT_INTERACTIVE_UX_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/BUAT_SHORT_INTERACTIVE_UX_REPORT.md) | Laporan singkat ini. |

*(Modul produksi `pipeline/`, `tts/`, `audio_engine/`, `cartoon-short-kit/`, dan `scripts/content_registry.py` 0 perubahan.)*

---

## 4. Hasil Pengujian Simulasi Offline

| Pengujian | Status | Ringkasan Bukti |
| :--- | :---: | :--- |
| Validasi seluruh blok ` ```json ` di `SKILL.md` (`test_ux_0`) | **PASS** | 6 blok JSON `ask_question` valid tanpa field karangan, tanpa nomor, tanpa `"Other"` buatan, `(Recommended)` di indeks 0; menolak payload cacat |
| 1. Pilih ide sendiri (`test_ux_1`) | **PASS** | Klik `Saya punya ide cerita sendiri` → 1 prompt teks; input kosong ditolak; mengetik langsung di kolom `Other` UI juga terparsing (`3 part`, niche, multipart) |
| 2. Pilih rekomendasi (`test_ux_2`) | **PASS** | Klik `Rekomendasikan ide cerita untuk saya` → `ask_question` 3 niche utama (semua 3 cabang teruji) |
| 3. Setujui konsep (`test_ux_3`) | **PASS** | `can_create_batch() == False` dan `can_dispatch_tts() == False` sebelum approval & konfirmasi Step 4 |
| 4. Minta revisi & ganti cerita (`test_ux_4`) | **PASS** | `Revisi cerita` → prompt teks; `Ganti cerita` mencatat `rejected_titles`; `niche`, `video_count`, & `batch_type` tetap tersimpan tanpa ditanya ulang |
| 5. Pilih `1`, `3`, `6`, `9`, & `Custom` (`test_ux_5a/5b`) | **PASS** | Seluruh preset `1/3/6/9` lulus; `Custom` menerima `1–9` dan menolak `""`, `"0"`, `"-1"`, `"10"`, `"2.5"`, `"abc"`, `bool`; `Custom "1"` otomatis `standalone` |
| 6. Pilih multipart (`test_ux_6`) | **PASS** | `Multipart Series` terdeteksi; outline 1 part memicu ekspansi ke `6` part lalu lanjut ke LANGKAH 4 tanpa tanya ulang batch |
| 7. Anti-pertanyaan-ulang (`test_ux_7`) | **PASS** | Prompt awal `"/buat-short buatkan horor 6 part tentang..."` hanya menanyakan `LANGKAH 2` & `LANGKAH 4`; prefill parsial hanya menanyakan 1 field yang kosong |
| 8. Konfirmasi 1× & nol approval per episode (`test_ux_8`) | **PASS** | Disclaimer `is_confirmed_provider_quota == False` + URL AI Studio terverifikasi; setelah konfirmasi → `auto_execute` (`per_episode_approval_required == False`, `per_episode_tts_auth_required == False`); tombol batal menghentikan tanpa izin batch/TTS |
| Regresi `test_1` & `test_6` (`test_batch_production_system.py`) | **PASS** | **15/15** test terpilih lulus (`1.58 s`) |
| `ux_flow.py --validate-schemas` | **PASS** | **8/8** payload kanonis valid (`EXIT 0`) |
| `scripts/validate-skills.py` | **PASS** | **19/19** skill valid, `0` error (`EXIT 0`) |
| Integritas baseline SHA-256 (EP001, EP002, registry, quota log, `vo.cache.json`) | **PASS** | **130/130** file cocok exact; `production/batches/` tidak dibuat |

---

## 5. Catatan Evaluasi

- Pengujian menggunakan simulasi offline deterministik terhadap state machine & payload JSON `ask_question`. Uji klik UI visual nyata akan langsung terlihat saat Anda memanggil `/buat-short` pada sesi produksi berikutnya.
- Arsitektur produksi batch tetap utuh dan siap digunakan kapan pun Anda memutuskan memulai produksi.
