/**
 * Legenda Orang Bunian — Part 2: Wajah Tanpa Filtrum dan Malam Bertahun-Tahun
 * Episode ID: ep014_orang_bunian_p02 | Composition ID: OrangBunianPart02
 * Niche: Urban Legend & Folklore (folklore) | Subtitle: PRESET_C (supernatural, no-box)
 * Voice: Laura (GeraiKita elevenlabs-tts, single third-person Indonesian narrator)
 *
 * Moody Editorial 2D-on-3D: Direct continuation from Part 1 cliffhanger — lantern
 * reveal of smooth upper lip without philtrum, retreat down wooden steps as mist
 * swallows the bridge, villagers striking brass talam trays with bamboo torches to
 * break the fog veil, cold morning ravine contrast, 17:58 wristwatch callback, and
 * time-dilation finale honoring Malay & Minangkabau oral folklore.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  lerp,
  resolveEditorialTheme,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { FolkloreTopStamp } from "../shared/FolkloreTopStamp";
import { computeBunianCameraPose, smoothGlide } from "../shared/cameraRig";
import {
  drawBunianHost,
  drawDamar,
  drawMorningElder,
  drawVillagerSearcher,
} from "../shared/characters";
import {
  ColdMorningStage,
  EditorialCardStage,
  ForestBorderTorchStage,
  ForestSlopeStage,
  NoInkPlane,
  StiltHousePorchStage,
  WoodenBridgeGateStage,
} from "../shared/stages";
import {
  drawFolkloreComparisonCard,
  drawPhiltrumRevealCard,
  drawTalamEchoWaveCard,
  drawTalamMealCard,
  drawTimeDilationCard,
  drawWatch1758Card,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP014_ORANG_BUNIAN_P02_TIMELINE } from "./timeline";
import { EP014_ORANG_BUNIAN_P02_WORDS } from "./words";

const CARD_SHOTS = new Set(["S02", "S05", "S06", "S11", "S16", "S18"]);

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

const Part2StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP014_ORANG_BUNIAN_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const g = smoothGlide(u);
  const isMorning = sid === "S14" || sid === "S15" || sid === "S17";
  const baseTheme = resolveEditorialTheme(shot?.lighting_preset ?? "folklore_amber");
  const bgHex = isMorning ? "#2C4660" : baseTheme.bg;
  const fogHex = isMorning ? "#5E7F9B" : baseTheme.fog;
  const fogDensity = CARD_SHOTS.has(sid) ? 0.014 : isMorning ? 0.022 : sid === "S09" || sid === "S10" ? 0.044 : 0.030;
  const cameraPose = computeBunianCameraPose(2, sid, u);

  const dyn = useMemo(
    () => ({
      damar: makeDynamicCanvas(600, 1000),
      host: makeDynamicCanvas(600, 1000),
      vill0: makeDynamicCanvas(600, 1000),
      vill1: makeDynamicCanvas(600, 1000),
      vill2: makeDynamicCanvas(600, 1000),
      elder: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  // Dynamic editorial insert cards
  if (sid === "S02") {
    drawTalamMealCard(dyn.card.ctx, 768, 768, u, sec, true);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S05") {
    drawPhiltrumRevealCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawFolkloreComparisonCard(dyn.card.ctx, 768, 768, u);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S11") {
    drawTalamEchoWaveCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S16") {
    drawWatch1758Card(dyn.card.ctx, 768, 768, u, sec, "morning_still");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S18") {
    drawTimeDilationCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  }

  // Dynamic characters for 3D staged shots
  if (sid === "S01") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "seated_porch",
      facingRight: true,
      expression: "beku",
    });
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "lift_lantern",
      lanternLift01: 0.72,
      lanternLit: 1.0,
      revealFace: true,
    });
    dyn.damar.tex.needsUpdate = true;
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S03" || sid === "S04") {
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: sid === "S04" ? "crimson_reveal" : "lantern_warm",
      sec,
      pose: "lift_lantern",
      lanternLift01: 0.88,
      lanternLit: 1.0,
      revealFace: true,
    });
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "retreat",
      facingRight: false,
      expression: "beku",
      walkPhase: sec * 6.0,
    });
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: "lantern_warm",
      sec,
      pose: "seated_offer",
      lanternLift01: 0.35,
      lanternLit: lerp(0.95, 0.55, g),
      revealFace: true,
    });
    dyn.damar.tex.needsUpdate = true;
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S08") {
    drawBunianHost(dyn.host.ctx, 600, 1000, {
      theme: "crimson_reveal",
      sec,
      pose: "shadow_still",
      lanternLit: lerp(0.65, 0.14, g),
    });
    dyn.host.tex.needsUpdate = true;
  } else if (sid === "S09" || sid === "S10") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: "fog_slate",
      sec,
      pose: sid === "S09" ? "run" : "halt_alert",
      facingRight: sid === "S09",
      expression: "beku",
      walkPhase: sec * 7.8,
    });
    dyn.damar.tex.needsUpdate = true;
  } else if (sid === "S12") {
    drawVillagerSearcher(dyn.vill0.ctx, 600, 1000, sec, 0);
    drawVillagerSearcher(dyn.vill1.ctx, 600, 1000, sec + 0.25, 1);
    drawVillagerSearcher(dyn.vill2.ctx, 600, 1000, sec + 0.5, 2);
    dyn.vill0.tex.needsUpdate = true;
    dyn.vill1.tex.needsUpdate = true;
    dyn.vill2.tex.needsUpdate = true;
  } else if (sid === "S13") {
    drawVillagerSearcher(dyn.vill1.ctx, 600, 1000, sec, 1);
    dyn.vill1.tex.needsUpdate = true;
  } else if (sid === "S14" || sid === "S15" || sid === "S17") {
    drawDamar(dyn.damar.ctx, 600, 1000, {
      theme: "morning_cool",
      sec,
      pose: sid === "S14" ? "run" : "morning_stunned",
      facingRight: sid !== "S15",
      expression: "terhenyak",
      walkPhase: sec * 8.4,
    });
    dyn.damar.tex.needsUpdate = true;
    if (sid === "S17") {
      drawMorningElder(dyn.elder.ctx, 600, 1000, sec);
      dyn.elder.tex.needsUpdate = true;
    }
  }

  return (
    <>
      <BunianCameraSync
        pose={cameraPose}
        bgHex={bgHex}
        fogHex={fogHex}
        fogDensity={fogDensity}
      />

      <ambientLight
        color={isMorning ? "#A8C6DC" : baseTheme.ambient}
        intensity={isMorning ? 1.15 : baseTheme.ambientIntensity}
      />
      <directionalLight
        color={isMorning ? "#E6F2FA" : baseTheme.keyColor}
        intensity={isMorning ? 2.1 : baseTheme.keyIntensity}
        position={[3.5, 6.2, 4.0]}
      />
      <directionalLight
        color={isMorning ? "#B9D8F0" : baseTheme.rimColor}
        intensity={baseTheme.rimIntensity}
        position={[-4.0, 4.0, -3.5]}
      />

      {/* Editorial Insert Card Shots */}
      {CARD_SHOTS.has(sid) ? (
        <EditorialCardStage
          cardTex={dyn.card.tex}
          sec={sec}
          accentColor={shot?.subtitle_accent_color ?? "#E5B454"}
        />
      ) : null}

      {/* Serambi Porch Shots (S01, S03, S04, S07, S08) */}
      {(sid === "S01" || sid === "S03" || sid === "S04" || sid === "S07" || sid === "S08") ? (
        <StiltHousePorchStage
          sec={sec}
          lanternLit={sid === "S08" ? lerp(0.72, 0.18, g) : sid === "S07" ? lerp(1.0, 0.6, g) : 1.0}
          crimsonTension={sid === "S04" || sid === "S08"}
          showTalamTable={sid === "S01" || sid === "S07"}
        >
          {sid === "S01" ? (
            <>
              <NoInkPlane args={[1.42, 2.36]} map={dyn.damar.tex} position={[-0.56, 1.20, 0.05]} />
              <NoInkPlane args={[1.42, 2.36]} map={dyn.host.tex} position={[0.56, 1.22, -0.22]} />
            </>
          ) : null}
          {sid === "S03" || sid === "S04" ? (
            <NoInkPlane args={[1.76, 2.94]} map={dyn.host.tex} position={[0.0, 1.48, 0.25]} />
          ) : null}
          {sid === "S07" ? (
            <>
              <NoInkPlane
                args={[1.46, 2.44]}
                map={dyn.damar.tex}
                position={[lerp(-0.35, -1.15, g), 1.24, lerp(0.15, 0.75, g)]}
              />
              <NoInkPlane args={[1.44, 2.40]} map={dyn.host.tex} position={[0.58, 1.22, -0.40]} />
            </>
          ) : null}
          {sid === "S08" ? (
            <NoInkPlane args={[1.66, 2.76]} map={dyn.host.tex} position={[0.0, 1.42, -0.4]} />
          ) : null}
        </StiltHousePorchStage>
      ) : null}

      {/* Mist Swallowing Wooden Bridge (S09) */}
      {sid === "S09" ? (
        <WoodenBridgeGateStage sec={sec} lanternLit={lerp(0.55, 0.12, g)} fogSurge={lerp(0.35, 0.95, g)}>
          <NoInkPlane
            args={[1.45, 2.42]}
            map={dyn.damar.tex}
            position={[0.0, 1.22, lerp(-1.2, 1.4, g)]}
          />
        </WoodenBridgeGateStage>
      ) : null}

      {/* Disoriented in Forest Fog (S10) & Closing Sumatra Twilight Hills (S19, S20) */}
      {(sid === "S10" || sid === "S19" || sid === "S20") ? (
        <ForestSlopeStage
          sec={sec}
          purpleShift={sid === "S10" ? 1 : 0}
          showDistantGlow={sid === "S20"}
          showAromaWisps={false}
          showDistantHouses={false}
        >
          {sid === "S10" ? (
            <NoInkPlane args={[1.66, 2.76]} map={dyn.damar.tex} position={[0.0, 1.38, 0.35]} />
          ) : null}
        </ForestSlopeStage>
      ) : null}

      {/* Villagers Beating Brass Talam & Shattering Mist Veil (S12, S13) */}
      {(sid === "S12" || sid === "S13") ? (
        <ForestBorderTorchStage sec={sec} shatterMist={sid === "S13"}>
          {sid === "S12" ? (
            <>
              <NoInkPlane args={[1.38, 2.30]} map={dyn.vill0.tex} position={[-0.64, 1.18, -0.28]} />
              <NoInkPlane args={[1.48, 2.46]} map={dyn.vill1.tex} position={[0.0, 1.26, 0.15]} />
              <NoInkPlane args={[1.38, 2.30]} map={dyn.vill2.tex} position={[0.64, 1.18, -0.28]} />
            </>
          ) : (
            <NoInkPlane args={[1.36, 2.26]} map={dyn.vill1.tex} position={[-0.52, 1.16, -1.5]} />
          )}
        </ForestBorderTorchStage>
      ) : null}

      {/* Cold Morning Breakthrough, Empty Ravine, & Village Lane (S14, S15, S17) */}
      {(sid === "S14" || sid === "S15" || sid === "S17") ? (
        <ColdMorningStage sec={sec} withVillageHouses={sid === "S17"}>
          {sid === "S14" ? (
            <NoInkPlane
              args={[1.58, 2.64]}
              map={dyn.damar.tex}
              position={[lerp(-0.95, 0.95, g), 1.32, 0.45]}
            />
          ) : null}
          {sid === "S15" ? (
            <NoInkPlane args={[1.46, 2.44]} map={dyn.damar.tex} position={[-0.35, 1.22, 0.8]} />
          ) : null}
          {sid === "S17" ? (
            <>
              <NoInkPlane args={[1.44, 2.40]} map={dyn.damar.tex} position={[-0.52, 1.22, 0.15]} />
              <NoInkPlane args={[1.44, 2.40]} map={dyn.elder.tex} position={[0.52, 1.22, -0.15]} />
            </>
          ) : null}
        </ColdMorningStage>
      ) : null}

      <EditorialPostStack
        enableInkPass
        inkColor={isMorning ? "#182433" : baseTheme.ink}
        inkStrength={0.50}
        widthNear={2.0}
        widthFar={0.9}
      />
    </>
  );
};

const Part2Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP014_ORANG_BUNIAN_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  let stamp: { topTag: string; mainLabel: string; accent: string } | null = null;
  if (sid === "S01") {
    stamp = {
      topTag: "TRADISI LISAN · FOLKLORE SUMATRA",
      mainLabel: "LEGENDA ORANG BUNIAN · PART 2",
      accent: "#E5B454",
    };
  } else if (sid === "S12") {
    stamp = {
      topTag: "TRADISI PENCARIAN DI RIMBA",
      mainLabel: "TABUHAN TALAM KUNINGAN",
      accent: "#F5C26B",
    };
  } else if (sid === "S15") {
    stamp = {
      topTag: "PAGI HARI · DUNIA NYATA",
      mainLabel: "TEBING RIMBA KOSONG",
      accent: "#94D2FF",
    };
  } else if (sid === "S20") {
    stamp = {
      topTag: "KEARIFAN LOKAL NUSANTARA",
      mainLabel: "CERITA RAKYAT MELAYU & MINANGKABAU",
      accent: "#E5B454",
    };
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {stamp ? <FolkloreTopStamp {...stamp} /> : null}
    </AbsoluteFill>
  );
};

export const Ep014OrangBunianP02Scene: React.FC<StandardEpisodeProps> = (props) => {
  return (
    <MoodyEpisodeShell
      {...props}
      words={EP014_ORANG_BUNIAN_P02_WORDS}
      timeline={EP014_ORANG_BUNIAN_P02_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_C"}
      themeGenre={props.themeGenre ?? "supernatural"}
      backgroundHex="#12131D"
      underSubtitleOverlay={<Part2Overlay />}
    >
      <Part2StageContent />
    </MoodyEpisodeShell>
  );
};
