/**
 * Legenda Orang Bunian — Part 1: Aroma Samba Dewa di Tepi Rimba
 * Episode ID: ep013_orang_bunian_p01 | Composition ID: OrangBunianPart01
 * Niche: Urban Legend & Folklore (folklore) | Subtitle: PRESET_C (supernatural, no-box)
 * Voice: Laura (GeraiKita elevenlabs-tts, single third-person Indonesian narrator)
 *
 * Moody Editorial 2D-on-3D: Sumatra twilight misty forest, curling golden samba dewa
 * aroma wisps, stopped 17:58 brass wristwatch, topographic map JURANG KOSONG, wooden
 * plank bridge & lantern-lit stilt-house village, elevated serambi porch with brass
 * talam tray, and lantern-lift cliffhanger into Part 2.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  easeOutCubic,
  lerp,
  resolveEditorialTheme,
  smoothstep,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { FolkloreTopStamp } from "../shared/FolkloreTopStamp";
import { computeBunianCameraPose, smoothGlide } from "../shared/cameraRig";
import { drawBunianHost, drawDamar, drawDamarOtsSilhouette } from "../shared/characters";
import {
  EditorialCardStage,
  ForestSlopeStage,
  NoInkPlane,
  StiltHousePorchStage,
  WoodenBridgeGateStage,
} from "../shared/stages";
import {
  drawSambaDewaAromaCard,
  drawSambaDewaPlaqueCard,
  drawTalamMealCard,
  drawTrailMapCard,
  drawWatch1758Card,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP013_ORANG_BUNIAN_P01_TIMELINE } from "./timeline";
import { EP013_ORANG_BUNIAN_P01_WORDS } from "./words";

const CARD_SHOTS = new Set(["S02", "S04", "S09", "S13", "S18"]);

/** Synchronous camera, background, & fog sync strictly BEFORE <EditorialPostStack>. */
const BunianCameraSync: React.FC<{
  pose: CameraRigPose;
  bgHex: string;
  fogHex: string;
  fogDensity: number;
}> = ({ pose, bgHex, fogHex, fogDensity }) => {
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

const Part1StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP013_ORANG_BUNIAN_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const g = smoothGlide(u);
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "folklore_amber");
  const cameraPose = computeBunianCameraPose(1, sid, u);
  const fogDensity = CARD_SHOTS.has(sid) ? 0.015 : sid === "S05" || sid === "S12" ? 0.024 : 0.032;

  const dyn = useMemo(
    () => ({
      damar: makeDynamicCanvas(600, 1000),
      host: makeDynamicCanvas(600, 1000),
      otsFg: makeDynamicCanvas(600, 800),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  useMemo(() => {
    drawDamarOtsSilhouette(dyn.otsFg.ctx, 600, 800);
    dyn.otsFg.tex.needsUpdate = true;
  }, [dyn]);

  // Deterministic redraw of active 2D editorial canvases
  if (sid === "S02") {
    drawSambaDewaAromaCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawSambaDewaPlaqueCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S09") {
    drawWatch1758Card(dyn.card.ctx, 768, 768, u, sec, "twilight_stop");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S13") {
    drawTrailMapCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S18") {
    drawTalamMealCard(dyn.card.ctx, 768, 768, u, sec, false);
    dyn.card.tex.needsUpdate = true;
  }

  // Characters for non-card 3D shots
  if (sid === "S01" || sid === "S03" || sid === "S06" || sid === "S07" || sid === "S08" || sid === "S10") {
    const walking = sid === "S01" || sid === "S06" || sid === "S07";
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: sid === "S10" ? "fog_slate" : "twilight_mist",
      sec,
      pose: walking ? "walk" : "halt_alert",
      facingRight: sid !== "S03",
      expression: sid === "S10" ? "heran" : "waspada",
      walkPhase: sec * 4.0,
    });
    dyn.damar.tex.needsUpdate = true;
  } else if (sid === "S14" || sid === "S15") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "walk",
      facingRight: true,
      expression: "heran",
      walkPhase: sec * 3.4,
    });
    dyn.damar.tex.needsUpdate = true;
  } else if (sid === "S16") {
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "welcome_lantern",
      lanternLift01: 0.15,
      lanternLit: 1.0,
      revealFace: false,
    });
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S17" || sid === "S19") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: sid === "S19" ? "crimson_reveal" : "lantern_warm",
      sec,
      pose: "seated_porch",
      facingRight: true,
      expression: sid === "S19" ? "waspada" : "heran",
    });
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: sid === "S19" ? "crimson_reveal" : "lantern_warm",
      sec,
      pose: "seated_offer",
      lanternLift01: sid === "S19" ? lerp(0.05, 0.28, g) : 0.05,
      lanternLit: 1.0,
      revealFace: false,
    });
    dyn.damar.tex.needsUpdate = true;
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S20") {
    const lift01 = easeOutCubic(smoothstep(0.08, 0.88, u));
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: "crimson_reveal",
      sec,
      pose: "lift_lantern",
      lanternLift01: lift01,
      lanternLit: 1.0,
      revealFace: lift01 > 0.65,
    });
    dyn.host.tex.needsUpdate = true;
  }

  return (
    <>
      <BunianCameraSync
        pose={cameraPose}
        bgHex={theme.bg}
        fogHex={theme.fog}
        fogDensity={fogDensity}
      />

      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight color={theme.keyColor} intensity={theme.keyIntensity} position={[3.5, 6.2, 4.0]} />
      <directionalLight color={theme.rimColor} intensity={theme.rimIntensity} position={[-4.0, 4.0, -3.5]} />

      {/* Editorial Insert Card Shots */}
      {CARD_SHOTS.has(sid) ? (
        <EditorialCardStage
          cardTex={dyn.card.tex}
          sec={sec}
          accentColor={shot?.subtitle_accent_color ?? "#E5B454"}
        />
      ) : null}

      {/* Forest Slope & Mist Veil Shots (S01, S03, S05, S06, S07, S08, S10, S11, S12) */}
      {(sid === "S01" ||
        sid === "S03" ||
        sid === "S05" ||
        sid === "S06" ||
        sid === "S07" ||
        sid === "S08" ||
        sid === "S10" ||
        sid === "S11" ||
        sid === "S12") ? (
        <ForestSlopeStage
          sec={sec}
          purpleShift={sid === "S08" || sid === "S10" ? 1 : 0}
          showDistantGlow={sid !== "S12"}
          showAromaWisps={sid === "S03" || sid === "S11"}
          showDistantHouses={sid === "S05"}
        >
          {sid === "S01" ? (
            <NoInkPlane
              args={[1.45, 2.42]}
              map={dyn.damar.tex}
              position={[lerp(-0.35, 0.05, g), 1.22, -0.4]}
            />
          ) : null}
          {sid === "S03" ? (
            <NoInkPlane args={[1.55, 2.58]} map={dyn.damar.tex} position={[-0.38, 1.30, 0.3]} />
          ) : null}
          {sid === "S06" ? (
            <NoInkPlane
              args={[1.56, 2.60]}
              map={dyn.damar.tex}
              position={[lerp(-0.65, 0.55, g), 1.31, 0.4]}
            />
          ) : null}
          {sid === "S07" ? (
            <NoInkPlane
              args={[1.38, 2.30]}
              map={dyn.damar.tex}
              position={[lerp(-0.45, 0.35, g), 1.15, -0.6]}
            />
          ) : null}
          {sid === "S08" ? (
            <NoInkPlane args={[1.65, 2.75]} map={dyn.damar.tex} position={[0.0, 1.38, 0.25]} />
          ) : null}
          {sid === "S10" ? (
            <NoInkPlane args={[1.72, 2.86]} map={dyn.damar.tex} position={[0.0, 1.44, 0.4]} />
          ) : null}
          {sid === "S11" ? (
            <NoInkPlane
              args={[2.1, 2.8]}
              map={dyn.otsFg.tex}
              fog={false}
              position={[-1.08, 1.35, 1.9]}
              renderOrder={8}
            />
          ) : null}
        </ForestSlopeStage>
      ) : null}

      {/* Wooden Bridge & Lantern Stilt-House Village Gate (S14, S15, S16) */}
      {(sid === "S14" || sid === "S15" || sid === "S16") ? (
        <WoodenBridgeGateStage sec={sec} lanternLit={1.0} fogSurge={0.0}>
          {sid === "S14" ? (
            <NoInkPlane
              args={[1.35, 2.25]}
              map={dyn.damar.tex}
              position={[0.0, 1.18, lerp(1.4, -0.4, g)]}
            />
          ) : null}
          {sid === "S15" ? (
            <NoInkPlane
              args={[1.25, 2.08]}
              map={dyn.damar.tex}
              position={[0.0, 1.09, lerp(-0.8, -2.1, g)]}
            />
          ) : null}
          {sid === "S16" ? (
            <NoInkPlane args={[1.72, 2.86]} map={dyn.host.tex} position={[0.0, 1.46, 0.45]} />
          ) : null}
        </WoodenBridgeGateStage>
      ) : null}

      {/* Elevated Serambi Porch Stage (S17, S19, S20) */}
      {(sid === "S17" || sid === "S19" || sid === "S20") ? (
        <StiltHousePorchStage
          sec={sec}
          lanternLit={1.0}
          crimsonTension={sid === "S19" || sid === "S20"}
          showTalamTable={sid !== "S20"}
        >
          {sid === "S17" ? (
            <>
              <NoInkPlane args={[1.42, 2.36]} map={dyn.damar.tex} position={[-0.56, 1.20, 0.05]} />
              <NoInkPlane args={[1.42, 2.36]} map={dyn.host.tex} position={[0.56, 1.20, -0.25]} />
            </>
          ) : null}
          {sid === "S19" ? (
            <>
              <NoInkPlane
                args={[2.0, 2.66]}
                map={dyn.otsFg.tex}
                fog={false}
                position={[-1.02, 1.30, 1.75]}
                renderOrder={8}
              />
              <NoInkPlane args={[1.60, 2.66]} map={dyn.host.tex} position={[0.52, 1.28, -0.55]} />
            </>
          ) : null}
          {sid === "S20" ? (
            <NoInkPlane args={[1.76, 2.94]} map={dyn.host.tex} position={[0.0, 1.48, 0.25]} />
          ) : null}
        </StiltHousePorchStage>
      ) : null}

      <EditorialPostStack
        enableInkPass
        inkColor={theme.ink}
        inkStrength={0.52}
        widthNear={2.1}
        widthFar={0.9}
      />
    </>
  );
};

const Part1Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP013_ORANG_BUNIAN_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  let stamp: { topTag: string; mainLabel: string; accent: string } | null = null;
  if (sid === "S01") {
    stamp = {
      topTag: "TRADISI LISAN · FOLKLORE SUMATRA",
      mainLabel: "LEGENDA ORANG BUNIAN · PART 1",
      accent: "#E5B454",
    };
  } else if (sid === "S06") {
    stamp = {
      topTag: "ILUSTRASI CERITA RAKYAT",
      mainLabel: "LERENG RIMBA MENJELANG MAGRIB",
      accent: "#C084FC",
    };
  } else if (sid === "S15") {
    stamp = {
      topTag: "DI BALIK KABUT RIMBA",
      mainLabel: "KAMPUNG RUMAH PANGGUNG",
      accent: "#F5C26B",
    };
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {stamp ? <FolkloreTopStamp {...stamp} /> : null}
    </AbsoluteFill>
  );
};

export const Ep013OrangBunianP01Scene: React.FC<StandardEpisodeProps> = (props) => {
  return (
    <MoodyEpisodeShell
      {...props}
      words={EP013_ORANG_BUNIAN_P01_WORDS}
      timeline={EP013_ORANG_BUNIAN_P01_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_C"}
      themeGenre={props.themeGenre ?? "supernatural"}
      backgroundHex="#12131D"
      underSubtitleOverlay={<Part1Overlay />}
    >
      <Part1StageContent />
    </MoodyEpisodeShell>
  );
};
