/**
 * Generic Episode Subtitle Exporter & Safe-Zone / Zero-Drift Auditor.
 *
 * Replaces per-episode hardcoded scripts like `export_ep001_subs.ts`.
 * Usage:
 *   npx.cmd tsx scripts/export-episode-subtitles.ts \
 *     --words <path/to/words.json> \
 *     --out-dir <path/to/subtitles> \
 *     --basename <filename_stem> \
 *     [--shots <path/to/shots.json>] \
 *     [--preset PRESET_A] \
 *     [--genre horror] \
 *     [--fps 30] \
 *     [--report <path/to/subtitle_audit.json>]
 */
import fs from "node:fs";
import path from "node:path";
import { auditVisualClipping, BASELINE_SAFE_ZONE_1080X1920 } from "../src/lib/clipping";
import { frameAt, validateZeroCumulativeDrift } from "../src/lib/timing";
import type { ShotsManifest, WordTiming, WordsManifest } from "../src/lib/types";
import { resolveSubtitleConfig } from "../src/subtitles/subtitle.config";
import { exportToSrt, exportToVtt } from "../src/subtitles/subtitle.export";
import { buildSubtitleCues, estimateCueBoundingRect } from "../src/subtitles/subtitle.layout";
import type {
  SubtitleConfig,
  SubtitlePositionMode,
  SubtitlePresetId,
  SubtitleThemeGenre,
} from "../src/subtitles/subtitle.types";

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        out[key] = next;
        i++;
      } else {
        out[key] = "true";
      }
    }
  }
  return out;
}

const VALID_POSITIONS = new Set<string>([
  "upper-middle",
  "center",
  "lower-middle",
  "bottom-center",
]);

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const wordsPath = args["words"];
  const outDir = args["out-dir"];
  if (!wordsPath || !outDir) {
    console.error(
      "Usage: tsx scripts/export-episode-subtitles.ts --words <words.json> --out-dir <dir> [--basename <stem>] [--shots <shots.json>] [--preset PRESET_A] [--genre horror] [--fps 30] [--report <json>]",
    );
    process.exit(2);
  }

  const absWords = path.resolve(wordsPath);
  const absOut = path.resolve(outDir);
  fs.mkdirSync(absOut, { recursive: true });

  const manifest = JSON.parse(fs.readFileSync(absWords, "utf-8")) as WordsManifest;
  const words: readonly WordTiming[] = manifest.words || [];
  const fps = args["fps"] ? Number(args["fps"]) : Number(manifest.fps || 30);
  const width = args["width"] ? Number(args["width"]) : 1080;
  const height = args["height"] ? Number(args["height"]) : 1920;
  const basename = args["basename"] || manifest.content_id || "episode";
  const preset = (args["preset"] || "PRESET_A") as SubtitlePresetId;
  const themeGenre = (args["genre"] || "horror") as SubtitleThemeGenre;
  const language = manifest.language || "id-ID";

  const positionOverrides: NonNullable<SubtitleConfig["positionOverrides"]> = [];
  if (args["shots"]) {
    const shotsRaw = JSON.parse(fs.readFileSync(path.resolve(args["shots"]), "utf-8")) as ShotsManifest;
    for (const s of shotsRaw.shots || []) {
      if (s.subtitle_position_override && VALID_POSITIONS.has(s.subtitle_position_override)) {
        positionOverrides.push({
          startFrame: typeof s.start_frame === "number" ? s.start_frame : frameAt(s.start_time, fps),
          endFrame: typeof s.end_frame === "number" ? s.end_frame : frameAt(s.end_time, fps),
          position: s.subtitle_position_override as SubtitlePositionMode,
        });
      }
    }
  }

  const cfg = resolveSubtitleConfig({
    preset,
    themeGenre,
    position: "lower-middle",
    positionOverrides,
    maxLines: 2,
    maxCharsPerLine: 26,
    pauseBreakSeconds: 0.44,
  });
  if (cfg.background !== "none") {
    throw new Error(`Forbidden subtitle background mode: ${String(cfg.background)}`);
  }

  // 1. Drift audit
  const drift = validateZeroCumulativeDrift(words, fps);

  // 2. Cue grouping + safe-zone clipping audit
  const cues = buildSubtitleCues(words, cfg, fps);
  let clipErrors = 0;
  const clipViolations: Array<{ cueId: string; violations: unknown }> = [];
  let maxWordsInCue = 0;
  let maxLinesInCue = 0;

  for (const cue of cues) {
    maxWordsInCue = Math.max(maxWordsInCue, cue.words.length);
    maxLinesInCue = Math.max(maxLinesInCue, cue.lines.length);
    const midFrame = Math.floor((cue.startFrame + cue.endFrame) / 2);
    const rect = estimateCueBoundingRect(cue, cfg, midFrame, width, height);
    const report = auditVisualClipping(
      [{ id: `cue_${cue.id}`, kind: "subtitle", rect, requireSafeZone: true }],
      width,
      height,
      BASELINE_SAFE_ZONE_1080X1920,
    );
    if (!report.ok) {
      clipErrors++;
      clipViolations.push({ cueId: `cue_${cue.id}`, violations: report.violations });
    }
  }

  // 3. Export SRT & karaoke-timed WebVTT
  const srt = exportToSrt(words, cfg, fps);
  const vtt = exportToVtt(words, cfg, fps, { karaokeTimestamps: true, language });
  const srtPath = path.join(absOut, `${basename}.srt`);
  const vttPath = path.join(absOut, `${basename}.vtt`);
  fs.writeFileSync(srtPath, srt, "utf-8");
  fs.writeFileSync(vttPath, vtt, "utf-8");

  const audit = {
    schema_version: "1.0.0",
    content_id: manifest.content_id,
    fps,
    width,
    height,
    preset: cfg.preset,
    theme_genre: cfg.themeGenre,
    background_mode: cfg.background,
    position_override_count: positionOverrides.length,
    drift_ok: drift.ok,
    checked_words: drift.checkedCount,
    max_start_drift_frames: drift.maxStartDriftFrames,
    max_end_drift_frames: drift.maxEndDriftFrames,
    total_cues: cues.length,
    max_words_in_cue: maxWordsInCue,
    max_lines_in_cue: maxLinesInCue,
    safe_zone_clip_errors: clipErrors,
    clip_violations: clipViolations.slice(0, 20),
    srt_path: srtPath.replace(/\\/g, "/"),
    vtt_path: vttPath.replace(/\\/g, "/"),
    passed: drift.ok && clipErrors === 0 && cfg.background === "none",
  };

  const reportPath = args["report"]
    ? path.resolve(args["report"])
    : path.join(absOut, "subtitle_audit.json");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(audit, null, 2) + "\n", "utf-8");

  console.log(JSON.stringify(audit, null, 2));
  process.exit(audit.passed ? 0 : 1);
}

main();
