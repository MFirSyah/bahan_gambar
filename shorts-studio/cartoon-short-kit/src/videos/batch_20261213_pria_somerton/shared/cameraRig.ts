/**
 * Restrained Cinematic Camera Motion System for "Misteri Pria Somerton"
 *
 * Returns to the proven smooth baseline of approved episodes (Flannan / Siaran Pukul 01.12):
 * - C-infinity smooth glide curve `smoothGlide(u) = 0.38 * u + 0.62 * easeInOutSine(u)`
 *   providing gentle natural acceleration/deceleration without slamming (no easeOutQuart),
 *   without mid-shot speed-ramp discontinuities, without overshoot, and without stalling to 0.
 * - Zero SFX lateral camera shakes, zero whip-pan jumps, zero tracking vertical bobbing.
 * - Purposeful documentary choreography: slow push-in, slow pull-out, slow pan/track,
 *   subtle parallax, and rock-steady micro-glide on text-rich evidence plates.
 */
import { clamp01, easeInOutSine, lerp, type CameraRigPose } from "../../../lib/editorial25d";

/** Smooth C-infinity cinematic glide: natural ease-in/out with guaranteed gentle flow. */
export const smoothGlide = (u: number): number => {
  const t = clamp01(u);
  return 0.38 * t + 0.62 * easeInOutSine(t);
};

interface ShotTrajectory {
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLook: [number, number, number];
  toLook: [number, number, number];
  fromFov: number;
  toFov: number;
  /** Optional subtle orbital drift in radians around lookAt (used gently for S20). */
  orbitRad?: [number, number];
}

const SHOT_TRAJECTORIES: Record<string, ShotTrajectory> = {
  // --- ACT 1: SOMERTON BEACH DAWN (1 DESEMBER 1948) ---
  S01: {
    // Establishing wide coastal dawn — majestic slow push-in & gentle drift right-to-center
    fromPos: [0.18, 2.24, 7.55],
    toPos: [-0.08, 2.12, 6.45],
    fromLook: [-0.14, 1.54, -0.45],
    toLook: [-0.18, 1.50, -0.42],
    fromFov: 36.6,
    toFov: 35.4,
  },
  S02: {
    // Medium seated Somerton Man — reverent slow push-in (no rapid dolly slam!)
    fromPos: [-0.28, 1.82, 5.20],
    toPos: [-0.16, 1.78, 4.55],
    fromLook: [-0.22, 1.48, -0.26],
    toLook: [-0.20, 1.46, -0.26],
    fromFov: 35.4,
    toFov: 34.4,
  },
  S03: {
    // High-angle seawall + arriving detective — smooth slow pull-out reveal
    fromPos: [0.18, 2.74, 5.65],
    toPos: [0.36, 2.94, 6.30],
    fromLook: [0.18, 1.38, -0.10],
    toLook: [0.24, 1.34, -0.05],
    fromFov: 36.0,
    toFov: 37.0,
  },

  // --- EVIDENCE: EMPTY POCKETS & CUT LABELS ---
  S04: {
    // Evidence table macro — calm gentle push-in keeping text rock-steady
    fromPos: [0.04, 1.88, 6.54],
    toPos: [-0.04, 1.86, 6.20],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.6,
  },
  S05: {
    // Cut collar label insert — smooth slow push-in (NO speed-ramp jump!)
    fromPos: [-0.06, 1.86, 6.56],
    toPos: [0.05, 1.88, 6.18],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.4,
  },

  // --- ACT 2: ADELAIDE STATION CLOAKROOM (14 JANUARI 1949) ---
  S06: {
    // Smooth lateral tracking glide following Detective along luggage shelves
    fromPos: [-0.56, 2.02, 5.65],
    toPos: [0.46, 2.00, 5.32],
    fromLook: [-0.26, 1.62, -0.68],
    toLook: [0.24, 1.62, -0.68],
    fromFov: 36.6,
    toFov: 36.2,
  },
  S07: {
    // Brown leather suitcase reveal — smooth pan-and-push with clear room below top stamp
    fromPos: [-0.24, 2.74, 5.95],
    toPos: [0.08, 2.60, 5.38],
    fromLook: [0.0, 1.44, 0.06],
    toLook: [0.04, 1.46, 0.06],
    fromFov: 36.4,
    toFov: 35.6,
  },

  // --- EVIDENCE: ORANGE THREAD, POCKET STITCH, T. KEANE ---
  S08: {
    // Gentle parallax drift around orange waxed thread spool
    fromPos: [-0.14, 1.86, 6.46],
    toPos: [0.14, 1.88, 6.24],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.0,
    toFov: 34.6,
  },
  S09: {
    // Calm match push-in on magnifying loupe pocket stitches
    fromPos: [0.0, 1.88, 6.52],
    toPos: [0.0, 1.86, 6.18],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.5,
  },
  S10: {
    // Subtle slow tilt-down glide across T. Keane missing persons dossier
    fromPos: [0.0, 2.00, 6.46],
    toPos: [0.0, 1.80, 6.22],
    fromLook: [0.0, 1.92, 0.08],
    toLook: [0.0, 1.82, 0.08],
    fromFov: 35.0,
    toFov: 34.8,
  },

  // --- ACT 3: PROF. SIR JOHN CLELAND FORENSIC LAB (APRIL 1949) ---
  S11: {
    // Smooth parallax glide past stainless examination table onto Prof. Cleland
    fromPos: [-0.36, 1.94, 5.42],
    toPos: [0.16, 1.90, 4.98],
    fromLook: [-0.14, 1.60, -0.68],
    toLook: [-0.08, 1.58, -0.68],
    fromFov: 36.0,
    toFov: 35.4,
  },
  S12: {
    // Layered OTS foreground-to-midground push onto fob pocket tweezers extraction
    fromPos: [-0.16, 1.84, 5.38],
    toPos: [0.06, 1.80, 4.86],
    fromLook: [0.06, 1.72, 0.08],
    toLook: [0.12, 1.74, 0.08],
    fromFov: 36.0,
    toFov: 35.2,
  },

  // --- EVIDENCE: TAMAM SHUD SCRAP & RUBAIYAT MEANING ---
  S13: {
    // Reverent slow push-in onto "Tamám Shud" scrap
    fromPos: [0.04, 1.86, 6.54],
    toPos: [-0.02, 1.86, 6.16],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.4,
  },
  S14: {
    // Gentle slow pull-out revealing Rubaiyat volume + "TELAH BERAKHIR"
    fromPos: [-0.04, 1.86, 6.14],
    toPos: [0.04, 1.88, 6.48],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 34.6,
    toFov: 35.2,
  },

  // --- ACT 4: GLENELG WITNESS & STREAMLINED 1940S SEDAN (JULI 1949) ---
  S15: {
    // Smooth restrained lateral pan framing full Witness & Detective with generous 9:16 margins
    fromPos: [0.20, 1.90, 6.26],
    toPos: [-0.14, 1.88, 5.96],
    fromLook: [0.04, 1.48, -0.22],
    toLook: [0.02, 1.48, -0.22],
    fromFov: 36.4,
    toFov: 35.8,
  },
  S16: {
    // Smooth lateral tracking glide following tossed Rubaiyat book into open rear window
    fromPos: [0.56, 2.02, 5.52],
    toPos: [-0.02, 1.96, 5.08],
    fromLook: [0.22, 1.44, -0.35],
    toLook: [0.08, 1.44, -0.35],
    fromFov: 36.6,
    toFov: 35.8,
  },

  // --- EVIDENCE: TORN PAGE FIT, BACK COVER PHONE, FIVE-LINE CIPHER ---
  S17: {
    // Smooth push-in locking onto 100% jagged page fit
    fromPos: [0.0, 1.86, 6.52],
    toPos: [0.0, 1.86, 6.18],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.6,
  },
  S18: {
    // Smooth raking drift across indented back cover phone number
    fromPos: [-0.14, 1.88, 6.46],
    toPos: [0.14, 1.85, 6.22],
    fromLook: [-0.04, 1.86, 0.08],
    toLook: [0.04, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.6,
  },
  S19: {
    // Steady slow push-in onto five-line cipher board (ZERO speed-ramp jump!)
    fromPos: [0.0, 1.86, 6.56],
    toPos: [0.0, 1.86, 6.18],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.4,
  },

  // --- ACT 5: COLD WAR ESPIONAGE CORRIDOR (1948-2022) ---
  S20: {
    // Calm atmospheric orbital push-in down archive corridor toward frosted glass silhouette
    fromPos: [0.0, 1.96, 4.72],
    toPos: [0.0, 1.94, 4.18],
    fromLook: [0.0, 1.86, -3.2],
    toLook: [0.0, 1.86, -3.2],
    fromFov: 36.8,
    toFov: 36.2,
    orbitRad: [-0.075, 0.075],
  },

  // --- ACT 6: JULY 2022 DNA BREAKTHROUGH & CARL CHARLES WEBB ---
  S21: {
    // Smooth push-in on 74-year timeline jump into July 2022
    fromPos: [-0.06, 1.86, 6.52],
    toPos: [0.06, 1.86, 6.18],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.2,
    toFov: 34.6,
  },
  S22: {
    // Smooth slow push-in on sculptural 1948 plaster cast bust & gloved forceps extraction
    fromPos: [-0.14, 2.26, 5.56],
    toPos: [0.08, 2.22, 4.98],
    fromLook: [0.04, 2.12, -0.08],
    toLook: [0.08, 2.16, -0.08],
    fromFov: 36.0,
    toFov: 35.2,
  },
  S23: {
    // Gentle slow tilt-up reveal onto Carl "Charles" Webb genetic profile
    fromPos: [0.0, 1.74, 6.48],
    toPos: [0.0, 1.90, 6.20],
    fromLook: [0.0, 1.80, 0.08],
    toLook: [0.0, 1.88, 0.08],
    fromFov: 35.2,
    toFov: 34.6,
  },

  // --- ACT 7: UNRESOLVED MYSTERY FINALE ---
  S24: {
    // Calm lateral glide across Coroner dossier ("PENGESAHAN MASIH DITUNGGU")
    fromPos: [-0.12, 1.86, 6.46],
    toPos: [0.12, 1.86, 6.24],
    fromLook: [0.0, 1.86, 0.08],
    toLook: [0.0, 1.86, 0.08],
    fromFov: 35.0,
    toFov: 34.8,
  },
  S25: {
    // Solemn slow push-in on half-shadow close-up portrait of Somerton Man
    fromPos: [-0.04, 1.94, 5.02],
    toPos: [0.04, 1.92, 4.60],
    fromLook: [0.0, 1.86, 0.0],
    toLook: [0.0, 1.86, 0.0],
    fromFov: 35.2,
    toFov: 34.4,
  },
  S26: {
    // Rock-steady, gimbal-free majestic top-down pull-out leaving the 5-line cipher in quiet spotlight
    fromPos: [0.0, 5.48, 0.40],
    toPos: [0.0, 6.32, 0.48],
    fromLook: [0.0, 0.0, 0.22],
    toLook: [0.0, 0.0, 0.26],
    fromFov: 36.8,
    toFov: 38.2,
  },
};

const DEFAULT_TRAJ: ShotTrajectory = {
  fromPos: [0.0, 1.86, 6.50],
  toPos: [0.0, 1.86, 6.20],
  fromLook: [0.0, 1.86, 0.08],
  toLook: [0.0, 1.86, 0.08],
  fromFov: 35.0,
  toFov: 34.6,
};

/**
 * Computes a silky-smooth, C-infinity continuous camera pose for any Somerton shot.
 * Zero discontinuities, zero SFX camera shakes, zero whip-pan slams.
 */
export function computeSomertonCameraPose(sid: string, progress01: number): CameraRigPose {
  const traj = SHOT_TRAJECTORIES[sid] ?? DEFAULT_TRAJ;
  const t = smoothGlide(progress01);

  let px = lerp(traj.fromPos[0], traj.toPos[0], t);
  const py = lerp(traj.fromPos[1], traj.toPos[1], t);
  let pz = lerp(traj.fromPos[2], traj.toPos[2], t);

  const lx = lerp(traj.fromLook[0], traj.toLook[0], t);
  const ly = lerp(traj.fromLook[1], traj.toLook[1], t);
  const lz = lerp(traj.fromLook[2], traj.toLook[2], t);

  if (traj.orbitRad) {
    const ang = lerp(traj.orbitRad[0], traj.orbitRad[1], t);
    const dx = px - lx;
    const dz = pz - lz;
    const rad = Math.hypot(dx, dz) || 5.0;
    const baseAng = Math.atan2(dx, dz);
    px = lx + Math.sin(baseAng + ang) * rad;
    pz = lz + Math.cos(baseAng + ang) * rad;
  }

  return {
    position: [px, py, pz],
    lookAt: [lx, ly, lz],
    fov: lerp(traj.fromFov, traj.toFov, t),
  };
}
