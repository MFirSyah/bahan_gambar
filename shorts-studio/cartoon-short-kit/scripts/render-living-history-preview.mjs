/**
 * Living History — Animated Worlds 4-Shot Clean Visual Reference Renderer
 * - Renders pure 9:16 visual frames (ZERO titles, labels, badges, or subtitles)
 *   through the actual Remotion + Three.js 3D Depth-Parallax + WebGL Atmospheric pipeline.
 * - Redirects TEMP/TMP to D: (cartoon-short-kit/.remotion-tmp)
 * - Uses verified ANGLE D3D11 backend on AMD Radeon RX 570 (--gl angle, --scale 1.0 default = 1080x1920)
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
const scale = Number(getArg("--scale", "1.0"));
const glMode = getArg("--gl", "angle");

const chromeCandidates = [
  process.env.CHROME_EXECUTABLE,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

const browserExecutable = chromeCandidates.find((p) => fs.existsSync(p));
if (!browserExecutable) {
  throw new Error("No local Chrome/Edge executable found. Set CHROME_EXECUTABLE.");
}

const outDir = path.join(kitRoot, "out", "living_history_preview");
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
const bundleSec = Number(((Date.now() - tBundle) / 1000).toFixed(2));
console.log(`Bundled in ${bundleSec}s`);

const chromiumOptions = { gl: glMode };
const browserErrors = [];
const onBrowserLog = (log) => {
  if (log.type === "error") {
    browserErrors.push(log.text.slice(0, 260));
    console.log(`[browser:error] ${log.text.slice(0, 260)}`);
  }
};

const shots = [
  { frame: 24, filename: "shot1_establishing_wide.png", label: "Wide Historical Environment" },
  { frame: 120, filename: "shot2_ots_courtyard.png", label: "Over-the-Shoulder Storytelling" },
  { frame: 210, filename: "shot3_expressive_closeup.png", label: "Expressive Character Close-Up" },
  { frame: 300, filename: "shot4_carved_artifact.png", label: "Historical Artifact Close-Up" },
];

const inputProps = {
  cleanReferenceMode: true,
  subtitleEnabled: false,
};

const composition = await selectComposition({
  serveUrl,
  id: "LivingHistoryPreview",
  inputProps,
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 120000,
});

const results = [];
for (const s of shots) {
  const t0 = Date.now();
  const output = path.join(outDir, s.filename);
  await renderStill({
    composition,
    serveUrl,
    frame: s.frame,
    output,
    imageFormat: "png",
    scale,
    inputProps,
    browserExecutable,
    chromiumOptions,
    timeoutInMilliseconds: 120000,
    onBrowserLog,
  });
  const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
  const bytes = fs.statSync(output).size;
  console.log(`  [OK] ${s.filename.padEnd(32)} f=${String(s.frame).padStart(3)}  ${elapsedSec}s  ${(bytes / 1024).toFixed(1)} KB`);
  results.push({ ...s, elapsedSec, bytes, output });
}

const report = {
  compositionId: "LivingHistoryPreview",
  cleanReferenceMode: true,
  glMode,
  scale,
  resolution: `${Math.round(1080 * scale)}x${Math.round(1920 * scale)}`,
  bundleSec,
  browserErrors,
  stills: results,
};
fs.writeFileSync(path.join(outDir, "preview_report.json"), JSON.stringify(report, null, 2) + "\n", "utf-8");
console.log(`\nSaved ${results.length} clean 9:16 stills to ${outDir} (browserErrors=${browserErrors.length}).`);
process.exit(0);
