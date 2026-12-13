/**
 * Siaran Pukul 01.12 — Part 6 (FINALE): Lampu ON AIR yang Menyala
 * Episode ID: ep008_siaran_pukul_0112_p06 | Composition ID: Siaran0112Part06
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  clamp01,
  easeInOutSine,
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
  drawRendraDouble,
} from "../shared/characters";
import { CorridorStage, EvidenceCardStage, RadioStudioStage } from "../shared/stages";
import {
  drawRadioConsoleVU,
  drawSpeakerGrillWave,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP008_SIARAN_PUKUL_0112_P06_TIMELINE } from "./timeline";
import { EP008_SIARAN_PUKUL_0112_P06_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP008_SIARAN_PUKUL_0112_P06_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "crimson_twist");
  const impact = evalCueImpulse(EP008_SIARAN_PUKUL_0112_P06_TIMELINE.audio_cues, sec, {
    windowSec: 0.4,
    decayRate: 15,
  });

  const dyn = useMemo(
    () => ({
      char: makeDynamicCanvas(600, 1000),
      hand: makeDynamicCanvas(600, 768),
      vu: makeDynamicCanvas(512, 256),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  drawRadioConsoleVU(dyn.vu.ctx, 512, 256, sec, 0.92);
  dyn.vu.tex.needsUpdate = true;

  if (sid === "S01") {
    drawGalihStandingBack(dyn.char.ctx, 600, 1000, {
      theme: "crimson_onair",
      sec,
      speed: 9.2, // Urgent sprint!
      hasFlashlight: true,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawHandLockInsert(dyn.card.ctx, 768, 768, {
      mode: "lock_bolt",
      t: 1,
      locked: true,
      theme: "crimson_onair",
    });
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawSpeakerGrillWave(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawGalihPortrait(dyn.char.ctx, 600, 1000, {
      theme: "crimson_onair",
      expr: "dread_frozen",
      sec,
      headphones: "neck",
      lookX: 0.15,
      rimSide: 1,
    });
    dyn.char.tex.needsUpdate = true;
  } else if (sid === "S05" || sid === "S06") {
    // Rendra wearing IDENTICAL olive-brown corduroy jacket behind studio mic!
    drawRendraDouble(dyn.char.ctx, 600, 1000, {
      sec,
      raiseMugT: sid === "S06" ? easeInOutSine(clamp01(u * 1.35)) : 0,
      turnLookX: sid === "S06" ? lerp(-0.5, 0.0, easeOutCubic(clamp01((u - 0.25) / 0.55))) : -0.55,
    });
    dyn.char.tex.needsUpdate = true;
    if (sid === "S05") {
      drawHandLockInsert(dyn.hand.ctx, 600, 768, {
        mode: "pound_glass",
        t: u,
        theme: "crimson_onair",
      });
      dyn.hand.tex.needsUpdate = true;
    }
  } else if (sid === "S07") {
    drawGalihStandingBack(dyn.char.ctx, 600, 1000, {
      theme: "crimson_onair",
      sec,
      speed: 0, // Defeated, locked out in lonely corridor
      hasFlashlight: false,
    });
    dyn.char.tex.needsUpdate = true;
  }

  // Apply camera & fog SYNCHRONOUSLY before EffectComposer renders (zero 1-frame stale camera on cuts!)
  scene.background = new THREE.Color(theme.bg);
  scene.fog = new THREE.FogExp2(theme.fog, sid === "S01" || sid === "S07" ? 0.068 : 0.042);
  const dx = Math.sin(sec * 1.2) * 0.02 + impact.hit * 0.055;
  const dy = Math.cos(sec * 0.9) * 0.015;
  if (sid === "S01") {
    // Dynamic sprint tracking toward glowing red ON AIR studio door (ON AIR visible from Frame 0!)
    const bob = Math.abs(Math.sin(sec * 9.2)) * 0.04;
    camera.position.set(dx, 1.92 + bob, lerp(4.5, 0.8, u));
    camera.lookAt(0, 1.72, -8.0);
  } else if (sid === "S02" || sid === "S03") {
    camera.position.set(dx, 1.78 + dy, lerp(5.05, 4.25, easeOutCubic(u)));
    camera.lookAt(0, 1.66, 0);
  } else if (sid === "S04") {
    camera.position.set(0.18 + dx, 1.98, lerp(3.3, 2.55, u));
    camera.lookAt(0, 1.96, -0.5);
  } else if (sid === "S05") {
    // Outside fogged studio glass pounding helplessly
    camera.position.set(dx, 1.95 + dy, lerp(4.85, 4.15, u));
    camera.lookAt(0, 1.92, -0.45);
  } else if (sid === "S06") {
    // Haunting slow push-in onto Rendra raising the spare coffee mug & turning his eyes!
    camera.position.set(dx * 0.35, 1.98, lerp(4.1, 3.05, easeInOutSine(u)));
    camera.lookAt(0, 1.94, -0.45);
  } else if (sid === "S07") {
    // Signature Moody Editorial closing SLOW PULL-OUT (isolation, poetic antithesis!)
    camera.position.set(0, 1.82, lerp(-2.4, 2.2, easeInOutSine(u)));
    camera.lookAt(0, 1.78, -8.0);
  }
  camera.updateMatrixWorld();

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[2.8, 5.2, 4.2]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.2, 2.8, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {sid === "S01" && (
        <CorridorStage
          sec={sec}
          endDoor="studio"
          onAirLit
          neonBrightness={0.64}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.22, lerp(0.9, -3.4, u)]}
          flashlightOn
        />
      )}

      {(sid === "S02" || sid === "S03") && (
        <EvidenceCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="255, 68, 84" tiltY={sid === "S03" ? -0.03 : 0.03} />
      )}

      {sid === "S04" && (
        <CorridorStage
          sec={sec}
          endDoor="studio"
          onAirLit
          neonBrightness={0.58}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.88, -0.5]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {(sid === "S05" || sid === "S06") && (
        <RadioStudioStage
          sec={sec}
          onAirLit
          vuTex={dyn.vu.tex}
          mugState="absent"
          lampBrightness={0.78}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.92, -0.45]}
          characterScale={[1.92, 3.2]}
          showGlassForeground
          glassFogOpacity={sid === "S05" ? 0.34 : 0.14}
          handPoundTex={sid === "S05" ? dyn.hand.tex : undefined}
        />
      )}

      {sid === "S07" && (
        <CorridorStage
          sec={sec}
          endDoor="studio"
          onAirLit
          neonBrightness={0.5}
          characterTex={dyn.char.tex}
          characterPos={[0, 1.22, -5.8]}
          flashlightOn={false}
        />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep008SiaranPukul0112P06Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP008_SIARAN_PUKUL_0112_P06_WORDS}
    timeline={EP008_SIARAN_PUKUL_0112_P06_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
