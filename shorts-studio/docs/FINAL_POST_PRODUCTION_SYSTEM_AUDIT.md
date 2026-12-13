# FINAL POST-PRODUCTION SYSTEM AUDIT
## EP001 VALIDATION — REPEATABLE YOUTUBE SHORTS PRODUCTION READINESS

- **Tanggal Audit:** `2026-12-07` (`WIB` / `UTC+7`)
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Episode Referensi:** `ep001_kamar_nomor_tujuh` — *"Kamar Nomor Tujuh"*
- **Video Final Terverifikasi:** [EP001_Kamar_Nomor_Tujuh_FINAL.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/out/EP001_Kamar_Nomor_Tujuh_FINAL.mp4) (`26.525.585` byte / `25,30 MiB`, `1080×1920`, `30 FPS`, `2.490` frame, `83,000 s`)
- **Mode Audit:** **Read-Only** *(0 request live Gemini API/TTS, 0 render ulang, 0 unduhan aset, 0 perubahan kode/konfigurasi/cache/MP4; hanya menulis dokumen laporan ini)*
- **Baseline Kreatif:** *Moody Editorial 2D-on-3D* (`9:16`, 1 narator `Charon`, subtitle karaoke *no-box* warna dinamis) — **diterima pengguna dan tidak diubah/didesain ulang dalam audit ini**.
- **Keputusan Akhir:** **`READY WITH MANUAL WORKAROUNDS.`**

---

## 1. Executive Summary

Secara teknis, **sistem produksi telah terbukti bekerja end-to-end pada satu episode nyata (`EP001 — Kamar Nomor Tujuh`)**. Seluruh komponen inti menghasilkan output MP4 final yang valid, tajam, bebas error decode (`0` error), bebas frame hitam/beku, dengan narasi Bahasa Indonesia tunggal (`Charon`, `gemini-3.8-flash-tts`, `1` live request), audio pendukung orisinal lokal (`14` sumber WAV prosedural NumPy + `1` stem gabungan), loudness terukur `-16,9 LUFS` / `-1,2 dBTP`, serta subtitle karaoke tanpa background box yang sinkron tanpa *cumulative drift* (`0` frame drift pada `119/119` kata). Seluruh suite pengujian offline juga lulus saat diverifikasi ulang (`61` pytest *passed*, `9/9` unit test TypeScript *passed*, `7/7` uji `content_registry` *passed*, `19/19` skill YAML valid, `tsc --noEmit` exit `0`, dan `31/31` hash SHA-256 pada `ASSET_MANIFEST.json` cocok).

Namun, **keberhasilan EP001 belum otomatis berarti sistem sudah *turnkey* untuk produksi berulang (*repeatable*), batch 3–9 video/hari, atau serial multipart**. Audit kode aktual menemukan perbedaan tajam antara *modul fondasi reusable* (`12.099` LOC pada `tts/`, `audio_library/`, `scripts/content_registry.py`, `src/lib/`, `src/subtitles/`) dan *lapisan orkestrasi produksi EP001* yang sepenuhnya ditulis khusus dan di-hardcode di dalam folder episode:

1. **7 script orkestrasi kustom EP001 (`1.885` LOC)** dibuat satu-per-satu karena belum ada CLI produksi episode yang generik (`tts/cli.py` bahkan tidak memiliki subcommand `synthesize --live`, dan `cartoon-short-kit/package.json` tidak memiliki script `render:episode`).
2. **Kode visual EP001 (`5.921` LOC, terdiri dari `4.128` LOC ditulis tangan + `1.793` LOC `ep001Words.ts` hasil generator)** meng-hardcode seluruh batas 16 shot, 4 grup ketukan (`KNOCK_GROUPS`), perubahan warna subtitle, dan override posisi subtitle tanpa membaca `shots.json` atau `audio_cue_sheet.json` secara dinamis.
3. **Konfigurasi & registry belum tersinkronisasi dengan status pasca-EP001:** [narrator_voice_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json) masih berstatus `template_pending_verification_and_audition` (`voice_id: null`), [production/content_registry.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/content_registry.json) masih **kosong (`items: []`, EP001 belum tercatat)**, dan terdapat **3 skema `voice_direction` berbeda**.
4. **External audio library masih kosong (`0` aset `approved`):** Infrastruktur License Gate `audio_library/` sudah matang dan teruji offline, tetapi belum ada satu pun aset Sonniss/BigSoundBank/ZapSplat yang diimpor & disetujui; EP001 sepenuhnya mengandalkan sintesis NumPy lokal. Sementara itu, `17` file media legacy masih tersimpan fisik di `cartoon-short-kit/public/audio-library/` (non-destruktif, diblokir di registry).
5. **Fitur multipart & variasi emosi belum terbukti:** EP001 hanya menguji 1 niche (`fiction` horor), 1 mode TTS *single-block* (`performance_segments` tidak dikirim sebagai multi-block `TTSRequest.blocks`), dan 1 episode standalone. Di `scripts/content_registry.py`, `propose_item()` mengunci `series_id = None` dan `part_number = None`, serta `check_candidate()` **memblokir palsu** judul sekuel *"Part 2"* (`title_seq_ratio = 0,9583 >= 0,85`).
6. **Rekonsiliasi benchmark hardware:** Laporan lama menyebut `509,9 s` dan `5,80 FPS` secara bersamaan. Hitungan ulang dari timestamp NTFS **2.490 file PNG** di `.remotion-tmp/ep001_final_frames_1080x1920/` membuktikan `5,80 FPS` adalah kecepatan **fase `renderFrames()` saja** (`~429,4 s`), sedangkan `509,9 s` adalah **`renderFrames()` + encoding FFmpeg (`80,45 s`)** dengan kecepatan aritmetis **`4,88 FPS`** (`4,78 FPS` bila menyertakan webpack `bundle()` `7,11 s` + `selectComposition()` = `520,49 s`). Selain itu, `.remotion-tmp/` menumpuk **`4,760 GiB`** tanpa pembersihan otomatis.

> **Kesimpulan singkat:** Sistem **dapat** memproduksi Episode 002 hari ini dengan mempertahankan kualitas & baseline visual EP001 melalui *manual workarounds* (duplikasi/adaptasi script episode), tetapi memerlukan penutupan beberapa gap minimum agar produksi rutin multi-episode dan serial multipart berjalan konsisten tanpa beban kerja berulang yang rawan error.

---

## 2. Arsitektur Aktual (Enam Engine)

Diagram berikut menggambarkan alur aktual yang benar-benar ada di workspace berdasarkan bukti implementasi EP001, membedakan komponen **reusable** (*teruji*) dari jembatan **kustom/manual per episode**.

```mermaid
flowchart TD
    subgraph E1["1. Creative Control"]
        BS["Skill /buat-short (ask_question)"]
        CR["scripts/content_registry.py (CLI: validate & check only)"]
        CRJ["production/content_registry.json (KOSONG: 0 items)"]
        USER["Input Manual User via Chat (EP001 bypasses launcher)"]
    end

    subgraph E2["2. Story Engine"]
        TPL["production/templates/ (12 template MD/JSON)"]
        SCR["SCRIPT.md & CHARACTER_BIBLE.md (Manual/Agent)"]
        VDIR["voice_direction.json (Skema EP001: performance_segments)"]
    end

    subgraph E3["3. Audio Production Engine"]
        TTSLIB["tts/ client, cache, quota, errors (Reusable)"]
        TTSRUN["run_tts_ep001.py (KUSTOM — tts.cli tanpa --live)"]
        NRAW["narration_raw.wav (24kHz mono, immutable + SHA-256 cache)"]
        AUDLIB["audio_library/ License Gate (Reusable, 0 approved)"]
        SYNTH["build_audio_ep001.py (KUSTOM — NumPy DSP + FFmpeg limiter)"]
        FMIX["ep001_final_mix.wav (48kHz stereo, -16.9 LUFS)"]
    end

    subgraph E5["5. Synchronization Engine"]
        ALN["tts/aligner.py (faster-whisper-small lokal)"]
        FINW["finalize_words_ep001.py (KUSTOM — digit ID & RMS snap)"]
        WORDS["words.json + ep001Words.ts (0 drift, frameAt)"]
        SBS["SYNC_BEAT_SHEET.md + shots.json (Dokumen / Manual)"]
        EXPSUB["export_ep001_subs.ts -> SRT & karaoke VTT"]
    end

    subgraph E4["4. Visual Production Engine"]
        SUBENG["src/subtitles/ DynamicSubtitle (Reusable, no-box, A-F)"]
        LIBTS["src/lib/ timing, clipping, postSync (Reusable)"]
        INK["src/videos/bridge/ink.ts (InkPass + NOINK)"]
        SCENE["src/videos/ep001_*/ (KUSTOM — 5.921 LOC TSX/TS)"]
    end

    subgraph E6["6. Render & Quality Control"]
        REND["render_ep001.mjs (KUSTOM — chunked renderFrames + FFmpeg)"]
        STILLS["18 Preview Stills + Contact Sheet (Inspeksi Manual)"]
        MP4["EP001_Kamar_Nomor_Tujuh_FINAL.mp4 (H.264 + AAC)"]
        QA["finalize_manifest_and_qa.py + short_qa.py"]
    end

    USER --> SCR
    BS -.->|"Belum dipakai EP001"| CR
    CR <--> CRJ
    TPL -.->|"Referensi"| SCR
    SCR --> VDIR
    VDIR --> TTSRUN
    TTSRUN --> TTSLIB
    TTSLIB --> NRAW

    NRAW --> ALN
    ALN --> FINW
    FINW --> WORDS
    WORDS --> SBS
    WORDS --> EXPSUB

    NRAW --> SYNTH
    SBS -.->|"Manual copy timestamp"| SYNTH
    AUDLIB -.->|"Tidak dipakai EP001 (0 approved)"| SYNTH
    SYNTH --> FMIX

    WORDS --> SCENE
    FMIX -.->|"Copy ke public/ep001/"| SCENE
    SBS -.->|"Hardcoded manual (tidak dibaca JSON)"| SCENE
    SUBENG --> SCENE
    LIBTS --> SCENE
    INK --> SCENE

    SCENE --> REND
    REND --> STILLS
    STILLS -->|"Approval Visual User (Manual)"| REND
    FMIX -->|"Mux langsung via system ffmpeg"| REND
    REND --> MP4
    MP4 --> QA
```

### Hubungan Antarkomponen & Titik Intervensi Manual

| Engine | Komponen Reusable Aktual | Jembatan Manual / Kustom pada EP001 |
| :--- | :--- | :--- |
| **1. Creative Control** | [SKILL.md (`buat-short`)](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md), [content_registry.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/content_registry.py) (`426` LOC), [content_registry.schema.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/content_registry.schema.json) | EP001 dijalankan langsung lewat instruksi chat (tidak lewat `/buat-short`). `content_registry.py` CLI belum punya subcommand tulis (`start-session`/`propose`/`approve`/`update-status`). `content_registry.json` masih kosong. |
| **2. Story Engine** | 12 template di `production/templates/` (`SCRIPT`, `CHARACTER_BIBLE`, `STORY_BIBLE`, `CONTINUITY`, `EPISODE_OUTLINE`, `SYNC_BEAT_SHEET`, `voice_direction`, `shots`, `words`, `audio_requirements`, `audio_usage_manifest`, `content_registry.schema`) | Penulisan naskah, character bible, dan `voice_direction.json` dilakukan manual/agent tanpa validator otomatis lintas skema (skema EP001 berbeda dari template). |
| **3. Audio Production Engine** | Paket `tts/` (`4.710` LOC), paket `audio_library/` (`4.992` LOC), [tts_quota_limits.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/tts_quota_limits.json), [audio_mixing_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json) | [run_tts_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/run_tts_ep001.py) (`209` LOC) ditulis manual karena `tts/cli.py` tidak punya command live synthesis. [build_audio_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/build_audio_ep001.py) (`749` LOC) men-sintesis & me-mix audio spesifik EP001 secara hardcoded tanpa membaca `audio_mixing_config.json`. |
| **4. Visual Production Engine** | `cartoon-short-kit/src/lib/` (`487` LOC), `src/subtitles/` (`1.484` LOC), `InkPass` di [ink.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/bridge/ink.ts), [remotion.config.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/remotion.config.ts) | Seluruh stage 3D, karakter 2D Canvas, dan tekstur EP001 ditulis khusus di [KamarNomorTujuh.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/KamarNomorTujuh.tsx) (`1.660` LOC), [characters.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/characters.ts) (`1.457` LOC), dan [textures.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/textures.ts) (`1.011` LOC), lalu didaftarkan manual di [Root.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/Root.tsx). |
| **5. Synchronization Engine** | [aligner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/aligner.py), [timing.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/timing.ts), [subtitle.layout.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/subtitles/subtitle.layout.ts), [subtitle.export.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/subtitles/subtitle.export.ts) | [finalize_words_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/finalize_words_ep001.py) (`308` LOC) menambal `8` kata angka Bahasa Indonesia & `18` RMS onset snap secara hardcoded. Timestamp shot & SFX disalin manual ke `.tsx` dan `export_ep001_subs.ts` (`91` LOC). |
| **6. Render & Quality Control** | [short_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/short_qa.py), [make-contact-sheet.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/make-contact-sheet.py), `ffprobe`/`ffmpeg 9.0.2` | [render_ep001.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/render_ep001.mjs) (`273` LOC), [make_ep001_sheet.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/make_ep001_sheet.py) (`29` LOC), dan [finalize_manifest_and_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/finalize_manifest_and_qa.py) (`226` LOC) ditulis khusus per episode. Inspeksi visual & cleanup `.remotion-tmp/` manual. |

---

## 3. Tabel Audit Enam Kebutuhan Utama

| Kebutuhan | Implementasi | Sudah diuji | Terbukti di EP001 | Repeatability | Kekurangan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Voice Over** | **Ada (Lengkap di library `tts/`, parsial di CLI/config):** `GeminiTTSClient`, `v1beta` Interactions API, `gemini-3.8-flash-tts`, `Charon`, SHA-256 cache, `QuotaManager` (PT reset), typed error mapper. `tts/cli.py` **tanpa** subcommand `synthesize --live`. | **Ya (Unit & 2 live calls):** `test_tts_infrastructure.py` (`29` fungsi tes dalam suite `61 passed`), Phase 3B.2 `AUD-01` (`17,73 s`), EP001 (`81,36 s`). Error 429/5xx/timeout baru diuji mock; HTTP 403 sandbox terjadi nyata. | **Parsial:** Single-narrator `id-ID` `Charon` **berhasil dihasilkan & diintegrasikan** dalam `1` live request (`22,078 s`, `225` in / `2.034` out tokens), diterima user. **Hanya** 1 blok (`single_block_single_request`), 1 niche horor fiksi, 1 tipe tag (`<short pause>` ×2). | **Parsial (butuh workaround):** Bisa diulang dengan meng-copy `run_tts_ep001.py` (di luar sandbox). Belum ada CLI generik `--live`. | 1. `narrator_voice_config.json` masih `voice_id: null` / `PENDING_AUDITION`; `NARRATOR_VOICE_BIBLE.md` masih template.<br>2. `narrator_performance_config.json` masih `draft_pending_user_review`; `PERF-T01..T04` belum dijalankan.<br>3. `TTSRequest.blocks` multi-block & 21 inline tag lain **belum diuji live**.<br>4. 3 skema `voice_direction` berbeda.<br>5. HTTP 403 proxy lokal memakan 1 slot RPD lokal (`released_slot: false`).<br>6. Variasi niche `folklore`/`true_story` & akronim (`WIB/CCTV/KTP`) belum diuji live. |
| **2. SFX & Background Music** | **Ada (Terpisah dua jalur):** (a) Sintesis lokal NumPy di `build_audio_ep001.py` (spesifik EP001; tidak ada mixer generik studio); (b) Paket `audio_library/` (`4.992` LOC) + License Gate 3 sumber whitelist + `docs/audio_mixing_config.json`. | **Ya (Unit & 1 produksi lokal):** `test_audio_library.py` (`20` fungsi tes dalam suite `61 passed`), `verify-integrity` (`43/43` legacy OK). Jalur impor/approve file eksternal nyata **belum** diuji produksi. | **Ya untuk jalur sintesis lokal; TIDAK untuk library eksternal:** `14` aset sumber NumPy (`12` spot SFX + `2` continuous bed) + `1` stem gabungan (`15` file WAV), mix `-16,9 LUFS`, drone `-20,5 dB` + sidechain ducking, `0` aset pihak ketiga. | **Rendah–Sedang:** Aset WAV EP001 dapat dipakai ulang untuk tema serupa, tetapi tiap episode dengan bunyi baru butuh menulis DSP NumPy baru **atau** mengunduh & approve aset eksternal manual ke `audio_library/`. | 1. `production/audio-library/` berisi **`0` aset `approved`**.<br>2. `build_audio_ep001.py` tidak membaca `docs/audio_mixing_config.json` (hanya komentar) dan seluruh cue hardcoded.<br>3. Tidak ada CLI audio mixer generik yang menerima `audio_cue_sheet.json`.<br>4. `17` file media legacy masih ada fisik di `cartoon-short-kit/public/audio-library/`.<br>5. Salah label field di `audio_cue_sheet.json` (`narration_raw_lufs: -20.4` sebenarnya milik `narration_master.wav`; raw asli `-20.2 LUFS`). |
| **3. Sinkronisasi Audio & Visual** | **Ada (Core reusable, wiring hardcoded):** `frameAt()` (`Math.round(s*30)`), `validateZeroCumulativeDrift()`, `tts/aligner.py` (`faster-whisper`), `DynamicSubtitle` (`no-box`, 6 preset A–F, 7 palet genre), exporter SRT/VTT. | **Ya:** `9/9` unit test TS lulus (termasuk uji 180 beat nol-drift), `auditVisualClipping` `0` error pada 30 cue EP001, `short_qa.py` 2.490 frame penuh. | **Ya (sangat kuat pada EP001):** `119/119` kata `0` frame drift, `16/16` shot cocok exact antara `shots.json` dan `KamarNomorTujuh.tsx`, 4×3 ketukan visual cocok 1:1 dengan `SFX-01/05/06/13`, layar ponsel `48,95 s` vs `SFX-10` `48,92 s`, SMS tidak tertutup subtitle. | **Parsial:** Rumus `frameAt()` & `DynamicSubtitle` siap pakai ulang; **tetapi** `shots.json` & `audio_cue_sheet.json` tidak dibaca runtime oleh `.tsx`, dan rekonsiliasi angka Indonesia + RMS onset snap masih di script khusus EP001. | 1. `tts/aligner.py` belum menormalisasi angka lisan Indonesia vs digit ASR (`2`→`dua`, `13,`→`tiga belas,`, `7.`→`tujuh.`) dan belum punya RMS post-pause onset snap.<br>2. `8` kata EP001 masih berstatus `needs_review` (termasuk `#100 tiga` conf `0,1357`).<br>3. Duplikasi manual timestamp di `SYNC_BEAT_SHEET.md`, `shots.json`, `audio_cue_sheet.json`, `build_audio_ep001.py`, `KamarNomorTujuh.tsx`, dan `export_ep001_subs.ts`.<br>4. Minor SRT wrapping: orphan word `tujuh.` (cue 4) & preposisi gantung `...tua di` → `lantai.` (cue 17–18).<br>5. Warna dinamis subtitle di-hardcode di `.tsx`, belum via rule palet data-driven. |
| **4. Kualitas & Spesifikasi Video** | **Ada (Tersebar):** `remotion.config.ts` (`png`, `angle`, `concurrency=2`), `DEFAULT_FPS=30` di `timing.ts`, resolusi `1080×1920` per `<Composition>` di `Root.tsx`, parameter FFmpeg H.264/AAC hardcoded di `render_ep001.mjs`. | **Ya:** Benchmark 6 s (`180` frame, `benchmark_6s_1080x1920.mp4`) + EP001 83 s (`2.490` frame) lolos `ffprobe` & full decode `ffmpeg`. | **Ya (100% terverifikasi):** `1080×1920` (`9:16`), `30/1 fps`, `2.490` frame, `83,000 s` (`<= 90 s`), H.264 High L4.0 `yuv420p` `bt709` `+faststart` (`2.344,1 kbps`), AAC-LC `48 kHz` stereo (`203,6 kbps`), `25,30 MiB`, `0` decode error. | **Sedang:** Output konsisten jika argumen `render_ep001.mjs` disalin tepat, namun belum ada preset/config terpusat atau generic CLI render di `package.json`. | 1. Tidak ada file konfigurasi spesifikasi video tunggal (`width`/`height`/`fps`/`max_duration`/`crf`/`audio_bitrate`).<br>2. Tidak ada hard-guard otomatis `<= 90 s` di tahap render (hanya *warning* di `tts/client.py`).<br>3. Durasi EP001 `83,0 s` sedikit melewati target awal lunak `60–80 s` (masih valid di bawah maks `90 s`, wajar karena aturan *narration-first* tanpa *time-stretch*).<br>4. Flag `-color_primaries`/`-color_trc` tidak tampak pada field output `ffprobe` (hanya `color_space: bt709`, `color_range: tv`). |
| **5. Kompatibilitas Hardware & Performa Render** | **Ada:** Strategi chunked `renderFrames()` (`chunkSize=500`, `concurrency=2`, resume-safe), ANGLE D3D11 (RX 570), `usePostComposerSync`, `preserveDrawingBuffer: true`, `REMOTION_TMP` diarahkan ke drive `D:`, muxing via system FFmpeg `9.0.2`. | **Ya:** Smoke stills (`13` still), benchmark 6 s (`2,93 fps`, `2.792,4 MB` Chrome WS), EP001 83 s (`2.490` frame, `5` chunk). | **Ya:** Render penuh `2.490` frame selesai stabil pada 1 sesi (`~509,9 s` render+encode; **`4,88 FPS` aritmetis**; `5,80 FPS` renderFrames saja; `~520,5 s` termasuk bundle = `4,78 FPS`). | **Sedang–Baik (dengan syarat cleanup disk):** Stabil untuk 1–9 video/hari (`~8,7 menit/video` render+encode ≈ `~78 menit` untuk 9 video), asalkan dijalankan di host (bukan sandbox untuk FFmpeg compositor) dan `.remotion-tmp/` dibersihkan rutin. | 1. **Tidak ada file log benchmark persisten** untuk render EP001 (`console.log` saja; metrik RAM/CPU/GPU tidak direkam pada EP001).<br>2. **`.remotion-tmp/` menumpuk `4,760 GiB`** (`3,687 GiB` PNG EP001 + `~1,0 GiB` 12 webpack bundle lama) tanpa auto-prune (~`33,2 GiB/hari` untuk 9 video).<br>3. `render_ep001.mjs` memanggil `selectComposition()` **2 kali** saat mode `--render`.<br>4. Env global OS `REMOTION_TMP` kosong (`C:\` hanya tersisa `18,22 GiB`).<br>5. `@remotion/compositor` `ffmpeg.exe` crash `0xC0000005` di sandbox. |
| **6. Kendali Kreatif & Produksi Multipart** | **Parsial (Dokumen lebih jauh dari kode):** Skill `/buat-short` (3 niche, 3/6/9/Custom 1–9, 1 judul/giliran, approve/reject), `content_registry.py` (dedup leksikal/n-gram + state machine), 3 template MD multipart (`STORY_BIBLE`, `CONTINUITY`, `EPISODE_OUTLINE`). | **Parsial:** `7/7` uji `content_registry` lulus; 3 klik live `ask_question` dry-run di Post-Phase 1. Batch >1 video, cabang UI `Custom`/`Reject`, literal `/buat-short`, dan serial multipart **belum diuji**. | **Minimal (1 standalone saja):** EP001 adalah 1 video standalone fiksi yang dimulai di luar `/buat-short`, tidak dicatat di `content_registry.json`, dan tidak menggunakan `STORY_BIBLE.md`/`CONTINUITY.md`/`EPISODE_OUTLINE.md`. | **Rendah untuk batch & multipart:** Standalone bisa diatur manual via chat; batch rutin & serial multipart **belum memiliki otomasi/kontrak data memadai**. | 1. **EP001 belum tercatat** di `production/content_registry.json` (`items: []`).<br>2. CLI `content_registry.py` hanya punya `validate` & `check` (tidak ada command mutasi).<br>3. **`propose_item()` hardcode `series_id=None` & `part_number=None`**; schema tidak punya `total_parts`, `previous_part_id`, `cliffhanger_hook`, `target_duration_s`.<br>4. **Bug dedup multipart:** `"Part 2"` diblokir terhadap `"Part 1"` (`title_seq_ratio = 0,9583 >= 0,85`, `composite_score = 0,6719 >= 0,48`).<br>5. `/buat-short` belum menyediakan langkah input topik/judul kustom, durasi, jumlah part, gaya narasi, atau preset subtitle.<br>6. Dedup hanya leksikal (parafrase sinonim murni lolos `0,1496`). |

---

### Detail Temuan Kunci Enam Kebutuhan (Bukti Aktual)

#### B.1. Voice Over — Pembedaan 4 Tingkat Pembuktian & Metrik Pacing Aktual

1. **Voice berhasil dihasilkan:** **TERBUKTI.** [narration_raw.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/narration_raw.wav) (`3.913.040` byte, `24.000 Hz`, mono, `16-bit PCM`, `81,360 s`, `-20,2 LUFS`, True Peak `-1,1 dBTP`, peak linear `0,871857`, RMS `0,08585`, `is_all_zero: false`, SHA-256 `f1c9a4de7daec10d...`) cocok *byte-for-byte* dengan entri cache [dd258032...wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/entries/dd25803296f8e5a180c369e7409d75e6caf249d73a366600a637b783d8e39990.wav). Dihasilkan dalam **1 live request** (`gemini-3.8-flash-tts`, `Charon`, `v1beta`, latensi `22,078 s`, `225` input tokens, `2.034` output tokens, `google-genai 3.7.0`).
   - *Catatan pacing aktual (`words.json`):* `119` kata lisan dalam `81,36 s` → **laju keseluruhan `1,463 kata/s` (`87,8 WPM`)**, **laju artikulasi aktif** (`119` kata / `47,830 s` total durasi kata) **`2,488 kata/s` (`149,3 WPM`)**, dan **proporsi jeda/hening `33,530 s` (`41,2%`)** termasuk `22` jeda `>= 0,8 s` (dua tag `<short pause>` menghasilkan jeda `0,97 s` setelah *"menoleh."* dan `1,55 s` setelah *"sendiri."*). Laju artikulasi aktifnya tepat di batas atas pedoman `2,0–2,5 kata/s` (`tts/config.py`), menunjukkan pengucapan **tidak lamban/mengantuk** melainkan padat dengan jeda dramatik horor.
   - *Catatan angka jumlah kata:* [dd258032...meta.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/entries/dd25803296f8e5a180c369e7409d75e6caf249d73a366600a637b783d8e39990.meta.json) mencatat `transcript_word_count: 123` karena `tts_transcript.split()` menghitung 2 tag `<short pause>` sebagai 4 token (`<short`, `pause>` ×2), sedangkan teks lisan bersih adalah **`119` kata** (`SCRIPT.md` & `words.json`).
   - *Catatan kejujuran auditif:* Audit read-only ini tidak mendengarkan audio secara subjektif; indikator kejelasan artikulasi didukung secara objektif oleh tingkat pengenalan `faster-whisper-small` (`107` exact + `4` fuzzy + `7` digit = `118` token ASR cocok) serta penerimaan hasil EP001 oleh pengguna.
2. **Voice berhasil diintegrasikan ke video:** **TERBUKTI.** Di-resample non-destruktif ke `48 kHz` stereo + HPF `65 Hz` ([narration_master.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/narration_master.wav), `81,360 s` identik — **nol *time-stretch/pitch-shift***), diangkat `+4,0 dB`, di-mix ke [ep001_final_mix.wav](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/ep001_final_mix.wav) (`83,000 s`), dan di-encode ke AAC-LC stereo di MP4 final.
3. **Konfigurasi performa suara dapat digunakan kembali:** **PARSIAL.** `tts/client.py`, `cache.py`, `quota.py`, `errors.py` solid dan teruji. Namun:
   - [narrator_voice_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json) masih berstatus `template_pending_verification_and_audition` (`voice_id: null`, `endpoint_verified: false`).
   - [NARRATOR_VOICE_BIBLE.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md) masih `TEMPLATE — BELUM AUDITION`.
   - [narrator_performance_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_performance_config.json) masih `draft_pending_user_review` (`voice_approval_status: PENDING_USER_AUDIO_EVALUATION`).
   - [tts/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) hanya memiliki `check`, `quota`, `cache`, `dry-run`, dan `align` (tidak ada subcommand `synthesize --live` meski docstring menyebut `--live`).
   - **Tiga skema `voice_direction` berbeda:** [voice_direction.template.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/voice_direction.template.json) (`blocks[]`, dibaca `voice_direction_to_blocks()`), `narrator_performance_config.json` (`14` field wajib pada `segment_annotation_required_fields`), dan [EP001 `voice_direction.json`](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/voice_direction.json) (`performance_segments[]` dengan `6` field, memakai `direction` alih-alih `delivery_instruction`).
   - Pada [.tts-quota-log.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/.tts-cache/.tts-quota-log.json) (`2026-12-06 PT`), tercatat `requests_reserved: 3`, `requests_succeeded: 2` (`AUD-01` + `EP001`), dan `requests_failed: 1` (event `b3ebd303e7fc`: `TTSAuthError` HTTP `403` dari proxy sandbox lokal `"not allowed by policy"` dengan **`released_slot: false`**). Kegagalan pre-network/proxy tersebut ikut memotong `1` slot RPD lokal (`rpd_remaining_today_pt: 7`, `usable: 6`), sehingga `run_tts_ep001.py` harus menambahkan workaround sentinel kedua `.live_network_dispatched`.
4. **Variasi emosi & gaya bicara benar-benar diuji:** **TERBATAS / BELUM PENUH.** `run_tts_ep001.py` mengirim **1 blok teks tunggal** dengan 1 string `speech_metadata_style`; ke-10 `performance_segments` (`SEG-01..SEG-10`) di `voice_direction.json` hanya menjadi metadata dokumentasi, bukan multi-block wire request (`TTSRequest.blocks`). Ke-4 eksperimen performa `PERF-T01..PERF-T04` di `narrator_performance_config.json` seluruhnya `executed: false`. Sebanyak `21` dari `22` `KNOWN_INLINE_VOCAL_TAGS`, variasi gaya `Urban Legend & Folklore`, variasi dokumenter `Kisah Nyata Misterius` (angka tahun, akronim `WIB/CCTV/KTP`, kata serapan), serta model `gemini-3.8-flash-lite-tts` (`enabled: false`) **belum pernah diuji live**.

#### B.3. Pembedaan Tiga Lapisan Validasi Sinkronisasi (EP001)

| Lapisan Validasi | Metode & Bukti Aktual | Status di EP001 | Otomatisasi |
| :--- | :--- | :--- | :--- |
| **1. Validasi Subtitle** | `validateZeroCumulativeDrift()` → `0` frame drift (`119/119` kata); `assertNoSubtitleBackground()` → `background: "none"`; `auditVisualClipping()` → `0` error safe-zone (`84/84/200/360 px`); `export_ep001_subs.ts` → `30` cue SRT (`1.805 B`) & karaoke VTT (`3.923 B`). *Catatan:* orphan `tujuh.` (cue 4, `0,34 s`) & preposisi gantung `...tua di` → `lantai.` (cue 17–18, `0,40 s`). | **PASS** *(catatan wrapping minor)* | Otomatis (library reusable, dipanggil script episode) |
| **2. Validasi Timing & Teknis Audio** | `ffprobe` & `ffmpeg ebur128` + `silencedetect`: `83,000 s` tepat, `-16,9 LUFS`, `LRA 5,8 LU`, Peak `-1,2 dBTP`, 1 silence tail `82,559–83,000 s` (`0,441 s`). Cross-check 15 cue SFX vs `words.json`: **10/15 cue** murni di jeda (`PAUSE`); **5 cue** memang tekstur/riser disengaja (`SFX-02/03/04` jam gain `0,075–0,08`, `SFX-08` klik kunci `37,24 s` di ekor `pintu.` `37,28 s`, `SFX-14` riser gain `0,11`). | **PASS** | Otomatis (`ffmpeg` / script audit) |
| **3. Validasi Kesesuaian Visual terhadap Cerita** | 18 preview stills (`scale 0.5`) → [EP001_preview_contact_sheet.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/preview/EP001_preview_contact_sheet.png), 4 full-res MP4 frame (`f0000`, `f1164`, `f1748`, `f2412`), dan [short_qa/report.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/preview/qa_final/short_qa/report.md) (`42` sheet @ 60 frame). *Diperiksa ulang secara visual pada audit ini:* poster frame 0 tajam tanpa fade hitam, SMS `f1748` tajam tanpa DOF dan bebas dari subtitle `bottom-center`, warna subtitle berganti gold → cyan → crimson. `15` frame `POPS` pada `short_qa` (`[4, 286, 575, 781, 1144, 1417, 1470–1473, 1651, 1761, 1763, 1890, 1947]`) berkorelasi dengan event terencana (layar ponsel menyala `f1470–1473`, SMS muncul `f1651`, sub-impact jolt `f1761/1763`, onset cue subtitle `f4/575/1417/1947`) yang belum didaftarkan di field `planned` pada `short_qa_shots.json`. | **PASS** *(diterima user)* | **Manual** (deteksi anomali frame otomatis, evaluasi semantik/cerita manual) |

#### B.6. Verifikasi Bug Dedup Multipart pada `scripts/content_registry.py`

Pengujian langsung fungsi `compute_lexical_similarity()` dari [content_registry.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/content_registry.py) terhadap pasangan sekuel hipotetis:
- **Item A:** `"Kamar Nomor Tujuh - Part 1"`
- **Item B:** `"Kamar Nomor Tujuh - Part 2"`
- **Hasil:** `title_seq_ratio = 0,9583` *(batas blokir `>= 0,85`)*, `tfidf_cosine = 0,6719`, `composite_score = 0,6719` *(batas blokir `>= 0,48`)*.
- **Dampak:** `propose_item()` akan melempar `RegistryError` (`near_duplicate_title` + `high_lexical_premise_overlap`) dan **menolak pendaftaran Part 2** dari serial yang sama karena `check_candidate()` belum mengenal `series_id` maupun `part_number` (dan `propose_item()` sendiri meng-hardcode `series_id = None, part_number = None`).

---

## 4. Tabel Workflow Produksi & Evaluasi Repeatability (12 Tahapan)

| Tahapan | Klasifikasi | Otomatis | Manual | Bukti | Kendala |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Input topik & preferensi pengguna** | **Manual** *(launcher parsial)* | Validasi enum `niche` (3), `story_type` (3), `requested_count` (`1–9`) via `content_registry.py`; `ask_question` di `/buat-short` Step 1–2. | Input topik/judul kustom, durasi target, jumlah part, gaya narasi, preset subtitle, dan seluruh eksekusi EP001 dilakukan manual via chat. | [buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md), [content_registry.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/content_registry.json) (`0` item) | EP001 tidak melewati `/buat-short` & belum tercatat di registry. CLI `content_registry.py` belum punya subcommand `start-session`/`propose`/`approve`. |
| **2. Pembuatan naskah** | **Manual** *(berbantuan template/agent)* | Template `SCRIPT.template.md`, `CHARACTER_BIBLE.template.md`, `STORY_BIBLE.template.md`, `CONTINUITY.template.md`. | Penulisan kreatif, pengecekan fakta (`true_story`), penyisipan `<short pause>`, penyesuaian tanda petik, persetujuan user. | [SCRIPT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/SCRIPT.md), [CHARACTER_BIBLE.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/CHARACTER_BIBLE.md) | Belum ada *scaffolder* folder episode otomatis maupun validator panjang/kontinuitas antar-part. |
| **3. Penentuan voice direction** | **Manual** | `tts/client.py` memvalidasi *strict transcript guard* & wire contract `v1beta`. | Penyusunan `speech_metadata_style` dan pemetaan `performance_segments` (`SEG-01..SEG-10`). | [voice_direction.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/voice_direction.json), [voice_direction.template.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/voice_direction.template.json) | 3 skema berbeda tidak saling kompatibel; `performance_segments` belum terhubung ke `TTSRequest.blocks`. |
| **4. Produksi / pengambilan voice-over** | **Otomatis dengan pemeriksaan manual** *(script kustom)* | `GeminiTTSClient.synthesize()`: cache SHA-256, `QuotaManager`, validasi RIFF/WAVE, penyimpanan immutable. | Menulis/menyesuaikan `run_tts_ep001.py`, menjalankan di luar sandbox (izin network), mengecek dashboard AI Studio sebelum dispatch. | [run_tts_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/run_tts_ep001.py), [narration_meta.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/narration_meta.json) | `tts/cli.py` **tidak punya** command `synthesize --live`. Blokir HTTP 403 proxy lokal memakan `1` slot RPD lokal. |
| **5. Word-level alignment** | **Otomatis dengan pemeriksaan manual** *(tambalan kustom)* | `python -m tts.cli align` (`faster-whisper-small` CPU `int8`, bypass PyAV via `wave`). | Menulis `finalize_words_ep001.py` untuk memetakan `8` kata angka Indonesia (`2`, `13,`, `3`, `7.`), split akustik `13,` di `6,78 s`, `18` RMS onset snap, override token `#42`, tag `emphasis`/`delivery`, dan verifikasi `8` kata `needs_review`. | [words_raw.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/subtitles/words_raw.json), [words.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/subtitles/words.json), [finalize_words_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/finalize_words_ep001.py) | Normalisasi angka Indonesia & RMS onset snap belum dimasukkan ke `tts/aligner.py` sehingga setiap naskah berangka akan gagal cocok sebagian. |
| **6. Pembuatan scene & shot** | **Manual** | `InkPass`, `usePostComposerSync`, `DynamicSubtitle`, `timing.ts`, `clipping.ts`. | Desain & coding penuh 5 stage 3D, karakter 2D Canvas, tekstur, gerak kamera, lighting, dan registrasi di `Root.tsx` (`4.128` LOC manual). | [KamarNomorTujuh.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/KamarNomorTujuh.tsx), [characters.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/characters.ts), [textures.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/ep001_kamar_nomor_tujuh/textures.ts) | Paling padat karya per episode; belum ada perpustakaan *shared stage/prop/rig* lintas episode di luar `ep001_kamar_nomor_tujuh/`. |
| **7. Penentuan SFX & BGM** | **Manual** *(library eksternal: belum terisi)* | `audio_library plan/search/check-gate/approve/generate-credits` siap pakai secara kode. | Pada EP001: desain & coding DSP NumPy `14` aset sumber + 15 cue manual di `build_audio_ep001.py` (`749` LOC). Untuk jalur eksternal: unduh browser manual + simpan bukti lisensi + `import` + `approve`. | [build_audio_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/build_audio_ep001.py), [audio_cue_sheet.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/audio_cue_sheet.json) | `0` aset `approved` di `audio_library`. Tidak ada mixer generik berbasis `audio_cue_sheet.json` + `audio_mixing_config.json`. |
| **8. Penyusunan timeline** | **Manual** | `frameAt()` & `validateZeroCumulativeDrift()` memastikan nol drift per record. | Menyusun `SYNC_BEAT_SHEET.md` (6 kanal), `shots.json`, dan menyalin timestamp secara manual ke `build_audio_ep001.py`, `KamarNomorTujuh.tsx`, serta `export_ep001_subs.ts`. | [SYNC_BEAT_SHEET.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/work/SYNC_BEAT_SHEET.md), [shots.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/shots.json) | Tidak ada *single source of truth* yang dibaca runtime oleh scene & mixer; rawan inkonsistensi saat revisi timing. |
| **9. Ekspor subtitle** | **Otomatis dengan pemeriksaan manual** | `buildSubtitleCues()`, `auditVisualClipping()`, `exportToSrt()`, `exportToVtt()` sepenuhnya deterministik. | Menulis wrapper per episode (`export_ep001_subs.ts`) dengan `positionOverrides` manual, lalu mengecek pemenggalan baris. | [export_ep001_subs.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/export_ep001_subs.ts), [EP001.srt](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/subtitles/EP001_Kamar_Nomor_Tujuh.srt), [EP001.vtt](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/subtitles/EP001_Kamar_Nomor_Tujuh.vtt) | Belum ada CLI generik `--words <path> --out-dir <path>`; `package.json` hanya punya `export:subtitles` untuk data dummy. |
| **10. Rendering (PNG intermediate)** | **Otomatis dengan pemeriksaan manual** *(script kustom)* | `bundle()` + chunked `renderFrames()` (`chunkSize=500`, `concurrency=2`, resume-safe via `findExistingFrame()`), redirect `REMOTION_TMP` ke `D:`. | Menyesuaikan `render_ep001.mjs` (composition ID, daftar still frames, path output), preview visual 18 stills + approval gate user, cleanup manual `.remotion-tmp/`. | [render_ep001.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/render_ep001.mjs), [EP001_preview_contact_sheet.png](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/preview/EP001_preview_contact_sheet.png) | Tidak ada CLI render episode generik; tidak menyimpan log benchmark/telemetri; `3,69 GiB` PNG tertinggal tanpa auto-prune. |
| **11. Encoding & muxing MP4** | **Otomatis sepenuhnya** *(di dalam script kustom)* | Pemanggilan `execFileSync("ffmpeg", ...)` otomatis di akhir `render_ep001.mjs --render` (`libx264 -preset medium -crf 20`, `aac 192k`, `+faststart`, `-shortest`). | Tidak ada setelah `--render` dijalankan (namun parameter FFmpeg di-hardcode di script episode; copy `ep001_final_mix.wav` ke `public/` dilakukan oleh `build_audio_ep001.py`). | [render_ep001.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/render_ep001.mjs#L213-L265), [EP001_FINAL.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/out/EP001_Kamar_Nomor_Tujuh_FINAL.mp4) | Membutuhkan system FFmpeg `9.0.2` (bypass bundled compositor FFmpeg yang crash `0xC0000005` di sandbox). |
| **12. QA & final output** | **Otomatis dengan pemeriksaan manual** | `finalize_manifest_and_qa.py` (`ffprobe`, full decode, `ebur128`, `silencedetect`, 4 PNG sample, SHA-256 manifest) + `short_qa.py` (per-frame stats, 42 contact sheet). | Pemeriksaan visual frame & contact sheet, evaluasi `15` `POPS`, pembuatan file `short_qa_shots.json`, adaptasi hardcoded metadata & path di `finalize_manifest_and_qa.py`. | [qa_report.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/preview/qa_final/qa_report.json), [report.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/preview/qa_final/short_qa/report.md), [ASSET_MANIFEST.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/ASSET_MANIFEST.json) | `finalize_manifest_and_qa.py` spesifik EP001; `short_qa.py` tidak membaca format `shots.json` studio secara langsung (perlu konversi ke `{"shots":[{"id", "a", "b"}]}`). |

### Ringkasan Langkah Khusus EP001 di Luar Pipeline Normal

Keberhasilan EP001 bergantung pada **8 langkah khusus** berikut yang **belum** menjadi bagian dari pipeline generik:
1. Pembuatan `7` script khusus episode (`1.885` LOC total) di `production/ep001_kamar_nomor_tujuh/`.
2. Workaround sentinel ganda `.live_network_dispatched` di `run_tts_ep001.py` untuk melewati blokir proxy sandbox HTTP `403`.
3. Mapping manual `8` kata angka Indonesia + split akustik compound token `'13,'` pada lembah RMS `6,78 s` + override manual token `#42` (`"Pak...`, geser `+600 ms`).
4. Sintesis offline `14` WAV sumber via pure NumPy DSP (`build_audio_ep001.py`) sebagai pengganti `audio_library` yang masih memiliki `0` aset `approved`.
5. Bypass `renderMedia()` internal Remotion → memakai chunked `renderFrames()` (`chunkSize=500`, `muteAudio: true`) + system `ffmpeg 9.0.2`.
6. Penulisan file konversi manual `short_qa_shots.json` karena format `shots.json` (`start_frame`/`end_frame`) berbeda dari format input `short_qa.py` (`a`/`b`).
7. Hardcode warna dinamis subtitle (`#F5CB4C` → `#66E3FF` → `#FF5765`) langsung di `KamarNomorTujuh.tsx` alih-alih melewati preset/palet berbasis data.
8. Melewati launcher `/buat-short` dan pencatatan `production/content_registry.json`.

---

## 5. Hasil Benchmark Hardware & Rekonsiliasi Angka

### Spesifikasi Target & Kondisi Disk Aktual

- **Target Hardware (terkonfirmasi dari [PHASE1_INSTALLATION_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE1_INSTALLATION_REPORT.md) & [shorts-studio-workflow/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md)):** AMD Ryzen 5 2400G · RAM 16 GB · AMD Radeon RX 570 4 GB (`ANGLE Direct3D11 vs_5_0 ps_5_0`, `WebGL 2.0`, `maxSamples: 8`, `maxTex: 16384`) · Windows 11 (`NT 10.0.26200.0`). *(Catatan: `Get-CimInstance` dibatasi oleh sandbox saat audit sehingga probe WMI live tidak tersedia.)*
- **Tooling:** Remotion `4.0.548`, Three.js `0.179.1`, R3F `9.8.2`, `@react-three/postprocessing 3.2.2`, Node.js `v24.18.0`, FFmpeg `9.0.2-full_build-www.gyan.dev`, Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`.
- **Kapasitas Disk Live (`shutil.disk_usage`, `2026-12-07`):**
  - Drive `C:\`: `218,45 GiB` terpakai / `236,67 GiB` — **sisa `18,22 GiB`**
  - Drive `D:\`: `75,98 GiB` terpakai / `223,56 GiB` — **sisa `147,58 GiB`**

### Verifikasi Sumber Log & Rekonstruksi Timestamp EP001

**Temuan audit log:** Tidak ada file log teks/JSON benchmark persisten untuk render EP001 di seluruh workspace (`render_ep001.mjs` hanya mencetak ke stdout via `console.log`). Namun seluruh artefak aktual masih utuh di disk dengan timestamp NTFS presisi milidetik:
- Webpack bundle: `cartoon-short-kit/.remotion-tmp/remotion-webpack-bundle-OLF5Ak` (`116,9 MiB`, `ctime 02:40:37.669`, `mtime 02:40:44.783` → durasi **`7,11 s`**)
- `2.490` PNG intermediate lossless (`1080×1920`, total **`3.958.748.710` byte / `3,687 GiB` / `3.775,4 MiB`**): `cartoon-short-kit/.remotion-tmp/ep001_final_frames_1080x1920/element-*.png`
- Output MP4 final: `production/ep001_kamar_nomor_tujuh/out/EP001_Kamar_Nomor_Tujuh_FINAL.mp4` (`ctime 02:47:58.047`, `mtime 02:49:18.158`)

#### Rincian Per-Chunk `renderFrames()` (`concurrency=2`, `ANGLE D3D11`, `scale=1`)

| Chunk | Rentang Frame | Jumlah | PNG Pertama (`mtime`) | PNG Terakhir (`mtime`) | Span Chunk (`s`) | Gap Restart Sebelum Chunk (`s`) | Kecepatan In-Chunk (`FPS`) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | `0000 – 0499` | `500` | `02:40:52.844` | `02:42:16.115` | `83,27` | `~4,5` *(estimasi boot `t0`)* | `6,00` |
| 2 | `0500 – 0999` | `500` | `02:42:20.902` | `02:43:55.168` | `94,27` | `4,79` | `5,30` |
| 3 | `1000 – 1499` | `500` | `02:43:58.882` | `02:45:18.940` | `80,06` | `3,71` | `6,25` |
| 4 | `1500 – 1999` | `500` | `02:45:22.627` | `02:46:42.436` | `79,81` | `3,69` | `6,26` |
| 5 | `2000 – 2489` | `490` | `02:46:46.280` | `02:47:57.709` | `71,43` | `3,84` | `6,86` |
| **Total** | **`0000 – 2489`** | **`2.490`** | **`02:40:52.844`** | **`02:47:57.709`** | **`408,83` *(aktif)*** | **`16,03` *(4 gap antar-chunk)*** | **`6,09` *(aktif)*** |

#### Rekonsiliasi Definisi `509,9 s` vs `5,80 FPS` vs `4,88 FPS`

| Metrik / Definisi Fase | Rumus / Sumber di [render_ep001.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/render_ep001.mjs) | Durasi (`s`) | Throughput Aritmetis (`2.490 / s`) | Penjelasan |
| :--- | :--- | :---: | :---: | :--- |
| **Active in-chunk PNG write** | Jumlah 5 span chunk (`mtime` file) | `408,83 s` | **`6,09 FPS`** | Murni penulisan frame di dalam chunk (tanpa restart Chrome antar-chunk). |
| **First PNG → Last PNG** | `02:40:52.844 → 02:47:57.709` | `424,87 s` | **`5,86 FPS`** | Termasuk `16,03 s` (4 jeda restart Chrome antar-chunk), tanpa boot chunk 1. |
| **Fase `renderFrames()` saja** *(angka `5,80 FPS` laporan lama)* | `t0` (`L140`, `~02:40:48,3`) → `onFrameUpdate` (`L190`, `doneTotal=2490`) | **`~429,4 s`** | **`5,80 FPS`** | **Asal angka `5,80 FPS`:** hanya mengukur render PNG (`424,87 s` + `~4,5 s` boot chunk 1). **Tidak** mencakup encode FFmpeg atau webpack bundle. |
| **Fase encoding FFmpeg saja** | `02:47:57.709` (PNG akhir) → `02:49:18.158` (MP4 `mtime`) | **`80,45 s`** *(ctime→mtime `80,11 s`)* | **`~30,95 FPS`** *(encode speed)* | `libx264 -preset medium -crf 20` + `aac 192k` + `+faststart` (system FFmpeg `9.0.2`). |
| **`renderFrames()` + Encoding** *(angka `509,9 s` laporan lama)* | `totalSec` (`L264`: `429,4 + 80,45 s`) | **`~509,9 s`** *(`505,31 s` dari PNG #1)* | **`4,88 FPS`** *(`4,93 FPS` dari PNG #1)* | **Kecepatan aritmetis yang benar untuk `509,9 s` adalah `4,88 FPS` (`4,883 FPS`), BUKAN `5,80 FPS`.** |
| **Total wall-clock script (Bundle → MP4)** | `OLF5Ak ctime 02:40:37.669 → MP4 mtime 02:49:18.158` | **`520,49 s`** *(8 m 40 d)* | **`4,78 FPS`** | Mencakup webpack `bundle()` (`7,11 s`) + `2× selectComposition()` (`~3,5 s`) + `renderFrames` + FFmpeg encode. |

> **Perbandingan dengan Benchmark 6 s ([benchmark_report.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/out/benchmark/benchmark_report.json)):** `TechnicalBenchmark6s` (`180` frame, `renderMedia`) berjalan `61,38 s` (`2,93 FPS`, `bundle 7,87 s`, peak Node RSS `197,9 MB`, midpoint Chrome total working set `2.792,4 MB`). EP001 lebih cepat secara rata-rata (`4,88 FPS` render+encode) karena overhead startup browser diamortisasi di atas `2.490` frame (5 chunk × ~500 frame). Telemetri CPU/GPU/RAM khusus EP001 **tidak tersedia** karena tidak direkam saat render.

#### Inventaris Penyimpanan Sementara (`.remotion-tmp/`)

Total ruang terpakai saat ini di `cartoon-short-kit/.remotion-tmp/`: **`4,760 GiB`**:
- `ep001_final_frames_1080x1920/` (`2.490` PNG): **`3.775,4 MiB` (`3,687 GiB`)**
- `12` folder `remotion-webpack-bundle-*` tertinggal (`2026-12-06` & `2026-12-07`, `51–117 MiB`/folder): **`~1.015,4 MiB` (`~0,992 GiB`)**
- `5` folder `puppeteer_dev_chrome_profile-*`: **`~69,0 MiB`**
- `remotion-v4.0.548-assets*` & `_probe5_frames/`: **`~18,6 MiB`**

*Proyeksi batch 9 video/hari (`~83 s` masing-masing):*
- Waktu render+encode murni: `9 × 8,7 menit` ≈ **`78 menit`** *(di luar penulisan naskah, coding visual, audio, preview, QA)*.
- Konsumsi disk intermediate **tanpa cleanup**: `9 × 3,69 GiB` ≈ **`33,2 GiB/hari`** (+ `~1 GiB` webpack bundle). Drive `D:\` (`147,58 GiB` free) hanya menampung **~4 batch** jika tidak dibersihkan.

---

## 6. Status License dan Audio Assets

### 6.1. Audio Prosedural EP001 (Koreksi Jumlah Aset & Verifikasi Provenance)

- **Koreksi faktual jumlah aset:** Pertanyaan audit menyebut *"12 aset audio pendukung"*. Pemeriksaan langsung terhadap `production/ep001_kamar_nomor_tujuh/audio/sfx_ambience/` dan [audio_cue_sheet.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/audio/audio_cue_sheet.json) menunjukkan:
  - **`12` file spot SFX unik:** `clock_tick.wav`, `clock_tock.wav`, `door_knock_3x_close.wav`, `door_knock_3x_distant.wav`, `door_knock_3x_heavy.wav`, `door_open_creak.wav`, `key_jingle.wav`, `lock_turn.wav`, `phone_msg_chime.wav`, `phone_screen_on.wav`, `twist_riser.wav`, `twist_sub_impact.wav`. *(Raw peak `key_jingle.wav` & `lock_turn.wav` berada di `-0,01 dBFS`, lalu diturunkan gain `0,11` & `0,20` saat mixing.)*
  - **`2` file continuous bed unik:** `ambient_drone.wav` (`83,0 s`, `-17,8 LUFS` raw → diturunkan ke `-20,5 dB` di bawah narasi + sidechain ducking maks `-4,0 dB`), `night_room_tone.wav` (`83,0 s`, `-22,6 LUFS` raw → `-29,0 dB` di bawah narasi).
  - **`1` file stem gabungan hasil render:** `ep001_audio_bed.wav` (`83,0 s`, `-30,2 LUFS`, Peak `-8,1 dBTP`).
  - **Total = `14` aset sumber prosedural + `1` stem gabungan = `15` file WAV** (seluruhnya terdaftar di [ASSET_MANIFEST.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/ASSET_MANIFEST.json) dan **31/31 file manifest cocok 100% SHA-256 & ukuran byte**).
- **Bukti provenance 100% sintesis lokal (BUKAN pihak ketiga):**
  1. [build_audio_ep001.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/build_audio_ep001.py) hanya mengimpor `json`, `math`, `subprocess`, `wave`, `pathlib`, dan `numpy` (`0` referensi network `urllib`/`requests`/`httpx`/`socket`/`curl`/`wget`). Satu-satunya file audio input yang dibaca adalah `audio/narration_raw.wav`.
  2. **Hash overlap = `0`** terhadap `17` file media legacy di `cartoon-short-kit/public/audio-library/`.
  3. **Hash overlap = `0`** terhadap `78` hash di `production/audio-library/manifests/internal_isolated_hashes.json`.
  4. Dinyatakan eksplisit sebagai `original_local_procedural_synthesis` — **BUKAN** aset Sonniss, BigSoundBank, ZapSplat, Mixkit, Pixabay, OpenGameArt, maupun *legacy quarantine*. **Tidak memerlukan atribusi pihak ketiga.**
- **Ketidakkonsistenan label kecil:** `audio_cue_sheet.json` baris `13` mencatat `"narration_raw_lufs": -20.4`, padahal `build_audio_ep001.py` baris `567` mengukur `MASTER_NARR` (`narration_master.wav`, terverifikasi live `-20,4 LUFS` setelah HPF 65 Hz). `narration_raw.wav` asli terverifikasi live **`-20,2 LUFS`** (sesuai `AUDIO_CUE_SHEET.md`).

### 6.2. Status External Audio Library & License Gate (`audio_library/`)

Verifikasi langsung melalui `python -m audio_library status` dan `verify-integrity`:

| Komponen / Sumber | Status Aktual | Jumlah Aset | Catatan Lisensi & Kepatuhan |
| :--- | :--- | :---: | :--- |
| **Active Approved Library** (`production/audio-library/approved/`) | **KOSONG** | **`0`** | Hanya berisi `.gitkeep` pada `ambience/`, `bgm/`, `foley/`, `sfx/`. |
| **Inbox / Pending Review / Rejected** | **KOSONG** | **`0`** | Belum ada unduhan manual baru yang diimpor. |
| **Sonniss (`#GameAudioGDC`)** | Whitelisted (`import` manual only) | `0` | Version resolver 3 revisi berdasarkan **`download_date`** (`pre_2024_amendment`, `amended_2024-01-28`, `v2.0 effective_2026-08-27`); dilarang upload/training AI; pisah `license_reasons` vs `studio_policy_reasons`. |
| **BigSoundBank** | Whitelisted (`import` manual only) | `0` *(+16 legacy)* | CC0 1.0 per-aset (`Free and Royalty Free`), wajib URL halaman spesifik (homepage ditolak). |
| **ZapSplat** | Whitelisted (`import` manual only) | `0` | 3 tier: `basic` (wajib MP3 + atribusi resmi + konfirmasi batas unduh), `premium` (bukti tanggal aktif), `cc0` (bukti label CC0 per-aset). |
| **Legacy Blocked (`asset_registry.json:legacy_assets`)** | **DIBLOKIR dari auto-selection** | **`43`** | `25` Mixkit (`quarantined`), `16` BigSoundBank (`legacy_review`), `2` OpenGameArt (`1 quarantined`, `1 legacy_review`). `verify-integrity`: **`43/43` cocok SHA-256 (`ok: true`)**. Total blocked hashes terindeks: **`130`**. |
| **File fisik legacy di `cartoon-short-kit/public/audio-library/`** | **Masih ada di disk** *(non-destruktif)* | **`17` media** | Tidak terpakai EP001 (`0` overlap). Tetap berisiko ter-referensi manual via `staticFile()` bila developer lupa memeriksa registry. |

- **Kemampuan mengelola aset untuk produksi berikutnya:**
  - **Jika memakai jalur eksternal:** Mesin License Gate, `planner.py`, `attribution.py`, dan `record-usage` sudah siap secara kode, namun **produksi tidak bisa memakai jalur ini sebelum user mengunduh file manual dari situs whitelist, menyimpan bukti lisensi, menjalankan `import`, dan menyetujui via `approve`**.
  - **Jika memakai jalur sintesis lokal:** Aman secara lisensi (100% orisinal), **namun** belum terintegrasi sebagai entri terdaftar di `audio_library` dan belum punya library DSP reusable di luar `build_audio_ep001.py` (`cartoon-short-kit/audio-kit/` adalah template Bridge upstream dengan standar musik `+3 dB` yang tidak sesuai aturan studio).

---

## 7. Daftar Blocker

*(Tidak mencakup usulan perubahan gaya visual; baseline Moody Editorial 2D-on-3D dipertahankan utuh.)*

### P0 — Menghalangi Produksi Berulang / Jalur Resmi Tanpa Workaround

> **Catatan cakupan P0:** Untuk memproduksi **1 episode standalone secara manual** (meniru pola EP001 dengan meng-copy script kustom & sintesis NumPy lokal), **tidak ada P0 absolut yang menghentikan total**. Namun, **3 item berikut adalah P0 nyata untuk menjalankan pipeline resmi `/buat-short` yang *repeatable* tanpa workaround ad-hoc:**

1. **`P0-1` — Ketiadaan CLI produksi generik (`tts.cli synthesize --live` & episode runner):**
   - *Bukti:* [tts/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) tidak memiliki subcommand live synthesis; [cartoon-short-kit/package.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/package.json) tidak punya script `render:episode`, `stills:episode`, atau `export:episode-subs`. EP001 memerlukan `7` script kustom (`1.885` LOC).
   - *Dampak:* Setiap episode baru memaksa duplikasi dan pengeditan manual 7 file script dengan risiko tinggi salah path, salah composition ID, atau salah parameter FFmpeg.
2. **`P0-2` — External `audio_library` memiliki `0` aset `approved`:** *(P0 kondisional bila mengikuti `/buat-short` Step 5 tanpa sintesis NumPy lokal)*
   - *Bukti:* `audio_library status` → `approved_selectable_count: 0`. `validate_project_audio_plan()` mengembalikan `ready_for_render: false` untuk setiap kebutuhan `high`/`critical` yang belum terpenuhi.
   - *Dampak:* Episode berikutnya yang membutuhkan BGM/SFX eksternal realistis terhenti di tahap audio sampai user melakukan unduhan manual + bukti lisensi + `import` + `approve`.
3. **`P0-3` — Jalur serial multipart terblokir oleh `content_registry.py`:** *(P0 kondisional untuk cerita bersambung)*
   - *Bukti:* `propose_item()` meng-hardcode `series_id = None, part_number = None` ([content_registry.py:299-300](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/content_registry.py#L299-L300)), CLI tidak punya command mutasi, dan `check_candidate()` menolak `"Part 2"` terhadap `"Part 1"` (`title_seq_ratio = 0,9583 >= 0,85`, `composite_score = 0,6719 >= 0,48`).
   - *Dampak:* Serial multipart tidak dapat didaftarkan atau dijaga kontinuitasnya melalui sistem registry resmi.

### P1 — Mengurangi Kualitas, Reliabilitas, atau Efisiensi Operasional

1. **`P1-1` — `production/content_registry.json` kosong (EP001 belum terdaftar):** Risiko duplikasi ide/judul dan hilangnya riwayat produksi nyata.
2. **`P1-2` — Konfigurasi narator tidak sinkron & 3 skema `voice_direction` berbeda:** `narrator_voice_config.json` masih `voice_id: null` / `PENDING_AUDITION`, `narrator_performance_config.json` masih `draft_pending_user_review`, dan EP001 `voice_direction.json` tidak kompatibel dengan `voice_direction_to_blocks()` maupun template.
3. **`P1-3` — Kegagalan pre-network/proxy HTTP 403 mengonsumsi slot RPD lokal:** Event `b3ebd303e7fc` (`released_slot: false`) mengurangi kuota harian lokal dari `9` usable menjadi `8` usable tanpa menyentuh server Google — berbahaya untuk target batch `9` video/hari (`10` RPD, `1` reserve).
4. **`P1-4` — `tts/aligner.py` belum menangani angka lisan Indonesia & RMS onset snap:** Setiap naskah dengan angka/jam/tahun menyebabkan `unaligned_reference_words` (`8/119` kata pada EP001) dan onset karaoke lebih awal `100–600 ms` pasca-jeda bila tidak ditambal manual.
5. **`P1-5` — Tidak ada *single source of truth* runtime untuk timeline & mixing:** `KamarNomorTujuh.tsx` tidak membaca `shots.json`/`audio_cue_sheet.json`, dan `build_audio_ep001.py` tidak membaca `docs/audio_mixing_config.json`. Revisi timing satu shot harus disinkronkan manual di 4–6 file.
6. **`P1-6` — Akumulasi `.remotion-tmp/` (`4,760 GiB`) tanpa auto-prune & tanpa log benchmark persisten:** Pada batch 9 video/hari, PNG intermediate menghabiskan `~33,2 GiB/hari` di `D:\` (`147,58 GiB` free), `C:\` sisa `18,22 GiB` (`REMOTION_TMP` global OS belum diset), dan tidak ada JSON telemetri/benchmark yang tersimpan setelah render.
7. **`P1-7` — Variasi performa TTS belum diuji live:** `TTSRequest.blocks` (multi-block), `21` inline tag lain, `PERF-T01..T04`, serta niche `folklore` & `true_story` (angka tahun/akronim `WIB/CCTV/KTP`) belum diverifikasi live.
8. **`P1-8` — `17` file media legacy masih berada di `cartoon-short-kit/public/audio-library/`:** Meskipun diblokir di registry, keberadaannya di direktori `public/` Remotion rawan terpakai secara tidak sengaja oleh `staticFile()` saat coding manual.
9. **`P1-9` — Tidak ada repositori Git (`.git` tidak ada):** `.gitignore` tersedia untuk melindungi `.env` dan `.tts-cache/`, tetapi workspace belum diinisialisasi sebagai repo Git sehingga tidak ada *version control* / rollback aman antar-episode.

### P2 — Peningkatan Opsional

1. **`P2-1` — Pemenggalan baris subtitle (`subtitle.layout.ts`):** Mencegah *orphan word* tunggal (`tujuh.` cue 4) dan preposisi gantung (`...tua di` → `lantai.` cue 17–18).
2. **`P2-2` — Kompatibilitas skema `short_qa.py` & `planned` flash/jolt:** Agar `short_qa.py` bisa langsung membaca `shots.json` studio dan menandai event terencana (`phone wake`, `impact jolt`) supaya tidak dilaporkan sebagai `POPS`.
3. **`P2-3` — Panggilan `selectComposition()` ganda di `render_ep001.mjs`:** Menghemat ~`2–3 s` overhead startup per render.
4. **`P2-4` — Koreksi label `"narration_raw_lufs"` & `color_primaries`/`color_trc`:** Pisahkan `narration_raw_lufs` (`-20,2`) vs `narration_master_lufs` (`-20,4`), dan pastikan metadata `bt709` primaries/trc tertulis eksplisit jika diperlukan.
5. **`P2-5` — Ekspansi menu `/buat-short` & *shared visual kit*:** Menambahkan opsi topik/judul kustom, target durasi, jumlah part, dan preset subtitle di `/buat-short`, serta mengekstrak helper *Moody Editorial 2D-on-3D* (`textures`, `lighting`, prop umum) ke folder shared tanpa mengubah gaya visual EP001.
6. **`P2-6` — Semantic embedding offline untuk `content_registry.py`:** Menangani deteksi parafrase sinonim murni (`0,1496` pada uji leksikal).

---

## 8. Keputusan Akhir

### **`READY WITH MANUAL WORKAROUNDS.`**

#### Alasan Berbasis Bukti Aktual

1. **Mengapa BUKAN `NOT READY — BLOCKERS IDENTIFIED`:**
   Seluruh fondasi teknis untuk memproduksi YouTube Short berkualitas *Moody Editorial 2D-on-3D* **sudah bekerja dan terbukti nyata** pada [EP001_Kamar_Nomor_Tujuh_FINAL.mp4](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/ep001_kamar_nomor_tujuh/out/EP001_Kamar_Nomor_Tujuh_FINAL.mp4) (`1080×1920`, `30 FPS`, `83,000 s`, `2.490` frame, `0` decode/black/frozen error, `-16,9 LUFS`, `-1,2 dBTP`, `31/31` SHA-256 valid, `61` pytest + `9/9` TS unit test + `7/7` registry test + `19/19` skill + `tsc --noEmit` lulus), dan diterima oleh pengguna sebagai baseline kreatif. Episode 002 (standalone) **dapat diproduksi** pada hardware aktual (`Ryzen 5 2400G / 16 GB RAM / RX 570 4 GB`, `~8,7 menit` render+encode).
2. **Mengapa BUKAN `READY FOR REPEATABLE PRODUCTION`:**
   Proses produksi EP001 masih bertumpu pada **banyak workaround manual & kode sekali pakai** (`1.885` LOC 7 script khusus + `4.128` LOC kode scene manual, bypass `/buat-short` dan `content_registry.json`, bypass `tts/cli.py`, bypass `audio_library` yang masih `0` approved, rekonsiliasi angka Whisper manual, hardcode timeline tanpa membaca JSON, tanpa auto-prune `.remotion-tmp` `4,760 GiB`, tanpa log benchmark persisten), dan **produksi multipart serta batch 3–9 video belum terbukti** (malah memiliki bug blokir sekuel `"Part 2"` di `content_registry.py`).

#### Rekomendasi Langkah Minimum Sebelum Produksi Episode Berikutnya (EP002)

*(Diurutkan berdasarkan dampak tertinggi dengan perubahan seminimal mungkin; **belum** dieksekusi karena scope lock read-only.)*

1. **Sinkronkan state pasca-EP001:** Catat EP001 ke `production/content_registry.json` (`status: "rendered"`) dan perbarui status `Charon` / `gemini-3.8-flash-tts` di `docs/narrator_voice_config.json` (setelah konfirmasi final user bahwa `Charon` dikunci).
2. **Buat 4 CLI/runner generik dari script EP001:** Tambahkan `synthesize --live` (single-shot + lock sentinel) ke `tts/cli.py`, serta promosikan `render_ep001.mjs` (plus simpan `render_benchmark.json`), `export_ep001_subs.ts`, dan `finalize_manifest_and_qa.py` menjadi script berparameter `--episode <dir> --comp <id>` (serta opsi prune PNG intermediate setelah QA lulus).
3. **Satukan skema `voice_direction.json` & pindahkan normalisasi angka + RMS snap ke `tts/aligner.py`:** Agar naskah Indonesia yang mengandung angka/jam/tahun tidak lagi memerlukan script penambal manual per episode.
4. **Tentukan strategi audio pendukung EP002:**
   - *Jalur library eksternal:* Unduh manual paket inti awal (minimal 1–2 BGM dark ambient + 5–10 SFX umum) dari Sonniss/BigSoundBank/ZapSplat beserta bukti lisensi, lalu `import` + `approve` ke `production/audio-library/`.
   - *Jalur sintesis lokal:* Ekstrak fungsi DSP & mixer `build_audio_ep001.py` menjadi modul reusable yang membaca `docs/audio_mixing_config.json` dan `audio_cue_sheet.json`.
5. **Khusus jika EP002 adalah serial multipart / batch:** Tambahkan subcommand tulis di `scripts/content_registry.py`, buka parameter `series_id`/`part_number`/`total_parts` di `propose_item()`, dan kecualikan pasangan dalam `series_id` yang sama pada `check_candidate()`.
6. **Bersihkan `.remotion-tmp/` lama (setelah persetujuan user):** Membebaskan hingga `~4,76 GiB` di drive `D:\` sebelum render berikutnya.

---

## Lampiran — Bukti Verifikasi Read-Only & Scope Lock

Seluruh perintah berikut dijalankan dalam mode read-only pada `2026-12-07` tanpa panggilan jaringan Gemini API, tanpa render ulang, tanpa unduhan, dan tanpa modifikasi file produksi:

| Pemeriksaan | Hasil |
| :--- | :--- |
| `.\.venv-tts\Scripts\python.exe -m tts.cli check` | `EXIT=0` · `google-genai 3.7.0`, `env_file_exists: true`, `api_key_present: true`, `rpd_used_today_pt: 3` (`2` sukses + `1` gagal HTTP 403), `cache entry_count: 2` (`4.771.840 B`) |
| `.\.venv-tts\Scripts\python.exe -m audio_library status` | `EXIT=0` · `total_assets: 0`, `approved_selectable_count: 0`, `legacy_blocked_count: 43`, `total_blocked_hashes_indexed: 130` |
| `.\.venv-tts\Scripts\python.exe -m audio_library verify-integrity` | `EXIT=0` · `ok: true`, `checked_legacy_assets: 43`, `0` mismatch |
| `python scripts/content_registry.py validate` | `EXIT=0` · valid schema Draft 2020-12 (`items=0`, `sessions=0`) |
| `python scripts/validate-skills.py` | `EXIT=0` · `Total valid skills: 19 \| Errors: 0` |
| `npm.cmd --prefix cartoon-short-kit run typecheck` | `EXIT=0` · `tsc --noEmit` bersih |
| `npm.cmd --prefix cartoon-short-kit run test:unit` | `EXIT=0` · `9/9` unit test TypeScript lulus |
| `python scripts/test-content-registry.py` | `EXIT=0` · `7/7` uji terisolasi lulus; registry asli tidak berubah |
| `.\.venv-tts\Scripts\python.exe -m pytest -p no:cacheprovider -q tests/test_tts_infrastructure.py tests/test_audio_library.py` | `EXIT=0` · **`61 passed, 1 warning`** *(warning: skip probe folder scratch sesi lama di luar sandbox)* |
| `ffprobe` + `ffmpeg -v error -f null -` pada `EP001_Kamar_Nomor_Tujuh_FINAL.mp4` | `EXIT=0` · `0` decode error, `1080×1920`, `30/1 fps`, `2.490` frame, `83,000 s`, H.264 High L4.0 `yuv420p` `bt709` `+faststart`, AAC-LC `48 kHz` stereo `203,6 kbps`, `-16,9 LUFS`, `LRA 5,8 LU`, Peak `-1,2 dBTP` |
| Verifikasi SHA-256 `ASSET_MANIFEST.json` | **`31 / 31` cocok** (`0` mismatch); `narration_raw.wav` cocok cache TTS; `public/ep001/ep001_final_mix.wav` cocok `audio/ep001_final_mix.wav`; `0` hash overlap dengan legacy/isolated |
| Integritas Scope Lock (`mtime` & ukuran tidak berubah) | `content_registry.json` (`650 B`, `2026-12-06 10:32:04`), `.tts-quota-log.json` (`2.684 B`, `2026-12-07 01:58:28`), `vo.cache.json` (`1.126 B`, `2026-12-07 01:58:28`), `EP001_Kamar_Nomor_Tujuh_FINAL.mp4` (`26.525.585 B`, `2026-12-07 02:49:18`) |
