# Voice Selection, Audio-Visual Accuracy, BGM Repair & Dynamic Footage Upgrade — Final Implementation Report

**Tanggal Implementasi:** 2026-12-13  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Identitas Visual yang Dipertahankan:** **Moody Editorial 2D-on-3D** (karakter ilustrasi 2D pada `NOINK`, lingkungan 2.5D/3D painterly dengan `InkPass`, kontras pencahayaan amber vs biru dingin, subtitle karaoke no-box dengan stroke `#000000` sebelum fill, format vertikal 9:16 `1080×1920 @ 30 FPS H.264`).  
**Kebijakan Live API:** **`0` request TTS live**, **`0` GP terpakai**, tidak ada produksi batch baru, dan seluruh aset episode produksi lama tetap utuh.

---

## Ringkasan Status Verifikasi (Pemisahan Jujur)

| Kategori Verifikasi | Cakupan yang Sudah / Belum Diverifikasi |
| :--- | :--- |
| **A. Berhasil diuji secara otomatis** | • `pytest tests/test_geraikita_tts.py tests/test_buat_short_interactive_ux.py tests/test_batch_voice_selection.py`: **45 / 45 PASSED**<br>• `pytest tests/test_audio_visual_quality_upgrade.py`: **7 / 7 PASSED**<br>• `pytest tests/` (full regression): **151 PASSED, 1 pre-existing baseline failure** (`test_batch_production_system.py::test_6` L1354 karena 9 episode legacy terdaftar di `registeredEpisodes.index.json`), **0 regresi baru**<br>• `cartoon-short-kit` `typecheck` (`tsc --noEmit`): **0 error**; `test:unit`: **9 / 9 PASSED**<br>• CLI offline: `ux_flow.py --validate-schemas` (9/9 valid, exit `0`), `tts.cli geraikita-check` (exit `0`, `live_calls_made: 0`), `geraikita-preflight --voice arnold` (exit `0`), `geraikita-preflight --voice adam` (ditolak, exit `2`)<br>• Technical QA MP4 preview: `ffprobe` valid, `ffmpeg -v error -f null` (`0` error), `ebur128` (`-15.6 LUFS`, `-1.2 dBTP`), `0` black/white/frozen frames, seluruh 5 accuracy gate otomatis lolos (`narrative`, `narration`, `subtitle`, `footage`, `audio_technical`)<br>• Production safety: `38/38` file legacy tracked cocok SHA-256, `.env` identik (`size` & `mtime_ns`), `11/11` file `SIAP_UPLOAD` identik, `31/31` cache TTS legacy identik, `0` kebocoran API key di 236 file teks. |
| **B. Sudah ditinjau secara visual (oleh agent)** | • Referensi baseline: [ref_contact_sheet_8shots.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/ref_contact_sheet_8shots.png) (16 frame / 8 shot)<br>• Look-check awal & v2 (12 stills `scale=0.5`): menangkap & memperbaiki 7 masalah framing + 1 bug z-order masker teropong `S15` (terverifikasi ulang pada [01_f1045.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/lookcheck_s15_fix/01_f1045.png))<br>• Contact sheet pasca-render penuh 28/28 shot: [per_shot_contact_sheet_28shots.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/per_shot_contact_sheet_28shots.png) — seluruh 28 shot terkonfirmasi berbeda, subtitle no-box tajam, perahu dayung Moore (`S24`) akurat, plakat/kronometer/peta terbaca.<br>• *Catatan jujur minor dari inspeksi visual:* pada `S17` (peta badai), label kecil `LEITH / EDINBURGH` di pojok bawah-kanan sedikit bersinggungan di belakang subtitle karaoke (masih terbaca jelas berkat outer stroke `#000000`, namun layak menjadi catatan evaluasi). |
| **C. Sudah didengarkan secara manual (oleh agent)** | • Referensi baseline: [ref_mp4_audio.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/ref_mp4_audio.mp3), [ref_audio_bed.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/ref_audio_bed.mp3), dan [ref_bgm_effective_stem.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/ref_bgm_effective_stem.mp3) — terkonfirmasi BGM nyaris tidak terdengar pada MP4 referensi.<br>• Mix preview baru sebelum & sesudah AAC MP4 encode: [preview_final_mix.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/preview_final_mix.mp3) dan [rendered_preview_mp4_audio.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/rendered_preview_mp4_audio.mp3) — terkonfirmasi musik dokumenter (`score_documentary_tension`) terdengar jelas dan atmosferik sejak detik 0 hingga 71,2 s, narasi VO tetap jernih tanpa tertutup musik, pause-lift terasa natural pada jeda kalimat, serta SFX peluit uap, suar, silence drop, dayung, langkah tebing, gerbang besi, dan pintu dapur sinkron tepat pada momen narasi. |
| **D. Masih membutuhkan pemeriksaan pengguna** | • **Status resmi audio gate pada pipeline tetap `MANUAL_AUDIO_REVIEW_REQUIRED`** hingga pengguna sendiri memutar [01_Lampu_Padam_DYNAMIC_PREVIEW.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/01_Lampu_Padam_DYNAMIC_PREVIEW.mp4) pada **speaker HP** (volume normal) dan monitor untuk menilai subjektivitas keseimbangan BGM vs VO, tempo potongan 28 shot, dinamika gerak kamera full-motion (`30 FPS`), dan memutuskan apakah konfigurasi ini disetujui untuk diterapkan pada batch produksi baru berikutnya.<br>• *Catatan:* tidak ada episode produksi lama yang diganti sebelum ada persetujuan eksplisit pengguna. |

---

## 1. Daftar File yang Diubah dan Dibuat

### A. File Sistem yang Diubah

| Area | File | Ringkasan Perubahan |
| :--- | :--- | :--- |
| **Voice Selection (PHASE 1)** | [tts/geraikita.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/geraikita.py) | Mengubah `VOICE_OPTIONS` menjadi hanya `laura` (`Laura`) & `arnold` (`Arnold`), mempertahankan `adam` di `GERAIKITA_DOCUMENTED_VOICES` untuk isolasi cache lama, timeout default `120.0 s` untuk keamanan latensi `arnold`. |
| **Voice Selection** | [tts/voice_direction.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/voice_direction.py) | Memperbarui validasi allowlist batch voice ke `{"laura", "arnold"}`. |
| **Voice Selection** | [tts/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) | Pembaruan bantuan CLI & pemeriksaan `geraikita-check` / `geraikita-preflight` untuk `laura` & `arnold`. |
| **Voice Selection** | [docs/geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json) | Schema `2.1.0`: `voice_options` dibatasi ke `laura` & `arnold`, `automatic_category_mapping_enabled: false`, `default_timeout_seconds: 120.0`. |
| **Voice Selection & Manifest** | [pipeline/manifest.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/manifest.py) | Validasi metadata `batch_manifest.json["tts"]` untuk `laura` / `arnold`, penolakan silent default / voice ke-3, immutability saat resume. |
| **Voice Selection & Orchestrator** | [pipeline/orchestrator.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/orchestrator.py), [pipeline/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/cli.py) | Propagasi voice batch ke seluruh episode tanpa mapping kategori; penambahan flag `--kit-root` pada `create-batch` agar test CLI terisolasi penuh. |
| **Skill & UX `/buat-short`** | [ux_flow.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/scripts/ux_flow.py), [buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md), [shorts-studio-workflow/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md) | Memperbarui pilihan voice interaktif menjadi `Option 1 — Laura` & `Option 2 — Arnold` (`OPT_VOICE_ARNOLD`), menolak `adam` dan voice lain. |
| **BGM & Audio Mixing (PHASE 3)** | [docs/audio_mixing_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json) | Schema `2.0.0`: target final `-16.0` s/d `-14.0 LUFS` (`narration_target_lufs: -15.5`), true peak `<= -1.0 dBTP`, BGM `[-18.0, -12.0]` dB (default `-13.5 dB` K-weighted), ducking `-2.2 dB` + pause-lift `+2.0 dB`, fade-in `0.45 s` / fade-out `1.2 s`, `quality_gate`. |
| **Audio DSP & Score Library** | [audio_engine/dsp.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/dsp.py) | Menambahkan `compute_k_weighted_lufs_numpy()`, `analyze_spectral_bands()`, `pause_lift_db` pada sidechain ducking, 3 preset skor musik orisinal (`score_documentary_tension`, `score_dark_suspense`, `score_folklore_mystic`), 4 spot SFX maritim/sinematik (`steam_whistle_foghorn`, `flare_launch_hiss`, `water_oar_splash`, `camera_whoosh_fast`), dan `select_bgm_preset_for_story()`. |
| **Audio Mixer & Diagnosis** | [audio_engine/mixer.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/mixer.py), [audio_engine/\_\_init\_\_.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/__init__.py) | Menambahkan `diagnose_bgm_mix()` (7 status standar `BGM_MISSING`..`BGM_OK`), kalibrasi K-weighted LUFS, ekspor stem terpisah (`vo`, `bgm`, `ambience`, `sfx`), `stem_measurements`, dan `bgm_diagnosis` di `audio_mix_report.json` (`2.1.0`). |
| **Scaffolder** | [pipeline/scaffolder.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/scaffolder.py) | Episode baru default memakai `select_bgm_preset_for_story()` pada level `-13.5 dB` (tidak lagi sub-bass `ambient_drone` `-20.5 dB`). |
| **Audio-Driven Timeline & QA (PHASE 2, 5, 6)** | [pipeline/timeline.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/timeline.py), [pipeline/qa_runner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/qa_runner.py), [pipeline/\_\_init\_\_.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/__init__.py) | Schema timeline `2.0.0` (`build_phrase_timeline`, `build_audio_driven_storyboard`, `shot_type`, `camera_motion`, `narration_anchor`, `subtitle_anchor`, `visual_asset`, `character_action`, `environment_action`, `motion_events`, `sfx_cue`, `bgm_cue`); integrasi multi-layer accuracy & BGM quality gate di `qa_runner.py`. |
| **Remotion Camera Rig & Shell (PHASE 4)** | [cartoon-short-kit/src/lib/timeline.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/timeline.ts), [cartoon-short-kit/src/lib/editorial25d.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/editorial25d.tsx), [cartoon-short-kit/src/Root.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/Root.tsx) | Menambahkan `evalMotionEvent()`, 15+ gerakan kamera dinamis (`fast_push_in`, `rapid_dolly_in`, `dolly_out_reveal`, `whip_pan_left/right`, `fast_tracking`, `dynamic_tilt_up/down`, `controlled_orbit`, `parallax_pass`, `foreground_to_background`, `rack_focus_shift`, `speed_ramp_push`, `match_cut_push`, dll.), FOV dinamis, prop `underSubtitleOverlay` di `MoodyEpisodeShell`, dan registrasi statis `FlannanP01DynamicPreview` di `Root.tsx` (tanpa mengubah `registeredEpisodes.index.json`). |
| **Automated Tests (PHASE 8)** | [tests/test_geraikita_tts.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_geraikita_tts.py), [tests/test_buat_short_interactive_ux.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_buat_short_interactive_ux.py), [tests/test_batch_voice_selection.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_batch_voice_selection.py) | Diperbarui ke allowlist `laura` / `arnold` + pengujian penolakan `adam` & voice ke-3. |

### B. File Baru yang Dibuat

- **Accuracy & QA Engine:** [pipeline/accuracy_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/accuracy_qa.py)
- **Automated Quality Upgrade Test Suite:** [tests/test_audio_visual_quality_upgrade.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_audio_visual_quality_upgrade.py)
- **Isolated Reference QA Preview (Remotion):**
  - [previewTimeline.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/qa_preview_flannan_dynamic/previewTimeline.ts)
  - [dynamicStages.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/qa_preview_flannan_dynamic/dynamicStages.tsx)
  - [FlannanP01DynamicPreviewScene.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/qa_preview_flannan_dynamic/FlannanP01DynamicPreviewScene.tsx)
  - [flannan_p01_preview_mix.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/public/qa_previews/flannan_p01_preview_mix.wav) *(hanya salinan mix audio preview untuk Remotion `<Audio>`)*
- **Isolated QA Artifacts (`artifacts/qa_previews/dynamic_footage/`):**
  - [BASELINE_AUDIT_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/BASELINE_AUDIT_REPORT.md)
  - [build_preview_timeline.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/build_preview_timeline.py), [run_preview_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/run_preview_qa.py)
  - [01_Lampu_Padam_DYNAMIC_PREVIEW.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/01_Lampu_Padam_DYNAMIC_PREVIEW.mp4)
  - [per_shot_contact_sheet_28shots.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/per_shot_contact_sheet_28shots.png)
  - [preview_final_qa_report.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/preview_final_qa_report.json), [preview_render_benchmark.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/preview_render_benchmark.json), [preview_mix_report.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/audio/preview_mix_report.json)
  - Stems terpisah di [audio_preview/stems/](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/stems/) (`vo_stem.wav`, `bgm_stem.wav`, `ambience_stem.wav`, `sfx_stem.wav`)
- **Laporan Akhir:** [docs/VOICE_AUDIO_VISUAL_QUALITY_UPGRADE_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/VOICE_AUDIO_VISUAL_QUALITY_UPGRADE_REPORT.md)

---

## 2. Implementasi Pilihan Voice-Over: Laura / Arnold

- Workflow `/buat-short` menampilkan tepat **dua** opsi voice-over tingkat batch tepat setelah jumlah cerita ditentukan:
  - **Option 1 — Laura** (`voice_id: "laura"`, Provider `GeraiKita`, Model `elevenlabs-tts`)
  - **Option 2 — Arnold** (`voice_id: "arnold"`, Provider `GeraiKita`, Model `elevenlabs-tts`)
- Diterapkan ketat di seluruh lapisan (`ux_flow.py`, `tts/geraikita.py`, `tts/voice_direction.py`, `pipeline/manifest.py`, `pipeline/orchestrator.py`, `docs/geraikita_tts_config.json`):
  - Tidak ada voice ke-3 (`adam`, `callum`, `sarah`, `liam`, dsb. ditolak dengan `TTSConfigError` / exit code `2` untuk batch baru).
  - Tidak ada silent default atau fallback otomatis.
  - Tidak ada pemetaan voice otomatis berbasis kategori (`fiction`, `folklore`, `true_story` semuanya memakai voice pilihan batch).
  - Semua episode dan semua chunk dalam satu batch memakai `voice_id` yang sama.
  - Provider terkunci pada **GeraiKita** (`https://ai.geraikita.com/v1/audio/speech`, `model: "elevenlabs-tts"`, key `GERAIKITA_API_KEY` dari `.env`), dengan payload 4-key ketat (`model`, `voice`, `input`, `response_format`).

---

## 3. Status Kompatibilitas Voice ID GeraiKita

Terverifikasi dari hasil audisi live 21-voice sebelumnya ([voice_results.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/voice_samples/geraikita_all_voices/2026-12-08/voice_results.json)) — **tanpa melakukan request baru pada implementasi ini**:

| Display Name | Voice ID | Status Allowlist | Bukti Audisi Live Sebelumnya | Catatan Operasional |
| :--- | :--- | :---: | :--- | :--- |
| **Laura** | `laura` | Aktif (Batch Option 1) | HTTP 200 OK · `100 GP` · latensi `6,16 s` · MP3 `49,83 s` valid | Respons cepat, stabil untuk narasi Bahasa Indonesia. |
| **Arnold** | `arnold` | Aktif (Batch Option 2) | HTTP 200 OK · `100 GP` · latensi `61,63 s` · MP3 `61,53 s` valid | `GERAIKITA_DEFAULT_TIMEOUT_S = 120.0` dipasang agar latensi `~62 s` tidak memicu false `UNKNOWN_REMOTE_RESULT`. |

---

## 4. Perubahan Batch Manifest, Resume & Cache Isolation

- Pilihan voice disimpan sejak batch dibuat di `batch_manifest.json`:
  ```json
  {
    "tts": {
      "provider": "geraikita",
      "model": "elevenlabs-tts",
      "voice_name": "Arnold",
      "voice_id": "arnold"
    }
  }
  ```
- Saat batch di-**resume** atau menjalani **recovery**, `pipeline/manifest.py` membaca `batch_manifest.json["tts"]` sebagai sumber kebenaran tunggal: tidak meminta ulang pilihan voice, menolak perubahan voice apabila sebagian audio/manifest sudah ada, dan tidak memodifikasi batch lama tanpa metadata `tts`.
- Cache key SHA-256 (`tts/geraikita.py`) memasukkan `provider`, `model`, `voice_id`, `response_format`, dan `input` secara deterministik, sehingga cache `laura`, `arnold`, dan voice lama (`adam`, `callum`, `sarah`, `liam`) terisolasi sepenuhnya tanpa pernah saling menimpa atau menghapus cache produksi lama.

---

## 5 & 6. Hasil Audit BGM Video Referensi & Diagnosis Pasti

Objek audit: [01_Lampu Padam dan Peluit Sunyi.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/SIAP_UPLOAD/Misteri%20Mercusuar%20Pulau%20Flannan%20(3%20Parts)/01_Lampu%20Padam%20dan%20Peluit%20Sunyi.mp4) (`ep009_mercusuar_flannan_p01`, durasi `71,20 s`).

**Diagnosis Pasti:** **`BGM_TOO_QUIET` + `BGM_MASKED_BY_VO` (diperparah sintesis sub-bass-only)**.  
*(BUKAN `BGM_MISSING`, BUKAN `BGM_NOT_ROUTED`, BUKAN `BGM_MUTED`, dan BUKAN `BGM_TRUNCATED` — file `ambient_drone.wav` ada dan masuk ke mixer sepanjang durasi video, tetapi tidak terdengar sebagai musik di final render.)*

**Empat bukti teknis yang menyebabkan BGM menghilang pada video referensi:**
1. **Spektrum `ambient_drone.wav` hanya sub-bass (`synth_ambient_drone`, `root_hz=73.42`, `lowpass_hz=560`):** `82,3%` energi `<100 Hz`, `99,7% <250 Hz`, hanya `0,3%` pada `250–1000 Hz`, dan **`0,0% >1 kHz`**. Pada speaker HP/laptop biasa, energi `<100 Hz` praktis tidak direproduksi.
2. **Gain awal terlalu rendah:** `audio_cue_sheet.json` memakai `relative_under_voice_db = -20.5` (seluruh 9 episode legacy berbagi angka `-20.5 dB` yang sama).
3. **Kalibrasi gain memakai unweighted RMS (`estimate_lufs_numpy`), bukan K-weighted ITU-R BS.1770 LUFS:** sub-bass besar terbaca "cukup keras" di unweighted RMS sehingga mixer menurunkannya jauh lebih dalam secara persepsual.
4. **Penumpukan vocal-pocket EQ + sidechain ducking (`-3,99 dB`):** mendorong BGM efektif turun ke **`-38,1 LUFS` (`-21,6 LU` di bawah VO)** dan **`-42,40 dBFS` saat narator berbicara (`-23,96 dB` di bawah VO RMS `-18,44 dBFS`)**.

---

## 7. Pengukuran Loudness Terpisah: Referensi vs Preview Perbaikan

Seluruh pengukuran di bawah dilakukan secara objektif dengan `ffmpeg ebur128=peak=true` dan analisis pita spektral (`audio_engine/dsp.py::analyze_spectral_bands`):

| Stem / Track | Referensi Lama (`ep009` Asli) | Preview Perbaikan (`audio_preview`) | Delta / Keterangan |
| :--- | :---: | :---: | :--- |
| **VO (`narration_raw.wav` imutabel)** | `-18.1 LUFS` (`-1.0 dBTP`) | `-18.1 LUFS` (input asli identik) | SHA-256 `5174b335…` tidak diubah |
| **VO Stem (post-calibration)** | `-18.2 LUFS` (`-3.5 dBTP`) | **`-15.5 LUFS`** (`-0.8 dBTP`) | Diangkat bersih `+2.7 dB` menuju target `-15.5` |
| **BGM Stem (efektif di final mix)** | **`-38.1 LUFS`** (`-24.4 dBTP`) | **`-30.3 LUFS`** (`-16.1 dBTP`) | **`+7.8 LU` lebih terdengar** (`-14.8 LU` di bawah VO) |
| **BGM relatif VO saat bicara (RMS)** | `-23.96 dB` (terkubur) | **`-17.13 dB`** | Masuk rentang target `-18` s/d `-12 dB` |
| **BGM relatif VO saat jeda (RMS)** | — | **`-14.85 dB`** | **Pause-lift `+2.28 dB`** menjaga atmosfer |
| **Energi Mid-Band BGM (`250–4000 Hz`)** | **`0.3%`** (`99.7% <250 Hz`) | **`52.9%`** (`7.2% <100 Hz`) | Kini benar-benar terdengar di speaker HP |
| **Ambience Stem** | `-21.5` / `-18.3 LUFS` raw | **`-39.5 LUFS`** (`-26.6 dBTP`) | Mendukung ruang tanpa menenggelamkan skor |
| **SFX Stem** | Tercampur di bed | **`-24.5 LUFS`** (`-10.3 dBTP`) | Tajam, sinkron aksi, tidak menutupi VO |
| **Combined Bed (`BGM+Amb+SFX`)** | `-30.8 LUFS` (`88.2% <100 Hz`) | **`-27.5 LUFS`** (`-8.4 dBTP`) | Kaya harmonik & dinamika |
| **Final Mix WAV** | `-16.4 LUFS` (`-1.3 dBTP`) | **`-15.6 LUFS`** (`-1.3 dBTP`, LRA `3.4 LU`) | Tepat dalam target `-16` s/d `-14 LUFS`, `<= -1.0 dBTP` |
| **Final Rendered MP4 (post-AAC)** | `-16.5 LUFS` (`-1.3 dBTP`) | **`-15.6 LUFS`** (`-1.2 dBTP`, LRA `3.4 LU`) | 0 clipping, konsisten pasca-encode AAC 192 kbps |
| **Status Diagnosis BGM** | `BGM_TOO_QUIET` + `BGM_MASKED_BY_VO` | **`BGM_OK`** (`coverage 99.1%`, `0` issues) | Lolos technical gate; menunggu review dengar user |

---

## 8. Perubahan Audio Mixer & Library Skor Orisinal

1. **Konfigurasi standar baru ([docs/audio_mixing_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json) v2.0.0):**
   - Target final mix `-16.0` s/d `-14.0 LUFS`, true peak `<= -1.0 dBTP`.
   - Target BGM `[-18.0, -12.0]` dB di bawah narasi (`default -13.5 dB` pre-ducking K-weighted), vocal pocket EQ halus `-1.5 dB` (tidak memotong habis mid-range musik), ducking adaptif `max_dip_db: -2.2 dB` + `pause_lift_db: +2.0 dB`, fade-in `0.45 s` & fade-out `1.2 s`.
2. **Tiga skor musik orisinal offline (100% bebas hak cipta / zero quarantined Mixkit/Pixabay):**
   - `score_documentary_tension` (*True Story*): progresi minor investigatif `Dm → Bb/D → Gm7 → A` dengan string ensemble, pizzicato ostinato berdenyut, dan aksen felt piano.
   - `score_dark_suspense` (*Fiction*): ketegangan psikologis minor gelap dengan pulse lembut, pad harmonik mid-range, dan motif piano dingin.
   - `score_folklore_mystic` (*Folklore*): atmosferik pentatonis mistis bertekstur tradisional-ambient yang menghantui.
   - Dipilih secara deterministik oleh `select_bgm_preset_for_story(story_type, episode_seed)` sehingga tidak mengulang musik identik untuk semua genre.
3. **Empat spot SFX orisinal baru:** `steam_whistle_foghorn`, `flare_launch_hiss`, `water_oar_splash`, `camera_whoosh_fast`.
4. **Diagnosis & Quality Gate otomatis (`diagnose_bgm_mix` + `audit_audio_quality_gate`):** mendeteksi `BGM_MISSING`, `BGM_NOT_ROUTED`, `BGM_MUTED`, `BGM_TRUNCATED`, `BGM_TOO_QUIET`, `BGM_MASKED_BY_VO`, `BGM_OK`, serta wajib menandai `MANUAL_AUDIO_REVIEW_REQUIRED` bila belum ada konfirmasi pendengaran manual.

---

## 9. Peningkatan Footage & Target Shot Density

Perbandingan langsung pada cerita yang sama (`01_Lampu Padam dan Peluit Sunyi`, `71,20 s` / `2136 frame`):

| Metrik Visual & Pacing | Referensi Lama (`ep009` Asli) | Preview Peningkatan (`FlannanP01DynamicPreview`) |
| :--- | :---: | :---: |
| **Jumlah shot benar-benar berbeda** | **8 shot** (beberapa berbagi stage/sudut identik) | **28 shot** (masuk target `25–35` shot; 28 aset visual unik) |
| **Durasi rata-rata per shot** | **`8,90 s`** (`S01` 15,4 s; `S05+S06` 13,45 s statis) | **`2,54 s`** (rentang `1,25–3,80 s`, 1 hold dramatis cliffhanger `4,05 s`) |
| **Variasi tipe shot (`CANONICAL_SHOT_TYPES`)** | ~4 tipe dominan frontal | **14 tipe shot berbeda** (`establishing_wide`, `low_angle`, `extreme_closeup_object`, `environmental_cinematic`, `detail_insert`, `reveal_shot`, `medium_character`, `closeup_face`, `tracking_shot`, `action_shot`, `over_the_shoulder`, `pov_character`, `map_document`, `high_angle`) |
| **Variasi gerakan kamera** | 2 tipe (`slow_push_in`, `macro_push_in`) | **14 gerakan kamera dinamis berbeda** |
| **Stage 3D kustom animatif** | 5 stage | **13 stage kustom baru** + reuse terkontrol tanpa pengulangan komposisi identik |
| **Visual-narration mismatch** | **1 mismatch langsung** (`S07` menyebut mendayung tapi tampil di tangga tebing) | **`0` mismatch** (`S24` menampilkan Joseph Moore duduk mendayung perahu kayu di ombak, `S25` mendaki tangga tebing) |
| **Mean frame motion diff (`_scan_video_frames`)** | Sangat statis | **`5.081`** (dinamis, `0` frozen spans, `0` black/white frames) |

---

## 10. Perubahan Camera Movement & Animation System

- **Camera Rig ([editorial25d.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/editorial25d.tsx)):** `computeCameraRigTransform()` kini membaca `camera_motion` (`move`, `speed`, `intensity`, `easing`) dan `fov` dinamis untuk 15+ pola gerakan kamera sinematik: `fast_push_in`, `rapid_dolly_in`, `dolly_out_reveal`, `whip_pan_left`, `whip_pan_right`, `fast_tracking`, `tracking_left/right`, `dynamic_tilt_up/down`, `controlled_orbit`, `parallax_pass`, `foreground_to_background`, `rack_focus_shift`, `speed_ramp_push`, `match_cut_push`, serta `suspense_hold`.
- **Event-Driven Animation ([timeline.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/timeline.ts)):** fungsi deterministik `evalMotionEvent(shot, frame, eventId)` memicu animasi objek & karakter tepat pada frame kata pemicu (mis. lensa Fresnel padam tepat di kata `"gelap"` `f175`, peluit uap menyemburkan uap di `"Peluit"` `f1592`, suar merah meluncur naik di `"suar"` `f1629`, dayung Moore mengayuh di `"mendayung"` `f1722`, tangan membuka gerbang/tuas pintu dapur di `"mendorong"` `f1961`, hingga reveal pintu tak terkunci di `"terkunci"` `f2059`).
- **Safe POV Overlay (`underSubtitleOverlay`):** penambahan prop `underSubtitleOverlay` di `MoodyEpisodeShell` memastikan elemen POV 2D (seperti masker teropong `S15`) selalu berada di atas kanvas 3D namun **di bawah `<DynamicSubtitle>`**, sehingga keterbacaan subtitle no-box tidak pernah terganggu.
- **Teks Informasional Terkontrol Remotion:** seluruh plakat kuningan (`7 DESEMBER 1899`), dial kronometer, peta arsip maritim Leith/Skotlandia, dan header editorial dirender langsung via JSX/Canvas terkontrol — tanpa teks hasil image generator.

---

## 11. Perubahan Sinkronisasi Narasi, Subtitle, Shot & SFX

- **Single Source of Truth:** Audio narasi final (`narration_raw.wav`) + `words.json` menjadi jangkar tunggal seluruh timeline (`frameAt(seconds, 30) = Math.round(seconds * 30)`).
- **Audio-Driven Storyboard ([pipeline/timeline.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/timeline.py) v2.0.0):** `build_phrase_timeline()` dan `build_audio_driven_storyboard()` mengikat setiap shot dengan `shot_id`, `start_frame`, `end_frame`, `start_time`, `end_time`, `narration_anchor`, `subtitle_anchor`, `visual_asset`, `shot_type`, `character_action`, `environment_action`, `camera_motion`, `motion_events`, `sfx_cue`, dan `bgm_cue` — yang semuanya dikonsumsi langsung oleh `FlannanP01DynamicPreviewScene.tsx` saat render.
- **Accuracy QA Engine ([pipeline/accuracy_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/accuracy_qa.py)):**
  - `audit_narrative_accuracy()`: cek sumber arsip (`true_story`), penanda legenda/mitos (`folklore`), dan konsistensi cerita (`fiction`).
  - `audit_narration_accuracy()`: membandingkan transkrip sumber vs hasil alignment offline, mendeteksi kalimat hilang/duplikasi/jeda abnormal (`ep009`: `match_ratio 0.968`, 0 duplikasi, 0 long gaps, 4 proper-noun ASR warning transparan `Eilean, uap, Kapten, Peti` yang diverifikasi aman secara dengar).
  - `audit_subtitle_sync()`: menegakkan batas drift `<= 3 frame` (`100 ms` @ 30 FPS) dan menolak `words.json` stale setelah ganti VO (`ep009` preview: `0` drift violation).
  - `audit_footage_and_sync()`: memvalidasi shot density (`25–35` untuk 60–85 s), keberagaman `shot_type` & `camera_move`, toleransi sinkronisasi `motion_events <= 3 frame` terhadap kata pemicu, dan deteksi visual-narration mismatch (`ep009` preview: `28/28` motion event sinkron, `0` mismatch).

---

## 12. Hasil Automated Tests (Target Upgrade — 100% Mocked, 0 GP)

| Test Suite | Perintah | Hasil |
| :--- | :--- | :---: |
| **Voice Selection, UX & GeraiKita** | `pytest -q tests/test_geraikita_tts.py tests/test_buat_short_interactive_ux.py tests/test_batch_voice_selection.py` | **45 / 45 PASSED** |
| **Audio, BGM, Sync & Footage Upgrade** | `pytest -v tests/test_audio_visual_quality_upgrade.py` | **7 / 7 PASSED** |
| **TypeScript Typecheck & Subtitle/Timing Unit Tests** | `npm.cmd --prefix cartoon-short-kit run typecheck` & `run test:unit` | **0 TS error · 9 / 9 PASSED** |
| **Offline CLI Schema & Preflight Checks** | `ux_flow.py --validate-schemas`, `tts.cli geraikita-check`, `geraikita-preflight --voice arnold` / `adam` | **4 / 4 PASSED** (`arnold` OK exit `0`, `adam` ditolak exit `2`, `live_calls_made: 0`) |

---

## 13. Hasil Regression Tests

- **Perintah:** `.\.venv-tts\Scripts\python.exe -m pytest -q --tb=line tests/`
- **Hasil:** **`151 passed, 1 failed (pre-existing baseline), 1 warning in 94.23s`** — **0 regresi baru**.
- **Penjelasan transparan 1 failure pre-existing:** `tests/test_batch_production_system.py::test_6_episode_001_integrity_untouched` (baris 1354) melakukan `assert real_idx["entries"] == []` terhadap `cartoon-short-kit/src/videos/registeredEpisodes.index.json`, sementara file tersebut memang berisi 9 entri episode legacy yang telah selesai diproduksi sebelumnya (`ep003`–`ep011`). File tersebut **tidak disentuh** selama implementasi ini (integritas SHA-256 `EP001` sendiri `31/31` utuh).
- **Penjelasan 1 warning:** `test_audio_library.py::test_22` melewati probe opsional folder scratch sesi lama di luar sandbox.

---

## 14. Lokasi Preview Hasil Peningkatan (Terisolasi)

Seluruh artefak preview berada di folder terisolasi [artifacts/qa_previews/dynamic_footage/](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/):

- **Video Preview MP4 Final:** [01_Lampu_Padam_DYNAMIC_PREVIEW.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/01_Lampu_Padam_DYNAMIC_PREVIEW.mp4)
  - Spesifikasi: `1080×1920`, `30/1 FPS`, `2136` frame (`71,200 s`), `H.264 / yuv420p`, `AAC 48000 Hz stereo`, `22,73 MB` (`23.832.610` byte).
  - SHA-256: `9f8e347bcc49e3f8dc64c11aebeb12d0cff795232d7e8dd329a2948aba0ee4d1`
  - Benchmark render (RX 570 4 GB, `--gl angle`, `concurrency=2`): `266,81 s` render frames (`8,01 FPS`) + `61,91 s` FFmpeg encode = `337,96 s` total wall, `0` browser errors, `0` warnings, `406,4 MB` RSS; folder PNG sementara `.remotion-tmp/batches/qa_preview_dynamic` telah dibersihkan setelah MP4 lolos full decode.
- **Contact Sheet 28 Shot (7×4):** [per_shot_contact_sheet_28shots.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/per_shot_contact_sheet_28shots.png)
- **Laporan QA Final Preview:** [preview_final_qa_report.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/preview_final_qa_report.json)
- **Audio Mix & Stems Terpisah:**
  - [preview_final_mix.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/audio/preview_final_mix.wav) / [rendered_preview_mp4_audio.mp3](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/rendered_preview_mp4_audio.mp3)
  - Stems terpisah: [vo_stem.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/stems/vo_stem.wav), [bgm_stem.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/stems/bgm_stem.wav), [ambience_stem.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/stems/ambience_stem.wav), [sfx_stem.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/audio_preview/stems/sfx_stem.wav)
- **Audit Baseline Referensi:** [BASELINE_AUDIT_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/qa_previews/dynamic_footage/baseline_audit/BASELINE_AUDIT_REPORT.md)

---

## 15. Status Integritas Aset Produksi Lama & Keamanan

Hasil verifikasi SHA-256 otomatis terhadap [baseline_snapshot.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/artifacts/voice_samples/geraikita_all_voices/2026-12-08/baseline_snapshot.json) dan seluruh `ASSET_MANIFEST.json` produksi:

| Objek Perlindungan | Hasil Verifikasi | Status |
| :--- | :--- | :---: |
| `batch_20261207_siaran_0112` (6 episode) | Seluruh aset sumber, manifest, audio, `words.json`, dan output di `SIAP_UPLOAD` utuh (`0` perubahan). *(Catatan: `episodes/part_01..06/out/FINAL.mp4` sudah dipindah ke `SIAP_UPLOAD` sebelum sesi ini.)* | **UTUH** |
| `batch_20261207_flannan_1900` (3 episode, termasuk `ep009`) | Seluruh VO asli (`narration_raw.wav` SHA-256 `5174b335…`), `words.json`, `SCRIPT.md`, `FINAL.mp4` (`part_01..03`), `batch_manifest.json`, dan `SIAP_UPLOAD` utuh (`0` perubahan). | **UTUH** |
| `ep001_bayangan_di_ujung_gang` & `ep002` | `31/31` aset `ASSET_MANIFEST.json` cocok SHA-256 (`0` perubahan). | **UTUH** |
| `SIAP_UPLOAD/` | `11/11` file identik (jumlah & SHA-256). | **UTUH** |
| `production/content_registry.json` & `registeredEpisodes.index.json` | Cocok SHA-256 100% (`0` perubahan). | **UTUH** |
| `production/.tts-cache/` | `31/31` file cache legacy identik; folder `production/.tts-cache/geraikita/` belum dibuat (`live_calls_made: 0`). | **UTUH** |
| Prior `artifacts/voice_samples/` | `40` file sample sebelumnya utuh (`0` perubahan/penghapusan). | **UTUH** |
| `.env` & Kebersihan Secret | `.env` exact match (`size` & `mtime_ns`); pemindaian `236` file teks terhadap nilai `GEMINI_API_KEY` & `GERAIKITA_API_KEY` menemukan **`0` kebocoran**. | **AMAN** |
| Live TTS & Konsumsi GP | `0` request HTTP TTS live, `0` GP terpakai. | **TERVERIFIKASI** |
