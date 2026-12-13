/**
 * Misteri Mercusuar Pulau Flannan — Part 1: Lampu Padam dan Peluit Sunyi
 * Episode ID: ep009_mercusuar_flannan_p01 | Composition ID: Flannan1900Part01
 * Niche: Kisah Nyata Misterius (true_story) | Subtitle: PRESET_D (no-box, editorial gold)
 * SSOT timeline.ts driven — zero hardcoded timestamps.
 */
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  clamp01,
  easeOutCubic,
  lerp,
  resolveEditorialTheme,
  smoothstep,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { evalCueImpulse, getActiveShot, getShotProgress } from "../../../lib/timeline";
import { FlannanTopStamp } from "../shared/FlannanTopStamp";
import { drawCaptainHarvie, drawJosephMoore, drawThreeKeepersCard } from "../shared/characters";
import {
  ArchiveCardStage,
  CliffStairsStage,
  CompoundDoorStage,
  LighthouseIslandStage,
  ShipBridgeStage,
} from "../shared/stages";
import { drawScotlandMapCard, makeDynamicCanvas } from "../shared/textures";
import { EP009_MERCUSUAR_FLANNAN_P01_TIMELINE } from "./timeline";
import { EP009_MERCUSUAR_FLANNAN_P01_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;

  const shot = getActiveShot(EP009_MERCUSUAR_FLANNAN_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "doc_neutral");
  const impact = evalCueImpulse(EP009_MERCUSUAR_FLANNAN_P01_TIMELINE.audio_cues, sec, {
    windowSec: 0.45,
    decayRate: 12,
  });

  const dyn = useMemo(
    () => ({
      moore: makeDynamicCanvas(600, 1000),
      captain: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  const gateMode = sid === "S08" && u < 0.34;
  const doorOpenT = sid === "S08" && !gateMode ? smoothstep(0.38, 0.90, u) : 0;

  // Deterministic redraw of active 2D editorial canvases
  if (sid === "S02") {
    drawThreeKeepersCard(dyn.card.ctx, 768, 768, sec, u);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawScotlandMapCard(dyn.card.ctx, 768, 768, sec, u, u < 0.48 ? "archtor" : "leith_hesperus");
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S05" || sid === "S06") {
    drawCaptainHarvie(
      dyn.captain.ctx,
      600,
      1000,
      sec,
      sid === "S06" ? "amber_lantern" : "atlantic_night",
      sid === "S05" && u > 0.32,
    );
    dyn.captain.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawJosephMoore(dyn.moore.ctx, 600, 1000, {
      theme: "amber_lantern",
      expr: "alert_climb",
      sec,
      holdingLantern: true,
      pose: "climbing_stairs",
      walkSpeed: 4.5,
      lookX: 0.14 * Math.sin(sec * 0.9),
      lookY: -0.18,
      rimSide: 1,
    });
    dyn.moore.tex.needsUpdate = true;
  } else if (sid === "S08") {
    drawJosephMoore(dyn.moore.ctx, 600, 1000, {
      theme: !gateMode && u > 0.56 ? "cold_interior" : "amber_lantern",
      expr: "uneasy_knock",
      sec,
      holdingLantern: true,
      pose: gateMode ? "standing" : "pushing_door",
      pushAmount: gateMode ? 0 : doorOpenT,
      lookX: gateMode ? 0.16 : 0.42,
      lookY: gateMode ? -0.1 : 0.02,
      rimSide: 1,
    });
    dyn.moore.tex.needsUpdate = true;
  }

  // Beam blackout synced to exact VO ("gelap gulita" at 5.84–6.84s => u = 0.38..0.44)
  const s01Beam =
    u < 0.30
      ? lerp(0.96, 0.9, u / 0.30)
      : u < 0.66
        ? lerp(0.9, 0.0, smoothstep(0.30, 0.39, u))
        : lerp(0.0, 0.58, smoothstep(0.66, 0.86, u));

  // S06 whistle puff ("Peluit" at 53.44s => u=0.11) & red flare ("suar" at 54.34s => u=0.35)
  const whistleT = sid === "S06" ? clamp01((u - 0.04) / 0.56) : 0;
  const flareT = sid === "S06" ? clamp01((u - 0.16) / 0.82) : 0;

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, sid === "S01" || sid === "S03" ? 0.028 : 0.042);
    const dx = Math.sin(sec * 0.95) * 0.022 + impact.hit * 0.036;
    const dy = Math.cos(sec * 0.78) * 0.015;

    if (sid === "S01") {
      // Cupola sits cleanly below top safe-zone stamp across entire push-in
      camera.position.set(lerp(-0.26, 0.2, u) + dx, lerp(3.95, 4.15, u) + dy, lerp(10.5, 9.3, u));
      camera.lookAt(0.15, 4.12, -4.4);
    } else if (sid === "S02" || sid === "S04") {
      camera.position.set(dx * 0.4, 1.84 + dy * 0.4, lerp(4.95, 4.6, easeOutCubic(u)));
      camera.lookAt(0, 1.82, 0);
    } else if (sid === "S03") {
      // Frames BOTH full SS Archtor hull above subtitles AND unlit tower below top stamp
      camera.position.set(lerp(0.24, -0.18, u) + dx, lerp(2.75, 2.95, u) + dy, lerp(10.8, 9.9, u));
      camera.lookAt(0.12, 2.72, -4.4);
    } else if (sid === "S05") {
      // Capt. Harvie intentionally waist-up behind solid oak bridge rail + empty island flagstaff
      camera.position.set(lerp(-0.12, 0.1, u) + dx, 2.08 + dy, lerp(5.75, 5.2, u));
      camera.lookAt(0.04, 1.98, -1.5);
    } else if (sid === "S06") {
      camera.position.set(0.1 + dx, lerp(2.12, 2.26, u) + dy, lerp(5.65, 5.15, u));
      camera.lookAt(0.14, lerp(2.08, 2.42, u), -4.5);
    } else if (sid === "S07") {
      // Wide-enough climb shot keeping moored rowboat + full-body boots above subtitle zone
      camera.position.set(lerp(0.22, -0.1, u) + dx, lerp(1.75, 2.65, u) + dy, lerp(6.65, 4.95, u));
      camera.lookAt(-0.04, lerp(1.25, 2.18, u), -2.4);
    } else if (sid === "S08") {
      if (gateMode) {
        camera.position.set(lerp(-0.06, 0.08, u / 0.34) + dx * 0.4, 1.48 + dy * 0.3, lerp(7.05, 6.45, u / 0.34));
        camera.lookAt(0.0, 0.96, -0.8);
      } else {
        const du = (u - 0.34) / 0.66;
        camera.position.set(lerp(0.06, 0.16, du) + dx * 0.4, 1.52 + dy * 0.3, lerp(6.95, 6.05, easeOutCubic(du)));
        camera.lookAt(0.02, 0.98, -0.8);
      }
    }
  }, [camera, scene, theme.bg, theme.fog, sid, u, sec, impact.hit, gateMode]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity + 0.22} />
      <directionalLight position={[3.2, 6.2, 4.5]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.8, 3.4, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {sid === "S01" && (
        <LighthouseIslandStage
          sec={sec}
          skyMood="beacon_night"
          beamStrength={s01Beam}
          rain={u > 0.30}
        />
      )}

      {sid === "S02" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="242, 201, 76" tiltY={0.02} />
      )}

      {sid === "S03" && (
        <LighthouseIslandStage
          sec={sec}
          skyMood="storm_dark"
          beamStrength={0}
          showShip
          shipX={lerp(-0.55, 0.38, u)}
          rain
        />
      )}

      {sid === "S04" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="122, 211, 246" tiltY={-0.025} />
      )}

      {(sid === "S05" || sid === "S06") && (
        <ShipBridgeStage
          sec={sec}
          captainTex={dyn.captain.tex}
          flareT={flareT}
          whistleT={whistleT}
        />
      )}

      {sid === "S07" && <CliffStairsStage sec={sec} mooreTex={dyn.moore.tex} climbU={u} />}

      {sid === "S08" && (
        <CompoundDoorStage sec={sec} doorOpenT={doorOpenT} gateMode={gateMode} mooreTex={dyn.moore.tex} />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

const Part01TopStamp: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP009_MERCUSUAR_FLANNAN_P01_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;

  if (sid === "S01") {
    return <FlannanTopStamp topTag="KISAH NYATA · 1899–1900" mainLabel="EILEAN MÒR, SKOTLANDIA" accent="#F2C94C" />;
  }
  if (sid === "S03") {
    return <FlannanTopStamp topTag="15 DESEMBER 1900 · TENGAH MALAM" mainLabel="SS ARCHTOR · LAMPU PADAM" accent="#F25C62" />;
  }
  if (sid === "S05") {
    return <FlannanTopStamp topTag="26 DESEMBER 1900" mainLabel="SS HESPERUS MERAPAT" accent="#F2C94C" />;
  }
  if (sid === "S06") {
    return <FlannanTopStamp topTag="26 DESEMBER 1900" mainLabel="TIDAK ADA JAWABAN" accent="#FF7266" />;
  }
  if (sid === "S08") {
    return (
      <FlannanTopStamp
        topTag="26 DESEMBER 1900"
        mainLabel={u < 0.34 ? "GERBANG LUAR TERTUTUP" : "PINTU DAPUR TAK TERKUNCI"}
        accent={u < 0.34 ? "#F2C94C" : "#7AD3F6"}
      />
    );
  }
  return null;
};

export const Ep009MercusuarFlannanP01Scene: React.FC<StandardEpisodeProps> = (props) => (
  <AbsoluteFill>
    <MoodyEpisodeShell
      words={EP009_MERCUSUAR_FLANNAN_P01_WORDS}
      timeline={EP009_MERCUSUAR_FLANNAN_P01_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
      themeGenre={props.themeGenre ?? "documentary"}
      {...props}
    >
      <StageContent />
    </MoodyEpisodeShell>
    <Part01TopStamp />
  </AbsoluteFill>
);
