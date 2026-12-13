import type { SafeZoneMargins } from "../lib/clipping";

export type SubtitlePresetId =
  | "PRESET_A"
  | "PRESET_B"
  | "PRESET_C"
  | "PRESET_D"
  | "PRESET_E"
  | "PRESET_F";

export type SubtitleThemeGenre =
  | "horror"
  | "supernatural"
  | "mystery"
  | "documentary"
  | "fantasy"
  | "emotional"
  | "action";

export type SubtitlePositionMode =
  | "bottom-center"
  | "lower-middle"
  | "center"
  | "upper-middle"
  | "custom";

export type SubtitleEasingName =
  | "linear"
  | "smoothstep"
  | "easeOutQuad"
  | "easeOutCubic"
  | "easeInOutSine"
  | "easeOutBackSoft";

export type SubtitlePunctuationMode =
  | "attach"
  | "preserve_all"
  | "strip_trailing_period";

export type SubtitleTextTransform = "none" | "uppercase";

export interface SubtitleShadowSpec {
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
}

export interface SubtitlePresetDefinition {
  id: SubtitlePresetId;
  codeName: string;
  displayName: string;
  intendedUse: string;
  defaultGenre: SubtitleThemeGenre;
  /** Strictly enforced: background box/card/pill/panel/strip is forbidden. */
  background: "none";
  fontFamily: string;
  fontWeight: number;
  fontStyle?: "normal" | "italic";
  baseFontSizePx: number;
  minFontSizePx: number;
  textTransform: SubtitleTextTransform;
  inactiveTextColor: string;
  spokenTextColor: string;
  activeHighlightColor: string;
  emphasisHighlightColor?: string;
  inactiveOpacity: number;
  spokenOpacity: number;
  activeOpacity: number;
  strokeColor: string;
  strokeWidthPx: number;
  shadows: SubtitleShadowSpec[];
  activeWordScale: number;
  emphasisScaleBoost: number;
  activeWordLiftPx: number;
  wordEntrancePx: number;
  lineEntrancePx: number;
  transitionDurationFrames: number;
  lineFadeFrames: number;
  easing: SubtitleEasingName;
  lineHeight: number;
  letterSpacingEm: number;
  wordGapPx: number;
}

export interface CustomSubtitleCoordinates {
  /** Horizontal center ratio in [0..1], e.g. 0.5 = centered */
  xRatio: number;
  /** Vertical center ratio in [0..1], e.g. 0.72 = lower-middle */
  yRatio: number;
}

export interface SubtitleConfig {
  enabled: boolean;
  /** Always strictly 'none' — NO box, card, pill, panel, or strip allowed. */
  background: "none";
  preset: SubtitlePresetId;
  themeGenre?: SubtitleThemeGenre;
  themeAccentVariant: number;
  fontFamily: string;
  fontWeight: number;
  baseFontSizePx: number;
  minFontSizePx: number;
  textTransform: SubtitleTextTransform;
  activeHighlightColor: string;
  emphasisHighlightColor: string;
  inactiveTextColor: string;
  spokenTextColor: string;
  inactiveOpacity: number;
  spokenOpacity: number;
  activeOpacity: number;
  strokeColor: string;
  strokeWidthPx: number;
  shadows: SubtitleShadowSpec[];
  activeWordScale: number;
  emphasisScaleBoost: number;
  activeWordLiftPx: number;
  wordEntrancePx: number;
  lineEntrancePx: number;
  transitionDurationFrames: number;
  lineFadeFrames: number;
  easing: SubtitleEasingName;
  lineHeight: number;
  letterSpacingEm: number;
  wordGapPx: number;
  position: SubtitlePositionMode;
  customCoordinates?: CustomSubtitleCoordinates;
  safeZone: SafeZoneMargins;
  maxLines: number;
  maxCharsPerLine: number;
  pauseBreakSeconds: number;
  language: string;
  punctuationBehavior: SubtitlePunctuationMode;
  breakOnDeliveryChange: boolean;
  /** Allow deterministic per-shot position overrides keyed by frame span */
  positionOverrides?: Array<{
    startFrame: number;
    endFrame: number;
    position: SubtitlePositionMode;
    customCoordinates?: CustomSubtitleCoordinates;
  }>;
}
