/**
 * Reusable 3D Moody Editorial Stages & NOINK Billboard Helpers
 * Series: "Siaran Pukul 01.12" (batch_20261207_siaran_0112)
 *
 * Every stage enforces:
 * - 3 explicit depth planes (FG Z-sandwich / MG NOINK hero + shadow / BG architecture & fog)
 * - Diagonal / linear vertical perspective floor cues for 9:16 depth
 * - Lifted slate-indigo shadows (never flat crushed #000000 void frames)
 * - Crisp NOINK assignment on 2D character sprites, evidence inserts & light beams
 * - Zero Math.random() per frame; GPU-light geometry for RX 570 4 GB
 */
import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { NOINK, hash2 } from "../../../lib/editorial25d";
import {
  makeAcousticWallTex,
  makeArchiveWallTex,
  makeCorridorTileTex,
  makeHilltopVistaTex,
  makeLightBeamTex,
  makeOnAirSignTex,
  makeRadialGlowTex,
  makeStationCorridorWallTex,
  makeStationDoorTex,
  makeWoodPlankTex,
} from "./textures";

/** Attach to any mesh/plane that must bypass InkPass world silhouette outlines. */
export const NoInkPlane: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  args: [number, number];
  map: THREE.Texture;
  transparent?: boolean;
  opacity?: number;
  additive?: boolean;
  depthWrite?: boolean;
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
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
        toneMapped={false}
      />
    </mesh>
  );
};

/** Subtle deterministic floating dust motes (keeps stillness atmospheric, never static). */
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
  color = "#F5D9A6",
  opacity = 0.28,
  area = [3.6, 3.4, 4.5],
  center = [0, 1.8, 0.2],
}) => {
  const glow = useMemo(() => makeRadialGlowTex("255, 224, 172"), []);
  const items = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      x0: (hash2(i, 1.3) - 0.5) * area[0],
      y0: (hash2(i, 2.7) - 0.5) * area[1],
      z0: (hash2(i, 4.1) - 0.5) * area[2],
      r: 0.028 + hash2(i, 5.9) * 0.042,
      sp: 0.25 + hash2(i, 7.3) * 0.45,
      ph: hash2(i, 8.8) * Math.PI * 2,
    }));
  }, [count, area[0], area[1], area[2]]);

  return (
    <group position={center}>
      {items.map((m, i) => (
        <NoInkPlane
          key={i}
          args={[m.r, m.r]}
          map={glow}
          color={color}
          opacity={opacity * (0.65 + 0.35 * Math.sin(sec * 1.4 + m.ph))}
          additive
          depthWrite={false}
          position={[
            m.x0 + Math.sin(sec * m.sp + m.ph) * 0.14,
            m.y0 + Math.cos(sec * m.sp * 0.7 + m.ph) * 0.18,
            m.z0,
          ]}
        />
      ))}
    </group>
  );
};

/**
 * Shared 3D Broadcast Studio Stage ("STUDIO 1 — PUNCAK BUKIT")
 * Features: acoustic walls, tall foggy hilltop pine window with blinking red transmitter beacon,
 *           illuminated ON AIR lightbox, broadcast desk with animated VU meter, ceramic mug
 *           (intact or shattered), hanging foreground boom microphone (Z-sandwich), amber lamp cone.
 */
export const RadioStudioStage: React.FC<{
  sec: number;
  onAirLit: boolean;
  vuTex: THREE.Texture;
  mugState?: "intact" | "falling" | "shattered" | "absent";
  mugFallT?: number;
  lampBrightness?: number;
  characterTex?: THREE.Texture;
  characterPos?: [number, number, number];
  characterScale?: [number, number];
  showGlassForeground?: boolean;
  glassFogOpacity?: number;
  handPoundTex?: THREE.Texture;
}> = ({
  sec,
  onAirLit,
  vuTex,
  mugState = "intact",
  mugFallT = 0,
  lampBrightness = 1,
  characterTex,
  characterPos = [0, 1.65, -0.55],
  characterScale = [1.85, 3.08],
  showGlassForeground = false,
  glassFogOpacity = 0.0,
  handPoundTex,
}) => {
  const res = useMemo(
    () => ({
      wall: makeAcousticWallTex(2),
      floor: makeWoodPlankTex(4, 5),
      vista: makeHilltopVistaTex(),
      onAirOn: makeOnAirSignTex(true),
      onAirOff: makeOnAirSignTex(false),
      beamAmber: makeLightBeamTex("245, 182, 102"),
      beamRed: makeLightBeamTex("255, 72, 88"),
      redGlow: makeRadialGlowTex("255, 68, 82"),
      amberGlow: makeRadialGlowTex("255, 200, 120"),
      mistGlow: makeRadialGlowTex("188, 218, 240"),
    }),
    [],
  );

  // Blinking red radio tower beacon outside window (every 1.8 s smooth pulse, zero harsh strobe)
  const beaconPulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(sec * 3.5), 3);

  return (
    <group>
      {/* Floor & Ceiling */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 10]} />
        <meshToonMaterial map={res.floor} color="#9A8B7C" />
      </mesh>
      <mesh position={[0, 4.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 10]} />
        <meshToonMaterial color="#111826" />
      </mesh>

      {/* Side acoustic walls framing vertical 9:16 space */}
      <mesh position={[-2.9, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10, 4.4]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[2.9, 2.2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[10, 4.4]} />
        <meshToonMaterial map={res.wall} />
      </mesh>

      {/* Back wall pillars framing tall panoramic hilltop pine window */}
      <mesh position={[-2.15, 2.2, -3.1]}>
        <boxGeometry args={[1.6, 4.4, 0.3]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[2.15, 2.2, -3.1]}>
        <boxGeometry args={[1.6, 4.4, 0.3]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[0, 0.55, -3.1]}>
        <boxGeometry args={[2.8, 1.1, 0.3]} />
        <meshToonMaterial color="#17202F" />
      </mesh>
      <mesh position={[0, 3.92, -3.1]}>
        <boxGeometry args={[2.8, 0.96, 0.3]} />
        <meshToonMaterial color="#151D2B" />
      </mesh>

      {/* Tall night hilltop vista + blinking crimson transmitter beacon */}
      <NoInkPlane args={[3.0, 3.6]} map={res.vista} position={[0, 2.3, -3.45]} transparent={false} />
      <NoInkPlane
        args={[0.58, 0.58]}
        map={res.redGlow}
        position={[-0.51, 3.56, -3.38]}
        opacity={beaconPulse}
        additive
        depthWrite={false}
      />
      {/* Side window frame mullions only (keep center pane clear behind character faces!) */}
      <mesh position={[-1.32, 2.3, -3.05]}>
        <boxGeometry args={[0.1, 2.6, 0.14]} />
        <meshToonMaterial color="#101622" />
      </mesh>
      <mesh position={[1.32, 2.3, -3.05]}>
        <boxGeometry args={[0.1, 2.6, 0.14]} />
        <meshToonMaterial color="#101622" />
      </mesh>
      <mesh position={[0, 3.22, -3.05]}>
        <boxGeometry args={[2.75, 0.08, 0.14]} />
        <meshToonMaterial color="#101622" />
      </mesh>

      {/* Overhead glowing ON AIR sign box */}
      <mesh position={[0, 3.68, -2.86]}>
        <boxGeometry args={[1.38, 0.44, 0.22]} />
        <meshToonMaterial color="#121620" />
      </mesh>
      <NoInkPlane
        args={[1.32, 0.4]}
        map={onAirLit ? res.onAirOn : res.onAirOff}
        position={[0, 3.68, -2.74]}
        transparent={false}
      />
      {onAirLit && (
        <>
          <NoInkPlane
            args={[2.7, 1.6]}
            map={res.redGlow}
            position={[0, 3.65, -2.7]}
            opacity={0.42 + 0.08 * Math.sin(sec * 2.8)}
            additive
            depthWrite={false}
          />
          <NoInkPlane
            args={[3.2, 4.1]}
            map={res.beamRed}
            position={[0, 1.8, -1.9]}
            opacity={0.28}
            additive
            depthWrite={false}
          />
        </>
      )}

      {/* Overhead practical amber pendant lamp & soft feathered light shaft (behind character plane) */}
      <mesh position={[0.72, 3.85, -0.9]}>
        <cylinderGeometry args={[0.025, 0.025, 1.1, 8]} />
        <meshToonMaterial color="#141821" />
      </mesh>
      <mesh position={[0.72, 3.32, -0.9]}>
        <coneGeometry args={[0.3, 0.2, 12]} />
        <meshToonMaterial color="#252C38" />
      </mesh>
      <NoInkPlane
        args={[2.8, 3.4]}
        map={res.beamAmber}
        position={[0.52, 1.72, -1.05]}
        rotation={[0, 0, -0.08]}
        opacity={0.55 * lampBrightness}
        additive
        depthWrite={false}
      />

      {/* Midground hero character billboard (Galih or Rendra) — NOINK layer */}
      {characterTex && (
        <NoInkPlane
          args={characterScale}
          map={characterTex}
          position={characterPos}
          depthWrite={false}
        />
      )}

      {/* Broadcast Desk & Slanted Analog VU Mixer Console */}
      <mesh position={[0, 0.52, 0.42]}>
        <boxGeometry args={[3.4, 1.04, 1.15]} />
        <meshToonMaterial color="#2B211C" />
      </mesh>
      <mesh position={[0, 1.06, 0.42]}>
        <boxGeometry args={[3.55, 0.08, 1.24]} />
        <meshToonMaterial color="#46362B" />
      </mesh>
      {/* Mixer body + live animated VU plane */}
      <mesh position={[0.08, 1.21, 0.48]} rotation={[0.34, 0, 0]}>
        <boxGeometry args={[1.42, 0.22, 0.72]} />
        <meshToonMaterial color="#1A202B" />
      </mesh>
      <NoInkPlane
        args={[1.34, 0.64]}
        map={vuTex}
        position={[0.08, 1.33, 0.52]}
        rotation={[-Math.PI / 2 + 0.34, 0, 0]}
        transparent={false}
      />

      {/* Ceramic coffee mug on LEFT side of desk (key continuity prop!) */}
      {mugState === "intact" && (
        <group position={[-0.95, 1.19, 0.46]}>
          <mesh>
            <cylinderGeometry args={[0.085, 0.075, 0.19, 12]} />
            <meshToonMaterial color="#E6DCC8" />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.072, 0.072, 0.02, 12]} />
            <meshToonMaterial color="#2C1B12" />
          </mesh>
        </group>
      )}
      {mugState === "falling" && (
        <group
          position={[
            -0.95 - mugFallT * 0.48,
            1.19 - mugFallT * mugFallT * 0.92,
            0.46 + mugFallT * 0.14,
          ]}
          rotation={[0, 0, mugFallT * 2.4]}
        >
          <mesh>
            <cylinderGeometry args={[0.085, 0.075, 0.19, 12]} />
            <meshToonMaterial color="#E6DCC8" />
          </mesh>
        </group>
      )}
      {mugState === "shattered" && (
        <group position={[-1.08, 0.04, 0.95]}>
          {/* Dark spilled coffee puddle */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 16]} />
            <meshToonMaterial color="#24150D" />
          </mesh>
          {/* Ceramic shards */}
          {[[-0.14, 0.08, 0.4], [0.16, -0.05, 1.2], [0.02, 0.18, 2.1], [-0.22, -0.14, 0.9]].map(
            ([sx, sz, rot], k) => (
              <mesh key={k} position={[sx, 0.025, sz]} rotation={[0.3, rot, 0.2]}>
                <boxGeometry args={[0.11, 0.03, 0.09]} />
                <meshToonMaterial color="#E6DCC8" />
              </mesh>
            ),
          )}
        </group>
      )}

      {/* Desk phone & answering machine on right edge of console */}
      <mesh position={[1.05, 1.18, 0.46]}>
        <boxGeometry args={[0.42, 0.16, 0.34]} />
        <meshToonMaterial color="#1F2734" />
      </mesh>
      <NoInkPlane
        args={[0.28, 0.28]}
        map={res.redGlow}
        position={[1.15, 1.28, 0.56]}
        opacity={0.45 + 0.45 * Math.sin(sec * 5.2)}
        additive
        depthWrite={false}
      />

      {/* Foreground Z-sandwich: suspended broadcast microphone boom arm */}
      <group position={[0.72, 1.65, 1.25]}>
        <mesh position={[0.55, 0.52, 0]} rotation={[0, 0, 0.72]}>
          <boxGeometry args={[1.6, 0.05, 0.05]} />
          <meshToonMaterial color="#141922" />
        </mesh>
        <mesh position={[-0.08, -0.02, 0]} rotation={[0, 0, -0.35]}>
          <cylinderGeometry args={[0.08, 0.075, 0.28, 12]} />
          <meshToonMaterial color="#222935" />
        </mesh>
        <mesh position={[-0.18, -0.06, 0.06]} rotation={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.02, 14]} />
          <meshToonMaterial color="#12161F" />
        </mesh>
      </group>

      {/* Optional foreground fogged studio glass partition (Part 6 finale!) */}
      {showGlassForeground && (
        <group position={[0, 2.0, 2.05]}>
          <mesh position={[-1.42, 0, 0]}>
            <boxGeometry args={[0.24, 4.2, 0.18]} />
            <meshToonMaterial color="#101520" />
          </mesh>
          <mesh position={[1.42, 0, 0]}>
            <boxGeometry args={[0.24, 4.2, 0.18]} />
            <meshToonMaterial color="#101520" />
          </mesh>
          <mesh position={[0, -1.25, 0]}>
            <boxGeometry args={[3.0, 0.22, 0.18]} />
            <meshToonMaterial color="#101520" />
          </mesh>
          {glassFogOpacity > 0.01 && (
            <NoInkPlane
              args={[3.2, 3.2]}
              map={res.mistGlow}
              position={[0.05, 0.05, 0.02]}
              opacity={glassFogOpacity}
              depthWrite={false}
            />
          )}
          {handPoundTex && (
            <NoInkPlane
              args={[0.88, 1.12]}
              map={handPoundTex}
              position={[-0.36, -0.02, 0.06]}
              depthWrite={false}
            />
          )}
        </group>
      )}

      <FloatingDustMotes sec={sec} count={20} color={onAirLit ? "#FFA5AD" : "#F5D9A6"} opacity={0.25} />
    </group>
  );
};

/**
 * Shared 3D Radio Station Corridor Stage (9:16 diagonal checkerboard terrazzo depth!)
 * Used across Parts 1, 2, 5, and 6 for seamless serial spatial continuity.
 */
export const CorridorStage: React.FC<{
  sec: number;
  endDoor: "archive" | "studio";
  onAirLit?: boolean;
  neonBrightness?: number;
  condensation?: number;
  characterTex?: THREE.Texture;
  characterPos?: [number, number, number];
  characterScale?: [number, number];
  flashlightOn?: boolean;
}> = ({
  sec,
  endDoor,
  onAirLit = false,
  neonBrightness = 1,
  condensation = 0,
  characterTex,
  characterPos = [0, 1.18, 0.6],
  characterScale = [1.45, 2.42],
  flashlightOn = false,
}) => {
  const res = useMemo(
    () => ({
      floor: makeCorridorTileTex(2.2, 12),
      wall: makeStationCorridorWallTex(4),
      onAirOn: makeOnAirSignTex(true),
      onAirOff: makeOnAirSignTex(false),
      doorArchive: makeStationDoorTex({
        title: "RUANG ARSIP",
        subtitle: "EXT 02",
        windowGlow: "#112233",
        condensation: 0,
      }),
      doorStudio: makeStationDoorTex({
        title: "STUDIO 1",
        subtitle: "SIARAN DINI HARI",
        windowGlow: "#3A161D",
      }),
      cyanGlow: makeRadialGlowTex("166, 224, 248"),
      redGlow: makeRadialGlowTex("255, 68, 84"),
      beamCool: makeLightBeamTex("162, 212, 245"),
      beamWarm: makeLightBeamTex("255, 224, 152"),
      mistGlow: makeRadialGlowTex("212, 236, 250"),
    }),
    [],
  );

  const b = Math.max(0.22, neonBrightness); // Never drop to 0 pure black void!

  return (
    <group>
      {/* Diagonal terrazzo perspective floor */}
      <mesh position={[0, 0, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 18]} />
        <meshToonMaterial map={res.floor} color="#9BB2CC" />
      </mesh>
      {/* Ceiling */}
      <mesh position={[0, 3.9, -2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 18]} />
        <meshToonMaterial color="#121A28" />
      </mesh>
      {/* Left & Right corridor walls */}
      <mesh position={[-1.7, 1.95, -2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[18, 3.9]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[1.7, 1.95, -2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[18, 3.9]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, 1.95, -8.2]}>
        <planeGeometry args={[3.4, 3.9]} />
        <meshToonMaterial color="#182233" />
      </mesh>

      {/* Ceiling fluorescent light tubes + soft downward shafts */}
      {[-0.4, -3.4, -6.4].map((z, idx) => (
        <group key={idx} position={[0, 3.78, z]}>
          <mesh>
            <boxGeometry args={[1.3, 0.08, 0.18]} />
            <meshBasicMaterial color={b > 0.5 ? "#CBEBFA" : "#3A4F66"} toneMapped={false} />
          </mesh>
          <NoInkPlane
            args={[2.2, 3.2]}
            map={res.beamCool}
            position={[0, -1.65, 0]}
            opacity={0.26 * b}
            additive
            depthWrite={false}
          />
        </group>
      ))}

      {/* Wall-mounted corridor monitor speaker */}
      <mesh position={[-1.58, 2.82, -4.6]}>
        <boxGeometry args={[0.16, 0.42, 0.34]} />
        <meshToonMaterial color="#253040" />
      </mesh>

      {/* End door (RUANG ARSIP · EXT 02 or STUDIO 1) */}
      <mesh position={[0, 1.38, -8.08]}>
        <boxGeometry args={[1.56, 2.76, 0.14]} />
        <meshToonMaterial color="#0F141E" />
      </mesh>
      <NoInkPlane
        args={[1.42, 2.66]}
        map={endDoor === "archive" ? res.doorArchive : res.doorStudio}
        position={[0, 1.38, -7.99]}
        transparent={false}
      />

      {/* Animated breath condensation mist directly on RUANG ARSIP glass pane */}
      {endDoor === "archive" && condensation > 0.01 && (
        <NoInkPlane
          args={[0.92, 0.92]}
          map={res.mistGlow}
          position={[0.02, 2.02, -7.95]}
          opacity={Math.min(0.85, condensation * 0.85)}
          depthWrite={false}
        />
      )}

      {/* Glowing ON AIR sign above STUDIO 1 door */}
      {endDoor === "studio" && (
        <group position={[0, 3.08, -7.96]}>
          <mesh>
            <boxGeometry args={[1.28, 0.4, 0.2]} />
            <meshToonMaterial color="#11151F" />
          </mesh>
          <NoInkPlane
            args={[1.22, 0.36]}
            map={onAirLit ? res.onAirOn : res.onAirOff}
            position={[0, 0, 0.11]}
            transparent={false}
          />
          {onAirLit && (
            <NoInkPlane
              args={[3.2, 2.4]}
              map={res.redGlow}
              position={[0, -0.1, 0.16]}
              opacity={0.62 + 0.12 * Math.sin(sec * 3.1)}
              additive
              depthWrite={false}
            />
          )}
        </group>
      )}

      {/* Foreground Z-sandwich door jamb pillars */}
      <mesh position={[-1.58, 1.95, 3.6]}>
        <boxGeometry args={[0.32, 3.9, 0.35]} />
        <meshToonMaterial color="#0D131E" />
      </mesh>
      <mesh position={[1.58, 1.95, 3.6]}>
        <boxGeometry args={[0.32, 3.9, 0.35]} />
        <meshToonMaterial color="#0D131E" />
      </mesh>

      {/* Midground character silhouette + grounded shadow */}
      {characterTex && (
        <group position={characterPos}>
          <mesh position={[0, -characterScale[1] / 2 + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 16]} />
            <meshBasicMaterial color="#070A12" transparent opacity={0.55} />
          </mesh>
          <NoInkPlane args={characterScale} map={characterTex} depthWrite={false} />
          {flashlightOn && (
            <NoInkPlane
              args={[2.1, 4.2]}
              map={res.beamWarm}
              position={[0.42, 0.25, -2.2]}
              rotation={[-Math.PI / 2 + 0.08, 0, -0.05]}
              opacity={0.34}
              additive
              depthWrite={false}
            />
          )}
        </group>
      )}

      <FloatingDustMotes sec={sec} count={18} color={onAirLit ? "#FF99A2" : "#B8DCF2"} opacity={0.22} center={[0, 1.9, -2.5]} />
    </group>
  );
};

/**
 * Shared 3D Archive Room Stage ("RUANG ARSIP · EXT 02") — Parts 3 & 4.
 * Windowless concrete room, tall reel-to-reel metal tape racks, wall phone EXT 02 with cut cord
 * leading up to loose ceiling vent grille, open fuse box panel with clean fingerprints.
 */
export const ArchiveRoomStage: React.FC<{
  sec: number;
  focusZone?: "wide" | "fusebox" | "ceiling_vent";
  characterTex?: THREE.Texture;
  characterPos?: [number, number, number];
  characterScale?: [number, number];
}> = ({ sec, focusZone = "wide", characterTex, characterPos = [-0.4, 1.2, 0.8], characterScale = [1.45, 2.42] }) => {
  const res = useMemo(
    () => ({
      wall: makeArchiveWallTex(2),
      floor: makeCorridorTileTex(2, 6),
      warmGlow: makeRadialGlowTex("255, 224, 152"),
      beamWarm: makeLightBeamTex("255, 224, 152"),
      redGlow: makeRadialGlowTex("255, 78, 92"),
    }),
    [],
  );

  const sweepX = Math.sin(sec * 0.95) * 0.45;

  return (
    <group>
      {/* Concrete shell (windowless!) */}
      <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 10]} />
        <meshToonMaterial map={res.floor} color="#68788A" />
      </mesh>
      <mesh position={[0, 4.1, -1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 10]} />
        <meshToonMaterial color="#121A26" />
      </mesh>
      <mesh position={[-2.6, 2.05, -1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10, 4.1]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[2.6, 2.05, -1]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[10, 4.1]} />
        <meshToonMaterial map={res.wall} />
      </mesh>
      <mesh position={[0, 2.05, -4.6]}>
        <planeGeometry args={[5.4, 4.1]} />
        <meshToonMaterial map={res.wall} />
      </mesh>

      {/* Tall metal archive tape racks framing left & right (dramatic vertical perspective) */}
      {[-1.88, 1.88].map((rx, side) => (
        <group key={side} position={[rx, 0, -2.0]}>
          {[-0.45, 0.45].map((dz, p) => (
            <mesh key={p} position={[0, 1.75, dz]}>
              <boxGeometry args={[0.08, 3.5, 0.08]} />
              <meshToonMaterial color="#2B3442" />
            </mesh>
          ))}
          {[0.55, 1.25, 1.95, 2.65, 3.3].map((sy, sIdx) => (
            <group key={sIdx} position={[0, sy, 0]}>
              <mesh>
                <boxGeometry args={[0.85, 0.06, 2.8]} />
                <meshToonMaterial color="#343F50" />
              </mesh>
              {/* Stacked magnetic tape boxes */}
              {[-0.9, -0.3, 0.35, 0.9].map((bz, bIdx) => (
                <mesh key={bIdx} position={[0, 0.24, bz]}>
                  <boxGeometry args={[0.58, 0.4, 0.42]} />
                  <meshToonMaterial
                    color={(sIdx + bIdx + side) % 3 === 0 ? "#4D392E" : (sIdx + bIdx) % 2 === 0 ? "#2E3A4C" : "#44483D"}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}

      {/* Back wall: open steel fuse box panel (Part 3 clue!) */}
      <group position={[0.45, 1.85, -4.46]}>
        <mesh>
          <boxGeometry args={[0.88, 1.18, 0.2]} />
          <meshToonMaterial color="#27313E" />
        </mesh>
        {/* Swung open panel door revealing breakers */}
        <mesh position={[0.54, 0, 0.26]} rotation={[0, -1.05, 0]}>
          <boxGeometry args={[0.84, 1.12, 0.05]} />
          <meshToonMaterial color="#3A4759" />
        </mesh>
        {/* Red indicator LED & breaker toggles */}
        {[-0.22, 0, 0.22].map((by, k) => (
          <mesh key={k} position={[-0.08, by, 0.12]}>
            <boxGeometry args={[0.44, 0.12, 0.08]} />
            <meshToonMaterial color={k === 1 ? "#E53946" : "#151B24"} />
          </mesh>
        ))}
        <NoInkPlane
          args={[0.45, 0.45]}
          map={res.redGlow}
          position={[0.24, 0.38, 0.14]}
          opacity={0.75}
          additive
          depthWrite={false}
        />
      </group>

      {/* EXT 02 Wall Telephone & black cable pulled UP into ceiling ventilation grille! */}
      <group position={[-0.62, 1.72, -4.48]}>
        <mesh>
          <boxGeometry args={[0.36, 0.48, 0.18]} />
          <meshToonMaterial color="#1B222E" />
        </mesh>
        {/* Rerouted vertical cable climbing into ceiling vent */}
        <mesh position={[0.18, 1.2, 0.02]}>
          <cylinderGeometry args={[0.028, 0.028, 2.35, 8]} />
          <meshToonMaterial color="#0B0E14" />
        </mesh>
      </group>

      {/* Loose Ceiling Ventilation Grille (Part 4 cliffhanger & Part 5 entry!) */}
      <group position={[-0.38, 3.92, -3.95]} rotation={[0.12, 0, -0.09]}>
        <mesh>
          <boxGeometry args={[1.38, 0.12, 0.96]} />
          <meshToonMaterial color="#354254" />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[1.18, 0.08, 0.78]} />
          <meshToonMaterial color="#090D14" />
        </mesh>
      </group>

      {/* Small metal chair below vent (Part 5 setup) */}
      <mesh position={[-0.4, 0.42, -3.55]}>
        <boxGeometry args={[0.62, 0.07, 0.62]} />
        <meshToonMaterial color="#3A4556" />
      </mesh>

      {/* Warm sweeping flashlight pool */}
      <NoInkPlane
        args={[2.8, 2.8]}
        map={res.warmGlow}
        position={
          focusZone === "fusebox"
            ? [0.45 + sweepX * 0.25, 1.85, -4.3]
            : focusZone === "ceiling_vent"
              ? [-0.38 + sweepX * 0.2, 3.72, -3.82]
              : [sweepX, 1.8, -4.3]
        }
        opacity={0.58}
        additive
        depthWrite={false}
      />

      {characterTex && <NoInkPlane args={characterScale} map={characterTex} position={characterPos} depthWrite={false} />}
      <FloatingDustMotes sec={sec} count={26} color="#FFE4AC" opacity={0.32} center={[0, 2.1, -1.8]} />
    </group>
  );
};

/**
 * Shared 3D Cramped Attic Crawlspace Stage ("LOTENG PEMANCAR") — Part 5.
 * Slanted wooden rafters, silver air duct pipe, folded blanket, dry coffee cups,
 * parallel EXT 02 desk phone, warm-glowing condenser mic, coin-sized glowing peephole!
 */
export const AtticCrawlspaceStage: React.FC<{ sec: number; focusPeephole?: boolean }> = ({
  sec,
  focusPeephole = false,
}) => {
  const res = useMemo(
    () => ({
      wood: makeWoodPlankTex(4, 6),
      warmGlow: makeRadialGlowTex("255, 212, 130"),
      amberBeam: makeLightBeamTex("255, 196, 112"),
      redGlow: makeRadialGlowTex("255, 76, 88"),
    }),
    [],
  );

  return (
    <group>
      {/* Rough timber floor */}
      <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.5, 9]} />
        <meshToonMaterial map={res.wood} color="#8E7560" />
      </mesh>
      {/* Slanted A-frame rafters framing claustrophobic portrait space */}
      <mesh position={[-1.65, 1.65, -1]} rotation={[0, 0, -0.58]}>
        <boxGeometry args={[0.24, 4.2, 9]} />
        <meshToonMaterial color="#251C16" />
      </mesh>
      <mesh position={[1.65, 1.65, -1]} rotation={[0, 0, 0.58]}>
        <boxGeometry args={[0.24, 4.2, 9]} />
        <meshToonMaterial color="#251C16" />
      </mesh>
      {/* Exposed cross beams */}
      {[-0.5, -2.2, -3.9].map((z, i) => (
        <mesh key={i} position={[0, 2.45, z]}>
          <boxGeometry args={[3.4, 0.24, 0.24]} />
          <meshToonMaterial color="#3A2C21" />
        </mesh>
      ))}
      {/* Back attic wall */}
      <mesh position={[0, 1.6, -5.2]}>
        <planeGeometry args={[5.4, 4.2]} />
        <meshToonMaterial color="#141922" />
      </mesh>

      {/* Large silver ventilation duct pipe along left side */}
      <mesh position={[-1.08, 0.65, -1.8]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 7.2, 14]} />
        <meshToonMaterial color="#4A5769" />
      </mesh>

      {/* Folded dark wool blanket (someone lived here for a year!) */}
      <mesh position={[-0.38, 0.14, -2.5]} rotation={[0, 0.18, 0]}>
        <boxGeometry args={[1.15, 0.26, 0.85]} />
        <meshToonMaterial color="#2D3B4D" />
      </mesh>
      <mesh position={[-0.38, 0.32, -2.75]} rotation={[0, 0.12, 0]}>
        <boxGeometry args={[0.68, 0.14, 0.38]} />
        <meshToonMaterial color="#7C7A72" />
      </mesh>

      {/* Row of dried instant-coffee paper cups */}
      {[0.48, 0.72, 0.94, 0.62].map((cx, i) => (
        <mesh key={i} position={[cx, 0.11, -2.65 + i * 0.26]}>
          <cylinderGeometry args={[0.075, 0.055, 0.2, 10]} />
          <meshToonMaterial color={i % 2 === 0 ? "#D8CEB8" : "#C4B49A"} />
        </mesh>
      ))}

      {/* Parallel EXT 02 telephone + warm-glowing small condenser mic */}
      <mesh position={[0.72, 0.12, -1.25]}>
        <boxGeometry args={[0.42, 0.18, 0.34]} />
        <meshToonMaterial color="#1A222E" />
      </mesh>
      <mesh position={[0.25, 0.16, -0.95]}>
        <cylinderGeometry args={[0.06, 0.06, 0.24, 12]} />
        <meshToonMaterial color="#2A313D" />
      </mesh>
      <NoInkPlane
        args={[0.55, 0.55]}
        map={res.redGlow}
        position={[0.25, 0.26, -0.92]}
        opacity={0.5 + 0.3 * Math.sin(sec * 4)}
        additive
        depthWrite={false}
      />

      {/* Coin-sized glowing peephole looking straight down onto studio desk */}
      <group position={[0.0, 0.03, -0.4]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.22, 20]} />
          <meshBasicMaterial color="#0A0806" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.14, 20]} />
          <meshBasicMaterial color="#FFCA7A" toneMapped={false} />
        </mesh>
        <NoInkPlane
          args={[focusPeephole ? 1.8 : 0.95, focusPeephole ? 2.4 : 1.4]}
          map={res.amberBeam}
          position={[0, 0.8, 0]}
          rotation={[0, 0, Math.PI]}
          opacity={focusPeephole ? 0.58 : 0.36}
          additive
          depthWrite={false}
        />
      </group>

      {/* Flashlight ambient warm sweep */}
      <NoInkPlane
        args={[3.4, 3.0]}
        map={res.warmGlow}
        position={[Math.sin(sec * 0.8) * 0.35, 0.9, -2.0]}
        opacity={0.44}
        additive
        depthWrite={false}
      />
      <FloatingDustMotes sec={sec} count={30} color="#FFE5B0" opacity={0.36} center={[0, 1.0, -1.4]} />
    </group>
  );
};

/**
 * Clean 3D-staged Macro Evidence Card (100% sharp, NOINK, lifted slate background + dust + subtle angle).
 * Guarantees crystal-clear phone readability for clocks, Caller IDs, tape labels, letters & notebooks.
 */
export const EvidenceCardStage: React.FC<{
  sec: number;
  cardTex: THREE.Texture;
  glowRgb?: string;
  tiltY?: number;
  tiltX?: number;
  scale?: [number, number];
}> = ({ sec, cardTex, glowRgb = "245, 185, 102", tiltY = 0.03, tiltX = -0.015, scale = [1.34, 1.34] }) => {
  const glow = useMemo(() => makeRadialGlowTex(glowRgb), [glowRgb]);
  return (
    <group>
      {/* Subtle architectural dark backdrop */}
      <mesh position={[0, 1.6, -2.2]}>
        <planeGeometry args={[10, 12]} />
        <meshToonMaterial color="#162133" />
      </mesh>
      {/* Subtle perspective floor & table edge so macro inserts feel anchored inside 3D world */}
      <mesh position={[0, 0.65, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 6]} />
        <meshToonMaterial color="#1D283A" />
      </mesh>
      {/* Soft rim glow behind plate */}
      <NoInkPlane
        args={[3.6, 3.6]}
        map={glow}
        position={[0, 2.02, -0.45]}
        opacity={0.44 + 0.06 * Math.sin(sec * 2.4)}
        additive
        depthWrite={false}
      />
      {/* Angled framed card sized generously inside 9:16 portrait width & ABOVE lower-middle subtitles */}
      <group
        position={[0, 2.04, 0]}
        rotation={[tiltX + Math.sin(sec * 0.9) * 0.008, tiltY + Math.cos(sec * 0.7) * 0.012, 0]}
      >
        <mesh position={[0, 0, -0.06]}>
          <boxGeometry args={[scale[0] + 0.1, scale[1] + 0.1, 0.09]} />
          <meshToonMaterial color="#0A0E16" />
        </mesh>
        <NoInkPlane args={scale} map={cardTex} transparent={false} />
      </group>
      <FloatingDustMotes sec={sec} count={14} opacity={0.22} center={[0, 2.0, 0.6]} />
    </group>
  );
};
