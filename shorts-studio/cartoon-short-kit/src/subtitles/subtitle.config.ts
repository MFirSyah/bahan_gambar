import type React from "react";
import { BASELINE_SAFE_ZONE_1080X1920 } from "../lib/clipping";
import { pickThemeHighlightColor } from "./subtitle.palettes";
import { SUBTITLE_PRESETS } from "./subtitle.presets";
import type { SubtitleConfig, SubtitlePresetId, SubtitleThemeGenre } from "./subtitle.types";

export type SubtitleConfigOverrides = Partial<Omit<SubtitleConfig, "background">> & {
  preset?: SubtitlePresetId;
  themeGenre?: SubtitleThemeGenre;
};

/**
 * Default studio subtitle configuration:
 * - Preset A (Kinetic Minimal)
 * - Position: lower-middle with conservative 1080x1920 safe zones
 * - Max 2 lines
 * - Bahasa Indonesia (`id-ID`)
 * - Strictly NO background box/pill/card/panel/strip
 */
export const DEFAULT_SUBTITLE_PRESET_ID: SubtitlePresetId = "PRESET_A";

export const resolveSubtitleConfig = (
  overrides: SubtitleConfigOverrides = {},
): SubtitleConfig => {
  const presetId: SubtitlePresetId = overrides.preset ?? DEFAULT_SUBTITLE_PRESET_ID;
  const preset = SUBTITLE_PRESETS[presetId];
  if (!preset) {
    throw new Error(`Unknown subtitle preset: ${String(presetId)}`);
  }

  const themeAccentVariant = overrides.themeAccentVariant ?? 0;
  const genreHighlight = overrides.themeGenre
    ? pickThemeHighlightColor(overrides.themeGenre, themeAccentVariant)
    : preset.activeHighlightColor;

  const activeHighlightColor = overrides.activeHighlightColor ?? genreHighlight;
  const emphasisHighlightColor =
    overrides.emphasisHighlightColor ??
    (overrides.themeGenre
      ? pickThemeHighlightColor(overrides.themeGenre, themeAccentVariant + 1)
      : preset.emphasisHighlightColor ?? activeHighlightColor);

  return {
    enabled: overrides.enabled ?? true,
    background: "none",
    preset: presetId,
    themeGenre: overrides.themeGenre ?? preset.defaultGenre,
    themeAccentVariant,
    fontFamily: overrides.fontFamily ?? preset.fontFamily,
    fontWeight: overrides.fontWeight ?? preset.fontWeight,
    baseFontSizePx: overrides.baseFontSizePx ?? preset.baseFontSizePx,
    minFontSizePx: overrides.minFontSizePx ?? preset.minFontSizePx,
    textTransform: overrides.textTransform ?? preset.textTransform,
    activeHighlightColor,
    emphasisHighlightColor,
    inactiveTextColor: overrides.inactiveTextColor ?? preset.inactiveTextColor,
    spokenTextColor: overrides.spokenTextColor ?? preset.spokenTextColor,
    inactiveOpacity: overrides.inactiveOpacity ?? preset.inactiveOpacity,
    spokenOpacity: overrides.spokenOpacity ?? preset.spokenOpacity,
    activeOpacity: overrides.activeOpacity ?? preset.activeOpacity,
    strokeColor: overrides.strokeColor ?? preset.strokeColor,
    strokeWidthPx: overrides.strokeWidthPx ?? preset.strokeWidthPx,
    shadows: overrides.shadows ?? preset.shadows,
    activeWordScale: overrides.activeWordScale ?? preset.activeWordScale,
    emphasisScaleBoost: overrides.emphasisScaleBoost ?? preset.emphasisScaleBoost,
    activeWordLiftPx: overrides.activeWordLiftPx ?? preset.activeWordLiftPx,
    wordEntrancePx: overrides.wordEntrancePx ?? preset.wordEntrancePx,
    lineEntrancePx: overrides.lineEntrancePx ?? preset.lineEntrancePx,
    transitionDurationFrames:
      overrides.transitionDurationFrames ?? preset.transitionDurationFrames,
    lineFadeFrames: overrides.lineFadeFrames ?? preset.lineFadeFrames,
    easing: overrides.easing ?? preset.easing,
    lineHeight: overrides.lineHeight ?? preset.lineHeight,
    letterSpacingEm: overrides.letterSpacingEm ?? preset.letterSpacingEm,
    wordGapPx: overrides.wordGapPx ?? preset.wordGapPx,
    position: overrides.position ?? "lower-middle",
    customCoordinates: overrides.customCoordinates,
    safeZone: overrides.safeZone ?? { ...BASELINE_SAFE_ZONE_1080X1920 },
    maxLines: Math.max(1, Math.min(3, overrides.maxLines ?? 2)),
    maxCharsPerLine: overrides.maxCharsPerLine ?? 26,
    pauseBreakSeconds: overrides.pauseBreakSeconds ?? 0.48,
    language: overrides.language ?? "id-ID",
    punctuationBehavior: overrides.punctuationBehavior ?? "attach",
    breakOnDeliveryChange: overrides.breakOnDeliveryChange ?? true,
    positionOverrides: overrides.positionOverrides,
  };
};

export const DEFAULT_SUBTITLE_CONFIG: SubtitleConfig = resolveSubtitleConfig();

/**
 * Runtime guard enforcing bahan.md 3.8 & 3.15.4:
 * subtitles MUST float directly over video with zero background box/pill/card/panel/strip.
 */
export const assertNoSubtitleBackground = (
  style: React.CSSProperties,
  label: string = "subtitle",
): void => {
  const bg = style.background;
  const bgColor = style.backgroundColor;
  const bgImg = style.backgroundImage;
  const backdrop = style.backdropFilter;
  const boxShadow = style.boxShadow;
  const border = style.border;

  const isEmptyOrTransparent = (v: unknown): boolean =>
    v === undefined ||
    v === null ||
    v === "" ||
    v === "none" ||
    v === "transparent" ||
    v === "rgba(0, 0, 0, 0)" ||
    v === "rgba(0,0,0,0)";

  if (!isEmptyOrTransparent(bg)) {
    throw new Error(`No-box rule violation in ${label}: background='${String(bg)}'`);
  }
  if (!isEmptyOrTransparent(bgColor)) {
    throw new Error(`No-box rule violation in ${label}: backgroundColor='${String(bgColor)}'`);
  }
  if (!isEmptyOrTransparent(bgImg)) {
    throw new Error(`No-box rule violation in ${label}: backgroundImage='${String(bgImg)}'`);
  }
  if (!isEmptyOrTransparent(backdrop)) {
    throw new Error(`No-box rule violation in ${label}: backdropFilter='${String(backdrop)}'`);
  }
  if (!isEmptyOrTransparent(boxShadow)) {
    throw new Error(`No-box rule violation in ${label}: boxShadow='${String(boxShadow)}'`);
  }
  if (!isEmptyOrTransparent(border)) {
    throw new Error(`No-box rule violation in ${label}: border='${String(border)}'`);
  }
};
