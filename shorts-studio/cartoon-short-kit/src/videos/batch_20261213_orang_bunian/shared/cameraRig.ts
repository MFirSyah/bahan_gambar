/**
 * Deterministic C-infinity smooth camera choreography for
 * "Legenda Orang Bunian: Kampung di Balik Kabut" (Part 1 & Part 2).
 *
 * Every shot glides smoothly from frame 0 to end_frame (zero static freezes,
 * zero jittery shakes, zero abrupt 1-frame velocity snaps).
 */
import { clamp01, lerp, type CameraRigPose } from "../../../lib/editorial25d";

export const smoothGlide = (u: number): number => {
  const t = clamp01(u);
  const s = t * t * (3 - 2 * t);
  return 0.25 * t + 0.75 * s;
};

export const easeInOutQuad = (u: number): number => {
  const t = clamp01(u);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

interface ShotCamTrack {
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLook: [number, number, number];
  toLook: [number, number, number];
  fromFov: number;
  toFov: number;
}

const CARD_TRACK_PUSH: ShotCamTrack = {
  fromPos: [-0.05, 1.72, 3.98],
  toPos: [0.05, 1.72, 3.68],
  fromLook: [0, 1.72, 0],
  toLook: [0, 1.72, 0],
  fromFov: 35,
  toFov: 33,
};

const CARD_TRACK_ORBIT: ShotCamTrack = {
  fromPos: [-0.18, 1.75, 3.96],
  toPos: [0.18, 1.69, 3.70],
  fromLook: [0, 1.72, 0],
  toLook: [0, 1.72, 0],
  fromFov: 35,
  toFov: 33.5,
};

const PART1_TRACKS: Record<string, ShotCamTrack> = {
  S01: {
    fromPos: [-0.25, 2.25, 8.2],
    toPos: [0.20, 1.85, 6.2],
    fromLook: [0, 1.7, -1.5],
    toLook: [0, 1.6, -2.5],
    fromFov: 38,
    toFov: 35,
  },
  S02: CARD_TRACK_PUSH,
  S03: {
    fromPos: [-0.95, 1.72, 5.4],
    toPos: [0.55, 1.66, 4.4],
    fromLook: [0.1, 1.55, -0.4],
    toLook: [0.25, 1.58, -1.2],
    fromFov: 36,
    toFov: 34,
  },
  S04: CARD_TRACK_ORBIT,
  S05: {
    fromPos: [0.0, 2.05, 5.6],
    toPos: [0.0, 2.25, 7.6],
    fromLook: [0, 1.85, -3.5],
    toLook: [0, 1.95, -4.5],
    fromFov: 35,
    toFov: 39,
  },
  S06: {
    fromPos: [-1.1, 1.65, 5.1],
    toPos: [0.95, 1.68, 4.7],
    fromLook: [-0.45, 1.48, 0.2],
    toLook: [0.55, 1.48, 0.2],
    fromFov: 36,
    toFov: 35,
  },
  S07: {
    fromPos: [-1.4, 3.65, 7.2],
    toPos: [1.1, 3.15, 6.4],
    fromLook: [0, 1.25, -0.8],
    toLook: [0.15, 1.35, -1.2],
    fromFov: 40,
    toFov: 38,
  },
  S08: {
    fromPos: [0.15, 1.15, 4.4],
    toPos: [-0.15, 1.55, 3.8],
    fromLook: [0, 1.35, -1.0],
    toLook: [0, 2.95, -2.5],
    fromFov: 39,
    toFov: 37,
  },
  S09: {
    fromPos: [0.05, 1.72, 3.98],
    toPos: [-0.04, 1.72, 3.66],
    fromLook: [0, 1.72, 0],
    toLook: [0, 1.72, 0],
    fromFov: 35,
    toFov: 33,
  },
  S10: {
    fromPos: [0.35, 1.78, 4.1],
    toPos: [-0.25, 1.74, 3.25],
    fromLook: [0, 1.72, 0.1],
    toLook: [0, 1.74, 0.1],
    fromFov: 35,
    toFov: 32,
  },
  S11: {
    fromPos: [-0.75, 1.80, 4.4],
    toPos: [0.45, 1.76, 3.6],
    fromLook: [0.25, 1.65, -2.0],
    toLook: [0.10, 1.65, -3.2],
    fromFov: 36,
    toFov: 34,
  },
  S12: {
    fromPos: [0.0, 2.2, 6.2],
    toPos: [0.35, 2.85, 8.8],
    fromLook: [0, 1.65, -4.0],
    toLook: [0, 1.75, -5.5],
    fromFov: 36,
    toFov: 41,
  },
  S13: CARD_TRACK_ORBIT,
  S14: {
    fromPos: [-1.45, 2.0, 7.2],
    toPos: [0.25, 1.85, 5.6],
    fromLook: [-1.8, 1.55, -2.5],
    toLook: [0.0, 1.65, -3.5],
    fromFov: 40,
    toFov: 36,
  },
  S15: {
    fromPos: [0.0, 2.25, 7.6],
    toPos: [0.0, 1.95, 5.2],
    fromLook: [0, 2.05, -3.2],
    toLook: [0, 2.1, -3.5],
    fromFov: 39,
    toFov: 35,
  },
  S16: {
    fromPos: [-0.35, 1.78, 4.6],
    toPos: [0.25, 1.72, 3.6],
    fromLook: [0, 1.65, 0.0],
    toLook: [0, 1.68, 0.0],
    fromFov: 35,
    toFov: 33,
  },
  S17: {
    fromPos: [-1.05, 1.92, 5.3],
    toPos: [0.85, 1.82, 4.5],
    fromLook: [0, 1.38, -0.3],
    toLook: [0, 1.38, -0.3],
    fromFov: 37,
    toFov: 35,
  },
  S18: CARD_TRACK_ORBIT,
  S19: {
    fromPos: [-0.55, 1.82, 4.4],
    toPos: [0.25, 1.74, 3.45],
    fromLook: [0.1, 1.42, -0.4],
    toLook: [0.0, 1.50, -0.8],
    fromFov: 35,
    toFov: 32,
  },
  S20: {
    fromPos: [0.12, 1.76, 4.45],
    toPos: [-0.04, 1.82, 2.92],
    fromLook: [0, 1.72, 0.0],
    toLook: [0, 1.84, 0.0],
    fromFov: 35,
    toFov: 30.5,
  },
};

const PART2_TRACKS: Record<string, ShotCamTrack> = {
  S01: {
    fromPos: [-0.32, 1.88, 5.1],
    toPos: [0.28, 1.76, 4.15],
    fromLook: [0, 1.48, -0.2],
    toLook: [0, 1.54, -0.2],
    fromFov: 36,
    toFov: 34,
  },
  S02: CARD_TRACK_PUSH,
  S03: {
    fromPos: [-0.28, 1.82, 4.25],
    toPos: [0.22, 1.82, 3.45],
    fromLook: [0, 1.78, 0.0],
    toLook: [0, 1.82, 0.0],
    fromFov: 35,
    toFov: 32.5,
  },
  S04: {
    fromPos: [0.16, 1.82, 3.85],
    toPos: [-0.06, 1.88, 2.72],
    fromLook: [0, 1.82, 0.0],
    toLook: [0, 1.89, 0.0],
    fromFov: 34,
    toFov: 29.5,
  },
  S05: {
    fromPos: [-0.04, 1.72, 3.98],
    toPos: [0.04, 1.74, 3.66],
    fromLook: [0, 1.72, 0],
    toLook: [0, 1.74, 0],
    fromFov: 35,
    toFov: 33,
  },
  S06: CARD_TRACK_ORBIT,
  S07: {
    fromPos: [1.05, 1.85, 5.15],
    toPos: [-0.95, 1.72, 4.55],
    fromLook: [0.25, 1.45, -0.2],
    toLook: [-0.35, 1.38, -0.2],
    fromFov: 37,
    toFov: 35,
  },
  S08: {
    fromPos: [0.0, 1.35, 3.9],
    toPos: [0.25, 1.75, 5.65],
    fromLook: [0, 1.95, -0.5],
    toLook: [0, 1.85, -0.8],
    fromFov: 35,
    toFov: 39,
  },
  S09: {
    fromPos: [-0.35, 2.15, 7.2],
    toPos: [0.35, 1.90, 5.2],
    fromLook: [0, 1.55, -2.5],
    toLook: [0, 1.55, -3.5],
    fromFov: 38,
    toFov: 35,
  },
  S10: {
    fromPos: [-0.95, 1.78, 4.35],
    toPos: [0.95, 1.72, 3.75],
    fromLook: [0, 1.66, 0.0],
    toLook: [0, 1.66, 0.0],
    fromFov: 36,
    toFov: 34,
  },
  S11: CARD_TRACK_PUSH,
  S12: {
    fromPos: [-1.0, 1.82, 5.5],
    toPos: [0.95, 1.74, 4.55],
    fromLook: [0, 1.55, -0.5],
    toLook: [0, 1.55, -0.5],
    fromFov: 37,
    toFov: 35,
  },
  S13: {
    fromPos: [-1.35, 2.05, 6.8],
    toPos: [0.25, 1.92, 5.1],
    fromLook: [-1.4, 1.65, -2.8],
    toLook: [0.0, 1.65, -3.5],
    fromFov: 39,
    toFov: 35,
  },
  S14: {
    fromPos: [-1.25, 1.68, 5.0],
    toPos: [1.15, 1.76, 4.3],
    fromLook: [-0.45, 1.52, 0.0],
    toLook: [0.55, 1.52, -0.4],
    fromFov: 37,
    toFov: 35,
  },
  S15: {
    fromPos: [0.0, 2.15, 5.8],
    toPos: [0.35, 2.75, 8.2],
    fromLook: [0, 1.72, -3.5],
    toLook: [0, 1.68, -4.5],
    fromFov: 36,
    toFov: 40,
  },
  S16: {
    fromPos: [0.05, 1.72, 3.96],
    toPos: [-0.05, 1.72, 3.68],
    fromLook: [0, 1.72, 0],
    toLook: [0, 1.72, 0],
    fromFov: 35,
    toFov: 33,
  },
  S17: {
    fromPos: [-0.95, 1.82, 5.4],
    toPos: [0.90, 1.76, 4.65],
    fromLook: [0, 1.55, -0.4],
    toLook: [0, 1.55, -0.4],
    fromFov: 36,
    toFov: 34.5,
  },
  S18: CARD_TRACK_PUSH,
  S19: {
    fromPos: [-0.30, 2.25, 6.2],
    toPos: [0.35, 2.95, 8.6],
    fromLook: [0, 1.75, -3.8],
    toLook: [0, 1.85, -4.8],
    fromFov: 36,
    toFov: 40,
  },
  S20: {
    fromPos: [-0.20, 2.05, 6.8],
    toPos: [0.22, 1.85, 5.5],
    fromLook: [0, 1.68, -2.5],
    toLook: [0, 1.68, -3.2],
    fromFov: 37,
    toFov: 34.5,
  },
};

export function computeBunianCameraPose(
  part: 1 | 2,
  shotId: string,
  progress01: number,
): CameraRigPose {
  const table = part === 1 ? PART1_TRACKS : PART2_TRACKS;
  const tr = table[shotId] ?? PART1_TRACKS.S01;
  const g = smoothGlide(progress01);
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
