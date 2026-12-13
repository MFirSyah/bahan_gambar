---
description: Workspace & AI collaboration rules for Antigravity 3D Shorts Studio (Indonesian Episodic Animated Shorts, Living History — Animated Worlds, Remotion + Three.js + React Three Fiber).
---

# AGENTS.md — Antigravity 3D Shorts Studio

Instruksi kerja aktif untuk **Google Antigravity** (executor) dan standar kolaborasi bersama **ChatGPT** (reasoning/reviewer) serta **Pemilik Proyek** melalui GitHub (`MFirSyah/bahan_gambar`, folder `shorts-studio/`).

---

## 0. Aturan Wajib Kolaborasi AI & Pemeliharaan Repository

Setiap sesi kerja **WAJIB** mematuhi aturan berikut tanpa pengecualian:

1. **Selalu membaca [`docs/CURRENT_STATE.md`](docs/CURRENT_STATE.md) sebelum mengerjakan tugas** agar memahami kondisi proyek aktual, batch yang sedang berjalan, bug diketahui, dan status pengujian terakhir.
2. **Selalu membaca [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) dan [`docs/DECISIONS.md`](docs/DECISIONS.md) sebelum mengubah arsitektur**, kontrak data, atau alur pipeline.
3. **Tidak melakukan refactoring tanpa kebutuhan yang jelas** atau instruksi eksplisit.
4. **Tidak menghapus fitur, script, atau kompatibilitas yang sudah berjalan** tanpa alasan kuat dan persetujuan pemilik proyek.
5. **Mempertahankan kompatibilitas sistem** (termasuk backward compatibility batch legacy `ep001`–`ep011`, niche legacy, dan command legacy `/cartoon-3d-short`).
6. **Mengutamakan pengujian nyata daripada asumsi** — verifikasi perubahan lewat `pytest`, `npm.cmd run typecheck`, `npm.cmd run test:unit`, `scripts/validate-skills.py`, dan `ffprobe`/inspeksi visual sebelum melaporkan selesai.
7. **Memperbarui dokumentasi ketika ada perubahan penting** (`docs/CURRENT_STATE.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DECISIONS.md`, `CHANGELOG.md`, `README.md`).
8. **Mencatat setiap perubahan schema dan migration** (`production/templates/*.schema.json`, `batch_manifest.json`, `docs/*_config.json`, `content_registry.json`) secara eksplisit di `docs/DECISIONS.md` dan `CHANGELOG.md`.
9. **Tidak pernah memasukkan credential, API key, token, `.env`, cache TTS, atau file hasil produksi besar ke repository.** Selalu lakukan secret scanning sebelum commit/push.
10. **Tidak membuat perubahan di luar ruang lingkup tugas** — fokus pada task yang diminta, dan gunakan branch terpisah + Pull Request untuk sinkronisasi ke `main`.

---

## 1. Prioritas Instruksi

Jika terjadi konflik antar dokumen/skill, ikuti urutan prioritas ini:
1. **Execution Control & instruksi eksplisit user** (termasuk `PANDUAN_PEMBARUAN_GAYA_ANIMASI_DAN_NICHE.md` & referensi visual `referensi_design_animasi_baru.png`).
2. **Aturan proyek ini & `bahan.md` bagian 3 (Project-Specific Requirements)**.
3. **Workflow studio terpadu** (`.agents/skills/buat-short/SKILL.md` beserta referensi internal `.agents/skills/buat-short/references/STUDIO_ENGINE_RUNBOOK.md`).
4. **Dokumentasi repository/skill upstream** (menyesuaikan versi dependency yang benar-benar terpasang).

> **Override penting atas `cartoon-3d-short` upstream:** `/cartoon-3d-short` dipertahankan secara permanen sebagai command legacy mandiri dan tidak diubah. Untuk produksi studio Bahasa Indonesia via `/buat-short`: **Bahasa Indonesia wajib sebagai bahasa utama**, **subtitle karaoke word-by-word tanpa background aktif secara default**, **BGM terkalibrasi jelas di bawah narasi dengan ducking & vocal pocket EQ** (lihat `docs/audio_mixing_config.json`), dan **default export `1080 × 1920 @ 30 FPS H.264`**.

---

## 2. Identitas Channel, Arah Visual & Niche Utama

- **Bahasa utama:** Bahasa Indonesia.
- **Arah visual aktif:** **`Living History — Animated Worlds`** (mengacu pada `referensi_design_animasi_baru.png` dan 4 preview still di root repository sebagai pedoman artistik, bukan aset salinan mentah) — karakter stylized 3D/2.5D yang ekspresif, lingkungan sejarah organik & kaya detail berlapis (`FG/MG/BG`), dunia yang terasa dihuni aktivitas periodenya, pencahayaan natural-sinematik sesuai era/cuaca/suasana, pergerakan kamera halus bermotivasi, transisi & efek secukupnya.
- **Niche utama launcher `/buat-short` (Sejarah yang Jarang Diberitakan):**
  1. **Forgotten History** (`forgotten_history`) — kerajaan, peradaban, kota, komunitas, tokoh kurang dikenal, peristiwa terlupakan, artefak/prasasti/kapal kuno, dan kisah kehidupan sehari-hari masa lalu yang jarang dibahas.
  2. **History Revisited** (`history_revisited`) — kisah sejarah lama yang ditinjau kembali karena adanya penelitian, temuan arkeologi, arsip, atau informasi terbaru *(wajib memisahkan secara tegas: tanggal peristiwa sejarah, tanggal penemuan/penggalian, tanggal publikasi penelitian, dan tanggal berita/pembaruan)*.
- **Kompatibilitas batch legacy:** Niche historis proyek sebelumnya (`Horor & Misteri Psikologis` / `fiction`, `Urban Legend & Folklore` / `folklore`, `Kisah Nyata Misterius` / `true_story`) tetap didukung di registry/pipeline untuk revisi, resume, QA, dan packaging episode lama tanpa merusak data historis.
- **Standar riset & akurasi sejarah:** Prioritaskan sumber primer (prasasti, arsip, catatan sezaman, artefak) → publikasi ilmiah/arkeologi → museum/universitas/arsip nasional → media/institusi kredibel. Setiap klaim penting wajib bersumber, pisahkan fakta vs interpretasi/teori, dilarang mengarang detail sejarah atau mencampur periode berbeda, dan tandai visual rekonstruksi sebagai ilustrasi rekonstruksi.
- **Dua lapisan visual:** Channel Visual Bible (`docs/CHANNEL_VISUAL_BIBLE.md`) > Story Style Blueprint (`references/STYLE_BLUEPRINT.md`).

---

## 3. Spesifikasi Output & Engine

- **Engine:** `cartoon-short-kit/` (Remotion `4.0.548` + Three.js `0.179.0` + React Three Fiber `^9.7.0` + postprocessing).
- **Default video:** `1080 × 1920` (9:16), `30 FPS`, durasi maks `90 detik` (target awal `60–80 detik`), `MP4` H.264 (`libx264`, CRF 20, `yuv420p`, BT.709, `+faststart`), intermediate frame lossless (`PNG`).
- **PowerShell Windows:** Gunakan `npm.cmd` dan `npx.cmd` jika ExecutionPolicy memblokir `.ps1`.
- **Remotion temp dir:** Selalu arahkan `REMOTION_TMP` (atau `TEMP`/`TMP`) ke drive `D:` (`cartoon-short-kit/.remotion-tmp`) agar partisi `C:` tidak penuh oleh salinan webpack bundle.
- **Jangan mengarang script npm.** Periksa `cartoon-short-kit/package.json` sebelum menjalankan perintah.

---

## 4. Sistem Suara: Single Narrator (GeraiKita Forward-Only & Proteksi Legacy Gemini)

- **Satu narator untuk seluruh video (default).** POV **orang ketiga**.
- **Provider aktif batch baru (forward-only):** **GeraiKita AI (`elevenlabs-tts`)** melalui `.env` (`GERAIKITA_API_KEY`) dengan pilihan voice tingkat batch secara eksplisit (**hanya `Laura` (`laura`) atau `Arnold` (`arnold`)**, tanpa default diam-diam dan tanpa pemetaan otomatis kategori→suara).
- **Proteksi episode historis:** `ep001`–`ep002` serta 9 episode legacy (`batch_20261207_siaran_0112` `ep003`–`ep008` dan `batch_20261207_flannan_1900` `ep009`–`ep011`) **terkunci permanen** pada audio Gemini 3.8 Flash TTS yang sudah ada — dilarang diregenerasi atau ditimpa.
- **Target batch:** Maksimal 9 Shorts per batch (`1 / 3 / 6 / 9 / custom 1–9`). Jangan mencampur voice dalam satu batch yang sama.
- **Narration-first & Audio Reuse:** Audio narasi final (`narration_raw.wav` / `narration_master.wav` / `final_mix.wav`) adalah sumber waktu absolut. **Dilarang** mempercepat, memperlambat, pitch-shift, mengubah durasi source narration, atau meregenerasi TTS saat revisi visual/rebuild/re-render dengan penggunaan ulang audio existing.
- **Cache & otorisasi:** Cache SHA-256 terisolasi (`production/.tts-cache/geraikita/`) dan ledger lokal berada di path `.gitignore`. Jangan mengirim request TTS berbayar/GP tanpa persetujuan cerita, pilihan voice batch, dan konfirmasi produksi tunggal.

---

## 5. Sinkronisasi Frame & Word-Level Alignment

- Gunakan satu fungsi terpusat untuk konversi waktu absolut ke frame:
  `frameAt(seconds, fps = 30) = Math.round(seconds * fps)` (`cartoon-short-kit/src/lib/timing.ts`).
- Hitung setiap event dari **timestamp absolut**, bukan menjumlahkan durasi shot (mencegah cumulative drift).
- **Dilarang** menebak timing kata dengan membagi rata durasi kalimat atau jumlah suku kata. Tandai status/confidence alignment di `words.json` dan verifikasi segmen meragukan.
- Sebelum coding scene atau full render episode, buat `work/SYNC_BEAT_SHEET.md` yang memetakan 6 kanal (Audio, Transisi, Visual/Bukti, Kamera, Acting, Teks Layar) terhadap satu timeline absolut.

---

## 6. Subtitle Dinamis — Aturan Mutlak No-Box

- **DILARANG** memakai background solid, semi-transparan, caption box, pill/rounded container, panel, strip lebar, atau text background block di belakang subtitle.
- Gunakan teks melayang langsung di atas video dengan outer stroke `#000000` (`paintOrder: "stroke fill"`) dan drop shadow halus.
- Wajib mendukung **6 preset (A–F)** di `cartoon-short-kit/src/subtitles/subtitle.presets.ts` dan palet warna berbasis genre (`subtitle.palettes.ts`), default **Preset A — Kinetic Minimal** (atau **Preset D** untuk dokumenter/sejarah).
- Animasi harus **deterministik** (`Math.random()` per frame dilarang). Default maksimal **2 baris**, posisi default **lower-middle**.
- Safe-zone baseline pada `1080 × 1920`: kiri/kanan `>= 84 px`, atas `>= 200 px`, bawah `>= 360 px`.

---

## 7. Kualitas Visual, Audio Mix & Approval Gate

- **DOF/blur dinonaktifkan secara default** pada subjek utama, teks, plakat, dan subtitle yang harus terbaca.
- Periksa clipping (`auditVisualClipping`), z-fighting, jitter, strobing, black/frozen/corrupt frame, dan keterbacaan subtitle pada test stills + contact sheet.
- Agent wajib memeriksa screenshot/frame hasil render secara visual (tidak hanya otomasi).
- **Approval Gate & 8 Mode `/buat-short`:**
  - *Mode 1 (`new_production`):* persetujuan diminta pada **LANGKAH 2** (konsep & outline), **LANGKAH 3** (jumlah video, jenis batch, & voice eksplisit `Laura`/`Arnold`), dan **LANGKAH 4** (konfirmasi tunggal estimasi GP & produksi). Setelah disetujui, jalankan `BUILD ALL → VALIDATE ALL → SEQUENTIAL RENDER QUEUE → AUTO QA → SIAP_UPLOAD → REPORT`.
  - *Mode 2–8 (`existing_episode_revision`, `full_visual_rebuild`, `resume_production`, `quality_audit`, `re_render`, `packaging`, `production_reporting`):* langsung masuk prosedur sesuai ruang lingkup **tanpa** memicu intake batch baru dan **tanpa** regenerasi TTS bila audio dipertahankan.
- **Aturan mutlak `BUILD-ALL-FIRST, RENDER-AT-THE-END`:** Jangan memulai render MP4 sebelum seluruh episode berstatus `BUILT` dan lolos `validate-batch`. Dilarang menjalankan render paralel (`max_parallel_renders = 1`).
- Validasi MP4 final dengan `ffprobe`/`ffmpeg` (`pipeline/qa_runner.py` / `short_qa.py`) sebelum melaporkan render berhasil.

---

## 8. Hardware Target & Keamanan

- Target PC: **AMD Ryzen 5 2400G · 16 GB RAM · Radeon RX 570 4 GB**. Jangan berasumsi NVIDIA CUDA tersedia.
- Gunakan preview resolusi rendah (`scale 0.5`), jaga VRAM/RAM, batasi concurrency (`2`), dan verifikasi backend WebGL Chromium (`angle` / D3D11).
- **Dilarang** menaruh API key/credential di source code, Git, log, atau laporan.
- **Dilarang** menghapus aset audio, voice config, cache TTS, script, log, atau backup tanpa audit inventory, dry-run report, dan persetujuan eksplisit user.
- Pertahankan `skills-sources/` sebagai salinan upstream read-only; jangan edit destruktif.

---

## 9. Arsip Historis & Proyek Lama

- **Jangan mencari, membaca, mengindeks, atau memuat `DECISION_LOG.md`, arsip kronologis, backup, atau catatan rollback proyek lama secara otomatis.**
- Baca arsip lama hanya jika user secara eksplisit meminta audit riwayat, perbandingan keputusan lama vs baru, atau rollback.
- Jangan melakukan migrasi atau cleanup folder proyek lama tanpa instruksi eksplisit.

---

## 10. Peta Direktori & Referensi Cepat

- `.agents/skills/` — Skill aktif Antigravity: `/buat-short` (entry point terpadu 8 mode + `.agents/skills/buat-short/references/STUDIO_ENGINE_RUNBOOK.md`) dan `/cartoon-3d-short` (command legacy mandiri).
- `cartoon-short-kit/` — Engine Remotion + Three.js + R3F + Dynamic Subtitles.
- `pipeline/` — Batch orchestrator, state machine, scaffolder, timeline SSOT, episode runner, sequential render queue, packager, safe cleanup, & QA runner (`python -m pipeline`).
- `audio_engine/` — Reusable offline procedural DSP (21 preset) & cue-sheet mixer (`python -m audio_engine`).
- `audio_library/` — License-gated audio library registry & verifier (`python -m audio_library`).
- `tts/` — GeraiKita (`elevenlabs-tts`) & legacy Gemini TTS client, cache SHA-256, `QuotaManager`, `voice_direction`, batch auth, Indonesian number normalizer, & local aligner (`python -m tts.cli`).
- `docs/` — Dokumentasi kolaborasi AI (`PROJECT_BRIEF.md`, `SYSTEM_ARCHITECTURE.md`, `CURRENT_STATE.md`, `DECISIONS.md`, `handoffs/`) + konfigurasi JSON & laporan fase.
- `production/` — `content_registry.json` & `templates/` (output produksi lokal & cache tidak di-commit ke Git).
- `scripts/` — Utilitas workspace (`content_registry.py`, `batch_pipeline.py`, `audio_library.py`, `validate-skills.py`, setup venv).
- `tests/` — Automated test suite (`pytest`).
