/**
 * Living History — Animated Worlds: Cinematic Visual Direction Preview (4 Shots, 1080x1920 @ 30 FPS)
 *
 * Uses the Hybrid 3D Depth-Parallax & Atmospheric WebGL Stage (`src/lib/livingHistoryWorld.tsx`)
 * running inside the existing Remotion + Three.js + R3F engine on AMD Ryzen 5 2400G + RX 570:
 *   - Shot 1 (f=0..89):   Wide Historical Environment — elevated establishing shot over the 8th-century
 *                         Nusantara volcanic-stone sanctuary, bustling market town & misty peaks.
 *   - Shot 2 (f=90..179): Over-the-Shoulder Storytelling — street-level OTS following the chronicler
 *                         into the lively cobblestone market lane toward the split candi gateway.
 *   - Shot 3 (f=180..269):Expressive Character Close-Up — intimate sunlit portrait of the chronicler
 *                         in quiet awe beneath a carved mossy sanctuary archway.
 *   - Shot 4 (f=270..359):Historical Artifact Close-Up — macro angled view of an ancient carved
 *                         volcanic-stone lotus medallion relic on a mossy temple plinth.
 *
 * By default (`cleanReferenceMode = true`), renders pure 9:16 visual art with ZERO titles, labels,
 * or subtitles. Set `cleanReferenceMode = false, subtitleEnabled = true` to test the production
 * no-box subtitle layer separately.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  LivingHistoryDepthStage,
  LivingHistoryShell,
  type LivingHistoryShotCameraSpec,
} from "../../lib/livingHistoryWorld";
import type { StandardEpisodeProps } from "../../lib/editorial25d";
import { frameRangeFromAbsolute } from "../../lib/timing";
import type { WordTiming } from "../../lib/types";

export const LIVING_HISTORY_PREVIEW_FRAMES = 360; // 12 seconds @ 30 FPS (4 x 3.0s shots)

export interface LivingHistoryPreviewProps extends StandardEpisodeProps {
  /** Pure visual reference mode: strips all titles, badges, and subtitles. */
  cleanReferenceMode?: boolean;
}

const makePreviewWord = (
  index: number,
  word: string,
  startSec: number,
  endSec: number,
  emphasis = false,
): WordTiming => {
  const { startFrame, endFrame } = frameRangeFromAbsolute(startSec, endSec, 30);
  return {
    index,
    word,
    start_time: startSec,
    end_time: endSec,
    start_frame: startFrame,
    end_frame: endFrame,
    narrator_id: "narrator_main",
    alignment_status: "verified",
    confidence: 1.0,
    delivery: emphasis ? "emphatic" : "documentary",
    emphasis,
  };
};

export const LIVING_HISTORY_PREVIEW_WORDS: readonly WordTiming[] = [
  makePreviewWord(0, "Di", 0.2, 0.45),
  makePreviewWord(1, "balik", 0.46, 0.8),
  makePreviewWord(2, "kabut", 0.82, 1.25),
  makePreviewWord(3, "lembah", 1.27, 1.75),
  makePreviewWord(4, "ini,", 1.77, 2.2),
  makePreviewWord(5, "pernah", 2.25, 2.75),
  makePreviewWord(6, "berdiri", 3.15, 3.65, true),
  makePreviewWord(7, "kota", 3.67, 4.05),
  makePreviewWord(8, "niaga", 4.07, 4.55),
  makePreviewWord(9, "yang", 4.57, 4.9),
  makePreviewWord(10, "ramai", 4.92, 5.45, true),
  makePreviewWord(11, "dan", 5.47, 5.75),
  makePreviewWord(12, "hidup.", 6.15, 6.75, true),
  makePreviewWord(13, "Jejaknya", 6.8, 7.4),
  makePreviewWord(14, "nyaris", 7.42, 7.95),
  makePreviewWord(15, "terlupakan,", 7.97, 8.75, true),
  makePreviewWord(16, "hingga", 9.15, 9.6),
  makePreviewWord(17, "relief", 9.62, 10.35, true),
  makePreviewWord(18, "batu", 10.37, 10.85),
  makePreviewWord(19, "ini", 10.87, 11.2),
  makePreviewWord(20, "ditemukan.", 11.22, 11.85, true),
];

interface ShotConfig {
  colorPlatePath: string;
  depthPlatePath: string;
  depthRelief: number;
  cameraSpec: LivingHistoryShotCameraSpec;
  bgHex: string;
  sunBeamOpacity: number;
  sunBeamRotationZ: number;
  sunBeamPos: [number, number, number];
  dustCount: number;
  dustOpacity: number;
  vignetteStrength: number;
}

const PREVIEW_SHOTS: readonly ShotConfig[] = [
  {
    // Shot 1: Wide Historical Environment — slow majestic establishing push-in across valley
    colorPlatePath: "living_history_preview/shot1_wide_plate.png",
    depthPlatePath: "living_history_preview/shot1_wide_depth.png",
    depthRelief: 0.68,
    cameraSpec: {
      fromPos: [0.12, 0.08, 14.15],
      toPos: [-0.08, -0.04, 13.45],
      fromLook: [0.0, 0.02, 0.0],
      toLook: [-0.04, 0.0, 0.0],
      fromFov: 34.0,
      toFov: 33.4,
    },
    bgHex: "#3E505B",
    sunBeamOpacity: 0.14,
    sunBeamRotationZ: -0.44,
    sunBeamPos: [1.25, 1.85, 1.2],
    dustCount: 22,
    dustOpacity: 0.34,
    vignetteStrength: 0.12,
  },
  {
    // Shot 2: Over-the-Shoulder Storytelling — gentle forward tracking glide down the bustling lane
    colorPlatePath: "living_history_preview/shot2_ots_plate.png",
    depthPlatePath: "living_history_preview/shot2_ots_depth.png",
    depthRelief: 0.78,
    cameraSpec: {
      fromPos: [-0.14, -0.06, 14.15],
      toPos: [0.1, 0.06, 13.35],
      fromLook: [0.0, 0.0, 0.0],
      toLook: [0.05, 0.05, 0.0],
      fromFov: 34.0,
      toFov: 33.2,
    },
    bgHex: "#3C4649",
    sunBeamOpacity: 0.12,
    sunBeamRotationZ: -0.38,
    sunBeamPos: [1.3, 1.9, 1.3],
    dustCount: 20,
    dustOpacity: 0.3,
    vignetteStrength: 0.14,
  },
  {
    // Shot 3: Expressive Character Close-Up — subtle intimate push-in with warm sunlit motes
    colorPlatePath: "living_history_preview/shot3_closeup_plate.png",
    depthPlatePath: "living_history_preview/shot3_closeup_depth.png",
    depthRelief: 0.62,
    cameraSpec: {
      fromPos: [-0.08, 0.03, 14.1],
      toPos: [0.06, 0.01, 13.55],
      fromLook: [0.0, 0.02, 0.0],
      toLook: [0.0, 0.02, 0.0],
      fromFov: 33.8,
      toFov: 33.2,
    },
    bgHex: "#363834",
    sunBeamOpacity: 0.1,
    sunBeamRotationZ: -0.34,
    sunBeamPos: [1.1, 1.5, 1.2],
    dustCount: 18,
    dustOpacity: 0.28,
    vignetteStrength: 0.13,
  },
  {
    // Shot 4: Historical Artifact Close-Up — reverent angled parallax inspection across carved stone
    colorPlatePath: "living_history_preview/shot4_artifact_plate.png",
    depthPlatePath: "living_history_preview/shot4_artifact_depth.png",
    depthRelief: 0.72,
    cameraSpec: {
      fromPos: [-0.15, 0.06, 14.15],
      toPos: [0.12, -0.04, 13.45],
      fromLook: [0.0, 0.0, 0.0],
      toLook: [0.0, -0.02, 0.0],
      fromFov: 34.0,
      toFov: 33.2,
    },
    bgHex: "#2F352E",
    sunBeamOpacity: 0.13,
    sunBeamRotationZ: -0.4,
    sunBeamPos: [1.2, 1.7, 1.25],
    dustCount: 22,
    dustOpacity: 0.34,
    vignetteStrength: 0.14,
  },
];

const LivingHistoryPreviewStage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shotIdx = Math.min(3, Math.floor(frame / 90));
  const uShot = (frame - shotIdx * 90) / 89;
  const cfg = PREVIEW_SHOTS[shotIdx];

  return (
    <LivingHistoryDepthStage
      colorPlatePath={cfg.colorPlatePath}
      depthPlatePath={cfg.depthPlatePath}
      depthRelief={cfg.depthRelief}
      cameraSpec={cfg.cameraSpec}
      shotProgress01={uShot}
      sec={sec}
      bgHex={cfg.bgHex}
      sunBeamOpacity={cfg.sunBeamOpacity}
      sunBeamRotationZ={cfg.sunBeamRotationZ}
      sunBeamPos={cfg.sunBeamPos}
      dustCount={cfg.dustCount}
      dustOpacity={cfg.dustOpacity}
      vignetteStrength={cfg.vignetteStrength}
    />
  );
};

export const LivingHistoryPreviewScene: React.FC<LivingHistoryPreviewProps> = ({
  cleanReferenceMode = true,
  subtitleEnabled = false,
  ...rest
}) => (
  <LivingHistoryShell
    words={LIVING_HISTORY_PREVIEW_WORDS}
    subtitlePreset={rest.subtitlePreset ?? "PRESET_D"}
    themeGenre={rest.themeGenre ?? "documentary"}
    backgroundHex="#2A343B"
    cleanReferenceMode={cleanReferenceMode}
    subtitleEnabled={subtitleEnabled}
    {...rest}
  >
    <LivingHistoryPreviewStage />
  </LivingHistoryShell>
);
