/**
 * Reusable Moody Editorial 2D-on-3D Visual Foundation for new episodes.
 *
 * Extracted from the approved EP001 visual baseline WITHOUT modifying EP001.
 * Episodes stay free to author custom 3D stages, props, and 2D character art
 * while sharing deterministic math, canvas texture helpers, lighting themes,
 * camera move rigs, safe EffectComposer synchronization, and no-box subtitles.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import {
  ToneMappingEffect,
  ToneMappingMode,
  type EffectComposer as EffectComposerImpl,
} from "postprocessing";
import { usePostComposerSync } from "./postSync";
import {
  getSubtitleAccentForFrame,
  getSubtitleOverridesFromTimeline,
  type EpisodeTimelineData,
} from "./timeline";
import type { WordTiming } from "./types";
import { DynamicSubtitle } from "../subtitles/DynamicSubtitle";
import type { SubtitleConfigOverrides } from "../subtitles/subtitle.config";
import type { SubtitlePresetId, SubtitleThemeGenre } from "../subtitles/subtitle.types";
import { InkPass, NOINK } from "../videos/bridge/ink";

export { NOINK };

// ---------------------------------------------------------------------------
// 1. Deterministic math & easing utilities (zero Math.random() per frame!)
// ---------------------------------------------------------------------------

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
};

export const easeOutCubic = (t: number): number => 1 - (1 - clamp01(t)) ** 3;

export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;

/** Smooth C-infinity cinematic camera glide (natural acceleration/deceleration without slamming). */
export const smoothGlide = (u: number): number => {
  const t = clamp01(u);
  return 0.38 * t + 0.62 * easeInOutSine(t);
};

/** Deterministic pseudo-random helper in `[0, 1)`. */
export const hash2 = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

/** Subtle deterministic electrical flicker without strobing. */
export const deterministicFlicker = (
  sec: number,
  dips: ReadonlyArray<{ start: number; end: number; depth: number }> = [],
): number => {
  let f = 0.96 + 0.025 * Math.sin(sec * 2.7) + 0.015 * Math.sin(sec * 7.3 + 1.4);
  for (const d of dips) {
    if (sec > d.start && sec < d.end) {
      f -= d.depth * Math.sin(((sec - d.start) / Math.max(1e-4, d.end - d.start)) * Math.PI);
    }
  }
  return Math.max(0.25, f);
};

// ---------------------------------------------------------------------------
// 2. Shared Living History & Legacy Editorial lighting theme palettes
// ---------------------------------------------------------------------------

export type EditorialThemeId =
  | "golden_heritage"
  | "warm_courtyard"
  | "misty_ruins"
  | "coastal_voyage"
  | "sunset_citadel"
  | "archive_excavation"
  | "amber_hall"
  | "cyan_room"
  | "crimson_twist"
  | "dim_slate"
  | "folklore_amber"
  | "doc_neutral";

export interface EditorialLightingTheme {
  bg: string;
  fog: string;
  ambient: string;
  ambientIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  ink: string;
  subtitleAccent: string;
}

export const EDITORIAL_THEMES: Record<EditorialThemeId, EditorialLightingTheme> = {
  // --- Active Living History — Animated Worlds natural-cinematic palettes ---
  golden_heritage: {
    bg: "#5A7FA3",
    fog: "#D0B48A",
    ambient: "#8CA3B5",
    ambientIntensity: 1.05,
    keyColor: "#FFE2A8",
    keyIntensity: 2.35,
    rimColor: "#8DB6DC",
    rimIntensity: 0.72,
    ink: "#261E18",
    subtitleAccent: "#F6D34A",
  },
  warm_courtyard: {
    bg: "#6489A8",
    fog: "#D4BE9B",
    ambient: "#93A7B5",
    ambientIntensity: 1.1,
    keyColor: "#FFF0CC",
    keyIntensity: 2.25,
    rimColor: "#9FC4DF",
    rimIntensity: 0.68,
    ink: "#29221C",
    subtitleAccent: "#F6D34A",
  },
  misty_ruins: {
    bg: "#4A616E",
    fog: "#84989E",
    ambient: "#829BA2",
    ambientIntensity: 0.96,
    keyColor: "#EED5A4",
    keyIntensity: 1.95,
    rimColor: "#9EC2CC",
    rimIntensity: 0.78,
    ink: "#1E262A",
    subtitleAccent: "#F3C167",
  },
  coastal_voyage: {
    bg: "#4B7699",
    fog: "#A9BDC8",
    ambient: "#89A9BE",
    ambientIntensity: 1.02,
    keyColor: "#FFE6B8",
    keyIntensity: 2.2,
    rimColor: "#88C0DD",
    rimIntensity: 0.75,
    ink: "#1D2834",
    subtitleAccent: "#F6D34A",
  },
  sunset_citadel: {
    bg: "#4E3E4E",
    fog: "#BA7F59",
    ambient: "#896F74",
    ambientIntensity: 0.9,
    keyColor: "#FFAD60",
    keyIntensity: 2.35,
    rimColor: "#8EA6C9",
    rimIntensity: 0.85,
    ink: "#221614",
    subtitleAccent: "#FACC15",
  },
  archive_excavation: {
    bg: "#2D3844",
    fog: "#55606C",
    ambient: "#929BA3",
    ambientIntensity: 0.96,
    keyColor: "#F2E4C8",
    keyIntensity: 2.05,
    rimColor: "#D6B06C",
    rimIntensity: 0.72,
    ink: "#1A1E24",
    subtitleAccent: "#F6D34A",
  },
  // --- Preserved legacy Moody Editorial palettes (for existing batches) ---
  amber_hall: {
    bg: "#101826",
    fog: "#182235",
    ambient: "#4E6382",
    ambientIntensity: 0.72,
    keyColor: "#F5B567",
    keyIntensity: 2.1,
    rimColor: "#6EAED1",
    rimIntensity: 0.85,
    ink: "#10121B",
    subtitleAccent: "#F5CB4C",
  },
  cyan_room: {
    bg: "#0B1520",
    fog: "#132230",
    ambient: "#456478",
    ambientIntensity: 0.65,
    keyColor: "#66E3FF",
    keyIntensity: 1.9,
    rimColor: "#A5EEFF",
    rimIntensity: 0.95,
    ink: "#090E16",
    subtitleAccent: "#66E3FF",
  },
  crimson_twist: {
    bg: "#130E16",
    fog: "#211520",
    ambient: "#5C4250",
    ambientIntensity: 0.62,
    keyColor: "#FF5765",
    keyIntensity: 2.2,
    rimColor: "#FF929B",
    rimIntensity: 1.0,
    ink: "#0E0910",
    subtitleAccent: "#FF5765",
  },
  dim_slate: {
    bg: "#0F1622",
    fog: "#192334",
    ambient: "#556880",
    ambientIntensity: 0.7,
    keyColor: "#C8D8EC",
    keyIntensity: 1.6,
    rimColor: "#8BA8C7",
    rimIntensity: 0.75,
    ink: "#0D111A",
    subtitleAccent: "#E3B34C",
  },
  folklore_amber: {
    bg: "#121318",
    fog: "#221E26",
    ambient: "#5C5466",
    ambientIntensity: 0.68,
    keyColor: "#E5A448",
    keyIntensity: 2.0,
    rimColor: "#9B7CC8",
    rimIntensity: 0.85,
    ink: "#100E14",
    subtitleAccent: "#E5B454",
  },
  doc_neutral: {
    bg: "#13171E",
    fog: "#1E242E",
    ambient: "#687482",
    ambientIntensity: 0.78,
    keyColor: "#E8E2D4",
    keyIntensity: 1.85,
    rimColor: "#D9B85B",
    rimIntensity: 0.7,
    ink: "#111318",
    subtitleAccent: "#F2C94C",
  },
};

export function resolveEditorialTheme(lightingPreset: string): EditorialLightingTheme {
  const key = (lightingPreset || "").toLowerCase();
  if (key.includes("golden") || key.includes("heritage") || key.includes("temple")) {
    return EDITORIAL_THEMES.golden_heritage;
  }
  if (key.includes("courtyard") || key.includes("market") || key.includes("village")) {
    return EDITORIAL_THEMES.warm_courtyard;
  }
  if (key.includes("ruin") || key.includes("misty") || key.includes("jungle")) {
    return EDITORIAL_THEMES.misty_ruins;
  }
  if (key.includes("coastal") || key.includes("voyage") || key.includes("harbor")) {
    return EDITORIAL_THEMES.coastal_voyage;
  }
  if (key.includes("sunset") || key.includes("citadel") || key.includes("dusk")) {
    return EDITORIAL_THEMES.sunset_citadel;
  }
  if (key.includes("excavation") || key.includes("artifact") || key.includes("revisited")) {
    return EDITORIAL_THEMES.archive_excavation;
  }
  if (key.includes("crimson") || key.includes("alarm") || key.includes("twist")) {
    return EDITORIAL_THEMES.crimson_twist;
  }
  if (key.includes("cyan") || key.includes("cold") || key.includes("phone")) {
    return EDITORIAL_THEMES.cyan_room;
  }
  if (key.includes("folklore") || key.includes("violet") || key.includes("mist")) {
    return EDITORIAL_THEMES.folklore_amber;
  }
  if (key.includes("doc") || key.includes("archive") || key.includes("neutral")) {
    return EDITORIAL_THEMES.doc_neutral;
  }
  if (key.includes("amber") || key.includes("warm") || key.includes("brass")) {
    return EDITORIAL_THEMES.amber_hall;
  }
  return EDITORIAL_THEMES.dim_slate;
}

// ---------------------------------------------------------------------------
// 3. Deterministic 2D Canvas -> Three.js Texture utilities
// ---------------------------------------------------------------------------

export const createCanvas2D = (
  w: number,
  h: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
};

export const finalizeCanvasTexture = (
  c: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  wrap = false,
): THREE.CanvasTexture => {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
};

export const createDynamicCanvasTexture = (w: number, h: number) => {
  const [canvas, ctx] = createCanvas2D(w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
};

export const makeRadialGlowTexture = (innerRgba: string, size = 256): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(size, size);
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 1, r, r, r);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return finalizeCanvasTexture(c);
};

export const makeLightBeamTexture = (colorRgba: string, w = 256, h = 512): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, colorRgba);
  grad.addColorStop(0.65, colorRgba.replace(/[\d.]+\)$/, "0.08)"));
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w * 0.34, 0);
  g.lineTo(w * 0.66, 0);
  g.lineTo(w * 0.96, h);
  g.lineTo(w * 0.04, h);
  g.closePath();
  g.fill();
  return finalizeCanvasTexture(c);
};

export const makeImpactRingTexture = (strokeColor = "#F5CB4C", size = 256): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(size, size);
  const r = size * 0.5;
  g.strokeStyle = strokeColor;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(r, r, r * 0.82, 0, Math.PI * 2);
  g.stroke();
  return finalizeCanvasTexture(c);
};

export const makePlasterWallTexture = (options?: {
  topColor?: string;
  midColor?: string;
  bottomColor?: string;
  dadoColor?: string;
  repeatX?: number;
  seedOffset?: number;
}): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const seed = options?.seedOffset ?? 0;
  const [c, g] = createCanvas2D(W, H);
  const upperGrad = g.createLinearGradient(0, 0, 0, H * 0.64);
  upperGrad.addColorStop(0, options?.topColor ?? "#1E2A3D");
  upperGrad.addColorStop(0.45, options?.midColor ?? "#2C3C54");
  upperGrad.addColorStop(1, options?.bottomColor ?? "#243146");
  g.fillStyle = upperGrad;
  g.fillRect(0, 0, W, H * 0.64);

  g.fillStyle = options?.dadoColor ?? "#18202E";
  g.fillRect(0, H * 0.64, W, H * 0.36);

  for (let i = 0; i < 36; i++) {
    const bx = hash2(i + seed, 1.3) * W;
    const by = hash2(i + seed, 2.7) * H * 0.62;
    const br = 22 + hash2(i + seed, 4.1) * 72;
    const dark = hash2(i + seed, 5.9) > 0.45;
    const rg = g.createRadialGradient(bx, by, 2, bx, by, br);
    rg.addColorStop(0, dark ? "rgba(12, 18, 28, 0.24)" : "rgba(76, 98, 128, 0.14)");
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = rg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  return finalizeCanvasTexture(c, options?.repeatX ?? 2, 1, true);
};

/** Organic carved stone / temple masonry texture (lightweight procedural Canvas2D for RX 570). */
export const makeCarvedStoneTexture = (options?: {
  baseColor?: string;
  mortarColor?: string;
  mossColor?: string;
  repeatX?: number;
  repeatY?: number;
  seedOffset?: number;
}): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const seed = options?.seedOffset ?? 11;
  const [c, g] = createCanvas2D(W, H);
  g.fillStyle = options?.mortarColor ?? "#3E342B";
  g.fillRect(0, 0, W, H);

  const rows = 8;
  const cols = 4;
  const rh = H / rows;
  const cw = W / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const h1 = hash2(r + seed, k * 1.7 + 0.3);
      const h2 = hash2(r * 2.3 + seed, k + 4.1);
      const x = k * cw + off + 3;
      const y = r * rh + 3;
      const bw = cw - 6;
      const bh = rh - 6;
      const lum = Math.round((h1 - 0.5) * 26);
      g.fillStyle = options?.baseColor ?? `rgb(${152 + lum}, ${134 + lum}, ${108 + lum})`;
      g.fillRect(x, y, bw, bh);
      // Warm sunlit top bevel + cool shaded bottom edge
      g.fillStyle = "rgba(255, 240, 206, 0.22)";
      g.fillRect(x, y, bw, 5);
      g.fillStyle = "rgba(38, 30, 24, 0.24)";
      g.fillRect(x, y + bh - 5, bw, 5);
      // Occasional subtle moss or weathered mineral patina
      if (h2 > 0.76) {
        g.fillStyle = options?.mossColor ?? "rgba(77, 99, 64, 0.28)";
        g.beginPath();
        g.ellipse(x + bw * (0.25 + 0.5 * h1), y + bh * 0.78, bw * 0.24, bh * 0.18, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  return finalizeCanvasTexture(c, options?.repeatX ?? 2, options?.repeatY ?? 2, true);
};

/** Organic weathered timber plank texture for historical docks, stalls, and vessels. */
export const makeWeatheredWoodTexture = (options?: {
  baseColor?: string;
  grainColor?: string;
  seamColor?: string;
  repeatX?: number;
  repeatY?: number;
}): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = createCanvas2D(W, H);
  g.fillStyle = options?.baseColor ?? "#7B563A";
  g.fillRect(0, 0, W, H);
  const planks = 6;
  const ph = H / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const tone = Math.round((hash2(p, 3.1) - 0.5) * 22);
    g.fillStyle = `rgb(${118 + tone}, ${82 + Math.round(tone * 0.7)}, ${54 + Math.round(tone * 0.5)})`;
    g.fillRect(0, y + 2, W, ph - 4);
    g.strokeStyle = options?.grainColor ?? "rgba(56, 36, 22, 0.24)";
    g.lineWidth = 2;
    for (let s = 0; s < 5; s++) {
      const gy = y + 8 + s * ((ph - 16) / 4);
      g.beginPath();
      g.moveTo(0, gy);
      g.bezierCurveTo(W * 0.33, gy + (hash2(p, s) - 0.5) * 8, W * 0.66, gy - (hash2(p, s + 9) - 0.5) * 8, W, gy);
      g.stroke();
    }
    g.fillStyle = options?.seamColor ?? "#3A271B";
    g.fillRect(0, y, W, 3);
  }
  return finalizeCanvasTexture(c, options?.repeatX ?? 2, options?.repeatY ?? 2, true);
};

/** Smooth natural sky backdrop gradient texture (NOINK layer). */
export const makeNaturalSkyGradientTexture = (
  topHex = "#48719C",
  midHex = "#95B4C9",
  horizonHex = "#F0CFA0",
): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(256, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.48, midHex);
  grad.addColorStop(0.82, horizonHex);
  grad.addColorStop(1.0, horizonHex);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 512);
  return finalizeCanvasTexture(c);
};

// ---------------------------------------------------------------------------
// 4. Deterministic camera rig transform helper
// ---------------------------------------------------------------------------

export interface CameraRigPose {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
}

export interface DynamicCameraOptions {
  speed?: number;
  intensity?: number;
  impactHit?: number;
  triggerProgress01?: number;
}

/** Dramatic power-4 ease-out for rapid dolly-in & whip-pan arrival settle. */
export const easeOutQuart = (t: number): number => 1 - (1 - clamp01(t)) ** 4;

/** Speed-ramp curve: slow suspense glide up to `pivot`, then rapid cinematic surge. */
export const easeSpeedRamp = (t: number, pivot = 0.55): number => {
  const x = clamp01(t);
  if (x <= pivot) {
    return 0.22 * (x / Math.max(0.05, pivot));
  }
  const tail = (x - pivot) / Math.max(0.05, 1 - pivot);
  return 0.22 + 0.78 * easeOutCubic(tail);
};

export function computeCameraRigTransform(
  cameraMove: string,
  progress01: number,
  sec: number,
  base: CameraRigPose = { position: [0, 1.65, 5.2], lookAt: [0, 1.45, 0] },
  options?: DynamicCameraOptions,
): CameraRigPose {
  const p = clamp01(progress01);
  const u = easeInOutSine(p);
  const uFast = easeOutQuart(p);
  const uRamp = easeSpeedRamp(p, options?.triggerProgress01 ?? 0.52);
  const spd = Math.max(0.4, Math.min(2.4, options?.speed ?? 1.0));
  const amp = Math.max(0.3, Math.min(2.2, options?.intensity ?? 1.0));
  const hit = options?.impactHit ?? 0;
  const [bx, by, bz] = base.position;
  const [lx, ly, lz] = base.lookAt;
  const mv = (cameraMove || "slow_push_in").toLowerCase();
  const baseFov = base.fov ?? 36;

  if (mv.includes("locked") || mv.includes("suspense_hold")) {
    return {
      position: [bx + hit * 0.02, by, bz],
      lookAt: [lx, ly, lz],
      fov: baseFov,
    };
  }
  if (mv.includes("fast_push") || mv.includes("rapid_dolly")) {
    return {
      position: [bx + hit * 0.035, by + lerp(0.08, -0.04, uFast) * amp, bz - lerp(0, 1.95 * spd * amp, uFast)],
      lookAt: [lx, ly, lz],
      fov: lerp(baseFov + 3, baseFov - 2, uFast),
    };
  }
  if (mv.includes("speed_ramp")) {
    return {
      position: [bx + hit * 0.04, by + lerp(0.05, -0.05, uRamp) * amp, bz - lerp(0, 2.1 * spd * amp, uRamp)],
      lookAt: [lx, ly, lz],
      fov: lerp(baseFov + 2, baseFov - 3, uRamp),
    };
  }
  if (mv.includes("whip_pan_left")) {
    const sweep = easeOutQuart(p);
    return {
      position: [bx + lerp(1.15 * amp, -0.25 * amp, sweep) + hit * 0.03, by, bz - lerp(0, 0.55 * amp, u)],
      lookAt: [lx + lerp(2.1 * amp, 0.0, sweep), ly, lz],
      fov: lerp(baseFov + 4, baseFov, sweep),
    };
  }
  if (mv.includes("whip_pan_right") || mv.includes("whip_pan")) {
    const sweep = easeOutQuart(p);
    return {
      position: [bx + lerp(-1.15 * amp, 0.25 * amp, sweep) + hit * 0.03, by, bz - lerp(0, 0.55 * amp, u)],
      lookAt: [lx + lerp(-2.1 * amp, 0.0, sweep), ly, lz],
      fov: lerp(baseFov + 4, baseFov, sweep),
    };
  }
  if (mv.includes("fast_tracking") || mv.includes("tracking_right")) {
    return {
      position: [bx + lerp(-1.25, 1.25, p) * spd * amp, by + Math.sin(sec * 2.2) * 0.035, bz - lerp(0, 0.45 * amp, u)],
      lookAt: [lx + lerp(-0.95, 0.95, p) * spd * amp, ly, lz],
      fov: baseFov + 1,
    };
  }
  if (mv.includes("tracking_left")) {
    return {
      position: [bx + lerp(1.25, -1.25, p) * spd * amp, by + Math.sin(sec * 2.2) * 0.035, bz - lerp(0, 0.45 * amp, u)],
      lookAt: [lx + lerp(0.95, -0.95, p) * spd * amp, ly, lz],
      fov: baseFov + 1,
    };
  }
  if (mv.includes("dolly_out") || mv.includes("pull_out")) {
    return {
      position: [bx + hit * 0.02, by + lerp(-0.1, 0.42 * amp, uFast), bz + lerp(0, 1.85 * spd * amp, uFast)],
      lookAt: [lx, ly + lerp(-0.08, 0.15 * amp, uFast), lz],
      fov: lerp(baseFov - 2, baseFov + 4, uFast),
    };
  }
  if (mv.includes("dynamic_tilt_up") || mv.includes("tilt_up")) {
    return {
      position: [bx, by - 0.55 * amp + lerp(0, 0.45 * amp, uFast), bz - lerp(0, 0.85 * spd * amp, uFast)],
      lookAt: [lx, ly - 0.85 * amp + lerp(0, 1.55 * amp, uFast), lz],
      fov: lerp(baseFov + 2, baseFov, uFast),
    };
  }
  if (mv.includes("dynamic_tilt_down") || mv.includes("tilt_down")) {
    return {
      position: [bx, by + 0.65 * amp - lerp(0, 0.45 * amp, uFast), bz - lerp(0, 0.75 * spd * amp, uFast)],
      lookAt: [lx, ly + 0.75 * amp - lerp(0, 1.45 * amp, uFast), lz],
      fov: baseFov,
    };
  }
  if (mv.includes("controlled_orbit") || mv.includes("orbit") || mv.includes("drift")) {
    const angle = lerp(-0.34 * amp, 0.34 * amp, u) * spd;
    const dx = bx - lx;
    const dz = bz - lz;
    const rad = Math.hypot(dx, dz) || 5.0;
    const baseAng = Math.atan2(dx, dz);
    const a = baseAng + angle;
    return {
      position: [lx + Math.sin(a) * rad, by + Math.sin(u * Math.PI) * 0.16 * amp, lz + Math.cos(a) * rad - lerp(0, 0.45 * amp, u)],
      lookAt: [lx, ly, lz],
      fov: baseFov,
    };
  }
  if (mv.includes("parallax") || mv.includes("foreground_to_background")) {
    return {
      position: [bx + lerp(-0.95, 0.95, u) * amp, by + lerp(-0.18, 0.24, u) * amp, bz - lerp(0, 1.25 * spd * amp, u)],
      lookAt: [lx + lerp(0.18, -0.18, u) * amp, ly + lerp(-0.08, 0.12, u) * amp, lz],
      fov: baseFov,
    };
  }
  if (mv.includes("rack_focus")) {
    return {
      position: [bx + lerp(-0.32, 0.32, uFast) * amp, by + lerp(0.06, -0.06, uFast) * amp, bz - lerp(0, 1.15 * amp, uFast)],
      lookAt: [lx + lerp(-0.28, 0.28, uFast) * amp, ly, lz],
      fov: lerp(baseFov + 3, baseFov - 4, uFast),
    };
  }
  if (mv.includes("match_cut")) {
    return {
      position: [bx, by, bz - lerp(0.35, 1.45 * spd * amp, p)],
      lookAt: [lx, ly, lz],
      fov: lerp(baseFov + 1, baseFov - 1, p),
    };
  }
  if (mv.includes("tight") || mv.includes("oppressive") || mv.includes("macro")) {
    return {
      position: [bx + hit * 0.025, by, bz - lerp(0, 1.35 * spd * amp, uFast)],
      lookAt: [lx, ly, lz],
      fov: lerp(baseFov, baseFov - 2, uFast),
    };
  }
  // Default: slow_push_in
  return {
    position: [bx + hit * 0.02, by, bz - lerp(0, 0.65 * amp, u)],
    lookAt: [lx, ly, lz],
    fov: baseFov,
  };
}

// ---------------------------------------------------------------------------
// 5. Synchronous CameraSync & Post-processing stack (usePostComposerSync + InkPass + ToneMapping)
// ---------------------------------------------------------------------------

/**
 * Applies camera pose, FOV, background, and fog SYNCHRONOUSLY during render and in
 * useLayoutEffect BEFORE <EditorialPostStack> advances the composer.
 * Eliminates 1–2 frame cut-lag ping-pong on concurrency >= 2.
 */
export const EditorialCameraSync: React.FC<{
  pose: CameraRigPose;
  bgHex: string;
  fogHex: string;
  fogDensity?: number;
}> = ({ pose, bgHex, fogHex, fogDensity = 0.032 }) => {
  const { camera, scene } = useThree();

  const applyNow = () => {
    if (!(scene.background instanceof THREE.Color)) {
      scene.background = new THREE.Color(bgHex);
    } else {
      scene.background.set(bgHex);
    }
    if (!(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    } else {
      scene.fog.color.set(fogHex);
      scene.fog.density = fogDensity;
    }
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.lookAt(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
    if (camera instanceof THREE.PerspectiveCamera && typeof pose.fov === "number") {
      if (Math.abs(camera.fov - pose.fov) > 1e-4) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
    }
    camera.updateMatrixWorld(true);
  };

  applyNow();

  useLayoutEffect(() => {
    applyNow();
  });

  return null;
};

export interface EditorialPostStackProps {
  enableInkPass?: boolean;
  inkColor?: string;
  inkStrength?: number;
  widthNear?: number;
  widthFar?: number;
  multisampling?: number;
}

export const EditorialPostStack: React.FC<EditorialPostStackProps> = ({
  enableInkPass = true,
  inkColor = "#0A0E17",
  inkStrength = 0.58,
  widthNear = 2.3,
  widthFar = 1.0,
  multisampling = 4,
}) => {
  const { scene, camera } = useThree();
  const composerRef = useRef<EffectComposerImpl | null>(null);
  const inkPass = useMemo(
    () =>
      enableInkPass
        ? new InkPass(scene, camera as THREE.PerspectiveCamera, {
            color: inkColor,
            strength: inkStrength,
            widthNear,
            widthFar,
          })
        : null,
    [enableInkPass, scene, camera, inkColor, inkStrength, widthNear, widthFar],
  );
  const toneEffect = useMemo(
    () => new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    [],
  );
  usePostComposerSync(composerRef, enableInkPass ? 3 : 2);

  return (
    <EffectComposer ref={composerRef} multisampling={multisampling}>
      {inkPass ? <primitive object={inkPass} dispose={null} /> : <></>}
      <primitive object={toneEffect} dispose={null} />
    </EffectComposer>
  );
};

// ---------------------------------------------------------------------------
// 6. Standard Episode Props & Shell (<ThreeCanvas> + <Audio> + no-box <DynamicSubtitle>)
// ---------------------------------------------------------------------------

export interface StandardEpisodeProps {
  audioFile?: string;
  subtitleEnabled?: boolean;
  subtitlePreset?: SubtitlePresetId;
  themeGenre?: SubtitleThemeGenre;
  showSafeZoneGuides?: boolean;
  muteAudio?: boolean;
}

export interface MoodyEpisodeShellProps extends StandardEpisodeProps {
  words: readonly WordTiming[];
  timeline?: EpisodeTimelineData;
  backgroundHex?: string;
  subtitleConfigOverrides?: SubtitleConfigOverrides;
  cameraFov?: number;
  /** Optional 2D Remotion overlay rendered above the 3D scene and strictly below subtitles (e.g. POV mask, HUD, archival plate). */
  underSubtitleOverlay?: React.ReactNode;
  children: React.ReactNode;
}

export const MoodyEpisodeShell: React.FC<MoodyEpisodeShellProps> = ({
  words,
  timeline,
  audioFile,
  subtitleEnabled = true,
  subtitlePreset = "PRESET_A",
  themeGenre = "horror",
  showSafeZoneGuides = false,
  muteAudio = false,
  backgroundHex = "#0F1622",
  subtitleConfigOverrides,
  cameraFov = 36,
  underSubtitleOverlay,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const positionOverrides = useMemo(
    () => (timeline ? getSubtitleOverridesFromTimeline(timeline) : undefined),
    [timeline],
  );
  const activeAccent = timeline ? getSubtitleAccentForFrame(timeline, frame) : undefined;

  const subCfg: SubtitleConfigOverrides = useMemo(
    () => ({
      enabled: subtitleEnabled,
      preset: subtitlePreset,
      themeGenre,
      position: "lower-middle",
      positionOverrides,
      ...(activeAccent ? { activeHighlightColor: activeAccent } : {}),
      ...subtitleConfigOverrides,
    }),
    [
      subtitleEnabled,
      subtitlePreset,
      themeGenre,
      positionOverrides,
      activeAccent,
      subtitleConfigOverrides,
    ],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: backgroundHex }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: cameraFov, near: 0.1, far: 120, position: [0, 1.65, 5.2] }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
      >
        {children}
      </ThreeCanvas>

      {audioFile && !muteAudio ? <Audio src={staticFile(audioFile)} /> : null}

      {underSubtitleOverlay ?? null}

      <DynamicSubtitle
        words={words}
        config={subCfg}
        showSafeZoneGuides={showSafeZoneGuides}
      />
    </AbsoluteFill>
  );
};
