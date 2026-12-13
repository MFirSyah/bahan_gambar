/**
 * Siaran Pukul 01.12 — Part 2: Gerbang yang Tergembok
 * Episode ID: ep004_siaran_pukul_0112_p02 | Composition ID: Siaran0112Part02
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
import {
  drawGalihPortrait,
  drawGalihStandingBack,
  drawHandLockInsert,
  drawPakDarsoBooth,
} from "../shared/characters";
import { CorridorStage, EvidenceCardStage, NoInkPlane, RadioStudioStage } from "../shared/stages";
import {
  drawAnsweringMachine,
  drawRadioConsoleVU,
  drawSecurityMonitor,
  makeDynamicCanvas,
  makeHilltopVistaTex,
} from "../shared/textures";
import { EP004_SIARAN_PUKUL_0112_P02_TIMELINE } from "./timeline";
import { EP004_SIARAN_PUKUL_0112_P02_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP004_SIARAN_PUKUL_0112_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "dim_slate");
  const impact = evalCueImpulse(EP004_SIARAN_PUKUL_0112_P02_TIMELINE.audio_cues, sec, { windowSec: 0.4 });

  const dyn = useMemo(
    () => ({
      char: makeDynamicCanvas(600, 1000),
      vu: makeDynamicCanvas(512, 256),
      card: makeDynamicCanvas(768, 768),
      vista: makeHilltopVistaTex(),
    }),
    [],
  );

  drawRadioConsoleVU(dyn.vu.ctx, 512, 256, sec, sid === "S07" ? 0.65 : 0.14);
  dyn.vu.tex.needsUpdate = true;

  if (sid === "S01") {
    drawHandLockInsert(dyn.card.ctx, 768, 768, {
      mode: "lock_bolt",
      t: easeOutCubic(Math.min(1, u * 1.45)),
      locked: true,
      theme: "slate_corridor",
    });
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawPakDarsoBooth(dyn.char.ctx, 600, 1000, sec);
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawSecurityMonitor(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawGalihPortrait(dyn.char.ctx, 600, 1000, {
      theme: "slate_corridor",
      expr: "uneasy",
      sec,
      headphones: "neck",
      lookX: -0.15,
      rimSide: -1,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawAnsweringMachine(dyn.card.ctx, 768, 768, {
      msgLabel: "PESAN #04",
      sourceLabel: "EXT 02 · RUANG ARSIP",
      statusLabel: "NAPAS TERATUR · KLIK SAKELAR",
      sec,
      playing: true,
      accent: "#FF4A58",
    });
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawHandLockInsert(dyn.card.ctx, 768, 768, {
      mode: "auto_button",
      t: u,
      theme: "amber_studio",
    });
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S08") {
    drawGalihStandingBack(dyn.char.ctx, 600, 1000, {
      theme: "flashlight_warm",
      sec,
      speed: 4.5,
      hasFlashlight: true,
    });
    dyn.char.tex.needsUpdate = true;
  }

  // Breath condensation swells then slowly fades on RUANG ARSIP frosted glass!
  const condensation = sid === "S05" ? Math.sin(Math.min(1, u) * Math.PI) * 1.15 : 0;

  // Apply camera & fog SYNCHRONOUSLY before EffectComposer renders (prevents 1-frame stale camera on hard cuts!)
  scene.background = new THREE.Color(theme.bg);
  scene.fog = new THREE.FogExp2(theme.fog, sid === "S05" || sid === "S08" ? 0.065 : 0.042);
  const dx = Math.sin(sec * 1.0) * 0.022 + impact.hit * 0.04;
  if (sid === "S01" || sid === "S03" || sid === "S06" || sid === "S07") {
    camera.position.set(dx, 1.78, lerp(5.1, 4.35, easeOutCubic(u)));
    camera.lookAt(0, 1.66, 0);
  } else if (sid === "S02") {
    camera.position.set(lerp(0.18, -0.08, u) + dx, 1.98, lerp(4.1, 3.55, u));
    camera.lookAt(0, 1.88, -0.5);
  } else if (sid === "S04") {
    // Oppressive pull-in making the studio feel tiny
    camera.position.set(dx, 2.02, lerp(4.4, 3.25, u));
    camera.lookAt(0, 1.94, -0.45);
  } else if (sid === "S05") {
    // Tightening gaze onto RUANG ARSIP glass window condensation
    camera.position.set(dx * 0.5, 2.04, lerp(-3.3, -4.85, u));
    camera.lookAt(0.02, 2.0, -8.0);
  } else if (sid === "S08") {
    camera.position.set(dx, 1.68, lerp(3.4, 1.85, u));
    camera.lookAt(0, 1.45, -7.8);
  }
  camera.updateMatrixWorld();

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[3.0, 5.2, 4.0]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.2, 2.8, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S03" || sid === "S06" || sid === "S07") && (
        <EvidenceCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={sid === "S03" ? "110, 232, 195" : sid === "S06" ? "255, 72, 86" : "245, 190, 108"}
          tiltY={sid === "S03" ? -0.04 : 0.03}
        />
      )}

      {/* Gatehouse security booth insert for Pak Darso */}
      {sid === "S02" && (
        <group>
          <NoInkPlane args={[5.5, 6.6]} map={dyn.vista} position={[0, 2.1, -2.9]} transparent={false} />
          <mesh position={[-1.7, 2.0, -1.6]}>
            <boxGeometry args={[1.2, 4.5, 0.35]} />
            <meshToonMaterial color="#182233" />
          </mesh>
          <mesh position={[1.7, 2.0, -1.6]}>
            <boxGeometry args={[1.2, 4.5, 0.35]} />
            <meshToonMaterial color="#182233" />
          </mesh>
          <mesh position={[0, 0.45, 0.3]}>
            <boxGeometry args={[3.6, 1.1, 1.0]} />
            <meshToonMaterial color="#252E3B" />
          </mesh>
          <NoInkPlane args={[1.95, 3.25]} map={dyn.char.tex} position={[0, 1.92, -0.4]} depthWrite={false} />
        </group>
      )}

      {sid === "S04" && (
        <RadioStudioStage
          sec={sec}
          onAirLit={false}
          vuTex={dyn.vu.tex}
          mugState="shattered"
          lampBrightness={0.62}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.92, -0.45]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {sid === "S05" && (
        <CorridorStage sec={sec} endDoor="archive" neonBrightness={0.76} condensation={condensation} />
      )}

      {sid === "S08" && (
        <CorridorStage
          sec={sec}
          endDoor="archive"
          neonBrightness={0.52}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.22, lerp(0.8, -1.6, u)]}
          flashlightOn
        />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep004SiaranPukul0112P02Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP004_SIARAN_PUKUL_0112_P02_WORDS}
    timeline={EP004_SIARAN_PUKUL_0112_P02_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
