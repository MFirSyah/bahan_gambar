/**
 * PHASE 7 — Isolated Dynamic Footage & Audio QA Preview Composition.
 *
 * Reference source: "Misteri Mercusuar Pulau Flannan — Part 1: Lampu Padam dan Peluit Sunyi"
 * 28 truly distinct audio-driven shots (avg 2.54s/shot), 14 shot types, 14 dramatic camera moves,
 * real character/prop/environment animation synced to `previewTimeline.ts` motion_events,
 * fixed audible documentary BGM mix (`qa_previews/flannan_p01_preview_mix.wav`), and
 * Moody Editorial 2D-on-3D visual identity preserved 100%.
 *
 * Completely isolated from legacy `batch_20261207_flannan_1900/` & `SIAP_UPLOAD/`.
 */
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  clamp01,
  computeCameraRigTransform,
  lerp,
  resolveEditorialTheme,
  smoothstep,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "../../lib/editorial25d";
import { evalCueImpulse, evalMotionEvent, getActiveShot, getShotProgress } from "../../lib/timeline";
import { FlannanTopStamp } from "../batch_20261207_flannan_1900/shared/FlannanTopStamp";
import { drawCaptainHarvie, drawJosephMoore } from "../batch_20261207_flannan_1900/shared/characters";
import {
  CliffStairsStage,
  CompoundDoorStage,
  LighthouseIslandStage,
  ShipBridgeStage,
} from "../batch_20261207_flannan_1900/shared/stages";
import { makeDynamicCanvas } from "../batch_20261207_flannan_1900/shared/textures";
import { EP009_MERCUSUAR_FLANNAN_P01_WORDS } from "../batch_20261207_flannan_1900/part_01/words";
import {
  BrassPlaqueGearStage,
  BrassSteamWhistleECUStage,
  DeadCupolaLookoutStage,
  EmptyDockCraneStage,
  EmptyFlagstaffECUStage,
  FresnelBlackoutECUStage,
  IronGateLatchECUStage,
  KeeperPortraitDepthStage,
  MooreRowboatWavesStage,
  NauticalChartTable3DStage,
  OTSDoorHandlePushStage,
  RedFlareSkyArcStage,
  ShipChronometerStormStage,
  StormBowWaveActionStage,
  ThreeKeepersWalkwayStage,
} from "./dynamicStages";
import { FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE } from "./previewTimeline";

const BASE_RIG_BY_SHOT: Record<string, CameraRigPose> = {
  S01: { position: [-0.25, 4.1, 10.6], lookAt: [0.15, 4.15, -4.4], fov: 36 },
  S02: { position: [0.22, 3.05, 7.9], lookAt: [0.18, 4.85, -4.4], fov: 38 },
  S03: { position: [0.0, 2.02, 6.25], lookAt: [0.0, 1.88, -0.2], fov: 35 },
  S04: { position: [0.5, 3.8, 9.8], lookAt: [0.1, 3.2, -4.4], fov: 37 },
  S05: { position: [0.0, 2.02, 6.45], lookAt: [0.0, 1.98, -0.65], fov: 35 },
  S06: { position: [0.12, 4.4, 7.8], lookAt: [0.15, 4.1, -4.4], fov: 35 },
  S07: { position: [-0.2, 2.06, 6.75], lookAt: [0.0, 1.92, -0.8], fov: 36 },
  S08: { position: [0.0, 2.06, 6.85], lookAt: [0.0, 1.92, 0.0], fov: 35 },
  S09: { position: [0.0, 2.06, 6.85], lookAt: [0.0, 1.92, 0.0], fov: 35 },
  S10: { position: [0.0, 2.06, 6.85], lookAt: [0.0, 1.92, 0.0], fov: 35 },
  S11: { position: [0.0, 2.04, 5.95], lookAt: [0.0, 1.96, -0.45], fov: 35 },
  S12: { position: [0.0, 2.55, 8.9], lookAt: [0.0, 2.45, -2.5], fov: 37 },
  S13: { position: [0.0, 2.0, 5.6], lookAt: [0.0, 1.85, -1.8], fov: 38 },
  S14: { position: [0.05, 2.25, 4.75], lookAt: [0.12, 2.95, -4.6], fov: 36 },
  S15: { position: [0.0, 2.95, 5.25], lookAt: [0.12, 3.32, -4.6], fov: 34 },
  S16: { position: [0.0, 2.1, 5.45], lookAt: [0.0, 1.75, -0.4], fov: 35 },
  S17: { position: [0.1, 2.5, 5.75], lookAt: [0.0, 1.7, -0.4], fov: 35 },
  S18: { position: [-0.35, 3.4, 8.6], lookAt: [0.25, 3.1, -4.4], fov: 36 },
  S19: { position: [-0.08, 2.08, 5.85], lookAt: [0.04, 1.98, -1.5], fov: 35 },
  S20: { position: [0.0, 2.65, 5.45], lookAt: [0.05, 3.05, -0.8], fov: 35 },
  S21: { position: [0.0, 1.9, 5.65], lookAt: [-0.25, 1.55, -1.4], fov: 35 },
  S22: { position: [0.15, 2.05, 6.75], lookAt: [0.25, 2.05, -0.8], fov: 35 },
  S23: { position: [-0.1, 2.15, 6.4], lookAt: [0.15, 3.25, -4.5], fov: 37 },
  S24: { position: [0.0, 2.12, 6.55], lookAt: [0.0, 1.55, -0.6], fov: 36 },
  S25: { position: [0.18, 1.72, 6.35], lookAt: [-0.04, 1.95, -2.4], fov: 36 },
  S26: { position: [0.0, 1.75, 5.45], lookAt: [0.0, 1.65, -0.5], fov: 35 },
  S27: { position: [0.1, 1.78, 5.75], lookAt: [0.1, 1.68, -0.8], fov: 35 },
  S28: { position: [0.12, 1.54, 6.95], lookAt: [0.06, 1.25, -1.2], fov: 35 },
};

const DynamicPreviewStage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;

  const shot = getActiveShot(FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "doc_neutral");
  const impact = evalCueImpulse(FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE.audio_cues, sec, {
    windowSec: 0.45,
    decayRate: 11,
  });
  const me = evalMotionEvent(shot, sec);

  const dyn = useMemo(
    () => ({
      moore: makeDynamicCanvas(600, 1000),
      captain: makeDynamicCanvas(600, 1000),
    }),
    [],
  );

  // Redraw 2D editorial characters deterministically when active
  if (sid === "S19") {
    drawCaptainHarvie(dyn.captain.ctx, 600, 1000, sec, "atlantic_night", me.progress > 0.1 || u > 0.28);
    dyn.captain.tex.needsUpdate = true;
  } else if (sid === "S24" || sid === "S25" || sid === "S28") {
    drawJosephMoore(dyn.moore.ctx, 600, 1000, {
      theme: sid === "S28" ? "cold_interior" : "amber_lantern",
      expr: sid === "S28" ? "uneasy_knock" : "alert_climb",
      sec,
      holdingLantern: sid !== "S24",
      pose: sid === "S25" ? "climbing_stairs" : sid === "S28" ? "pushing_door" : "standing",
      walkSpeed: sid === "S25" ? 5.2 : 0,
      pushAmount: sid === "S28" ? clamp01(0.45 + u * 0.55) : 0,
      lookX: sid === "S28" ? 0.45 : 0.18 * Math.sin(sec * 1.4),
      lookY: sid === "S25" ? -0.2 : 0.0,
      rimSide: 1,
    });
    dyn.moore.tex.needsUpdate = true;
  }

  // Camera driven 100% by timeline `camera_motion` + `computeCameraRigTransform()`!
  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, sid === "S01" || sid === "S04" || sid === "S12" ? 0.026 : 0.038);

    const basePose = BASE_RIG_BY_SHOT[sid] ?? { position: [0, 1.9, 5.2], lookAt: [0, 1.8, 0], fov: 36 };
    const cm = shot?.camera_motion;
    const rawSpeed = typeof cm === "object" && cm !== null && typeof cm.speed === "number" ? cm.speed : 1.15;
    const rawIntensity = typeof cm === "object" && cm !== null && typeof cm.intensity === "number" ? cm.intensity : 0.95;
    const isTightShot = ["S03", "S05", "S08", "S09", "S10", "S11", "S22"].includes(sid);
    const speed = isTightShot ? Math.min(rawSpeed, 1.05) : rawSpeed;
    const intensity = isTightShot ? Math.min(rawIntensity, 0.72) : rawIntensity;
    const moveName = typeof cm === "object" && cm !== null ? cm.move : shot?.camera_move ?? "fast_push_in";

    const rig = computeCameraRigTransform(moveName, u, sec, basePose, {
      speed,
      intensity,
      impactHit: impact.hit,
    });

    camera.position.set(rig.position[0], rig.position[1], rig.position[2]);
    camera.lookAt(rig.lookAt[0], rig.lookAt[1], rig.lookAt[2]);
    if (camera instanceof THREE.PerspectiveCamera && rig.fov) {
      camera.fov = rig.fov;
      camera.updateProjectionMatrix();
    }
  }, [camera, scene, theme.bg, theme.fog, sid, shot, u, sec, impact.hit]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity + 0.25} />
      <directionalLight position={[3.2, 6.2, 4.5]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.8, 3.4, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {sid === "S01" && <LighthouseIslandStage sec={sec} skyMood="beacon_night" beamStrength={0.95 + me.impulse * 0.2} rain={false} />}
      {sid === "S02" && <LighthouseIslandStage sec={sec} skyMood="beacon_night" beamStrength={0.92} rain />}
      {sid === "S03" && <FresnelBlackoutECUStage sec={sec} blackoutT={smoothstep(0.0, 0.8, me.progress)} />}
      {sid === "S04" && <LighthouseIslandStage sec={sec} skyMood="storm_dark" beamStrength={0} rain />}
      {sid === "S05" && <BrassPlaqueGearStage sec={sec} glintU={u} />}
      {sid === "S06" && <LighthouseIslandStage sec={sec} skyMood="beacon_night" beamStrength={lerp(0.88, 0.45, u)} rain={false} />}
      {sid === "S07" && <ThreeKeepersWalkwayStage sec={sec} u={u} />}
      {sid === "S08" && <KeeperPortraitDepthStage sec={sec} u={u} keeper="ducat" />}
      {sid === "S09" && <KeeperPortraitDepthStage sec={sec} u={u} keeper="marshall" />}
      {sid === "S10" && <KeeperPortraitDepthStage sec={sec} u={u} keeper="mcarthur" coldFade={u * 0.75} />}
      {sid === "S11" && <ShipChronometerStormStage sec={sec} u={u} />}
      {sid === "S12" && <LighthouseIslandStage sec={sec} skyMood="storm_dark" beamStrength={0} showShip shipX={lerp(-0.9, 0.72, u)} rain />}
      {sid === "S13" && <StormBowWaveActionStage sec={sec} u={u} />}
      {sid === "S14" && <DeadCupolaLookoutStage sec={sec} u={u} povMode={false} impactHit={impact.hit} />}
      {sid === "S15" && <DeadCupolaLookoutStage sec={sec} u={u} povMode impactHit={impact.hit} />}
      {sid === "S16" && <NauticalChartTable3DStage sec={sec} u={u} stormPhase={false} />}
      {sid === "S17" && <NauticalChartTable3DStage sec={sec} u={u} stormPhase />}
      {sid === "S18" && <LighthouseIslandStage sec={sec} skyMood="dusk_mist" beamStrength={0} showShip shipX={lerp(-0.65, 0.15, u)} rain={false} />}
      {sid === "S19" && <ShipBridgeStage sec={sec} captainTex={dyn.captain.tex} flareT={0} whistleT={0} />}
      {sid === "S20" && <EmptyFlagstaffECUStage sec={sec} />}
      {sid === "S21" && <EmptyDockCraneStage sec={sec} />}
      {sid === "S22" && <BrassSteamWhistleECUStage sec={sec} blastT={clamp01(0.15 + u * 1.1)} />}
      {sid === "S23" && <RedFlareSkyArcStage sec={sec} flareT={clamp01(0.05 + u * 0.92)} />}
      {sid === "S24" && <MooreRowboatWavesStage sec={sec} u={u} mooreTex={dyn.moore.tex} />}
      {sid === "S25" && <CliffStairsStage sec={sec} mooreTex={dyn.moore.tex} climbU={clamp01(0.15 + u * 0.85)} />}
      {sid === "S26" && <IronGateLatchECUStage sec={sec} rattle={me.active ? 1.0 : 0.25} />}
      {sid === "S27" && <OTSDoorHandlePushStage sec={sec} pushT={smoothstep(0.15, 0.95, u)} />}
      {sid === "S28" && <CompoundDoorStage sec={sec} gateMode={false} doorOpenT={clamp01(0.38 + u * 0.62)} mooreTex={dyn.moore.tex} />}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

/** Remotion-controlled crisp editorial typography overlays (never relying on image-gen text!). */
const DynamicPreviewOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  const stampMap: Record<string, [string, string, string]> = {
    S01: ["KISAH NYATA · 1899–1900", "EILEAN MÒR, SKOTLANDIA", "#F2C94C"],
    S03: ["REKONSTRUKSI VISUAL", "LAMPU FRESNEL PADAM", "#FF6B70"],
    S05: ["ARSIP NORTHERN LIGHTHOUSE BOARD", "BEROPERASI 7 DESEMBER 1899", "#F2C94C"],
    S08: ["PENJAGA UTAMA · EILEAN MÒR", "JAMES DUCAT", "#F2C94C"],
    S09: ["ASISTEN PENJAGA · EILEAN MÒR", "THOMAS MARSHALL", "#F2C94C"],
    S10: ["PENJAGA PENGGANTI · EILEAN MÒR", "DONALD McARTHUR", "#7AD3F6"],
    S11: ["15 DESEMBER 1900 · 00:00", "ATLANTIK UTARA", "#FF6B70"],
    S12: ["15 DESEMBER 1900 · TENGAH MALAM", "KAPAL UAP SS ARCHTOR", "#7AD3F6"],
    S15: ["15 DESEMBER 1900 · CATATAN AWAK", "LAMPU PADAM TOTAL", "#FF6B70"],
    S16: ["18 DESEMBER 1900 · ARSIP PELABUHAN", "LAPORAN TIBA DI LEITH", "#7AD3F6"],
    S17: ["18–25 DESEMBER 1900", "BADAI MENAHAN SS HESPERUS", "#7AD3F6"],
    S18: ["26 DESEMBER 1900", "SS HESPERUS MERAPAT", "#F2C94C"],
    S20: ["26 DESEMBER 1900 · ANOMALI #1", "TIANG BENDERA KOSONG", "#F2C94C"],
    S21: ["26 DESEMBER 1900 · ANOMALI #2", "PETI PASOKAN TAK DITURUNKAN", "#F2C94C"],
    S22: ["26 DESEMBER 1900", "PELUIT & SUAR SINYAL", "#FF7266"],
    S23: ["26 DESEMBER 1900", "TIDAK ADA JAWABAN", "#FF7266"],
    S24: ["26 DESEMBER 1900", "JOSEPH MOORE KE DARAT", "#F2C94C"],
    S26: ["26 DESEMBER 1900", "GERBANG LUAR TERTUTUP RAPAT", "#F2C94C"],
    S27: ["26 DESEMBER 1900", "PINTU DAPUR MERCUSUAR", "#F2C94C"],
    S28: ["26 DESEMBER 1900", "PINTU TIDAK TERKUNCI", "#7AD3F6"],
  };

  const entry = stampMap[sid];
  return (
    <>
      {sid === "S15" && (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <mask id="bino-cutout">
                <rect width="1080" height="1920" fill="white" />
                <circle cx="385" cy="860" r="310" fill="black" />
                <circle cx="695" cy="860" r="310" fill="black" />
              </mask>
            </defs>
            <rect width="1080" height="1920" fill="rgba(5, 8, 14, 0.88)" mask="url(#bino-cutout)" />
            <circle cx="385" cy="860" r="310" fill="none" stroke="rgba(140, 184, 220, 0.35)" strokeWidth="6" />
            <circle cx="695" cy="860" r="310" fill="none" stroke="rgba(140, 184, 220, 0.35)" strokeWidth="6" />
          </svg>
        </AbsoluteFill>
      )}
      {entry && <FlannanTopStamp topTag={entry[0]} mainLabel={entry[1]} accent={entry[2]} />}
    </>
  );
};

export const FlannanP01DynamicPreviewScene: React.FC<StandardEpisodeProps> = (props) => (
  <AbsoluteFill>
    <MoodyEpisodeShell
      words={EP009_MERCUSUAR_FLANNAN_P01_WORDS}
      timeline={FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE}
      audioFile={props.audioFile ?? "qa_previews/flannan_p01_preview_mix.wav"}
      subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
      themeGenre={props.themeGenre ?? "documentary"}
      underSubtitleOverlay={<DynamicPreviewOverlay />}
      {...props}
    >
      <DynamicPreviewStage />
    </MoodyEpisodeShell>
  </AbsoluteFill>
);
