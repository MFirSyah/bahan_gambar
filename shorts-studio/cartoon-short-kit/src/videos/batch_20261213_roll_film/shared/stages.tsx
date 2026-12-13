/**
 * Bespoke Moody Editorial 2D-on-3D Stages for
 * "Roll Film Tanpa Pemilik" (Part 1 - Part 3).
 *
 * Uses synchronous NOINK callback refs (zero 1-frame ink flashes), cheap RX 570
 * volumetric light shafts, animated diagonal rain, swaying hanging photo prints,
 * pass-through light-trap box, and rusty iron combination safe drawer 1984.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { NOINK, hash2, lerp } from "../../../lib/editorial25d";
import {
  makeCheckerTileTex,
  makeDarkroomWallTex,
  makeHangingPhotoTex,
  makeLightBeamTex,
  makeRadialGlowTex,
  makeShopSignTex,
  makeWallCalendarTex,
  makeWetAsphaltTex,
} from "./textures";

/** Synchronous NOINK plane so InkPass NEVER flashes borders on 2D billboards or cards. */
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
  renderOrder?: number;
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
  renderOrder = 0,
}) => (
  <mesh
    ref={(m) => {
      if (m) m.layers.set(NOINK);
    }}
    position={position}
    rotation={rotation}
    renderOrder={renderOrder}
  >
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

/** Floating darkroom / shop dust motes (deterministic, prevents frozen spans cleanly). */
export const FloatingDustMotes: React.FC<{
  sec: number;
  count?: number;
  color?: string;
  opacity?: number;
  area?: [number, number, number];
  center?: [number, number, number];
}> = ({
  sec,
  count = 24,
  color = "#FF99A2",
  opacity = 0.42,
  area = [4.8, 3.8, 5.2],
  center = [0, 1.9, 0],
}) => {
  const glow = useMemo(() => makeRadialGlowTex("255, 228, 224"), []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x0: (hash2(i, 1.4) - 0.5) * area[0],
        y0: (hash2(i, 2.9) - 0.5) * area[1],
        z0: (hash2(i, 4.3) - 0.5) * area[2],
        r: 0.04 + hash2(i, 5.7) * 0.065,
        sp: 0.28 + hash2(i, 7.1) * 0.45,
        ph: hash2(i, 8.6) * Math.PI * 2,
      })),
    [count, area[0], area[1], area[2]],
  );
  return (
    <group position={center}>
      {items.map((m, i) => (
        <NoInkPlane
          key={i}
          args={[m.r, m.r]}
          map={glow}
          color={color}
          additive
          depthWrite={false}
          opacity={opacity * (0.55 + 0.45 * Math.sin(sec * 2.4 + m.ph))}
          position={[
            m.x0 + Math.sin(sec * m.sp + m.ph) * 0.24,
            m.y0 + ((sec * 0.16 * m.sp + m.ph) % 1.3) - 0.65,
            m.z0 + Math.cos(sec * m.sp * 0.7 + m.ph) * 0.18,
          ]}
        />
      ))}
    </group>
  );
};

/** Deterministic diagonal falling night rain streaks. */
const RainStreaks: React.FC<{ sec: number; color?: string; zPlane?: number }> = ({
  sec,
  color = "#C8DCF2",
  zPlane = 0.5,
}) => {
  const drops = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x0: (hash2(i, 3.1) - 0.5) * 8.4,
        y0: hash2(i, 5.7) * 6.5,
        z0: zPlane + (hash2(i, 7.3) - 0.5) * 4.5,
        speed: 3.4 + hash2(i, 9.1) * 2.2,
        len: 0.34 + hash2(i, 2.2) * 0.26,
      })),
    [zPlane],
  );
  return (
    <group>
      {drops.map((d, i) => {
        const y = 5.4 - ((d.y0 + sec * d.speed) % 5.8);
        const x = d.x0 - ((d.y0 + sec * d.speed) % 5.8) * 0.14;
        return (
          <mesh
            key={i}
            ref={(m) => {
              if (m) m.layers.set(NOINK);
            }}
            position={[x, y, d.z0]}
            rotation={[0, 0, -0.14]}
          >
            <planeGeometry args={[0.018, d.len]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.38}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/** Stage 1: Kios Foto 1984 Front Counter / Rainy Alley Storefront Stage. */
export const ShopFrontAlleyStage: React.FC<{
  sec: number;
  exteriorMode?: boolean;
  lampsOn?: boolean;
  flash01?: number;
  showEnvelopeAtDoor?: boolean;
  children?: React.ReactNode;
}> = ({
  sec,
  exteriorMode = false,
  lampsOn = true,
  flash01 = 0,
  showEnvelopeAtDoor = false,
  children,
}) => {
  const tileTex = useMemo(() => makeCheckerTileTex(false), []);
  const asphaltTex = useMemo(() => makeWetAsphaltTex(), []);
  const wallTex = useMemo(() => makeDarkroomWallTex(false), []);
  const signTex = useMemo(() => makeShopSignTex(), []);
  const amberBeam = useMemo(() => makeLightBeamTex("248, 184, 98"), []);
  const amberGlow = useMemo(() => makeRadialGlowTex("248, 190, 108"), []);
  const flashGlow = useMemo(() => makeRadialGlowTex("235, 246, 255"), []);

  return (
    <group>
      {/* Floor: wet asphalt outside vs vintage checkerboard tile inside */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[16, 18]} />
        <meshStandardMaterial
          map={exteriorMode ? asphaltTex : tileTex}
          roughness={exteriorMode ? 0.45 : 0.72}
        />
      </mesh>

      {exteriorMode ? (
        <>
          {/* Across-the-street shophouse facade ("KIOS FOTO 1984") */}
          <mesh position={[0, 2.8, -4.6]}>
            <boxGeometry args={[7.4, 5.6, 0.45]} />
            <meshStandardMaterial map={wallTex} roughness={0.85} />
          </mesh>
          {/* Painted shop signboard (positioned cleanly below safe-zone top stamp) */}
          <NoInkPlane args={[3.1, 0.86]} map={signTex} position={[0, 3.22, -4.32]} />
          {/* Warm glowing storefront glass window with interior silhouettes & dark mullions */}
          <mesh position={[-0.7, 1.68, -4.34]}>
            <planeGeometry args={[2.5, 1.95]} />
            <meshBasicMaterial color={lampsOn ? "#CF9A52" : "#223045"} toneMapped={false} />
          </mesh>
          {/* Interior display shelf silhouettes inside storefront window */}
          <mesh position={[-0.7, 1.18, -4.32]}>
            <planeGeometry args={[2.3, 0.24]} />
            <meshBasicMaterial color={lampsOn ? "#5C3D22" : "#151D2B"} toneMapped={false} />
          </mesh>
          <mesh position={[-1.32, 1.56, -4.31]}>
            <planeGeometry args={[0.42, 0.56]} />
            <meshBasicMaterial color={lampsOn ? "#4B321D" : "#121824"} toneMapped={false} />
          </mesh>
          <mesh position={[-0.18, 1.50, -4.31]}>
            <planeGeometry args={[0.52, 0.44]} />
            <meshBasicMaterial color={lampsOn ? "#4B321D" : "#121824"} toneMapped={false} />
          </mesh>
          {/* Storefront window wood mullions */}
          <mesh position={[-0.7, 1.68, -4.29]}>
            <boxGeometry args={[0.10, 1.98, 0.08]} />
            <meshStandardMaterial color="#1A1518" roughness={0.75} />
          </mesh>
          <mesh position={[-0.7, 1.68, -4.29]}>
            <boxGeometry args={[2.54, 0.10, 0.08]} />
            <meshStandardMaterial color="#1A1518" roughness={0.75} />
          </mesh>
          {/* Shop wooden front door */}
          <mesh position={[1.55, 1.45, -4.32]}>
            <boxGeometry args={[1.2, 2.9, 0.14]} />
            <meshStandardMaterial color="#2C211D" roughness={0.82} />
          </mesh>
          {/* Under-door warm slit */}
          <mesh position={[1.55, 0.05, -4.24]}>
            <planeGeometry args={[1.15, 0.09]} />
            <meshBasicMaterial color="#F2B460" toneMapped={false} />
          </mesh>
          {/* Streetlamp pole & amber cone */}
          <mesh position={[-3.3, 2.6, -2.4]}>
            <cylinderGeometry args={[0.07, 0.09, 5.2, 8]} />
            <meshStandardMaterial color="#1D2330" roughness={0.7} />
          </mesh>
          <NoInkPlane
            args={[2.4, 2.4]}
            map={amberGlow}
            additive
            depthWrite={false}
            opacity={0.75}
            position={[-2.9, 4.75, -2.2]}
          />
          <NoInkPlane
            args={[3.6, 5.2]}
            map={amberBeam}
            additive
            depthWrite={false}
            opacity={0.34}
            position={[-2.35, 2.35, -2.1]}
            rotation={[0, 0, -0.18]}
          />
          <RainStreaks sec={sec} zPlane={0.2} />
        </>
      ) : (
        <>
          {/* Interior shop walls */}
          <mesh position={[0, 2.7, -4.2]}>
            <boxGeometry args={[9.4, 5.4, 0.3]} />
            <meshStandardMaterial map={wallTex} roughness={0.86} />
          </mesh>
          <mesh position={[-4.5, 2.7, 0]}>
            <boxGeometry args={[0.3, 5.4, 11]} />
            <meshStandardMaterial map={wallTex} roughness={0.86} />
          </mesh>
          <mesh position={[4.5, 2.7, 0]}>
            <boxGeometry args={[0.3, 5.4, 11]} />
            <meshStandardMaterial map={wallTex} roughness={0.86} />
          </mesh>

          {/* Misty storefront window looking out at rainy alley */}
          <mesh position={[0, 2.2, -4.02]}>
            <planeGeometry args={[4.4, 2.5]} />
            <meshBasicMaterial
              color={flash01 > 0.2 ? "#A8C6E2" : "#22324B"}
              toneMapped={false}
            />
          </mesh>
          {/* Window mullions */}
          <mesh position={[0, 2.2, -3.96]}>
            <boxGeometry args={[0.12, 2.55, 0.12]} />
            <meshStandardMaterial color="#181F2D" roughness={0.7} />
          </mesh>
          <mesh position={[0, 2.2, -3.96]}>
            <boxGeometry args={[4.45, 0.12, 0.12]} />
            <meshStandardMaterial color="#181F2D" roughness={0.7} />
          </mesh>

          {/* Front glass & wood counter */}
          <mesh position={[0, 0.56, -1.65]}>
            <boxGeometry args={[3.4, 1.12, 0.92]} />
            <meshStandardMaterial color="#342622" roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.13, -1.65]}>
            <boxGeometry args={[3.48, 0.06, 0.98]} />
            <meshStandardMaterial color="#5A453B" roughness={0.55} />
          </mesh>

          {/* Door frame on right with optional brown envelope slid underneath */}
          <mesh position={[2.85, 1.5, -3.98]}>
            <boxGeometry args={[1.45, 3.0, 0.16]} />
            <meshStandardMaterial color="#2A1F1B" roughness={0.8} />
          </mesh>
          <mesh position={[2.85, 0.05, -3.86]}>
            <planeGeometry args={[1.38, 0.08]} />
            <meshBasicMaterial color="#F2B460" toneMapped={false} />
          </mesh>
          {showEnvelopeAtDoor ? (
            <mesh position={[2.55, 0.03, -2.95]} rotation={[-Math.PI / 2, 0, 0.18]}>
              <planeGeometry args={[0.68, 0.48]} />
              <meshBasicMaterial color="#C89660" toneMapped={false} />
            </mesh>
          ) : null}

          {/* Diagonal streetlight beam pouring through front misty window */}
          <NoInkPlane
            args={[4.2, 4.8]}
            map={amberBeam}
            additive
            depthWrite={false}
            opacity={lampsOn ? 0.36 : 0.22}
            position={[0.2, 2.1, -2.2]}
            rotation={[0.25, 0, -0.22]}
          />
          <RainStreaks sec={sec} zPlane={-3.8} />
        </>
      )}

      {/* Controlled camera flash bloom (capped safely below 0.93 QA white threshold!) */}
      {flash01 > 0.05 ? (
        <NoInkPlane
          args={[7.5, 7.5]}
          map={flashGlow}
          additive
          depthWrite={false}
          fog={false}
          opacity={Math.min(0.68, flash01 * 0.72)}
          position={[0, 2.15, -2.6]}
          renderOrder={10}
        />
      ) : null}

      <FloatingDustMotes sec={sec} color={flash01 > 0.2 ? "#DDEEFF" : "#F5C072"} opacity={0.36} />
      {children}
    </group>
  );
};

/** Stage 2: Bespoke Moody Editorial Analog Darkroom (Safelight, Enlarger, Trays, Drying Line, Pass-Through Box, Safe 1984). */
export const DarkroomStage: React.FC<{
  sec: number;
  boxOpen01?: number;
  safeOpen01?: number;
  highlightBox?: boolean;
  highlightSafe?: boolean;
  doorLockedGlow?: boolean;
  children?: React.ReactNode;
}> = ({
  sec,
  boxOpen01 = 0,
  safeOpen01 = 0,
  highlightBox = false,
  highlightSafe = false,
  doorLockedGlow = false,
  children,
}) => {
  const tileTex = useMemo(() => makeCheckerTileTex(true), []);
  const wallTex = useMemo(() => makeDarkroomWallTex(true), []);
  const calTex = useMemo(() => makeWallCalendarTex(), []);
  const redBeam = useMemo(() => makeLightBeamTex("255, 72, 88"), []);
  const redGlow = useMemo(() => makeRadialGlowTex("255, 78, 94"), []);
  const amberGlow = useMemo(() => makeRadialGlowTex("250, 196, 102"), []);
  const printTex0 = useMemo(() => makeHangingPhotoTex(0), []);
  const printTex1 = useMemo(() => makeHangingPhotoTex(1), []);
  const printTex2 = useMemo(() => makeHangingPhotoTex(2), []);
  const printTex3 = useMemo(() => makeHangingPhotoTex(3), []);
  const printTexes = [printTex0, printTex1, printTex2, printTex3];

  const safelightPulse = 0.92 + 0.08 * Math.sin(sec * 3.1);

  return (
    <group>
      {/* Checkerboard darkroom floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={tileTex} roughness={0.68} />
      </mesh>

      {/* Darkroom enclosing walls */}
      <mesh position={[0, 2.75, -3.5]}>
        <boxGeometry args={[8.4, 5.5, 0.25]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>
      <mesh position={[-3.8, 2.75, 0]}>
        <boxGeometry args={[0.25, 5.5, 8.8]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>
      <mesh position={[3.8, 2.75, 0]}>
        <boxGeometry args={[0.25, 5.5, 8.8]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>

      {/* Hanging Crimson Safelight Fixture & Volumetric Cone */}
      <mesh position={[0, 4.1, -1.2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.1, 6]} />
        <meshStandardMaterial color="#18121A" roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.55, -1.2]}>
        <coneGeometry args={[0.28, 0.24, 10]} />
        <meshStandardMaterial color="#2C1922" roughness={0.55} />
      </mesh>
      <mesh position={[0, 3.4, -1.2]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshBasicMaterial color="#FF5A68" toneMapped={false} />
      </mesh>
      <NoInkPlane
        args={[2.1 * safelightPulse, 2.1 * safelightPulse]}
        map={redGlow}
        additive
        depthWrite={false}
        opacity={0.78}
        position={[0, 3.38, -1.1]}
      />
      <NoInkPlane
        args={[4.2, 4.0]}
        map={redBeam}
        additive
        depthWrite={false}
        opacity={0.42 * safelightPulse}
        position={[0, 1.6, -1.2]}
      />

      {/* Overhead Drying Clothesline with Swaying Monochrome Photos */}
      <mesh position={[0, 2.95, -2.55]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 6.8, 6]} />
        <meshStandardMaterial color="#58464E" roughness={0.7} />
      </mesh>
      {[-1.85, -0.7, 0.55, 1.75].map((px, i) => {
        const sway = Math.sin(sec * 1.4 + i * 1.3) * 0.07;
        return (
          <group key={i} position={[px, 2.93, -2.52]} rotation={[sway * 0.6, 0, sway]}>
            <mesh position={[0, -0.02, 0]}>
              <boxGeometry args={[0.06, 0.11, 0.04]} />
              <meshStandardMaterial color="#B58B58" roughness={0.7} />
            </mesh>
            <NoInkPlane args={[0.52, 0.65]} map={printTexes[i]} position={[0, -0.37, 0.02]} />
          </group>
        );
      })}

      {/* Tear-off Wall Calendar ("12 DES") on Back Wall */}
      <NoInkPlane args={[0.62, 0.78]} map={calTex} position={[1.45, 2.05, -3.34]} />

      {/* Main Darkroom Print Workbench + Developer Trays + Enlarger */}
      <mesh position={[-0.35, 0.96, -2.35]}>
        <boxGeometry args={[4.4, 0.12, 1.35]} />
        <meshStandardMaterial color="#3A282D" roughness={0.72} />
      </mesh>
      {/* Workbench legs */}
      {[-2.35, 1.65].map((lx, i) => (
        <mesh key={i} position={[lx, 0.48, -2.35]}>
          <boxGeometry args={[0.14, 0.96, 1.18]} />
          <meshStandardMaterial color="#24191F" roughness={0.85} />
        </mesh>
      ))}

      {/* Vertical Analog Photo Enlarger on Left of Workbench */}
      <group position={[-1.75, 1.02, -2.42]}>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.65, 0.08, 0.65]} />
          <meshStandardMaterial color="#26222C" roughness={0.6} />
        </mesh>
        <mesh position={[-0.18, 0.68, -0.18]}>
          <cylinderGeometry args={[0.04, 0.04, 1.32, 8]} />
          <meshStandardMaterial color="#6D7280" roughness={0.45} />
        </mesh>
        <mesh position={[0.02, 1.02, 0]}>
          <boxGeometry args={[0.38, 0.44, 0.36]} />
          <meshStandardMaterial color="#1C1922" roughness={0.55} />
        </mesh>
        <mesh position={[0.02, 0.72, 0]}>
          <coneGeometry args={[0.14, 0.22, 8]} />
          <meshStandardMaterial color="#2C2833" roughness={0.5} />
        </mesh>
      </group>

      {/* Three Glossy Developer Trays on Workbench */}
      {[-0.65, 0.25, 1.12].map((tx, i) => (
        <group key={i} position={[tx, 1.07, -2.28]}>
          <mesh>
            <boxGeometry args={[0.74, 0.11, 0.62]} />
            <meshStandardMaterial color={i === 0 ? "#4D1D28" : "#35212C"} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.64, 0.52]} />
            <meshBasicMaterial
              color={i === 0 ? "#A83244" : "#6D2836"}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* HEAVY RUSTY IRON COMBINATION SAFE DRAWER ("1984") UNDER WORKBENCH */}
      <group position={[-0.15, 0.42, -2.25 + lerp(0, 0.46, safeOpen01)]}>
        <mesh>
          <boxGeometry args={[1.38, 0.72, 0.96]} />
          <meshStandardMaterial
            color={highlightSafe ? "#584448" : "#322B33"}
            roughness={0.68}
            metalness={0.35}
          />
        </mesh>
        {/* Safe front face bezel & brass dial */}
        <mesh position={[0, 0, 0.50]}>
          <boxGeometry args={[1.22, 0.58, 0.04]} />
          <meshStandardMaterial color="#221E26" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.04, 0.54]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.06, 14]} />
          <meshStandardMaterial color="#D9A84E" roughness={0.4} metalness={0.5} />
        </mesh>
        {highlightSafe ? (
          <NoInkPlane
            args={[1.55, 1.55]}
            map={amberGlow}
            additive
            depthWrite={false}
            opacity={0.52}
            position={[0, 0.05, 0.62]}
          />
        ) : null}
      </group>

      {/* PASS-THROUGH LIGHT-TRAP WOODEN BOX IN RIGHT PARTITION WALL */}
      <group position={[3.62, 1.55, -1.25]}>
        {/* Outer recessed wooden frame */}
        <mesh>
          <boxGeometry args={[0.32, 0.92, 0.96]} />
          <meshStandardMaterial
            color={highlightBox ? "#5C3E2E" : "#3B2822"}
            roughness={0.78}
          />
        </mesh>
        {/* Dark hollow interior cavity */}
        <mesh position={[-0.08, 0, 0]}>
          <boxGeometry args={[0.24, 0.74, 0.78]} />
          <meshBasicMaterial color="#120B0E" toneMapped={false} />
        </mesh>
        {/* Hinged inner wooden flap opening toward darkroom */}
        <group position={[-0.16, 0, 0.42]} rotation={[0, -lerp(0, 1.42, boxOpen01), 0]}>
          <mesh position={[0, 0, -0.40]}>
            <boxGeometry args={[0.07, 0.78, 0.80]} />
            <meshStandardMaterial color="#4D3326" roughness={0.72} />
          </mesh>
        </group>
        {highlightBox ? (
          <NoInkPlane
            args={[1.45, 1.45]}
            map={amberGlow}
            additive
            depthWrite={false}
            opacity={0.52}
            position={[-0.28, 0, 0]}
          />
        ) : null}
      </group>

      {/* Darkroom Wooden Door on Left Wall with Heavy Brass Deadbolt & Sconce Light */}
      <group position={[-3.62, 1.48, -0.5]}>
        {/* Door outer jamb frame */}
        <mesh position={[0.02, 0.04, 0]}>
          <boxGeometry args={[0.20, 3.08, 1.56]} />
          <meshStandardMaterial color="#422B2E" roughness={0.75} />
        </mesh>
        {/* Main sculpted door slab */}
        <mesh>
          <boxGeometry args={[0.16, 2.95, 1.38]} />
          <meshStandardMaterial color="#58363B" roughness={0.72} />
        </mesh>
        {/* Recessed upper & lower door panels for film-noir depth */}
        <mesh position={[0.09, 0.62, 0]}>
          <boxGeometry args={[0.04, 1.05, 0.96]} />
          <meshStandardMaterial color="#3D2429" roughness={0.78} />
        </mesh>
        <mesh position={[0.09, -0.72, 0]}>
          <boxGeometry args={[0.04, 0.95, 0.96]} />
          <meshStandardMaterial color="#3D2429" roughness={0.78} />
        </mesh>
        {/* Glowing warm-amber under-door corridor light slit */}
        <mesh position={[0.10, -1.44, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.34, 0.11]} />
          <meshBasicMaterial color="#F5BE68" toneMapped={false} />
        </mesh>
        {/* Illuminated red/amber "TERKUNCI / DARKROOM" sconce lamp above door */}
        <mesh position={[0.14, 1.36, 0]}>
          <boxGeometry args={[0.14, 0.24, 0.56]} />
          <meshBasicMaterial color={doorLockedGlow ? "#FF6D7A" : "#F2B662"} toneMapped={false} />
        </mesh>
        <NoInkPlane
          args={[2.2, 2.2]}
          map={doorLockedGlow ? redGlow : amberGlow}
          additive
          depthWrite={false}
          opacity={0.72}
          position={[0.24, 1.25, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        {/* Heavy brass deadbolt backplate & latch bar */}
        <mesh position={[0.11, -0.02, 0.42]}>
          <boxGeometry args={[0.07, 0.34, 0.28]} />
          <meshStandardMaterial color="#C89844" roughness={0.38} metalness={0.45} />
        </mesh>
        <mesh position={[0.16, -0.02, 0.42]}>
          <boxGeometry args={[0.08, 0.11, 0.38]} />
          <meshBasicMaterial color={doorLockedGlow ? "#FFE08C" : "#D9AA54"} toneMapped={false} />
        </mesh>
        <NoInkPlane
          args={[1.45, 1.45]}
          map={amberGlow}
          additive
          depthWrite={false}
          opacity={doorLockedGlow ? 0.65 : 0.42}
          position={[0.22, -0.02, 0.42]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <pointLight
          color={doorLockedGlow ? "#FF847C" : "#F5B870"}
          intensity={3.2}
          distance={5.5}
          position={[0.85, 0.85, 0.1]}
        />
      </group>

      <FloatingDustMotes sec={sec} color="#FF7D8A" opacity={0.44} />
      {children}
    </group>
  );
};

/** Stage 3: Backlit White Lightbox Inspection Table inside dim Darkroom. */
export const LightboxStage: React.FC<{
  sec: number;
  children?: React.ReactNode;
}> = ({ sec, children }) => {
  const wallTex = useMemo(() => makeDarkroomWallTex(false), []);
  const tileTex = useMemo(() => makeCheckerTileTex(false), []);
  const whiteGlow = useMemo(() => makeRadialGlowTex("208, 234, 255"), []);
  const whiteBeam = useMemo(() => makeLightBeamTex("196, 228, 255"), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={tileTex} roughness={0.72} />
      </mesh>
      <mesh position={[0, 2.75, -3.6]}>
        <boxGeometry args={[8.8, 5.5, 0.25]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>

      {/* Lightbox inspection table */}
      <mesh position={[0, 0.92, -1.35]}>
        <boxGeometry args={[2.8, 0.18, 1.35]} />
        <meshStandardMaterial color="#252E3C" roughness={0.62} />
      </mesh>
      {/* Glowing frosted white glass panel */}
      <mesh position={[0, 1.02, -1.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.35, 1.02]} />
        <meshBasicMaterial color="#DCEEFF" toneMapped={false} />
      </mesh>
      {/* Upward soft cool-white illumination cone */}
      <NoInkPlane
        args={[3.6, 3.2]}
        map={whiteBeam}
        additive
        depthWrite={false}
        opacity={0.34}
        position={[0, 2.35, -1.25]}
        rotation={[0, 0, Math.PI]}
      />
      <NoInkPlane
        args={[2.8, 1.6]}
        map={whiteGlow}
        additive
        depthWrite={false}
        opacity={0.55}
        position={[0, 1.18, -1.25]}
      />

      <FloatingDustMotes sec={sec} color="#BCE0FF" opacity={0.40} />
      {children}
    </group>
  );
};

/** Stage 4: Crisp High-Legibility 2D Editorial Evidence Insert Stage (NOINK, zero DOF/blur). */
export const EditorialCardStage: React.FC<{
  cardTex: THREE.Texture;
  sec: number;
  accentColor?: string;
}> = ({ cardTex, sec, accentColor = "#E53946" }) => {
  const glow = useMemo(() => makeRadialGlowTex("225, 92, 108"), []);
  return (
    <group>
      {/* Subtle architectural dark backdrop */}
      <mesh position={[0, 1.8, -2.5]}>
        <planeGeometry args={[9, 10]} />
        <meshStandardMaterial color="#181622" roughness={0.95} />
      </mesh>
      {/* Soft radial glow behind evidence plate */}
      <NoInkPlane
        args={[3.4, 3.4]}
        map={glow}
        color={accentColor}
        additive
        depthWrite={false}
        opacity={0.32 + 0.08 * Math.sin(sec * 2.6)}
        position={[0, 1.78, -0.45]}
      />
      {/* Crisp 1:1 768x768 evidence insert sized cleanly inside 9:16 margins & above subtitles */}
      <NoInkPlane
        args={[1.22, 1.22]}
        map={cardTex}
        fog={false}
        position={[0, 2.02, 0]}
        renderOrder={6}
      />
      <FloatingDustMotes sec={sec} color={accentColor} opacity={0.32} area={[3.4, 3.2, 2.2]} center={[0, 1.95, 0.4]} />
    </group>
  );
};
