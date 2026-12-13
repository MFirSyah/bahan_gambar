# Render Process Lifecycle & Hang Fix Report

**Date:** 2026-12-08  
**Workspace:** `D:\PORTOFOLIO\CLAUDE EDITING VIDEO`  
**Remotion Version:** `@remotion/renderer@4.0.548`  
**Target Hardware:** AMD Ryzen 5 2400G · 16 GB RAM · Radeon RX 570 4 GB (`--gl angle`, `concurrency=2`, `max_parallel_renders=1`)  
**Status:** FIXED & LIVE-VERIFIED ACROSS ALL 3 FULL 1080×1920 RENDERS (0 hangs, 0 lingering handles, natural Node.js exit `0`)

---

## 1. Confirmed Root Cause of the >2-Hour Render Queue Hang

Direct inspection of installed `@remotion/renderer@4.0.548` source (`render-frames.js` L339–384, `select-composition.js` L204–212, `prepare-server.js`, `open-browser.js`) and `cartoon-short-kit/scripts/render-episode.mjs` confirmed **three compounding causes**:

1. **Fire-and-forget cleanup in `@remotion/renderer@4.0.548`:** Both `selectComposition()` and `renderFrames()` call `resolve(res)` *before* `.finally()` completes, triggering `browserReplacer.close(openedPages)` and `cleanupServer(false)` (`waitForSymbolicationToBeDone()`, `serveStatic.close()`, offthread video server teardown) without awaiting them.
2. **Per-chunk browser/server churn + event-loop blocking in `render-episode.mjs`:** Previously, `render-episode.mjs` opened a fresh Chromium + static HTTP server for `selectComposition()` and every 500-frame `renderFrames()` chunk (6 instances per episode), then immediately blocked the Node.js event loop for ~55 s via synchronous `execFileSync("ffmpeg", ...)`, leaving Chromium DevTools WebSocket / stdio pipe / HTTP keep-alive handles alive and leaking `puppeteer_dev_chrome_profile-*` temp dirs. A prior `setTimeout(() => process.exit(0), 250)` shortcut exited without awaiting cleanup or FFprobe validation.
3. **Blind blocking subprocess & non-recoverable resume in `pipeline/render_queue.py`:** The queue previously called blocking `subprocess.run()` with zero heartbeat or inactivity watchdog, and recovered stale `RENDERING` manifests by blindly transitioning `RENDERING → RENDER_FAILED → QUEUED`, forcing unnecessary full re-renders even when `FINAL.mp4`, all PNG frames, and `render_benchmark.json` were already complete.

> **Environment Note (Sandbox Process Visibility):** Within the Windows sandbox session, `Get-Process` reflects only container-scoped processes (`Count == 2`); host-level residual processes outside the sandbox cannot be enumerated from inside the container. At preflight, the earlier Part 1 hang had already been reconciled at `2026-12-07T17:22:36Z` with no `.render_queue.lock` present.

---

## 2. Implemented Lifecycle Fixes

### Node.js Renderer Layer
- **[render-lifecycle.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/render-lifecycle.mjs) (new):**
  - `atomicWriteJson()`, `raceWithTimeout()` (always calls `clearTimeout` in `finally` to prevent leaked ref'd timers).
  - `validateMp4WithFfprobe()` (verifies container, codec, `yuv420p`, `1080×1920`, `30 fps`, frame count, audio stream, duration).
  - `spawnAsyncWithHeartbeat()` (non-blocking `spawn("ffmpeg")` writing to `.tmp.mp4` staging file).
  - `closeBrowserSafely()`, `terminateTrackedChildPid()` (**strictly PID-only; zero `/IM` image kills**), `destroyChildStreams()`, `inspectActiveResources()`.
  - `createHeartbeatWriter()` (writes live `render_heartbeat.json`).
  - `runShutdownSequence()` (ordered close of browser/pages, servers, tracked children, streams, temp profile cleanup; `.unref()`'d forced exit fallback is armed **ONLY** when `renderComplete && ffmpegComplete && outputValidated && benchmarkWritten && cleanupAwaited` are all `true` AND non-stdio handles still linger).
- **[render-episode.mjs](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/scripts/render-episode.mjs):**
  - Reuses **one explicit `openBrowser()` `puppeteerInstance`** across `selectComposition()` and all 500-frame `renderFrames()` chunks.
  - Explicitly closes Chromium **before** FFmpeg encoding to free RX 570 4 GB VRAM and RAM.
  - Encodes via async FFmpeg into `.tmp.mp4`, validates staging MP4 with `ffprobe` **before** atomic rename to `FINAL.mp4`.
  - Writes `render_benchmark.json` schema `v1.1.0`, runs `runShutdownSequence()` in `finally`, and terminates via `process.exitCode` (normal Node.js exit).

### Python Manifest & Supervisor Layer
- **[pipeline/manifest.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/manifest.py):**
  - Added granular lifecycle states (`RENDER_ARTIFACTS_COMPLETE`, `RENDER_PROCESS_CLEANUP`, `QA_RUNNING`, `RECOVERY_REQUIRED`, `FAILED`) keeping `QA_PASSED` strictly terminal for standard transitions.
  - Added audited `reopen_episode_for_authorized_repair(..., authorized=True, reason=...)` recording `repair_history`.
- **[pipeline/render_queue.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/render_queue.py) & [pipeline/cli.py](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/pipeline/cli.py):**
  - Added `WatchdogConfig`, `RenderStallError`, `is_pid_running`, `inspect_process_ownership`, `safe_terminate_owned_process` (never uses `/IM` broad kills), `count_valid_png_frames`, `validate_completed_render_artifacts`, and 6 canonical classifications (`HEALTHY_RENDERING`, `SLOW_HEALTHY_RENDERING`, `POST_COMPLETE_LINGERING`, `STALLED`, `FAILED`, `EXITED_MANIFEST_STALE`).
  - Protects slow healthy renders (inactivity-based watchdog, NOT a fixed 2-hour wall-clock limit).
  - Safe stale-`RENDERING` recovery (`reconcile_stale_rendering_episode` + CLI `python -m pipeline reconcile-render`): recovers complete validated episodes directly to QA **without re-rendering**.
  - **Real-world bug caught & fixed during live Flannan Part 1 re-render:** When re-rendering an episode that already had a pre-existing prior `FINAL.mp4` + `render_benchmark.json` on disk (with empty `frames_png`), the mid-render supervisor poll cached an initial `last_validation = {valid: False, errors: ["Incomplete PNG frames: 0/2136"]}` and returned it post-exit without re-validating. Fixed by checking `bench_is_fresh` (`cur_bench_mtime > initial_bench_mtime`) during mid-render polls **and** always running fresh post-exit `validate_completed_render_artifacts()` on clean child exit. Added permanent regression test `test_15_rerender_with_preexisting_benchmark_revalidates_after_exit`.

---

## 3. Live Production Render Verification (`batch_20261207_flannan_1900`)

All three full `1080 × 1920 @ 30 FPS` Flannan episodes rendered sequentially (`max_parallel_renders = 1`) using the new lifecycle implementation (**19m02s total queue wall time**, ~36.5 s faster on Part 1 than the old 371.12 s run due to single Chromium reuse):

| Episode | Frames | Render Frames Time (FPS) | FFmpeg Encode Time | Total Wall Time | Output MP4 Size | Browser Errors | `cleanup_ok` | `active_resources_after_cleanup` | Exit Code |
| :--- | ---: | ---: | ---: | ---: | ---: | :---: | :---: | :---: | :---: |
| `ep009` (Part 1) | 2,136 | 268.40 s (7.96 FPS) | 54.49 s | **334.63 s** | 18,224,079 B (17.38 MB) | 0 | `true` | `[]` | `0` (natural) |
| `ep010` (Part 2) | 2,136 | 265.10 s (8.06 FPS) | 76.52 s | **350.90 s** | 16,603,641 B (15.83 MB) | 0 | `true` | `[]` | `0` (natural) |
| `ep011` (Part 3) | 2,232 | 325.71 s (6.85 FPS) | 66.83 s | **401.91 s** | 20,966,361 B (19.99 MB) | 0 | `true` | `[]` | `0` (natural) |

- Every episode closed Chromium pre-encode (`browser_closed_pre_encode: true`, `forcedPidKill: false`), left **zero active non-stdio resources after cleanup** (`[]`), exited naturally with code `0`, and had its intermediate PNGs safely freed after `QA_PASSED` (**~5.50 GB + 20 webpack temp bundles freed** across the batch).

---

## 4. Offline Lifecycle Test Suite

Verified via `pytest tests/test_render_lifecycle.py` (**17/17 PASSED**):
- Covers all 14 required lifecycle/watchdog/recovery/safety scenarios (`test_01`–`test_14`), manifest state transitions + `reopen_episode_for_authorized_repair`, dry-run clean exit, zero `/IM` image kill audit across JS/Python, and `test_15` pre-existing benchmark re-render regression test.
