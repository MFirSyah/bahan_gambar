/**
 * Reusable 3D Moody Editorial Maritime & Lighthouse Stages (Three.js / R3F)
 * Series: "Misteri Mercusuar Pulau Flannan (1900)" (batch_20261207_flannan_1900)
 *
 * Targeted visual repair (ONLY batch_20261207_flannan_1900):
 * - Recognizable 1900 steamship SS Archtor billboard framed cleanly above subtitle zone.
 * - Ship bridge railing/bulkhead raised so Capt. Harvie is intentionally waist-up behind
 *   a solid oak bridge rail (never floating legless over open water), plus steam whistle puff
 *   & arcing red signal flare trail, and visible empty island flagstaff & dock shelf.
 * - Cliff stairs feature continuous iron handrail, coastal rowboat at bottom landing, and
 *   step-grounded full-body Joseph Moore.
 * - CompoundDoorStage supports explicit `gateMode` (closed wrought-iron outer gate showing
 *   dark tower behind) before transitioning to Moore pushing the unlocked oak kitchen door.
 * - LighthouseKitchenStage adds detailed Roman-numeral wall clock face, lifted lantern key light,
 *   unobstructed unmade wooden bunk bed (`showBunkFocus`), and rich 1912 legend props (`mythMode`:
 *   half-eaten plates, cutlery, spilled mug, flickering candle, prominent 4-leg overturned chair,
 *   and seated weeping keeper silhouette).
 * - LanternRoomStage renders crisp first-order catadioptric Fresnel lens inside framed glasshouse.
 * - LandingCliffStage ensures unclipped full-body Muirhead on East/West piers, detailed red/white
 *   banded lifebuoy, twisted rails, 1-ton boulder with drag furrow, and all 3 keepers (Ducat,
 *   Marshall, coatless McArthur) facing a curling painterly rogue wave in `rogue_wave`.
 * - Top stamps are optional (scenes render safe-zone-locked `<FlannanTopStamp>` overlays).
 */
import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { NOINK, clamp01, hash2, lerp } from "../../../lib/editorial25d";
import {
  drawFresnelLensTex,
  drawRogueWaveTex,
  drawSteamshipArchtorTex,
  makeAtlanticSeaTex,
  makeAtlanticSkyTex,
  makeDownConeTex,
  makeDynamicCanvas,
  makeGraniteWallTex,
  makeKitchenDoorTex,
  makeLifebuoyTex,
  makeLightBeamTex,
  makeLighthouseFloorTex,
  makeLighthouseTowerTex,
  makeOakPlankTex,
  makeRadialGlowTex,
  makeWallClockFaceTex,
  makeWroughtIronGateTex,
} from "./textures";

export const NoInkPlane: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  args: [number, number];
  map: THREE.Texture;
  transparent?: boolean;
  opacity?: number;
  additive?: boolean;
  depthWrite?: boolean;
  fog?: boolean;
  color?: string;
}> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  args,
  map,
  transparent = true,
  opacity = 1,
  additive = false,
  depthWrite = true,
  fog = true,
  color = "#FFFFFF",
}) => {
  const ref = useRef<THREE.Mesh | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.layers.set(NOINK);
  }, []);
  return (
    <mesh ref={ref} position={position} rotation={rotation}>
      <planeGeometry args={args} />
      <meshBasicMaterial
        map={map}
        color={color}
        transparent={transparent}
        opacity={opacity}
        depthWrite={depthWrite}
        fog={fog}
        side={THREE.DoubleSide}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
        toneMapped={false}
      />
    </mesh>
  );
};

/** Deterministic floating dust motes or Atlantic sea-mist specks (alive, never chaotic). */
export const FloatingMotes: React.FC<{
  sec: number;
  count?: number;
  color?: string;
  opacity?: number;
  area?: [number, number, number];
  center?: [number, number, number];
  rain?: boolean;
}> = ({
  sec,
  count = 26,
  color = "#E6D4B2",
  opacity = 0.28,
  area = [4.0, 4.2, 4.5],
  center = [0, 2.0, 0.4],
  rain = false,
}) => {
  const glow = useMemo(() => makeRadialGlowTex("228, 236, 246"), []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x0: (hash2(i, 1.3) - 0.5) * area[0],
        y0: (hash2(i, 2.7) - 0.5) * area[1],
        z0: (hash2(i, 4.1) - 0.5) * area[2],
        r: rain ? 0.024 : 0.03 + hash2(i, 5.9) * 0.045,
        h: rain ? 0.44 + hash2(i, 6.4) * 0.34 : 0.03 + hash2(i, 5.9) * 0.045,
        sp: rain ? 3.8 + hash2(i, 7.1) * 2.2 : 0.28 + hash2(i, 7.3) * 0.45,
        ph: hash2(i, 8.8) * Math.PI * 2,
      })),
    [count, area[0], area[1], area[2], rain],
  );

  return (
    <group position={center}>
      {items.map((m, i) => {
        const y = rain
          ? ((m.y0 - sec * m.sp + area[1] * 4) % area[1]) - area[1] / 2
          : m.y0 + Math.cos(sec * m.sp * 0.7 + m.ph) * 0.16;
        const x = rain
          ? m.x0 - (((sec * m.sp * 0.28) + i * 0.2) % area[0]) * 0.15
          : m.x0 + Math.sin(sec * m.sp + m.ph) * 0.16;
        return (
          <NoInkPlane
            key={i}
            args={[m.r, m.h]}
            rotation={rain ? [0, 0, -0.26] : [0, 0, 0]}
            map={glow}
            color={color}
            opacity={opacity * (rain ? 0.85 : 0.65 + 0.35 * Math.sin(sec * 1.4 + m.ph))}
            additive
            depthWrite={false}
            position={[x, y, m.z0]}
          />
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 1. Eilean Mòr Lighthouse Island Exterior (Lit / Blackout / Archtor / Finale)
// ---------------------------------------------------------------------------
export const LighthouseIslandStage: React.FC<{
  sec: number;
  skyMood?: "storm_dark" | "dusk_mist" | "beacon_night";
  beamStrength?: number; // 0 = padam total, 1 = menyala hangat
  showShip?: boolean;
  shipX?: number;
  rain?: boolean;
  stampTex?: THREE.Texture;
}> = ({
  sec,
  skyMood = "storm_dark",
  beamStrength = 0,
  showShip = false,
  shipX = 0,
  rain = true,
  stampTex,
}) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex(skyMood), [skyMood]);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 1), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const beamTex = useMemo(() => makeLightBeamTex("255, 212, 118"), []);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 214, 126"), []);
  const shipDyn = useMemo(() => makeDynamicCanvas(1024, 512), []);

  if (showShip) {
    drawSteamshipArchtorTex(shipDyn.ctx, 1024, 512, sec);
    shipDyn.tex.needsUpdate = true;
  }

  const seaRoll = Math.sin(sec * 1.2) * 0.06;
  const beamSweep = Math.sin(sec * 0.85) * 0.24;
  const islandScale = showShip ? 0.72 : 1.0;
  const islandY = showShip ? 1.42 : 0.0;
  const islandX = showShip ? 0.58 : 0.15;

  return (
    <group>
      {/* Cool Atlantic moonlight rim so dark basalt cliffs & unlit tower stay crisp & legible */}
      <pointLight
        position={[-2.4, 6.2, 2.2]}
        color="#A6C8E8"
        intensity={showShip ? 8.5 : 4.2}
        distance={26}
      />

      {/* BG: Painted Atlantic sky dome backdrop */}
      <NoInkPlane position={[0, 4.8, -18]} args={[26, 20]} map={skyTex} transparent={false} />

      {/* Rolling 3D Atlantic ocean plane — lifted slightly during ship pass so ship rides real sea */}
      <mesh
        position={[0, (showShip ? 1.15 : -0.35) + seaRoll, -5]}
        rotation={[-Math.PI / 2 + (showShip ? 0.08 : 0), 0, 0]}
      >
        <planeGeometry args={[38, 38]} />
        <meshStandardMaterial
          map={seaTex}
          color={showShip ? "#3D6282" : "#385672"}
          roughness={0.82}
          metalness={0.08}
        />
      </mesh>

      {/* Secondary sculpted wave swells beneath ship & island */}
      <mesh
        position={[Math.sin(sec * 0.7) * 0.45, (showShip ? 0.88 : -0.1) - seaRoll, showShip ? -0.4 : 1.5]}
        rotation={[-0.12, 0, 0]}
      >
        <boxGeometry args={[16, 0.55, 1.1]} />
        <meshStandardMaterial color="#274662" roughness={0.86} />
      </mesh>
      {showShip && (
        <mesh
          position={[Math.cos(sec * 0.85) * 0.4, 0.36 + seaRoll, 1.2]}
          rotation={[-0.08, 0, 0]}
        >
          <boxGeometry args={[16, 0.85, 1.4]} />
          <meshStandardMaterial color="#1D364D" roughness={0.9} />
        </mesh>
      )}

      {/* Faceted low-poly basalt island cliff (Eilean Mòr) — lifted slate for 3D legibility */}
      <group position={[islandX, islandY, -4.4]} scale={[islandScale, islandScale, islandScale]}>
        <mesh position={[0, 0.65, 0]} rotation={[0, 0.3, 0]}>
          <cylinderGeometry args={[2.1, 3.6, 2.3, 7]} />
          <meshStandardMaterial map={graniteTex} color="#768FA6" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[-1.5, 0.2, 0.9]} rotation={[0.08, 0.9, -0.1]}>
          <dodecahedronGeometry args={[1.3, 0]} />
          <meshStandardMaterial color="#5F768E" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[1.7, 0.35, 0.6]} rotation={[-0.06, -0.4, 0.12]}>
          <dodecahedronGeometry args={[1.25, 0]} />
          <meshStandardMaterial color="#667E96" roughness={0.9} flatShading />
        </mesh>

        {/* Stone compound wall & cottage quarters */}
        <mesh position={[0, 1.98, 0.25]}>
          <boxGeometry args={[2.75, 0.46, 1.8]} />
          <meshStandardMaterial map={graniteTex} color="#8FA2B4" roughness={0.86} />
        </mesh>
        <mesh position={[-0.85, 2.18, 0.1]}>
          <boxGeometry args={[1.05, 0.62, 1.1]} />
          <meshStandardMaterial color="#C6C4BA" roughness={0.84} />
        </mesh>
        {/* Empty flagstaff (key factual clue: no flag flown!) */}
        <mesh position={[1.22, 2.95, 0.65]}>
          <cylinderGeometry args={[0.028, 0.038, 1.95, 6]} />
          <meshStandardMaterial color="#9BA8B5" roughness={0.55} />
        </mesh>

        {/* Iconic whitewashed Eilean Mòr Lighthouse Tower (23m) */}
        <mesh position={[0.18, 3.85, -0.05]}>
          <cylinderGeometry args={[0.46, 0.68, 4.1, 14]} />
          <meshStandardMaterial map={towerTex} color="#E4E1D6" roughness={0.8} />
        </mesh>
        {/* Dark gallery walkway ring */}
        <mesh position={[0.18, 5.92, -0.05]}>
          <cylinderGeometry args={[0.66, 0.54, 0.22, 14]} />
          <meshStandardMaterial color="#28313D" roughness={0.68} />
        </mesh>
        {/* Lantern glass cylinder (lit warm amber vs dead dark slate!) */}
        <mesh position={[0.18, 6.32, -0.05]}>
          <cylinderGeometry args={[0.42, 0.42, 0.68, 12]} />
          <meshStandardMaterial
            color={beamStrength > 0.08 ? "#FFE091" : "#243242"}
            emissive={beamStrength > 0.08 ? "#F5AF3C" : "#0F1822"}
            emissiveIntensity={beamStrength > 0.08 ? 1.85 * beamStrength : 0.18}
            roughness={0.35}
          />
        </mesh>
        {/* Black copper dome cupola */}
        <mesh position={[0.18, 6.72, -0.05]}>
          <sphereGeometry args={[0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#181F29" roughness={0.5} />
        </mesh>
        <mesh position={[0.18, 7.22, -0.05]}>
          <cylinderGeometry args={[0.015, 0.03, 0.45, 6]} />
          <meshStandardMaterial color="#181F29" />
        </mesh>

        {/* Sweeping volumetric amber light beams (only when beamStrength > 0) */}
        {beamStrength > 0.02 && (
          <group position={[0.18, 6.32, 0.05]}>
            <NoInkPlane
              args={[2.6, 2.6]}
              map={glowTex}
              opacity={0.78 * beamStrength}
              additive
              depthWrite={false}
            />
            <group rotation={[0, 0, beamSweep]}>
              <NoInkPlane
                position={[3.8, 0, 0]}
                args={[7.6, 2.2]}
                map={beamTex}
                opacity={0.68 * beamStrength}
                additive
                depthWrite={false}
              />
              <NoInkPlane
                position={[-3.8, 0, 0]}
                rotation={[0, Math.PI, 0]}
                args={[7.6, 2.2]}
                map={beamTex}
                opacity={0.62 * beamStrength}
                additive
                depthWrite={false}
              />
            </group>
          </group>
        )}
      </group>

      {/* High-detail illustrated 1900 iron steamship SS Archtor (full bow-to-stern silhouette above subtitles!) */}
      {showShip && (
        <group
          position={[shipX, 1.88 + Math.sin(sec * 1.7) * 0.06, -1.25]}
          rotation={[0, 0, Math.sin(sec * 1.35) * 0.028]}
        >
          <NoInkPlane args={[3.95, 1.975]} map={shipDyn.tex} depthWrite={false} />
        </group>
      )}

      {/* FG Z-sandwich dark sea-rock silhouettes for parallax (hidden during ship pass so bow/stern stay clean) */}
      {!showShip && (
        <>
          <mesh position={[-2.15, 0.3, 2.2]} rotation={[0.1, 0.4, -0.18]}>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#1C2938" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[2.25, 0.1, 2.4]} rotation={[-0.1, -0.6, 0.2]}>
            <dodecahedronGeometry args={[0.78, 0]} />
            <meshStandardMaterial color="#1A2635" roughness={0.95} flatShading />
          </mesh>
        </>
      )}

      {/* Atmospheric drifting rain / mist (heavier angled rain during Dec 15 storm!) */}
      <FloatingMotes
        sec={sec}
        count={rain ? (showShip ? 56 : 38) : 22}
        color={rain ? "#CEE2F2" : "#F5DFB6"}
        opacity={rain ? (showShip ? 0.46 : 0.36) : 0.26}
        area={[7.2, 8.8, 5.5]}
        center={[0, 3.6, 0.6]}
        rain={rain}
      />

      {stampTex && (
        <NoInkPlane position={[0.12, 6.2, -0.5]} args={[2.35, 0.66]} map={stampTex} depthWrite={false} />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 2. Steamship Bridge Stage (Hesperus — Capt. Harvie + Whistle + Red Signal Flare)
// ---------------------------------------------------------------------------
export const ShipBridgeStage: React.FC<{
  sec: number;
  captainTex: THREE.Texture;
  flareT?: number; // 0..1 ascending red flare rocket arc
  whistleT?: number; // 0..1 steam whistle puff from Hesperus funnel
  stampTex?: THREE.Texture;
}> = ({ sec, captainTex, flareT = 0, whistleT = 0, stampTex }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const oakTex = useMemo(() => makeOakPlankTex(2, 1), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const redGlow = useMemo(() => makeRadialGlowTex("255, 86, 76"), []);
  const smokeGlow = useMemo(() => makeRadialGlowTex("236, 242, 248"), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const buoyTex = useMemo(() => makeLifebuoyTex(), []);

  const sway = Math.sin(sec * 1.25) * 0.014;
  const fT = clamp01(flareT);
  const flareActive = flareT > 0.04 && flareT < 0.98;
  // Curved parabolic rocket trajectory launching from ship toward sky above Eilean Mòr
  const flareX = lerp(-0.45, 0.68, fT);
  const flareY = 1.95 + Math.sin(fT * Math.PI * 0.72) * 2.25;
  const flareOp = flareActive ? Math.min(1, fT * 5) * (1 - clamp01((fT - 0.78) / 0.22)) : 0;

  // Steam whistle plume puff (S06 "Peluit kapal ditiup")
  const wT = clamp01(whistleT);
  const whistleOp = whistleT > 0.02 && whistleT < 0.85 ? Math.sin((wT / 0.85) * Math.PI) : 0;

  return (
    <group rotation={[0, 0, sway]}>
      <pointLight position={[0.4, 2.7, 2.2]} color="#D6E6F5" intensity={3.8} distance={10} />
      {flareOp > 0.05 && (
        <pointLight position={[0.6, 3.2, -1.5]} color="#FF6858" intensity={5.5 * flareOp} distance={12} />
      )}

      <NoInkPlane position={[0, 3.0, -14]} args={[18, 16]} map={skyTex} transparent={false} />

      {/* Distant Atlantic sea surface visible between bridge rail and island */}
      <mesh position={[0, 0.92, -6.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 16]} />
        <meshStandardMaterial map={seaTex} color="#365570" roughness={0.85} />
      </mesh>

      {/* Distant Eilean Mòr island with UNLIT lighthouse, EMPTY flagstaff + bare halyard, and EMPTY dock */}
      <group position={[0.74, 1.38, -7.8]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[1.25, 2.15, 1.35, 7]} />
          <meshStandardMaterial color="#586E84" flatShading />
        </mesh>
        {/* Empty landing dock shelf (clue: no supply boxes laid out!) */}
        <mesh position={[-1.08, 0.12, 0.45]}>
          <boxGeometry args={[0.92, 0.22, 0.65]} />
          <meshStandardMaterial color="#6D7F92" roughness={0.9} />
        </mesh>
        {/* Whitewashed lighthouse tower */}
        <mesh position={[0.06, 1.55, 0]}>
          <cylinderGeometry args={[0.24, 0.36, 2.15, 12]} />
          <meshStandardMaterial map={towerTex} color="#D8D6CD" />
        </mesh>
        <mesh position={[0.06, 2.74, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.36, 10]} />
          <meshStandardMaterial color="#233040" />
        </mesh>
        <mesh position={[0.06, 2.96, 0]}>
          <sphereGeometry args={[0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#161D26" />
        </mesh>
        {/* Prominent EMPTY flagstaff (vertical white pole + cross yard + wind-blown bare halyard) */}
        <group position={[-0.78, 1.48, 0.35]}>
          <mesh>
            <cylinderGeometry args={[0.032, 0.044, 1.75, 6]} />
            <meshStandardMaterial color="#CFD8E0" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.48, 6]} />
            <meshStandardMaterial color="#CFD8E0" />
          </mesh>
          {/* Bare halyard line bowing gently in wind (no flag!) */}
          <mesh position={[0.09 + Math.sin(sec * 3.8) * 0.025, 0.02, 0]} rotation={[0, 0, 0.08]}>
            <boxGeometry args={[0.014, 1.45, 0.014]} />
            <meshBasicMaterial color="#1E2836" />
          </mesh>
        </group>
      </group>

      {/* Steamship whistle puff billowing beside upper-left edge when whistle blows in S06 */}
      {whistleOp > 0.02 && (
        <group position={[-0.95, 2.85, -2.6]}>
          {[0, 1, 2, 3].map((k) => {
            const p = clamp01(wT * 1.4 - k * 0.14);
            return (
              <NoInkPlane
                key={k}
                position={[-p * 0.55 - k * 0.12, p * 0.68 + k * 0.14, 0]}
                args={[0.55 + p * 0.85, 0.45 + p * 0.65]}
                map={smokeGlow}
                opacity={0.48 * whistleOp * (1 - k * 0.16)}
                depthWrite={false}
              />
            );
          })}
        </group>
      )}

      {/* Ascending curved red signal flare rocket + glowing smoke trail & sparks */}
      {flareOp > 0.02 && (
        <group>
          {Array.from({ length: 11 }, (_, i) => {
            const tp = fT * (i / 11);
            const tx = lerp(-0.45, 0.68, tp);
            const ty = 1.95 + Math.sin(tp * Math.PI * 0.72) * 2.25;
            const age = fT - tp;
            const op = Math.max(0, 1 - age * 1.65) * 0.48 * flareOp;
            const sz = 0.18 + age * 0.65;
            return (
              <NoInkPlane
                key={i}
                position={[tx, ty, -5.2]}
                args={[sz, sz]}
                map={i > 7 ? redGlow : smokeGlow}
                opacity={op}
                additive={i > 7}
                depthWrite={false}
              />
            );
          })}
          {/* Bright flare head + warm core + falling sparks */}
          <group position={[flareX, flareY, -5.1]}>
            <NoInkPlane args={[2.1, 2.1]} map={redGlow} opacity={0.9 * flareOp} additive depthWrite={false} />
            <mesh>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshBasicMaterial color="#FFF1DE" />
            </mesh>
            {[0, 1, 2].map((s) => (
              <NoInkPlane
                key={s}
                position={[(s - 1) * 0.14, -0.16 - ((sec * 2.4 + s * 0.15) % 0.35), 0.05]}
                args={[0.16, 0.16]}
                map={redGlow}
                opacity={0.75 * flareOp}
                additive
                depthWrite={false}
              />
            ))}
          </group>
        </group>
      )}

      {/* MG: Captain Jim Harvie — intentional waist-up framing tucked BEHIND solid oak bridge rail! */}
      <NoInkPlane position={[-0.22, 1.72, -0.18]} args={[1.44, 2.4]} map={captainTex} />

      {/* FG: Solid SS HESPERUS bridge railing, canvas dodger bulkhead, brass telegraph & helm edge */}
      <group position={[0, 0, 0.85]}>
        {/* Polished chestnut oak top handrail crossing cleanly at waist height (y = 1.50) */}
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[4.4, 0.13, 0.24]} />
          <meshStandardMaterial map={oakTex} color="#8E6A49" roughness={0.68} />
        </mesh>
        {/* Secondary lower wood stringer */}
        <mesh position={[0, 1.32, 0]}>
          <boxGeometry args={[4.4, 0.06, 0.16]} />
          <meshStandardMaterial map={oakTex} color="#5C4430" roughness={0.78} />
        </mesh>
        {/* Solid painted steel & canvas bridge dodger wall down past bottom of frame (NO floating legless look!) */}
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[4.4, 1.68, 0.14]} />
          <meshStandardMaterial color="#273646" roughness={0.85} />
        </mesh>
        {/* Vertical whitewashed bridge stanchion ribs */}
        {[-0.82, -0.28, 0.26, 0.82].map((sx, i) => (
          <mesh key={i} position={[sx, 0.74, 0.06]}>
            <boxGeometry args={[0.07, 1.48, 0.06]} />
            <meshStandardMaterial color="#8A99A8" roughness={0.75} />
          </mesh>
        ))}
        {/* Mounted red-and-white lifebuoy on bridge bulkhead */}
        <NoInkPlane position={[-0.48, 1.04, 0.12]} args={[0.56, 0.56]} map={buoyTex} depthWrite={false} />

        {/* Brass engine-order telegraph standing right side of bridge */}
        <group position={[0.58, 1.54, -0.18]}>
          <mesh position={[0, -0.05, 0]}>
            <cylinderGeometry args={[0.045, 0.075, 0.52, 10]} />
            <meshStandardMaterial color="#C89F44" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.07, 14]} />
            <meshStandardMaterial color="#E0BA62" metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.24, 0.045]}>
            <circleGeometry args={[0.105, 14]} />
            <meshBasicMaterial color="#EFE7D2" />
          </mesh>
          {/* Telegraph lever handle */}
          <mesh position={[0.08, 0.32, 0]} rotation={[0, 0, -0.5]}>
            <boxGeometry args={[0.03, 0.22, 0.03]} />
            <meshStandardMaterial color="#2A1F16" />
          </mesh>
        </group>

        {/* Left/right timber pilothouse frame posts */}
        <mesh position={[-1.42, 2.55, 0.15]}>
          <boxGeometry args={[0.24, 4.4, 0.26]} />
          <meshStandardMaterial map={oakTex} color="#4F3B2B" />
        </mesh>
        <mesh position={[1.42, 2.55, 0.15]}>
          <boxGeometry args={[0.24, 4.4, 0.26]} />
          <meshStandardMaterial map={oakTex} color="#4F3B2B" />
        </mesh>
      </group>

      <FloatingMotes sec={sec} rain count={30} color="#C8DCEF" opacity={0.32} center={[0, 2.5, 0.1]} />
      {stampTex && (
        <NoInkPlane position={[0, 3.32, 0.1]} args={[1.65, 0.46]} map={stampTex} depthWrite={false} />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 3. Steep Basalt Cliff Staircase (Joseph Moore rowing ashore & climbing alone)
// ---------------------------------------------------------------------------
export const CliffStairsStage: React.FC<{
  sec: number;
  mooreTex: THREE.Texture;
  climbU: number;
}> = ({ sec, mooreTex, climbU }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const oakTex = useMemo(() => makeOakPlankTex(1, 1), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 206, 120"), []);

  const steps = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);
  const mooreZ = lerp(1.0, -1.75, clamp01(climbU));
  // Exact tread height under Moore's boots (feet sit 0.465 * h below plane center!)
  const stepIdx = (2.2 - mooreZ) / 0.54;
  const treadTopY = stepIdx * 0.25 - 0.18;
  const mooreH = 1.88;
  const mooreCenterY = treadTopY + mooreH * 0.465;
  const boatBob = Math.sin(sec * 2.1) * 0.05;

  return (
    <group>
      {/* Cool coastal daylight fill + warm moving lantern light tracking Moore */}
      <pointLight position={[-1.8, 4.6, 2.6]} color="#BCD6EC" intensity={4.5} distance={16} />
      <pointLight position={[0.15, mooreCenterY + 0.15, mooreZ + 0.55]} color="#FFD28A" intensity={5.5} distance={6.5} />

      <NoInkPlane position={[0, 4.2, -14]} args={[18, 16]} map={skyTex} transparent={false} />

      {/* Atlantic sea visible at bottom-left cliff landing */}
      <mesh position={[-1.6, -0.35, 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 10]} />
        <meshStandardMaterial map={seaTex} color="#345672" roughness={0.85} />
      </mesh>

      {/* Moored wooden rowboat + oars bobbing beside bottom stair landing ("mendayung ke darat") */}
      <group position={[-0.42, -0.22 + boatBob, 2.65]} rotation={[0.04, 0.25, Math.sin(sec * 1.8) * 0.05]}>
        <mesh>
          <boxGeometry args={[0.92, 0.24, 0.48]} />
          <meshStandardMaterial map={oakTex} color="#8E6846" roughness={0.78} />
        </mesh>
        {/* Pointed bow wedge */}
        <mesh position={[0.52, 0.02, 0]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.32, 0.22, 0.32]} />
          <meshStandardMaterial map={oakTex} color="#7A5739" roughness={0.78} />
        </mesh>
        {/* Resting white-painted wooden bench & oars */}
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.2, 0.04, 0.44]} />
          <meshStandardMaterial color="#D8CFC0" />
        </mesh>
        <mesh position={[0.06, 0.18, 0.12]} rotation={[0, 0.15, 0.04]}>
          <boxGeometry args={[0.95, 0.03, 0.05]} />
          <meshStandardMaterial color="#C8A878" />
        </mesh>
        {/* White surf foam collar */}
        <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.45, 0.85]} />
          <meshBasicMaterial color="#D2E8F5" transparent opacity={0.55} />
        </mesh>
      </group>

      {/* Well-lit beveled granite cliff stairs with distinct light risers/treads */}
      {steps.map((i) => {
        const sy = i * 0.25 - 0.32;
        const sz = 2.2 - i * 0.54;
        return (
          <group key={i} position={[0, sy, sz]}>
            <mesh>
              <boxGeometry args={[1.92, 0.26, 0.58]} />
              <meshStandardMaterial
                map={graniteTex}
                color={i % 2 === 0 ? "#6C8094" : "#5B6F82"}
                roughness={0.9}
              />
            </mesh>
            {/* Pale wet-granite tread lip highlight so every stair step reads unmistakably */}
            <mesh position={[0, 0.135, 0.24]}>
              <boxGeometry args={[1.9, 0.028, 0.1]} />
              <meshStandardMaterial color="#9BB0C2" roughness={0.75} />
            </mesh>
          </group>
        );
      })}

      {/* Rugged faceted basalt rock cliff outcrops flanking stairs (NOT flat building boxes!) */}
      {[0, 1, 2, 3, 4].map((r) => (
        <React.Fragment key={r}>
          <mesh
            position={[-1.48 - (r % 2) * 0.18, r * 0.72 + 0.5, 1.4 - r * 1.55]}
            rotation={[0.2 + r * 0.3, r * 0.6, -0.25]}
          >
            <dodecahedronGeometry args={[0.92 + (r % 2) * 0.22, 0]} />
            <meshStandardMaterial map={graniteTex} color="#4B5F73" roughness={0.94} flatShading />
          </mesh>
          <mesh
            position={[1.52 + (r % 2) * 0.15, r * 0.7 + 0.4, 1.1 - r * 1.55]}
            rotation={[-0.15 + r * 0.25, -r * 0.5, 0.22]}
          >
            <dodecahedronGeometry args={[0.88 + (r % 2) * 0.18, 0]} />
            <meshStandardMaterial map={graniteTex} color="#52687D" roughness={0.94} flatShading />
          </mesh>
        </React.Fragment>
      ))}

      {/* Iron handrail posts AND continuous diagonal top/mid iron rail bars along right side */}
      {[0, 3, 6, 9, 12, 15].map((i) => (
        <mesh key={i} position={[0.82, i * 0.25 + 0.26, 2.2 - i * 0.54]}>
          <cylinderGeometry args={[0.026, 0.03, 0.96, 6]} />
          <meshStandardMaterial color="#25303E" roughness={0.55} />
        </mesh>
      ))}
      {/* Continuous slanted top iron handrail connecting post #0 to post #15 */}
      <mesh position={[0.82, 2.6, -1.85]} rotation={[Math.atan2(15 * 0.25, 15 * 0.54), 0, 0]}>
        <boxGeometry args={[0.055, 0.055, 8.95]} />
        <meshStandardMaterial color="#8FA2B4" metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh position={[0.82, 2.22, -1.85]} rotation={[Math.atan2(15 * 0.25, 15 * 0.54), 0, 0]}>
        <boxGeometry args={[0.036, 0.036, 8.95]} />
        <meshStandardMaterial color="#6D8094" metalness={0.45} roughness={0.5} />
      </mesh>

      {/* Unlit whitewashed lighthouse tower looming above top of stairs */}
      <group position={[0.05, 5.4, -7.2]}>
        <mesh>
          <cylinderGeometry args={[0.56, 0.82, 4.4, 14]} />
          <meshStandardMaterial map={towerTex} color="#DCD9CE" roughness={0.82} />
        </mesh>
        <mesh position={[0, 2.38, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 0.62, 12]} />
          <meshStandardMaterial color="#233040" />
        </mesh>
      </group>

      {/* MG: Full-body Joseph Moore climbing stairs with warm brass lantern halo (boots grounded on tread!) */}
      <group position={[-0.08, mooreCenterY, mooreZ]}>
        <NoInkPlane position={[0.36, 0.14, 0.08]} args={[1.65, 1.65]} map={glowTex} opacity={0.52} additive depthWrite={false} />
        <NoInkPlane args={[1.13, mooreH]} map={mooreTex} />
      </group>

      <FloatingMotes sec={sec} rain count={32} color="#C8DCEF" opacity={0.34} center={[0, 2.9, 0.2]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 4. Compound Gate & Unlocked Kitchen Door Stage (Part 1 Cliffhanger)
// ---------------------------------------------------------------------------
export const CompoundDoorStage: React.FC<{
  sec: number;
  doorOpenT: number; // 0 = closed, 1 = pushed ominously ajar
  gateMode?: boolean; // true = closed wrought-iron outer gate; false = unlocked oak kitchen door
  mooreTex?: THREE.Texture;
}> = ({ sec, doorOpenT, gateMode = false, mooreTex }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const doorTex = useMemo(() => makeKitchenDoorTex(), []);
  const gateTex = useMemo(() => makeWroughtIronGateTex(), []);
  const towerTex = useMemo(() => makeLighthouseTowerTex(), []);
  const floorTex = useMemo(() => makeLighthouseFloorTex(2, 2), []);
  const glowTex = useMemo(() => makeRadialGlowTex("132, 188, 224"), []);

  const hingeAngle = -clamp01(doorOpenT) * 0.78;
  const mooreH = 1.82;
  const mooreCenterY = mooreH * 0.465; // Exact floor grounding on y = 0!

  if (gateMode) {
    return (
      <group>
        <pointLight position={[-0.35, 2.1, 1.8]} color="#FFD694" intensity={6.5} distance={10} />
        <pointLight position={[0.5, 3.2, -2.2]} color="#9AC2E4" intensity={4.5} distance={12} />

        <NoInkPlane position={[0, 3.4, -12]} args={[18, 15]} map={skyTex} transparent={false} />

        {/* Unlit whitewashed lighthouse visible through the closed iron compound gate bars */}
        <group position={[0.12, 2.55, -5.8]}>
          <mesh>
            <cylinderGeometry args={[0.52, 0.76, 4.6, 14]} />
            <meshStandardMaterial map={towerTex} color="#D8D6CD" roughness={0.84} />
          </mesh>
          <mesh position={[0, 2.52, 0]}>
            <cylinderGeometry args={[0.48, 0.48, 0.58, 12]} />
            <meshStandardMaterial color="#233040" />
          </mesh>
        </group>

        {/* Wet granite compound approach flagstones */}
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 12]} />
          <meshStandardMaterial map={floorTex} color="#7A8FA4" roughness={0.82} />
        </mesh>

        {/* Left & right heavy stone gate piers + compound perimeter wall */}
        <mesh position={[-1.42, 1.55, -0.8]}>
          <boxGeometry args={[1.3, 3.1, 0.72]} />
          <meshStandardMaterial map={graniteTex} color="#7C90A4" roughness={0.86} />
        </mesh>
        <mesh position={[-1.08, 3.18, -0.8]}>
          <boxGeometry args={[0.76, 0.22, 0.84]} />
          <meshStandardMaterial color="#96A8BA" roughness={0.8} />
        </mesh>
        <mesh position={[1.42, 1.55, -0.8]}>
          <boxGeometry args={[1.3, 3.1, 0.72]} />
          <meshStandardMaterial map={graniteTex} color="#7C90A4" roughness={0.86} />
        </mesh>
        <mesh position={[1.08, 3.18, -0.8]}>
          <boxGeometry args={[0.76, 0.22, 0.84]} />
          <meshStandardMaterial color="#96A8BA" roughness={0.8} />
        </mesh>

        {/* Closed wrought-iron double outer compound gate (transparent bars!) */}
        <NoInkPlane position={[0, 1.38, -0.8]} args={[1.64, 2.68]} map={gateTex} depthWrite={false} />

        {/* Full-body Moore standing before the closed outer gate (both boots visible above subtitles!) */}
        {mooreTex && (
          <NoInkPlane position={[-0.36, mooreCenterY, 0.52]} args={[1.09, mooreH]} map={mooreTex} />
        )}

        <FloatingMotes sec={sec} rain count={26} color="#C4DCEF" opacity={0.34} center={[0, 2.0, 0.1]} />
      </group>
    );
  }

  return (
    <group>
      {/* Warm lantern fill light so oak door, granite wall & Moore's sea boots stay crisp */}
      <pointLight position={[-0.25, 1.9, 1.5]} color="#FFD694" intensity={7.2} distance={10} />
      <pointLight position={[0.45, 1.7, -1.7]} color="#7EC4EC" intensity={4.8 + doorOpenT * 6.0} distance={8} />

      {/* Stone floor leading into threshold */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 10]} />
        <meshStandardMaterial map={floorTex} color="#8498AD" roughness={0.8} />
      </mesh>

      {/* Thick granite doorway surround */}
      <mesh position={[-1.48, 2.1, -0.8]}>
        <boxGeometry args={[1.7, 4.6, 0.65]} />
        <meshStandardMaterial map={graniteTex} color="#768A9E" roughness={0.86} />
      </mesh>
      <mesh position={[1.48, 2.1, -0.8]}>
        <boxGeometry args={[1.7, 4.6, 0.65]} />
        <meshStandardMaterial map={graniteTex} color="#768A9E" roughness={0.86} />
      </mesh>
      <mesh position={[0, 3.72, -0.8]}>
        <boxGeometry args={[4.6, 1.35, 0.72]} />
        <meshStandardMaterial map={graniteTex} color="#6D8094" roughness={0.86} />
      </mesh>

      {/* Cold luminous slate interior room visible through the ajar door gap */}
      <mesh position={[0, 1.65, -2.5]}>
        <planeGeometry args={[3.2, 3.6]} />
        <meshBasicMaterial color="#3B6284" />
      </mesh>
      <NoInkPlane
        position={[0.38, 1.55, -1.35]}
        args={[2.1, 3.3]}
        map={glowTex}
        opacity={0.48 + doorOpenT * 0.52}
        additive
        depthWrite={false}
      />

      {/* Hinged oak kitchen door — hinged on right? Keep left hinge, opens inward toward back-right! */}
      <group position={[-0.62, 1.52, -0.8]} rotation={[0, hingeAngle, 0]}>
        <mesh position={[0.62, 0, 0]}>
          <boxGeometry args={[1.24, 3.04, 0.1]} />
          <meshStandardMaterial map={doorTex} color="#DFC6A6" roughness={0.7} />
        </mesh>
      </group>

      {/* Full-body Moore actively leaning forward & pushing oak door open (hand aligned with door panel!) */}
      {mooreTex && (
        <NoInkPlane
          position={[lerp(-0.42, -0.26, doorOpenT), mooreCenterY, lerp(0.28, -0.02, doorOpenT)]}
          args={[1.09, mooreH]}
          map={mooreTex}
        />
      )}

      <FloatingMotes sec={sec} count={20} color="#A6D4F0" opacity={0.34} center={[0, 1.9, -0.1]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 5. Lighthouse Interior Kitchen & Bunk Room (26 Des 1900 — STRICTLY TIDY vs 1912 MYTH!)
// ---------------------------------------------------------------------------
export const LighthouseKitchenStage: React.FC<{
  sec: number;
  mooreTex?: THREE.Texture;
  weepingKeeperTex?: THREE.Texture;
  showBunkFocus?: boolean;
  mythMode?: boolean; // ONLY true in Part 3 labeled MITOS POPULER (1912)!
  stampTex?: THREE.Texture;
}> = ({ sec, mooreTex, weepingKeeperTex, showBunkFocus = false, mythMode = false, stampTex }) => {
  const wallTex = useMemo(() => makeGraniteWallTex(3, 2), []);
  const floorTex = useMemo(() => makeLighthouseFloorTex(3, 3), []);
  const oakTex = useMemo(() => makeOakPlankTex(2, 1), []);
  const clockTex = useMemo(() => makeWallClockFaceTex(), []);
  const coneTex = useMemo(() => makeDownConeTex(mythMode ? "245, 138, 108" : "248, 206, 130"), [mythMode]);
  const candleGlow = useMemo(() => makeRadialGlowTex("255, 198, 108"), []);

  const mooreH = showBunkFocus ? 1.88 : 1.96;
  const mooreCenterY = mooreH * 0.465;

  return (
    <group>
      {/* Purposeful lifted interior lighting so every clue (hearth, table, bunk, overturned chair) reads clearly */}
      <pointLight
        position={[0.1, 2.75, 0.55]}
        color={mythMode ? "#FFB898" : "#FFE0A8"}
        intensity={mythMode ? 8.8 : 7.5}
        distance={11}
      />
      <pointLight
        position={[-1.2, 1.9, -0.6]}
        color={mythMode ? "#D86A6A" : "#9EC6E6"}
        intensity={3.4}
        distance={8}
      />

      {/* Perspective tiled floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial map={floorTex} color={mythMode ? "#826B64" : "#7D8E9F"} roughness={0.82} />
      </mesh>
      {/* Stone lighthouse interior back & angled side walls */}
      <mesh position={[0, 2.35, -2.5]}>
        <boxGeometry args={[7.2, 5.0, 0.35]} />
        <meshStandardMaterial map={wallTex} color={mythMode ? "#6F5A54" : "#6C7D8F"} roughness={0.9} />
      </mesh>
      <mesh position={[-2.9, 2.35, -0.3]} rotation={[0, 0.55, 0]}>
        <boxGeometry args={[4.6, 5.0, 0.35]} />
        <meshStandardMaterial map={wallTex} color={mythMode ? "#5E4C48" : "#5B6B7C"} roughness={0.9} />
      </mesh>
      <mesh position={[2.9, 2.35, -0.3]} rotation={[0, -0.55, 0]}>
        <boxGeometry args={[4.6, 5.0, 0.35]} />
        <meshStandardMaterial map={wallTex} color={mythMode ? "#5E4C48" : "#5B6B7C"} roughness={0.9} />
      </mesh>

      {/* Cold dead stone hearth on back-left (tucked slightly inward so visible in 9:16!) */}
      {!showBunkFocus && (
        <group position={[-1.12, 0.9, -2.14]}>
          <mesh>
            <boxGeometry args={[1.08, 1.78, 0.42]} />
            <meshStandardMaterial color="#44505E" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.92, 0.06]}>
            <boxGeometry args={[1.22, 0.14, 0.5]} />
            <meshStandardMaterial color="#687686" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.32, 0.14]}>
            <boxGeometry args={[0.66, 0.84, 0.22]} />
            <meshStandardMaterial color="#141922" roughness={1} />
          </mesh>
          {/* Cold gray ash mound */}
          <mesh position={[0, -0.66, 0.17]}>
            <boxGeometry args={[0.56, 0.14, 0.2]} />
            <meshStandardMaterial color="#7C8792" roughness={1} />
          </mesh>
        </group>
      )}

      {/* Detailed Roman-numeral antique wall clock (positioned cleanly below safe-zone top stamps!) */}
      <group position={[showBunkFocus ? 0.25 : 0.06, mythMode ? 1.98 : 2.02, -2.26]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.09, 20]} />
          <meshStandardMaterial color="#3A2A1E" roughness={0.7} />
        </mesh>
        <NoInkPlane position={[0, 0, 0.065]} args={[0.66, 0.66]} map={clockTex} depthWrite={false} />
      </group>

      {/* 3-peg coat rack on right wall: 2 empty, 1 ochre oilskin coat hanging! */}
      {!showBunkFocus && (
        <group position={[1.05, 1.98, -2.24]}>
          <mesh>
            <boxGeometry args={[0.92, 0.13, 0.08]} />
            <meshStandardMaterial color="#4A3526" />
          </mesh>
          {/* Single remaining yellow-ochre oilskin */}
          <mesh position={[0.26, -0.48, 0.07]} rotation={[0, 0, Math.sin(sec * 1.3) * 0.02]}>
            <boxGeometry args={[0.3, 0.88, 0.12]} />
            <meshStandardMaterial color="#D4A036" roughness={0.62} />
          </mesh>
        </group>
      )}

      {/* DEDICATED UNMADE WOODEN BUNK BED (Part 2 S04 — clear, unobstructed, above subtitles!) */}
      {showBunkFocus ? (
        <group position={[0.32, 0, -0.32]} rotation={[0, -0.22, 0]}>
          {/* Four stout wooden bunk posts */}
          {[
            [-0.66, -0.36, 1.18],
            [0.66, -0.36, 1.02],
            [-0.66, 0.36, 1.18],
            [0.66, 0.36, 1.02],
          ].map(([bx, bz, bh], i) => (
            <mesh key={i} position={[bx, bh / 2, bz]}>
              <boxGeometry args={[0.09, bh, 0.09]} />
              <meshStandardMaterial map={oakTex} color="#7A5A3E" roughness={0.78} />
            </mesh>
          ))}
          {/* Headboard (left) & footboard (right) */}
          <mesh position={[-0.66, 0.88, 0]}>
            <boxGeometry args={[0.07, 0.56, 0.76]} />
            <meshStandardMaterial map={oakTex} color="#826043" roughness={0.76} />
          </mesh>
          <mesh position={[0.66, 0.78, 0]}>
            <boxGeometry args={[0.07, 0.38, 0.76]} />
            <meshStandardMaterial map={oakTex} color="#78583D" roughness={0.76} />
          </mesh>
          {/* Side bedframe rails */}
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[1.38, 0.16, 0.76]} />
            <meshStandardMaterial map={oakTex} color="#6D4E35" roughness={0.8} />
          </mesh>
          {/* Cream-ticking wool mattress */}
          <mesh position={[0, 0.74, 0]}>
            <boxGeometry args={[1.26, 0.18, 0.68]} />
            <meshStandardMaterial color="#D4CCB8" roughness={0.95} />
          </mesh>
          {/* Indented white pillow tossed askew against headboard */}
          <mesh position={[-0.4, 0.88, -0.02]} rotation={[0.08, 0.24, -0.22]}>
            <boxGeometry args={[0.36, 0.14, 0.48]} />
            <meshStandardMaterial color="#EFEBE0" roughness={0.92} />
          </mesh>
          {/* Rumpled crumpled tossed navy-slate wool blanket mounds (unmistakably unmade!) */}
          <mesh position={[0.14, 0.89, 0.04]} rotation={[0.12, -0.28, 0.14]}>
            <boxGeometry args={[0.64, 0.16, 0.56]} />
            <meshStandardMaterial color="#4B6682" roughness={0.94} />
          </mesh>
          <mesh position={[0.36, 0.94, -0.08]} rotation={[-0.18, 0.35, -0.16]}>
            <boxGeometry args={[0.42, 0.14, 0.44]} />
            <meshStandardMaterial color="#5E7B99" roughness={0.94} />
          </mesh>
          {/* Draped corner of white sheet & blanket hanging messily over front edge of bunk */}
          <mesh position={[0.24, 0.62, 0.36]} rotation={[0.18, 0.08, -0.24]}>
            <boxGeometry args={[0.44, 0.48, 0.07]} />
            <meshStandardMaterial color="#4B6682" roughness={0.92} />
          </mesh>
          <mesh position={[-0.08, 0.68, 0.35]} rotation={[0.14, -0.1, 0.18]}>
            <boxGeometry args={[0.34, 0.34, 0.05]} />
            <meshStandardMaterial color="#E6E0D0" roughness={0.92} />
          </mesh>
          {/* Bedside sea chest & brass candlestick */}
          <mesh position={[-0.86, 0.24, -0.58]}>
            <boxGeometry args={[0.52, 0.48, 0.42]} />
            <meshStandardMaterial map={oakTex} color="#5C4430" roughness={0.82} />
          </mesh>
        </group>
      ) : (
        /* Central oak kitchen table (tidy official fact vs messy 1912 myth legend!) */
        <group position={[mythMode ? 0.02 : 0.26, 0, -0.76]}>
          {/* Seated hunched weeping keeper silhouette (ONLY in Part 3 S02 1912 legend!) */}
          {mythMode && weepingKeeperTex && (
            <NoInkPlane
              position={[-0.36, 1.38, -0.44]}
              args={[1.08, 1.5]}
              map={weepingKeeperTex}
              depthWrite={false}
            />
          )}

          {/* Tabletop */}
          <mesh position={[0, 0.86, 0]}>
            <boxGeometry args={[1.68, 0.1, 0.98]} />
            <meshStandardMaterial map={oakTex} color={mythMode ? "#8E684B" : "#8C694B"} roughness={0.72} />
          </mesh>
          {[
            [-0.7, -0.36],
            [0.7, -0.36],
            [-0.7, 0.36],
            [0.7, 0.36],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.42, lz]}>
              <boxGeometry args={[0.09, 0.84, 0.09]} />
              <meshStandardMaterial color="#4A3626" />
            </mesh>
          ))}

          {/* Official tidy kitchen: clean white stacked plates + gleaming copper kettle + upright chair */}
          {!mythMode && (
            <>
              <mesh position={[-0.34, 0.93, 0.06]}>
                <cylinderGeometry args={[0.17, 0.14, 0.035, 16]} />
                <meshStandardMaterial color="#ECE7DC" roughness={0.35} />
              </mesh>
              <mesh position={[-0.34, 0.965, 0.06]}>
                <cylinderGeometry args={[0.15, 0.12, 0.028, 16]} />
                <meshStandardMaterial color="#E4DED0" roughness={0.38} />
              </mesh>
              {/* Clean copper tea kettle */}
              <mesh position={[0.24, 1.02, -0.06]}>
                <sphereGeometry args={[0.14, 14, 10]} />
                <meshStandardMaterial color="#C88244" metalness={0.55} roughness={0.3} />
              </mesh>
              <mesh position={[0.24, 1.15, -0.06]}>
                <cylinderGeometry args={[0.06, 0.07, 0.05, 10]} />
                <meshStandardMaterial color="#3A281A" />
              </mesh>
              {/* Tidy upright wooden chair tucked cleanly at table */}
              <group position={[0.78, 0.46, 0.08]} rotation={[0, -0.25, 0]}>
                <mesh>
                  <boxGeometry args={[0.44, 0.07, 0.44]} />
                  <meshStandardMaterial color="#6A4E36" />
                </mesh>
                <mesh position={[0, 0.32, -0.19]}>
                  <boxGeometry args={[0.42, 0.62, 0.06]} />
                  <meshStandardMaterial color="#5A422D" />
                </mesh>
                {[
                  [-0.17, -0.17],
                  [0.17, -0.17],
                  [-0.17, 0.17],
                  [0.17, 0.17],
                ].map(([cx, cz], i) => (
                  <mesh key={i} position={[cx, -0.22, cz]}>
                    <boxGeometry args={[0.06, 0.45, 0.06]} />
                    <meshStandardMaterial color="#4A3523" />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {/* 1912 Myth Mode: half-eaten meal plates, cutlery, spilled mug & puddle, candle, OVERTURNED 4-leg chair! */}
          {mythMode && (
            <>
              {/* Left plate with half-eaten sliced bread & roast meat */}
              <mesh position={[-0.36, 0.93, 0.14]}>
                <cylinderGeometry args={[0.19, 0.15, 0.036, 16]} />
                <meshStandardMaterial color="#ECE5D4" roughness={0.4} />
              </mesh>
              <mesh position={[-0.4, 0.97, 0.12]} rotation={[0, 0.3, 0]}>
                <boxGeometry args={[0.13, 0.055, 0.09]} />
                <meshStandardMaterial color="#A8583E" roughness={0.7} />
              </mesh>
              <mesh position={[-0.27, 0.965, 0.18]} rotation={[0, -0.4, 0]}>
                <boxGeometry args={[0.1, 0.04, 0.08]} />
                <meshStandardMaterial color="#D9BC84" roughness={0.85} />
              </mesh>
              {/* Askew fork & knife */}
              <mesh position={[-0.14, 0.925, 0.24]} rotation={[0, 0.55, 0]}>
                <boxGeometry args={[0.2, 0.015, 0.025]} />
                <meshStandardMaterial color="#D4DCE2" metalness={0.7} roughness={0.25} />
              </mesh>

              {/* Right untouched/half-eaten plate */}
              <mesh position={[0.24, 0.93, 0.08]}>
                <cylinderGeometry args={[0.19, 0.15, 0.036, 16]} />
                <meshStandardMaterial color="#E6DEC8" roughness={0.4} />
              </mesh>
              <mesh position={[0.22, 0.97, 0.06]} rotation={[0, -0.25, 0]}>
                <boxGeometry args={[0.15, 0.055, 0.11]} />
                <meshStandardMaterial color="#964934" roughness={0.72} />
              </mesh>
              <mesh position={[0.34, 0.96, 0.12]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshStandardMaterial color="#E6C87A" roughness={0.8} />
              </mesh>

              {/* Tipped-over tin mug + dark spilled tea puddle */}
              <mesh position={[0.52, 0.95, -0.08]} rotation={[0.15, 0.4, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.052, 0.13, 12]} />
                <meshStandardMaterial color="#C8D0D8" metalness={0.5} roughness={0.4} />
              </mesh>
              <mesh position={[0.62, 0.916, -0.02]} rotation={[-Math.PI / 2, 0, 0.3]}>
                <circleGeometry args={[0.16, 14]} />
                <meshStandardMaterial color="#2C1A12" roughness={0.18} />
              </mesh>

              {/* Flickering tallow candle stub in brass holder */}
              <group position={[-0.02, 0.92, -0.14]}>
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.075, 0.085, 0.03, 12]} />
                  <meshStandardMaterial color="#C9A14A" metalness={0.6} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.11, 0]}>
                  <cylinderGeometry args={[0.032, 0.036, 0.16, 10]} />
                  <meshStandardMaterial color="#F2EBD8" />
                </mesh>
                <NoInkPlane
                  position={[0, 0.24, 0]}
                  args={[0.52 + Math.sin(sec * 9) * 0.05, 0.52 + Math.sin(sec * 9) * 0.05]}
                  map={candleGlow}
                  opacity={0.85}
                  additive
                  depthWrite={false}
                />
              </group>

              {/* Prominent SIDEWAYS OVERTURNED 4-LEG WOODEN CHAIR clearly readable above subtitles! */}
              <group position={[0.52, 0.44, 0.82]} rotation={[0.26, -0.35, 1.48]}>
                <mesh>
                  <boxGeometry args={[0.48, 0.075, 0.46]} />
                  <meshStandardMaterial color="#8A6444" roughness={0.72} />
                </mesh>
                {/* Backrest uprights & cross-slats */}
                <mesh position={[-0.19, 0.36, -0.2]}>
                  <boxGeometry args={[0.055, 0.68, 0.055]} />
                  <meshStandardMaterial color="#755336" />
                </mesh>
                <mesh position={[0.19, 0.36, -0.2]}>
                  <boxGeometry args={[0.055, 0.68, 0.055]} />
                  <meshStandardMaterial color="#755336" />
                </mesh>
                <mesh position={[0, 0.62, -0.2]}>
                  <boxGeometry args={[0.44, 0.12, 0.055]} />
                  <meshStandardMaterial color="#8A6444" />
                </mesh>
                <mesh position={[0, 0.36, -0.2]}>
                  <boxGeometry args={[0.42, 0.08, 0.045]} />
                  <meshStandardMaterial color="#7D5A3B" />
                </mesh>
                {/* All 4 distinct wooden chair legs splayed clearly in light! */}
                {[
                  [-0.19, -0.18],
                  [0.19, -0.18],
                  [-0.19, 0.18],
                  [0.19, 0.18],
                ].map(([cx, cz], i) => (
                  <mesh key={i} position={[cx, -0.27, cz]}>
                    <boxGeometry args={[0.06, 0.54, 0.06]} />
                    <meshStandardMaterial color="#9A724E" roughness={0.7} />
                  </mesh>
                ))}
              </group>
            </>
          )}
        </group>
      )}

      {/* Overhead atmospheric light cone */}
      <NoInkPlane position={[0.08, 2.48, -0.55]} args={[3.4, 3.8]} map={coneTex} opacity={0.34} additive depthWrite={false} />

      {/* Full-body Joseph Moore positioned safely inside 9:16 frustum with zero left-edge crop! */}
      {mooreTex && (
        <NoInkPlane
          position={[showBunkFocus ? -0.48 : -0.46, mooreCenterY, showBunkFocus ? 0.12 : 0.15]}
          args={[mooreH * 0.6, mooreH]}
          map={mooreTex}
        />
      )}

      <FloatingMotes sec={sec} count={24} color={mythMode ? "#F2A894" : "#E8D5B0"} opacity={0.28} center={[0, 2.0, 0]} />
      {stampTex && (
        <NoInkPlane position={[0, 2.94, 0.25]} args={[1.66, 0.47]} map={stampTex} depthWrite={false} />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 6. Clean First-Order Brass & Crystal Fresnel Lantern Room (ready to light!)
// ---------------------------------------------------------------------------
export const LanternRoomStage: React.FC<{ sec: number; stampTex?: THREE.Texture }> = ({ sec, stampTex }) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex("dusk_mist"), []);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 232, 176"), []);
  const lensDyn = useMemo(() => makeDynamicCanvas(768, 896), []);

  drawFresnelLensTex(lensDyn.ctx, 768, 896, sec);
  lensDyn.tex.needsUpdate = true;

  return (
    <group>
      <pointLight position={[0.8, 3.1, 2.4]} color="#DCECF8" intensity={4.8} distance={12} />

      {/* Dusk Atlantic sky visible through panoramic lighthouse glasshouse (unfogged so steel diamond frame pops!) */}
      <NoInkPlane position={[0, 2.4, -7.2]} args={[12, 11]} map={skyTex} transparent={false} fog={false} />

      {/* Circular cast-iron lantern gallery deck & brass guardrail */}
      <mesh position={[0, 0.45, -0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[3.2, 3.2, 0.1, 18]} />
        <meshStandardMaterial color="#4A5B6E" metalness={0.3} roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.98, -2.5]}>
        <boxGeometry args={[6.4, 0.85, 0.18]} />
        <meshStandardMaterial color="#364658" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.44, -2.42]}>
        <boxGeometry args={[6.4, 0.09, 0.16]} />
        <meshStandardMaterial color="#D8AE4E" metalness={0.55} roughness={0.32} />
      </mesh>

      {/* Dark-steel diamond/helical glasshouse lantern mullions & domed cupola ribs */}
      {[-1.35, -0.45, 0.45, 1.35].map((x, i) => (
        <React.Fragment key={i}>
          <mesh position={[x, 2.65, -2.9]} rotation={[0, 0, 0.38]}>
            <boxGeometry args={[0.075, 5.4, 0.08]} />
            <meshBasicMaterial color="#121B26" />
          </mesh>
          <mesh position={[x, 2.65, -2.9]} rotation={[0, 0, -0.38]}>
            <boxGeometry args={[0.075, 5.4, 0.08]} />
            <meshBasicMaterial color="#121B26" />
          </mesh>
        </React.Fragment>
      ))}
      {/* Subtle overhead cupola dark ring */}
      <mesh position={[0, 4.15, -1.8]}>
        <boxGeometry args={[7.2, 0.42, 1.4]} />
        <meshStandardMaterial color="#1B232E" roughness={0.65} />
      </mesh>

      {/* Subtle clean daylight halo behind crystal Fresnel lens (unlit!) */}
      <NoInkPlane position={[0, 2.18, -1.05]} args={[2.9, 2.9]} map={glowTex} opacity={0.34} additive depthWrite={false} />

      {/* Crisp high-detail 2D illustrated First-Order Catadioptric Fresnel Lens */}
      <NoInkPlane position={[0, 1.98, -0.45]} args={[1.64, 1.92]} map={lensDyn.tex} depthWrite={false} />

      <FloatingMotes sec={sec} count={18} color="#FFF0C4" opacity={0.28} center={[0, 2.2, 0.2]} />
      {stampTex && (
        <NoInkPlane position={[0, 3.35, 0.25]} args={[1.76, 0.5]} map={stampTex} depthWrite={false} />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 7. East / West Landing Cliff Stage (Intact vs Wrecked vs 3-Keeper Rogue Wave!)
// ---------------------------------------------------------------------------
export const LandingCliffStage: React.FC<{
  sec: number;
  mode: "east_intact" | "west_wrecked" | "rogue_wave";
  characterTex?: THREE.Texture;
  keeper1Tex?: THREE.Texture; // Ducat (oilskin, bracing rope)
  keeper2Tex?: THREE.Texture; // Marshall (dark amber oilskin, securing crate)
  keeper3Tex?: THREE.Texture; // McArthur (coatless, running in to help)
  keeper3X?: number;
  waveT?: number;
  stampTex?: THREE.Texture;
}> = ({
  sec,
  mode,
  characterTex,
  keeper1Tex,
  keeper2Tex,
  keeper3Tex,
  keeper3X = 0.62,
  waveT = 0.5,
  stampTex,
}) => {
  const skyTex = useMemo(() => makeAtlanticSkyTex(mode === "east_intact" ? "dusk_mist" : "storm_dark"), [mode]);
  const graniteTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const oakTex = useMemo(() => makeOakPlankTex(1, 1), []);
  const seaTex = useMemo(() => makeAtlanticSeaTex(), []);
  const buoyTex = useMemo(() => makeLifebuoyTex(), []);
  const sprayTex = useMemo(() => makeRadialGlowTex("224, 242, 252"), []);
  const waveDyn = useMemo(() => makeDynamicCanvas(1024, 640), []);

  const isWrecked = mode === "west_wrecked";
  const isWave = mode === "rogue_wave";

  if (isWave) {
    drawRogueWaveTex(waveDyn.ctx, 1024, 640, sec);
    waveDyn.tex.needsUpdate = true;
  }

  const ledgeTopY = 0.48;
  const muirH = 1.92;
  const muirCenterY = ledgeTopY + muirH * 0.465;

  return (
    <group>
      {/* Strong directional documentary rim/key fill so rails, crates, boulder & boots never crush to black */}
      <pointLight
        position={[0.4, 3.2, 2.2]}
        color={mode === "east_intact" ? "#FFE4BA" : "#C6DEF2"}
        intensity={mode === "east_intact" ? 6.8 : 6.2}
        distance={14}
      />
      <pointLight position={[-1.4, 2.6, -1.2]} color="#9AC4E6" intensity={3.5} distance={10} />

      <NoInkPlane position={[0, 3.4, -14]} args={[18, 16]} map={skyTex} transparent={false} />

      {/* Wet basalt landing ledge (33m above sea) — lifted cool granite */}
      <mesh position={[0, 0.055, -0.8]}>
        <boxGeometry args={[6.8, 0.85, 5.4]} />
        <meshStandardMaterial
          map={graniteTex}
          color={mode === "east_intact" ? "#6C8094" : "#5B6F82"}
          roughness={0.88}
        />
      </mesh>
      {/* Crisp bevelled granite cliff rim coping edge */}
      <mesh position={[0, 0.46, -3.42]}>
        <boxGeometry args={[6.8, 0.14, 0.24]} />
        <meshStandardMaterial color="#8DA2B5" roughness={0.82} />
      </mesh>

      {/* Distant rolling Atlantic ocean far below */}
      <mesh position={[0, -1.2, -7.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 18]} />
        <meshStandardMaterial map={seaTex} color="#284A68" roughness={0.85} />
      </mesh>

      {mode === "east_intact" && (
        <group>
          {/* Timber railway sleepers */}
          {[-2.4, -1.8, -1.2, -0.6, 0.0, 0.6].map((rz, i) => (
            <mesh key={i} position={[0.25, 0.5, rz]}>
              <boxGeometry args={[1.05, 0.05, 0.16]} />
              <meshStandardMaterial map={oakTex} color="#644A34" />
            </mesh>
          ))}
          {/* Clean straight parallel iron tramway rails */}
          <mesh position={[-0.08, 0.55, -0.8]}>
            <boxGeometry args={[0.075, 0.08, 4.4]} />
            <meshStandardMaterial color="#9EB0C0" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0.58, 0.55, -0.8]}>
            <boxGeometry args={[0.075, 0.08, 4.4]} />
            <meshStandardMaterial color="#9EB0C0" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Intact riveted wooden supply crate */}
          <group position={[0.62, 0.88, -1.45]}>
            <mesh>
              <boxGeometry args={[0.84, 0.78, 0.72]} />
              <meshStandardMaterial map={oakTex} color="#A68056" roughness={0.78} />
            </mesh>
            <mesh position={[0, 0, 0.37]}>
              <boxGeometry args={[0.82, 0.1, 0.02]} />
              <meshStandardMaterial color="#56402B" />
            </mesh>
          </group>
          {/* Upright wooden/iron loading derrick crane mast + boom + lifebuoy */}
          <group position={[0.92, 0.48, -2.35]}>
            <mesh position={[0, 1.32, 0]}>
              <cylinderGeometry args={[0.075, 0.095, 2.64, 8]} />
              <meshStandardMaterial color="#4A5562" metalness={0.4} roughness={0.6} />
            </mesh>
            <mesh position={[-0.58, 1.88, 0.2]} rotation={[0, 0, 0.72]}>
              <cylinderGeometry args={[0.05, 0.06, 1.9, 8]} />
              <meshStandardMaterial color="#687686" metalness={0.4} roughness={0.55} />
            </mesh>
            {/* Hanging red/white lifebuoy secured neatly on crane post */}
            <NoInkPlane position={[-0.18, 1.15, 0.18]} args={[0.48, 0.48]} map={buoyTex} depthWrite={false} />
          </group>
        </group>
      )}

      {isWrecked && (
        <group>
          {/* Broken scattered timber sleepers */}
          <mesh position={[0.18, 0.51, -0.4]} rotation={[0, 0.42, 0.04]}>
            <boxGeometry args={[0.92, 0.05, 0.15]} />
            <meshStandardMaterial map={oakTex} color="#543D2A" />
          </mesh>
          <mesh position={[0.42, 0.51, -1.4]} rotation={[0, -0.58, 0.06]}>
            <boxGeometry args={[0.86, 0.05, 0.15]} />
            <meshStandardMaterial map={oakTex} color="#543D2A" />
          </mesh>

          {/* Violently twisted S-bent iron rails jutting upward with bright metallic rim! */}
          <mesh position={[0.08, 0.78, -0.95]} rotation={[0.28, 0.44, -0.48]}>
            <boxGeometry args={[0.085, 0.085, 2.8]} />
            <meshStandardMaterial color="#B2C4D4" metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0.52, 0.96, -1.35]} rotation={[-0.36, -0.52, 0.62]}>
            <boxGeometry args={[0.085, 0.085, 2.6]} />
            <meshStandardMaterial color="#A8BACB" metalness={0.65} roughness={0.3} />
          </mesh>

          {/* Shattered wooden supply crate planks & jagged ribs */}
          <mesh position={[0.15, 0.62, -1.65]} rotation={[0.25, 0.45, 0.35]}>
            <boxGeometry args={[0.82, 0.1, 0.34]} />
            <meshStandardMaterial map={oakTex} color="#96704A" />
          </mesh>
          <mesh position={[0.48, 0.56, -0.68]} rotation={[-0.12, -0.78, 0.18]}>
            <boxGeometry args={[0.72, 0.08, 0.22]} />
            <meshStandardMaterial map={oakTex} color="#82603E" />
          </mesh>
          <mesh position={[-0.08, 0.58, -1.18]} rotation={[0.18, 0.92, -0.25]}>
            <boxGeometry args={[0.64, 0.07, 0.18]} />
            <meshStandardMaterial map={oakTex} color="#765637" />
          </mesh>

          {/* Pale scraped drag-gouge furrow behind displaced 1-ton granite boulder */}
          <mesh position={[0.42, 0.495, -2.05]} rotation={[-Math.PI / 2, 0, -0.45]}>
            <planeGeometry args={[0.65, 1.35]} />
            <meshStandardMaterial color="#9BB0C2" roughness={0.95} />
          </mesh>
          {/* Massive displaced ~1-ton faceted angular boulder with dedicated cool sky rim light */}
          <pointLight position={[0.72, 1.95, 0.05]} color="#C8E0F4" intensity={5.2} distance={5} />
          <mesh position={[0.78, 1.06, -1.32]} rotation={[0.4, 0.65, 0.22]}>
            <dodecahedronGeometry args={[0.66, 0]} />
            <meshStandardMaterial map={graniteTex} color="#9BB2C8" roughness={0.82} flatShading />
          </mesh>

          {/* Unmistakable red-and-white banded lifebuoy with snapped trailing rope above subtitle zone! */}
          <NoInkPlane
            position={[0.38, 0.86, 0.22]}
            rotation={[-0.18, -0.15, 0.28]}
            args={[0.74, 0.74]}
            map={buoyTex}
            depthWrite={false}
          />
        </group>
      )}

      {isWave && (
        <group>
          {/* Dedicated warm-cool front bounce light so wooden crate & rope read clearly against dark Atlantic wall */}
          <pointLight position={[-0.25, 1.65, 0.45]} color="#F2DEC0" intensity={5.5} distance={6.5} />
          {/* Supply crate being tied down on West Landing before rogue wave hits */}
          <group position={[-0.36, 0.81, -1.15]} rotation={[0, 0.14, 0]}>
            <mesh>
              <boxGeometry args={[0.66, 0.64, 0.56]} />
              <meshStandardMaterial map={oakTex} color="#C49664" roughness={0.76} />
            </mesh>
            <mesh position={[0, 0.24, 0.29]}>
              <boxGeometry args={[0.64, 0.07, 0.025]} />
              <meshStandardMaterial color="#6A4E32" />
            </mesh>
            <mesh position={[0, -0.24, 0.29]}>
              <boxGeometry args={[0.64, 0.07, 0.025]} />
              <meshStandardMaterial color="#6A4E32" />
            </mesh>
            <mesh position={[0, 0, 0.29]} rotation={[0, 0, 0.68]}>
              <boxGeometry args={[0.76, 0.06, 0.02]} />
              <meshStandardMaterial color="#7C5C3B" />
            </mesh>
          </group>
          {/* Taut diagonal hemp mooring rope running cleanly from Ducat's grip to the crate */}
          <mesh position={[-0.5, 1.18, -0.92]} rotation={[0.18, 0.22, -0.78]}>
            <cylinderGeometry args={[0.02, 0.02, 0.58, 6]} />
            <meshStandardMaterial color="#E6D2A2" roughness={0.8} />
          </mesh>
          {/* Straight pre-impact rails */}
          <mesh position={[-0.12, 0.54, -1.0]}>
            <boxGeometry args={[0.07, 0.07, 4.0]} />
            <meshStandardMaterial color="#9BB0C2" metalness={0.5} />
          </mesh>
          <mesh position={[0.46, 0.54, -1.0]}>
            <boxGeometry args={[0.07, 0.07, 4.0]} />
            <meshStandardMaterial color="#9BB0C2" metalness={0.5} />
          </mesh>

          {/* Towering curling painterly Atlantic Rogue Wave crest (NO harsh flat 3D backing box!) */}
          <group position={[0, lerp(1.18, 1.98, clamp01(waveT)), lerp(-5.8, -2.85, clamp01(waveT))]}>
            <NoInkPlane args={[6.8, 4.25]} map={waveDyn.tex} depthWrite={false} fog={false} />
            <NoInkPlane position={[-1.1, 1.15, 0.28]} args={[2.8, 1.4]} map={sprayTex} opacity={0.28} additive depthWrite={false} />
            <NoInkPlane position={[1.1, 1.05, 0.28]} args={[2.8, 1.4]} map={sprayTex} opacity={0.26} additive depthWrite={false} />
          </group>
        </group>
      )}

      {/* Full-body unclipped Robert Muirhead (East & West inspection) */}
      {characterTex && (
        <NoInkPlane
          position={[isWrecked ? -0.48 : -0.46, muirCenterY, 0.14]}
          args={[muirH * 0.6, muirH]}
          map={characterTex}
        />
      )}

      {/* ALL THREE keepers in Part 3 S08 official 1901 reconstruction (boots grounded at y = 0.48!) */}
      {keeper1Tex && (
        <NoInkPlane
          position={[-0.74, ledgeTopY + 1.68 * 0.465, -0.78]}
          args={[1.68 * 0.6, 1.68]}
          map={keeper1Tex}
        />
      )}
      {keeper2Tex && (
        <NoInkPlane
          position={[-0.08, ledgeTopY + 1.64 * 0.465, -1.04]}
          args={[1.64 * 0.6, 1.64]}
          map={keeper2Tex}
        />
      )}
      {keeper3Tex && (
        <NoInkPlane
          position={[keeper3X, ledgeTopY + 1.72 * 0.465, -0.26]}
          args={[1.72 * 0.6, 1.72]}
          map={keeper3Tex}
        />
      )}

      <FloatingMotes
        sec={sec}
        rain={mode !== "east_intact"}
        count={isWave ? 52 : 28}
        color="#D6E9F8"
        opacity={isWave ? 0.52 : 0.32}
        center={[0, 2.4, 0.4]}
      />
      {stampTex && (
        <NoInkPlane position={[0, 2.92, 0.25]} args={[1.68, 0.48]} map={stampTex} depthWrite={false} />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 8. Moody Documentary Archive Desk / Evidence Card Stage (100% Sharp, Zero DOF)
// ---------------------------------------------------------------------------
export const ArchiveCardStage: React.FC<{
  sec: number;
  cardTex: THREE.Texture;
  glowRgb?: string;
  tiltY?: number;
}> = ({ sec, cardTex, glowRgb = "242, 201, 76", tiltY = 0.025 }) => {
  const glow = useMemo(() => makeRadialGlowTex(glowRgb), [glowRgb]);
  const wallTex = useMemo(() => makeGraniteWallTex(2, 2), []);
  const gentleTilt = tiltY + Math.sin(sec * 0.9) * 0.012;

  return (
    <group>
      {/* Subtle dark architectural documentary backdrop */}
      <mesh position={[0, 1.8, -3.5]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial map={wallTex} color="#283546" roughness={0.95} />
      </mesh>
      {/* Warm brass/editorial spotlight halo behind card */}
      <NoInkPlane position={[0, 1.82, -0.45]} args={[4.4, 4.4]} map={glow} opacity={0.34} additive depthWrite={false} />

      {/* Grounded contact shadow plate & crisp 100% legible NOINK archival card
          Sized to 1.48x1.48 and elevated to y=2.14 so BOTH edges have safe margins in 9:16
          AND floating lower-middle no-box subtitles sit cleanly beneath the card! */}
      <mesh position={[0.03, 2.11, -0.06]} rotation={[0, gentleTilt, 0]}>
        <planeGeometry args={[1.55, 1.55]} />
        <meshBasicMaterial color="#05080E" transparent opacity={0.55} />
      </mesh>

      <NoInkPlane position={[0, 2.14, 0]} rotation={[0, gentleTilt, 0]} args={[1.48, 1.48]} map={cardTex} transparent={false} />

      <FloatingMotes sec={sec} count={16} color="#F2DCAA" opacity={0.22} area={[3.4, 3.4, 2.0]} center={[0, 1.9, 0.35]} />
    </group>
  );
};
