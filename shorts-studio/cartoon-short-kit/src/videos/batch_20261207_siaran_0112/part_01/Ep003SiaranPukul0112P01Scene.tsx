/**
 * Siaran Pukul 01.12 — Part 1: Suara di Mesin Penjawab
 * Episode ID: ep003_siaran_pukul_0112_p01 | Composition ID: Siaran0112Part01
 * Style: Moody Editorial 2D-on-3D (SSOT timeline.ts driven, zero hardcoded timestamps).
 */
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  clamp01,
  easeOutCubic,
  lerp,
  resolveEditorialTheme,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { evalCueImpulse, getActiveShot, getShotProgress } from "../../../lib/timeline";
import { drawGalihPortrait } from "../shared/characters";
import { CorridorStage, EvidenceCardStage, RadioStudioStage } from "../shared/stages";
import {
  drawAnalogClock,
  drawAnsweringMachine,
  drawCallerIdPhone,
  drawRadioConsoleVU,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP003_SIARAN_PUKUL_0112_P01_TIMELINE } from "./timeline";
import { EP003_SIARAN_PUKUL_0112_P01_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP003_SIARAN_PUKUL_0112_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "amber_hall");
  const impact = evalCueImpulse(EP003_SIARAN_PUKUL_0112_P01_TIMELINE.audio_cues, sec, {
    windowSec: 0.42,
    decayRate: 14,
  });

  const dyn = useMemo(
    () => ({
      galih: makeDynamicCanvas(600, 1000),
      vu: makeDynamicCanvas(512, 256),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  // Redraw active dynamic 2D editorial canvases deterministically
  const neonDip =
    sid === "S06"
      ? (u > 0.14 && u < 0.32) || (u > 0.5 && u < 0.68)
        ? 0.28
        : 0.96
      : 0.95;

  drawRadioConsoleVU(dyn.vu.ctx, 512, 256, sec, sid === "S01" || sid === "S03" ? 0.88 : 0.35);
  dyn.vu.tex.needsUpdate = true;

  if (sid === "S01") {
    drawGalihPortrait(dyn.galih.ctx, 600, 1000, {
      theme: "amber_studio",
      expr: "calm_host",
      sec,
      headphones: "ears",
      lookX: 0.12 * Math.sin(sec * 0.6),
      rimSide: 1,
    });
    dyn.galih.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawAnsweringMachine(dyn.card.ctx, 768, 768, {
      msgLabel: "PESAN #03",
      sourceLabel: "ANONIM · 01:09 WIB",
      statusLabel: "MEMUTAR REKAMAN...",
      sec,
      playing: true,
      accent: "#FF5260",
    });
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawGalihPortrait(dyn.galih.ctx, 600, 1000, {
      theme: "crimson_onair",
      expr: "uneasy",
      sec,
      headphones: "ears",
      lookX: 0.35,
      rimSide: 1,
    });
    dyn.galih.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawGalihPortrait(dyn.galih.ctx, 600, 1000, {
      theme: "amber_studio",
      expr: "amused_skeptic",
      sec,
      headphones: "neck",
      lookX: -0.25,
      rimSide: 1,
    });
    dyn.galih.tex.needsUpdate = true;
  } else if (sid === "S05") {
    const s = 54 + u * 6.0;
    const min = s >= 60 ? 12 : 11;
    drawAnalogClock(dyn.card.ctx, 768, 768, 1, min, s % 60, "STUDIO 1 · PUNCAK BUKIT");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S07") {
    const recoil = Math.sin(clamp01(u * 2.4) * Math.PI) * -28;
    drawGalihPortrait(dyn.galih.ctx, 600, 1000, {
      theme: u < 0.35 ? "slate_corridor" : "crimson_onair",
      expr: "startled",
      sec,
      headphones: "neck",
      lookX: -0.6,
      lookY: 0.45,
      recoilX: recoil,
      rimSide: -1,
    });
    dyn.galih.tex.needsUpdate = true;
  } else if (sid === "S08") {
    drawCallerIdPhone(dyn.card.ctx, 768, 768, {
      line1: "PANGGILAN INTERNAL TERAKHIR",
      line2: "EXT 02",
      line3: "RUANG ARSIP · BALIK KACA",
      sec,
      color: "#66E3FF",
    });
    dyn.card.tex.needsUpdate = true;
  }

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, sid === "S06" ? 0.08 : 0.045);
    const driftX = Math.sin(sec * 1.1) * 0.025 + impact.hit * 0.05;
    const driftY = Math.cos(sec * 0.85) * 0.018 + Math.abs(impact.hit) * 0.02;

    if (sid === "S01") {
      camera.position.set(lerp(-0.18, 0.08, u) + driftX, lerp(2.05, 1.92, u), lerp(4.75, 4.05, u));
      camera.lookAt(0, 1.85, -0.7);
    } else if (sid === "S02" || sid === "S05" || sid === "S08") {
      camera.position.set(driftX * 0.6, 1.78 + driftY * 0.6, lerp(5.15, 4.35, easeOutCubic(u)));
      camera.lookAt(0, 1.66, 0);
    } else if (sid === "S03") {
      camera.position.set(0.24 + driftX, 2.02, lerp(3.45, 2.85, u));
      camera.lookAt(0, 1.98, -0.55);
    } else if (sid === "S04") {
      camera.position.set(-0.28 + driftX, 2.0, lerp(3.85, 3.35, u));
      camera.lookAt(0, 1.92, -0.55);
    } else if (sid === "S06") {
      camera.position.set(driftX, 1.75 + driftY, lerp(2.8, 0.9, u));
      camera.lookAt(0, 1.62, -8.0);
    } else if (sid === "S07") {
      camera.position.set(lerp(-0.15, -0.35, u) + driftX, lerp(2.05, 1.82, u), lerp(4.75, 4.25, u));
      camera.lookAt(-0.18, lerp(1.92, 1.55, u), 0.05);
    }
  }, [camera, scene, theme.bg, theme.fog, sid, u, sec, impact.hit]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity * (sid === "S06" ? 0.5 + 0.5 * neonDip : 1)} />
      <directionalLight position={[2.8, 5.5, 4.2]} color={theme.keyColor} intensity={theme.keyIntensity * (sid === "S06" ? neonDip : 1)} />
      <directionalLight position={[-3.5, 3.0, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S03" || sid === "S04" || sid === "S07") && (
        <RadioStudioStage
          sec={sec}
          onAirLit={sid !== "S04"}
          vuTex={dyn.vu.tex}
          lampBrightness={sid === "S07" && u < 0.25 ? 0.45 : 1.0}
          mugState={sid === "S07" ? (u < 0.48 ? "falling" : "shattered") : "intact"}
          mugFallT={clamp01(u / 0.48)}
          characterTex={dyn.galih.tex}
          characterPos={[0, 1.92, -0.45]}
          characterScale={[1.92, 3.2]}
        />
      )}

      {sid === "S06" && <CorridorStage sec={sec} endDoor="archive" neonBrightness={neonDip} />}

      {(sid === "S02" || sid === "S05" || sid === "S08") && (
        <EvidenceCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={sid === "S08" ? "102, 227, 255" : sid === "S02" ? "255, 78, 92" : "245, 185, 102"}
          tiltY={sid === "S08" ? -0.04 : 0.03}
        />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const Ep003SiaranPukul0112P01Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP003_SIARAN_PUKUL_0112_P01_WORDS}
    timeline={EP003_SIARAN_PUKUL_0112_P01_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "horror"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
