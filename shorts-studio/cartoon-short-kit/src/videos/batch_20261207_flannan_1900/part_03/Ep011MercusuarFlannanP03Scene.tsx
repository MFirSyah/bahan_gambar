/**
 * Misteri Mercusuar Pulau Flannan — Part 3: Logbook Palsu dan Gelombang Terakhir (FINALE)
 * Episode ID: ep011_mercusuar_flannan_p03 | Composition ID: Flannan1900Part03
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
  easeOutCubic,
  lerp,
  resolveEditorialTheme,
  smoothstep,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { evalCueImpulse, getActiveShot, getShotProgress } from "../../../lib/timeline";
import { FlannanTopStamp } from "../shared/FlannanTopStamp";
import { drawKeeperSilhouette, drawWeepingKeeperMyth } from "../shared/characters";
import {
  ArchiveCardStage,
  LandingCliffStage,
  LighthouseIslandStage,
  LighthouseKitchenStage,
} from "../shared/stages";
import {
  drawMuirheadReportCard,
  drawMythLogbookCard,
  drawMythLogbookCoverCard,
  drawMythTimelineCard,
  drawRealArchiveSlateCard,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP011_MERCUSUAR_FLANNAN_P03_TIMELINE } from "./timeline";
import { EP011_MERCUSUAR_FLANNAN_P03_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;

  const shot = getActiveShot(EP011_MERCUSUAR_FLANNAN_P03_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "doc_neutral");
  const impact = evalCueImpulse(EP011_MERCUSUAR_FLANNAN_P03_TIMELINE.audio_cues, sec, {
    windowSec: 0.45,
    decayRate: 12,
  });

  const dyn = useMemo(
    () => ({
      card: makeDynamicCanvas(768, 768),
      weeping: makeDynamicCanvas(600, 820),
      keeper1: makeDynamicCanvas(600, 1000),
      keeper2: makeDynamicCanvas(600, 1000),
      keeper3: makeDynamicCanvas(600, 1000),
    }),
    [],
  );

  if (sid === "S01") {
    // Distinct leather-bound 1900 myth logbook cover (no longer duplicates S03 quote card!)
    drawMythLogbookCoverCard(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S02") {
    drawWeepingKeeperMyth(dyn.weeping.ctx, 600, 820, sec);
    dyn.weeping.tex.needsUpdate = true;
  } else if (sid === "S03") {
    drawMythLogbookCard(dyn.card.ctx, 768, 768, false, 0);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    drawMythLogbookCard(dyn.card.ctx, 768, 768, u >= 0.60, smoothstep(0.60, 0.78, u));
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S05") {
    drawMythTimelineCard(dyn.card.ctx, 768, 768, u);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawRealArchiveSlateCard(dyn.card.ctx, 768, 768);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawMuirheadReportCard(dyn.card.ctx, 768, 768);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S08") {
    // All THREE keepers in official 1901 Muirhead reconstruction:
    // 1) Thomas Ducat — gold oilskin, bracing mooring rope
    drawKeeperSilhouette(dyn.keeper1.ctx, 600, 1000, {
      hasOilskin: true,
      role: "bracing_rope",
      oilskinTone: "gold",
      sec,
    });
    dyn.keeper1.tex.needsUpdate = true;
    // 2) Donald Marshall — dark-amber oilskin, crouched securing supply crate
    drawKeeperSilhouette(dyn.keeper2.ctx, 600, 1000, {
      hasOilskin: true,
      role: "securing_crate",
      oilskinTone: "amber_dark",
      sec: sec + 0.4,
    });
    dyn.keeper2.tex.needsUpdate = true;
    // 3) William McArthur — NO oilskin coat, rushing in from right to help!
    drawKeeperSilhouette(dyn.keeper3.ctx, 600, 1000, {
      hasOilskin: false,
      role: "running_rescue",
      sec,
      flipX: true,
    });
    dyn.keeper3.tex.needsUpdate = true;
  }

  // Sync rogue wave surge with VO ("gelombang" at 61.26s => u = 0.45) & McArthur entry (63.29s => u = 0.62)
  const s08WaveT =
    lerp(0.08, 0.34, smoothstep(0.0, 0.38, u)) + 0.66 * smoothstep(0.38, 0.94, u);
  const s08Keeper3X = lerp(1.58, 0.58, smoothstep(0.26, 0.68, u));

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, sid === "S09" ? 0.028 : 0.042);
    const dx = Math.sin(sec * 0.9) * 0.02 + impact.hit * 0.04;
    const dy = Math.cos(sec * 0.75) * 0.014;

    if (sid === "S01" || sid === "S04" || sid === "S05" || sid === "S06" || sid === "S07") {
      camera.position.set(dx * 0.4, 1.84 + dy * 0.4, lerp(4.95, 4.6, easeOutCubic(u)));
      camera.lookAt(0, 1.82, 0);
    } else if (sid === "S03") {
      camera.position.set(dx * 0.35, 1.94 + dy * 0.35, lerp(4.75, 4.45, u));
      camera.lookAt(0, 1.94, 0);
    } else if (sid === "S02") {
      // Slightly higher moody angle showing weeping keeper + half-eaten plates + overturned 4-leg chair above subtitles
      camera.position.set(lerp(0.18, -0.12, u) + dx, lerp(2.26, 2.06, u) + dy, lerp(6.25, 5.55, u));
      camera.lookAt(0.06, 0.96, -0.58);
    } else if (sid === "S08") {
      // Wide-enough storm framing fitting all 3 keepers + towering curling rogue wave crest
      camera.position.set(lerp(-0.16, 0.14, u) + dx, lerp(2.14, 1.98, u) + dy, lerp(7.45, 6.75, u));
      camera.lookAt(-0.02, 1.48, -1.6);
    } else if (sid === "S09") {
      // Signature closing slow pull-out keeping cupola cleanly beneath top safe-zone stamp
      camera.position.set(lerp(0.08, -0.16, u) + dx * 0.4, lerp(4.1, 3.9, u), lerp(9.4, 11.0, u));
      camera.lookAt(0.15, 4.12, -4.4);
    }
  }, [camera, scene, theme.bg, theme.fog, sid, u, sec, impact.hit]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity + 0.24} />
      <directionalLight position={[3.0, 5.8, 4.4]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.5, 3.2, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S03") && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="235, 198, 128" tiltY={0.022} />
      )}

      {sid === "S02" && (
        <LighthouseKitchenStage sec={sec} mythMode weepingKeeperTex={dyn.weeping.tex} />
      )}

      {sid === "S04" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="242, 86, 92" tiltY={-0.02} />
      )}

      {sid === "S05" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="242, 201, 76" tiltY={0.02} />
      )}

      {sid === "S06" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="106, 212, 155" tiltY={-0.02} />
      )}

      {sid === "S07" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="235, 208, 146" tiltY={0.02} />
      )}

      {sid === "S08" && (
        <LandingCliffStage
          sec={sec}
          mode="rogue_wave"
          keeper1Tex={dyn.keeper1.tex}
          keeper2Tex={dyn.keeper2.tex}
          keeper3Tex={dyn.keeper3.tex}
          keeper3X={s08Keeper3X}
          waveT={s08WaveT}
        />
      )}

      {sid === "S09" && (
        <LighthouseIslandStage
          sec={sec}
          skyMood="beacon_night"
          beamStrength={0.92}
          rain={false}
        />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

const Part03TopStamp: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP011_MERCUSUAR_FLANNAN_P03_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  if (sid === "S02") {
    return <FlannanTopStamp topTag="MITOS POPULER · PUISI 1912" mainLabel="BUKAN ARSIP RESMI" accent="#F25C62" />;
  }
  if (sid === "S08") {
    return <FlannanTopStamp topTag="REKONSTRUKSI VISUAL" mainLabel="KESIMPULAN RESMI 1901" accent="#F2C94C" />;
  }
  if (sid === "S09") {
    return <FlannanTopStamp topTag="EILEAN MÒR · 1900–KINI" mainLabel="0 JENAZAH DITEMUKAN" accent="#F2C94C" />;
  }
  return null;
};

export const Ep011MercusuarFlannanP03Scene: React.FC<StandardEpisodeProps> = (props) => (
  <AbsoluteFill>
    <MoodyEpisodeShell
      words={EP011_MERCUSUAR_FLANNAN_P03_WORDS}
      timeline={EP011_MERCUSUAR_FLANNAN_P03_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
      themeGenre={props.themeGenre ?? "documentary"}
      {...props}
    >
      <StageContent />
    </MoodyEpisodeShell>
    <Part03TopStamp />
  </AbsoluteFill>
);
