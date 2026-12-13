/**
 * Deterministic render-process lifecycle, validation, heartbeat & shutdown manager
 * for `cartoon-short-kit/scripts/render-episode.mjs`.
 *
 * Implements the ordered shutdown sequence:
 *   RENDER COMPLETE
 *     -> FFMPEG COMPLETE
 *     -> OUTPUT VALIDATION COMPLETE
 *     -> WRITE BENCHMARK
 *     -> FLUSH LOGS AND OUTPUTS
 *     -> CLOSE REMOTION/CHROMIUM RESOURCES
 *     -> CLOSE STREAMS AND CHILD PROCESSES
 *     -> VERIFY CLEANUP
 *     -> NORMAL NODE.JS EXIT
 *
 * Never issues a blind unconditional `process.exit(0)`. A bounded `.unref()`'d
 * fallback exit timer is armed ONLY after:
 *   1. renderComplete === true
 *   2. ffmpegComplete === true
 *   3. outputValidated === true
 *   4. benchmarkWritten === true
 *   5. cleanupAwaited === true
 *   6. non-stdio event-loop resources remain active (e.g. Remotion 4.x unawaited
 *      internal `serveStatic` / `offthreadVideoServer` handles).
 */
import fs from "node:fs";
import path from "node:path";
import { execFile, spawn } from "node:child_process";

const IGNORED_STDIO_RESOURCES = new Set(["TTYWrap", "PipeWrap", "FileHandle", "Stdio"]);

/**
 * Atomic JSON file writer safe against concurrent readers on Windows.
 */
export function atomicWriteJson(filePath, data) {
  const target = path.resolve(filePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  const tmp = `${target}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`;
  let fd = null;
  try {
    fd = fs.openSync(tmp, "w");
    fs.writeSync(fd, payload, 0, "utf-8");
    try {
      fs.fsyncSync(fd);
    } catch {
      // Some virtual filesystems do not support fsync; ignore cleanly.
    }
    fs.closeSync(fd);
    fd = null;
    try {
      fs.renameSync(tmp, target);
    } catch (err) {
      if (process.platform === "win32" && (err?.code === "EPERM" || err?.code === "EACCES")) {
        fs.copyFileSync(tmp, target);
        fs.unlinkSync(tmp);
      } else {
        throw err;
      }
    }
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // ignore
    }
    throw err;
  }
}

/**
 * Parse FFprobe rational frame rate strings (e.g. "30/1") to a finite number.
 */
export function parseRationalFps(rateStr) {
  const raw = String(rateStr ?? "0").trim();
  if (raw.includes("/")) {
    const [num, den] = raw.split("/", 2);
    const d = Number(den);
    return Number.isFinite(d) && d > 0 ? Number(num) / d : 0;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Check whether an OS PID is currently alive (cross-platform, zero kill side effects).
 */
export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means process exists but owned by another user/elevation
    return err?.code === "EPERM";
  }
}

/**
 * Terminate ONLY a specific tracked child PID owned by this render session.
 * NEVER uses image-name kills (e.g. `/IM node.exe` or `/IM chrome.exe`).
 */
export async function terminateTrackedChildPid(pid, { proc = null, timeoutMs = 4000 } = {}) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return { pid, terminated: true, method: "invalid_pid_noop" };
  }
  if (!isPidAlive(pid)) {
    return { pid, terminated: true, method: "already_exited" };
  }
  if (process.platform === "win32") {
    await new Promise((resolve) => {
      const killer = execFile(
        "taskkill",
        ["/PID", String(pid), "/T", "/F"],
        { timeout: timeoutMs, windowsHide: true },
        () => resolve(),
      );
      killer.unref?.();
    });
    if (!isPidAlive(pid)) {
      return { pid, terminated: true, method: "taskkill_pid_tree" };
    }
  }
  try {
    if (proc && typeof proc.kill === "function") {
      proc.kill("SIGKILL");
    } else {
      process.kill(pid, "SIGKILL");
    }
  } catch {
    // Process may have exited between check and kill.
  }
  await delayUnref(150);
  return { pid, terminated: !isPidAlive(pid), method: "sigkill" };
}

/**
 * Timer helper that does not pin the Node.js event loop unnecessarily.
 */
export function delayUnref(ms, { keepAlive = false } = {}) {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, Math.max(0, ms));
    if (!keepAlive && typeof t.unref === "function") {
      t.unref();
    }
  });
}

/**
 * Race a promise against a bounded timeout, ALWAYS clearing the timer so no
 * stray ref'd Timeout handle can keep the Node.js event loop alive.
 */
async function raceWithTimeout(promise, timeoutMs) {
  let timer = null;
  let timedOut = false;
  try {
    const value = await Promise.race([
      Promise.resolve(promise),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          timedOut = true;
          resolve(undefined);
        }, Math.max(0, timeoutMs));
      }),
    ]);
    return { timedOut, value };
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Flush a writable stream (stdout/stderr) cleanly with a bounded timeout.
 */
export function flushStream(stream, timeoutMs = 3000) {
  if (!stream || stream.destroyed || stream.writableEnded) {
    return Promise.resolve({ flushed: true, timedOut: false });
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ flushed: false, timedOut: true }), timeoutMs);
    timer.unref?.();
    try {
      stream.write("", (err) => finish({ flushed: !err, timedOut: false, error: err ? String(err) : null }));
    } catch (err) {
      finish({ flushed: false, timedOut: false, error: String(err) });
    }
  });
}

/**
 * Destroy stdio streams of a spawned ChildProcess so lingering pipe handles cannot pin Node.
 */
export function destroyChildStreams(proc) {
  if (!proc) return;
  for (const key of ["stdin", "stdout", "stderr"]) {
    const s = proc[key];
    if (s && typeof s.destroy === "function" && !s.destroyed) {
      try {
        s.destroy();
      } catch {
        // ignore
      }
    }
  }
  if (typeof proc.unref === "function") {
    try {
      proc.unref();
    } catch {
      // ignore
    }
  }
}

/**
 * Inspect currently active Node.js event-loop resources, excluding standard console handles.
 */
export function inspectActiveResources() {
  if (typeof process.getActiveResourcesInfo === "function") {
    const raw = process.getActiveResourcesInfo();
    // Filter baseline TTY/stdio pipe handles; keep sockets, servers, child procs, timers.
    const counts = {};
    const filtered = [];
    for (const r of raw) {
      counts[r] = (counts[r] || 0) + 1;
      if (r === "TTYWrap") continue;
      filtered.push(r);
    }
    // Up to 3 stdio PipeWrap handles are normal when stdout/stderr/stdin are piped to Python.
    let pipeAllowance = 3;
    const nonStdio = [];
    for (const r of filtered) {
      if (r === "PipeWrap" && pipeAllowance > 0) {
        pipeAllowance--;
        continue;
      }
      nonStdio.push(r);
    }
    return {
      raw,
      nonStdio,
      hasSuspiciousResources: nonStdio.length > 0,
    };
  }
  const handles = typeof process._getActiveHandles === "function" ? process._getActiveHandles() : [];
  const names = handles
    .map((h) => h?.constructor?.name || typeof h)
    .filter((n) => !IGNORED_STDIO_RESOURCES.has(n));
  return {
    raw: names,
    nonStdio: names,
    hasSuspiciousResources: names.length > 0,
  };
}

/**
 * Run a child executable asynchronously while emitting periodic heartbeats
 * (avoids blocking Node's event loop during multi-second FFmpeg encodes).
 */
export function spawnAsyncWithHeartbeat(
  bin,
  args,
  {
    cwd,
    env,
    stdio = "inherit",
    heartbeatIntervalMs = 2000,
    onSpawn = null,
    onHeartbeat = null,
    captureOutput = false,
  } = {},
) {
  return new Promise((resolve, reject) => {
    const effectiveStdio = captureOutput ? ["ignore", "pipe", "pipe"] : stdio;
    const child = spawn(bin, args, {
      cwd,
      env,
      stdio: effectiveStdio,
      windowsHide: true,
    });
    if (onSpawn) {
      try {
        onSpawn(child);
      } catch {
        // ignore callback error
      }
    }
    const stdoutChunks = [];
    const stderrChunks = [];
    if (captureOutput) {
      child.stdout?.on("data", (d) => stdoutChunks.push(d));
      child.stderr?.on("data", (d) => stderrChunks.push(d));
    }
    const startedAt = Date.now();
    const hb =
      onHeartbeat && heartbeatIntervalMs > 0
        ? setInterval(() => {
            try {
              onHeartbeat({ pid: child.pid ?? null, elapsedSec: (Date.now() - startedAt) / 1000 });
            } catch {
              // ignore
            }
          }, heartbeatIntervalMs)
        : null;
    hb?.unref?.();

    const cleanupTimer = () => {
      if (hb) clearInterval(hb);
    };

    child.once("error", (err) => {
      cleanupTimer();
      destroyChildStreams(child);
      reject(err);
    });
    child.once("close", (code, signal) => {
      cleanupTimer();
      destroyChildStreams(child);
      resolve({
        pid: child.pid ?? null,
        code: code ?? (signal ? 1 : 0),
        signal: signal ?? null,
        stdout: captureOutput ? Buffer.concat(stdoutChunks).toString("utf-8") : "",
        stderr: captureOutput ? Buffer.concat(stderrChunks).toString("utf-8") : "",
        elapsedSec: (Date.now() - startedAt) / 1000,
      });
    });
  });
}

/**
 * Validate rendered MP4 using FFprobe before accepting completion or writing benchmark.
 */
export async function validateMp4WithFfprobe(
  mp4Path,
  {
    expectedWidth = 1080,
    expectedHeight = 1920,
    expectedFps = 30,
    expectedVideoCodec = "h264",
    expectedPixFmt = "yuv420p",
    expectedFrames = null,
    expectedDurationSec = null,
    durationToleranceSec = 0.35,
    expectedAudioCodec = "aac",
    expectedAudioRate = 48000,
    expectedAudioChannels = 2,
    ffprobeBin = "ffprobe",
    probeRunner = null,
  } = {},
) {
  const errors = [];
  const resolved = path.resolve(mp4Path);
  if (!fs.existsSync(resolved)) {
    return { ok: false, errors: [`Output MP4 does not exist: ${resolved}`], sizeBytes: 0, probe: null };
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile() || stat.size <= 0) {
    return { ok: false, errors: [`Output MP4 is empty (0 bytes): ${resolved}`], sizeBytes: stat.size, probe: null };
  }

  let probeData = null;
  try {
    if (probeRunner) {
      probeData = await probeRunner(resolved);
    } else {
      const res = await spawnAsyncWithHeartbeat(
        ffprobeBin,
        ["-v", "error", "-show_format", "-show_streams", "-of", "json", resolved],
        { captureOutput: true, heartbeatIntervalMs: 0 },
      );
      if (res.code !== 0) {
        return {
          ok: false,
          errors: [`ffprobe exited with code ${res.code}: ${(res.stderr || "").trim()}`],
          sizeBytes: stat.size,
          probe: null,
        };
      }
      probeData = JSON.parse(res.stdout);
    }
  } catch (err) {
    return {
      ok: false,
      errors: [`ffprobe failed for ${resolved}: ${err?.message || err}`],
      sizeBytes: stat.size,
      probe: null,
    };
  }

  const streams = Array.isArray(probeData?.streams) ? probeData.streams : [];
  const vStream = streams.find((s) => s?.codec_type === "video") || null;
  const aStream = streams.find((s) => s?.codec_type === "audio") || null;
  const fmtDur = Number(probeData?.format?.duration ?? 0);

  if (!vStream) {
    errors.push("Missing video stream in MP4.");
  } else {
    const w = Number(vStream.width ?? 0);
    const h = Number(vStream.height ?? 0);
    const fps = parseRationalFps(vStream.r_frame_rate);
    const codec = String(vStream.codec_name ?? "");
    const pixFmt = String(vStream.pix_fmt ?? "");
    const nbFrames = Number(vStream.nb_frames ?? 0);
    if (expectedWidth && w !== expectedWidth) errors.push(`Width ${w} != expected ${expectedWidth}`);
    if (expectedHeight && h !== expectedHeight) errors.push(`Height ${h} != expected ${expectedHeight}`);
    if (expectedFps && Math.abs(fps - expectedFps) > 0.05) errors.push(`FPS ${fps.toFixed(3)} != expected ${expectedFps}`);
    if (expectedVideoCodec && codec !== expectedVideoCodec) errors.push(`Video codec '${codec}' != expected '${expectedVideoCodec}'`);
    if (expectedPixFmt && pixFmt !== expectedPixFmt) errors.push(`Pixel format '${pixFmt}' != expected '${expectedPixFmt}'`);
    if (nbFrames <= 0) {
      errors.push(`Invalid video nb_frames=${nbFrames}`);
    } else if (expectedFrames !== null && Math.abs(nbFrames - expectedFrames) > 1) {
      errors.push(`Video frame count ${nbFrames} != expected ${expectedFrames}`);
    }
  }

  if (!aStream) {
    errors.push("Missing audio stream in MP4.");
  } else {
    const acodec = String(aStream.codec_name ?? "");
    const asr = Number(aStream.sample_rate ?? 0);
    const ach = Number(aStream.channels ?? 0);
    if (expectedAudioCodec && acodec !== expectedAudioCodec) errors.push(`Audio codec '${acodec}' != expected '${expectedAudioCodec}'`);
    if (expectedAudioRate && asr !== expectedAudioRate) errors.push(`Audio sample_rate ${asr} != expected ${expectedAudioRate}`);
    if (expectedAudioChannels && ach !== expectedAudioChannels) errors.push(`Audio channels ${ach} != expected ${expectedAudioChannels}`);
  }

  if (!Number.isFinite(fmtDur) || fmtDur <= 0) {
    errors.push(`Invalid format duration: ${fmtDur}`);
  } else if (expectedDurationSec !== null && Math.abs(fmtDur - expectedDurationSec) > durationToleranceSec) {
    errors.push(
      `Duration ${fmtDur.toFixed(3)}s differs from expected ${Number(expectedDurationSec).toFixed(3)}s (tol ${durationToleranceSec}s)`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    sizeBytes: stat.size,
    durationSec: Number.isFinite(fmtDur) ? Number(fmtDur.toFixed(3)) : 0,
    video: vStream
      ? {
          width: Number(vStream.width ?? 0),
          height: Number(vStream.height ?? 0),
          codec: vStream.codec_name ?? null,
          pix_fmt: vStream.pix_fmt ?? null,
          r_frame_rate: vStream.r_frame_rate ?? null,
          nb_frames: Number(vStream.nb_frames ?? 0),
        }
      : null,
    audio: aStream
      ? {
          codec: aStream.codec_name ?? null,
          sample_rate: Number(aStream.sample_rate ?? 0),
          channels: Number(aStream.channels ?? 0),
        }
      : null,
  };
}

/**
 * Gracefully close an explicit Remotion `openBrowser()` Puppeteer instance,
 * closing tabs first, awaiting `close({ silent: true })` under a timeout,
 * destroying stdio pipe handles, and terminating ONLY its own child PID if stuck.
 */
export async function closeBrowserSafely(browser, { timeoutMs = 8000 } = {}) {
  const result = {
    hadBrowser: Boolean(browser),
    browserPid: null,
    pagesClosed: 0,
    closedGracefully: false,
    forcedPidKill: false,
    errors: [],
  };
  if (!browser) {
    result.closedGracefully = true;
    return result;
  }

  let childProc = null;
  try {
    childProc = typeof browser.process === "function" ? browser.process() : null;
    result.browserPid = Number.isInteger(childProc?.pid) ? childProc.pid : null;
  } catch (err) {
    result.errors.push(`browser.process() lookup error: ${err?.message || err}`);
  }

  // 1. Close open pages first so WebGL contexts release D3D11/ANGLE cleanly
  if (typeof browser.pages === "function") {
    try {
      const { value: pages } = await raceWithTimeout(browser.pages(), Math.min(2500, timeoutMs));
      if (Array.isArray(pages)) {
        await Promise.allSettled(
          pages.map(async (p) => {
            if (p && typeof p.close === "function") {
              await raceWithTimeout(p.close(), 1500);
              result.pagesClosed++;
            }
          }),
        );
      }
    } catch (err) {
      const msg = String(err?.message || err);
      if (!msg.includes("Target closed") && !msg.includes("Session closed")) {
        result.errors.push(`pages close error: ${msg}`);
      }
    }
  }

  // 2. Await browser.close({ silent: true }) with bounded timeout (always clear timer!)
  if (typeof browser.close === "function") {
    try {
      const { timedOut } = await raceWithTimeout(browser.close({ silent: true }), timeoutMs);
      if (timedOut) {
        result.errors.push(`browser.close() timed out after ${timeoutMs}ms`);
      } else {
        result.closedGracefully = true;
      }
    } catch (err) {
      const msg = String(err?.message || err);
      if (msg.includes("Target closed") || msg.includes("Session closed")) {
        result.closedGracefully = true;
      } else {
        result.errors.push(`browser.close() error: ${msg}`);
      }
    }
  }

  // 3. Disconnect transport if exposed
  if (typeof browser.disconnect === "function") {
    try {
      await raceWithTimeout(browser.disconnect(), 500);
    } catch {
      // ignore
    }
  }

  // 4. Destroy child stdio pipes and kill ONLY this tracked Chrome PID if still alive
  destroyChildStreams(childProc);
  if (result.browserPid && isPidAlive(result.browserPid)) {
    const killRes = await terminateTrackedChildPid(result.browserPid, { proc: childProc });
    result.forcedPidKill = killRes.method !== "already_exited";
    if (!killRes.terminated) {
      result.errors.push(`Tracked browser PID ${result.browserPid} still alive after ${killRes.method}`);
    }
  }

  return result;
}

/**
 * Structured atomic heartbeat writer (`render_heartbeat.json`).
 */
export function createHeartbeatWriter(heartbeatPath, baseFields) {
  let state = {
    schema_version: "1.0.0",
    pid: process.pid,
    parent_pid: process.ppid ?? null,
    started_at_utc: new Date().toISOString(),
    last_heartbeat_utc: new Date().toISOString(),
    stage: "starting",
    browser_pid: null,
    ffmpeg_pid: null,
    ffmpeg_status: "pending",
    frames_completed: 0,
    frames_total: null,
    chunk_start: null,
    chunk_end: null,
    render_complete: false,
    ffmpeg_complete: false,
    output_validated: false,
    benchmark_written: false,
    cleanup_started: false,
    cleanup_completed: false,
    cleanup_ok: false,
    cleanup_errors: [],
    active_resources_after_cleanup: [],
    error: null,
    ...baseFields,
  };
  let lastWriteMs = 0;

  return {
    getState: () => ({ ...state }),
    update(patch, { force = true, minIntervalMs = 1500 } = {}) {
      const nowMs = Date.now();
      state = {
        ...state,
        ...patch,
        last_heartbeat_utc: new Date(nowMs).toISOString(),
      };
      if (!force && nowMs - lastWriteMs < minIntervalMs) {
        return state;
      }
      if (heartbeatPath) {
        try {
          atomicWriteJson(heartbeatPath, state);
          lastWriteMs = nowMs;
        } catch {
          // Heartbeat failure must not abort a healthy render.
        }
      }
      return state;
    },
  };
}

/**
 * Execute the verified shutdown sequence and allow normal Node.js termination.
 *
 * Returns a full diagnostic record; arms an `.unref()`'d fallback exit ONLY
 * after cleanup has been awaited AND (for exit 0) every completion flag is true.
 */
export async function runShutdownSequence({
  completion,
  getBrowser = () => null,
  clearBrowser = () => {},
  extraCleanups = [],
  trackedChildren = [],
  streamsToClose = [],
  stdoutStream = process.stdout,
  stderrStream = process.stderr,
  heartbeat = null,
  browserCloseTimeoutMs = 8000,
  extraCleanupTimeoutMs = 4000,
  settleMs = 200,
  exitGraceMs = 5000,
  allowForcedExitFallback = true,
  inspectResourcesFn = inspectActiveResources,
  exitFn = (code) => process.exit(code),
  onStage = null,
} = {}) {
  const stages = [];
  const cleanupErrors = [];
  const recordStage = (name) => {
    stages.push(name);
    onStage?.(name);
  };

  const c = {
    mode: "render",
    renderComplete: false,
    ffmpegComplete: false,
    outputValidated: false,
    benchmarkWritten: false,
    failed: false,
    errorMessage: null,
    ...completion,
  };

  // Step 1: Flush logs and outputs before teardown
  recordStage("FLUSH_LOGS_AND_OUTPUTS");
  heartbeat?.update({ stage: "flushing_logs", cleanup_started: true });
  const outFlush = await flushStream(stdoutStream, 2000);
  const errFlush = await flushStream(stderrStream, 2000);
  if (!outFlush.flushed && outFlush.error) cleanupErrors.push(`stdout flush: ${outFlush.error}`);
  if (!errFlush.flushed && errFlush.error) cleanupErrors.push(`stderr flush: ${errFlush.error}`);

  // Step 2: Close Remotion / Chromium resources
  recordStage("CLOSE_REMOTION_CHROMIUM_RESOURCES");
  heartbeat?.update({ stage: "closing_resources" });
  const browser = getBrowser();
  const browserRes = await closeBrowserSafely(browser, { timeoutMs: browserCloseTimeoutMs });
  clearBrowser();
  cleanupErrors.push(...browserRes.errors);

  for (let i = 0; i < extraCleanups.length; i++) {
    const fn = extraCleanups[i];
    if (typeof fn !== "function") continue;
    try {
      const { timedOut } = await raceWithTimeout(fn(), extraCleanupTimeoutMs);
      if (timedOut) {
        cleanupErrors.push(`extraCleanup[${i}] timed out after ${extraCleanupTimeoutMs}ms`);
      }
    } catch (err) {
      cleanupErrors.push(`extraCleanup[${i}] error: ${err?.message || err}`);
    }
  }

  // Step 3: Close streams and tracked child processes
  recordStage("CLOSE_STREAMS_AND_CHILD_PROCESSES");
  for (const s of streamsToClose) {
    if (!s) continue;
    try {
      if (typeof s.close === "function") {
        await raceWithTimeout(
          new Promise((res) => {
            try {
              s.close(() => res());
            } catch {
              res();
            }
          }),
          1500,
        );
      } else if (typeof s.destroy === "function" && !s.destroyed) {
        s.destroy();
      }
    } catch (err) {
      cleanupErrors.push(`stream close error: ${err?.message || err}`);
    }
  }

  for (const child of trackedChildren) {
    if (!child) continue;
    destroyChildStreams(child);
    if (Number.isInteger(child.pid) && isPidAlive(child.pid)) {
      const kres = await terminateTrackedChildPid(child.pid, { proc: child });
      if (!kres.terminated) {
        cleanupErrors.push(`child PID ${child.pid} still alive after termination attempt`);
      }
    }
  }

  // Allow Remotion's internal fire-and-forget `.finally()` server closes to settle
  if (settleMs > 0) {
    await delayUnref(settleMs, { keepAlive: true });
  }

  // Step 4: Verify cleanup
  recordStage("VERIFY_CLEANUP");
  const resources = inspectResourcesFn();
  const cleanupAwaited = true;
  const cleanupOk = cleanupErrors.length === 0;

  const fullyCompletedRender =
    c.mode === "render"
      ? Boolean(!c.failed && c.renderComplete && c.ffmpegComplete && c.outputValidated && c.benchmarkWritten && cleanupAwaited)
      : Boolean(!c.failed && c.renderComplete && cleanupAwaited);

  const desiredExitCode = c.failed ? 1 : fullyCompletedRender ? 0 : 1;

  heartbeat?.update({
    stage: c.failed ? "failed" : fullyCompletedRender ? "completed" : "incomplete",
    browser_pid: null,
    cleanup_completed: true,
    cleanup_ok: cleanupOk,
    cleanup_errors: cleanupErrors,
    active_resources_after_cleanup: resources.nonStdio,
    exit_code: desiredExitCode,
    error: c.errorMessage,
  });

  // Final log flush
  await flushStream(stdoutStream, 1000);
  await flushStream(stderrStream, 1000);

  // Step 5: Allow normal Node.js exit (never blind immediate process.exit(0))
  recordStage("NORMAL_NODE_EXIT_READY");
  let fallbackArmed = false;
  let fallbackTimer = null;

  if (allowForcedExitFallback && resources.hasSuspiciousResources) {
    // Only arm exit(0) when EVERY completion flag AND awaited cleanup are verified true!
    // Never force exit(0) after an incomplete render!
    if (fullyCompletedRender && desiredExitCode === 0) {
      fallbackArmed = true;
      fallbackTimer = setTimeout(() => {
        const after = inspectResourcesFn();
        if (after.hasSuspiciousResources) {
          try {
            process.stderr.write(
              `[render-lifecycle] Lingering non-stdio handle(s) after verified render & cleanup ` +
                `(${after.nonStdio.join(", ")}); issuing post-cleanup exit(0).\n`,
            );
          } catch {
            // ignore
          }
          exitFn(0);
        }
      }, Math.max(50, exitGraceMs));
      fallbackTimer.unref?.();
    } else if (c.failed && cleanupAwaited) {
      fallbackArmed = true;
      fallbackTimer = setTimeout(() => {
        const after = inspectResourcesFn();
        if (after.hasSuspiciousResources) {
          exitFn(1);
        }
      }, Math.max(50, exitGraceMs));
      fallbackTimer.unref?.();
    }
  }

  return {
    stages,
    cleanupAwaited,
    cleanupOk,
    cleanupErrors,
    browserResult: browserRes,
    activeResources: resources.nonStdio,
    hasSuspiciousResources: resources.hasSuspiciousResources,
    fullyCompletedRender,
    desiredExitCode,
    fallbackArmed,
    fallbackTimer,
  };
}
