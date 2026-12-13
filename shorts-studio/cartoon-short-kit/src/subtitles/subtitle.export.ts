import { DEFAULT_FPS } from "../lib/timing";
import type { WordTiming } from "../lib/types";
import { DEFAULT_SUBTITLE_CONFIG } from "./subtitle.config";
import { buildSubtitleCues } from "./subtitle.layout";
import type { SubtitleConfig } from "./subtitle.types";

const formatTimestamp = (seconds: number, decimalSep: "," | "."): string => {
  const safe = Math.max(0, seconds);
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(mins).padStart(2, "0") +
    ":" +
    String(secs).padStart(2, "0") +
    decimalSep +
    String(ms).padStart(3, "0")
  );
};

/**
 * Exports word-level timings grouped into 1–2 line SubRip (.srt) cues.
 */
export const exportToSrt = (
  words: readonly WordTiming[],
  config: SubtitleConfig = DEFAULT_SUBTITLE_CONFIG,
  fps: number = DEFAULT_FPS,
): string => {
  const cues = buildSubtitleCues(words, config, fps);
  return cues
    .map((cue, idx) => {
      const start = formatTimestamp(cue.startTime, ",");
      const end = formatTimestamp(cue.endTime, ",");
      const body = cue.lines
        .map((line) =>
          config.textTransform === "uppercase" ? line.text.toUpperCase() : line.text,
        )
        .join("\n");
      return `${idx + 1}\n${start} --> ${end}\n${body}`;
    })
    .join("\n\n")
    .concat(cues.length > 0 ? "\n" : "");
};

export interface VttExportOptions {
  /** Include inline WebVTT karaoke word timestamps (<HH:MM:SS.mmm>) */
  karaokeTimestamps?: boolean;
  language?: string;
}

/**
 * Exports word-level timings grouped into 1–2 line WebVTT (.vtt) cues,
 * with optional WebVTT inline word-timing tags.
 */
export const exportToVtt = (
  words: readonly WordTiming[],
  config: SubtitleConfig = DEFAULT_SUBTITLE_CONFIG,
  fps: number = DEFAULT_FPS,
  options: VttExportOptions = {},
): string => {
  const cues = buildSubtitleCues(words, config, fps);
  const lang = options.language ?? config.language ?? "id-ID";
  const header = `WEBVTT\nKind: captions\nLanguage: ${lang}\n`;

  if (cues.length === 0) return header;

  const blocks = cues.map((cue, idx) => {
    const start = formatTimestamp(cue.startTime, ".");
    const end = formatTimestamp(cue.endTime, ".");
    const body = cue.lines
      .map((line) => {
        if (!options.karaokeTimestamps) {
          return config.textTransform === "uppercase" ? line.text.toUpperCase() : line.text;
        }
        return line.words
          .map((w, wi) => {
            const txt =
              config.textTransform === "uppercase"
                ? w.displayText.toUpperCase()
                : w.displayText;
            if (wi === 0 && w.raw.start_time <= cue.startTime + 0.001) {
              return `<c>${txt}</c>`;
            }
            return `<${formatTimestamp(w.raw.start_time, ".")}><c>${txt}</c>`;
          })
          .join(" ");
      })
      .join("\n");
    return `${idx + 1}\n${start} --> ${end}\n${body}`;
  });

  return `${header}\n${blocks.join("\n\n")}\n`;
};
