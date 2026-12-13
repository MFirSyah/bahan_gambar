/**
 * Siaran Pukul 01.12 — Part 4: Catatan Kebiasaan
 * Episode ID: ep006_siaran_pukul_0112_p04 | Composition ID: Siaran0112Part04
 */
import React, { useEffect, useMemo } from "react";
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
import {
  drawDismissalLetter,
  drawHabitNotebook,
  drawTapeReelLabel,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP006_SIARAN_PUKUL_0112_P04_TIMELINE } from "./timeline";
import { EP006_SIARAN_PUKUL_0112_P04_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP006_SIARAN_PUKUL_0112_P04_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "amber_hall");

  const dyn = useMemo(
    () => ({
      char: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  if (sid === "S01") {
    drawTapeReelLabel(dyn.card.ctx, 768, 768, sec, true);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawGalihStandingBack(dyn.char.ctx, 600, 1000, {
      theme: "flashlight_warm",
      sec,
      speed: 0,
      hasFlashlight: true,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawHabitNotebook(dyn.card.ctx, 768, 768, -1);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    const hi = u < 0.34 ? 0 : u < 0.67 ? 1 : 3;
    drawHabitNotebook(dyn.card.ctx, 768, 768, hi);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S05") {
    drawGalihPortrait(dyn.char.ctx, 600, 1000, {
      theme: "crimson_onair",
      expr: "dread_frozen",
      sec,
      headphones: "neck",
      lookY: -0.35,
      rimSide: -1,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawDismissalLetter(dyn.card.ctx, 768, 768);
    dyn.card.tex.needsUpdate = true;
  }

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.062);
    const dx = Math.sin(sec * 0.9) * 0.022;
    if (sid === "S01" || sid === "S03" || sid === "S04" || sid === "S06") {
      camera.position.set(dx * 0.5, 1.78, lerp(5.12, 4.25, easeOutCubic(u)));
      camera.lookAt(0, 1.66, 0);
    } else if (sid === "S02") {
      camera.position.set(lerp(0.3, -0.1, u), 1.68, lerp(2.9, 1.7, u));
      camera.lookAt(-0.4, 1.25, -3.5);
    } else if (sid === "S05") {
      camera.position.set(-0.18 + dx, 1.98, lerp(3.2, 2.55, u));
      camera.lookAt(0, 1.96, -0.5);
    } else if (sid === "S07") {
      // Dramatic low-angle tilt UP following rerouted EXT 02 cable straight into loose ceiling vent!
      camera.position.set(-0.2 + dx, lerp(1.55, 2.35, u), lerp(-0.8, -1.65, u));
      camera.lookAt(-0.38, lerp(1.85, 3.88, easeOutCubic(u)), -4.15);
    }
  }, [camera, scene, theme.bg, theme.fog, sid, u, sec]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[2.4, 4.8, 3.6]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.0, 2.6, -2.0]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S03" || sid === "S04" || sid === "S06") && (
        <EvidenceCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={sid === "S06" ? "255, 86, 98" : "245, 198, 120"}
          tiltY={sid === "S04" ? -0.02 : 0.035}
        />
      )}

      {sid === "S02" && (
        <ArchiveRoomStage sec={sec} focusZone="wide" characterTex={dyn.char.tex} characterPos={[-0.3, 1.22, 0.2]} />
      )}

      {sid === "S05" && (
        <ArchiveRoomStage
          sec={sec}
          focusZone="wide"
          characterTex={dyn.char.tex}
          characterPos={[0, 1.88, -0.5]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {sid === "S07" && <ArchiveRoomStage sec={sec} focusZone="ceiling_vent" />}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep006SiaranPukul0112P04Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP006_SIARAN_PUKUL_0112_P04_WORDS}
    timeline={EP006_SIARAN_PUKUL_0112_P04_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
