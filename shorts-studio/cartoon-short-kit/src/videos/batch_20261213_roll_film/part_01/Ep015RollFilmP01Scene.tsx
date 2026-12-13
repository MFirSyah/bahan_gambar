/**
 * Roll Film Tanpa Pemilik — Part 1: Amplop di Bawah Pintu
 * Episode ID: ep015_roll_film_p01 | Composition ID: RollFilmPart01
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
  lerp,
  resolveEditorialTheme,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { MysteryTopStamp } from "../shared/MysteryTopStamp";
import { computeRollFilmCameraPose, smoothGlide } from "../shared/cameraRig";
import {
  drawBima,
  drawBimaOtsSilhouette,
  drawRaincoatPhotographer,
} from "../shared/characters";
import {
  DarkroomStage,
  EditorialCardStage,
  NoInkPlane,
  ShopFrontAlleyStage,
} from "../shared/stages";
import {
  drawDevelopingPhotoCard,
  drawEnvelopeRollCard,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP015_ROLL_FILM_P01_TIMELINE } from "./timeline";
import { EP015_ROLL_FILM_P01_WORDS } from "./words";

const CARD_SHOTS = new Set(["S03", "S09", "S11", "S12", "S15", "S18"]);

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

const Part1StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP015_ROLL_FILM_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const g = smoothGlide(u);
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "crimson_twist");
  const cameraPose = computeRollFilmCameraPose(1, sid, u);
  const fogDensity = CARD_SHOTS.has(sid) ? 0.014 : sid === "S01" || sid === "S10" ? 0.028 : 0.022;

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

  // Deterministic redraw of active 2D editorial evidence cards
  if (sid === "S03") {
    drawEnvelopeRollCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S09") {
    drawDevelopingPhotoCard(dyn.card.ctx, 768, 768, u, sec, "shop_front");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S11") {
    drawDevelopingPhotoCard(dyn.card.ctx, 768, 768, u, sec, "counter_dark");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S12") {
    drawDevelopingPhotoCard(dyn.card.ctx, 768, 768, u, sec, "corridor_dark");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S15" || sid === "S18") {
    drawDevelopingPhotoCard(
      dyn.card.ctx,
      768,
      768,
      sid === "S18" ? 0.95 : u,
      sec,
      "bima_back_calendar",
    );
    dyn.card.tex.needsUpdate = true;
  }

  // Deterministic redraw of character billboards
  if (sid === "S04") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "amber_rain",
      sec,
      pose: "holding_envelope",
      expression: "curiga",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "cold_slate",
      sec,
      pose: "lock_door",
      facingRight: false,
      expression: "tenang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S07" || sid === "S08") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "developing_tray",
      expression: "tenang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S10") {
    drawRaincoatPhotographer(dyn.stranger.ctx, 600, 1000, sec, 0);
    dyn.stranger.tex.needsUpdate = true;
  } else if (sid === "S13" || sid === "S14" || sid === "S17") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "frozen_tongs",
      expression: sid === "S13" ? "tegang" : "syok",
    });
    dyn.bima.tex.needsUpdate = true;
  }

  const isShopShot = sid === "S01" || sid === "S02" || sid === "S04" || sid === "S05" || sid === "S10";
  const isDarkroomShot =
    sid === "S06" || sid === "S07" || sid === "S08" || sid === "S13" || sid === "S14" || sid === "S16" || sid === "S17";

  return (
    <>
      <RollFilmCameraSync
        pose={cameraPose}
        bgHex={theme.bg}
        fogHex={theme.fog}
        fogDensity={fogDensity}
      />

      <ambientLight color={theme.ambient} intensity={Math.max(0.75, theme.ambientIntensity)} />
      <directionalLight color={theme.keyColor} intensity={theme.keyIntensity} position={[3.2, 5.8, 3.8]} />
      <directionalLight color={theme.rimColor} intensity={theme.rimIntensity} position={[-3.6, 3.8, -3.0]} />

      {CARD_SHOTS.has(sid) ? (
        <EditorialCardStage
          cardTex={dyn.card.tex}
          sec={sec}
          accentColor={shot?.subtitle_accent_color ?? "#E53946"}
        />
      ) : null}

      {isShopShot ? (
        <ShopFrontAlleyStage
          sec={sec}
          exteriorMode={sid === "S01" || sid === "S10"}
          lampsOn={sid !== "S10"}
          showEnvelopeAtDoor={sid === "S02"}
        >
          {sid === "S04" ? (
            <NoInkPlane args={[1.55, 2.58]} map={dyn.bima.tex} position={[0.0, 1.30, -0.45]} />
          ) : null}
          {sid === "S05" ? (
            <NoInkPlane
              args={[2.1, 2.8]}
              map={dyn.otsFg.tex}
              fog={false}
              position={[-1.02, 1.35, 1.55]}
              renderOrder={8}
            />
          ) : null}
          {sid === "S10" ? (
            <NoInkPlane
              args={[1.52, 2.54]}
              map={dyn.stranger.tex}
              depthWrite={false}
              renderOrder={9}
              position={[lerp(-0.25, 0.12, g), 1.28, -1.65]}
            />
          ) : null}
        </ShopFrontAlleyStage>
      ) : null}

      {isDarkroomShot ? (
        <DarkroomStage sec={sec} doorLockedGlow={sid === "S06"}>
          {sid === "S06" ? (
            <NoInkPlane args={[1.52, 2.54]} map={dyn.bima.tex} position={[-2.25, 1.28, -0.45]} />
          ) : null}
          {sid === "S07" ? (
            <NoInkPlane args={[1.45, 2.42]} map={dyn.bima.tex} position={[lerp(-0.9, -0.15, g), 1.22, -1.05]} />
          ) : null}
          {sid === "S08" ? (
            <NoInkPlane args={[1.54, 2.56]} map={dyn.bima.tex} position={[0.0, 1.28, -1.25]} />
          ) : null}
          {sid === "S13" ? (
            <NoInkPlane args={[1.60, 2.66]} map={dyn.bima.tex} position={[0.05, 1.33, -1.05]} />
          ) : null}
          {sid === "S14" ? (
            <NoInkPlane args={[1.74, 2.90]} map={dyn.bima.tex} position={[0.0, 1.44, -0.35]} />
          ) : null}
          {sid === "S17" ? (
            <NoInkPlane args={[1.48, 2.46]} map={dyn.bima.tex} position={[0.0, 1.24, -1.15]} />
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

const Part1Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP015_ROLL_FILM_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  let stamp: { topTag: string; mainLabel: string; accent: string } | null = null;
  if (sid === "S01") {
    stamp = {
      topTag: "HOROR & MISTERI PSIKOLOGIS · PART 1",
      mainLabel: "ROLL FILM TANPA PEMILIK",
      accent: "#E53946",
    };
  } else if (sid === "S07") {
    stamp = {
      topTag: "KIOS FOTO 1984 · MALAM HUJAN",
      mainLabel: "KAMAR GELAP · PUKUL 21.05",
      accent: "#FF5765",
    };
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {stamp ? <MysteryTopStamp {...stamp} /> : null}
    </AbsoluteFill>
  );
};

export const Ep015RollFilmP01Scene: React.FC<StandardEpisodeProps> = (props) => {
  return (
    <MoodyEpisodeShell
      {...props}
      words={EP015_ROLL_FILM_P01_WORDS}
      timeline={EP015_ROLL_FILM_P01_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
      themeGenre={props.themeGenre ?? "horror"}
      backgroundHex="#151220"
      underSubtitleOverlay={<Part1Overlay />}
    >
      <Part1StageContent />
    </MoodyEpisodeShell>
  );
};
