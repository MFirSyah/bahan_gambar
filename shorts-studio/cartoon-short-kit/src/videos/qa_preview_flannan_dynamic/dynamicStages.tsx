/**
 * Dedicated Dynamic 2D-on-3D Animated Stages for the Flannan Part 1 QA Preview.
 *
 * Style preserved 100%: Moody Editorial 2D-on-3D (slate-indigo vs warm amber contrast,
 * InkPass world outlines, NOINK 2D illustrated characters & crisp Canvas2D textures).
 * Completely isolated from `batch_20261207_flannan_1900/` (zero edits to legacy files).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { clamp01, createCanvas2D, finalizeCanvasTexture, lerp, smoothstep } from "../../lib/editorial25d";
import { FloatingMotes, NoInkPlane } from "../batch_20261207_flannan_1900/shared/stages";
import {
  drawFresnelLensTex,
  drawScotlandMapCard,
  drawSteamshipArchtorTex,
  makeAtlanticSeaTex,
  makeAtlanticSkyTex,
  makeDownConeTex,
  makeDynamicCanvas,
  makeGraniteWallTex,
  makeKitchenDoorTex,
  makeLightBeamTex,
  makeLighthouseTowerTex,
  makeOakPlankTex,
  makeRadialGlowTex,
  makeWallClockFaceTex,
  makeWroughtIronGateTex,
} from "../batch_20261207_flannan_1900/shared/textures";

// ---------------------------------------------------------------------------
// 1. S03 — ECU Fresnel Lens Blackout Stage (flickers & snaps cold at blackoutT)
// ---------------------------------------------------------------------------
export const FresnelBlackoutECUStage: React.FC<{ sec: number; blackoutT: number }> = ({ sec, blackoutT }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("storm_dark"), []);
  const glowAmber = useMemo(() => makeRadialGlowTex("255, 206, 108"), []);
  const glowCold = useMemo(() => makeRadialGlowTex("132, 186, 232"), []);
  const lensDyn = useMemo(() => makeDynamicCanvas(768, 768), []);

  const lit = clamp01(1 - blackoutT);
  const flicker = lit > 0.08 ? lit * (0.86 + 0.14 * Math.sin(sec * 24)) : 0;
  drawFresnelLensTex(lensDyn.ctx, 768, 768, sec * (0.4 + lit * 1.4));
  lensDyn.tex.needsUpdate = true;

  return (
    <group>
      <pointLight position={[0, 1.9, 2.2]} color={lit > 0.15 ? "#FFCA72" : "#78A8D4"} intensity={lit > 0.15 ? 9.5 * flicker : 3.2} distance={12} />
      <NoInkPlane position={[0, 2.2, -9]} args={[14, 14]} map={skyTex} transparent={false} />
      {/* Curved lantern glasshouse mullions */}
      {[-1.55, -0.78, 0.78, 1.55].map((x, i) => (
        <mesh key={i} position={[x, 2.0, -1.6]}>
          <boxGeometry args={[0.07, 4.4, 0.08]} />
          <meshStandardMaterial color="#1B2532" roughness={0.55} />
        </mesh>
      ))}
      {/* Cast-iron rotating brass turntable pedestal */}
      <mesh position={[0, 0.55, -0.2]} rotation={[0, sec * (0.3 + lit * 0.9), 0]}>
        <cylinderGeometry args={[0.92, 1.08, 0.42, 14]} />
        <meshStandardMaterial color={lit > 0.15 ? "#B58E44" : "#3A495A"} metalness={0.55} roughness={0.4} />
      </mesh>
      {/* First-order Fresnel catadioptric optic */}
      <group position={[0, 1.92, -0.2]} rotation={[0, Math.sin(sec * 1.6) * 0.12 * lit, 0]}>
        <NoInkPlane
          args={[2.35, 2.35]}
          map={lensDyn.tex}
          color={lit > 0.12 ? "#FFFFFF" : "#627B96"}
          depthWrite={false}
        />
      </group>
      {flicker > 0.03 ? (
        <NoInkPlane position={[0, 1.92, 0.1]} args={[3.4, 3.4]} map={glowAmber} opacity={0.78 * flicker} additive depthWrite={false} />
      ) : (
        <NoInkPlane position={[0, 1.92, 0.1]} args={[2.6, 2.6]} map={glowCold} opacity={0.28} additive depthWrite={false} />
      )}
      <FloatingMotes sec={sec} rain count={30} color="#B8D4EA" opacity={0.34} center={[0, 2.0, 0.4]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 2. S05 — Brass Dedication Plaque (7 Des 1899) & Rotating Clockwork Gears
// ---------------------------------------------------------------------------
function makeBrassPlaqueTex(): THREE.CanvasTexture {
  const [c, g] = createCanvas2D(768, 512);
  const bg = g.createLinearGradient(0, 0, 768, 512);
  bg.addColorStop(0, "#4B3A21");
  bg.addColorStop(0.5, "#7A5D2E");
  bg.addColorStop(1, "#3A2C18");
  g.fillStyle = bg;
  g.fillRect(0, 0, 768, 512);

  g.strokeStyle = "#E8C36A";
  g.lineWidth = 10;
  g.strokeRect(24, 24, 720, 464);
  g.lineWidth = 3;
  g.strokeRect(42, 42, 684, 428);

  // Corner brass rivets
  for (const [rx, ry] of [
    [64, 64],
    [704, 64],
    [64, 448],
    [704, 448],
  ]) {
    g.fillStyle = "#F4D47C";
    g.beginPath();
    g.arc(rx, ry, 12, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2A1F0E";
    g.lineWidth = 3;
    g.stroke();
  }

  g.textAlign = "center";
  g.fillStyle = "#F6D988";
  g.font = "700 28px Georgia, serif";
  g.fillText("NORTHERN LIGHTHOUSE BOARD", 384, 130);
  g.fillStyle = "#FFF1C4";
  g.font = "700 54px Georgia, serif";
  g.fillText("EILEAN MÒR", 384, 224);
  g.fillStyle = "#E9C46A";
  g.font = "700 40px Georgia, serif";
  g.fillText("7 DESEMBER 1899", 384, 305);
  g.fillStyle = "#D4B168";
  g.font = "600 24px Georgia, serif";
  g.fillText("FLANNAN ISLES · SKOTLANDIA", 384, 386);
  return finalizeCanvasTexture(c);
}

export const BrassPlaqueGearStage: React.FC<{ sec: number; glintU: number }> = ({ sec, glintU }) => {
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const plaqueTex = useMemo(() => makeBrassPlaqueTex(), []);
  const glow = useMemo(() => makeRadialGlowTex("255, 212, 124"), []);

  return (
    <group>
      <pointLight position={[lerp(-2.0, 2.0, glintU), 2.8, 2.4]} color="#FFD68A" intensity={9.5} distance={10} />
      <mesh position={[0, 1.8, -1.2]}>
        <boxGeometry args={[6.4, 6.4, 0.4]} />
        <meshStandardMaterial map={graniteTex} color="#58697B" roughness={0.86} />
      </mesh>
      {/* Rotating brass lantern drive gears behind/beside plaque */}
      <group position={[-1.05, 0.88, -0.78]} rotation={[0, 0, sec * 0.9]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 0.14, 12]} />
          <meshStandardMaterial color="#B9913F" metalness={0.62} roughness={0.35} />
        </mesh>
      </group>
      <group position={[1.08, 2.72, -0.78]} rotation={[0, 0, -sec * 1.15]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.46, 0.46, 0.14, 10]} />
          <meshStandardMaterial color="#A88035" metalness={0.62} roughness={0.38} />
        </mesh>
      </group>
      {/* Mounted 3D brass plaque */}
      <group position={[0, 2.08, -0.65]}>
        <mesh>
          <boxGeometry args={[2.35, 1.58, 0.14]} />
          <meshStandardMaterial color="#6A4F26" metalness={0.5} roughness={0.42} />
        </mesh>
        <NoInkPlane position={[0, 0, 0.085]} args={[2.24, 1.48]} map={plaqueTex} />
      </group>
      {/* Foreground wrought-iron handrail silhouette for strong parallax pass */}
      <mesh position={[-1.4, 1.4, 1.25]} rotation={[0, 0, 0.06]}>
        <cylinderGeometry args={[0.045, 0.045, 3.6, 8]} />
        <meshStandardMaterial color="#18202B" roughness={0.55} />
      </mesh>
      <NoInkPlane position={[lerp(-1.2, 1.2, glintU), 2.15, -0.2]} args={[2.1, 2.1]} map={glow} opacity={0.42} additive depthWrite={false} />
      <FloatingMotes sec={sec} count={18} color="#F2D492" opacity={0.28} center={[0, 1.8, 0.2]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 3. S07–S10 — Three Keepers Animated 3D Walkway & Distinct Individual Portraits
// ---------------------------------------------------------------------------
export type KeeperId = "ducat" | "marshall" | "mcarthur";

function drawEditorialKeeperPortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  keeper: KeeperId,
  sec: number,
  u: number,
  coldFade = 0,
): void {
  ctx.clearRect(0, 0, w, h);
  const breath = Math.sin(sec * 2.4) * 3.5;
  const blinkPhase = (sec * 0.9 + (keeper === "ducat" ? 0.1 : keeper === "marshall" ? 0.5 : 0.8)) % 3.2;
  const eyeScaleY = blinkPhase > 3.04 ? 0.15 : 1.0;
  const headTurn = (keeper === "ducat" ? 1 : keeper === "marshall" ? -1 : 0.7) * Math.sin(u * Math.PI) * 10;

  const rim = coldFade > 0.45 ? "#8FD0F8" : "#F7C86E";
  const skin = coldFade > 0.45 ? "#B49B8E" : "#D8AC86";
  const skinShade = coldFade > 0.45 ? "#715E5A" : "#90684D";
  const coat = keeper === "mcarthur" ? "#2E3A46" : keeper === "marshall" ? "#28394C" : "#223143";
  const coatShade = "#131C28";
  const ink = "#0D1119";

  const cx = w * 0.5 + headTurn * 0.4;
  const cy = h * 0.44 + breath;

  // Shoulders & heavy maritime oilskin coat
  ctx.fillStyle = coat;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 210, h + 20);
  ctx.quadraticCurveTo(cx - 195, cy + 160, cx - 105, cy + 122);
  ctx.lineTo(cx + 105, cy + 122);
  ctx.quadraticCurveTo(cx + 195, cy + 160, cx + 210, h + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coat cel shadow & rim highlight
  ctx.fillStyle = coatShade;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 126);
  ctx.lineTo(cx + 105, cy + 122);
  ctx.quadraticCurveTo(cx + 195, cy + 160, cx + 210, h + 20);
  ctx.lineTo(cx - 10, h + 20);
  ctx.closePath();
  ctx.fill();

  // Brass buttons & scarf
  ctx.fillStyle = keeper === "ducat" ? "#6D5B47" : "#4E6278";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 135, 78, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (const by of [cy + 205, cy + 275]) {
    ctx.fillStyle = "#E8C36A";
    ctx.beginPath();
    ctx.arc(cx - 38, by, 10, 0, Math.PI * 2);
    ctx.arc(cx + 38, by, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rim stroke on shoulder
  ctx.strokeStyle = rim;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 190, h - 40);
  ctx.quadraticCurveTo(cx - 180, cy + 158, cx - 100, cy + 124);
  ctx.stroke();

  // Neck + under-chin occlusion wedge
  ctx.fillStyle = skinShade;
  ctx.fillRect(cx - 34, cy + 68, 68, 70);
  ctx.fillStyle = "#080B12";
  ctx.beginPath();
  ctx.moveTo(cx - 36, cy + 88);
  ctx.lineTo(cx + 36, cy + 88);
  ctx.lineTo(cx, cy + 118);
  ctx.closePath();
  ctx.fill();

  // Editorial angular head shape
  const hx = cx + headTurn;
  ctx.fillStyle = skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(hx - 74, cy - 68);
  ctx.lineTo(hx + 74, cy - 68);
  ctx.lineTo(hx + 66, cy + 36);
  ctx.lineTo(hx + 24, cy + 92);
  ctx.lineTo(hx - 24, cy + 92);
  ctx.lineTo(hx - 66, cy + 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cheekbone shadow half
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.moveTo(hx + 8, cy - 66);
  ctx.lineTo(hx + 72, cy - 66);
  ctx.lineTo(hx + 64, cy + 34);
  ctx.lineTo(hx + 22, cy + 88);
  ctx.lineTo(hx + 6, cy + 88);
  ctx.closePath();
  ctx.fill();

  // Distinct facial hair per historical keeper!
  if (keeper === "ducat") {
    // James Ducat: thick seasoned full beard (dark gray-brown)
    ctx.fillStyle = "#2E2B2A";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - 64, cy + 18);
    ctx.quadraticCurveTo(hx - 54, cy + 106, hx, cy + 114);
    ctx.quadraticCurveTo(hx + 54, cy + 106, hx + 64, cy + 18);
    ctx.lineTo(hx + 34, cy + 44);
    ctx.lineTo(hx - 34, cy + 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (keeper === "marshall") {
    // Thomas Marshall: neat Victorian handlebar mustache
    ctx.fillStyle = "#241E1C";
    ctx.beginPath();
    ctx.moveTo(hx - 40, cy + 48);
    ctx.quadraticCurveTo(hx - 14, cy + 30, hx, cy + 40);
    ctx.quadraticCurveTo(hx + 14, cy + 30, hx + 40, cy + 48);
    ctx.quadraticCurveTo(hx + 14, cy + 56, hx, cy + 48);
    ctx.quadraticCurveTo(hx - 14, cy + 56, hx - 40, cy + 48);
    ctx.fill();
  } else {
    // Donald McArthur: rugged stubbled jaw & uneasy brow
    ctx.fillStyle = "rgba(28, 26, 30, 0.35)";
    ctx.beginPath();
    ctx.moveTo(hx - 58, cy + 28);
    ctx.lineTo(hx + 58, cy + 28);
    ctx.lineTo(hx + 24, cy + 90);
    ctx.lineTo(hx - 24, cy + 90);
    ctx.closePath();
    ctx.fill();
  }

  // Expressive eyes (animated blink + glance!)
  const glance = Math.sin(u * Math.PI * 1.4) * 5;
  for (const ex of [hx - 28, hx + 28]) {
    ctx.save();
    ctx.translate(ex, cy - 6);
    ctx.scale(1, eyeScaleY);
    ctx.fillStyle = "#F0ECE4";
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#141923";
    ctx.beginPath();
    ctx.arc(glance, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Heavy editorial brows
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    const tilt = keeper === "mcarthur" ? (ex < hx ? -4 : 4) : 0;
    ctx.moveTo(ex - 18, cy - 22 + tilt);
    ctx.lineTo(ex + 18, cy - 22 - tilt);
    ctx.stroke();
  }

  // Peaked lighthouse keeper's cap with brass emblem (or knit watch cap for McArthur)
  ctx.fillStyle = keeper === "mcarthur" ? "#26323F" : "#1B2534";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  if (keeper === "mcarthur") {
    ctx.beginPath();
    ctx.arc(hx, cy - 64, 78, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#344454";
    ctx.fillRect(hx - 80, cy - 72, 160, 22);
    ctx.strokeRect(hx - 80, cy - 72, 160, 22);
  } else {
    ctx.beginPath();
    ctx.moveTo(hx - 88, cy - 62);
    ctx.lineTo(hx - 74, cy - 124);
    ctx.lineTo(hx + 74, cy - 124);
    ctx.lineTo(hx + 88, cy - 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor brim
    ctx.fillStyle = "#0F141D";
    ctx.beginPath();
    ctx.ellipse(hx, cy - 58, 92, 18, 0, 0, Math.PI);
    ctx.fill();
    // Gold lighthouse badge
    ctx.fillStyle = "#ECC564";
    ctx.beginPath();
    ctx.arc(hx, cy - 90, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const ThreeKeepersWalkwayStage: React.FC<{ sec: number; u: number }> = ({ sec, u }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("beacon_night"), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(3, 1), []);
  const glow = useMemo(() => makeRadialGlowTex("255, 206, 118"), []);
  const k1 = useMemo(() => makeDynamicCanvas(512, 640), []);
  const k2 = useMemo(() => makeDynamicCanvas(512, 640), []);
  const k3 = useMemo(() => makeDynamicCanvas(512, 640), []);

  drawEditorialKeeperPortrait(k1.ctx, 512, 640, "ducat", sec, u, 0);
  k1.tex.needsUpdate = true;
  drawEditorialKeeperPortrait(k2.ctx, 512, 640, "marshall", sec + 0.7, u, 0);
  k2.tex.needsUpdate = true;
  drawEditorialKeeperPortrait(k3.ctx, 512, 640, "mcarthur", sec + 1.4, u, 0.15);
  k3.tex.needsUpdate = true;

  const bob1 = Math.abs(Math.sin(sec * 3.8)) * 0.06;
  const bob2 = Math.abs(Math.sin(sec * 3.8 + 1.1)) * 0.06;
  const bob3 = Math.abs(Math.sin(sec * 3.8 + 2.2)) * 0.05;

  return (
    <group>
      <pointLight position={[0, 3.0, 2.2]} color="#FFD488" intensity={7.5} distance={12} />
      <NoInkPlane position={[0, 2.6, -12]} args={[22, 16]} map={skyTex} transparent={false} />
      {/* Stone gallery parapet & lighthouse base wall */}
      <mesh position={[0, 0.62, -1.6]}>
        <boxGeometry args={[8.4, 1.35, 1.2]} />
        <meshStandardMaterial map={graniteTex} color="#687C90" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.4, -0.35]}>
        <boxGeometry args={[8.4, 0.14, 0.12]} />
        <meshStandardMaterial color="#1F2834" roughness={0.5} />
      </mesh>
      {/* All three keepers animated across the gallery in depth (all 3 framed cleanly in 9:16!) */}
      <NoInkPlane position={[-0.92 + u * 0.16, 2.04 + bob1, -0.82]} args={[1.18, 1.48]} map={k1.tex} />
      <NoInkPlane position={[0.0 + u * 0.14, 2.08 + bob2, -0.62]} args={[1.22, 1.52]} map={k2.tex} />
      <NoInkPlane position={[0.92 + u * 0.12, 2.02 + bob3, -0.92]} args={[1.16, 1.45]} map={k3.tex} />
      {/* Warm hanging gallery lantern */}
      <NoInkPlane position={[0.6, 2.7, -0.5]} args={[2.6, 2.6]} map={glow} opacity={0.55} additive depthWrite={false} />
      <FloatingMotes sec={sec} count={24} color="#F2D79A" opacity={0.3} center={[0, 2.1, 0.3]} />
    </group>
  );
};

export const KeeperPortraitDepthStage: React.FC<{ sec: number; u: number; keeper: KeeperId; coldFade?: number }> = ({
  sec,
  u,
  keeper,
  coldFade = 0,
}) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex(coldFade > 0.3 ? "storm_dark" : "beacon_night"), [coldFade]);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const glow = useMemo(() => makeRadialGlowTex(coldFade > 0.3 ? "130, 198, 242" : "248, 206, 118"), [coldFade]);
  const dyn = useMemo(() => makeDynamicCanvas(512, 640), []);

  drawEditorialKeeperPortrait(dyn.ctx, 512, 640, keeper, sec, u, coldFade);
  dyn.tex.needsUpdate = true;

  return (
    <group>
      <pointLight
        position={[-1.4, 2.5, 2.0]}
        color={coldFade > 0.3 ? "#8DC9F0" : "#FFD485"}
        intensity={7.2}
        distance={10}
      />
      <NoInkPlane position={[0, 2.0, -8]} args={[14, 14]} map={skyTex} transparent={false} />
      {/* Stone lighthouse interior arch behind keeper */}
      <mesh position={[-1.7, 1.9, -2.2]}>
        <boxGeometry args={[1.1, 4.4, 0.5]} />
        <meshStandardMaterial map={graniteTex} color="#4A5C6E" roughness={0.9} />
      </mesh>
      <mesh position={[1.7, 1.9, -2.2]}>
        <boxGeometry args={[1.1, 4.4, 0.5]} />
        <meshStandardMaterial map={graniteTex} color="#4A5C6E" roughness={0.9} />
      </mesh>
      <NoInkPlane position={[0, 2.06, -0.9]} args={[3.2, 3.2]} map={glow} opacity={0.44} additive depthWrite={false} />
      <NoInkPlane position={[0, 2.04, 0.0]} args={[1.85, 2.32]} map={dyn.tex} />
      <FloatingMotes sec={sec} rain={coldFade > 0.3} count={26} color={coldFade > 0.3 ? "#B8DCF4" : "#F5D798"} opacity={0.34} center={[0, 2.0, 0.6]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 4. S11 — Rocking Ship Chronometer (00:00 — 15 Des 1900) & Rain Porthole
// ---------------------------------------------------------------------------
export const ShipChronometerStormStage: React.FC<{ sec: number; u: number }> = ({ sec, u }) => {
  const oakTex = useMemo(() => makeOakPlankTex(2, 2), []);
  const clockTex = useMemo(() => makeWallClockFaceTex(), []);
  const glow = useMemo(() => makeRadialGlowTex("255, 198, 108"), []);
  const roll = Math.sin(sec * 2.6) * 0.09;
  const handAngle = lerp(0.55, 0.0, smoothstep(0.05, 0.52, u));

  return (
    <group rotation={[0, 0, roll]}>
      <pointLight position={[Math.sin(sec * 2.2) * 0.8, 3.0, 2.0]} color="#FFC874" intensity={8.2} distance={10} />
      {/* Oak bridge cabin desk */}
      <mesh position={[0, 1.6, -1.6]}>
        <boxGeometry args={[6.4, 5.4, 0.35]} />
        <meshStandardMaterial map={oakTex} color="#4F3926" roughness={0.82} />
      </mesh>
      {/* Brass ship chronometer housing (lifted cleanly above subtitles) */}
      <group position={[0, 2.08, -0.45]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.98, 1.08, 0.24, 24]} />
          <meshStandardMaterial color="#C89E44" metalness={0.62} roughness={0.32} />
        </mesh>
        <NoInkPlane position={[0, 0, 0.14]} args={[1.72, 1.72]} map={clockTex} depthWrite={false} />
        {/* Animated minute hand sweeping to 00:00 midnight! */}
        <group position={[0, 0, 0.17]} rotation={[0, 0, handAngle]}>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.045, 0.68, 0.02]} />
            <meshStandardMaterial color="#D9424B" />
          </mesh>
        </group>
      </group>
      <NoInkPlane position={[0, 2.3, 0.2]} args={[2.8, 2.8]} map={glow} opacity={0.32} additive depthWrite={false} />
      <FloatingMotes sec={sec} rain count={30} color="#BDD8EE" opacity={0.32} center={[0, 2.0, 0.8]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 5. S13 — Storm Deck Bow Crashing Waves Action Shot
// ---------------------------------------------------------------------------
export const StormBowWaveActionStage: React.FC<{ sec: number; u: number }> = ({ sec, u }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("storm_dark"), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const shipDyn = useMemo(() => makeDynamicCanvas(1024, 512), []);
  drawSteamshipArchtorTex(shipDyn.ctx, 1024, 512, sec);
  shipDyn.tex.needsUpdate = true;

  const flash = Math.exp(-Math.pow((u - 0.32) / 0.06, 2)) * 0.9;
  const heave = Math.sin(sec * 3.1) * 0.18;

  return (
    <group>
      <pointLight position={[0, 5.2, 2.5]} color={flash > 0.2 ? "#DDEEFF" : "#8AB4DA"} intensity={5.2 + flash * 14} distance={20} />
      <NoInkPlane position={[0, 3.4, -14]} args={[22, 18]} map={skyTex} transparent={false} color={flash > 0.2 ? "#C8E0F6" : "#FFFFFF"} />
      {/* Pitching iron steamship prow close up */}
      <group position={[lerp(-0.4, 0.35, u), 1.95 + heave, -2.0]} rotation={[0, 0, Math.sin(sec * 2.5) * 0.08]}>
        <NoInkPlane args={[5.4, 2.7]} map={shipDyn.tex} depthWrite={false} />
      </group>
      {/* Towering churning 3D wave crests */}
      {[-1.2, 0.2, 1.4].map((wz, i) => (
        <mesh
          key={i}
          position={[Math.sin(sec * (1.8 + i * 0.4)) * 0.8, 0.72 + Math.cos(sec * 2.4 + i) * 0.26, wz]}
          rotation={[-0.18, 0, Math.sin(sec * 1.9 + i) * 0.06]}
        >
          <boxGeometry args={[12, 0.95, 1.3]} />
          <meshStandardMaterial map={seaTex} color={i === 2 ? "#1E3A54" : "#2D5272"} roughness={0.78} />
        </mesh>
      ))}
      <FloatingMotes sec={sec} rain count={68} color="#D4E8F8" opacity={0.58} area={[6.8, 7.6, 5.0]} center={[0, 2.4, 0.8]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 6. S14 & S15 — Lookout OTS & Binocular POV on Dead Dark Lighthouse Cupola
// ---------------------------------------------------------------------------
function makeBinocularMaskTex(): THREE.CanvasTexture {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = "#06090F";
  g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(178, 256, 148, 0, Math.PI * 2);
  g.arc(334, 256, 148, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = "source-over";
  g.strokeStyle = "rgba(140, 178, 210, 0.35)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(178, 256, 146, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(334, 256, 146, 0, Math.PI * 2);
  g.stroke();
  return finalizeCanvasTexture(c);
}

export const DeadCupolaLookoutStage: React.FC<{ sec: number; u: number; povMode: boolean; impactHit: number }> = ({
  sec,
  u,
  povMode,
  impactHit,
}) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("storm_dark"), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const maskTex = useMemo(() => makeBinocularMaskTex(), []);

  return (
    <group>
      <pointLight position={[-1.8, 4.8, 2.5]} color="#88B4DA" intensity={6.2} distance={18} />
      <NoInkPlane position={[0, 3.0, -14]} args={[20, 18]} map={skyTex} transparent={false} />
      {/* Distant dark unlit lighthouse tower & dead lantern cupola */}
      <group position={[0.12 + impactHit * 0.05, povMode ? 0.65 : 0.45, -4.6]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.42, 0.62, 3.1, 14]} />
          <meshStandardMaterial map={towerTex} color="#9BA8B5" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.95, 0]}>
          <cylinderGeometry args={[0.62, 0.50, 0.22, 14]} />
          <meshStandardMaterial color="#1F2833" />
        </mesh>
        {/* PITCH BLACK dead lantern glass */}
        <mesh position={[0, 3.38, 0]}>
          <cylinderGeometry args={[0.40, 0.40, 0.66, 12]} />
          <meshStandardMaterial color="#0F1722" emissive="#060B12" emissiveIntensity={0.1} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3.76, 0]}>
          <sphereGeometry args={[0.43, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#0E141D" />
        </mesh>
      </group>
      {/* OTS foreground lookout shoulder & bridge rail (POV binocular mask rendered crisply as 2D HUD overlay!) */}
      {!povMode && (
        <group position={[-0.75, 1.0, 1.45]} rotation={[0, 0, Math.sin(sec * 1.8) * 0.03]}>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[1.35, 1.5, 0.45]} />
            <meshStandardMaterial color="#172230" roughness={0.9} />
          </mesh>
          <mesh position={[0.22, 1.15, 0]}>
            <sphereGeometry args={[0.38, 12, 10]} />
            <meshStandardMaterial color="#141E2B" roughness={0.85} />
          </mesh>
          <mesh position={[0.75, 0.58, -0.35]}>
            <boxGeometry args={[3.4, 0.14, 0.14]} />
            <meshStandardMaterial color="#4D3725" roughness={0.75} />
          </mesh>
        </group>
      )}
      <FloatingMotes sec={sec} rain count={50} color="#C4DCF0" opacity={0.45} center={[0, 2.8, 0.5]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 7. S16 & S17 — 3D Angled Nautical Chart Desk (Leith Route + Storm Vortex)
// ---------------------------------------------------------------------------
export const NauticalChartTable3DStage: React.FC<{ sec: number; u: number; stormPhase: boolean }> = ({
  sec,
  u,
  stormPhase,
}) => {
  const oakTex = useMemo(() => makeOakPlankTex(2, 2), []);
  const mapDyn = useMemo(() => makeDynamicCanvas(768, 768), []);
  const cone = useMemo(() => makeDownConeTex(stormPhase ? "122, 211, 246" : "245, 206, 124"), [stormPhase]);

  drawScotlandMapCard(mapDyn.ctx, 768, 768, sec, u, stormPhase ? "leith_hesperus" : "archtor");
  mapDyn.tex.needsUpdate = true;

  return (
    <group>
      <pointLight position={[Math.sin(sec * 1.4) * 0.4, 3.6, 1.6]} color={stormPhase ? "#88CCF2" : "#FFD892"} intensity={8.2} distance={12} />
      {/* Warm wooden navigator table tilted cinematically */}
      <group position={[0, 1.75, -0.4]} rotation={[-0.22, Math.sin(sec * 0.6) * 0.04, 0]}>
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[3.6, 3.4, 0.14]} />
          <meshStandardMaterial map={oakTex} color="#58402C" roughness={0.78} />
        </mesh>
        <NoInkPlane position={[0, 0, 0.02]} args={[2.55, 2.55]} map={mapDyn.tex} />
        {/* 3D brass dividers / compass resting on chart corner */}
        <mesh position={[1.05, -0.88, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 0.08, 16]} />
          <meshStandardMaterial color="#D4AA4C" metalness={0.62} roughness={0.35} />
        </mesh>
      </group>
      <NoInkPlane position={[0, 2.45, 0.25]} args={[3.6, 4.0]} map={cone} opacity={0.28} additive depthWrite={false} />
      <FloatingMotes sec={sec} rain={stormPhase} count={24} color={stormPhase ? "#A8D8F5" : "#F0D49A"} opacity={0.34} center={[0, 1.9, 0.5]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 8. S20 — ECU Empty Island Flagstaff & Whipping Bare Halyard Rope
// ---------------------------------------------------------------------------
export const EmptyFlagstaffECUStage: React.FC<{ sec: number }> = ({ sec }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const whip = Math.sin(sec * 9.5) * 0.16;

  return (
    <group>
      <pointLight position={[-2.0, 4.0, 2.5]} color="#C8DEEE" intensity={6.5} distance={14} />
      <NoInkPlane position={[0, 2.8, -10]} args={[18, 16]} map={skyTex} transparent={false} />
      {/* Tall whitewashed bare flagpole */}
      <mesh position={[0, 2.2, -0.8]}>
        <cylinderGeometry args={[0.075, 0.11, 5.2, 10]} />
        <meshStandardMaterial color="#D8E0E8" roughness={0.48} />
      </mesh>
      {/* Cross yardarm */}
      <mesh position={[0, 3.25, -0.8]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 1.55, 8]} />
        <meshStandardMaterial color="#CFD8E0" roughness={0.5} />
      </mesh>
      {/* Brass finial ball at top */}
      <mesh position={[0, 4.85, -0.8]}>
        <sphereGeometry args={[0.12, 12, 10]} />
        <meshStandardMaterial color="#D8B256" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Loose bare halyard rope whipping violently in Atlantic gale — NO FLAG! */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const y = 3.2 - i * 0.42;
        const x = 0.22 + Math.sin(sec * 10.5 - i * 0.7) * (0.14 + i * 0.045);
        return (
          <mesh key={i} position={[x, y, -0.78]} rotation={[0, 0, whip + i * 0.06]}>
            <cylinderGeometry args={[0.016, 0.016, 0.46, 6]} />
            <meshStandardMaterial color="#9BA6B0" roughness={0.85} />
          </mesh>
        );
      })}
      <FloatingMotes sec={sec} rain count={36} color="#C6DDF0" opacity={0.38} center={[0, 2.4, 0.4]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 9. S21 — Empty Wet Stone Landing Dock & Swaying Iron Crane Hook (Zero Crates)
// ---------------------------------------------------------------------------
export const EmptyDockCraneStage: React.FC<{ sec: number }> = ({ sec }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(3, 2), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const swing = Math.sin(sec * 2.1) * 0.16;

  return (
    <group>
      <pointLight position={[1.8, 4.4, 2.4]} color="#C8DEEE" intensity={6.8} distance={15} />
      <NoInkPlane position={[0, 2.8, -12]} args={[20, 16]} map={skyTex} transparent={false} />
      {/* Rolling cold sea beside dock */}
      <mesh position={[0, 0.2 + Math.sin(sec * 1.4) * 0.08, -4.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 20]} />
        <meshStandardMaterial map={seaTex} color="#2E4E6A" roughness={0.8} />
      </mesh>
      {/* Bare wet granite landing platform — conspicuously EMPTY */}
      <mesh position={[0, 0.65, -1.6]}>
        <boxGeometry args={[4.4, 1.1, 3.2]} />
        <meshStandardMaterial map={graniteTex} color="#6E8296" roughness={0.78} />
      </mesh>
      {/* Dark iron dock derrick arm + empty swaying hook & chain */}
      <mesh position={[-1.45, 2.4, -1.4]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.16, 3.2, 0.16]} />
        <meshStandardMaterial color="#202A36" roughness={0.55} />
      </mesh>
      <group position={[-0.78, 3.55, -1.4]} rotation={[0, 0, swing]}>
        <mesh position={[0, -0.82, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 1.64, 6]} />
          <meshStandardMaterial color="#4A5664" />
        </mesh>
        {/* Empty iron cargo hook */}
        <mesh position={[0, -1.72, 0]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.14, 0.038, 8, 16, Math.PI * 1.35]} />
          <meshStandardMaterial color="#7C8A98" metalness={0.55} roughness={0.4} />
        </mesh>
      </group>
      <FloatingMotes sec={sec} rain count={34} color="#C4DCF0" opacity={0.36} center={[0, 2.0, 0.3]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 10. S22 — ECU Brass Steamship Whistle Erupting Pressurized Steam
// ---------------------------------------------------------------------------
export const BrassSteamWhistleECUStage: React.FC<{ sec: number; blastT: number }> = ({ sec, blastT }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const smokeGlow = useMemo(() => makeRadialGlowTex("240, 246, 252"), []);
  const b = clamp01(blastT);

  return (
    <group>
      <pointLight position={[1.4, 3.2, 2.2]} color="#FFE2A8" intensity={7.5} distance={12} />
      <NoInkPlane position={[0, 2.6, -10]} args={[18, 16]} map={skyTex} transparent={false} />
      {/* Steamship funnel stack with red/black maritime band */}
      <mesh position={[-0.45, 1.55, -1.35]}>
        <cylinderGeometry args={[0.72, 0.78, 4.2, 16]} />
        <meshStandardMaterial color="#242C36" roughness={0.62} />
      </mesh>
      <mesh position={[-0.45, 2.45, -1.35]}>
        <cylinderGeometry args={[0.74, 0.75, 0.65, 16]} />
        <meshStandardMaterial color="#A83834" roughness={0.55} />
      </mesh>
      {/* Prominent brass steam whistle pipe & bell */}
      <group position={[0.45, 1.85, -0.65]} rotation={[0, 0, Math.sin(sec * 36) * 0.015 * b]}>
        <mesh position={[0, -0.65, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.4, 10]} />
          <meshStandardMaterial color="#B58E3C" metalness={0.68} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.17, 0.14, 0.68, 14]} />
          <meshStandardMaterial color="#E5BE5C" metalness={0.72} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <sphereGeometry args={[0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#F2D178" metalness={0.72} roughness={0.25} />
        </mesh>
      </group>
      {/* Billowing animated steam plume jets */}
      {[0, 1, 2, 3, 4].map((i) => {
        const t = clamp01(b * 1.4 - i * 0.14);
        const s = 0.65 + t * 2.2;
        return (
          <NoInkPlane
            key={i}
            position={[0.45 + t * (1.25 + i * 0.18), 2.15 + t * (1.55 + i * 0.12), -0.35 + i * 0.08]}
            args={[s, s]}
            map={smokeGlow}
            opacity={t > 0.02 ? (1 - t * 0.68) * 0.85 : 0}
            depthWrite={false}
          />
        );
      })}
      <FloatingMotes sec={sec} count={20} color="#E6EEF6" opacity={0.32} center={[0, 2.2, 0.4]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 11. S23 — Red Signal Flare Arcing Over Pitch-Black Lighthouse Tower
// ---------------------------------------------------------------------------
export const RedFlareSkyArcStage: React.FC<{ sec: number; flareT: number }> = ({ sec, flareT }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("storm_dark"), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const redGlow = useMemo(() => makeRadialGlowTex("255, 86, 76"), []);
  const smokeGlow = useMemo(() => makeRadialGlowTex("240, 178, 170"), []);

  const f = clamp01(flareT);
  const fx = lerp(-1.45, 0.62, f);
  const fy = 1.15 + Math.sin(f * Math.PI * 0.78) * 3.85;
  const fOp = f > 0.02 && f < 0.96 ? Math.min(1, f * 6) * (1 - clamp01((f - 0.66) / 0.30)) : 0;

  return (
    <group>
      <pointLight position={[fx, fy, -1.8]} color="#FF5C52" intensity={12.0 * fOp + 1.2} distance={18} />
      <NoInkPlane position={[0, 3.6, -15]} args={[24, 20]} map={skyTex} transparent={false} />
      {/* Silent dark Eilean Mor cliff & dead tower bathed in passing crimson glow */}
      <group position={[0.25, 0.0, -5.8]}>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[1.6, 2.8, 1.8, 7]} />
          <meshStandardMaterial color="#586A7C" flatShading />
        </mesh>
        <mesh position={[0.1, 2.85, 0]}>
          <cylinderGeometry args={[0.36, 0.52, 3.2, 14]} />
          <meshStandardMaterial map={towerTex} color="#CFD4DA" />
        </mesh>
        <mesh position={[0.1, 4.65, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.52, 12]} />
          <meshStandardMaterial color="#16202C" />
        </mesh>
        <mesh position={[0.1, 4.98, 0]}>
          <sphereGeometry args={[0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#101720" />
        </mesh>
      </group>
      {/* Trailing flare smoke arc */}
      {fOp > 0.03 &&
        [1, 2, 3, 4].map((i) => {
          const tf = Math.max(0, f - i * 0.065);
          const tx = lerp(-1.45, 0.62, tf);
          const ty = 1.15 + Math.sin(tf * Math.PI * 0.78) * 3.85;
          return (
            <NoInkPlane
              key={i}
              position={[tx, ty, -3.2]}
              args={[0.55 + i * 0.16, 0.55 + i * 0.16]}
              map={smokeGlow}
              opacity={fOp * (0.55 - i * 0.1)}
              depthWrite={false}
            />
          );
        })}
      {fOp > 0.03 && (
        <NoInkPlane position={[fx, fy, -3.0]} args={[2.5, 2.5]} map={redGlow} opacity={0.95 * fOp} additive depthWrite={false} />
      )}
      <FloatingMotes sec={sec} rain count={32} color="#D8A8A8" opacity={0.34} center={[0, 2.8, 0.2]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 12. S24 — FIXES MISMATCH! Joseph Moore Actively Rowing Wooden Boat on Waves
// ---------------------------------------------------------------------------
export const MooreRowboatWavesStage: React.FC<{ sec: number; u: number; mooreTex: THREE.Texture }> = ({
  sec,
  u,
  mooreTex,
}) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const oakTex = useMemo(() => makeOakPlankTex(2, 1), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 1), []);
  const glowAmber = useMemo(() => makeRadialGlowTex("255, 210, 120"), []);
  const foamGlow = useMemo(() => makeRadialGlowTex("228, 240, 250"), []);

  const strokeCycle = sec * 3.4;
  const oarSweep = Math.sin(strokeCycle) * 0.45;
  const oarDip = Math.cos(strokeCycle) * 0.18;
  const boatX = lerp(-0.95, 0.55, u);
  const boatBob = Math.sin(sec * 2.5) * 0.08;
  const boatPitch = Math.sin(sec * 2.1) * 0.045;
  const splashOp = clamp01(-Math.sin(strokeCycle) * 0.9);

  return (
    <group>
      <pointLight position={[boatX + 0.75, 1.9, 0.6]} color="#FFD484" intensity={7.5} distance={10} />
      <NoInkPlane position={[0, 3.0, -14]} args={[22, 18]} map={skyTex} transparent={false} />
      {/* Rocky landing cliff approaching on the right */}
      <group position={[2.8, 1.2, -3.8]}>
        <mesh>
          <dodecahedronGeometry args={[2.1, 0]} />
          <meshStandardMaterial map={graniteTex} color="#5C7084" flatShading roughness={0.9} />
        </mesh>
      </group>
      {/* Churning 3D Atlantic ocean plane & foreground swells */}
      <mesh position={[0, 0.72 + boatBob * 0.5, -4.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 22]} />
        <meshStandardMaterial map={seaTex} color="#2C4F6D" roughness={0.78} />
      </mesh>
      <mesh position={[Math.sin(sec * 1.4) * 0.6, 0.62 - boatBob, 1.3]} rotation={[-0.1, 0, 0]}>
        <boxGeometry args={[14, 0.52, 0.95]} />
        <meshStandardMaterial color="#1A354E" roughness={0.85} />
      </mesh>

      {/* Wooden coastal rowboat + seated Joseph Moore tucked inside hull + foreground gunwale + animated oars */}
      <group position={[boatX, 1.15 + boatBob, -0.55]} rotation={[0, 0.16, boatPitch]}>
        {/* Back wall & floor of clinker oak rowboat hull */}
        <mesh position={[0, 0.10, -0.22]}>
          <boxGeometry args={[2.35, 0.48, 0.44]} />
          <meshStandardMaterial map={oakTex} color="#5D442D" roughness={0.82} />
        </mesh>
        {/* Seated Joseph Moore tucked properly inside the boat hull */}
        <group position={[-0.08, 0.68, 0.02]} rotation={[0, 0, -oarSweep * 0.16]}>
          <NoInkPlane args={[1.02, 1.42]} map={mooreTex} />
        </group>
        {/* Foreground oak gunwale side covering seated legs cleanly */}
        <mesh position={[0, 0.22, 0.32]}>
          <boxGeometry args={[2.38, 0.58, 0.24]} />
          <meshStandardMaterial map={oakTex} color="#826040" roughness={0.76} />
        </mesh>
        {/* Dark mahogany top trim rail */}
        <mesh position={[0, 0.52, 0.34]}>
          <boxGeometry args={[2.46, 0.09, 0.28]} />
          <meshStandardMaterial color="#3E2A1B" roughness={0.68} />
        </mesh>
        {/* Pointed bow & stern */}
        <mesh position={[1.28, 0.26, 0.06]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.58, 0.48, 0.68]} />
          <meshStandardMaterial map={oakTex} color="#745437" roughness={0.78} />
        </mesh>
        <mesh position={[-1.22, 0.22, 0.06]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.44, 0.46, 0.72]} />
          <meshStandardMaterial map={oakTex} color="#684B32" roughness={0.8} />
        </mesh>
        {/* Animated foreground wooden oar + paddle blade dipping into waves */}
        <group position={[0.12, 0.46, 0.46]} rotation={[0.25 + oarDip, oarSweep, -0.32]}>
          <mesh position={[0.35, -0.22, 0.32]} rotation={[0.4, 0, -0.7]}>
            <cylinderGeometry args={[0.028, 0.034, 1.85, 8]} />
            <meshStandardMaterial color="#B8905A" roughness={0.7} />
          </mesh>
          <mesh position={[0.92, -0.58, 0.52]} rotation={[0.4, 0, -0.7]}>
            <boxGeometry args={[0.14, 0.42, 0.04]} />
            <meshStandardMaterial color="#C89E64" roughness={0.72} />
          </mesh>
        </group>
        {/* Oar water splash burst synced to stroke */}
        <NoInkPlane
          position={[0.68, 0.05, 0.85]}
          args={[1.15, 0.65]}
          map={foamGlow}
          opacity={splashOp * 0.85}
          depthWrite={false}
        />
        {/* Warm amber bow lantern guiding toward landing */}
        <NoInkPlane position={[1.26, 0.72, 0.14]} args={[1.45, 1.45]} map={glowAmber} opacity={0.88} additive depthWrite={false} />
      </group>
      <FloatingMotes sec={sec} rain count={36} color="#C4DDF2" opacity={0.38} center={[0, 2.0, 0.6]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 13. S26 & S27 — ECU Iron Gate Latch & OTS Gloved Hand Pushing Oak Door
// ---------------------------------------------------------------------------
export const IronGateLatchECUStage: React.FC<{ sec: number; rattle: number }> = ({ sec, rattle }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("storm_dark"), []);
  const gateTex = useMemo(() => makeWroughtIronGateTex(), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const glowAmber = useMemo(() => makeRadialGlowTex("255, 206, 124"), []);
  const shakeX = Math.sin(sec * 42) * 0.035 * rattle;

  return (
    <group>
      <pointLight position={[-0.9, 1.9, 1.8]} color="#FFD48A" intensity={7.2} distance={10} />
      <NoInkPlane position={[0, 2.4, -12]} args={[20, 16]} map={skyTex} transparent={false} />
      {/* Unlit stone lighthouse tower looming behind closed iron gate */}
      <mesh position={[0.25, 2.6, -6.5]}>
        <cylinderGeometry args={[0.45, 0.68, 4.6, 14]} />
        <meshStandardMaterial map={towerTex} color="#A4B0BC" />
      </mesh>
      {/* Heavy closed wrought-iron gate bars + rattling center iron latch */}
      <group position={[shakeX, 1.65, -0.5]}>
        <NoInkPlane args={[2.55, 3.6]} map={gateTex} depthWrite={false} />
        <mesh position={[0, 0.05, 0.14]}>
          <boxGeometry args={[0.42, 0.22, 0.14]} />
          <meshStandardMaterial color="#384452" metalness={0.62} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.18, 0.18]}>
          <boxGeometry args={[0.22, 0.28, 0.12]} />
          <meshStandardMaterial color="#C89E44" metalness={0.65} roughness={0.35} />
        </mesh>
      </group>
      <NoInkPlane position={[-0.85, 1.45, 0.55]} args={[1.9, 1.9]} map={glowAmber} opacity={0.55} additive depthWrite={false} />
      <FloatingMotes sec={sec} rain count={28} color="#C4DCF0" opacity={0.36} center={[0, 2.0, 0.5]} />
    </group>
  );
};

export const OTSDoorHandlePushStage: React.FC<{ sec: number; pushT: number }> = ({ sec, pushT }) => {
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const doorTex = useMemo(() => makeKitchenDoorTex(), []);
  const glowAmber = useMemo(() => makeRadialGlowTex("255, 206, 120"), []);
  const glowCyan = useMemo(() => makeRadialGlowTex("110, 204, 248"), []);
  const p = clamp01(pushT);
  const hinge = -p * 0.42;

  return (
    <group>
      <pointLight position={[-1.1, 2.0, 1.8]} color="#FFD68C" intensity={7.0} distance={10} />
      <pointLight position={[0.7, 1.8, -1.6]} color="#78C8F2" intensity={3.5 + p * 8.5} distance={9} />
      {/* Granite door frame */}
      <mesh position={[-1.5, 2.0, -0.8]}>
        <boxGeometry args={[1.6, 4.6, 0.6]} />
        <meshStandardMaterial map={graniteTex} color="#6C7E90" />
      </mesh>
      <mesh position={[1.5, 2.0, -0.8]}>
        <boxGeometry args={[1.6, 4.6, 0.6]} />
        <meshStandardMaterial map={graniteTex} color="#6C7E90" />
      </mesh>
      {/* Spilling cold cyan light through opening door gap */}
      <mesh position={[0.3, 1.8, -2.2]}>
        <planeGeometry args={[2.8, 3.8]} />
        <meshBasicMaterial color="#386488" />
      </mesh>
      <NoInkPlane position={[0.52, 1.72, -1.1]} args={[2.2, 3.4]} map={glowCyan} opacity={0.25 + p * 0.72} additive depthWrite={false} />

      {/* Hinged heavy oak kitchen door + 3D brass latch handle */}
      <group position={[-0.68, 1.72, -0.8]} rotation={[0, hinge, 0]}>
        <mesh position={[0.68, 0, 0]}>
          <boxGeometry args={[1.36, 3.2, 0.12]} />
          <meshStandardMaterial map={doorTex} color="#DFC5A4" roughness={0.68} />
        </mesh>
        {/* Brass door handle & latch plate */}
        <mesh position={[1.14, -0.1, 0.08]}>
          <boxGeometry args={[0.12, 0.36, 0.04]} />
          <meshStandardMaterial color="#D8B256" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[1.14, -0.1, 0.15]} rotation={[0, 0, -p * 0.45]}>
          <cylinderGeometry args={[0.042, 0.042, 0.16, 10]} />
          <meshStandardMaterial color="#ECC96C" metalness={0.72} roughness={0.26} />
        </mesh>
      </group>
      {/* Foreground OTS dark wool sleeve & hand pushing brass handle */}
      <group position={[lerp(0.58, 0.42, p), 1.48, lerp(0.55, -0.15, p)]}>
        <mesh rotation={[0.35, -0.22, 0.18]}>
          <boxGeometry args={[0.24, 0.24, 1.15]} />
          <meshStandardMaterial color="#233242" roughness={0.82} />
        </mesh>
        <mesh position={[-0.02, 0.08, -0.58]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color="#D4A682" roughness={0.75} />
        </mesh>
      </group>
      <NoInkPlane position={[-0.85, 1.82, 0.6]} args={[2.0, 2.0]} map={glowAmber} opacity={0.45} additive depthWrite={false} />
      <FloatingMotes sec={sec} count={20} color="#A6D6F2" opacity={0.32} center={[0, 1.8, 0.1]} />
    </group>
  );
};
