/**
 * Phase 1 Smoke Test & Subtitle 6-Preset Lossless PNG Stills Renderer.
 * - Redirects TEMP/TMP to D: (cartoon-short-kit/.remotion-tmp) to protect C: disk space.
 * - Uses existing local Chrome binary so Remotion doesn't download another browser.
 * - Uses lossless PNG intermediate output (bahan.md 3.15.5).
 * - Tests GPU WebGL backend via ANGLE (with fallback probe logging if needed).
 *
 * Usage:
 *   node scripts/render-smoke-stills.mjs [--scale 0.5] [--gl angle] [--skip-bridge]
 */
import fs from "node:fs";
import path from "node:path";

const kitRoot = path.resolve(import.meta.dirname, "..");
const tmpDir = process.env.REMOTION_TMP || path.join(kitRoot, ".remotion-tmp");
fs.mkdirSync(tmpDir, { recursive: true });
process.env.TEMP = tmpDir;
process.env.TMP = tmpDir;

const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const scale = Number(getArg("--scale", "0.5"));
const glMode = getArg("--gl", "angle");
const skipBridge = args.includes("--skip-bridge");

const chromeCandidates = [
  process.env.CHROME_EXECUTABLE,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

const browserExecutable = chromeCandidates.find((p) => fs.existsSync(p));
if (!browserExecutable) {
  throw new Error("No local Chrome/Edge executable found. Set CHROME_EXECUTABLE.");
}

const outDir = path.join(kitRoot, "out", "smoke");
fs.mkdirSync(outDir, { recursive: true });

console.log(`Browser : ${browserExecutable}`);
console.log(`GL mode : ${glMode}`);
console.log(`Scale   : ${scale} (${Math.round(1080 * scale)}x${Math.round(1920 * scale)})`);
console.log(`Temp dir: ${tmpDir}`);

const tBundle = Date.now();
const serveUrl = await bundle({
  entryPoint: path.join(kitRoot, "src", "index.ts"),
  publicDir: path.join(kitRoot, "public"),
});
console.log(`Bundled in ${((Date.now() - tBundle) / 1000).toFixed(1)}s`);

const chromiumOptions = { gl: glMode };
const browserErrors = [];
const onBrowserLog = (log) => {
  if (log.type === "error") {
    browserErrors.push(log.text.slice(0, 260));
    console.log(`[browser:error] ${log.text.slice(0, 260)}`);
  }
};

const renderJob = async ({ compId, frame, filename, inputProps = {} }) => {
  const t0 = Date.now();
  const composition = await selectComposition({
    serveUrl,
    id: compId,
    inputProps,
    browserExecutable,
    chromiumOptions,
    timeoutInMilliseconds: 120000,
  });
  const output = path.join(outDir, filename);
  await renderStill({
    composition,
    serveUrl,
    frame,
    output,
    imageFormat: "png",
    scale,
    inputProps,
    browserExecutable,
    chromiumOptions,
    timeoutInMilliseconds: 120000,
    onBrowserLog,
  });
  const bytes = fs.statSync(output).size;
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`  [OK] ${filename.padEnd(36)} f=${String(frame).padStart(3)}  ${elapsed}s  ${(bytes / 1024).toFixed(1)} KB`);
  return { filename, compId, frame, elapsedSec: Number(elapsed), bytes, output };
};

const results = [];

// 1. All 6 mandatory subtitle presets (A-F) on the EXACT same 2D-on-3D frame (f=64: active word "CCTV")
const presets = ["PRESET_A", "PRESET_B", "PRESET_C", "PRESET_D", "PRESET_E", "PRESET_F"];
console.log("\n--- Rendering 6 Subtitle Presets (A-F) at identical frame f=64 (word: 'CCTV') ---");
for (const preset of presets) {
  results.push(
    await renderJob({
      compId: "StudioSmokeTest",
      frame: 64,
      filename: `subtitle_${preset.toLowerCase()}_f64.png`,
      inputProps: {
        preset,
        subtitleEnabled: true,
        showSafeZoneGuides: true,
        showTopPresetTag: true,
        lightingMood: "twilight",
      },
    }),
  );
}

// 2. Timeline, pause, delivery shift, mixed-language, theme override & bright-daylight checks
console.log("\n--- Rendering Timeline, Pause, Theme-Override & Daylight Stills ---");
const extraJobs = [
  {
    compId: "StudioSmokeTest",
    frame: 0,
    filename: "timeline_01_poster_f0.png",
    inputProps: { preset: "PRESET_A", lightingMood: "twilight" },
  },
  {
    compId: "StudioSmokeTest",
    frame: 24,
    filename: "timeline_02_number_0317_f24.png",
    inputProps: { preset: "PRESET_A", lightingMood: "twilight" },
  },
  {
    compId: "StudioSmokeTest",
    frame: 112,
    filename: "timeline_03_pause_clear_f112.png",
    inputProps: { preset: "PRESET_A", lightingMood: "twilight" },
  },
  {
    compId: "StudioSmokeTest",
    frame: 178,
    filename: "timeline_04_whisper_blackout_f178.png",
    inputProps: {
      preset: "PRESET_B",
      themeGenre: "supernatural",
      themeAccentVariant: 1, // cyan override
      showTopPresetTag: true,
      lightingMood: "twilight",
    },
  },
  {
    compId: "StudioSmokeTest",
    frame: 236,
    filename: "timeline_05_doc_1987_daylight_f236.png",
    inputProps: {
      preset: "PRESET_D",
      showTopPresetTag: true,
      lightingMood: "daylight",
    },
  },
  {
    compId: "StudioSmokeTest",
    frame: 326,
    filename: "timeline_06_emphatic_footage_f326.png",
    inputProps: {
      preset: "PRESET_C",
      showTopPresetTag: true,
      lightingMood: "twilight",
    },
  },
  {
    compId: "StudioSmokeTest",
    frame: 64,
    filename: "timeline_07_subtitles_off_f64.png",
    inputProps: {
      preset: "PRESET_A",
      subtitleEnabled: false,
      lightingMood: "twilight",
    },
  },
];

for (const job of extraJobs) {
  results.push(await renderJob(job));
}

// 3. Upstream scaffolded BridgeShort reference template smoke still
if (!skipBridge) {
  console.log("\n--- Rendering Upstream BridgeShort Reference Template Still (f=100) ---");
  results.push(
    await renderJob({
      compId: "BridgeShort",
      frame: 100,
      filename: "bridge_template_f100.png",
    }),
  );
}

const summaryPath = path.join(outDir, "smoke_render_report.json");
fs.writeFileSync(
  summaryPath,
  JSON.stringify(
    {
      browserExecutable,
      glMode,
      scale,
      renderedAt: new Date().toISOString(),
      totalStills: results.length,
      browserErrorCount: browserErrors.length,
      browserErrors,
      results,
    },
    null,
    2,
  ),
  "utf-8",
);

console.log(`\nDone! Rendered ${results.length} lossless PNG stills. Browser errors: ${browserErrors.length}`);
console.log(`Report saved to: ${summaryPath}`);
