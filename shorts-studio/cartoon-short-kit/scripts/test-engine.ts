import assert from "node:assert/strict";
import { DUMMY_WORDS, DUMMY_WORDS_MANIFEST } from "../src/data/dummy-narration";
import {
  BASELINE_SAFE_ZONE_1080X1920,
  auditVisualClipping,
  type ClippingSubject,
} from "../src/lib/clipping";
import {
  DEFAULT_FPS,
  applyExplicitOffset,
  frameAt,
  frameRangeFromAbsolute,
  secondsAt,
  validateZeroCumulativeDrift,
} from "../src/lib/timing";
import {
  assertNoSubtitleBackground,
  resolveSubtitleConfig,
} from "../src/subtitles/subtitle.config";
import { exportToSrt, exportToVtt } from "../src/subtitles/subtitle.export";
import {
  buildSubtitleCues,
  computeExtraActiveMarginPx,
  estimateCueBoundingRect,
  findActiveCue,
} from "../src/subtitles/subtitle.layout";
import {
  SUBTITLE_GENRE_PALETTES,
  contrastRatio,
  pickThemeHighlightColor,
} from "../src/subtitles/subtitle.palettes";
import {
  ALL_SUBTITLE_PRESET_IDS,
  SUBTITLE_PRESETS,
} from "../src/subtitles/subtitle.presets";
import type { SubtitleThemeGenre } from "../src/subtitles/subtitle.types";

let passed = 0;
const test = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
};

console.log("=== Antigravity 3D Shorts Studio — Engine & Subtitle Unit Tests ===");

test("frameAt() converts absolute timestamps at 30 FPS without cumulative drift", () => {
  assert.equal(frameAt(0, 30), 0);
  assert.equal(frameAt(1.0, 30), 30);
  assert.equal(frameAt(0.1, 30), 3);
  assert.equal(secondsAt(45, 30), 1.5);
  assert.equal(applyExplicitOffset(100, -2), 98);
  assert.equal(applyExplicitOffset(1, -5), 0);

  // Simulate 180 short sequential beats of 0.35s (= 63.00s = 1890 frames).
  // Naive rounded-duration summing (Math.round(0.35 * 30) = 11) drifts to 1980 (+90 frames = +3.0s!).
  // Absolute frameAt() MUST end at exact 1890 with zero cumulative drift.
  let naiveAccum = 0;
  const spans = [];
  for (let i = 0; i < 180; i++) {
    const s = Number((i * 0.35).toFixed(6));
    const e = Number(((i + 1) * 0.35).toFixed(6));
    naiveAccum += Math.round(0.35 * 30);
    const r = frameRangeFromAbsolute(s, e, 30);
    spans.push({
      start_time: s,
      end_time: e,
      start_frame: r.startFrame,
      end_frame: r.endFrame,
    });
  }
  assert.equal(naiveAccum, 1980, "sanity check: naive sum drifts by +90 frames");
  assert.equal(spans[spans.length - 1].end_frame, 1890, "absolute end_frame stays exact");
  const audit = validateZeroCumulativeDrift(spans, 30);
  assert.equal(audit.ok, true);
  assert.equal(audit.maxStartDriftFrames, 0);
  assert.equal(audit.maxEndDriftFrames, 0);
});

test("DUMMY_WORDS_MANIFEST has zero cumulative drift & preserves narrator_id", () => {
  const drift = validateZeroCumulativeDrift(DUMMY_WORDS, DEFAULT_FPS);
  assert.equal(drift.ok, true, JSON.stringify(drift.mismatches));
  assert.equal(DUMMY_WORDS_MANIFEST.narrator_id, "narrator_main");
  assert.ok(DUMMY_WORDS.length >= 20);
  for (const w of DUMMY_WORDS) {
    assert.equal(w.narrator_id, "narrator_main");
    assert.ok(w.end_frame > w.start_frame, `word '${w.word}' must span >= 1 frame`);
  }
});

test("All 6 subtitle presets (A–F) exist and enforce background === 'none'", () => {
  assert.equal(ALL_SUBTITLE_PRESET_IDS.length, 6);
  for (const id of ALL_SUBTITLE_PRESET_IDS) {
    const p = SUBTITLE_PRESETS[id];
    assert.ok(p, `Missing preset ${id}`);
    assert.equal(p.background, "none");
    const cfg = resolveSubtitleConfig({ preset: id });
    assert.equal(cfg.background, "none");
    assert.equal(cfg.maxLines, 2);
    assert.equal(cfg.position, "lower-middle");
    assert.equal(cfg.language, "id-ID");
    // Contrast of active highlight against black stroke (#000000) must be clearly readable
    const cr = contrastRatio(cfg.activeHighlightColor, cfg.strokeColor);
    assert.ok(cr >= 3.5, `${id} highlight contrast vs #000 stroke too low: ${cr.toFixed(2)}`);
  }
});

test("assertNoSubtitleBackground() rejects boxes, pills, semi-transparent panels, borders", () => {
  assertNoSubtitleBackground({ background: "none", backgroundColor: "transparent" });
  assert.throws(() => assertNoSubtitleBackground({ backgroundColor: "rgba(0,0,0,0.5)" }));
  assert.throws(() => assertNoSubtitleBackground({ background: "#111111" }));
  assert.throws(() => assertNoSubtitleBackground({ backdropFilter: "blur(6px)" }));
  assert.throws(() => assertNoSubtitleBackground({ boxShadow: "0 4px 12px rgba(0,0,0,0.5)" }));
  assert.throws(() => assertNoSubtitleBackground({ border: "1px solid #fff" }));
});

test("All 7 genre theme palettes resolve distinct accents and override preset highlights", () => {
  const genres: SubtitleThemeGenre[] = [
    "horror",
    "supernatural",
    "mystery",
    "documentary",
    "fantasy",
    "emotional",
    "action",
  ];
  for (const g of genres) {
    assert.ok(SUBTITLE_GENRE_PALETTES[g].accents.length === 3);
    const c0 = pickThemeHighlightColor(g, 0);
    const c1 = pickThemeHighlightColor(g, 1);
    assert.notEqual(c0, c1);
    const cfg = resolveSubtitleConfig({ preset: "PRESET_A", themeGenre: g, themeAccentVariant: 1 });
    assert.equal(cfg.activeHighlightColor, c1);
  }
});

test("Subtitle grouping respects pauses, punctuation, delivery shifts & max 2 lines", () => {
  const cfg = resolveSubtitleConfig({ preset: "PRESET_A" });
  const cues = buildSubtitleCues(DUMMY_WORDS, cfg, DEFAULT_FPS);
  // Dummy fixture has 4 distinct blocks separated by >0.5s pauses & delivery shifts
  assert.ok(cues.length >= 4, `Expected >= 4 cues, got ${cues.length}`);
  for (const cue of cues) {
    assert.ok(cue.lines.length >= 1 && cue.lines.length <= 2, `Cue ${cue.id} has ${cue.lines.length} lines`);
  }
  // During the 0.68s dramatic pause between 3.32s (f100) and 4.00s (f120), frame 112 must show NO cue
  const pauseCue = findActiveCue(cues, frameAt(3.75, 30), 30, cfg.pauseBreakSeconds);
  assert.equal(pauseCue, null, "Cue should clear cleanly during a 0.68s dramatic pause");

  // Standalone punctuation attaches to previous word without creating fake tokens
  const orphanTest = buildSubtitleCues(
    [
      { ...DUMMY_WORDS[0], index: 0, word: "Diam", start_time: 0, end_time: 0.3, start_frame: 0, end_frame: 9 },
      { ...DUMMY_WORDS[0], index: 1, word: "!", start_time: 0.3, end_time: 0.35, start_frame: 9, end_frame: 11 },
    ],
    cfg,
    30,
  );
  assert.equal(orphanTest[0].words.length, 1);
  assert.equal(orphanTest[0].words[0].displayText, "Diam!");

  // Abbreviations like "No." must NOT cause false sentence splits before "4B,"
  const no4bCue = cues.find((c) => c.words.some((w) => w.displayText === "No."));
  assert.ok(no4bCue, "Expected cue containing abbreviation 'No.'");
  assert.ok(
    no4bCue.words.some((w) => w.displayText === "4B,"),
    "Abbreviation 'No.' should remain in the same cue as '4B,'",
  );
});

test("Active-word scaling expands horizontal margin to prevent word collision", () => {
  const cfg = resolveSubtitleConfig({ preset: "PRESET_F" });
  const mActive = computeExtraActiveMarginPx("BLACKOUT…", 64, cfg.activeWordScale, cfg);
  const mIdle = computeExtraActiveMarginPx("BLACKOUT…", 64, 1.0, cfg);
  assert.equal(mIdle, 0);
  assert.ok(mActive >= 10, `Expected meaningful active expansion margin, got ${mActive}`);
});

test("Safe-zone baseline & auditVisualClipping() pass for all 6 presets at 1080x1920", () => {
  const characterFace: ClippingSubject = {
    id: "smoke_char_face",
    kind: "face",
    rect: { left: 410, top: 580, right: 670, bottom: 860 },
  };
  const evidenceProp: ClippingSubject = {
    id: "lantern_prop",
    kind: "evidence",
    rect: { left: 190, top: 740, right: 340, bottom: 980 },
  };

  for (const id of ALL_SUBTITLE_PRESET_IDS) {
    const cfg = resolveSubtitleConfig({ preset: id });
    const cues = buildSubtitleCues(DUMMY_WORDS, cfg, DEFAULT_FPS);
    for (const cue of cues) {
      const rect = estimateCueBoundingRect(cue, cfg, cue.startFrame, 1080, 1920);
      const report = auditVisualClipping(
        [
          characterFace,
          evidenceProp,
          { id: `${id}_cue_${cue.id}`, kind: "subtitle", rect },
        ],
        1080,
        1920,
        BASELINE_SAFE_ZONE_1080X1920,
      );
      assert.equal(report.ok, true, `${id} cue ${cue.id} failed audit: ${JSON.stringify(report.violations)}`);
    }
  }

  // Negative check: subtitle positioned directly over face MUST be flagged
  const badReport = auditVisualClipping(
    [
      characterFace,
      { id: "bad_sub", kind: "subtitle", rect: { left: 300, top: 700, right: 780, bottom: 820 } },
    ],
    1080,
    1920,
  );
  assert.equal(badReport.ok, false);
  assert.ok(badReport.violations.some((v) => v.type === "subject_overlap"));
});

test("SRT & WebVTT exporters generate valid timestamped outputs", () => {
  const cfg = resolveSubtitleConfig({ preset: "PRESET_A" });
  const srt = exportToSrt(DUMMY_WORDS, cfg, 30);
  assert.ok(srt.includes("00:00:00,200 -->"));
  assert.ok(srt.includes("03.17 WIB,"));
  assert.ok(srt.includes("blackout…"));
  assert.ok(srt.includes("1987"));
  assert.ok(srt.includes("footage"));

  const vtt = exportToVtt(DUMMY_WORDS, cfg, 30, { karaokeTimestamps: true });
  assert.ok(vtt.startsWith("WEBVTT\nKind: captions\nLanguage: id-ID\n"));
  assert.ok(vtt.includes("00:00:00.200 -->"));
  assert.ok(vtt.includes("<c>CCTV</c>"));
});

console.log(`\nALL ${passed} UNIT TESTS PASSED.`);
