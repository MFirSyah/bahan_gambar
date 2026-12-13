/**
 * Deterministic C-infinity smooth camera choreography for
 * "Roll Film Tanpa Pemilik" (Part 1, Part 2, Part 3).
 *
 * Every shot glides smoothly from frame 0 to end_frame (zero static freezes,
 * zero jittery shakes, zero abrupt velocity snaps).
 */
import { clamp01, lerp, type CameraRigPose } from "../../../lib/editorial25d";

export const smoothGlide = (u: number): number => {
  const t = clamp01(u);
  const s = t * t * (3 - 2 * t);
  return 0.25 * t + 0.75 * s;
};

interface ShotCamTrack {
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLook: [number, number, number];
  toLook: [number, number, number];
  fromFov: number;
  toFov: number;
}

const CARD_PUSH: ShotCamTrack = {
  fromPos: [-0.04, 1.82, 4.18],
  toPos: [0.04, 1.82, 3.92],
  fromLook: [0, 1.74, 0],
  toLook: [0, 1.74, 0],
  fromFov: 35,
  toFov: 33.5,
};

const CARD_ORBIT: ShotCamTrack = {
  fromPos: [-0.14, 1.85, 4.16],
  toPos: [0.14, 1.79, 3.94],
  fromLook: [0, 1.74, 0],
  toLook: [0, 1.74, 0],
  fromFov: 35,
  toFov: 33.8,
};

const CARD_LOCK_PUSH: ShotCamTrack = {
  fromPos: [0.03, 1.82, 4.14],
  toPos: [-0.03, 1.82, 3.84],
  fromLook: [0, 1.74, 0],
  toLook: [0, 1.74, 0],
  fromFov: 35,
  toFov: 33,
};

const PART1_TRACKS: Record<string, ShotCamTrack> = {
  S01: {
    fromPos: [-0.45, 2.05, 7.6],
    toPos: [0.35, 1.82, 6.1],
    fromLook: [0, 1.85, -3.5],
    toLook: [0.25, 1.78, -4.0],
    fromFov: 38,
    toFov: 35.5,
  },
  S02: {
    fromPos: [1.65, 1.35, 0.3],
    toPos: [2.25, 0.85, -1.2],
    fromLook: [2.55, 0.35, -3.1],
    toLook: [2.55, 0.18, -3.0],
    fromFov: 37,
    toFov: 33,
  },
  S03: CARD_PUSH,
  S04: {
    fromPos: [-0.85, 1.76, 3.55],
    toPos: [0.45, 1.70, 2.75],
    fromLook: [0, 1.62, -0.5],
    toLook: [0, 1.66, -0.5],
    fromFov: 36,
    toFov: 34,
  },
  S05: {
    fromPos: [0.75, 1.85, 3.8],
    toPos: [-0.55, 1.72, 2.9],
    fromLook: [0, 1.65, -1.6],
    toLook: [0, 1.60, -2.0],
    fromFov: 37,
    toFov: 34.5,
  },
  S06: {
    fromPos: [-0.85, 1.76, 3.3],
    toPos: [-1.45, 1.68, 2.1],
    fromLook: [-2.6, 1.55, -0.6],
    toLook: [-3.2, 1.50, -0.5],
    fromFov: 36,
    toFov: 33,
  },
  S07: {
    fromPos: [-0.65, 2.05, 3.45],
    toPos: [0.35, 1.85, 2.15],
    fromLook: [-0.2, 1.58, -1.8],
    toLook: [-0.1, 1.48, -2.1],
    fromFov: 38,
    toFov: 34,
  },
  S08: {
    fromPos: [0.85, 1.75, 2.65],
    toPos: [-0.35, 1.62, 1.85],
    fromLook: [0.0, 1.52, -1.4],
    toLook: [0.0, 1.48, -1.7],
    fromFov: 36,
    toFov: 33,
  },
  S09: CARD_PUSH,
  S10: {
    fromPos: [-0.75, 1.95, 5.4],
    toPos: [0.55, 1.82, 4.1],
    fromLook: [0, 1.85, -3.5],
    toLook: [0, 1.80, -4.0],
    fromFov: 38,
    toFov: 35,
  },
  S11: CARD_ORBIT,
  S12: CARD_PUSH,
  S13: {
    fromPos: [-0.92, 1.82, 2.85],
    toPos: [0.32, 1.74, 1.95],
    fromLook: [0.1, 1.58, -1.2],
    toLook: [0.0, 1.60, -1.5],
    fromFov: 36,
    toFov: 32.5,
  },
  S14: {
    fromPos: [0.22, 1.82, 2.75],
    toPos: [-0.12, 1.80, 1.75],
    fromLook: [0.0, 1.76, -0.4],
    toLook: [0.0, 1.80, -0.4],
    fromFov: 35,
    toFov: 31.5,
  },
  S15: CARD_LOCK_PUSH,
  S16: {
    fromPos: [0.45, 1.92, 2.55],
    toPos: [1.15, 2.04, 0.25],
    fromLook: [1.35, 1.98, -3.2],
    toLook: [1.45, 2.05, -3.34],
    fromFov: 36,
    toFov: 31,
  },
  S17: {
    fromPos: [-0.35, 1.76, 2.15],
    toPos: [0.25, 1.98, 3.65],
    fromLook: [0.0, 1.62, -1.4],
    toLook: [0.0, 1.65, -2.0],
    fromFov: 34,
    toFov: 38,
  },
  S18: CARD_LOCK_PUSH,
};

const PART2_TRACKS: Record<string, ShotCamTrack> = {
  S01: {
    fromPos: [-0.35, 1.86, 3.25],
    toPos: [0.25, 1.78, 2.25],
    fromLook: [0, 1.66, -1.2],
    toLook: [0, 1.68, -1.4],
    fromFov: 36,
    toFov: 33.5,
  },
  S02: {
    fromPos: [-0.75, 1.74, 2.75],
    toPos: [-1.32, 1.64, 1.80],
    fromLook: [-2.75, 1.50, -0.5],
    toLook: [-3.20, 1.48, -0.4],
    fromFov: 36,
    toFov: 33,
  },
  S03: {
    fromPos: [-0.65, 1.88, 3.15],
    toPos: [0.45, 1.82, 2.25],
    fromLook: [0, 1.52, -1.0],
    toLook: [0, 1.48, -1.2],
    fromFov: 36,
    toFov: 33.5,
  },
  S04: CARD_PUSH,
  S05: {
    fromPos: [0.65, 1.82, 2.95],
    toPos: [-0.45, 1.74, 2.05],
    fromLook: [0, 1.56, -0.9],
    toLook: [0, 1.58, -1.0],
    fromFov: 35,
    toFov: 32.5,
  },
  S06: CARD_ORBIT,
  S07: {
    fromPos: [0.55, 1.55, 2.45],
    toPos: [-0.25, 0.92, 0.85],
    fromLook: [-0.15, 0.72, -2.0],
    toLook: [-0.15, 0.48, -2.2],
    fromFov: 37,
    toFov: 32,
  },
  S08: {
    fromPos: [-0.35, 1.82, 2.85],
    toPos: [0.22, 1.78, 1.95],
    fromLook: [0, 1.70, -0.6],
    toLook: [0, 1.74, -0.6],
    fromFov: 35,
    toFov: 32,
  },
  S09: CARD_LOCK_PUSH,
  S10: {
    fromPos: [0.35, 1.82, 2.45],
    toPos: [1.45, 1.66, 1.15],
    fromLook: [2.8, 1.58, -1.2],
    toLook: [3.4, 1.55, -1.25],
    fromFov: 37,
    toFov: 33,
  },
  S11: CARD_ORBIT,
  S12: {
    fromPos: [-0.55, 1.76, 3.05],
    toPos: [0.85, 1.66, 1.85],
    fromLook: [1.5, 1.55, -1.2],
    toLook: [2.8, 1.55, -1.25],
    fromFov: 36,
    toFov: 33,
  },
  S13: {
    fromPos: [0.95, 1.72, 1.75],
    toPos: [1.75, 1.62, 0.55],
    fromLook: [3.2, 1.56, -1.25],
    toLook: [3.55, 1.55, -1.25],
    fromFov: 35,
    toFov: 31,
  },
  S14: CARD_PUSH,
  S15: {
    fromPos: [-0.45, 1.78, 2.85],
    toPos: [0.28, 1.74, 1.85],
    fromLook: [0.0, 1.66, -0.4],
    toLook: [0.0, 1.72, -0.4],
    fromFov: 35,
    toFov: 31.5,
  },
  S16: CARD_LOCK_PUSH,
};

const PART3_TRACKS: Record<string, ShotCamTrack> = {
  S01: {
    fromPos: [-0.40, 1.82, 3.15],
    toPos: [0.28, 1.76, 2.15],
    fromLook: [0, 1.68, -0.8],
    toLook: [0, 1.72, -0.8],
    fromFov: 36,
    toFov: 33,
  },
  S02: {
    fromPos: [0.72, 1.82, 2.75],
    toPos: [-0.38, 1.66, 1.85],
    fromLook: [0.0, 1.54, -1.5],
    toLook: [0.0, 1.48, -1.8],
    fromFov: 36,
    toFov: 33,
  },
  S03: CARD_PUSH,
  S04: CARD_LOCK_PUSH,
  S05: {
    fromPos: [-0.75, 1.48, 2.55],
    toPos: [0.28, 1.05, 1.45],
    fromLook: [-0.15, 0.78, -1.4],
    toLook: [-0.15, 0.65, -1.8],
    fromFov: 36,
    toFov: 33,
  },
  S06: CARD_ORBIT,
  S07: {
    fromPos: [0.55, 1.25, 1.95],
    toPos: [-0.35, 1.02, 1.05],
    fromLook: [-0.15, 0.56, -2.0],
    toLook: [-0.15, 0.48, -2.2],
    fromFov: 35,
    toFov: 31.5,
  },
  S08: {
    fromPos: [-0.65, 1.82, 2.95],
    toPos: [0.35, 1.76, 2.05],
    fromLook: [0, 1.62, -1.0],
    toLook: [0, 1.66, -1.0],
    fromFov: 36,
    toFov: 33,
  },
  S09: CARD_PUSH,
  S10: CARD_LOCK_PUSH,
  S11: {
    fromPos: [0.25, 1.80, 2.65],
    toPos: [-0.18, 1.78, 1.70],
    fromLook: [0, 1.74, -0.5],
    toLook: [0, 1.78, -0.5],
    fromFov: 35,
    toFov: 31.5,
  },
  S12: {
    fromPos: [-0.62, 1.85, 3.65],
    toPos: [0.38, 1.78, 2.55],
    fromLook: [0, 1.76, -2.5],
    toLook: [0, 1.82, -3.2],
    fromFov: 37,
    toFov: 34,
  },
  S13: {
    fromPos: [0.15, 1.82, 4.9],
    toPos: [-0.12, 1.78, 3.55],
    fromLook: [0, 1.74, -2.0],
    toLook: [0, 1.76, -2.4],
    fromFov: 37,
    toFov: 33,
  },
  S14: {
    fromPos: [-0.25, 1.78, 2.75],
    toPos: [0.18, 1.82, 1.85],
    fromLook: [0, 1.76, -0.4],
    toLook: [0, 1.80, -0.4],
    fromFov: 35,
    toFov: 32,
  },
  S15: {
    fromPos: [0.35, 1.92, 4.4],
    toPos: [-0.25, 2.15, 6.2],
    fromLook: [0, 1.78, -3.2],
    toLook: [0, 1.80, -4.0],
    fromFov: 36,
    toFov: 40,
  },
  S16: {
    fromPos: [0.0, 1.76, 1.95],
    toPos: [0.0, 2.02, 3.75],
    fromLook: [0, 1.65, -1.2],
    toLook: [0, 1.68, -1.8],
    fromFov: 34,
    toFov: 38.5,
  },
};

export function computeRollFilmCameraPose(
  partNumber: 1 | 2 | 3,
  shotId: string,
  u: number,
): CameraRigPose {
  const table =
    partNumber === 1 ? PART1_TRACKS : partNumber === 2 ? PART2_TRACKS : PART3_TRACKS;
  const tr = table[shotId] ?? table.S01;
  const g = smoothGlide(u);
  return {
    position: [
      lerp(tr.fromPos[0], tr.toPos[0], g),
      lerp(tr.fromPos[1], tr.toPos[1], g),
      lerp(tr.fromPos[2], tr.toPos[2], g),
    ],
    lookAt: [
      lerp(tr.fromLook[0], tr.toLook[0], g),
      lerp(tr.fromLook[1], tr.toLook[1], g),
      lerp(tr.fromLook[2], tr.toLook[2], g),
    ],
    fov: lerp(tr.fromFov, tr.toFov, g),
  };
}
