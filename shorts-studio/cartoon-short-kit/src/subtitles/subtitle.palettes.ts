import type { SubtitleThemeGenre } from "./subtitle.types";

export interface GenrePalette {
  genre: SubtitleThemeGenre;
  label: string;
  accents: readonly [string, string, string];
  accentNames: readonly [string, string, string];
  recommendedInactiveText: string;
  recommendedStroke: string;
}

/**
 * Theme-aware starting highlight color palettes per genre (bahan.md 3.8).
 * Final episode colors should still verify contrast against actual rendered frames.
 */
export const SUBTITLE_GENRE_PALETTES: Record<SubtitleThemeGenre, GenrePalette> = {
  horror: {
    genre: "horror",
    label: "Horror",
    accents: ["#E53946", "#B91C2E", "#A63A46"],
    accentNames: ["crimson", "dark red", "muted blood red"],
    recommendedInactiveText: "#F0EAE2",
    recommendedStroke: "#000000",
  },
  supernatural: {
    genre: "supernatural",
    label: "Supernatural",
    accents: ["#A855F7", "#22D3EE", "#60A5FA"],
    accentNames: ["violet", "cyan", "spectral blue"],
    recommendedInactiveText: "#EEF2FA",
    recommendedStroke: "#000000",
  },
  mystery: {
    genre: "mystery",
    label: "Mystery / Thriller",
    accents: ["#F59E0B", "#38D9F5", "#FACC15"],
    accentNames: ["amber", "cyan", "gold"],
    recommendedInactiveText: "#E8EDF3",
    recommendedStroke: "#000000",
  },
  documentary: {
    genre: "documentary",
    label: "Documentary / True Story",
    accents: ["#F6D34A", "#EAB308", "#FDE047"],
    accentNames: ["warm yellow", "editorial gold", "highlight yellow"],
    recommendedInactiveText: "#FFFFFF",
    recommendedStroke: "#000000",
  },
  fantasy: {
    genre: "fantasy",
    label: "Fantasy",
    accents: ["#2DD4BF", "#34D399", "#F5C451"],
    accentNames: ["turquoise", "emerald", "enchanted gold"],
    recommendedInactiveText: "#F5F7FA",
    recommendedStroke: "#000000",
  },
  emotional: {
    genre: "emotional",
    label: "Emotional / Dramatic",
    accents: ["#F3C167", "#F7B28B", "#F4A4B8"],
    accentNames: ["warm gold", "soft peach", "soft pink"],
    recommendedInactiveText: "#F8F3EC",
    recommendedStroke: "#000000",
  },
  action: {
    genre: "action",
    label: "Action / High Energy",
    accents: ["#FF6B1A", "#2EA8FF", "#FFE14D"],
    accentNames: ["orange", "electric blue", "volt yellow"],
    recommendedInactiveText: "#FFFFFF",
    recommendedStroke: "#000000",
  },
};

export const pickThemeHighlightColor = (
  genre: SubtitleThemeGenre,
  variantIndex: number = 0,
): string => {
  const palette = SUBTITLE_GENRE_PALETTES[genre];
  const idx = ((Math.floor(variantIndex) % palette.accents.length) + palette.accents.length) % palette.accents.length;
  return palette.accents[idx];
};

const parseHexRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace(/^#/, "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  throw new Error(`Unsupported hex color: ${hex}`);
};

const relativeLuminance = (hex: string): number => {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2.x contrast ratio between two hex colors (1..21). */
export const contrastRatio = (hexA: string, hexB: string): number => {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Deterministic linear RGB color blend for smooth highlight transitions. */
export const mixHexColors = (fromHex: string, toHex: string, t: number): string => {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHexRgb(fromHex);
  const [r2, g2, b2] = parseHexRgb(toHex);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return `rgb(${r}, ${g}, ${b})`;
};
