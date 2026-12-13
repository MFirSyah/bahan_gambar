import { scaleSafeZone, type Rect2D } from "../lib/clipping";
import { frameAt } from "../lib/timing";
import type { WordTiming } from "../lib/types";
import type {
  CustomSubtitleCoordinates,
  SubtitleConfig,
  SubtitleEasingName,
  SubtitlePositionMode,
} from "./subtitle.types";

export interface PreparedWord {
  raw: WordTiming;
  displayText: string;
  startFrame: number;
  endFrame: number;
}

export interface SubtitleLine {
  words: PreparedWord[];
  text: string;
  charCount: number;
}

export interface SubtitleCue {
  id: number;
  startTime: number;
  endTime: number;
  startFrame: number;
  endFrame: number;
  lines: SubtitleLine[];
  words: PreparedWord[];
  delivery?: string;
}

const STANDALONE_PUNCT_RE = /^[,.;:!?…—–)\]}"'”’]+$/;
const SENTENCE_END_RE = /[.!?…]["'”’)\]]*$/;
const CLAUSE_BREAK_RE = /[,;:—–]["'”’)\]]*$/;
const ABBREVIATION_SET = new Set([
  "no.", "dr.", "jl.", "jln.", "st.", "km.", "h.", "hj.", "prof.", "ir.",
  "sdr.", "tn.", "ny.", "nn.", "mr.", "mrs.", "ms.", "rp.", "dkk.", "dsb.",
  "dll.", "hal.", "tgl.", "bln.", "thn.", "ds.", "kec.", "kab.", "kp.",
]);

const isSentenceEndToken = (token: string): boolean => {
  if (!SENTENCE_END_RE.test(token)) return false;
  const cleaned = token.replace(/["'”’)\]]+$/, "").toLowerCase();
  if (ABBREVIATION_SET.has(cleaned)) return false;
  // Single-letter initial like "A." is not a sentence boundary
  if (/^[a-z]\.$/.test(cleaned)) return false;
  return true;
};

/**
 * Deterministic easing curves compatible with Remotion frame-by-frame rendering.
 * Never uses randomness or wall-clock time.
 */
export const evalSubtitleEasing = (name: SubtitleEasingName, rawT: number): number => {
  const t = Math.max(0, Math.min(1, rawT));
  switch (name) {
    case "linear":
      return t;
    case "smoothstep":
      return t * t * (3 - 2 * t);
    case "easeOutQuad":
      return 1 - (1 - t) * (1 - t);
    case "easeOutCubic":
      return 1 - (1 - t) ** 3;
    case "easeInOutSine":
      return -(Math.cos(Math.PI * t) - 1) / 2;
    case "easeOutBackSoft": {
      const c1 = 0.85;
      const c3 = c1 + 1;
      return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
    }
  }
};

/**
 * Normalizes punctuation so orphan punctuation tokens attach to the previous
 * spoken word without inventing fake voice tokens.
 */
export const prepareWords = (
  words: readonly WordTiming[],
  config: SubtitleConfig,
  fps: number,
): PreparedWord[] => {
  const out: PreparedWord[] = [];

  for (const w of words) {
    const trimmed = w.word.trim();
    if (!trimmed) continue;

    if (
      config.punctuationBehavior === "attach" &&
      STANDALONE_PUNCT_RE.test(trimmed) &&
      out.length > 0
    ) {
      const prev = out[out.length - 1];
      prev.displayText = `${prev.displayText}${trimmed}`;
      prev.endFrame = Math.max(prev.endFrame, frameAt(w.end_time, fps));
      continue;
    }

    let text = trimmed;
    if (config.punctuationBehavior === "strip_trailing_period") {
      // Preserve ellipses (...) and abbreviations like "No." or "dr."
      if (text.endsWith(".") && !text.endsWith("..") && text.length > 3) {
        text = text.slice(0, -1);
      }
    }

    // Recompute deterministically from absolute seconds to guard against drift
    const startFrame = frameAt(w.start_time, fps);
    const endFrame = Math.max(startFrame + 1, frameAt(w.end_time, fps));

    out.push({
      raw: w,
      displayText: text,
      startFrame,
      endFrame,
    });
  }

  return out;
};

/**
 * Balances words into at most `maxLines` readable lines (default 2), avoiding
 * awkward orphan single short words when a balanced split fits cleanly.
 */
const wrapCueWords = (
  words: PreparedWord[],
  maxLines: number,
  maxCharsPerLine: number,
): SubtitleLine[] => {
  if (words.length === 0) return [];

  const fullText = words.map((w) => w.displayText).join(" ");
  if (maxLines <= 1 || fullText.length <= maxCharsPerLine || words.length === 1) {
    return [{ words, text: fullText, charCount: fullText.length }];
  }

  if (maxLines === 2) {
    let bestSplit = Math.ceil(words.length / 2);
    let bestScore = Infinity;

    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i);
      const right = words.slice(i);
      const lt = left.map((w) => w.displayText).join(" ");
      const rt = right.map((w) => w.displayText).join(" ");
      const overLeft = Math.max(0, lt.length - maxCharsPerLine) * 8;
      const overRight = Math.max(0, rt.length - maxCharsPerLine) * 8;
      const balance = Math.abs(lt.length - rt.length);
      // Prefer breaking right after clause punctuation
      const punctBonus = CLAUSE_BREAK_RE.test(left[left.length - 1].displayText) ? -6 : 0;
      // Penalize orphan 1-3 char word alone on line 2
      const orphanPenalty = right.length === 1 && rt.length <= 3 ? 10 : 0;
      const score = balance + overLeft + overRight + punctBonus + orphanPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestSplit = i;
      }
    }

    const lWords = words.slice(0, bestSplit);
    const rWords = words.slice(bestSplit);
    const lt = lWords.map((w) => w.displayText).join(" ");
    const rt = rWords.map((w) => w.displayText).join(" ");
    return [
      { words: lWords, text: lt, charCount: lt.length },
      { words: rWords, text: rt, charCount: rt.length },
    ];
  }

  // Greedy fallback for maxLines >= 3
  const lines: SubtitleLine[] = [];
  let bucket: PreparedWord[] = [];
  let len = 0;
  for (const w of words) {
    const nextLen = bucket.length === 0 ? w.displayText.length : len + 1 + w.displayText.length;
    if (bucket.length > 0 && nextLen > maxCharsPerLine && lines.length < maxLines - 1) {
      const text = bucket.map((x) => x.displayText).join(" ");
      lines.push({ words: bucket, text, charCount: text.length });
      bucket = [w];
      len = w.displayText.length;
    } else {
      bucket.push(w);
      len = nextLen;
    }
  }
  if (bucket.length > 0) {
    const text = bucket.map((x) => x.displayText).join(" ");
    lines.push({ words: bucket, text, charCount: text.length });
  }
  return lines;
};

/**
 * Groups word-level timings into compact 1-2 line karaoke cues while respecting
 * dramatic pauses, sentence punctuation, and narrator delivery shifts.
 */
export const buildSubtitleCues = (
  words: readonly WordTiming[],
  config: SubtitleConfig,
  fps: number,
): SubtitleCue[] => {
  const prepared = prepareWords(words, config, fps);
  if (prepared.length === 0) return [];

  const maxCueChars = config.maxLines * config.maxCharsPerLine;
  const cues: SubtitleCue[] = [];
  let current: PreparedWord[] = [];

  const flush = () => {
    if (current.length === 0) return;
    const lines = wrapCueWords(current, config.maxLines, config.maxCharsPerLine);
    const first = current[0];
    const last = current[current.length - 1];
    cues.push({
      id: cues.length,
      startTime: first.raw.start_time,
      endTime: last.raw.end_time,
      startFrame: first.startFrame,
      endFrame: last.endFrame,
      lines,
      words: current,
      delivery: first.raw.delivery,
    });
    current = [];
  };

  for (const w of prepared) {
    if (current.length === 0) {
      current.push(w);
      continue;
    }

    const prev = current[current.length - 1];
    const pauseGap = w.raw.start_time - prev.raw.end_time;
    const deliveryChanged =
      config.breakOnDeliveryChange &&
      prev.raw.delivery !== undefined &&
      w.raw.delivery !== undefined &&
      prev.raw.delivery !== w.raw.delivery;
    const prevEndedSentence = isSentenceEndToken(prev.displayText);
    const projectedChars =
      current.reduce((acc, x) => acc + x.displayText.length, 0) +
      current.length +
      w.displayText.length;

    const shouldBreak =
      pauseGap >= config.pauseBreakSeconds ||
      deliveryChanged ||
      prevEndedSentence ||
      projectedChars > maxCueChars ||
      current.length >= config.maxLines * 4;

    if (shouldBreak) {
      flush();
    }
    current.push(w);
  }
  flush();

  return cues;
};

/** Returns the active cue for `frame`, allowing a brief release tail inside continuous speech. */
export const findActiveCue = (
  cues: readonly SubtitleCue[],
  frame: number,
  fps: number,
  pauseBreakSeconds: number,
): SubtitleCue | null => {
  const maxTailFrames = Math.max(2, Math.round(fps * Math.min(0.18, pauseBreakSeconds * 0.4)));
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    const next = cues[i + 1];
    const gapToNext = next ? next.startFrame - cue.endFrame : Infinity;
    const tail = gapToNext <= maxTailFrames ? gapToNext : Math.min(3, maxTailFrames);
    if (frame >= cue.startFrame && frame < cue.endFrame + tail) {
      return cue;
    }
  }
  return null;
};

/**
 * Computes average character width factor conservatively for font scaling and
 * bounding-box clipping audits.
 */
const approxCharWidthFactor = (config: SubtitleConfig): number => {
  const ff = config.fontFamily.toLowerCase();
  const isCondensed = ff.includes("condensed") || ff.includes("narrow");
  const isHeavy = config.fontWeight >= 900 || ff.includes("black");
  const isSerif = ff.includes("georgia") || ff.includes("serif");
  const base = isCondensed ? 0.52 : isHeavy ? 0.68 : isSerif ? 0.64 : 0.60;
  const upperBoost = config.textTransform === "uppercase" ? 1.08 : 1.0;
  return base * upperBoost + Math.max(0, config.letterSpacingEm);
};

/**
 * Dynamically calculates collision-safe word gap expansion when the active word
 * scales up (bahan.md 3.15.4).
 */
export const computeExtraActiveMarginPx = (
  wordText: string,
  fontSizePx: number,
  scaleFactor: number,
  config: SubtitleConfig,
): number => {
  if (scaleFactor <= 1.001) return 0;
  const estWidth = wordText.length * fontSizePx * approxCharWidthFactor(config);
  const growthHalf = ((scaleFactor - 1) * estWidth) * 0.5;
  return Math.ceil(growthHalf * 0.72);
};

/**
 * Resolves font size scaled to canvas resolution AND fitted strictly inside
 * horizontal safe-zone width (including active-word scale expansion & stroke).
 */
export const computeFittedFontSizePx = (
  cue: SubtitleCue,
  config: SubtitleConfig,
  canvasWidth: number,
  canvasHeight: number,
): number => {
  const resScale = Math.min(canvasWidth / 1080, canvasHeight / 1920);
  const sz = scaleSafeZone(canvasWidth, canvasHeight, config.safeZone);
  const maxSafeWidth = Math.max(120, canvasWidth - sz.left - sz.right);

  const basePx = config.baseFontSizePx * resScale;
  const minPx = config.minFontSizePx * resScale;
  const maxScale = config.activeWordScale + config.emphasisScaleBoost;
  const cwf = approxCharWidthFactor(config);

  let worstRatio = 1.0;
  for (const line of cue.lines) {
    const gapTotal = Math.max(0, line.words.length - 1) * (config.wordGapPx * resScale);
    const strokePad = config.strokeWidthPx * resScale * 2.2;
    const longestWordChars = Math.max(...line.words.map((w) => w.displayText.length), 1);
    const totalChars = line.words.reduce((acc, w) => acc + w.displayText.length, 0);
    const estTextWidthAtBase = totalChars * basePx * cwf;
    const estActiveGrowthAtBase = (maxScale - 1) * (longestWordChars * basePx * cwf);
    const totalWidth = estTextWidthAtBase + estActiveGrowthAtBase + gapTotal + strokePad;
    if (totalWidth > maxSafeWidth) {
      worstRatio = Math.min(worstRatio, maxSafeWidth / totalWidth);
    }
  }

  return Math.max(minPx, Math.floor(basePx * worstRatio));
};

export const resolvePositionForFrame = (
  config: SubtitleConfig,
  frame: number,
): { mode: SubtitlePositionMode; custom?: CustomSubtitleCoordinates } => {
  if (config.positionOverrides) {
    for (const ov of config.positionOverrides) {
      if (frame >= ov.startFrame && frame < ov.endFrame) {
        return { mode: ov.position, custom: ov.customCoordinates };
      }
    }
  }
  return { mode: config.position, custom: config.customCoordinates };
};

/**
 * Maps position preset to safe-clamped anchor center (px) on the canvas.
 */
export const resolveSubtitleAnchorPx = (
  mode: SubtitlePositionMode,
  custom: CustomSubtitleCoordinates | undefined,
  boxWidth: number,
  boxHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  baseSafeZone: SubtitleConfig["safeZone"],
): { centerX: number; centerY: number } => {
  const sz = scaleSafeZone(canvasWidth, canvasHeight, baseSafeZone);
  let targetX = canvasWidth * 0.5;
  let targetY = canvasHeight * 0.72; // default lower-middle (above bottom safe zone)

  switch (mode) {
    case "bottom-center":
      targetY = canvasHeight - sz.bottom - boxHeight * 0.5 - 8;
      break;
    case "lower-middle":
      targetY = canvasHeight * 0.71;
      break;
    case "center":
      targetY = canvasHeight * 0.5;
      break;
    case "upper-middle":
      targetY = canvasHeight * 0.28;
      break;
    case "custom":
      targetX = canvasWidth * (custom?.xRatio ?? 0.5);
      targetY = canvasHeight * (custom?.yRatio ?? 0.71);
      break;
  }

  const minX = sz.left + boxWidth * 0.5;
  const maxX = canvasWidth - sz.right - boxWidth * 0.5;
  const minY = sz.top + boxHeight * 0.5;
  const maxY = canvasHeight - sz.bottom - boxHeight * 0.5;

  const centerX = minX <= maxX ? Math.max(minX, Math.min(maxX, targetX)) : canvasWidth * 0.5;
  const centerY = minY <= maxY ? Math.max(minY, Math.min(maxY, targetY)) : (sz.top + (canvasHeight - sz.bottom)) * 0.5;

  return { centerX, centerY };
};

/**
 * Estimates a conservative 2D bounding box for a cue so `auditVisualClipping()`
 * can verify safe-zone compliance and zero overlap against faces/evidence props.
 */
export const estimateCueBoundingRect = (
  cue: SubtitleCue,
  config: SubtitleConfig,
  frame: number,
  canvasWidth: number = 1080,
  canvasHeight: number = 1920,
): Rect2D => {
  const resScale = Math.min(canvasWidth / 1080, canvasHeight / 1920);
  const fontSize = computeFittedFontSizePx(cue, config, canvasWidth, canvasHeight);
  const cwf = approxCharWidthFactor(config);
  const maxScale = config.activeWordScale + config.emphasisScaleBoost;
  const sz = scaleSafeZone(canvasWidth, canvasHeight, config.safeZone);
  const maxSafeWidth = Math.max(120, canvasWidth - sz.left - sz.right);

  let maxLineW = 0;
  for (const line of cue.lines) {
    const chars = line.words.reduce((acc, w) => acc + w.displayText.length, 0);
    const longest = Math.max(...line.words.map((w) => w.displayText.length), 1);
    const gaps = Math.max(0, line.words.length - 1) * (config.wordGapPx * resScale);
    const w =
      chars * fontSize * cwf +
      (maxScale - 1) * longest * fontSize * cwf +
      gaps +
      config.strokeWidthPx * resScale * 1.5;
    if (w > maxLineW) maxLineW = w;
  }

  const boxWidth = Math.min(maxSafeWidth, Math.ceil(maxLineW));
  const liftPad = Math.ceil((config.activeWordLiftPx + config.strokeWidthPx) * resScale);
  const boxHeight = Math.ceil(cue.lines.length * fontSize * config.lineHeight + liftPad * 2);

  const pos = resolvePositionForFrame(config, frame);
  const { centerX, centerY } = resolveSubtitleAnchorPx(
    pos.mode,
    pos.custom,
    boxWidth,
    boxHeight,
    canvasWidth,
    canvasHeight,
    config.safeZone,
  );

  return {
    left: centerX - boxWidth * 0.5,
    right: centerX + boxWidth * 0.5,
    top: centerY - boxHeight * 0.5,
    bottom: centerY + boxHeight * 0.5,
  };
};
