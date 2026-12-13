/**
 * Siaran Pukul 01.12 — Part 5: Ruang di Atas Plafon
 * Episode ID: ep007_siaran_pukul_0112_p05 | Composition ID: Siaran0112Part05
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
import { evalCueImpulse, getActiveShot, getShotProgress } from "../../../lib/timeline";
import { drawGalihPortrait, drawHandLockInsert } from "../shared/characters";
import {
  ArchiveRoomStage,
  AtticCrawlspaceStage,
  CorridorStage,
  EvidenceCardStage,
} from "../shared/stages";
import { drawMarkerBeamNote, makeDynamicCanvas } from "../shared/textures";
import { EP007_SIARAN_PUKUL_0112_P05_TIMELINE } from "./timeline";
import { EP007_SIARAN_PUKUL_0112_P05_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP007_SIARAN_PUKUL_0112_P05_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "dim_slate");
  const impact = evalCueImpulse(EP007_SIARAN_PUKUL_0112_P05_TIMELINE.audio_cues, sec, { windowSec: 0.45 });

  const dyn = useMemo(
    () => ({
      char: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  if (sid === "S01") {
    drawGalihPortrait(dyn.char.ctx, 600, 1000, {
      theme: "flashlight_warm",
      expr: "focused_search",
      sec,
      headphones: "neck",
      lookY: -0.65,
      rimSide: 1,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawMarkerBeamNote(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawHandLockInsert(dyn.card.ctx, 768, 768, {
      mode: "lock_bolt",
      t: easeOutCubic(Math.min(1, Math.max(0, (u - 0.18) * 2.2))),
      locked: true,
      theme: "crimson_onair",
    });
    dyn.card.tex.needsUpdate = true;
  }

  // Apply camera & fog SYNCHRONOUSLY before EffectComposer renders (zero 1-frame stale camera on cuts!)
  scene.background = new THREE.Color(theme.bg);
  scene.fog = new THREE.FogExp2(theme.fog, sid === "S03" || sid === "S04" ? 0.085 : 0.055);
  const dx = Math.sin(sec * 1.1) * 0.025 + impact.hit * 0.05;
  if (sid === "S01") {
    camera.position.set(dx, 1.88, lerp(3.45, 2.75, u));
    camera.lookAt(0, 2.02, -0.5);
  } else if (sid === "S02") {
    // Climbing toward open ceiling vent grille
    camera.position.set(-0.2 + dx, lerp(1.9, 3.05, u), lerp(-1.2, -2.5, u));
    camera.lookAt(-0.38, 3.92, -3.95);
  } else if (sid === "S03") {
    // Sweeping cramped attic: folded blanket & dry coffee cups
    camera.position.set(lerp(-0.45, 0.35, u) + dx, 1.15, lerp(1.15, -0.15, u));
    camera.lookAt(0.05, 0.35, -2.55);
  } else if (sid === "S04") {
    // Parallel EXT 02 phone & glowing warm condenser mic
    camera.position.set(lerp(0.65, 0.25, u) + dx, 0.92, lerp(0.95, 0.2, u));
    camera.lookAt(0.45, 0.18, -1.1);
  } else if (sid === "S05") {
    // Dramatic high-angle / near-overhead reveal of coin-sized glowing peephole!
    camera.position.set(dx * 0.4, lerp(2.1, 1.35, u), lerp(0.65, 0.1, u));
    camera.lookAt(0.0, 0.03, -0.4);
  } else if (sid === "S06" || sid === "S07") {
    camera.position.set(dx * 0.5, 1.78, lerp(5.1, 4.25, easeOutCubic(u)));
    camera.lookAt(0, 1.66, 0);
  } else if (sid === "S08") {
    camera.position.set(dx, 1.72, lerp(2.5, 0.6, u));
    camera.lookAt(0, 1.85, -8.0);
  }
  camera.updateMatrixWorld();

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[2.2, 4.6, 3.4]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-2.8, 2.5, -2.2]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {sid === "S01" && (
        <ArchiveRoomStage
          sec={sec}
          focusZone="ceiling_vent"
          characterTex={dyn.char.tex}
          characterPos={[0, 1.88, -0.5]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {sid === "S02" && <ArchiveRoomStage sec={sec} focusZone="ceiling_vent" />}

      {(sid === "S03" || sid === "S04" || sid === "S05") && (
        <AtticCrawlspaceStage sec={sec} focusPeephole={sid === "S05"} />
      )}

      {(sid === "S06" || sid === "S07") && (
        <EvidenceCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={sid === "S07" ? "255, 68, 84" : "255, 206, 128"}
          tiltY={sid === "S06" ? -0.025 : 0.03}
        />
      )}

      {sid === "S08" && <CorridorStage sec={sec} endDoor="studio" onAirLit={u > 0.55} neonBrightness={0.62} />}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep007SiaranPukul0112P05Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP007_SIARAN_PUKUL_0112_P05_WORDS}
    timeline={EP007_SIARAN_PUKUL_0112_P05_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
