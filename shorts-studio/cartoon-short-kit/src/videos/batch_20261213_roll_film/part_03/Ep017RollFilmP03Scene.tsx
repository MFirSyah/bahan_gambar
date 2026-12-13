/**
 * Roll Film Tanpa Pemilik — Part 3: Bingkai Nomor Dua Belas (Finale)
 * Episode ID: ep017_roll_film_p03 | Composition ID: RollFilmPart03
 * Niche: Horor & Misteri Psikologis (fiction) | Subtitle: PRESET_B (horror, no-box)
 * Voice: Arnold (GeraiKita elevenlabs-tts, single third-person Indonesian narrator)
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
import { MysteryTopStamp } from "../shared/MysteryTopStamp";
import { computeRollFilmCameraPose } from "../shared/cameraRig";
import {
  drawBima,
  drawBimaOtsSilhouette,
  drawRaincoatPhotographer,
} from "../shared/characters";
import {
  DarkroomStage,
  EditorialCardStage,
  LightboxStage,
  NoInkPlane,
  ShopFrontAlleyStage,
} from "../shared/stages";
import {
  drawFrame12ClippingCard,
  drawSafeDial1984Card,
  drawSedanNegativeCard,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP017_ROLL_FILM_P03_TIMELINE } from "./timeline";
import { EP017_ROLL_FILM_P03_WORDS } from "./words";

const CARD_SHOTS = new Set(["S03", "S04", "S06", "S09", "S10"]);
const LIGHTBOX_SHOTS = new Set(["S08", "S11"]);
const SHOP_SHOTS = new Set(["S12", "S13", "S14", "S15"]);

const RollFilmCameraSync: React.FC<{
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

const Part3StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP017_ROLL_FILM_P03_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "crimson_twist");
  const cameraPose = computeRollFilmCameraPose(3, sid, u);
  const fogDensity = CARD_SHOTS.has(sid) ? 0.014 : SHOP_SHOTS.has(sid) ? 0.026 : 0.022;

  // Controlled dramatic camera flash envelope in S13 & fading in S14 (strictly below 0.93 QA white ceiling!)
  const flash01 =
    sid === "S13"
      ? Math.sin(smoothstep(0.18, 0.72, u) * Math.PI) * 0.85
      : sid === "S14"
        ? (1 - smoothstep(0.0, 0.75, u)) * 0.42
        : 0;

  const dyn = useMemo(
    () => ({
      bima: makeDynamicCanvas(600, 1000),
      stranger: makeDynamicCanvas(600, 1000),
      otsFg: makeDynamicCanvas(600, 800),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  useMemo(() => {
    drawBimaOtsSilhouette(dyn.otsFg.ctx, 600, 800);
    dyn.otsFg.tex.needsUpdate = true;
  }, [dyn]);

  // Redraw active editorial evidence card
  if (sid === "S03" || sid === "S04") {
    drawFrame12ClippingCard(dyn.card.ctx, 768, 768, sid === "S04" ? 0.95 : u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawSafeDial1984Card(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S09" || sid === "S10") {
    drawSedanNegativeCard(dyn.card.ctx, 768, 768, sid === "S10" ? 0.95 : u, sec);
    dyn.card.tex.needsUpdate = true;
  }

  // Redraw character billboards
  if (sid === "S01") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "holding_key",
      expression: "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "developing_tray",
      expression: "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S05") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "kneel_safe",
      expression: "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S08" || sid === "S11") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "lightbox_white",
      sec,
      pose: "hold_negative",
      expression: sid === "S11" ? "syok" : "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S13") {
    drawRaincoatPhotographer(dyn.stranger.ctx, 600, 1000, sec, flash01);
    dyn.stranger.tex.needsUpdate = true;
  } else if (sid === "S14") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: flash01 > 0.15 ? "flash_shock" : "cold_slate",
      sec,
      pose: "flash_squint",
      expression: "silau",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S16") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "hold_negative",
      expression: "syok",
    });
    dyn.bima.tex.needsUpdate = true;
  }

  const isDarkroomShot = !CARD_SHOTS.has(sid) && !LIGHTBOX_SHOTS.has(sid) && !SHOP_SHOTS.has(sid);
  const safeOpen01 =
    sid === "S07" ? easeOutCubic(smoothstep(0.08, 0.85, u)) : sid === "S16" ? 0.85 : 0.0;

  return (
    <>
      <RollFilmCameraSync
        pose={cameraPose}
        bgHex={theme.bg}
        fogHex={theme.fog}
        fogDensity={fogDensity}
      />

      <ambientLight color={theme.ambient} intensity={Math.max(0.76, theme.ambientIntensity)} />
      <directionalLight color={theme.keyColor} intensity={theme.keyIntensity} position={[3.2, 5.8, 3.8]} />
      <directionalLight color={theme.rimColor} intensity={theme.rimIntensity} position={[-3.6, 3.8, -3.0]} />

      {CARD_SHOTS.has(sid) ? (
        <EditorialCardStage
          cardTex={dyn.card.tex}
          sec={sec}
          accentColor={shot?.subtitle_accent_color ?? "#E53946"}
        />
      ) : null}

      {LIGHTBOX_SHOTS.has(sid) ? (
        <LightboxStage sec={sec}>
          <NoInkPlane
            args={sid === "S11" ? [1.72, 2.86] : [1.56, 2.60]}
            map={dyn.bima.tex}
            position={[0.0, sid === "S11" ? 1.44 : 1.32, sid === "S11" ? -0.45 : -0.82]}
          />
        </LightboxStage>
      ) : null}

      {SHOP_SHOTS.has(sid) ? (
        <ShopFrontAlleyStage
          sec={sec}
          exteriorMode={sid === "S13" || sid === "S15"}
          lampsOn={sid === "S15"}
          flash01={flash01}
        >
          {sid === "S12" ? (
            <NoInkPlane
              args={[2.08, 2.76]}
              map={dyn.otsFg.tex}
              fog={false}
              position={[-1.02, 1.35, 1.55]}
              renderOrder={8}
            />
          ) : null}
          {sid === "S13" ? (
            <NoInkPlane
              args={[1.60, 2.66]}
              map={dyn.stranger.tex}
              depthWrite={false}
              renderOrder={11}
              position={[0.0, 1.34, -1.75]}
            />
          ) : null}
          {sid === "S14" ? (
            <NoInkPlane args={[1.70, 2.84]} map={dyn.bima.tex} position={[0.0, 1.42, -0.35]} />
          ) : null}
        </ShopFrontAlleyStage>
      ) : null}

      {isDarkroomShot ? (
        <DarkroomStage
          sec={sec}
          safeOpen01={safeOpen01}
          highlightSafe={sid === "S05" || sid === "S07"}
        >
          {sid === "S01" ? (
            <NoInkPlane args={[1.60, 2.66]} map={dyn.bima.tex} position={[0.0, 1.32, -0.85]} />
          ) : null}
          {sid === "S02" ? (
            <NoInkPlane args={[1.54, 2.56]} map={dyn.bima.tex} position={[0.0, 1.28, -1.25]} />
          ) : null}
          {sid === "S05" ? (
            <NoInkPlane args={[1.48, 2.46]} map={dyn.bima.tex} position={[-0.15, 1.05, -1.35]} />
          ) : null}
          {sid === "S16" ? (
            <NoInkPlane
              args={[1.52, 2.54]}
              map={dyn.bima.tex}
              position={[0.0, lerp(1.28, 1.24, u), -1.05]}
            />
          ) : null}
        </DarkroomStage>
      ) : null}

      <EditorialPostStack
        enableInkPass
        inkColor={theme.ink}
        inkStrength={0.50}
        widthNear={2.0}
        widthFar={0.85}
      />
    </>
  );
};

const Part3Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP017_ROLL_FILM_P03_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  let stamp: { topTag: string; mainLabel: string; accent: string } | null = null;
  if (sid === "S01") {
    stamp = {
      topTag: "ROLL FILM TANPA PEMILIK · PART 3 (TAMAT)",
      mainLabel: "BINGKAI NOMOR DUA BELAS",
      accent: "#E53946",
    };
  } else if (sid === "S16") {
    stamp = {
      topTag: "KIOS FOTO 1984 · SELESAI",
      mainLabel: "ROLL FILM TANPA PEMILIK",
      accent: "#E53946",
    };
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {stamp ? <MysteryTopStamp {...stamp} /> : null}
    </AbsoluteFill>
  );
};

export const Ep017RollFilmP03Scene: React.FC<StandardEpisodeProps> = (props) => {
  return (
    <MoodyEpisodeShell
      {...props}
      words={EP017_ROLL_FILM_P03_WORDS}
      timeline={EP017_ROLL_FILM_P03_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
      themeGenre={props.themeGenre ?? "horror"}
      backgroundHex="#151220"
      underSubtitleOverlay={<Part3Overlay />}
    >
      <Part3StageContent />
    </MoodyEpisodeShell>
  );
};
