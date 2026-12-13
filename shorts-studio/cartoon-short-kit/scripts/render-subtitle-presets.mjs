/**
 * Quick helper to render comparison lossless PNG stills of all 6 subtitle presets (A-F)
 * on a chosen frame of StudioSmokeTest without rendering the full timeline/bridge matrix.
 *
 * Usage: node scripts/render-subtitle-presets.mjs [frame=64] [scale=0.5] [lighting=twilight]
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

const [frameArg = "64", scaleArg = "0.5", lightingMood = "twilight"] = process.argv.slice(2);
const frame = Number(frameArg);
const scale = Number(scaleArg);
const browserExecutable =
  process.env.CHROME_EXECUTABLE || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const chromiumOptions = { gl: process.env.REMOTION_GL || "angle" };

const outDir = path.join(kitRoot, "out", "subtitles");
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({
  entryPoint: path.join(kitRoot, "src", "index.ts"),
  publicDir: path.join(kitRoot, "public"),
});

for (const preset of ["PRESET_A", "PRESET_B", "PRESET_C", "PRESET_D", "PRESET_E", "PRESET_F"]) {
  const inputProps = {
    preset,
    subtitleEnabled: true,
    showSafeZoneGuides: true,
    showTopPresetTag: true,
    lightingMood,
  };
  const composition = await selectComposition({
    serveUrl,
    id: "StudioSmokeTest",
    inputProps,
    browserExecutable,
    chromiumOptions,
  });
  const output = path.join(outDir, `${preset.toLowerCase()}_f${frame}.png`);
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
  });
  console.log(`[OK] ${output}`);
}
