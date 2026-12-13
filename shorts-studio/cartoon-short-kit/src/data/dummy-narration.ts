import { DEFAULT_FPS, ROUNDING_POLICY, frameAt } from "../lib/timing";
import type { DeliveryStyle, WordTiming, WordsManifest } from "../lib/types";

interface RawDummyToken {
  word: string;
  start: number;
  end: number;
  block: string;
  delivery: DeliveryStyle;
  emphasis?: boolean;
  is_foreign?: boolean;
}

/**
 * LOCAL DUMMY TEST FIXTURE ONLY (PHASE 1 SMOKE TEST).
 * NOT a production story, script, or episode idea. Zero TTS API calls used.
 *
 * Deliberately exercises all edge cases required by bahan.md 3.8 & 4:
 * - Natural Indonesian single-narrator phrasing
 * - Dramatic pauses (> 0.55s gaps)
 * - Punctuation (comma, period, ellipsis, question mark, exclamation, em-dash, colon)
 * - Delivery shifts (restrained -> whispering -> documentary -> emphatic)
 * - Mixed Indonesian + foreign terms (CCTV, footage, blackout, error)
 * - Numbers, timestamps, units, and abbreviations (03.17 WIB, 1987, 14 km, No. 4B)
 * - Explicit word emphasis
 */
const RAW_TOKENS: readonly RawDummyToken[] = [
  // Cue 1 — restrained (numbers, abbreviation, punctuation)
  { word: "Pukul", start: 0.20, end: 0.52, block: "T01", delivery: "restrained" },
  { word: "03.17", start: 0.54, end: 1.02, block: "T01", delivery: "restrained", emphasis: true },
  { word: "WIB,", start: 1.04, end: 1.42, block: "T01", delivery: "restrained" },
  { word: "rekaman", start: 1.46, end: 1.88, block: "T01", delivery: "restrained" },
  { word: "CCTV", start: 1.90, end: 2.34, block: "T01", delivery: "restrained", emphasis: true },
  { word: "mendadak", start: 2.38, end: 2.86, block: "T01", delivery: "restrained" },
  { word: "error.", start: 2.88, end: 3.32, block: "T01", delivery: "restrained", is_foreign: true, emphasis: true },

  // --- Pause 0.68s (3.32 -> 4.00) + delivery shift to whispering ---
  { word: "Di", start: 4.00, end: 4.22, block: "T02", delivery: "whispering" },
  { word: "ruang", start: 4.24, end: 4.58, block: "T02", delivery: "whispering" },
  { word: "No.", start: 4.60, end: 4.86, block: "T02", delivery: "whispering" },
  { word: "4B,", start: 4.88, end: 5.26, block: "T02", delivery: "whispering", emphasis: true },
  { word: "lampu", start: 5.30, end: 5.66, block: "T02", delivery: "whispering" },
  { word: "blackout…", start: 5.68, end: 6.26, block: "T02", delivery: "whispering", is_foreign: true, emphasis: true },

  // --- Pause 0.58s (6.26 -> 6.84) + delivery shift to documentary ---
  { word: "Arsip", start: 6.84, end: 7.20, block: "T03", delivery: "documentary" },
  { word: "tahun", start: 7.22, end: 7.56, block: "T03", delivery: "documentary" },
  { word: "1987", start: 7.58, end: 8.16, block: "T03", delivery: "documentary", emphasis: true },
  { word: "mencatat", start: 8.20, end: 8.68, block: "T03", delivery: "documentary" },
  { word: "jarak", start: 8.70, end: 9.02, block: "T03", delivery: "documentary" },
  { word: "14", start: 9.04, end: 9.32, block: "T03", delivery: "documentary", emphasis: true },
  { word: "km.", start: 9.34, end: 9.68, block: "T03", delivery: "documentary" },

  // --- Pause 0.54s (9.68 -> 10.22) + delivery shift to emphatic ---
  { word: "Mengapa", start: 10.22, end: 10.64, block: "T04", delivery: "emphatic" },
  { word: "footage", start: 10.66, end: 11.12, block: "T04", delivery: "emphatic", is_foreign: true, emphasis: true },
  { word: "itu", start: 11.14, end: 11.38, block: "T04", delivery: "emphatic" },
  { word: "hilang?", start: 11.40, end: 11.96, block: "T04", delivery: "emphatic", emphasis: true },
];

export const DUMMY_WORDS: readonly WordTiming[] = RAW_TOKENS.map((t, index) => ({
  index,
  word: t.word,
  narrator_id: "narrator_main",
  block_id: t.block,
  start_time: t.start,
  end_time: t.end,
  // Strictly derived from absolute seconds via frameAt() — zero cumulative drift
  start_frame: frameAt(t.start, DEFAULT_FPS),
  end_frame: frameAt(t.end, DEFAULT_FPS),
  confidence: 1.0,
  alignment_status: "dummy_fixture",
  delivery: t.delivery,
  emphasis: Boolean(t.emphasis),
  is_foreign: Boolean(t.is_foreign),
}));

export const DUMMY_DURATION_SECONDS = 12.4;
export const DUMMY_DURATION_FRAMES = frameAt(DUMMY_DURATION_SECONDS, DEFAULT_FPS);

export const DUMMY_WORDS_MANIFEST: WordsManifest = {
  schema_version: "1.0.0",
  content_id: "phase1_dummy_subtitle_smoke_test",
  fps: DEFAULT_FPS,
  rounding_policy: ROUNDING_POLICY,
  narrator_id: "narrator_main",
  language: "id-ID",
  audio_source: "NONE_DUMMY_LOCAL_TIMING_ONLY",
  duration_seconds: DUMMY_DURATION_SECONDS,
  duration_frames: DUMMY_DURATION_FRAMES,
  alignment_method: "synthetic_local_fixture",
  alignment_note:
    "Synthetic Phase 1 test fixture only (no TTS API called). Includes pauses, punctuation, narrator delivery shifts, mixed Indonesian/English words, numbers, and abbreviations.",
  words: [...DUMMY_WORDS],
};
