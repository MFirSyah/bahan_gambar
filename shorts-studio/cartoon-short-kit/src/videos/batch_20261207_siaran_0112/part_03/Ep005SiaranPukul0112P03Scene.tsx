/**
 * Siaran Pukul 01.12 — Part 3: Kabel yang Terputus
 * Episode ID: ep005_siaran_pukul_0112_p03 | Composition ID: Siaran0112Part03
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  easeOutCubic,
  lerp,
  resolveEditorialTheme,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { drawGalihPortrait, drawGalihStandingBack } from "../shared/characters";
import { ArchiveRoomStage, EvidenceCardStage } from "../shared/stages";
import { drawCutPhoneWall, drawTapeReelLabel, makeDynamicCanvas } from "../shared/textures";
import { EP005_SIARAN_PUKUL_0112_P03_TIMELINE } from "./timeline";
import { EP005_SIARAN_PUKUL_0112_P03_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP005_SIARAN_PUKUL_0112_P03_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "dim_slate");

  const dyn = useMemo(
    () => ({
      char: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  if (sid === "S01" || sid === "S04") {
    drawGalihStandingBack(dyn.char.ctx, 600, 1000, {
      theme: "flashlight_warm",
      sec,
      speed: sid === "S01" ? 3.2 : 0,
      hasFlashlight: true,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawGalihPortrait(dyn.char.ctx, 600, 1000, {
      theme: "flashlight_warm",
      expr: "dread_frozen",
      sec,
      headphones: "neck",
      lookX: -0.25,
      rimSide: 1,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawCutPhoneWall(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S06" || sid === "S07") {
    drawTapeReelLabel(dyn.card.ctx, 768, 768, sec, sid === "S07");
    dyn.card.tex.needsUpdate = true;
  }

  // Apply camera & fog SYNCHRONOUSLY before EffectComposer renders (zero 1-frame stale camera on cuts!)
  scene.background = new THREE.Color(theme.bg);
  scene.fog = new THREE.FogExp2(theme.fog, 0.068);
  const dx = Math.sin(sec * 0.9) * 0.025;
  if (sid === "S01") {
    camera.position.set(dx, 1.72, lerp(3.4, 2.0, u));
    camera.lookAt(-0.1, 1.68, -4.4);
  } else if (sid === "S02") {
    camera.position.set(0.2 + dx, 1.98, lerp(3.15, 2.55, u));
    camera.lookAt(0, 1.94, -0.5);
  } else if (sid === "S03" || sid === "S06" || sid === "S07") {
    camera.position.set(dx * 0.5, 1.78, lerp(5.15, 4.28, easeOutCubic(u)));
    camera.lookAt(0, 1.66, 0);
  } else if (sid === "S04") {
    // Wide high-angle diorama stressing zero windows / locked room
    camera.position.set(lerp(-0.4, 0.4, u), 2.55, lerp(2.8, 2.1, u));
    camera.lookAt(0, 1.45, -4.2);
  } else if (sid === "S05") {
    // Push-in to open steel fuse box & red breaker!
    camera.position.set(lerp(0.1, 0.48, u) + dx, lerp(1.9, 1.84, u), lerp(-0.4, -2.05, u));
    camera.lookAt(0.45, 1.85, -4.46);
  }
  camera.updateMatrixWorld();

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[2.2, 4.8, 3.8]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.0, 2.6, -2.0]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S04" || sid === "S05") && (
        <ArchiveRoomStage
          sec={sec}
          focusZone={sid === "S05" ? "fusebox" : "wide"}
          characterTex={sid === "S05" ? undefined : dyn.char.tex}
          characterPos={sid === "S01" ? [-0.32, 1.22, lerp(0.8, -0.4, u)] : [-0.45, 1.22, -0.3]}
        />
      )}

      {sid === "S02" && (
        <ArchiveRoomStage
          sec={sec}
          focusZone="wide"
          characterTex={dyn.char.tex}
          characterPos={[0, 1.88, -0.5]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {(sid === "S03" || sid === "S06" || sid === "S07") && (
        <EvidenceCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={sid === "S03" ? "255, 86, 100" : "245, 190, 110"}
          tiltY={sid === "S06" ? 0.04 : -0.03}
        />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep005SiaranPukul0112P03Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP005_SIARAN_PUKUL_0112_P03_WORDS}
    timeline={EP005_SIARAN_PUKUL_0112_P03_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
