/**
 * Misteri Pria Somerton ("Tamám Shud", 1948–2022) — Full Visual Rebuild
 * Episode ID: ep012_pria_somerton_1948 | Composition ID: PriaSomerton1948
 * Niche: Kisah Nyata Misterius (true_story) | Subtitle: PRESET_D (no-box, editorial gold)
 * Audio: Preserved existing Laura VO + documentary BGM + 12 SFX/foley (0 new TTS requests, 0 GP).
 *
 * Key upgrades:
 * - Organic bilateral editorial 2D characters (zero missing arms, zero boxy limbs, crisp dark ink).
 * - Multi-part organic 3D props & stages (beveled leather suitcase, sculpted 1948 streamlined sedan,
 *   stainless pathology table + layered OTS extraction, archive cabinets + organic spy silhouette,
 *   sculptural 1948 plaster cast bust + nitrile-gloved forceps hand).
 * - Synchronous pre-render Camera & Scene Synchronization placed strictly BEFORE <EditorialPostStack>,
 *   eliminating the 1-2 frame React useEffect cut-lag ping-pong across all 26 shots!
 * - Restrained C-infinity smooth cinematic camera choreography (`shared/cameraRig.ts`).
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  easeOutCubic,
  resolveEditorialTheme,
  smoothstep,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { SomertonTopStamp } from "../shared/SomertonTopStamp";
import { computeSomertonCameraPose, smoothGlide } from "../shared/cameraRig";
import {
  drawClelandOtsSilhouette,
  drawColdWarSpySilhouette,
  drawDetective1948,
  drawFobPocketExtraction,
  drawForensicHandForceps,
  drawGlenelgWitness,
  drawPlasterCastBust,
  drawProfCleland,
  drawSomertonMan,
} from "../shared/characters";
import {
  drawBackCoverIndentCard,
  drawCoronerDossierCard,
  drawCutCollarCard,
  drawEmptyPocketsCard,
  drawFinaleTopDownTableTex,
  drawFiveLineCipherCard,
  drawGenealogyRevealCard,
  drawJuly2022TimelineCard,
  drawOrangeThreadCard,
  drawRubaiyatBookCard,
  drawStitchMatchCard,
  drawTKeaneDossierCard,
  drawTamamShudScrapCard,
  drawTornPageMatchCard,
  makeDynamicCanvas,
} from "../shared/evidenceTextures";
import {
  CloseupShadowStage,
  ColdWarArchiveStage,
  DnaPlasterCastStage,
  EvidenceTableStage,
  FinaleTopDownTableStage,
  ForensicLabStage,
  GlenelgCarStreetStage,
  SomertonBeachStage,
  StationCloakroomStage,
} from "../shared/stages";
import { EP012_PRIA_SOMERTON_1948_TIMELINE } from "./timeline";
import { EP012_PRIA_SOMERTON_1948_WORDS } from "./words";

const EVIDENCE_CARD_SHOTS = new Set([
  "S04", "S05", "S08", "S09", "S10", "S13", "S14", "S17", "S18", "S19", "S21", "S23", "S24",
]);

/**
 * Applies camera pose, projection matrix, scene background, and fog SYNCHRONOUSLY
 * during render and in useLayoutEffect BEFORE <EditorialPostStack>'s usePostComposerSync
 * calls advance(performance.now()). Guarantees 0-frame lag on every shot cut!
 */
const SomertonCameraSync: React.FC<{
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

  // Apply synchronously right before child stages & post-processing effects commit
  applyNow();

  useLayoutEffect(() => {
    applyNow();
  });

  return null;
};

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const shot = getActiveShot(EP012_PRIA_SOMERTON_1948_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "doc_neutral");
  const cameraPose = computeSomertonCameraPose(sid, u);
  const fogDensity = sid === "S01" || sid === "S20" ? 0.026 : 0.036;

  const dyn = useMemo(
    () => ({
      man: makeDynamicCanvas(600, 1000),
      detective: makeDynamicCanvas(600, 1000),
      cleland: makeDynamicCanvas(600, 1000),
      witness: makeDynamicCanvas(600, 1000),
      spy: makeDynamicCanvas(600, 1000),
      otsFg: makeDynamicCanvas(600, 800),
      fobExtract: makeDynamicCanvas(768, 768),
      plasterCast: makeDynamicCanvas(600, 1000),
      handForceps: makeDynamicCanvas(768, 768),
      card: makeDynamicCanvas(768, 768),
      table: makeDynamicCanvas(1024, 1024),
    }),
    [],
  );

  // Static one-time renders for unchanging organic silhouettes/busts
  useMemo(() => {
    drawClelandOtsSilhouette(dyn.otsFg.ctx, 600, 800);
    dyn.otsFg.tex.needsUpdate = true;
    drawPlasterCastBust(dyn.plasterCast.ctx, 600, 1000);
    dyn.plasterCast.tex.needsUpdate = true;
  }, [dyn]);

  // Deterministic redraw of active 2D editorial canvases
  if (sid === "S01" || sid === "S02" || sid === "S03") {
    drawSomertonMan(dyn.man.ctx, 600, 1000, { theme: "dawn_slate", pose: "seated_seawall", sec });
    dyn.man.tex.needsUpdate = true;
    if (sid === "S03") {
      // Smooth continuous walk-to-stop deceleration (NO abrupt 1-frame stride snap!)
      const walkBlend = 1 - smoothstep(0.62, 0.90, u);
      drawDetective1948(dyn.detective.ctx, 600, 1000, {
        theme: "dawn_slate",
        sec,
        walkBlend,
        holdingFlashlight: false,
        facingRight: false,
      });
      dyn.detective.tex.needsUpdate = true;
    }
  } else if (sid === "S06") {
    drawDetective1948(dyn.detective.ctx, 600, 1000, {
      theme: "amber_station",
      sec,
      walkBlend: 0.92,
      holdingFlashlight: true,
      facingRight: true,
    });
    dyn.detective.tex.needsUpdate = true;
  } else if (sid === "S11") {
    drawProfCleland(dyn.cleland.ctx, 600, 1000, {
      theme: "lab_neutral",
      sec,
      holdingMagnifier: true,
      inspectT: smoothGlide(u),
    });
    dyn.cleland.tex.needsUpdate = true;
  } else if (sid === "S12") {
    const lift01 = easeOutCubic(smoothstep(0.12, 0.85, u));
    drawFobPocketExtraction(dyn.fobExtract.ctx, 768, 768, lift01);
    dyn.fobExtract.tex.needsUpdate = true;
  } else if (sid === "S15") {
    drawGlenelgWitness(dyn.witness.ctx, 600, 1000, {
      theme: "night_street",
      sec,
      extendAmount: 0.28 + smoothGlide(u) * 0.62,
    });
    drawDetective1948(dyn.detective.ctx, 600, 1000, {
      theme: "night_street",
      sec,
      walkBlend: 0,
      holdingFlashlight: false,
      receivingBook: true,
      facingRight: false,
    });
    dyn.witness.tex.needsUpdate = true;
    dyn.detective.tex.needsUpdate = true;
  } else if (sid === "S20") {
    drawColdWarSpySilhouette(dyn.spy.ctx, 600, 1000, { sec, walkPhase: sec * 3.8 });
    dyn.spy.tex.needsUpdate = true;
  } else if (sid === "S22") {
    const lift01 = easeOutCubic(smoothstep(0.10, 0.86, u));
    drawForensicHandForceps(dyn.handForceps.ctx, 768, 768, lift01);
    dyn.handForceps.tex.needsUpdate = true;
  } else if (sid === "S25") {
    drawSomertonMan(dyn.man.ctx, 600, 1000, {
      theme: "dawn_slate",
      pose: "closeup_shadow",
      sec,
      shadowSweep: 0.22 + smoothGlide(u) * 0.66,
    });
    dyn.man.tex.needsUpdate = true;
  } else if (sid === "S26") {
    drawFinaleTopDownTableTex(dyn.table.ctx, 1024, 1024, sec, u);
    dyn.table.tex.needsUpdate = true;
  }

  // Redraw active forensic evidence card
  if (sid === "S04") drawEmptyPocketsCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S05") drawCutCollarCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S08") drawOrangeThreadCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S09") drawStitchMatchCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S10") drawTKeaneDossierCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S13") drawTamamShudScrapCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S14") drawRubaiyatBookCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S17") drawTornPageMatchCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S18") drawBackCoverIndentCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S19") drawFiveLineCipherCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S21") drawJuly2022TimelineCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S23") drawGenealogyRevealCard(dyn.card.ctx, 768, 768, sec, u);
  else if (sid === "S24") drawCoronerDossierCard(dyn.card.ctx, 768, 768, sec, u);
  if (EVIDENCE_CARD_SHOTS.has(sid)) {
    dyn.card.tex.needsUpdate = true;
  }

  const cardGlow =
    sid === "S04" || sid === "S05" || sid === "S10" || sid === "S19"
      ? "238, 92, 98"
      : sid === "S21" || sid === "S23"
        ? "102, 227, 255"
        : sid === "S18"
          ? "122, 211, 246"
          : "242, 201, 76";

  return (
    <>
      {/* Mounted FIRST so camera, projection, background & fog ALWAYS sync before post-processing! */}
      <SomertonCameraSync pose={cameraPose} bgHex={theme.bg} fogHex={theme.fog} fogDensity={fogDensity} />

      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity + 0.24} />
      <directionalLight position={[3.2, 6.2, 4.5]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-3.8, 3.4, -2.5]} color={theme.rimColor} intensity={theme.rimIntensity} />

      {(sid === "S01" || sid === "S02" || sid === "S03") && (
        <SomertonBeachStage
          sec={sec}
          manTex={dyn.man.tex}
          detectiveTex={dyn.detective.tex}
          showDetective={sid === "S03"}
          u={u}
        />
      )}

      {(sid === "S06" || sid === "S07") && (
        <StationCloakroomStage
          sec={sec}
          detectiveTex={dyn.detective.tex}
          mode={sid === "S06" ? "corridor_track" : "suitcase_reveal"}
          u={u}
        />
      )}

      {(sid === "S11" || sid === "S12") && (
        <ForensicLabStage
          sec={sec}
          clelandTex={dyn.cleland.tex}
          otsFgTex={dyn.otsFg.tex}
          fobExtractTex={dyn.fobExtract.tex}
          otsMode={sid === "S12"}
        />
      )}

      {(sid === "S15" || sid === "S16") && (
        <GlenelgCarStreetStage
          sec={sec}
          witnessTex={dyn.witness.tex}
          detectiveTex={dyn.detective.tex}
          actionCarMode={sid === "S16"}
          u={u}
        />
      )}

      {sid === "S20" && <ColdWarArchiveStage sec={sec} spyTex={dyn.spy.tex} u={u} />}

      {sid === "S22" && (
        <DnaPlasterCastStage
          sec={sec}
          plasterCastTex={dyn.plasterCast.tex}
          handForcepsTex={dyn.handForceps.tex}
        />
      )}

      {EVIDENCE_CARD_SHOTS.has(sid) && (
        <EvidenceTableStage
          sec={sec}
          cardTex={dyn.card.tex}
          glowRgb={cardGlow}
          tiltY={sid === "S05" || sid === "S10" || sid === "S18" || sid === "S23" ? -0.02 : 0.02}
        />
      )}

      {sid === "S25" && <CloseupShadowStage sec={sec} manTex={dyn.man.tex} />}
      {sid === "S26" && <FinaleTopDownTableStage sec={sec} tableTex={dyn.table.tex} u={u} />}

      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

const SomertonOverlayStamp: React.FC = () => {
  const frame = useCurrentFrame();
  const shot = getActiveShot(EP012_PRIA_SOMERTON_1948_TIMELINE, frame);
  const sid = shot?.shot_id ?? "S01";

  if (sid === "S01" || sid === "S02" || sid === "S03") {
    return <SomertonTopStamp topTag="KISAH NYATA · 1 DESEMBER 1948" mainLabel="PANTAI SOMERTON, ADELAIDE" accent="#F2C94C" />;
  }
  if (sid === "S06" || sid === "S07") {
    return <SomertonTopStamp topTag="14 JANUARI 1949" mainLabel="STASIUN KERETA ADELAIDE" accent="#F59E0B" />;
  }
  if (sid === "S11" || sid === "S12") {
    return <SomertonTopStamp topTag="APRIL 1949 · FORENSIK" mainLabel="PROF. SIR JOHN CLELAND" accent="#F2C94C" />;
  }
  if (sid === "S15" || sid === "S16") {
    return <SomertonTopStamp topTag="JULI 1949 · GLENELG" mainLabel="BUKU DI MOBIL WARGA" accent="#7AD3F6" />;
  }
  if (sid === "S20") {
    return <SomertonTopStamp topTag="1948 — 2022 · 74 TAHUN" mainLabel="TEORI SPIONASE PERANG DINGIN" accent="#FF6B70" />;
  }
  if (sid === "S22") {
    return <SomertonTopStamp topTag="JULI 2022 · ANALISIS DNA" mainLabel="RAMBUT CETAKAN GIPS 1948" accent="#66E3FF" />;
  }
  if (sid === "S25") {
    return <SomertonTopStamp topTag="KASUS BELUM TUNTAS" mainLabel="SEBAB KEMATIAN SAMAR" accent="#F2C94C" />;
  }
  return null;
};

export const Ep012PriaSomerton1948Scene: React.FC<StandardEpisodeProps> = (props) => (
  <AbsoluteFill>
    <MoodyEpisodeShell
      words={EP012_PRIA_SOMERTON_1948_WORDS}
      timeline={EP012_PRIA_SOMERTON_1948_TIMELINE}
      subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
      themeGenre={props.themeGenre ?? "documentary"}
      {...props}
    >
      <StageContent />
    </MoodyEpisodeShell>
    <SomertonOverlayStamp />
  </AbsoluteFill>
);
