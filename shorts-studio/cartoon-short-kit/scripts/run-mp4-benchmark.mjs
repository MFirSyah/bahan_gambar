/**
 * Post-Phase 1 Validation:
 * 1) Re-verifies BridgeShort optional Kenney GLB fallback (target: 0 browser 404 errors).
 * 2) Runs a separate 6.00-second (180 frames) 1080x1920 @ 30 FPS H.264 MP4 technical benchmark
 *    with local dummy synthesized WAV audio, dynamic no-box subtitle, PNG lossless intermediates,
 *    and AMD ANGLE D3D11 WebGL rendering.
 * 3) Measures bundle time, render time, effective FPS, Node RSS & Chrome peak memory where
 *    available, D: & C: temp storage consumption, and checks C:\...\Temp for leaks.
 *
 * ZERO TTS API calls. NOT a production episode.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const kitRoot = path.resolve(import.meta.dirname, "..");
const tmpDir = process.env.REMOTION_TMP || path.join(kitRoot, ".remotion-tmp");
fs.mkdirSync(tmpDir, { recursive: true });
process.env.REMOTION_TMP = tmpDir;
process.env.TEMP = tmpDir;
process.env.TMP = tmpDir;

const { bundle } = await import("@remotion/bundler");
const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");

const browserExecutable =
  process.env.CHROME_EXECUTABLE || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const chromiumOptions = { gl: "angle" };

const dirSizeBytes = (dir) => {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSizeBytes(p);
    else {
      try {
        total += fs.statSync(p).size;
      } catch {
        // transient temp file vanished
      }
    }
  }
  return total;
};

const listSystemTempMatches = () => {
  const sysTemp = "C:\\Users\\mfirm\\AppData\\Local\\Temp";
  try {
    return fs
      .readdirSync(sysTemp)
      .filter((n) => /remotion|puppeteer|chrome_BITS/i.test(n))
      .sort();
  } catch {
    return null;
  }
};

const freeDiskBytes = (driveRoot) => {
  try {
    const st = fs.statfsSync(driveRoot);
    return Number(st.bavail) * Number(st.bsize);
  } catch {
    return null;
  }
};

const outDir = path.join(kitRoot, "out", "benchmark");
fs.mkdirSync(outDir, { recursive: true });

const cTempBefore = listSystemTempMatches();
const tmpBytesBefore = dirSizeBytes(tmpDir);
const cFreeBefore = freeDiskBytes("C:\\");
const dFreeBefore = freeDiskBytes("D:\\");

console.log("=== Post-Phase 1 Validation: BridgeShort Check + 6s 1080p MP4 Benchmark ===");
console.log(`Browser : ${browserExecutable}`);
console.log(`GL mode : ${chromiumOptions.gl}`);
console.log(`Temp dir: ${tmpDir}`);
console.log(`Tmp size before: ${(tmpBytesBefore / 1048576).toFixed(2)} MB`);

const tBundle0 = Date.now();
const serveUrl = await bundle({
  entryPoint: path.join(kitRoot, "src", "index.ts"),
  publicDir: path.join(kitRoot, "public"),
});
const bundleSec = Number(((Date.now() - tBundle0) / 1000).toFixed(2));
const tmpBytesAfterBundle = dirSizeBytes(tmpDir);
console.log(`Bundled in ${bundleSec}s (bundle serveUrl=${serveUrl})`);

// --- Part A: BridgeShort 0-error fallback check (f=100 close-up + f=1 wide shot) ---
const bridgeErrors = [];
const bridgeWarnings = [];
const bridgeLog = (l) => {
  if (l.type === "error") bridgeErrors.push(l.text.slice(0, 260));
  if (l.type === "warning") bridgeWarnings.push(l.text.slice(0, 260));
};

const bridgeComp = await selectComposition({
  serveUrl,
  id: "BridgeShort",
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 120000,
});

const bridgeResults = [];
for (const frame of [1, 100]) {
  const outPng = path.join(outDir, `bridge_fallback_f${frame}.png`);
  const t0 = Date.now();
  await renderStill({
    composition: bridgeComp,
    serveUrl,
    frame,
    output: outPng,
    imageFormat: "png",
    scale: 0.5,
    browserExecutable,
    chromiumOptions,
    timeoutInMilliseconds: 120000,
    onBrowserLog: bridgeLog,
  });
  const sec = Number(((Date.now() - t0) / 1000).toFixed(2));
  const bytes = fs.statSync(outPng).size;
  bridgeResults.push({ frame, sec, bytes, output: outPng });
  console.log(`  [BridgeShort] f=${frame} -> ${sec}s, ${(bytes / 1024).toFixed(1)} KB`);
}
console.log(`  [BridgeShort] Browser errors=${bridgeErrors.length}, warnings=${bridgeWarnings.length}`);

// --- Part B: 6-second 1080x1920 @ 30 FPS H.264 MP4 Technical Benchmark ---
const benchErrors = [];
const benchWarnings = [];
const benchLog = (l) => {
  if (l.type === "error") benchErrors.push(l.text.slice(0, 260));
  if (l.type === "warning") benchWarnings.push(l.text.slice(0, 260));
};

const benchComp = await selectComposition({
  serveUrl,
  id: "TechnicalBenchmark6s",
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 120000,
});

const mp4Path = path.join(outDir, "benchmark_6s_1080x1920.mp4");
let peakNodeRssBytes = process.memoryUsage().rss;
let peakTmpBytes = dirSizeBytes(tmpDir);
let peakChromeMb = null;

const sampleStats = () => {
  const rss = process.memoryUsage().rss;
  if (rss > peakNodeRssBytes) peakNodeRssBytes = rss;
  const tb = dirSizeBytes(tmpDir);
  if (tb > peakTmpBytes) peakTmpBytes = tb;
};

const sampler = setInterval(sampleStats, 1500);
// Also grab one midpoint Chrome working-set snapshot safely via tasklist
let chromeSampled = false;
const sampleChromeOnce = () => {
  if (chromeSampled) return;
  chromeSampled = true;
  try {
    const out = execFileSync("tasklist", ["/FI", "IMAGENAME eq chrome.exe", "/FO", "CSV", "/NH"], {
      encoding: "utf-8",
      timeout: 4000,
    });
    let totalKb = 0;
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/"([\d.,]+)\s*K"/i);
      if (m) totalKb += Number(m[1].replace(/[.,]/g, ""));
    }
    if (totalKb > 0) peakChromeMb = Number((totalKb / 1024).toFixed(1));
  } catch {
    peakChromeMb = null;
  }
};

console.log("\nRendering TechnicalBenchmark6s (180 frames, 1080x1920, 30 FPS, H.264, PNG intermediates, concurrency=2)...");
const tRender0 = Date.now();
let lastPct = -1;
await renderMedia({
  composition: benchComp,
  serveUrl,
  codec: "h264",
  audioCodec: "aac",
  audioBitrate: "192k",
  crf: 20,
  pixelFormat: "yuv420p",
  imageFormat: "png",
  scale: 1,
  concurrency: 2,
  outputLocation: mp4Path,
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 180000,
  onBrowserLog: benchLog,
  onProgress: ({ progress, renderedFrames, encodedFrames }) => {
    sampleStats();
    if (renderedFrames >= 40) sampleChromeOnce();
    const pct = Math.floor(progress * 10) * 10;
    if (pct !== lastPct && pct % 20 === 0) {
      lastPct = pct;
      console.log(`  progress ${pct}% (rendered=${renderedFrames}/180, encoded=${encodedFrames}/180)`);
    }
  },
});
clearInterval(sampler);
sampleStats();

const renderSec = Number(((Date.now() - tRender0) / 1000).toFixed(2));
const effectiveFps = Number((180 / renderSec).toFixed(2));
const mp4Bytes = fs.statSync(mp4Path).size;
const tmpBytesAfter = dirSizeBytes(tmpDir);
const cTempAfter = listSystemTempMatches();
const cFreeAfter = freeDiskBytes("C:\\");
const dFreeAfter = freeDiskBytes("D:\\");

const report = {
  timestamp: new Date().toISOString(),
  environment: {
    browserExecutable,
    gl: chromiumOptions.gl,
    tmpDir,
    processTEMP: process.env.TEMP,
    processTMP: process.env.TMP,
    processREMOTION_TMP: process.env.REMOTION_TMP,
    serveUrl,
  },
  bridgeFallbackCheck: {
    results: bridgeResults,
    browserErrorCount: bridgeErrors.length,
    browserErrors: bridgeErrors,
    browserWarningCount: bridgeWarnings.length,
    browserWarnings: bridgeWarnings,
  },
  mp4Benchmark: {
    compositionId: "TechnicalBenchmark6s",
    width: 1080,
    height: 1920,
    fps: 30,
    frames: 180,
    durationSec: 6.0,
    codec: "h264",
    audioCodec: "aac",
    crf: 20,
    imageFormat: "png",
    concurrency: 2,
    bundleSec,
    renderSec,
    effectiveFps,
    mp4Path,
    mp4Bytes,
    mp4MB: Number((mp4Bytes / 1048576).toFixed(2)),
    browserErrorCount: benchErrors.length,
    browserErrors: benchErrors,
    browserWarningCount: benchWarnings.length,
    memory: {
      peakNodeRssMB: Number((peakNodeRssBytes / 1048576).toFixed(1)),
      midpointChromeTotalWorkingSetMB: peakChromeMb,
    },
    disk: {
      remotionTmpBeforeMB: Number((tmpBytesBefore / 1048576).toFixed(2)),
      remotionTmpAfterBundleMB: Number((tmpBytesAfterBundle / 1048576).toFixed(2)),
      remotionTmpPeakMB: Number((peakTmpBytes / 1048576).toFixed(2)),
      remotionTmpAfterMB: Number((tmpBytesAfter / 1048576).toFixed(2)),
      remotionTmpPeakDeltaMB: Number(((peakTmpBytes - tmpBytesBefore) / 1048576).toFixed(2)),
      remotionTmpRetainedDeltaMB: Number(((tmpBytesAfter - tmpBytesBefore) / 1048576).toFixed(2)),
      cFreeBeforeGB: cFreeBefore !== null ? Number((cFreeBefore / 1073741824).toFixed(2)) : null,
      cFreeAfterGB: cFreeAfter !== null ? Number((cFreeAfter / 1073741824).toFixed(2)) : null,
      dFreeBeforeGB: dFreeBefore !== null ? Number((dFreeBefore / 1073741824).toFixed(2)) : null,
      dFreeAfterGB: dFreeAfter !== null ? Number((dFreeAfter / 1073741824).toFixed(2)) : null,
      cUserTempRemotionEntriesBefore: cTempBefore,
      cUserTempRemotionEntriesAfter: cTempAfter,
    },
  },
};

const reportPath = path.join(outDir, "benchmark_report.json");
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf-8");

console.log("\n=== Benchmark Complete ===");
console.log(`MP4       : ${mp4Path} (${report.mp4Benchmark.mp4MB} MB)`);
console.log(`Render    : ${renderSec}s (${effectiveFps} fps) | Bundle: ${bundleSec}s`);
console.log(`Node RSS  : peak ${report.mp4Benchmark.memory.peakNodeRssMB} MB | Chrome mid: ${peakChromeMb ?? "N/A"} MB`);
console.log(`Tmp delta : peak +${report.mp4Benchmark.disk.remotionTmpPeakDeltaMB} MB | retained +${report.mp4Benchmark.disk.remotionTmpRetainedDeltaMB} MB`);
console.log(`C:\\Temp remotion/puppeteer after: ${JSON.stringify(cTempAfter)}`);
console.log(`Errors    : ${benchErrors.length} | Warnings: ${benchWarnings.length}`);
console.log(`Report    : ${reportPath}`);
