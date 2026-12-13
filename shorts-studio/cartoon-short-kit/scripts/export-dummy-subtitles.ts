import fs from "node:fs";
import path from "node:path";
import { DUMMY_WORDS } from "../src/data/dummy-narration";
import { DEFAULT_FPS } from "../src/lib/timing";
import { resolveSubtitleConfig } from "../src/subtitles/subtitle.config";
import { exportToSrt, exportToVtt } from "../src/subtitles/subtitle.export";

const outDir = path.resolve("out/subtitles");
fs.mkdirSync(outDir, { recursive: true });

const cfg = resolveSubtitleConfig({ preset: "PRESET_A" });
const srt = exportToSrt(DUMMY_WORDS, cfg, DEFAULT_FPS);
const vtt = exportToVtt(DUMMY_WORDS, cfg, DEFAULT_FPS, { karaokeTimestamps: false });
const vttKaraoke = exportToVtt(DUMMY_WORDS, cfg, DEFAULT_FPS, { karaokeTimestamps: true });

const srtPath = path.join(outDir, "dummy_preset_a.srt");
const vttPath = path.join(outDir, "dummy_preset_a.vtt");
const vttKPath = path.join(outDir, "dummy_preset_a_karaoke.vtt");

fs.writeFileSync(srtPath, srt, "utf-8");
fs.writeFileSync(vttPath, vtt, "utf-8");
fs.writeFileSync(vttKPath, vttKaraoke, "utf-8");

console.log("Exported:");
console.log(" -", srtPath, `(${srt.length} bytes)`);
console.log(" -", vttPath, `(${vtt.length} bytes)`);
console.log(" -", vttKPath, `(${vttKaraoke.length} bytes)`);
