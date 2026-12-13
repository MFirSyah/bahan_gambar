# GeraiKita AI — ElevenLabs TTS Future Migration Report

> **Catatan Pembaruan (2026-12-08):** Bagian **Pemetaan Kategori → Suara** (`fiction → callum`, `folklore → sarah`, `true_story → liam`) pada laporan historis awal ini **telah digantikan (superseded)** untuk seluruh batch produksi baru oleh **pemilihan voice-over eksplisit tingkat batch (`Laura` / `laura` atau `Adam` / `adam`)** di workflow `/buat-short` (lihat [geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json) dan [BATCH_VOICE_OVER_SELECTION_REPORT.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/BATCH_VOICE_OVER_SELECTION_REPORT.md)). Default `timeout_s` juga dinaikkan menjadi `120 s`. Isi di bawah dipertahankan sebagai arsip historis implementasi migrasi awal.

**Prepared:** 2026-12-08  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Status:** PREPARED — FORWARD-ONLY (ZERO live API calls made; ZERO GP consumed; manual `GERAIKITA_API_KEY` pending user insertion in `.env`)

---

## 1. Migration Scope & Protection Policy

This integration prepares a clean, forward-only migration for **future batches only** from:

- **Legacy / Historical Provider:** `google_gemini_developer_api` (`gemini-3.8-flash-tts`)
- **Future Default Provider:** `geraikita_elevenlabs` (`elevenlabs-tts`)

### Protected Existing Nine Videos (Permanent Gemini Lock)

All 9 existing production episodes **MUST remain permanently bound to their existing Gemini 3.8 Flash TTS narration audio**, metadata, alignment, and cache without regeneration:

| Batch ID | Series | Protected Episode IDs | TTS Status |
| :--- | :--- | :--- | :--- |
| `batch_20261207_siaran_0112` | Siaran Pukul 01.12 (6 Parts) | `ep003_siaran_pukul_0112_p01` .. `ep008_siaran_pukul_0112_p06` | Locked permanently to Gemini |
| `batch_20261207_flannan_1900` | Misteri Mercusuar Pulau Flannan (3 Parts) | `ep009_mercusuar_flannan_p01` .. `ep011_mercusuar_flannan_p03` | Locked permanently to Gemini |

---

## 2. Official API Contract Implemented

- **Speech Docs:** `https://ai.geraikita.com/docs/suara`
- **Auth Docs:** `https://ai.geraikita.com/docs/autentikasi`
- **Endpoint:** `POST https://ai.geraikita.com/v1/audio/speech`
- **Headers:**
  ```http
  Authorization: Bearer ${GERAIKITA_API_KEY}
  Content-Type: application/json
  Accept: audio/mpeg, application/octet-stream
  ```
- **Strict Wire Payload Allowlist** (`GERAIKITA_ALLOWED_WIRE_KEYS`):
  ```json
  {
    "model": "elevenlabs-tts",
    "voice": "callum",
    "input": "Narration text goes here.",
    "response_format": "mp3"
  }
  ```
- **Forbidden / Rejected Wire Fields:** `speed`, `speaking_rate`, `pitch`, `emotion`, `style`, `delivery`, `ssml`, `prosody`, `stability`, `similarity_boost`, `voice_settings`, `language`, `language_code`, `speech_metadata`. Any extra key causes immediate local `TTSBadRequestError` before any HTTP request is dispatched.
- **Response Handling:** Strictly treated as **raw MP3 binary** (verified for `ID3` header or MPEG audio sync frame `0xFF 0xE0`). JSON/HTML/empty bodies raise `TTSInvalidAudioError`.

---

## 3. Centralized Category → Voice Mapping

Defined centrally in [geraikita.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/geraikita.py) and [geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json):

| Category Display Name | Category ID | ElevenLabs Voice |
| :--- | :--- | :--- |
| Horor & Misteri Psikologis | `fiction` | `callum` |
| Urban Legend & Folklore | `folklore` | `sarah` |
| Kisah Nyata Misterius | `true_story` | `liam` |

- Voice IDs are normalized case-insensitively (`CALLUM` → `callum`).
- **Multipart Series Lock:** `resolve_batch_voice()` enforces a single consistent voice across every episode of a multipart series.
- **No Silent Fallback:** Unknown category IDs or unapproved voices raise `TTSConfigError` immediately — never silently substituted with another voice or provider.

---

## 4. Manual API Key Security Setup

- Variable name: `GERAIKITA_API_KEY`
- Empty template appended **non-destructively (append-only)** to local gitignored `.env`:
  ```env
  GERAIKITA_API_KEY=
  ```
- Existing `.env` entries (`GEMINI_API_KEY`, `REMOTION_TMP`, `CHROME_EXECUTABLE`) were preserved byte-for-byte without being read, printed, or overwritten.
- Empty placeholder added to [.env.example](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.env.example).
- `.gitignore` verified to ignore `.env`, `.env.*` (with `!.env.example`), `vo.cache.json`, `.tts-quota-log.json`, and `**/.tts-cache/`.
- **Python loader:** `check_geraikita_env()` / `get_api_key(..., api_key_env_var="GERAIKITA_API_KEY")` registers any loaded key with `tts.redact.register_secret()` so errors/logs automatically redact it.
- **Node.js loader:** [env-loader.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/env-loader.mjs) (server-side CLI tooling ONLY; never imported into `src/` browser/Remotion bundles).
- **Boolean status during implementation:** `api_key_present = false` (awaiting user manual paste of `gk-...` into `.env`).

---

## 5. Conservative Chunking & Audio Assembly

- **Hard API limit:** `1,000` characters per request.
- **Default target chunk size:** `925` characters (configurable within `900–950`, min `100`, max `1,000`).
- **Split hierarchy:** paragraph boundary (`\n\n`) → sentence boundary (`.!?…`) → clause boundary (`,;:-–—`) → whitespace word boundary. Never truncates text and never splits inside a word (unbroken tokens `> limit` raise `TTSBadRequestError`).
- **Lossless reconstruction invariant:** `chunk_narration_text()` asserts `reconstruct_from_chunks(chunks) == normalized_text` before returning.
- **MP3 → WAV assembly:** `assemble_mp3_chunks_to_wav()` decodes and concatenates ordered MP3 chunk files via system FFmpeg (`concat=n=K:v=0:a=1`) to canonical PCM16 WAV (`24000 Hz`, `1 ch` matching raw narration convention before 48 kHz stereo mixing) and verifies duration (`> 0`), sample rate, channel count, and RIFF/WAVE integrity.

---

## 6. Voice Direction & Non-Transferable Gemini Controls

Retained locally as non-wire editorial guidance (`CREATIVE_DIRECTION_METADATA`):
- Mysterious, not sleepy
- Lively and engaging
- Gradually increasing tension
- Curiosity-building
- Clear Indonesian (`id-ID`)
- Natural pauses and rhythm expressed through punctuation and paragraphing

### Gemini 3.8 Flash TTS Controls That Cannot Transfer Over the Wire
1. `Part.speech_metadata.style` (sustained style instruction object in Gemini Interactions API).
2. Inline angle-bracket vocal tags (`<short pause>`, `<long pause>`, `<whisper>`, `<sigh>`, `<gasp>`, etc.) — automatically stripped/converted (`<short pause>` → `, `, `<long pause>` → `... `) by `sanitize_text_for_geraikita()` and explicitly reported in `stripped_gemini_inline_tags`.
3. Explicit `speed` / `speaking_rate` control (explicitly unsupported by GeraiKita `elevenlabs-tts`).
4. Explicit `pitch` / `prosody` / SSML markup tags (unsupported; forbidden on the wire).
5. Native uncompressed 24 kHz PCM WAV API response (GeraiKita returns raw MP3 binary).

---

## 7. Cost Estimation, Batch Authorization, Error Handling & Cache Isolation

- **Documented rate:** `100 GP` per successful request (failed/rejected HTTP requests are not billed per docs).
- **Estimate vs Actual separation:** `estimate_geraikita_batch_cost()` reports `estimated_gp_total_full` and `estimated_gp_total_uncached` while keeping `actual_gp_charged_total: null` offline. Actual charges are recorded strictly from response header `X-Geraikita-GP-Charged` (`parse_gp_charged_header()`).
- **Single batch-level authorization gate:** `GeraiKitaBatchAuthorization` enforces `authorized=True`, allowed `episode_id` whitelist, and `max_live_requests` cap.
- **HTTP Error Mapping:**
  - `400` → `TTSBadRequestError` (`retryable=False`)
  - `401` → `TTSAuthError` (`retryable=False`)
  - `402` → `TTSPaymentRequiredError` (`retryable=False`, insufficient GP credits)
  - `403` → `TTSAuthError` (`retryable=False`)
  - `404` → `TTSNotFoundError` (`retryable=False`)
  - `429` → `TTSRateLimitError` (`retryable=True`, parses `Retry-After`)
  - `502` / `503` → `TTSServerError` (`retryable=True`, parses `Retry-After`)
- **Ambiguous timeouts / dropped streams:** Mapped to `TTSTimeoutError` / `TTSConnectionError` with `remote_state="UNKNOWN_REMOTE_RESULT"`, `server_state_unknown=True`, `retryable=False` — blind retries are strictly disabled to avoid duplicate 100 GP charges, and affected chunks are logged in `batch_auth.unknown_remote_chunks`.
- **Provider-Isolated Cache:** Stored under `production/.tts-cache/geraikita/` (`geraikita.cache.json` + `chunks/<sha256>.mp3` + `.meta.json`). SHA-256 fingerprint includes `provider`, `model`, `voice`, `response_format`, `narration_hash`, `chunk_index`, `total_chunks`, and `chunk_sha256`. Gemini WAV entries in `production/.tts-cache/entries/` can **never** hit or be reused as GeraiKita audio.

---

## 8. Forward-Only Activation Gate Behavior

Implemented in `evaluate_tts_migration_gate()` and wired into `pipeline/orchestrator.py::create_batch()`:

| Scenario | Gate Status | `geraikita_allowed` | Active Provider |
| :--- | :--- | :---: | :--- |
| Any of the 9 legacy episodes (`ep003`–`ep011`) or their 2 batches | `LOCKED_LEGACY_PROTECTED` | `false` | `google_gemini_developer_api` |
| Missing/ambiguous `episode_id` and `batch_id` | `LOCKED_AMBIGUOUS_IDENTITY` | `false` | `google_gemini_developer_api` |
| New batch while any of the 9 legacy episodes is not `QA_PASSED` | `LOCKED_PENDING_LEGACY_QA` | `false` | `google_gemini_developer_api` |
| Existing future batch with frozen `tts_provider` in manifest | `FROZEN_BY_BATCH_MANIFEST` | depends on frozen value | frozen value |
| New batch **after** all 9 legacy episodes are verified `QA_PASSED` | `UNLOCKED_FOR_NEW_BATCHES` | `true` | `geraikita_elevenlabs` |

---

## 9. Offline Verification Commands & Future Manual Live Smoke Test

### Offline Checks (0 API calls / 0 GP — already verified)
```powershell
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-gate-status --batch-id batch_future_test --episode-id ep012_test
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-preflight --category fiction --text "Malam itu lampu lorong padam tepat pukul satu."
node cartoon-short-kit/scripts/env-loader.mjs --check GERAIKITA_API_KEY
.\.venv-tts\Scripts\python.exe -m pytest -v tests/test_geraikita_tts.py
```

### Future Manual Live Smoke Test (DO NOT RUN until user pastes real `GERAIKITA_API_KEY` in `.env` — costs 100 GP!)
```powershell
# Step 1: Manually paste GERAIKITA_API_KEY=gk-... into D:\PORTOFOLIO\CLAUDE EDITING VIDEO\.env
# Step 2: Confirm boolean presence without printing the key:
.\.venv-tts\Scripts\python.exe -m tts.cli geraikita-check
# Step 3: Run a single authorized chunk smoke test (1 request = ~100 GP documented):
.\.venv-tts\Scripts\python.exe -c "from tts.geraikita import GeraiKitaTTSClient, GeraiKitaBatchAuthorization; c = GeraiKitaTTSClient(); auth = GeraiKitaBatchAuthorization(batch_id='smoke_test_001', authorized=True, authorized_by='manual_user', authorized_at_utc='2026-12-08T00:00:00Z', max_live_requests=1, estimated_max_gp=100, allowed_episode_ids=['ep_smoke_001']); print(c.synthesize_episode(episode_id='ep_smoke_001', batch_id='smoke_test_001', category_id='fiction', text='Uji singkat suara narator studio.', output_wav_path='production/.tts-cache/geraikita/smoke_test.wav', live=True, batch_auth=auth))"
```

---

## 10. Files Added / Updated for GeraiKita Migration

- [tts/geraikita.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/geraikita.py) (new)
- [tts/errors.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/errors.py) (added `TTSPaymentRequiredError`)
- [tts/__init__.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/__init__.py) (exported GeraiKita public symbols)
- [tts/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tts/cli.py) (added `geraikita-check`, `geraikita-gate-status`, `geraikita-preflight`)
- [docs/geraikita_tts_config.json](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/geraikita_tts_config.json) (new centralized config)
- [cartoon-short-kit/scripts/env-loader.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/env-loader.mjs) (new server-side Node.js `.env` loader)
- [pipeline/orchestrator.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/orchestrator.py) (freezes `tts_provider` & `tts_provider_policy` on `create_batch()`)
- [.env.example](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.env.example) (added empty `GERAIKITA_API_KEY=` placeholder)
- `.env` (safely appended empty `GERAIKITA_API_KEY=`; existing entries preserved)
- [.agents/skills/buat-short/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/buat-short/SKILL.md) (updated workflow & packaging rules)
- [.agents/skills/shorts-studio-workflow/SKILL.md](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/.agents/skills/shorts-studio-workflow/SKILL.md) (updated CLI reference & packaging rules)
- [tests/test_geraikita_tts.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/tests/test_geraikita_tts.py) (20 offline unit/integration test cases)
