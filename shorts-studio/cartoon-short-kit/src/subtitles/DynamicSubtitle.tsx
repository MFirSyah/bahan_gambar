import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { scaleSafeZone } from "../lib/clipping";
import type { WordTiming } from "../lib/types";
import {
  assertNoSubtitleBackground,
  resolveSubtitleConfig,
  type SubtitleConfigOverrides,
} from "./subtitle.config";
import {
  buildSubtitleCues,
  computeExtraActiveMarginPx,
  computeFittedFontSizePx,
  evalSubtitleEasing,
  findActiveCue,
  resolvePositionForFrame,
  resolveSubtitleAnchorPx,
} from "./subtitle.layout";
import { mixHexColors } from "./subtitle.palettes";

export interface DynamicSubtitleProps {
  words: readonly WordTiming[];
  config?: SubtitleConfigOverrides;
  /** Optional debug overlay showing safe-zone guide lines ONLY (never adds text background) */
  showSafeZoneGuides?: boolean;
}

/**
 * Word-by-word karaoke subtitle renderer for Remotion.
 *
 * ABSOLUTE RULE (bahan.md 3.8 & 3.15.4):
 * Zero background box, solid/semi-transparent card, caption pill, panel, or strip.
 * Text floats directly over video with outer `#000000` stroke rendered BEFORE fill
 * (`paintOrder: "stroke fill"`) and subtle drop shadow.
 * 100% deterministic from `useCurrentFrame()` — zero `Math.random()`.
 */
export const DynamicSubtitle: React.FC<DynamicSubtitleProps> = ({
  words,
  config: overrides,
  showSafeZoneGuides = false,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const config = useMemo(() => resolveSubtitleConfig(overrides), [overrides]);
  const cues = useMemo(() => buildSubtitleCues(words, config, fps), [words, config, fps]);

  if (!config.enabled) {
    return null;
  }

  const resScale = Math.min(width / 1080, height / 1920);
  const sz = scaleSafeZone(width, height, config.safeZone);
  const activeCue = findActiveCue(cues, frame, fps, config.pauseBreakSeconds);

  const safeGuide = showSafeZoneGuides ? (
    <div
      data-testid="safe-zone-guide"
      style={{
        position: "absolute",
        left: sz.left,
        right: sz.right,
        top: sz.top,
        bottom: sz.bottom,
        border: "2px dashed rgba(56, 217, 245, 0.45)",
        pointerEvents: "none",
      }}
    />
  ) : null;

  if (!activeCue) {
    return (
      <AbsoluteFill style={{ pointerEvents: "none", backgroundColor: "transparent" }}>
        {safeGuide}
      </AbsoluteFill>
    );
  }

  const fontSizePx = computeFittedFontSizePx(activeCue, config, width, height);
  const strokeWidthPx = Math.max(2, Number((config.strokeWidthPx * resScale).toFixed(2)));
  const wordGapPx = Math.max(6, Math.round(config.wordGapPx * resScale));
  const maxSafeWidth = Math.max(120, width - sz.left - sz.right);

  const liftPad = Math.ceil((config.activeWordLiftPx + config.strokeWidthPx) * resScale);
  const estBoxHeight = Math.ceil(
    activeCue.lines.length * fontSizePx * config.lineHeight + liftPad * 2,
  );

  const posSpec = resolvePositionForFrame(config, frame);
  const { centerX, centerY } = resolveSubtitleAnchorPx(
    posSpec.mode,
    posSpec.custom,
    maxSafeWidth,
    estBoxHeight,
    width,
    height,
    config.safeZone,
  );

  // Smooth deterministic cue entrance/exit
  const fadeF = Math.max(1, config.lineFadeFrames);
  const inProgress = evalSubtitleEasing(config.easing, (frame - activeCue.startFrame + 1) / fadeF);
  const framesPastEnd = frame - activeCue.endFrame;
  const outProgress =
    framesPastEnd >= 0 ? 1 - evalSubtitleEasing("linear", framesPastEnd / Math.max(2, fadeF)) : 1;
  const cueOpacity = Math.max(0, Math.min(1, Math.min(inProgress, outProgress)));
  const cueEnterY = (1 - inProgress) * config.lineEntrancePx * resScale;

  // Delivery-aware subtle nuance (readable, never strobing)
  const isWhisper = activeCue.delivery === "whispering";
  const deliveryOpacityMult = isWhisper ? 0.92 : 1.0;

  const textShadowCss = config.shadows
    .map(
      (s) =>
        `${(s.offsetX * resScale).toFixed(1)}px ${(s.offsetY * resScale).toFixed(1)}px ${(s.blur * resScale).toFixed(1)}px ${s.color}`,
    )
    .join(", ");

  const containerStyle: React.CSSProperties = {
    position: "absolute",
    left: centerX - maxSafeWidth * 0.5,
    top: centerY - estBoxHeight * 0.5,
    width: maxSafeWidth,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    opacity: cueOpacity * deliveryOpacityMult,
    transform: `translate3d(0, ${cueEnterY.toFixed(2)}px, 0)`,
    pointerEvents: "none",
    background: "none",
    backgroundColor: "transparent",
    border: "none",
    boxShadow: "none",
    backdropFilter: "none",
    padding: 0,
    margin: 0,
  };

  assertNoSubtitleBackground(containerStyle, `DynamicSubtitle:${config.preset}:container`);

  const transFrames = Math.max(1, config.transitionDurationFrames);

  return (
    <AbsoluteFill
      data-subtitle-preset={config.preset}
      data-subtitle-nobox="true"
      style={{ pointerEvents: "none", backgroundColor: "transparent" }}
    >
      {safeGuide}
      <div style={containerStyle}>
        {activeCue.lines.map((line, lineIdx) => (
          <div
            key={`${activeCue.id}-L${lineIdx}`}
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "nowrap",
              alignItems: "baseline",
              justifyContent: "center",
              columnGap: wordGapPx,
              lineHeight: config.lineHeight,
              width: "100%",
              backgroundColor: "transparent",
              paddingTop: Math.ceil(config.activeWordLiftPx * resScale),
              paddingBottom: Math.ceil(strokeWidthPx * 0.25),
            }}
          >
            {line.words.map((pw) => {
              const isUpcoming = frame < pw.startFrame;
              const isActive = frame >= pw.startFrame && frame < pw.endFrame;
              const isSpoken = frame >= pw.endFrame;

              const targetHighlight = pw.raw.emphasis
                ? config.emphasisHighlightColor
                : config.activeHighlightColor;
              const targetScale =
                config.activeWordScale + (pw.raw.emphasis ? config.emphasisScaleBoost : 0);

              let color = config.inactiveTextColor;
              let scale = 1.0;
              let liftY = 0;
              let wordOpacity = config.inactiveOpacity;

              if (isUpcoming) {
                // RULE: upcoming words MUST NOT be highlighted.
                color = config.inactiveTextColor;
                scale = 1.0;
                liftY = 0;
                wordOpacity = config.inactiveOpacity;
              } else if (isActive) {
                const enterT = evalSubtitleEasing(
                  config.easing,
                  (frame - pw.startFrame + 1) / transFrames,
                );
                color = mixHexColors(config.inactiveTextColor, targetHighlight, Math.min(1, enterT * 1.35));
                scale = 1 + (targetScale - 1) * enterT;
                liftY = -config.activeWordLiftPx * resScale * enterT;
                wordOpacity =
                  config.inactiveOpacity + (config.activeOpacity - config.inactiveOpacity) * enterT;
              } else if (isSpoken) {
                const releaseT = evalSubtitleEasing(
                  config.easing,
                  (frame - pw.endFrame + 1) / transFrames,
                );
                color = mixHexColors(targetHighlight, config.spokenTextColor, releaseT);
                scale = targetScale + (1 - targetScale) * releaseT;
                liftY = -config.activeWordLiftPx * resScale * (1 - releaseT);
                wordOpacity =
                  config.activeOpacity + (config.spokenOpacity - config.activeOpacity) * releaseT;
              }

              // Subtle entrance slide for cue's words
              const wordEnterY = (1 - inProgress) * config.wordEntrancePx * resScale;
              const extraMarginPx = computeExtraActiveMarginPx(
                pw.displayText,
                fontSizePx,
                scale,
                config,
              );

              const wordStyle: React.CSSProperties = {
                display: "inline-block",
                whiteSpace: "nowrap",
                fontFamily: config.fontFamily,
                fontWeight: config.fontWeight,
                fontStyle: pw.raw.is_foreign ? "italic" : "normal",
                fontSize: fontSizePx,
                letterSpacing: `${config.letterSpacingEm}em`,
                textTransform: config.textTransform,
                color,
                opacity: wordOpacity,
                // CRITICAL: Stroke drawn BEFORE fill so inner glyphs stay sharp & unblocked
                WebkitTextStroke: `${strokeWidthPx}px ${config.strokeColor}`,
                paintOrder: "stroke fill",
                textShadow: textShadowCss,
                transform: `translate3d(0, ${(liftY + wordEnterY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
                transformOrigin: "center bottom",
                marginLeft: extraMarginPx,
                marginRight: extraMarginPx,
                background: "none",
                backgroundColor: "transparent",
                border: "none",
                boxShadow: "none",
              };

              const stateTag = isActive ? "active" : isSpoken ? "spoken" : "upcoming";

              return (
                <span
                  key={pw.raw.index}
                  data-word-index={pw.raw.index}
                  data-word-state={stateTag}
                  style={wordStyle}
                >
                  {pw.displayText}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
