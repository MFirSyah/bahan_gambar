/**
 * Misteri Mercusuar Pulau Flannan — Part 2: Satu Jas Hujan dan Jejak 33 Meter
 * Episode ID: ep010_mercusuar_flannan_p02 | Composition ID: Flannan1900Part02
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
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { evalCueImpulse, getActiveShot, getShotProgress } from "../../../lib/timeline";
import { FlannanTopStamp } from "../shared/FlannanTopStamp";
import { drawJosephMoore, drawRobertMuirhead } from "../shared/characters";
import {
  ArchiveCardStage,
  LandingCliffStage,
  LanternRoomStage,
  LighthouseKitchenStage,
} from "../shared/stages";
import {
  drawColdHearthCard,
  drawOilskinCloseCard,
  drawStoppedClockCard,
  drawTelegramCard,
  drawWestLandingDiagramCard,
  makeDynamicCanvas,
} from "../shared/textures";
import { EP010_MERCUSUAR_FLANNAN_P02_TIMELINE } from "./timeline";
import { EP010_MERCUSUAR_FLANNAN_P02_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;

  const shot = getActiveShot(EP010_MERCUSUAR_FLANNAN_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "doc_neutral");
  const impact = evalCueImpulse(EP010_MERCUSUAR_FLANNAN_P02_TIMELINE.audio_cues, sec, {
    windowSec: 0.45,
    decayRate: 12,
  });

  const dyn = useMemo(
    () => ({
      moore: makeDynamicCanvas(600, 1000),
      muirhead: makeDynamicCanvas(600, 1000),
      card: makeDynamicCanvas(768, 768),
    }),
    [],
  );

  // S03 splits cleanly: "dapur tampak rapi" (u < 0.38) -> "lampu mercusuar telah dibersihkan" (u >= 0.38)
  const s03ShowKitchen = sid === "S03" && u < 0.38;

  if (sid === "S01") {
    drawJosephMoore(dyn.moore.ctx, 600, 1000, {
      theme: "amber_lantern",
      expr: "somber_inspect",
      sec,
      holdingLantern: true,
      pose: u < 0.65 ? "walking_flat" : "standing",
      walkSpeed: 2.5,
      lookX: 0.34 * Math.sin(sec * 0.7),
      rimSide: 1,
    });
    dyn.moore.tex.needsUpdate = true;
  } else if (sid === "S02") {
    // VO: "Perapian mati berhari-hari." (13.46s) -> "Jam dinding berhenti." (16.12s => u=0.59)
    if (u < 0.56) {
      drawColdHearthCard(dyn.card.ctx, 768, 768, sec);
    } else {
      drawStoppedClockCard(dyn.card.ctx, 768, 768, sec);
    }
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S04") {
    // Moore on left looking DOWN-RIGHT at the unobstructed unmade wooden bunk bed
    drawJosephMoore(dyn.moore.ctx, 600, 1000, {
      theme: "cold_interior",
      expr: "somber_inspect",
      sec,
      holdingLantern: true,
      pose: "standing",
      lookX: 0.52,
      lookY: 0.36,
      rimSide: 1,
    });
    dyn.moore.tex.needsUpdate = true;
  } else if (sid === "S05") {
    drawOilskinCloseCard(dyn.card.ctx, 768, 768, sec);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S06") {
    drawTelegramCard(dyn.card.ctx, 768, 768, u);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S07") {
    drawRobertMuirhead(dyn.muirhead.ctx, 600, 1000, {
      theme: "doc_warm",
      expr: "focused_audit",
      sec,
      holdingNotebook: true,
      walking: u < 0.72,
      lookX: 0.32,
      lookY: 0.08,
      rimSide: 1,
    });
    dyn.muirhead.tex.needsUpdate = true;
  } else if (sid === "S08") {
    drawWestLandingDiagramCard(dyn.card.ctx, 768, 768, u);
    dyn.card.tex.needsUpdate = true;
  } else if (sid === "S09") {
    drawRobertMuirhead(dyn.muirhead.ctx, 600, 1000, {
      theme: "storm_slate",
      expr: "grave_inspector",
      sec,
      holdingNotebook: true,
      walking: false,
      lookX: 0.4,
      lookY: 0.22,
      rimSide: -1,
    });
    dyn.muirhead.tex.needsUpdate = true;
  }

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, sid === "S07" || sid === "S09" ? 0.036 : 0.044);
    const dx = Math.sin(sec * 0.95) * 0.022 + impact.hit * 0.036;
    const dy = Math.cos(sec * 0.82) * 0.015;

    if (sid === "S01") {
      // Unclipped full-body Moore + cold hearth + Roman clock + tidy table + oilskin rack
      camera.position.set(lerp(-0.14, 0.16, u) + dx, lerp(1.78, 1.68, u) + dy, lerp(7.35, 6.65, u));
      camera.lookAt(0.04, 1.02, -1.2);
    } else if (sid === "S02" || sid === "S05" || sid === "S06" || sid === "S08") {
      camera.position.set(dx * 0.4, 1.84 + dy * 0.4, lerp(4.95, 4.6, easeOutCubic(u)));
      camera.lookAt(0, 1.82, 0);
    } else if (sid === "S03") {
      if (s03ShowKitchen) {
        const ku = u / 0.38;
        camera.position.set(lerp(-0.18, 0.14, ku) + dx * 0.4, 1.98 + dy * 0.3, lerp(5.1, 4.65, ku));
        camera.lookAt(0.24, 1.05, -0.78);
      } else {
        const lu = (u - 0.38) / 0.62;
        camera.position.set(lerp(-0.22, 0.22, lu) + dx * 0.4, lerp(2.02, 2.15, lu) + dy * 0.3, lerp(5.75, 5.15, lu));
        camera.lookAt(0, 1.78, -0.45);
      }
    } else if (sid === "S04") {
      // Cleanly frames full-body Moore (left) inspecting unmade wooden bunk (center-right) above subtitles
      camera.position.set(lerp(0.14, -0.06, u) + dx * 0.4, lerp(1.88, 1.72, u) + dy * 0.3, lerp(6.95, 6.3, u));
      camera.lookAt(0.02, 0.92, -0.35);
    } else if (sid === "S07") {
      // Unclipped full-body walking Muirhead + intact East Landing rails, crate & derrick crane
      camera.position.set(lerp(-0.18, 0.12, u) + dx, 2.08 + dy, lerp(7.25, 6.55, u));
      camera.lookAt(0.06, 1.28, -0.95);
    } else if (sid === "S09") {
      // Unclipped full-body Muirhead + twisted rails, shattered crate, lifebuoy & 1-ton boulder
      camera.position.set(lerp(0.16, -0.1, u) + dx, lerp(2.14, 1.98, u) + dy, lerp(7.2, 6.5, u));
      camera.lookAt(0.06, 1.24, -0.95);
    }
  }, [camera, scene, theme.bg, theme.fog, sid, u, sec, impact.hit, s03ShowKitchen]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity + 0.24} />
      <directionalLight position={[3.0, 5.8, 4.4]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.5, 3.2, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S04") && (
        <LighthouseKitchenStage
          sec={sec}
          mooreTex={dyn.moore.tex}
          showBunkFocus={sid === "S04"}
          mythMode={false}
        />
      )}

      {sid === "S02" && (
        <ArchiveCardStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={u < 0.56 ? "140, 186, 216" : "230, 191, 92"}
          tiltY={0.02}
        />
      )}

      {sid === "S03" &&
        (s03ShowKitchen ? (
          <LighthouseKitchenStage sec={sec} mythMode={false} />
        ) : (
          <LanternRoomStage sec={sec} />
        ))}

      {sid === "S05" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="242, 201, 76" tiltY={-0.025} />
      )}

      {sid === "S06" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="235, 205, 145" tiltY={0.02} />
      )}

      {sid === "S07" && (
        <LandingCliffStage sec={sec} mode="east_intact" characterTex={dyn.muirhead.tex} />
      )}

      {sid === "S08" && (
        <ArchiveCardStage sec={sec} cardTex={dyn.card.tex} glowRgb="242, 195, 76" tiltY={-0.02} />
      )}

      {sid === "S09" && (
        <LandingCliffStage sec={sec} mode="west_wrecked" characterTex={dyn.muirhead.tex} />
      )}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

const Part02TopStamp: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP010_MERCUSUAR_FLANNAN_P02_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;

  if (sid === "S01") {
    return <FlannanTopStamp topTag="PART 2 · 26 DESEMBER 1900" mainLabel="RUANG DALAM MENARA" accent="#F2C94C" />;
  }
  if (sid === "S03") {
    return (
      <FlannanTopStamp
        topTag="ARSIP RESMI NLB"
        mainLabel={u < 0.38 ? "DAPUR RAPI & BERSIH" : "LENSA FRESNEL SIAP NYALA"}
        accent="#6AD49B"
      />
    );
  }
  if (sid === "S04") {
    return <FlannanTopStamp topTag="TEMUAN 26 DES 1900" mainLabel="RANJANG TAK DIRAPIKAN" accent="#9ECAE8" />;
  }
  if (sid === "S07") {
    return <FlannanTopStamp topTag="29 DESEMBER 1900" mainLabel="DERMAGA TIMUR · UTUH" accent="#6AD49B" />;
  }
  if (sid === "S09") {
    return <FlannanTopStamp topTag="DERMAGA BARAT · ~33 METER" mainLabel="KERUSAKAN EKSTREM" accent="#F25C62" />;
  }
  return null;
};

export const Ep010MercusuarFlannanP02Scene: React.FC<StandardEpisodeProps> = (props) => (
  <AbsoluteFill>
    <MoodyEpisodeShell
      words={EP010_MERCUSUAR_FLANNAN_P02_WORDS}
      timeline={EP010_MERCUSUAR_FLANNAN_P02_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
      themeGenre={props.themeGenre ?? "documentary"}
      {...props}
    >
      <StageContent />
    </MoodyEpisodeShell>
    <Part02TopStamp />
  </AbsoluteFill>
);
