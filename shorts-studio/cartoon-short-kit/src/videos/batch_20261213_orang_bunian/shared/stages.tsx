/**
 * Bespoke Moody Editorial 3D Stages for
 * "Legenda Orang Bunian: Kampung di Balik Kabut" (Part 1 & Part 2)
 *
 * Uses synchronous NOINK callback refs (zero 1-frame ink flashes), volumetric
 * transparent light beams, drifting layered mist planes, swinging brass oil
 * lanterns, Sumatra Minangkabau/Malay curved-roof stilt houses, wooden plank
 * bridges, elevated serambi porch, torchlit forest border, and cold dawn ravine.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { NOINK, hash2 } from "../../../lib/editorial25d";
import {
  makeAcousticRingTex,
  makeColdMorningSkyTex,
  makeForestTrailTex,
  makeLightBeamTex,
  makeMistBandTex,
  makePandanMatTex,
  makeRadialGlowTex,
  makeTwilightSkyTex,
  makeWoodPlankTex,
  makeWovenBambooWallTex,
} from "./textures";

/** Synchronous NOINK plane so InkPass NEVER flashes frame borders on cuts. */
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

export const FloatingEmbers: React.FC<{
  sec: number;
  count?: number;
  color?: string;
  opacity?: number;
  area?: [number, number, number];
  center?: [number, number, number];
}> = ({
  sec,
  count = 26,
  color = "#F5C66D",
  opacity = 0.42,
  area = [5.2, 4.4, 6.0],
  center = [0, 2.0, 0],
}) => {
  const glow = useMemo(() => makeRadialGlowTex("255, 224, 152"), []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x0: (hash2(i, 1.3) - 0.5) * area[0],
        y0: (hash2(i, 2.7) - 0.5) * area[1],
        z0: (hash2(i, 4.1) - 0.5) * area[2],
        r: 0.04 + hash2(i, 5.9) * 0.07,
        sp: 0.25 + hash2(i, 7.3) * 0.45,
        ph: hash2(i, 8.8) * Math.PI * 2,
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
          opacity={opacity * (0.55 + 0.45 * Math.sin(sec * 2.2 + m.ph))}
          position={[
            m.x0 + Math.sin(sec * m.sp + m.ph) * 0.28,
            m.y0 + ((sec * 0.14 * m.sp + m.ph) % 1.4) - 0.7,
            m.z0 + Math.cos(sec * m.sp * 0.7 + m.ph) * 0.22,
          ]}
        />
      ))}
    </group>
  );
};

export const DriftingMistLayers: React.FC<{
  sec: number;
  rgb?: string;
  density?: number;
  zSpread?: number;
}> = ({ sec, rgb = "128, 106, 168", density = 0.55, zSpread = 1 }) => {
  const mistTex = useMemo(() => makeMistBandTex(rgb), [rgb]);
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <NoInkPlane
          key={i}
          args={[13 + i * 2.5, 4.2 + i * 0.6]}
          map={mistTex}
          opacity={density * (0.62 - i * 0.08)}
          depthWrite={false}
          fog={false}
          position={[
            Math.sin(sec * (0.22 + i * 0.06) + i * 1.9) * 1.4,
            0.95 + i * 0.35,
            (-1.2 - i * 2.8) * zSpread,
          ]}
        />
      ))}
    </group>
  );
};

/** Procedural stylized Sumatra tropical tree (tall trunk + tiered dark foliage cones). */
const ForestTree: React.FC<{
  position: [number, number, number];
  scale?: number;
  morning?: boolean;
}> = ({ position, scale = 1, morning = false }) => (
  <group position={position} scale={[scale, scale, scale]}>
    <mesh position={[0, 2.3, 0]}>
      <cylinderGeometry args={[0.14, 0.26, 4.6, 7]} />
      <meshStandardMaterial color={morning ? "#3E3730" : "#1C1822"} roughness={0.95} />
    </mesh>
    <mesh position={[0, 3.5, 0]}>
      <coneGeometry args={[1.35, 2.6, 7]} />
      <meshStandardMaterial color={morning ? "#2A4A3E" : "#142228"} roughness={0.9} />
    </mesh>
    <mesh position={[0, 4.9, 0]}>
      <coneGeometry args={[1.05, 2.3, 7]} />
      <meshStandardMaterial color={morning ? "#335849" : "#192A32"} roughness={0.9} />
    </mesh>
    <mesh position={[0, 6.1, 0]}>
      <coneGeometry args={[0.72, 1.8, 7]} />
      <meshStandardMaterial color={morning ? "#3E6756" : "#1F333C"} roughness={0.9} />
    </mesh>
  </group>
);

/** Hanging flickering brass oil lantern with glowing halo. */
const HangingOilLantern: React.FC<{
  position: [number, number, number];
  sec: number;
  lit?: number;
  seed?: number;
}> = ({ position, sec, lit = 1.0, seed = 0 }) => {
  const glow = useMemo(() => makeRadialGlowTex("255, 198, 92"), []);
  const sway = Math.sin(sec * 1.8 + seed) * 0.08;
  const flicker = (0.88 + 0.12 * Math.sin(sec * 7.4 + seed * 3)) * lit;
  return (
    <group position={position} rotation={[0, 0, sway]}>
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.44, 6]} />
        <meshStandardMaterial color="#5A4224" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.48, 0]}>
        <coneGeometry args={[0.16, 0.14, 8]} />
        <meshStandardMaterial color="#4B341B" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.66, 0]}>
        <cylinderGeometry args={[0.11, 0.10, 0.26, 8]} />
        <meshBasicMaterial color={lit > 0.25 ? "#FFD882" : "#44362E"} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.82, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.08, 8]} />
        <meshStandardMaterial color="#3F2B16" roughness={0.6} />
      </mesh>
      {flicker > 0.06 ? (
        <NoInkPlane
          args={[1.35 * flicker, 1.35 * flicker]}
          map={glow}
          additive
          depthWrite={false}
          opacity={0.72 * flicker}
          position={[0, -0.66, 0.06]}
        />
      ) : null}
    </group>
  );
};

/** Traditional Sumatra curved-roof stilt house (Rumah Panggung / Bagonjong-inspired). */
const StiltHouse3D: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  sec: number;
  lit?: number;
}> = ({ position, rotationY = 0, scale = 1, sec, lit = 1.0 }) => {
  const wallTex = useMemo(() => makeWovenBambooWallTex(), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={[scale, scale, scale]}>
      {/* Timber stilts */}
      {[-1.5, -0.5, 0.5, 1.5].map((sx, i) => (
        <React.Fragment key={i}>
          <mesh position={[sx, 0.75, 1.0]}>
            <cylinderGeometry args={[0.10, 0.12, 1.5, 6]} />
            <meshStandardMaterial color="#2A1C15" roughness={0.9} />
          </mesh>
          <mesh position={[sx, 0.75, -1.0]}>
            <cylinderGeometry args={[0.10, 0.12, 1.5, 6]} />
            <meshStandardMaterial color="#2A1C15" roughness={0.9} />
          </mesh>
        </React.Fragment>
      ))}
      {/* Main timber body */}
      <mesh position={[0, 2.55, 0]}>
        <boxGeometry args={[3.6, 2.2, 2.4]} />
        <meshStandardMaterial map={wallTex} roughness={0.85} />
      </mesh>
      {/* Glowing warm windows */}
      {[-0.95, 0.95].map((wx, i) => (
        <mesh key={i} position={[wx, 2.65, 1.22]}>
          <planeGeometry args={[0.68, 0.85]} />
          <meshBasicMaterial color={lit > 0.35 ? "#F8BE58" : "#2D2532"} toneMapped={false} />
        </mesh>
      ))}
      {/* Sweeping peaked Sumatra roof wings */}
      <mesh position={[0, 4.35, 0]}>
        <coneGeometry args={[2.75, 1.65, 4]} />
        <meshStandardMaterial color="#23191B" roughness={0.85} />
      </mesh>
      <mesh position={[-1.9, 4.75, 0]} rotation={[0, 0, 0.55]}>
        <coneGeometry args={[0.55, 1.55, 4]} />
        <meshStandardMaterial color="#23191B" roughness={0.85} />
      </mesh>
      <mesh position={[1.9, 4.75, 0]} rotation={[0, 0, -0.55]}>
        <coneGeometry args={[0.55, 1.55, 4]} />
        <meshStandardMaterial color="#23191B" roughness={0.85} />
      </mesh>
      <HangingOilLantern position={[-1.4, 3.45, 1.48]} sec={sec} lit={lit} seed={1.2} />
      <HangingOilLantern position={[1.4, 3.45, 1.48]} sec={sec} lit={lit} seed={2.8} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 1. Forest Slope Stage (Twilight / Purple Shift / Aroma / Mist Veil)
// ---------------------------------------------------------------------------

export const ForestSlopeStage: React.FC<{
  sec: number;
  purpleShift?: number;
  showDistantGlow?: boolean;
  showAromaWisps?: boolean;
  showDistantHouses?: boolean;
  children?: React.ReactNode;
}> = ({
  sec,
  purpleShift = 0,
  showDistantGlow = true,
  showAromaWisps = false,
  showDistantHouses = false,
  children,
}) => {
  const skyTex = useMemo(() => makeTwilightSkyTex(purpleShift), [purpleShift]);
  const groundTex = useMemo(() => makeForestTrailTex(false), []);
  const glowTex = useMemo(() => makeRadialGlowTex("248, 184, 78"), []);
  const beamTex = useMemo(() => makeLightBeamTex("245, 186, 82"), []);

  return (
    <group>
      {/* Distant twilight sky dome backdrop */}
      <NoInkPlane args={[26, 22]} map={skyTex} fog={false} position={[0, 6.2, -16.5]} />

      {/* Wet forest slope floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[22, 28]} />
        <meshStandardMaterial map={groundTex} roughness={0.95} />
      </mesh>

      {/* Wooden weathered trail sign marker */}
      <group position={[-1.55, 0, -0.6]} rotation={[0, 0.25, 0.04]}>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 1.7, 6]} />
          <meshStandardMaterial color="#3B2B22" roughness={0.9} />
        </mesh>
        <mesh position={[0.28, 1.42, 0]} rotation={[0, 0, -0.05]}>
          <boxGeometry args={[0.85, 0.24, 0.06]} />
          <meshStandardMaterial color="#4C382B" roughness={0.85} />
        </mesh>
      </group>

      {/* Layered Sumatra trees flanking the misty path */}
      <ForestTree position={[-3.3, 0, -1.6]} scale={1.15} />
      <ForestTree position={[3.2, 0, -2.0]} scale={1.2} />
      <ForestTree position={[-2.6, 0, -5.2]} scale={1.35} />
      <ForestTree position={[2.8, 0, -5.8]} scale={1.3} />
      <ForestTree position={[-4.8, 0, -8.8]} scale={1.55} />
      <ForestTree position={[4.5, 0, -9.2]} scale={1.5} />
      <ForestTree position={[-1.6, 0, -10.8]} scale={1.25} />
      <ForestTree position={[1.9, 0, -11.4]} scale={1.28} />

      {/* Distant hidden stilt house rooftops glimpsed behind parted mist */}
      {showDistantHouses ? (
        <group position={[0, 0.2, -11.2]}>
          <StiltHouse3D position={[-2.4, 0, -1.2]} rotationY={0.28} scale={0.78} sec={sec} lit={0.92} />
          <StiltHouse3D position={[2.2, 0, -1.5]} rotationY={-0.3} scale={0.82} sec={sec} lit={0.96} />
        </group>
      ) : null}

      {/* Beckoning distant lantern aura */}
      {showDistantGlow ? (
        <NoInkPlane
          args={[6.8, 5.4]}
          map={glowTex}
          additive
          depthWrite={false}
          fog={false}
          opacity={0.44 + 0.08 * Math.sin(sec * 2.5)}
          position={[0.2, 2.3, -10.2]}
        />
      ) : null}

      {/* Warm golden samba dewa aroma light shafts drifting through trees */}
      {showAromaWisps ? (
        <group>
          <NoInkPlane
            args={[2.4, 6.2]}
            map={beamTex}
            additive
            depthWrite={false}
            opacity={0.46}
            position={[0.4 + Math.sin(sec * 0.9) * 0.3, 2.4, -3.4]}
            rotation={[0, 0, 0.26]}
          />
          <NoInkPlane
            args={[2.0, 5.6]}
            map={beamTex}
            additive
            depthWrite={false}
            opacity={0.36}
            position={[-0.7 + Math.cos(sec * 0.8) * 0.28, 2.2, -4.6]}
            rotation={[0, 0, -0.22]}
          />
        </group>
      ) : null}

      <DriftingMistLayers sec={sec} rgb={purpleShift > 0.5 ? "142, 98, 178" : "118, 102, 152"} density={0.62} />
      <FloatingEmbers sec={sec} color={showAromaWisps ? "#F8C868" : "#B59CE8"} opacity={showAromaWisps ? 0.58 : 0.35} />
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 2. Wooden Bridge & Lantern Stilt-House Village Gate (Part 1 S14–S16 & Part 2 S09)
// ---------------------------------------------------------------------------

export const WoodenBridgeGateStage: React.FC<{
  sec: number;
  lanternLit?: number;
  fogSurge?: number;
  children?: React.ReactNode;
}> = ({ sec, lanternLit = 1.0, fogSurge = 0.0, children }) => {
  const skyTex = useMemo(() => makeTwilightSkyTex(fogSurge > 0.3 ? 1 : 0), [fogSurge > 0.3]);
  const plankTex = useMemo(() => makeWoodPlankTex(lanternLit > 0.4), [lanternLit > 0.4]);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 198, 92"), []);

  return (
    <group>
      <NoInkPlane args={[26, 22]} map={skyTex} fog={false} position={[0, 6.2, -16.5]} />

      {/* Perspective wooden plank bridge over foggy ravine */}
      <mesh position={[0, 0.02, -3.5]}>
        <boxGeometry args={[2.5, 0.18, 13.5]} />
        <meshStandardMaterial map={plankTex} roughness={0.85} />
      </mesh>
      {/* Bridge posts, rope rails, & swinging oil lanterns */}
      {[-1.5, -4.2, -7.0].map((bz, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[-1.25, 0.85, bz]}>
            <cylinderGeometry args={[0.08, 0.1, 1.7, 6]} />
            <meshStandardMaterial color="#382419" roughness={0.9} />
          </mesh>
          <mesh position={[1.25, 0.85, bz]}>
            <cylinderGeometry args={[0.08, 0.1, 1.7, 6]} />
            <meshStandardMaterial color="#382419" roughness={0.9} />
          </mesh>
          <HangingOilLantern position={[-1.25, 1.95, bz]} sec={sec} lit={lanternLit} seed={idx + 1} />
          <HangingOilLantern position={[1.25, 1.95, bz]} sec={sec} lit={lanternLit} seed={idx + 4} />
        </React.Fragment>
      ))}
      {/* Horizontal rope rails */}
      <mesh position={[-1.25, 1.15, -3.5]}>
        <boxGeometry args={[0.06, 0.06, 13.0]} />
        <meshStandardMaterial color="#6D5338" roughness={0.9} />
      </mesh>
      <mesh position={[1.25, 1.15, -3.5]}>
        <boxGeometry args={[0.06, 0.06, 13.0]} />
        <meshStandardMaterial color="#6D5338" roughness={0.9} />
      </mesh>

      {/* Traditional Village Gate Arch & Stilt Houses beyond bridge */}
      <group position={[0, 0, -9.2]}>
        <mesh position={[-1.85, 2.3, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 4.6, 8]} />
          <meshStandardMaterial color="#332016" roughness={0.85} />
        </mesh>
        <mesh position={[1.85, 2.3, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 4.6, 8]} />
          <meshStandardMaterial color="#332016" roughness={0.85} />
        </mesh>
        <mesh position={[0, 4.45, 0]}>
          <boxGeometry args={[4.8, 0.45, 0.5]} />
          <meshStandardMaterial color="#4A2F1D" roughness={0.8} />
        </mesh>
        <StiltHouse3D position={[-3.1, 0, -2.6]} rotationY={0.22} scale={1.0} sec={sec} lit={lanternLit} />
        <StiltHouse3D position={[3.0, 0, -2.4]} rotationY={-0.25} scale={1.05} sec={sec} lit={lanternLit} />
        <StiltHouse3D position={[0.0, 0.3, -5.6]} rotationY={0} scale={1.15} sec={sec} lit={lanternLit} />
      </group>

      {lanternLit > 0.2 ? (
        <NoInkPlane
          args={[8.5, 6.2]}
          map={glowTex}
          additive
          depthWrite={false}
          fog={false}
          opacity={0.45 * lanternLit}
          position={[0, 2.8, -10.0]}
        />
      ) : null}

      <ForestTree position={[-4.5, -0.5, -2.8]} scale={1.3} />
      <ForestTree position={[4.6, -0.5, -3.4]} scale={1.35} />
      <DriftingMistLayers
        sec={sec}
        rgb={fogSurge > 0.3 ? "132, 118, 168" : "138, 112, 142"}
        density={0.55 + fogSurge * 0.4}
      />
      <FloatingEmbers sec={sec} color="#F8C66A" opacity={0.48 * Math.max(0.25, lanternLit)} />
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 3. Elevated Wooden Serambi Porch Stage (Part 1 S17–S20 & Part 2 S01–S08)
// ---------------------------------------------------------------------------

export const StiltHousePorchStage: React.FC<{
  sec: number;
  lanternLit?: number;
  crimsonTension?: boolean;
  showTalamTable?: boolean;
  children?: React.ReactNode;
}> = ({ sec, lanternLit = 1.0, crimsonTension = false, showTalamTable = true, children }) => {
  const plankTex = useMemo(() => makeWoodPlankTex(true), []);
  const wallTex = useMemo(() => makeWovenBambooWallTex(), []);
  const matTex = useMemo(() => makePandanMatTex(), []);
  const beamTex = useMemo(
    () => makeLightBeamTex(crimsonTension ? "240, 128, 86" : "248, 198, 98"),
    [crimsonTension],
  );

  return (
    <group>
      {/* Timber plank porch floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={plankTex} roughness={0.88} />
      </mesh>

      {/* Woven pandan mat centered on serambi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -0.2]}>
        <planeGeometry args={[4.4, 3.8]} />
        <meshStandardMaterial map={matTex} roughness={0.9} />
      </mesh>

      {/* Back woven bamboo / carved timber wall of Rumah Panggung */}
      <mesh position={[0, 2.8, -2.9]}>
        <planeGeometry args={[10.5, 5.8]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>
      {/* Carved timber veranda columns */}
      {[-3.2, -1.6, 1.6, 3.2].map((px, i) => (
        <mesh key={i} position={[px, 2.5, -2.65]}>
          <cylinderGeometry args={[0.14, 0.16, 5.2, 8]} />
          <meshStandardMaterial color="#2C1D14" roughness={0.82} />
        </mesh>
      ))}
      {/* Carved balustrade railing on side */}
      <mesh position={[-3.2, 0.85, 0.4]}>
        <boxGeometry args={[0.18, 0.9, 6.2]} />
        <meshStandardMaterial color="#3A2619" roughness={0.85} />
      </mesh>
      <mesh position={[3.2, 0.85, 0.4]}>
        <boxGeometry args={[0.18, 0.9, 6.2]} />
        <meshStandardMaterial color="#3A2619" roughness={0.85} />
      </mesh>

      {/* Low wooden porch table + brass talam tray */}
      {showTalamTable ? (
        <group position={[0, 0, 0.15]}>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[1.38, 0.10, 0.92]} />
            <meshStandardMaterial color="#3B2518" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.42, 0.38, 0.05, 18]} />
            <meshStandardMaterial color="#D8A644" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <coneGeometry args={[0.22, 0.24, 14]} />
            <meshStandardMaterial color="#E5BE5C" roughness={0.8} />
          </mesh>
        </group>
      ) : null}

      {/* Hanging oil lanterns & warm volumetric shafts */}
      <HangingOilLantern position={[-1.4, 3.65, -1.2]} sec={sec} lit={lanternLit} seed={0.8} />
      <HangingOilLantern position={[1.4, 3.65, -1.2]} sec={sec} lit={lanternLit} seed={2.3} />
      {lanternLit > 0.2 ? (
        <NoInkPlane
          args={[3.6, 5.4]}
          map={beamTex}
          additive
          depthWrite={false}
          opacity={0.36 * lanternLit}
          position={[0, 2.3, -1.1]}
          rotation={[0, 0, 0.12]}
        />
      ) : null}

      <FloatingEmbers
        sec={sec}
        color={crimsonTension ? "#FF9278" : "#F8C868"}
        opacity={0.44 * Math.max(0.25, lanternLit)}
        area={[4.8, 3.6, 3.6]}
        center={[0, 1.8, -0.4]}
      />
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 4. Forest Border Torch & Brass Talam Rescue Stage (Part 2 S12–S13)
// ---------------------------------------------------------------------------

export const ForestBorderTorchStage: React.FC<{
  sec: number;
  shatterMist?: boolean;
  children?: React.ReactNode;
}> = ({ sec, shatterMist = false, children }) => {
  const skyTex = useMemo(() => makeTwilightSkyTex(0), []);
  const groundTex = useMemo(() => makeForestTrailTex(false), []);
  const ringTex = useMemo(() => makeAcousticRingTex("#F8CC6C"), []);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 194, 88"), []);

  return (
    <group>
      <NoInkPlane args={[26, 22]} map={skyTex} fog={false} position={[0, 6.2, -16.5]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[22, 26]} />
        <meshStandardMaterial map={groundTex} roughness={0.95} />
      </mesh>
      <ForestTree position={[-3.4, 0, -2.5]} scale={1.25} />
      <ForestTree position={[3.4, 0, -2.8]} scale={1.25} />
      <ForestTree position={[-2.2, 0, -6.5]} scale={1.4} />
      <ForestTree position={[2.4, 0, -6.8]} scale={1.4} />

      {/* Expanding golden acoustic sound-wave rings shattering the purple fog */}
      {[0, 1, 2].map((idx) => {
        const prog = (sec * 0.85 + idx * 0.33) % 1;
        const size = 1.6 + prog * (shatterMist ? 8.5 : 5.2);
        return (
          <NoInkPlane
            key={idx}
            args={[size, size]}
            map={ringTex}
            additive
            depthWrite={false}
            fog={false}
            opacity={(1 - prog) * (shatterMist ? 0.82 : 0.58)}
            position={[0, 1.85, -1.8 - idx * 0.6]}
          />
        );
      })}

      <NoInkPlane
        args={[6.2, 5.0]}
        map={glowTex}
        additive
        depthWrite={false}
        opacity={0.42 + 0.1 * Math.sin(sec * 6.5)}
        position={[0, 2.0, -2.2]}
      />
      <DriftingMistLayers sec={sec} rgb="126, 102, 160" density={shatterMist ? 0.32 : 0.52} />
      <FloatingEmbers sec={sec} color="#FFD27A" opacity={0.62} />
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 5. Cold Morning Ravine & Weathered Village Road (Part 2 S14–S17)
// ---------------------------------------------------------------------------

export const ColdMorningStage: React.FC<{
  sec: number;
  withVillageHouses?: boolean;
  children?: React.ReactNode;
}> = ({ sec, withVillageHouses = false, children }) => {
  const skyTex = useMemo(() => makeColdMorningSkyTex(), []);
  const groundTex = useMemo(() => makeForestTrailTex(true), []);
  const wallTex = useMemo(() => makeWovenBambooWallTex(), []);
  const beamTex = useMemo(() => makeLightBeamTex("204, 232, 252"), []);

  return (
    <group>
      <NoInkPlane args={[26, 22]} map={skyTex} fog={false} position={[0, 6.2, -16.5]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[24, 28]} />
        <meshStandardMaterial map={groundTex} roughness={0.92} />
      </mesh>

      <ForestTree position={[-3.6, 0, -2.2]} scale={1.25} morning />
      <ForestTree position={[3.5, 0, -2.6]} scale={1.3} morning />
      <ForestTree position={[-2.9, 0, -7.2]} scale={1.45} morning />
      <ForestTree position={[3.1, 0, -7.6]} scale={1.45} morning />

      {withVillageHouses ? (
        <group>
          {/* Weathered daylight Sumatra village wooden houses flanking morning lane */}
          <mesh position={[-3.4, 1.8, -5.0]} rotation={[0, 0.25, 0]}>
            <boxGeometry args={[2.8, 3.2, 2.6]} />
            <meshStandardMaterial map={wallTex} color="#9EA9B2" roughness={0.9} />
          </mesh>
          <mesh position={[-3.4, 3.9, -5.0]} rotation={[0, 0.25, 0]}>
            <coneGeometry args={[2.4, 1.3, 4]} />
            <meshStandardMaterial color="#4D545E" roughness={0.85} />
          </mesh>
          <mesh position={[3.4, 1.8, -5.4]} rotation={[0, -0.25, 0]}>
            <boxGeometry args={[2.8, 3.2, 2.6]} />
            <meshStandardMaterial map={wallTex} color="#9BA6AF" roughness={0.9} />
          </mesh>
          <mesh position={[3.4, 3.9, -5.4]} rotation={[0, -0.25, 0]}>
            <coneGeometry args={[2.4, 1.3, 4]} />
            <meshStandardMaterial color="#4D545E" roughness={0.85} />
          </mesh>
        </group>
      ) : null}

      <NoInkPlane
        args={[4.2, 7.0]}
        map={beamTex}
        additive
        depthWrite={false}
        opacity={0.34}
        position={[0.8, 3.1, -4.2]}
        rotation={[0, 0, -0.22]}
      />
      <DriftingMistLayers sec={sec} rgb="190, 214, 232" density={0.42} />
      <FloatingEmbers sec={sec} color="#D8EEFF" opacity={0.35} />
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// 6. Editorial Insert Stage (clean crisp floating 2D canvas card over moody backdrop)
// ---------------------------------------------------------------------------

export const EditorialCardStage: React.FC<{
  cardTex: THREE.Texture;
  sec: number;
  accentColor?: string;
}> = ({ cardTex, sec, accentColor = "#F5C26B" }) => {
  const glowTex = useMemo(() => makeRadialGlowTex("245, 194, 108"), []);
  return (
    <group>
      <NoInkPlane
        args={[2.4, 2.4]}
        map={glowTex}
        color={accentColor}
        additive
        depthWrite={false}
        opacity={0.28 + 0.06 * Math.sin(sec * 2.4)}
        position={[0, 1.88, -0.45]}
      />
      <NoInkPlane
        args={[1.12, 1.12]}
        map={cardTex}
        fog={false}
        position={[0, 1.88, 0]}
        renderOrder={5}
      />
      <FloatingEmbers
        sec={sec}
        count={18}
        color={accentColor}
        opacity={0.40}
        area={[1.8, 2.6, 1.4]}
        center={[0, 1.82, 0.35]}
      />
    </group>
  );
};
