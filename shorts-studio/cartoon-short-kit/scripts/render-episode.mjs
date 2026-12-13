/**
 * Generic Episode Renderer for Antigravity 3D Shorts Studio.
 *
 * Uses the hardware-proven pipeline for AMD Ryzen 5 2400G / 16 GB RAM / RX 570 4 GB:
 *   - WebGL ANGLE D3D11 (`--gl angle`), `concurrency=2`
 *   - Explicit single reusable Chromium instance via `openBrowser()` (`puppeteerInstance`)
 *     closed explicitly and awaited before exit (fixes Remotion 4.0.548 fire-and-forget
 *     `.finally()` leak in `select-composition.js` & `render-frames.js`)
 *   - Chunked `renderFrames()` -> lossless PNG intermediates (resume-safe)
 *   - Async system FFmpeg encoding (`libx264` + `aac` + `bt709` + `+faststart`) into a
 *     staging `.tmp.mp4` file atomically replaced on exit 0 (avoids `@remotion/compositor`
 *     ffmpeg crash `0xC0000005` and keeps event loop responsive for heartbeats)
 *   - Post-encode FFprobe output validation BEFORE writing `render_benchmark.json`
 *   - Structured live heartbeat JSON (`render_heartbeat.json`) for Python supervisor watchdog
 *   - Single `selectComposition()` call (fixes audit P2-3 duplicate call)
 *   - Batch/episode-scoped temp dir under `cartoon-short-kit/.remotion-tmp/batches/<batch>/<ep>/`
 *   - Hard `<= max_duration_seconds` (90 s) guard before rendering
 *   - Ordered shutdown sequence allowing normal Node.js termination
 *
 * Usage:
 *   node scripts/render-episode.mjs --config <episode_config.json> [--render | --stills | --dry-run]
 *   node scripts/render-episode.mjs --comp <CompId> --audio <mix.wav> --out <FINAL.mp4> [options]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  atomicWriteJson,
  closeBrowserSafely,
  createHeartbeatWriter,
  runShutdownSequence,
  spawnAsyncWithHeartbeat,
  validateMp4WithFfprobe,
} from "./render-lifecycle.mjs";

const KIT_ROOT = path.resolve(import.meta.dirname, "..");
const WS_ROOT = path.resolve(KIT_ROOT, "..");
const DEFAULT_VIDEO_CONFIG = path.join(WS_ROOT, "docs", "video_render_config.json");

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        opts[k] = next;
        i++;
      } else {
        opts[k] = "true";
      }
    }
  }
  return opts;
}

function countValidPngFrames(framesDir, minPngBytes) {
  if (!fs.existsSync(framesDir)) return 0;
  let count = 0;
  for (const name of fs.readdirSync(framesDir)) {
    if (!/^element-\d+\.png$/.test(name)) continue;
    try {
      if (fs.statSync(path.join(framesDir, name)).size >= minPngBytes) {
        count++;
      }
    } catch {
      // ignore transient file access
    }
  }
  return count;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const mode =
    opts["render"] === "true"
      ? "render"
      : opts["stills"] === "true"
        ? "stills"
        : opts["dry-run"] === "true"
          ? "dry-run"
          : "dry-run";

  const vcfgPath = path.resolve(opts["video-config"] || DEFAULT_VIDEO_CONFIG);
  const vcfg = JSON.parse(fs.readFileSync(vcfgPath, "utf-8"));
  const epCfg = opts["config"] ? JSON.parse(fs.readFileSync(path.resolve(opts["config"]), "utf-8")) : null;
  const rcfg = epCfg?.render_configuration || {};

  const episodeId = opts["episode-id"] || epCfg?.episode_id || "episode";
  const batchId = opts["batch-id"] || epCfg?.batch_id || "standalone";
  const compId = opts["comp"] || epCfg?.composition_id;
  const audioWav = path.resolve(opts["audio"] || epCfg?.audio_mix_path || "");
  const outMp4 = path.resolve(opts["out"] || epCfg?.output_mp4_path || "");
  const benchmarkPath = path.resolve(
    opts["benchmark-out"] || epCfg?.benchmark_path || path.join(path.dirname(outMp4), "render_benchmark.json"),
  );
  const heartbeatPath = path.resolve(
    opts["heartbeat-out"] ||
      (epCfg?.qa_directory
        ? path.join(epCfg.qa_directory, "render_heartbeat.json")
        : path.join(path.dirname(benchmarkPath), "render_heartbeat.json")),
  );
  const previewDir = path.resolve(
    opts["stills-dir"] ||
      (epCfg?.preview_directory ? path.join(epCfg.preview_directory, "stills") : path.join(path.dirname(outMp4), "stills")),
  );

  const tmpRoot = path.resolve(
    opts["tmp-root"] || process.env.REMOTION_TMP || path.join(WS_ROOT, vcfg.remotion.temp_root_relative),
  );
  const batchTmpDir = path.join(tmpRoot, "batches", batchId);
  const framesDir = path.resolve(
    opts["frames-dir"] || epCfg?.temp_frames_dir || path.join(batchTmpDir, episodeId, "frames_png"),
  );

  const glMode = opts["gl"] || rcfg.gl || vcfg.remotion.gl || "angle";
  const concurrency = Number(opts["concurrency"] || rcfg.concurrency || vcfg.remotion.concurrency || 2);
  const chunkSize = Number(opts["chunk-size"] || rcfg.chunk_size || vcfg.remotion.chunk_size || 500);
  const scale = Number(
    opts["scale"] || (mode === "stills" ? vcfg.remotion.preview_still_scale : vcfg.remotion.final_render_scale),
  );
  const maxDurationSec = Number(rcfg.max_duration_seconds || vcfg.video.max_duration_seconds || 90.0);
  const expectedFps = Number(rcfg.fps || vcfg.video.fps || 30);
  const expectedWidth = Number(rcfg.width || vcfg.video.width || 1080);
  const expectedHeight = Number(rcfg.height || vcfg.video.height || 1920);
  const expectedVideoCodec = String(vcfg.video.expected_probe_codec || "h264");
  const expectedPixFmt = String(rcfg.pix_fmt || vcfg.video.pix_fmt || "yuv420p");
  const crf = String(rcfg.crf ?? vcfg.video.crf ?? 20);
  const x264Preset = String(rcfg.preset || vcfg.video.preset || "medium");
  const audioBitrate = String(rcfg.audio_bitrate || vcfg.audio.bitrate || "192k");
  const audioRate = String(rcfg.audio_sample_rate_hz || vcfg.audio.sample_rate_hz || 48000);
  const audioChannels = String(rcfg.audio_channels || vcfg.audio.channels || 2);
  const minPngBytes = Number(vcfg.remotion.min_valid_png_bytes || 1024);
  const exitGraceMs = Number(opts["exit-grace-ms"] || vcfg.remotion.exit_grace_ms || 5000);
  const allowForcedExitFallback = opts["no-force-exit-fallback"] !== "true";
  const reuseBrowser = opts["no-browser-reuse"] !== "true";
  const browserExecutable =
    opts["chrome"] || process.env.CHROME_EXECUTABLE || vcfg.remotion.default_chrome_executable;

  if (!compId) {
    console.error("ERROR: Missing composition ID (--comp or --config with composition_id).");
    process.exitCode = 2;
    return;
  }

  // Optional static duration pre-check from timeline.json / shots.json
  let plannedDurationSec = null;
  let plannedFrames = null;
  if (epCfg?.timeline_path && fs.existsSync(epCfg.timeline_path)) {
    const tl = JSON.parse(fs.readFileSync(epCfg.timeline_path, "utf-8"));
    plannedDurationSec = Number(tl.duration_seconds);
    plannedFrames = Number(tl.duration_frames);
  } else if (epCfg?.shots_path && fs.existsSync(epCfg.shots_path)) {
    const sh = JSON.parse(fs.readFileSync(epCfg.shots_path, "utf-8"));
    plannedDurationSec = Number(sh.duration_seconds);
    plannedFrames = Number(sh.duration_frames);
  }
  if (opts["duration-sec"]) {
    plannedDurationSec = Number(opts["duration-sec"]);
  }

  if (plannedDurationSec !== null && plannedDurationSec > maxDurationSec + 0.05) {
    console.error(
      `ERROR: Duration hard-guard triggered: ${plannedDurationSec.toFixed(3)}s > max ${maxDurationSec}s for '${compId}'.`,
    );
    process.exitCode = 3;
    return;
  }

  const inputProps = {
    audioFile: opts["public-audio"] || epCfg?.public_audio_rel || "",
    subtitleEnabled: opts["no-subtitles"] !== "true",
    subtitlePreset: opts["preset"] || epCfg?.subtitle_preset || "PRESET_A",
    themeGenre: opts["genre"] || epCfg?.theme_genre || "horror",
    showSafeZoneGuides: opts["safe-guides"] === "true",
    muteAudio: true, // Audio muxed directly from lossless 48kHz WAV via system ffmpeg
  };

  const plan = {
    mode,
    episode_id: episodeId,
    batch_id: batchId,
    composition_id: compId,
    render_method: vcfg.remotion.render_method,
    video_spec: {
      width: expectedWidth,
      height: expectedHeight,
      fps: expectedFps,
      crf,
      preset: x264Preset,
      max_duration_seconds: maxDurationSec,
    },
    audio_spec: {
      codec: "aac",
      bitrate: audioBitrate,
      sample_rate_hz: Number(audioRate),
      channels: Number(audioChannels),
    },
    hardware: { gl: glMode, concurrency, chunk_size: chunkSize, scale, reuse_browser: reuseBrowser },
    paths: {
      audio_wav: audioWav.replace(/\\/g, "/"),
      audio_wav_exists: Boolean(opts["audio"] || epCfg?.audio_mix_path) && fs.existsSync(audioWav),
      output_mp4: outMp4.replace(/\\/g, "/"),
      frames_dir: framesDir.replace(/\\/g, "/"),
      batch_tmp_dir: batchTmpDir.replace(/\\/g, "/"),
      benchmark_path: benchmarkPath.replace(/\\/g, "/"),
      heartbeat_path: heartbeatPath.replace(/\\/g, "/"),
    },
    planned_duration_seconds: plannedDurationSec,
    planned_frames: plannedFrames,
    duration_guard_ok: plannedDurationSec === null || plannedDurationSec <= maxDurationSec + 0.05,
    inputProps,
  };

  if (mode === "dry-run") {
    if (opts["require-audio"] === "true" && !plan.paths.audio_wav_exists) {
      console.error(`ERROR: Audio WAV missing for dry-run validation: ${audioWav}`);
      process.exitCode = 2;
      return;
    }
    console.log(JSON.stringify({ ok: true, plan }, null, 2));
    process.exitCode = 0;
    return;
  }

  // Redirect TEMP/TMP/REMOTION_TMP to drive D: BEFORE loading Remotion bundler/renderer
  fs.mkdirSync(batchTmpDir, { recursive: true });
  process.env.REMOTION_TMP = batchTmpDir;
  process.env.TEMP = batchTmpDir;
  process.env.TMP = batchTmpDir;

  const heartbeat = createHeartbeatWriter(mode === "render" ? heartbeatPath : null, {
    episode_id: episodeId,
    batch_id: batchId,
    composition_id: compId,
    mode,
    frames_total: plannedFrames,
    frames_dir: framesDir.replace(/\\/g, "/"),
    output_mp4: outMp4.replace(/\\/g, "/"),
    benchmark_path: benchmarkPath.replace(/\\/g, "/"),
  });
  heartbeat.update({ stage: "initializing" });

  const completion = {
    mode,
    renderComplete: false,
    ffmpegComplete: false,
    outputValidated: false,
    benchmarkWritten: false,
    failed: false,
    errorMessage: null,
  };

  let sharedBrowser = null;
  let browserClosedPreEncode = false;
  let stagingMp4 = null;
  const trackedChildren = [];
  const extraCleanups = [];

  try {
    const requireFromKit = createRequire(path.join(KIT_ROOT, "package.json"));
    const { bundle } = requireFromKit("@remotion/bundler");
    const { openBrowser, renderFrames, renderStill, selectComposition } = requireFromKit("@remotion/renderer");
    const chromiumOptions = { gl: glMode };

    const wallStart = Date.now();
    let bundleSec = 0;
    let serveUrl = opts["serve-url"] || "";
    if (!serveUrl) {
      heartbeat.update({ stage: "bundling" });
      const tb0 = Date.now();
      serveUrl = await bundle({
        entryPoint: path.join(KIT_ROOT, "src", "index.ts"),
        publicDir: path.join(KIT_ROOT, "public"),
      });
      bundleSec = (Date.now() - tb0) / 1000;
    }

    const browserErrors = [];
    const browserWarnings = [];
    const onBrowserLog = (l) => {
      if (l.type === "error") browserErrors.push(l.text.slice(0, 260));
      if (l.type === "warning") browserWarnings.push(l.text.slice(0, 260));
    };

    if (reuseBrowser && typeof openBrowser === "function") {
      heartbeat.update({ stage: "opening_browser" });
      sharedBrowser = await openBrowser("chrome", {
        browserExecutable,
        chromiumOptions,
        forceDeviceScaleFactor: scale,
      });
      const bProc = typeof sharedBrowser.process === "function" ? sharedBrowser.process() : null;
      if (bProc) trackedChildren.push(bProc);
      heartbeat.update({ browser_pid: bProc?.pid ?? null });
    }

    // Single selectComposition() call (reusing explicit browser instance when available)
    heartbeat.update({ stage: "selecting_composition" });
    const ts0 = Date.now();
    const comp = await selectComposition({
      serveUrl,
      id: compId,
      inputProps,
      browserExecutable,
      chromiumOptions,
      puppeteerInstance: sharedBrowser ?? undefined,
      timeoutInMilliseconds: Number(vcfg.remotion.select_timeout_ms || 120000),
    });
    const selectSec = (Date.now() - ts0) / 1000;

    const compDurSec = comp.durationInFrames / Math.max(1, comp.fps);
    if (compDurSec > maxDurationSec + 0.05) {
      throw new Error(
        `Duration hard-guard failed on selected composition '${compId}': ${compDurSec.toFixed(3)}s > ${maxDurationSec}s.`,
      );
    }

    if (mode === "stills") {
      fs.mkdirSync(previewDir, { recursive: true });
      let frameList = [
        0,
        Math.floor(comp.durationInFrames * 0.25),
        Math.floor(comp.durationInFrames * 0.5),
        Math.floor(comp.durationInFrames * 0.75),
        Math.max(0, comp.durationInFrames - 1),
      ];
      if (opts["frames"]) {
        frameList = opts["frames"]
          .split(",")
          .map((s) => Math.max(0, Math.min(comp.durationInFrames - 1, Number(s.trim()))))
          .filter((n) => Number.isFinite(n));
      } else if (epCfg?.shots_path && fs.existsSync(epCfg.shots_path)) {
        const sh = JSON.parse(fs.readFileSync(epCfg.shots_path, "utf-8"));
        frameList = [
          0,
          ...(sh.shots || []).map((s) =>
            Math.min(comp.durationInFrames - 1, Math.floor((s.start_frame + s.end_frame) / 2)),
          ),
        ];
        frameList = [...new Set(frameList)].sort((a, b) => a - b);
      }

      const t0 = Date.now();
      const written = [];
      for (let i = 0; i < frameList.length; i++) {
        const f = frameList[i];
        const outPng = path.join(previewDir, `${String(i + 1).padStart(2, "0")}_f${String(f).padStart(4, "0")}.png`);
        await renderStill({
          composition: comp,
          serveUrl,
          frame: f,
          output: outPng,
          imageFormat: "png",
          scale,
          inputProps,
          browserExecutable,
          chromiumOptions,
          puppeteerInstance: sharedBrowser ?? undefined,
          timeoutInMilliseconds: Number(vcfg.remotion.select_timeout_ms || 120000),
          onBrowserLog,
        });
        written.push({ frame: f, path: outPng.replace(/\\/g, "/"), bytes: fs.statSync(outPng).size });
      }
      completion.renderComplete = true;
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode: "stills",
            composition_id: compId,
            count: written.length,
            elapsed_s: Number(((Date.now() - t0) / 1000).toFixed(2)),
            browser_errors: browserErrors.length,
            browser_warnings: browserWarnings.length,
            stills: written,
          },
          null,
          2,
        ),
      );
      return;
    }

    // Final sequential MP4 render via chunked renderFrames() + async system FFmpeg
    if (!fs.existsSync(audioWav)) {
      throw new Error(`Missing lossless mixed audio WAV: ${audioWav}`);
    }
    fs.mkdirSync(path.dirname(outMp4), { recursive: true });
    fs.mkdirSync(framesDir, { recursive: true });

    const total = comp.durationInFrames;
    heartbeat.update({ stage: "rendering_frames", frames_total: total });

    const findExistingFrame = (idx) => {
      const candidates = [
        `element-${idx}.png`,
        `element-${String(idx).padStart(4, "0")}.png`,
        `element-${String(idx).padStart(5, "0")}.png`,
      ];
      return candidates.some((c) => {
        const p = path.join(framesDir, c);
        return fs.existsSync(p) && fs.statSync(p).size >= minPngBytes;
      });
    };

    const tRender0 = Date.now();
    const chunkStats = [];
    let completedBeforeChunk = countValidPngFrames(framesDir, minPngBytes);

    for (let start = 0; start < total; start += chunkSize) {
      const end = Math.min(total - 1, start + chunkSize - 1);
      const count = end - start + 1;
      let allPresent = true;
      for (let f = start; f <= end; f++) {
        if (!findExistingFrame(f)) {
          allPresent = false;
          break;
        }
      }
      if (allPresent) {
        chunkStats.push({ start, end, count, skipped_resume: true, seconds: 0 });
        console.log(`  [${episodeId}] skip chunk ${start}-${end} (already present)`);
        heartbeat.update({
          stage: "rendering_frames",
          chunk_start: start,
          chunk_end: end,
          frames_completed: Math.min(total, countValidPngFrames(framesDir, minPngBytes)),
        });
        continue;
      }

      const tc0 = Date.now();
      completedBeforeChunk = countValidPngFrames(framesDir, minPngBytes);
      heartbeat.update({
        stage: "rendering_frames",
        chunk_start: start,
        chunk_end: end,
        frames_completed: completedBeforeChunk,
      });

      await renderFrames({
        composition: comp,
        serveUrl,
        imageFormat: "png",
        outputDir: framesDir,
        frameRange: [start, end],
        scale,
        concurrency,
        inputProps,
        browserExecutable,
        chromiumOptions,
        puppeteerInstance: sharedBrowser ?? undefined,
        timeoutInMilliseconds: Number(vcfg.remotion.browser_timeout_ms || 180000),
        onBrowserLog,
        onFrameUpdate: (renderedInChunk) => {
          heartbeat.update(
            {
              stage: "rendering_frames",
              chunk_start: start,
              chunk_end: end,
              frames_completed: Math.min(total, completedBeforeChunk + Number(renderedInChunk || 0)),
            },
            { force: false, minIntervalMs: 2000 },
          );
        },
      });
      const cSec = (Date.now() - tc0) / 1000;
      const doneCount = countValidPngFrames(framesDir, minPngBytes);
      chunkStats.push({
        start,
        end,
        count,
        skipped_resume: false,
        seconds: Number(cSec.toFixed(2)),
        fps: Number((count / Math.max(0.01, cSec)).toFixed(2)),
      });
      console.log(`  [${episodeId}] chunk ${start}-${end} done in ${cSec.toFixed(1)}s`);
      heartbeat.update({
        stage: "rendering_frames",
        chunk_start: start,
        chunk_end: end,
        frames_completed: doneCount,
      });
    }
    const renderFramesSec = (Date.now() - tRender0) / 1000;

    const sampleName = fs.readdirSync(framesDir).find((n) => /^element-0+\.png$/.test(n));
    if (!sampleName) {
      throw new Error(`Could not locate frame 0 PNG in ${framesDir}`);
    }
    const digits = sampleName.slice("element-".length, -".png".length).length;
    const pattern = digits > 1 ? `element-%0${digits}d.png` : "element-%d.png";
    const pngCount = countValidPngFrames(framesDir, minPngBytes);
    if (pngCount < total) {
      throw new Error(`Expected ${total} valid PNG frames (>=${minPngBytes} B), found ${pngCount} in ${framesDir}`);
    }

    // 1. RENDER COMPLETE
    completion.renderComplete = true;
    heartbeat.update({
      stage: "closing_browser_pre_encode",
      frames_completed: pngCount,
      render_complete: true,
    });

    // Release Chromium RAM/VRAM and close browser gracefully BEFORE spawning FFmpeg
    // (avoids holding ANGLE D3D11/Chrome open across the encode phase).
    let preEncodeBrowserClose = null;
    if (sharedBrowser) {
      preEncodeBrowserClose = await closeBrowserSafely(sharedBrowser, { timeoutMs: 8000 });
      sharedBrowser = null;
      browserClosedPreEncode = true;
      heartbeat.update({ browser_pid: null });
    }

    // 2. FFMPEG ENCODE (async spawn into staging `.tmp.mp4` -> atomic replace on success)
    const te0 = Date.now();
    stagingMp4 = path.join(path.dirname(outMp4), `.${path.basename(outMp4, ".mp4")}.${process.pid}.tmp.mp4`);
    if (fs.existsSync(stagingMp4)) {
      fs.unlinkSync(stagingMp4);
    }
    heartbeat.update({ stage: "encoding_ffmpeg", ffmpeg_status: "running" });

    const ffRes = await spawnAsyncWithHeartbeat(
      "ffmpeg",
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "warning",
        "-framerate",
        String(comp.fps),
        "-start_number",
        "0",
        "-i",
        path.join(framesDir, pattern),
        "-i",
        audioWav,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        String(vcfg.video.codec || "libx264"),
        "-preset",
        x264Preset,
        "-crf",
        crf,
        "-pix_fmt",
        expectedPixFmt,
        "-colorspace",
        String(vcfg.video.colorspace || "bt709"),
        "-color_primaries",
        String(vcfg.video.color_primaries || "bt709"),
        "-color_trc",
        String(vcfg.video.color_trc || "bt709"),
        "-c:a",
        "aac",
        "-b:a",
        audioBitrate,
        "-ar",
        audioRate,
        "-ac",
        audioChannels,
        "-movflags",
        "+faststart",
        "-shortest",
        stagingMp4,
      ],
      {
        stdio: "inherit",
        heartbeatIntervalMs: 2000,
        onSpawn: (child) => {
          trackedChildren.push(child);
          heartbeat.update({ stage: "encoding_ffmpeg", ffmpeg_pid: child.pid ?? null, ffmpeg_status: "running" });
        },
        onHeartbeat: ({ pid }) => {
          heartbeat.update({ stage: "encoding_ffmpeg", ffmpeg_pid: pid, ffmpeg_status: "running" });
        },
      },
    );
    if (ffRes.code !== 0) {
      heartbeat.update({ ffmpeg_status: `failed_exit_${ffRes.code}`, ffmpeg_pid: null });
      throw new Error(`FFmpeg encoding failed with exit code ${ffRes.code} (signal=${ffRes.signal})`);
    }
    if (!fs.existsSync(stagingMp4) || fs.statSync(stagingMp4).size <= 0) {
      heartbeat.update({ ffmpeg_status: "failed_empty_output", ffmpeg_pid: null });
      throw new Error(`FFmpeg exited 0 but staging MP4 is missing or empty: ${stagingMp4}`);
    }
    const encodeSec = (Date.now() - te0) / 1000;
    completion.ffmpegComplete = true;
    heartbeat.update({
      stage: "validating_output",
      ffmpeg_pid: null,
      ffmpeg_status: "completed",
      ffmpeg_complete: true,
    });

    // 3. OUTPUT VALIDATION COMPLETE (validate staging MP4 with FFprobe before promoting to FINAL.mp4)
    const validation = await validateMp4WithFfprobe(stagingMp4, {
      expectedWidth: comp.width,
      expectedHeight: comp.height,
      expectedFps: comp.fps,
      expectedVideoCodec,
      expectedPixFmt,
      expectedFrames: total,
      expectedDurationSec: compDurSec,
      durationToleranceSec: Number(vcfg.qa?.duration_tolerance_seconds ?? 0.25) + 0.1,
      expectedAudioCodec: String(vcfg.audio.codec || "aac"),
      expectedAudioRate: Number(audioRate),
      expectedAudioChannels: Number(audioChannels),
    });
    if (!validation.ok) {
      throw new Error(`Output MP4 validation failed before commit: ${validation.errors.join("; ")}`);
    }

    // Atomically promote verified staging MP4 to final output path
    fs.renameSync(stagingMp4, outMp4);
    stagingMp4 = null;
    completion.outputValidated = true;
    heartbeat.update({ stage: "writing_benchmark", output_validated: true });

    // 4. WRITE BENCHMARK
    const renderEncodeSec = renderFramesSec + encodeSec;
    const totalWallSec = (Date.now() - wallStart) / 1000;
    const outBytes = fs.statSync(outMp4).size;

    const benchmark = {
      schema_version: "1.1.0",
      recorded_at_utc: new Date().toISOString(),
      episode_id: episodeId,
      batch_id: batchId,
      composition_id: compId,
      render_method: vcfg.remotion.render_method,
      width: comp.width,
      height: comp.height,
      fps: comp.fps,
      frames_total: total,
      frames_verified_png: pngCount,
      duration_seconds: Number(compDurSec.toFixed(3)),
      gl: glMode,
      concurrency,
      chunk_size: chunkSize,
      scale,
      reuse_browser: reuseBrowser,
      browser_closed_pre_encode: browserClosedPreEncode,
      pre_encode_browser_close: preEncodeBrowserClose,
      bundle_s: Number(bundleSec.toFixed(2)),
      reused_serve_url: Boolean(opts["serve-url"]),
      select_composition_s: Number(selectSec.toFixed(2)),
      render_frames_s: Number(renderFramesSec.toFixed(2)),
      encode_ffmpeg_s: Number(encodeSec.toFixed(2)),
      render_plus_encode_s: Number(renderEncodeSec.toFixed(2)),
      total_wall_s: Number(totalWallSec.toFixed(2)),
      // Explicitly distinguish all three FPS definitions (per audit Section 5!)
      render_frames_fps: Number((total / Math.max(0.01, renderFramesSec)).toFixed(2)),
      render_plus_encode_fps: Number((total / Math.max(0.01, renderEncodeSec)).toFixed(2)),
      total_wall_fps: Number((total / Math.max(0.01, totalWallSec)).toFixed(2)),
      output_mp4: outMp4.replace(/\\/g, "/"),
      output_bytes: outBytes,
      output_mb: Number((outBytes / 1048576).toFixed(2)),
      output_validated: true,
      output_probe: {
        duration_seconds: validation.durationSec,
        video: validation.video,
        audio: validation.audio,
      },
      frames_dir: framesDir.replace(/\\/g, "/"),
      browser_error_count: browserErrors.length,
      browser_warning_count: browserWarnings.length,
      browser_errors: browserErrors.slice(0, 20),
      node_rss_mb: Number((process.memoryUsage().rss / 1048576).toFixed(1)),
      chunks: chunkStats,
    };
    atomicWriteJson(benchmarkPath, benchmark);
    completion.benchmarkWritten = true;
    heartbeat.update({ benchmark_written: true });
    console.log(JSON.stringify({ ok: true, benchmark }, null, 2));
  } catch (err) {
    completion.failed = true;
    completion.errorMessage = String(err?.stack || err);
    console.error(`RENDER_EPISODE_ERROR: ${completion.errorMessage}`);
    // Remove incomplete staging MP4 (never delete valid intermediate PNG frames!)
    if (stagingMp4 && fs.existsSync(stagingMp4)) {
      try {
        fs.unlinkSync(stagingMp4);
      } catch {
        // ignore
      }
    }
  } finally {
    // Steps 5–9: flush logs -> close Remotion/Chromium -> close streams/children -> verify cleanup -> normal exit
    const shutdown = await runShutdownSequence({
      completion,
      getBrowser: () => sharedBrowser,
      clearBrowser: () => {
        sharedBrowser = null;
      },
      extraCleanups,
      trackedChildren,
      heartbeat,
      exitGraceMs,
      allowForcedExitFallback,
    });
    if (!shutdown.cleanupOk) {
      console.error(`[render-lifecycle] Cleanup warning(s): ${shutdown.cleanupErrors.join(" | ")}`);
    }
    process.exitCode = shutdown.desiredExitCode;
  }
}

main().catch((err) => {
  console.error(`RENDER_EPISODE_FATAL: ${err?.stack || err}`);
  process.exitCode = 1;
});
