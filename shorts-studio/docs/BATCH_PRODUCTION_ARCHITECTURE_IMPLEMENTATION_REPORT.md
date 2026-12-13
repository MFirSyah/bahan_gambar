# BATCH PRODUCTION ARCHITECTURE IMPLEMENTATION REPORT
## `/buat-short` — Automated Multi-Episode Batch Production System

- **Tanggal Implementasi:** `2026-12-07` (`WIB` / `UTC+7`)
- **Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`
- **Referensi Audit Utama:** [FINAL_POST_PRODUCTION_SYSTEM_AUDIT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/FINAL_POST_PRODUCTION_SYSTEM_AUDIT.md)
- **Baseline Visual Dipertahankan:** *Moody Editorial 2D-on-3D* (`1080×1920 @ 30 FPS`, 1 narator `Charon`, subtitle karaoke *no-box* warna dinamis) — **EP001 100% utuh dan tidak dimodifikasi**
- **Scope Lock Terverifikasi:** **0** request live Gemini API/TTS, **0** unduhan aset eksternal, **0** render MP4 produksi baru, **0** modifikasi pada `ep001_kamar_nomor_tujuh`, `ep002_token_listrik_kamar_04`, `production/content_registry.json`, `.tts-quota-log.json`, maupun `vo.cache.json` (`130/130` hash SHA-256 baseline cocok exact; `production/batches/` belum berisi batch produksi)

---

## 1. Arsitektur Sebelum dan Sesudah

### Perbandingan Ringkas

| Aspek | Sebelum Upgrade (Audit EP001) | Sesudah Upgrade (Arsitektur Batch Otomatis) |
| :--- | :--- | :--- |
| **Pengalaman User `/buat-short`** | Loop interaktif per video (pilih niche → jumlah → usul & setujui 1 judul per giliran → build → stop preview/approval manual → render 1 video → ulang). | **4 langkah saja:** (1) panggil `/buat-short` *(auto-load konteks)* → (2) beri/minta ide cerita → (3) setujui konsep & seluruh alur part → (4) pilih jumlah (`1/3/6/9/Custom 1–9`) + jenis (`Standalone`/`Multipart`) + **1× otorisasi batch TTS** → **eksekusi otomatis sampai MP4 & QA selesai**. |
| **Orkestrasi Batch** | Tidak ada. | Paket [`pipeline/`](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/orchestrator.py) + `batch_manifest.json` + *state machine* atomik (`PLANNED → BUILDING → BUILT → VALIDATED → QUEUED → RENDERING → RENDERED → QA_PASSED` + status gagal/pause). |
| **Urutan Build vs Render** | Manual satu video pada satu waktu. | Aturan keras **`BUILD-ALL-FIRST, RENDER-AT-THE-END`**: render queue **diblokir** oleh `check_render_queue_gate()` jika ada satu episode pun yang belum `BUILT` & `VALIDATED`. |
| **Runner Episode** | 7 script hardcoded per episode (`1.885` LOC di folder EP001). | 1 runner generik berbasis `episode_config.json`: scaffolder, TTS, alignment, audio mixer, timeline SSOT, subtitle exporter, Remotion composition registrar, renderer, & QA runner. |
| **Remotion Visual & Registry** | Seluruh helper & registrasi composition di-hardcode di TSX EP001 & `Root.tsx`. | Helper reusable *Moody Editorial 2D-on-3D* (`src/lib/editorial25d.tsx`, `src/lib/timeline.ts`) + registry dinamis (`episodeRegistry.ts`, `register-composition.mjs`) wired ke `Root.tsx` tanpa menyentuh `Ep001KamarNomorTujuh`. |
| **TTS & `voice_direction`** | `tts/cli.py` tanpa `synthesize --live`; 3 skema `voice_direction` berbeda; proxy lokal HTTP 403 mengonsumsi slot RPD lokal. | `tts/cli.py synthesize --live` terhubung ke `GeminiTTSClient`; 1× `BatchTTSAuthorization`; sentinel single-shot per episode; `TTSLocalProxyBlockedError` (`pre_send=True`) melepas slot lokal tak terpakai tanpa blind retry; skema kanonis `voice_direction` v2.0.0 yang menormalisasi ketiga format lama. |
| **Audio Engine** | `build_audio_ep001.py` hardcoded, tidak membaca `audio_mixing_config.json`; `audio_library` kosong (`0` approved) menjadi blocker kondisional. | Paket [`audio_engine/`](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/mixer.py) 100% offline: 21 preset DSP prosedural orisinal + mixer generik membaca `audio_cue_sheet.json` & `audio_mixing_config.json` + jalur ganda (prosedural lokal **dan** eksternal `audio_library` ber-License Gate ketat) + memisahkan `narration_raw_lufs` vs `narration_master_lufs`. |
| **Sinkronisasi & Alignment** | Timestamp disalin manual di 4–6 file; normalisasi angka Indonesia & RMS onset snap hardcoded di `finalize_words_ep001.py`. | Timeline SSOT `timeline.json` + `timeline.ts` menghubungkan `shots.json`, `words.json`, dan `audio_cue_sheet.json`; `tts/numbers_id.py` + RMS valley compound split & post-pause onset snap di `tts/aligner.py` (tetap jujur mempertahankan `needs_review`). |
| **Content Registry & Multipart** | `propose_item()` mengunci `series_id=None`, `part_number=None`; `"Part 2"` diblokir palsu; CLI hanya `validate` & `check`. | Dukungan penuh `series_id`, `part_number`, `total_parts`, `previous_part_id`, `next_part_id`, `batch_id`, `story_status`, `production_status`; dedup *multipart-aware* (mencegah false positive prefix judul sambil **tetap** memblokir duplikasi premis/konflik/nomor part); 9 subcommand CLI. |
| **Render Queue & Temp Cleanup** | Render manual; tidak ada benchmark JSON persisten; PNG `.remotion-tmp` menumpuk tanpa pembersihan. | Queue sequential terkunci (`max_parallel_renders=1`, `.render_queue.lock`), resume-safe, error-isolated, chunked `renderFrames()` ANGLE D3D11 + system FFmpeg (`video_render_config.json`), hard guard `<= 90 s`, `render_benchmark.json` persisten, serta cleanup aman khusus batch aktif **hanya** setelah `QA_PASSED`. |

### Diagram Arsitektur Baru

```mermaid
flowchart TD
    U["User (4 Langkah): /buat-short -> Ide -> Approve Cerita -> Pilih Jumlah & 1x Auth TTS"] --> BS["Skill /buat-short"]
    BS --> CR["scripts/content_registry.py (Multipart-Aware Dedup & Continuity)"]
    BS --> ORCH["pipeline/orchestrator.py (batch_manifest.json State Machine)"]

    subgraph P1["PHASE A — BUILD ALL FIRST (No MP4 Render, No Per-Part Prompts)"]
        SCAF["pipeline/scaffolder.py -> planning/ + shared/ + episodes/part_NN/"]
        TTS["tts/batch_auth.py + tts/cli.py synthesize (1x Auth, SHA-256 Cache, QuotaManager)"]
        VD["tts/voice_direction.py (Canonical v2.0.0)"]
        ALN["tts/aligner.py + tts/numbers_id.py (ID Digits + RMS Valley/Onset -> words.json & words.ts)"]
        AUD["audio_engine/dsp.py + mixer.py (21 Presets + audio_mixing_config + License Gate)"]
        TL["pipeline/timeline.py (SSOT timeline.json + timeline.ts + short_qa_shots.json)"]
        SUB["export-episode-subtitles.ts (SRT + Karaoke VTT + subtitle_audit.json No-Box)"]
        REG["register-composition.mjs -> registeredEpisodes.generated.ts -> Root.tsx"]
        SCAF --> VD --> TTS --> ALN --> AUD --> TL --> SUB --> REG
    end

    subgraph P2["PHASE B — BATCH VALIDATION GATE"]
        VAL["pipeline validate-batch (ALL BUILT? IDs/Paths unique? <=90s? No-Box? License OK?)"]
        RQJ["render_queue.json"]
        VAL --> RQJ
    end

    subgraph P3["PHASE C — SEQUENTIAL RENDER QUEUE (max_parallel_renders = 1)"]
        LOCK[".render_queue.lock (Resume-Safe, Error-Isolated)"]
        REND["render-episode.mjs (ANGLE D3D11, chunked renderFrames + system FFmpeg -> FINAL.mp4 + render_benchmark.json)"]
        QA["pipeline/qa_runner.py (ffprobe, full decode, black/frozen scan, ebur128, subtitle audit, ASSET_MANIFEST SHA-256)"]
        CLN["pipeline/cleanup.py (Delete active-batch PNGs ONLY after QA_PASSED)"]
        LOCK --> REND --> QA --> CLN
    end

    subgraph P4["PHASE D — FINAL REPORT"]
        REP["reports/batch_qa_report.json + reports/FINAL_BATCH_REPORT.md"]
    end

    ORCH --> P1 --> P2 --> P3 --> P4
```

---

## 2. File yang Dibuat (28 File Baru)

| File | LOC | Fungsi Utama |
| :--- | :---: | :--- |
| [docs/video_render_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/video_render_config.json) | 69 | Konfigurasi terpusat spesifikasi `1080×1920 @ 30 FPS`, batas `<= 90 s`, H.264/AAC, `bt709`, ANGLE D3D11, `concurrency=2`, `chunk_size=500`, queue sequential, & ambang QA. |
| [production/templates/voice_direction.schema.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/voice_direction.schema.json) | 132 | JSON Schema Draft 2020-12 untuk skema kanonis `voice_direction.json` v2.0.0. |
| [tts/voice_direction.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/voice_direction.py) | 521 | Deteksi, migrasi/normalisasi 3 skema lama (`blocks[]`, EP001 `performance_segments[]`, 14-field `segments[]`), validator, & translator deterministik ke `TTSRequest`. |
| [tts/batch_auth.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/batch_auth.py) | 554 | `BatchTTSAuthorization` (1× otorisasi batch), `plan_batch_tts()` pre-flight estimator (memisahkan `succeeded`/`failed`/`reserved`), & `run_episode_tts()` single-shot + sentinel. |
| [tts/numbers_id.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/numbers_id.py) | 162 | Konverter deterministik angka/jam/tahun/desimal/ordinal Bahasa Indonesia ↔ digit ASR. |
| [audio_engine/__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/__init__.py) | 62 | Public export paket `audio_engine`. |
| [audio_engine/__main__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/__main__.py) | 5 | Entrypoint `python -m audio_engine`. |
| [audio_engine/dsp.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/dsp.py) | 927 | 21 preset DSP prosedural orisinal offline (NumPy murni, 0 import network), EQ bell, micro-fade, reverb lorong, automation, silence drop, sidechain ducking, & resample non-destruktif. |
| [audio_engine/mixer.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/mixer.py) | 711 | Mixer generik Voice B membaca `audio_cue_sheet.json` + `audio_mixing_config.json`, jalur ganda (prosedural lokal & `audio_library` `approved`), License Gate & blocked-hash check, verifikasi immutabilitas `narration_raw.wav`. |
| [audio_engine/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_engine/cli.py) | 93 | CLI `list-presets`, `synth`, `validate-cue-sheet`, `mix`. |
| [pipeline/__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/__init__.py) | 73 | Public export paket `pipeline`. |
| [pipeline/__main__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/__main__.py) | 5 | Entrypoint `python -m pipeline`. |
| [pipeline/config.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/config.py) | 150 | Loader `video_render_config.json`, `slugify_id`, `make_composition_id`, & dataclass `EpisodeConfig`. |
| [pipeline/manifest.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/manifest.py) | 295 | Model `batch_manifest.json`, atomic write, state machine (`ALLOWED_STATE_TRANSITIONS`), `check_all_episodes_built()`, & `check_render_queue_gate()`. |
| [pipeline/cleanup.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/cleanup.py) | 195 | Pembersihan file intermediate aman khusus `.remotion-tmp/batches/{batch_id}/` (menolak EP001/EP002/path asing; hanya menghapus setelah `QA_PASSED`). |
| [pipeline/scaffolder.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/scaffolder.py) | 471 | Scaffolder folder batch (`planning/`, `shared/`, `reports/`) & episode (`episodes/part_NN/`), starter TSX `MoodyEpisodeShell`, tanpa menimpa file eksisting. |
| [pipeline/timeline.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/timeline.py) | 406 | Builder & validator Timeline SSOT (`timeline.json`, `timeline.ts`, `short_qa_shots.json`) menyatukan `shots.json`, `words.json`, dan `audio_cue_sheet.json`. |
| [pipeline/episode_runner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/episode_runner.py) | 413 | Generic 7-stage episode build runner (idempotent, tanpa render MP4). |
| [pipeline/qa_runner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/qa_runner.py) | 640 | Generic episode MP4 QA (`ffprobe`, full decode, per-frame black/white/frozen scan, `ebur128`, `subtitle_audit.json`, `ASSET_MANIFEST.json` + SHA-256) & laporan batch. |
| [pipeline/render_queue.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/render_queue.py) | 401 | Sequential render queue (`max_parallel_renders=1`, `.render_queue.lock`), resume-safe, error isolation, auto-QA, & auto-cleanup pasca `QA_PASSED`. |
| [pipeline/orchestrator.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/orchestrator.py) | 883 | Controller lifecycle penuh (`create_batch`, `tts_preflight`, `authorize_batch_tts`, `build_single_episode`, `build_all_episodes`, `validate_batch`, `run_render_queue`, `generate_report`, `cleanup_batch`, `run_automated_batch`). |
| [pipeline/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/cli.py) | 317 | CLI `python -m pipeline` (14 subcommand). |
| [scripts/batch_pipeline.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/batch_pipeline.py) | 14 | Wrapper script menuju `pipeline.cli.main()`. |
| [cartoon-short-kit/src/lib/timeline.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/timeline.ts) | 194 | Helper runtime TSX untuk membaca `timeline.ts` (`getActiveShot`, `getShotProgress`, `evalCueImpulse`, `isInSilenceDrop`, subtitle overrides & accent). |
| [cartoon-short-kit/src/lib/editorial25d.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/lib/editorial25d.tsx) | 502 | Fondasi visual reusable *Moody Editorial 2D-on-3D*: math deterministik, texture helpers, 6 tema lighting, camera rig helper, `<EditorialPostStack>` (`usePostComposerSync` + `InkPass` + `ToneMappingEffect`), `<MoodyEpisodeShell>`. |
| [cartoon-short-kit/src/videos/episodeRegistry.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/episodeRegistry.ts) | 52 | Kontrak registrasi composition dinamis & guard keunikan ID + batas `<= 90 s`. |
| [cartoon-short-kit/src/videos/registeredEpisodes.generated.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/registeredEpisodes.generated.ts) | 5 | Daftar composition dinamis ter-generate (kosong `[]` secara default). |
| [cartoon-short-kit/src/videos/registeredEpisodes.index.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/registeredEpisodes.index.json) | 4 | Indeks JSON pendamping registry composition (kosong `[]` secara default). |
| [cartoon-short-kit/scripts/export-episode-subtitles.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/export-episode-subtitles.ts) | 177 | CLI generik ekspor `.srt` + karaoke `.vtt` + `subtitle_audit.json` (zero-drift, no-box, safe-zone clipping). |
| [cartoon-short-kit/scripts/register-composition.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/register-composition.mjs) | 278 | CLI generik `register`/`unregister`/`list`/`check` untuk composition Remotion (atomic write, isolasi test via `--index-file`/`--ts-file`). |
| [cartoon-short-kit/scripts/render-episode.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/render-episode.mjs) | 450 | CLI render generik RX 570 (`--render`, `--stills`, `--dry-run`), single `selectComposition()`, chunked `renderFrames()` + system FFmpeg, hard guard `<= 90 s`, & `render_benchmark.json` persisten. |
| [tests/test_batch_production_system.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_batch_production_system.py) | 1.358 | Suite pengujian offline lengkap mencakup **Test 1–6** Bagian L (10 fungsi tes pytest). |

*(Total 32 file baru termasuk `__init__.py`/`__main__.py`, indeks kosong, schema, dan laporan ini.)*

---

## 3. File yang Diubah (15 File Eksisting — Perubahan Minimal & Backward-Compatible)

| File | Perubahan |
| :--- | :--- |
| [production/templates/content_registry.schema.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/content_registry.schema.json) | Menambah field opsional multipart & batch (`series[]`, `episode_id`, `batch_id`, `composition_id`, `total_parts`, `previous_part_id`, `next_part_id`, `cliffhanger_hook`, `target_duration_s`, `story_status`, `production_status`). |
| [scripts/content_registry.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/content_registry.py) | Dedup *multipart-aware*, `propose_item()` membuka parameter serial, `register_batch()`, `get_series_continuity()`, fallback validasi saat `jsonschema` absen, & 9 subcommand CLI. |
| [scripts/test-content-registry.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/scripts/test-content-registry.py) | Memvalidasi `production/content_registry.json` nyata secara read-only tanpa berasumsi `items == []` (karena `ep002_token_listrik_kamar_04` sudah tercatat sebelum upgrade), sambil tetap mengetes di salinan temp kosong & menjaga hash asli utuh. |
| [production/templates/voice_direction.template.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/templates/voice_direction.template.json) | Ditingkatkan ke skema kanonis `v2.0.0` (`segments[]`, `wire_dispatch_mode`, `multi_block_live_verified: false`). |
| [tts/errors.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/errors.py) | Menambah `TTSLocalProxyBlockedError(TTSConnectionError)` (`pre_send=True, retryable=False`) khusus blokir proxy/sandbox lokal HTTP 403 agar tidak memakan slot RPD lokal; HTTP 401/403 Google API asli tetap `TTSAuthError`. |
| [tts/client.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/client.py) | Memperluas `voice_direction_to_blocks()` agar menerima `segments[]`, `blocks[]`, dan `performance_segments[]`. |
| [tts/aligner.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/aligner.py) | Menambah rekonsiliasi angka Indonesia (`tts/numbers_id.py`), `find_acoustic_rms_split_points()` untuk compound token berbasis waveform RMS, `find_acoustic_onset()` + `apply_post_pause_onset_snaps()`, `tag_words_from_voice_direction()`, `apply_alignment_overrides()`, & `export_words_ts()` (tanpa menghapus `needs_review` atau mengarang timestamp). |
| [tts/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) | Menambah subcommand `synthesize` (terhubung ke `GeminiTTSClient`, default `dry-run`, `--live` wajib `--batch-auth` atau `--confirm-live`), `validate-voice-direction`, serta opsi generik pada `align`. |
| [tts/__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/__init__.py) | Mengekspor simbol baru (`voice_direction`, `batch_auth`, `numbers_id`, `TTSLocalProxyBlockedError`, helper `aligner`). |
| [cartoon-short-kit/src/Root.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/Root.tsx) | Merender `REGISTERED_EPISODES` secara dinamis dengan guard `validateUniqueCompositionIds()`; `Ep001KamarNomorTujuh` dan seluruh composition statis tetap utuh. |
| [cartoon-short-kit/package.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/package.json) | Menambah script `export:episode-subs`, `register:episode`, `stills:episode`, dan `render:episode`. |
| [cartoon-short-kit/scripts/short_qa.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/short_qa.py) | Menerima format `shots.json` studio (`shot_id`/`start_frame`/`end_frame`/`planned_flash_frames`) secara langsung tanpa mematahkan format `{id, a, b}`. |
| [.agents/skills/buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md) | Diperbarui penuh ke workflow **4 langkah** + eksekusi otomatis `BUILD ALL → VALIDATE ALL → SEQUENTIAL RENDER QUEUE → AUTO QA → FINAL REPORT`. |
| [.agents/skills/shorts-studio-workflow/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md) | Menambah daftar perintah CLI generik baru (`audio_engine`, `tts.cli`, Remotion scripts, `pipeline`). |
| [AGENTS.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/AGENTS.md) | Menyelaraskan aturan approval gate mode batch & peta direktori (`pipeline/`, `audio_engine/`, `tts/`, `video_render_config.json`). |

---

## 4. Fungsi dan CLI Baru

### 4.1. Batch Orchestrator (`python -m pipeline` / `scripts/batch_pipeline.py`)
- `create-batch --spec <json> [--register-registry --approve-registry --create-scene-stubs --keep-intermediates]`
- `tts-preflight --batch-dir <dir>` *(0 API call; memisahkan `succeeded`, `failed`, `reserved`)*
- `authorize-tts --batch-dir <dir> [--max-live-requests K --use-retake-reserve]` *(1× otorisasi batch)*
- `build-episode --batch-dir <dir> --episode-id <id> [--tts-mode dry-run|skip_if_present|live --force]`
- `build-all --batch-dir <dir> [--tts-mode dry-run|skip_if_present|live --stop-on-error --force]`
- `validate-batch --batch-dir <dir> [--comp-index <json> --max-duration 90]`
- `render-queue --batch-dir <dir> [--dry-run --stop-on-error --keep-intermediates]`
- `resume --batch-dir <dir> [--dry-run --stop-on-error --keep-intermediates]`
- `run-all --batch-dir <dir> [--tts-mode ... --dry-run-render]`
- `qa-episode --config <episode_config.json> [--expected-duration S --skip-frame-scan]`
- `verify-manifest --file <ASSET_MANIFEST.json>`
- `cleanup --batch-dir <dir> [--dry-run --keep-intermediates]`
- `status --batch-dir <dir>`
- `report --batch-dir <dir>`

### 4.2. Audio Production Engine (`python -m audio_engine`)
- `list-presets` *(21 preset orisinal lokal: `ambient_drone`, `night_room_tone`, `rain_ambience`, `wind_corridor`, `wood_knock_single`, `wood_knock_3x`, `clock_tick`, `clock_tock`, `key_jingle`, `lock_turn`, `door_open_creak`, `phone_screen_on`, `phone_msg_chime`, `twist_sub_impact`, `twist_riser`, `electronic_beep`, `metal_click`, `footstep_single`, `footsteps_walk`, `paper_rustle`, `whoosh_dark`)*
- `synth --preset <name> --out <wav> [--params '{...}']`
- `validate-cue-sheet --cue-sheet <json>`
- `mix --episode-dir <dir> --cue-sheet <json> --narration-raw <wav> --out <mix.wav> [--public-copy <path> --report <json>]`

### 4.3. Gemini TTS & Alignment (`python -m tts.cli`)
- `synthesize --voice-direction <json> --out <wav> [--live --batch-auth <manifest.json> | --confirm-live]`
- `validate-voice-direction --file <json> [--allow-empty-transcript --write-canonical <out.json>]`
- `align --wav <wav> --text <str|@file> --out <words.json> [--voice-direction <json> --overrides <json> --video-duration S --ts-out <words.ts> --ts-prefix <SYM>]`

### 4.4. Multipart Content Registry (`python scripts/content_registry.py`)
- `validate`, `check [--series-id --part-number --conflict]`, `propose`, `approve`, `reject`, `register-batch --spec <json> [--approve]`, `update-status [--status --production-status --story-status --output-path]`, `series-chain --series-id <sid>`, `start-session`.

### 4.5. Remotion Generic Scripts (`npm.cmd --prefix cartoon-short-kit run ...`)
- `export:episode-subs -- --words <words.json> --out-dir <dir> [--shots <shots.json> --preset PRESET_A --genre horror]`
- `register:episode -- <register|unregister|list|check> ...`
- `stills:episode -- --config <episode_config.json>`
- `render:episode -- --config <episode_config.json> [--dry-run]`

---

## 5. Integrasi Skill `/buat-short`

Alur pada [.agents/skills/buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md) kini terstruktur menjadi tepat **4 langkah interaksi pengguna**:
1. **STEP 1 — Panggil Skill (`/buat-short`):** otomatis memuat `STYLE_BLUEPRINT.md`, `CHANNEL_VISUAL_BIBLE.md`, `video_render_config.json`, `tts_quota_limits.json`, `audio_mixing_config.json`, `narrator_performance_config.json`, `narrator_voice_config.json`, status `tts.cli check`, `audio_library status`, preset subtitle A–F, referensi EP001 (*read-only*), dan `content_registry.json`.
2. **STEP 2 — Permintaan Cerita:** menerima ide/topik user atau memberi rekomendasi; menyusun premis, genre/`story_type`, hook POV orang ketiga, konflik & klimaks, ending, karakter & lokasi, rekomendasi standalone/multipart, dan cek dedup *multipart-aware*. Tanpa coding/render.
3. **STEP 3 — Persetujuan Cerita:** menampilkan konsep lengkap (**seluruh alur part** bila multipart, bukan hanya Part 1) dan 4 dokumen perencanaan minimal (`STORY_BIBLE.md`, `CHARACTER_BIBLE.md`, `CONTINUITY.md`, `EPISODE_OUTLINE.md`).
4. **STEP 4 — Pilih Jumlah Video + Ringkasan Batch & 1× Otorisasi TTS:** menyediakan `1 / 3 / 6 / 9 / Custom (1–9 video)`, auto-deteksi multipart bila user sudah menyebut `"N part"`, menggabungkan pertanyaan jenis produksi jika belum jelas, menampilkan **1 ringkasan batch lengkap** (estimasi TTS, cache, pemisahan slot kuota `succeeded`/`failed`/`reserved`, jalur audio, estimasi render & disk), dan meminta **1 otorisasi batch-level** (`authorize-tts`).

Setelah STEP 4 disetujui, agent mengeksekusi **PHASE A (Build All) → PHASE B (Validate All) → PHASE C (Sequential Render Queue + Auto QA + Safe Cleanup) → PHASE D (Final Report)** secara otomatis tanpa meminta persetujuan kreatif atau TTS terpisah per part.

---

## 6. Hasil Seluruh Pengujian (100% Offline)

| Suite / Pengujian | Perintah | Hasil |
| :--- | :--- | :--- |
| **Test 1 — Skill workflow** | `pytest tests/test_batch_production_system.py::test_1_*` | **PASS** (urutan 4 langkah, opsi `1/3/6/9/Custom`, dokumen plan, `authorize-tts`, `BUILD-ALL-FIRST`, tanpa loop approval per video, `validate-skills.py` exit `0`) |
| **Test 2 — Batch orchestration** | `pytest tests/test_batch_production_system.py::test_2_*` | **PASS** (2 episode multipart dibangun & disimpan terpisah; render queue **diblokir** saat Part 2 masih `PLANNED`; validasi seluruh batch menghasilkan `render_queue.json`; proteksi overwrite & illegal transition aktif) |
| **Test 3 — Sequential render queue** | `pytest tests/test_batch_production_system.py::test_3_*` | **PASS** (urutan `part_01 → part_02 → part_03`; `max_concurrent == 1`; `.render_queue.lock` memblokir paralel; kegagalan `part_02` mempertahankan intermediate `part_02` sambil menuntaskan `part_01` & `part_03`; cleanup hanya hapus `QA_PASSED` & menolak EP001/batch lain; `resume` hanya merender ulang `part_02` hingga `all_outputs_verified == True`) |
| **Test 4 — Multipart registry** | `pytest tests/test_batch_production_system.py::test_4_*` | **PASS** (`register-batch --approve`, `series-chain` `previous_part_id`/`next_part_id` lengkap, `"Part 3"` lolos, duplikat `part_number` ditolak, duplikat premis/konflik dalam `series_id` sama **tetap ditolak**, `update-status` CLI lulus) |
| **Test 5a — Unified `voice_direction`** | `pytest tests/test_batch_production_system.py::test_5a_*` | **PASS** (EP001 `performance_segments[]`, template v1 `blocks[]`, `narrator_performance_config` 14-field `segments[]`, template v2 valid; `multi_block_single_request` ditolak tanpa opt-in; `multi_block_live_verified: true` ditolak) |
| **Test 5b — TTS batch auth & proxy 403** | `pytest tests/test_batch_production_system.py::test_5b_*` | **PASS** (batch tanpa auth diblokir; proxy HTTP 403 `"not allowed by policy"` melepas slot lokal `rpd_used=0` tanpa blind retry; Google API 403 `PERMISSION_DENIED` tetap `TTSAuthError`; cache hit = 0 kuota & 0 budget; duplikat diblokir; `tts.cli synthesize` dry-run exit `0`) |
| **Test 5c — Generic ID alignment** | `pytest tests/test_batch_production_system.py::test_5c_*` | **PASS** (normalisasi `"2"`, `"13,"`, `"7."`, `"1984"`, `"02:13"`; RMS onset snap memangkas silent lead-in; RMS valley split membelah `"13,"` di lembah `~1,90 s` & tetap menandai `needs_review`; tanpa waveform tidak mengarang timestamp) |
| **Test 5d — Audio engine & License Gate** | `pytest tests/test_batch_production_system.py::test_5d_*` | **PASS** (sintesis lokal + mixer berjalan dengan 0 aset eksternal; `narration_raw.wav` SHA-256 100% immutable; `narration_raw_lufs` & `narration_master_lufs` terpisah; BGM `+3 dB` ditolak; aset `pending_review` & `quarantined` legacy ditolak) |
| **Test 5e — Timeline SSOT & Node CLIs** | `pytest tests/test_batch_production_system.py::test_5e_*` | **PASS** (`build_episode_timeline` pada artefak EP001 read-only: 16 shot, 119 kata, 15 cue, 0 drift; `export-episode-subtitles.ts` exit `0` no-box 0 clipping; `register-composition.mjs` register & tolak duplikat di file temp; `render-episode.mjs --dry-run` lolos `72,5 s` & blokir `95,0 s` dengan exit `3`) |
| **Test 6 — EP001 integrity** | `pytest tests/test_batch_production_system.py::test_6_*` | **PASS** (`31/31` SHA-256 `ASSET_MANIFEST.json` cocok; MP4 `26.525.585 B` utuh; `registeredEpisodes.index.json` kosong) |
| **Full Existing Pytest Suite** | `pytest tests/test_tts_infrastructure.py tests/test_audio_library.py` | **61 passed, 1 warning** *(warning skip folder scratch sesi lama di luar sandbox)* — **total 71/71 pytest PASS** |
| **Registry Isolated Suite + JSON Schema** | `test-content-registry.py` + `python scripts/content_registry.py validate` | **7/7 PASS** + Draft 2020-12 `[OK]` (`items=1, series=0, sessions=1`) |
| **Skill YAML Frontmatter Validator** | `python scripts/validate-skills.py` | **19/19 valid, 0 errors** |
| **TypeScript Typecheck + Unit Tests** | `npm.cmd --prefix cartoon-short-kit run typecheck && test:unit` | **EXIT 0** (`tsc --noEmit` bersih + **9/9 unit tests PASSED**) |
| **Audio Engine Zero-Network Audit** | Scan import `urllib`/`requests`/`httpx`/`socket`/`curl`/`wget` | **0 hit** |
| **Pipeline CLI Smoke Test (temp dir)** | `python -m pipeline create-batch` + `tts-preflight` + `status` | **EXIT 0** (quota ledger snapshot read-only: `reserved=4, succeeded=3, failed=1, remaining_total=6, remaining_usable=5`) |
| **130-File Baseline SHA-256 Check** | Perbandingan snapshot sebelum vs sesudah (EP001, EP002, registry, quota log, `vo.cache.json`) | **130/130 exact match** (`missing=[]`, `modified=[]`, `extra_in_ep_dirs=[]`, `production/batches/` tidak dibuat) |

---

## 7. Fitur yang Sudah Benar-Benar Berjalan

- **Batch Orchestrator & State Machine (`pipeline/`):** pembuatan batch, scaffolding folder & 4 dokumen perencanaan, penyimpanan status atomik di `batch_manifest.json`, penegakan keras `BUILD-ALL-FIRST, RENDER-AT-THE-END`, validasi lintas episode, deteksi langkah selesai (resume), isolasi kegagalan, cleanup intermediate aman per-batch, serta generator `batch_qa_report.json` & `FINAL_BATCH_REPORT.md`.
- **Sequential Render Queue (`pipeline/render_queue.py` + `render-episode.mjs`):** kunci anti-paralel `.render_queue.lock`, eksekusi berurutan, single `selectComposition()`, hard guard `<= 90 s`, `render_benchmark.json` persisten, dan pipeline teruji ANGLE D3D11 chunked `renderFrames()` + system FFmpeg.
- **Generic Episode Runner (`pipeline/episode_runner.py`):** 7 tahap build berbasis `episode_config.json` tanpa duplikasi 7 script per episode.
- **Multipart Content Registry (`scripts/content_registry.py`):** `propose`, `approve`, `reject`, `register-batch`, `update-status`, `series-chain`, `start-session`, serta dedup *multipart-aware*.
- **Voice Direction v2 + TTS Runner (`tts/`):** normalisasi 3 skema lama, `tts.cli synthesize --live` terhubung ke `GeminiTTSClient`, `BatchTTSAuthorization` 1× per batch, single-shot sentinel, dan pelepasan slot untuk blokir proxy lokal HTTP 403 (`pre_send=True`).
- **Generic Indonesian Aligner (`tts/aligner.py` + `tts/numbers_id.py`):** rekonsiliasi angka/jam/tahun/desimal, RMS valley split compound token, RMS post-pause onset snap, penandaan `voice_direction`, & generator `words.ts`.
- **Reusable Offline Audio Engine (`audio_engine/`):** 21 preset prosedural NumPy + mixer generik membaca `audio_cue_sheet.json` & `audio_mixing_config.json` + License Gate ketat.
- **Timeline SSOT & Remotion Visual Foundation (`pipeline/timeline.py`, `src/lib/timeline.ts`, `src/lib/editorial25d.tsx`, `episodeRegistry.ts`, `register-composition.mjs`, `export-episode-subtitles.ts`).**
- **Skill `/buat-short` 4-langkah** tervalidasi YAML frontmatter.

---

## 8. Fitur yang Masih Memiliki Keterbatasan

1. **Belum diuji live pada pekerjaan ini (sesuai Scope Lock):**
   - `tts.cli synthesize --live` belum dijalankan melawan endpoint Google Gemini nyata (teruji offline lewat mock transport, cache, & quota ledger).
   - `render-episode.mjs --render` dan `pipeline render-queue` belum dijalankan untuk merender MP4 Chrome/FFmpeg multi-episode nyata (teruji via `--dry-run`, `tsc`, & mock renderer + mock QA).
   - `pipeline/qa_runner.py:run_episode_qa()` diuji melalui verifikasi `ASSET_MANIFEST.json` nyata EP001 (`31/31` OK) dan mock QA pada queue test; eksekusi penuh `ffprobe`/frame-scan pada MP4 batch baru baru akan berjalan saat produksi nyata berikutnya.
2. **`multi_block_single_request` TTS belum live-verified:** secara jujur dikunci `multi_block_live_verified: false` dan ditolak kecuali user memberi opt-in `--allow-unverified-multiblock` untuk eksperimen khusus. Default produksi memakai `single_block_single_request` yang sudah terbukti pada AUD-01 & EP001.
3. **External `audio_library` masih `0` aset `approved`:** produksi tetap bisa langsung berjalan penuh memakai jalur sintesis prosedural lokal (`audio_engine`), namun bila user menginginkan sampel akustik eksternal realistis, unduhan manual + bukti lisensi + `import` + `approve` tetap diperlukan.
4. **Deduplikasi registry tetap berbasis leksikal/n-gram offline:** tidak ada *neural semantic embedding* lokal; parafrase sinonim murni tetap membutuhkan tinjauan konseptual agent (tercatat eksplisit pada hasil `check`).
5. **Kreativitas scene 3D per episode tetap perlu authoring TSX khusus cerita:** `scaffolder.py` menyediakan starter `<MoodyEpisodeShell>` yang valid agar komposisi cepat terpasang, sementara panggung 3D & karakter 2D unik tiap cerita tetap ditulis/dikembangkan oleh agent pada Phase A agar visual tidak monoton.
6. **File konfigurasi/legacy yang sengaja dibiarkan utuh (Scope Lock):**
   - `docs/narrator_voice_config.json` (`voice_id: null`) & `docs/narrator_performance_config.json` (`draft_pending_user_review`) belum diubah karena aturan perlindungan voice config.
   - `.remotion-tmp/` lama milik EP001 (`~4,76 GiB`) belum dibersihkan.
   - `17` file media legacy di `cartoon-short-kit/public/audio-library/` belum dipindahkan/dihapus (tetap diblokir oleh `audio_engine` & `audio_library`).
   - Workspace belum memiliki repositori Git (`.git`).
   - `production/content_registry.json` masih menyimpan state aktual sebelum upgrade (`ep002_token_listrik_kamar_04` dari `session-2026-12-07-01`); `ep001_kamar_nomor_tujuh` belum ditambahkan otomatis demi menjaga file registry 100% utuh pada pekerjaan ini.
   - `python` sistem memiliki `jsonschema` Draft 2020-12, sedangkan `.venv-tts` menggunakan fallback validator struktural internal yang baru diperkuat di `scripts/content_registry.py`.

---

## 9. Cara Menjalankan Workflow Produksi Nantinya

### Jalur Utama (4 Langkah via `/buat-short`)
1. Ketik **`/buat-short`** di chat *(bisa langsung disertai ide, mis. `/buat-short buatkan serial horor 6 part tentang mercusuar tua`)*.
2. Terima pengembangan premis/konsep (atau minta rekomendasi cerita).
3. Tinjau & setujui konsep + perencanaan lengkap (`STORY_BIBLE`, `CHARACTER_BIBLE`, `CONTINUITY`, `EPISODE_OUTLINE` — seluruh part jika multipart).
4. Pilih jumlah video (`1 / 3 / 6 / 9 / Custom 1–9`) & setujui **1 ringkasan batch + 1× otorisasi kuota TTS**.
5. Tunggu sistem menyelesaikan seluruh part secara otomatis (`BUILD ALL → VALIDATE ALL → SEQUENTIAL RENDER → AUTO QA → FINAL REPORT`).

### Jalur CLI Langsung (untuk Operator / Resume Manual)

```powershell
# 1. Buat batch + daftarkan ke registry
.\.venv-tts\Scripts\python.exe -m pipeline create-batch --spec path\to\batch_spec.json --register-registry --approve-registry --create-scene-stubs

# 2. Cek proyeksi TTS & kuota lokal (0 API calls)
.\.venv-tts\Scripts\python.exe -m pipeline tts-preflight --batch-dir production\batches\<batch_id>

# 3. Catat 1x otorisasi batch setelah persetujuan user
.\.venv-tts\Scripts\python.exe -m pipeline authorize-tts --batch-dir production\batches\<batch_id> --max-live-requests <K>

# 4. PHASE A — Build seluruh episode tanpa render MP4 (jalankan di luar sandbox untuk live Gemini API)
.\.venv-tts\Scripts\python.exe -m pipeline build-all --batch-dir production\batches\<batch_id> --tts-mode live

# 5. PHASE B — Validasi TypeScript & seluruh batch
npm.cmd --prefix cartoon-short-kit run typecheck
.\.venv-tts\Scripts\python.exe -m pipeline validate-batch --batch-dir production\batches\<batch_id> --comp-index cartoon-short-kit\src\videos\registeredEpisodes.index.json

# 6. PHASE C — Jalankan render queue sequential (1 render pada satu waktu) + Auto QA + Auto Cleanup
.\.venv-tts\Scripts\python.exe -m pipeline render-queue --batch-dir production\batches\<batch_id>

# (Jika ada part yang gagal dan ingin melanjutkan tanpa mengulang part yang sudah QA_PASSED)
.\.venv-tts\Scripts\python.exe -m pipeline resume --batch-dir production\batches\<batch_id>

# 7. PHASE D — Tampilkan status & laporan akhir
.\.venv-tts\Scripts\python.exe -m pipeline report --batch-dir production\batches\<batch_id>
```

---

## 10. Sisa Blocker

- **Blocker Arsitektur Kritis (P0): `0` (seluruh 3 gap P0 audit untuk jalur repeatable & multipart telah ditutup pada level kode, CLI, & uji offline).**
- **Catatan Operasional Sebelum Produksi Batch 6 Video Pertama:**
  1. **Kuota TTS harian lokal (`2026-12-06 PT`, reset `2026-12-07 15:00 WIB`):** tercatat `4/10` slot terpakai (`3` sukses + `1` gagal HTTP 403 lama) → sisa **`5` slot normal** (`+ 1` cadangan retake). Selalu cocokkan dengan dashboard `https://aistudio.google.com/rate-limit`.
  2. **Lingkungan eksekusi jaringan & FFmpeg:** panggilan live Gemini TTS harus dijalankan di luar sandbox (akses egress API), dan encoding memakai system FFmpeg `9.0.2` (sudah menjadi default `render-episode.mjs`).
  3. **Ruang disk `D:\` (opsional):** membersihkan `.remotion-tmp/` lama milik EP001 (`~4,76 GiB`) hanya setelah persetujuan eksplisit user akan memberi ruang tambahan (tidak dilakukan otomatis pada pekerjaan ini).
  4. **Opsional sinkronisasi metadata:** mendaftarkan EP001 ke `production/content_registry.json` dan mengunci `voice_id: "Charon"` di `docs/narrator_voice_config.json` jika user ingin menyinkronkan kedua file tersebut secara terpisah.
