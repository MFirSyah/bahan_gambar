import type { WordTiming } from "../../../lib/types";

export const EP_CLI_1_NARRATION_SECONDS = 1.6;
export const EP_CLI_1_VIDEO_SECONDS = 2.8;
export const EP_CLI_1_VIDEO_FRAMES = 84;

export const EP_CLI_1_WORDS: readonly WordTiming[] = [
  {
    "index": 0,
    "word": "Bunyi",
    "narrator_id": "narrator_main",
    "block_id": "SEG-01",
    "start_time": 0.05,
    "end_time": 0.162,
    "start_frame": 2,
    "end_frame": 5,
    "confidence": 0.98,
    "alignment_status": "auto_aligned",
    "delivery": "emphatic",
    "emphasis": false,
    "is_foreign": false
  },
  {
    "index": 1,
    "word": "ketukan",
    "narrator_id": "narrator_main",
    "block_id": "SEG-01",
    "start_time": 0.19,
    "end_time": 0.302,
    "start_frame": 6,
    "end_frame": 9,
    "confidence": 0.98,
    "alignment_status": "auto_aligned",
    "delivery": "emphatic",
    "emphasis": false,
    "is_foreign": false
  },
  {
    "index": 2,
    "word": "terdengar.",
    "narrator_id": "narrator_main",
    "block_id": "SEG-01",
    "start_time": 0.33,
    "end_time": 0.442,
    "start_frame": 10,
    "end_frame": 13,
    "confidence": 0.98,
    "alignment_status": "auto_aligned",
    "delivery": "emphatic",
    "emphasis": false,
    "is_foreign": false
  }
];
