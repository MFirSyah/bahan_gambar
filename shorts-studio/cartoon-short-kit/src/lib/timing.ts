/**
 * Centralized absolute-timestamp-to-frame conversion utilities.
 *
 * RULE (bahan.md 3.15.2): Always compute frame indices from ABSOLUTE timestamps
 * in seconds rather than summing rounded shot/word durations, preventing
 * cumulative timing drift across the 30 FPS timeline.
 */

export const DEFAULT_FPS = 30;
export const ROUNDING_POLICY = "Math.round(seconds * fps)" as const;

export const frameAt = (seconds: number, fps: number = DEFAULT_FPS): number => {
  if (!Number.isFinite(seconds)) {
    throw new Error(`frameAt expected finite seconds, got ${String(seconds)}`);
  }
  if (!Number.isFinite(fps) || fps <= 0) {
    throw new Error(`frameAt expected positive fps, got ${String(fps)}`);
  }
  return Math.round(seconds * fps);
};

export const secondsAt = (frame: number, fps: number = DEFAULT_FPS): number => {
  if (!Number.isFinite(frame)) {
    throw new Error(`secondsAt expected finite frame, got ${String(frame)}`);
  }
  if (!Number.isFinite(fps) || fps <= 0) {
    throw new Error(`secondsAt expected positive fps, got ${String(fps)}`);
  }
  return frame / fps;
};

export interface AbsoluteFrameSpan {
  startTime: number;
  endTime: number;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
}

export const frameRangeFromAbsolute = (
  startTime: number,
  endTime: number,
  fps: number = DEFAULT_FPS,
  minFrames: number = 1,
): AbsoluteFrameSpan => {
  if (endTime < startTime) {
    throw new Error(`Invalid span: endTime (${endTime}) < startTime (${startTime})`);
  }
  const startFrame = frameAt(startTime, fps);
  const rawEndFrame = frameAt(endTime, fps);
  const endFrame = Math.max(startFrame + minFrames, rawEndFrame);
  return {
    startTime,
    endTime,
    startFrame,
    endFrame,
    durationFrames: endFrame - startFrame,
  };
};

export const applyExplicitOffset = (
  baseFrame: number,
  offsetFrames: number,
  minFrame: number = 0,
): number => {
  return Math.max(minFrame, baseFrame + Math.round(offsetFrames));
};

export interface TimedRecordLike {
  start_time: number;
  end_time: number;
  start_frame: number;
  end_frame: number;
}

export interface DriftAuditResult {
  ok: boolean;
  checkedCount: number;
  maxStartDriftFrames: number;
  maxEndDriftFrames: number;
  mismatches: Array<{
    index: number;
    expectedStartFrame: number;
    actualStartFrame: number;
    expectedEndFrame: number;
    actualEndFrame: number;
  }>;
}

/**
 * Verifies that every timed item's start_frame / end_frame strictly matches
 * frameAt(absoluteSeconds, fps) with zero cumulative drift.
 */
export const validateZeroCumulativeDrift = (
  items: readonly TimedRecordLike[],
  fps: number = DEFAULT_FPS,
): DriftAuditResult => {
  let maxStartDriftFrames = 0;
  let maxEndDriftFrames = 0;
  const mismatches: DriftAuditResult["mismatches"] = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const expectedStartFrame = frameAt(it.start_time, fps);
    const expectedEndFrame = frameAt(it.end_time, fps);
    const sDiff = Math.abs(it.start_frame - expectedStartFrame);
    const eDiff = Math.abs(it.end_frame - expectedEndFrame);
    if (sDiff > maxStartDriftFrames) maxStartDriftFrames = sDiff;
    if (eDiff > maxEndDriftFrames) maxEndDriftFrames = eDiff;
    if (sDiff !== 0 || eDiff !== 0) {
      mismatches.push({
        index: i,
        expectedStartFrame,
        actualStartFrame: it.start_frame,
        expectedEndFrame,
        actualEndFrame: it.end_frame,
      });
    }
  }

  return {
    ok: mismatches.length === 0,
    checkedCount: items.length,
    maxStartDriftFrames,
    maxEndDriftFrames,
    mismatches,
  };
};
