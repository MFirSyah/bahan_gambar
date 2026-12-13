/**
 * Roll Film Tanpa Pemilik — Part 2: Kotak Kedap Cahaya
 * Episode ID: ep016_roll_film_p02 | Composition ID: RollFilmPart02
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
import { computeRollFilmCameraPose, smoothGlide } from "../shared/cameraRig";
import { drawBima } from "../shared/characters";
import {
  DarkroomStage,
  EditorialCardStage,
  LightboxStage,
  NoInkPlane,
} from "../shared/stages";
import {
  drawLoupeEdgeCard,
  drawNegativeStripCard,
  drawPassThroughKeyCard,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP016_ROLL_FILM_P02_TIMELINE } from "./timeline";
import { EP016_ROLL_FILM_P02_WORDS } from "./words";

const CARD_SHOTS = new Set(["S04", "S06", "S09", "S11", "S14", "S16"]);
const LIGHTBOX_SHOTS = new Set(["S03", "S05", "S08"]);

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

const Part2StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP016_ROLL_FILM_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const g = smoothGlide(u);
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "crimson_twist");
  const cameraPose = computeRollFilmCameraPose(2, sid, u);
  const fogDensity = CARD_SHOTS.has(sid) ? 0.014 : 0.022;

  const dyn = useMemo(
    () => ({
      bima: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  // Redraw active editorial evidence card
  if (sid === "S04" || sid === "S06") {
    drawNegativeStripCard(dyn.card.ctx, 768, 768, sid === "S06" ? lerp(0.42, 0.96, u) : u * 0.55, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S09" || sid === "S11") {
    drawLoupeEdgeCard(dyn.card.ctx, 768, 768, u, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S14" || sid === "S16") {
    drawPassThroughKeyCard(dyn.card.ctx, 768, 768, sid === "S16" ? 0.95 : u, sec);
    dyn.card.tex.needsUpdate = true;
  }

  // Redraw Bima portrait
  if (sid === "S01") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "frozen_tongs",
      expression: "syok",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "lock_door",
      facingRight: false,
      expression: "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S03" || sid === "S05" || sid === "S08") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "lightbox_white",
      sec,
      pose: "lightbox_loupe",
      expression: sid === "S08" ? "syok" : "curiga",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S12") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "open_box",
      facingRight: true,
      expression: "tegang",
    });
    dyn.bima.tex.needsUpdate = true;
  } else if (sid === "S15") {
    drawBima(dyn.bima.ctx, 600, 1000, {
      theme: "crimson_darkroom",
      sec,
      pose: "holding_key",
      expression: "syok",
    });
    dyn.bima.tex.needsUpdate = true;
  }

  const isDarkroomShot = !CARD_SHOTS.has(sid) && !LIGHTBOX_SHOTS.has(sid);
  const boxOpen01 =
    sid === "S12"
      ? easeOutCubic(smoothstep(0.12, 0.88, u))
      : sid === "S13" || sid === "S15"
        ? 1.0
        : 0.0;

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

      {LIGHTBOX_SHOTS.has(sid) ? (
        <LightboxStage sec={sec}>
          <NoInkPlane
            args={sid === "S08" ? [1.70, 2.84] : [1.56, 2.60]}
            map={dyn.bima.tex}
            position={[0.0, sid === "S08" ? 1.42 : 1.32, sid === "S08" ? -0.42 : -0.78]}
          />
        </LightboxStage>
      ) : null}

      {isDarkroomShot ? (
        <DarkroomStage
          sec={sec}
          boxOpen01={boxOpen01}
          highlightSafe={sid === "S07"}
          highlightBox={sid === "S10" || sid === "S12" || sid === "S13"}
          doorLockedGlow={sid === "S02"}
        >
          {sid === "S01" ? (
            <NoInkPlane args={[1.56, 2.60]} map={dyn.bima.tex} position={[0.0, 1.30, -0.95]} />
          ) : null}
          {sid === "S02" ? (
            <NoInkPlane args={[1.56, 2.60]} map={dyn.bima.tex} position={[-2.2, 1.30, -0.45]} />
          ) : null}
          {sid === "S12" ? (
            <NoInkPlane
              args={[1.54, 2.56]}
              map={dyn.bima.tex}
              position={[lerp(1.45, 2.15, g), 1.28, -1.15]}
            />
          ) : null}
          {sid === "S15" ? (
            <NoInkPlane args={[1.68, 2.80]} map={dyn.bima.tex} position={[0.0, 1.40, -0.35]} />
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

const Part2Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP016_ROLL_FILM_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  let stamp: { topTag: string; mainLabel: string; accent: string } | null = null;
  if (sid === "S01") {
    stamp = {
      topTag: "ROLL FILM TANPA PEMILIK · PART 2",
      mainLabel: "KOTAK KEDAP CAHAYA",
      accent: "#E53946",
    };
  } else if (sid === "S10") {
    stamp = {
      topTag: "DINDING PEMISAH KONTER",
      mainLabel: "KOTAK SERAH-TERIMA FILM",
      accent: "#EAB34B",
    };
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {stamp ? <MysteryTopStamp {...stamp} /> : null}
    </AbsoluteFill>
  );
};

export const Ep016RollFilmP02Scene: React.FC<StandardEpisodeProps> = (props) => {
  return (
    <MoodyEpisodeShell
      {...props}
      words={EP016_ROLL_FILM_P02_WORDS}
      timeline={EP016_ROLL_FILM_P02_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
      themeGenre={props.themeGenre ?? "horror"}
      backgroundHex="#151220"
      underSubtitleOverlay={<Part2Overlay />}
    >
      <Part2StageContent />
    </MoodyEpisodeShell>
  );
};
