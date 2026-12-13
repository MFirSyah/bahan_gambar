/**
 * Upgraded Organic 3D Moody Editorial Stages (Three.js / R3F)
 * Episode: "Misteri Pria Somerton" (ep012_pria_somerton_1948) — Full Visual Rebuild
 *
 * Key upgrades:
 * - Synchronous NOINK layer assignment via callback ref (eliminates 1-frame ink outline flash).
 * - Grounded Somerton Beach seawall with concrete pilasters, esplanade railing & curved lamp.
 * - Multi-part beveled 1948 brown leather suitcase with stitched leather texture, brass corners,
 *   curved leather handle, plaid lining, folded garments & turned wooden orange thread bobbin.
 * - Authentic stainless pathology table with tubular legs, specimen cabinet & layered OTS S12.
 * - Sculpted 1940s streamlined fastback Australian sedan (ExtrudeGeometry curved chassis,
 *   rounded fenders, chrome grille, round headlights, open rear window with warm cabin interior).
 * - Detailed steel filing cabinets & backlit frosted archive glass with organic spy silhouette (S20).
 * - Modern cyan DNA lab with sculptural 1948 plaster cast bust, nitrile-gloved forceps hand,
 *   and smooth curved 3D DNA double helix (S22).
 * - Finale top-down table with clean NOINK brass padlock motif (no wireframe InkPass scratches).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { NOINK, easeOutCubic, hash2, lerp, smoothstep } from "../../../lib/editorial25d";
import {
  makeArchiveGlassTex,
  makeBeachSandTex,
  makeCheckerTileTex,
  makeCoastalDawnSkyTex,
  makeLeatherTex,
  makeLightBeamTex,
  makePadlockGlowTex,
  makePlaidLiningTex,
  makeRadialGlowTex,
  makeSeawallConcreteTex,
  makeWoodDeskTex,
} from "./evidenceTextures";

/** Synchronous NOINK mesh plane so InkPass NEVER flashes borders on cut frame 0. */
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
}) => {
  return (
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
};

export const FloatingMotes: React.FC<{
  sec: number;
  count?: number;
  color?: string;
  opacity?: number;
  area?: [number, number, number];
  center?: [number, number, number];
}> = ({
  sec,
  count = 22,
  color = "#E6D4B2",
  opacity = 0.26,
  area = [4.0, 4.2, 4.5],
  center = [0, 2.0, 0.4],
}) => {
  const glow = useMemo(() => makeRadialGlowTex("232, 238, 246"), []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x0: (hash2(i, 1.3) - 0.5) * area[0],
        y0: (hash2(i, 2.7) - 0.5) * area[1],
        z0: (hash2(i, 4.1) - 0.5) * area[2],
        r: 0.028 + hash2(i, 5.9) * 0.044,
        sp: 0.22 + hash2(i, 7.3) * 0.36,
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
          opacity={opacity * (0.62 + 0.38 * Math.sin(sec * 1.2 + m.ph))}
          additive
          depthWrite={false}
          position={[
            m.x0 + Math.sin(sec * m.sp + m.ph) * 0.14,
            m.y0 + Math.cos(sec * m.sp * 0.7 + m.ph) * 0.12,
            m.z0,
          ]}
        />
      ))}
    </group>
  );
};

/** Helper building a rounded-rectangle ExtrudeGeometry centered around origin. */
function createRoundedBoxGeometry(w: number, h: number, d: number, radius: number, bevel = 0.025): THREE.ExtrudeGeometry {
  const r = Math.min(radius, w * 0.45, h * 0.45);
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

// ---------------------------------------------------------------------------
// 1. Somerton Beach Dawn Seawall Stage (S01, S02, S03)
// ---------------------------------------------------------------------------
export const SomertonBeachStage: React.FC<{
  sec: number;
  manTex: THREE.Texture;
  detectiveTex?: THREE.Texture;
  showDetective?: boolean;
  u: number;
}> = ({ sec, manTex, detectiveTex, showDetective = false, u }) => {
  const skyTex = useMemo(() => makeCoastalDawnSkyTex(), []);
  const wallTex = useMemo(() => makeSeawallConcreteTex(), []);
  const sandTex = useMemo(() => makeBeachSandTex(), []);
  const mistGlow = useMemo(() => makeRadialGlowTex("165, 190, 215"), []);
  const lampBeam = useMemo(() => makeLightBeamTex("245, 206, 134"), []);

  // Detective walks smoothly inward and stops cleanly inside right safe margin
  const detProgress = smoothstep(0.0, 0.88, u);
  const detX = lerp(1.76, 0.94, easeOutCubic(detProgress));

  return (
    <group>
      {/* Distant Dawn Coastal Sky Backdrop */}
      <NoInkPlane args={[26, 18]} map={skyTex} position={[0, 5.5, -13]} fog={false} />

      {/* Slate-Indigo Gulf St Vincent Ocean Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -7.2]}>
        <planeGeometry args={[28, 12]} />
        <meshStandardMaterial color="#18273B" roughness={0.5} metalness={0.25} />
      </mesh>
      {/* Gentle animated shore foam strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -2.1 + Math.sin(sec * 1.4) * 0.16]}>
        <planeGeometry args={[24, 0.34]} />
        <meshBasicMaterial color="#A8C0D6" transparent opacity={0.34} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, -3.5 + Math.cos(sec * 1.2) * 0.22]}>
        <planeGeometry args={[24, 0.24]} />
        <meshBasicMaterial color="#7B96B2" transparent opacity={0.26} />
      </mesh>

      {/* Beach Sand Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.8]}>
        <planeGeometry args={[20, 10]} />
        <meshStandardMaterial map={sandTex} roughness={0.92} />
      </mesh>

      {/* Iconic Concrete Seawall running behind the seated figure */}
      <mesh position={[0, 0.96, -0.82]}>
        <boxGeometry args={[18, 1.92, 0.65]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>
      {/* Concrete structural pilasters along seawall for architectural realism */}
      {[-3.6, -1.6, 1.6, 3.6].map((px, i) => (
        <mesh key={i} position={[px, 0.96, -0.48]}>
          <boxGeometry args={[0.26, 1.92, 0.14]} />
          <meshStandardMaterial color="#4D5663" roughness={0.88} />
        </mesh>
      ))}
      {/* Top beveled concrete coping ledge */}
      <mesh position={[0, 1.96, -0.78]}>
        <boxGeometry args={[18.2, 0.14, 0.82]} />
        <meshStandardMaterial color="#6D7784" roughness={0.8} />
      </mesh>
      {/* Coastal Esplanade tubular metal railing atop seawall */}
      <mesh position={[0, 2.52, -0.95]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.028, 0.028, 18, 10]} />
        <meshStandardMaterial color="#232B36" roughness={0.65} metalness={0.35} />
      </mesh>
      {[-4.2, -2.6, -1.0, 0.6, 2.2, 3.8].map((rx, i) => (
        <mesh key={i} position={[rx, 2.24, -0.95]}>
          <cylinderGeometry args={[0.026, 0.032, 0.56, 8]} />
          <meshStandardMaterial color="#232B36" roughness={0.65} metalness={0.35} />
        </mesh>
      ))}

      {/* Esplanade Vintage Gooseneck Streetlamp on right above seawall */}
      <group position={[2.22, 1.96, -0.96]}>
        <mesh position={[0, 1.65, 0]}>
          <cylinderGeometry args={[0.048, 0.082, 3.3, 12]} />
          <meshStandardMaterial color="#1A212B" roughness={0.65} metalness={0.3} />
        </mesh>
        {/* Curved gooseneck bracket */}
        <mesh position={[-0.35, 3.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.35, 0.036, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#1A212B" roughness={0.65} metalness={0.3} />
        </mesh>
        {/* Enamel hood + glowing warm globe */}
        <mesh position={[-0.7, 3.24, 0]}>
          <coneGeometry args={[0.24, 0.14, 14]} />
          <meshStandardMaterial color="#1F2834" roughness={0.6} />
        </mesh>
        <mesh position={[-0.7, 3.12, 0]}>
          <sphereGeometry args={[0.13, 14, 14]} />
          <meshBasicMaterial color="#F9DA92" />
        </mesh>
        <NoInkPlane
          args={[2.45, 4.4]}
          map={lampBeam}
          position={[-0.7, 0.96, 0.1]}
          opacity={0.3}
          additive
          depthWrite={false}
        />
      </group>

      {/* Grounded Somerton Man seated DIRECTLY on sand leaning against concrete seawall */}
      {/* Canvas foot/seat bottom at y=960/1000 => centerY = height * (0.5 - 0.04) = 1.48 */}
      <NoInkPlane args={[1.95, 3.25]} map={manTex} position={[-0.22, 1.48, -0.26]} />

      {/* Arriving Police Detective in S03 (feet grounded cleanly at y = 0.02) */}
      {showDetective && detectiveTex && (
        <NoInkPlane args={[1.56, 2.60]} map={detectiveTex} position={[detX, 1.24, 0.36]} />
      )}

      {/* Drifting coastal morning mist (smooth non-wrapping sine drift — zero pop!) */}
      <NoInkPlane
        args={[8.0, 2.4]}
        map={mistGlow}
        position={[Math.sin(sec * 0.24) * 1.15, 0.96, -1.65]}
        opacity={0.28}
        depthWrite={false}
      />
      <FloatingMotes sec={sec} count={18} color="#C4D8EC" opacity={0.2} area={[5.5, 3.5, 4.0]} center={[0, 1.8, 0.4]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 2. Adelaide Railway Station Cloakroom Stage (S06, S07)
// ---------------------------------------------------------------------------
export const StationCloakroomStage: React.FC<{
  sec: number;
  detectiveTex?: THREE.Texture;
  mode: "corridor_track" | "suitcase_reveal";
  u: number;
}> = ({ sec, detectiveTex, mode, u }) => {
  const tileTex = useMemo(() => makeCheckerTileTex("#2B2622", "#1E1B18", "#100E0C"), []);
  const woodTex = useMemo(() => makeWoodDeskTex(), []);
  const leatherTex = useMemo(() => makeLeatherTex("#6C3F24", "#3E2212"), []);
  const liningTex = useMemo(() => makePlaidLiningTex(), []);
  const lampBeam = useMemo(() => makeLightBeamTex("248, 190, 98"), []);
  const glowTex = useMemo(() => makeRadialGlowTex("255, 168, 72"), []);

  // Rounded organic 1948 suitcase body & lid geometries (ZERO raw sharp cubes!)
  const suitcaseBaseGeo = useMemo(() => createRoundedBoxGeometry(1.86, 0.38, 1.14, 0.12, 0.025), []);
  const suitcaseLidGeo = useMemo(() => createRoundedBoxGeometry(1.86, 0.15, 1.14, 0.11, 0.02), []);
  const shelfBagGeo = useMemo(() => createRoundedBoxGeometry(0.54, 0.52, 0.88, 0.08, 0.02), []);
  const foldedGarmentGeo = useMemo(() => createRoundedBoxGeometry(0.86, 0.16, 0.72, 0.06, 0.025), []);

  const lidAngle = mode === "suitcase_reveal" ? lerp(-0.56, -1.18, easeOutCubic(smoothstep(0.06, 0.72, u))) : -0.05;
  const detWalkX = lerp(-0.82, 0.64, 0.35 * u + 0.65 * (0.5 - 0.5 * Math.cos(Math.PI * u)));

  return (
    <group>
      {/* Perspective checkerboard station floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[14, 16]} />
        <meshStandardMaterial map={tileTex} roughness={0.78} />
      </mesh>
      {/* Back paneled cloakroom wall */}
      <mesh position={[0, 3.2, -5.2]}>
        <planeGeometry args={[14, 7]} />
        <meshStandardMaterial color="#1F1B18" roughness={0.9} />
      </mesh>

      {/* Left & Right timber luggage racks with rounded vintage suitcases & hatboxes */}
      {[-2.35, 2.35].map((sx, idx) => (
        <group key={idx} position={[sx, 0, -1.5]}>
          {/* Vertical oak uprights */}
          {[-3.4, 0.0, 3.4].map((pz, pIdx) => (
            <mesh key={pIdx} position={[idx === 0 ? 0.45 : -0.45, 1.8, pz]}>
              <boxGeometry args={[0.1, 3.6, 0.1]} />
              <meshStandardMaterial map={woodTex} roughness={0.85} />
            </mesh>
          ))}
          {[0.82, 1.88, 2.94].map((sy, r) => (
            <group key={r}>
              <mesh position={[0, sy, 0]}>
                <boxGeometry args={[1.1, 0.08, 7.5]} />
                <meshStandardMaterial map={woodTex} roughness={0.85} />
              </mesh>
              {[-2.4, -0.8, 0.8, 2.2].map((sz, k) =>
                (r + k) % 4 === 1 ? (
                  /* Round vintage leather hatbox for organic prop variety */
                  <mesh key={k} position={[idx === 0 ? 0.06 : -0.06, sy + 0.28, sz]}>
                    <cylinderGeometry args={[0.3, 0.3, 0.46, 18]} />
                    <meshStandardMaterial color="#4B3A2C" roughness={0.76} />
                  </mesh>
                ) : (
                  <mesh key={k} geometry={shelfBagGeo} position={[idx === 0 ? 0.06 : -0.06, sy + 0.31, sz]}>
                    <meshStandardMaterial
                      color={(r + k) % 3 === 0 ? "#523524" : (r + k) % 2 === 0 ? "#2E3540" : "#3E3228"}
                      roughness={0.76}
                    />
                  </mesh>
                ),
              )}
            </group>
          ))}
        </group>
      ))}

      {/* Swinging warm tungsten enamel pendant lamp */}
      <group position={[0, 4.35, -0.35]} rotation={[0, 0, Math.sin(sec * 0.9) * 0.02]}>
        <mesh position={[0, -0.45, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
          <meshStandardMaterial color="#141414" />
        </mesh>
        <mesh position={[0, -0.95, 0]}>
          <coneGeometry args={[0.42, 0.24, 20]} />
          <meshStandardMaterial color="#23322B" roughness={0.55} />
        </mesh>
        <mesh position={[0, -1.08, 0]}>
          <sphereGeometry args={[0.11, 14, 14]} />
          <meshBasicMaterial color="#FFE196" />
        </mesh>
        <NoInkPlane
          args={[3.6, 4.6]}
          map={lampBeam}
          position={[0, -3.2, 0.1]}
          opacity={0.32}
          additive
          depthWrite={false}
        />
      </group>

      {mode === "corridor_track" && detectiveTex && (
        <group position={[detWalkX, 0, -0.58]}>
          <NoInkPlane args={[1.65, 2.75]} map={detectiveTex} position={[0, 1.32, 0]} />
          {/* Detective's horizontal flashlight cone originating right at the glowing lens and flaring outward right */}
          <NoInkPlane
            args={[1.15, 2.35]}
            map={lampBeam}
            position={[1.72, 1.46, 0.06]}
            rotation={[0, 0, -Math.PI * 0.5]}
            opacity={0.3}
            additive
            depthWrite={false}
          />
        </group>
      )}

      {mode === "suitcase_reveal" && (
        <group position={[0, 1.10, 0.1]} rotation={[0.15, 0, 0]}>
          {/* Oak inspection counter with beveled edge */}
          <mesh position={[0, -0.54, 0]}>
            <boxGeometry args={[3.8, 0.96, 1.92]} />
            <meshStandardMaterial map={woodTex} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.05, 0.98]}>
            <boxGeometry args={[3.84, 0.1, 0.08]} />
            <meshStandardMaterial color="#4A3525" roughness={0.75} />
          </mesh>

          {/* Sculpted rounded-corner 1948 brown leather suitcase base */}
          <mesh geometry={suitcaseBaseGeo} position={[0, 0.18, 0]}>
            <meshStandardMaterial map={leatherTex} roughness={0.62} />
          </mesh>
          {/* Recessed warm plaid satin interior bed */}
          <mesh position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.66, 0.96]} />
            <meshStandardMaterial map={liningTex} roughness={0.86} />
          </mesh>

          {/* Rounded brass corner protectors */}
          {[-0.9, 0.9].map((cx, i) => (
            <mesh key={i} position={[cx, 0.18, 0.55]}>
              <cylinderGeometry args={[0.06, 0.06, 0.36, 10]} />
              <meshStandardMaterial color="#D4AA4C" metalness={0.68} roughness={0.3} />
            </mesh>
          ))}
          {/* Stitched vertical dark leather straps + brass clasps */}
          {[-0.56, 0.56].map((bx, i) => (
            <group key={i} position={[bx, 0.18, 0.57]}>
              <mesh>
                <boxGeometry args={[0.12, 0.38, 0.04]} />
                <meshStandardMaterial color="#3B2112" roughness={0.72} />
              </mesh>
              <mesh position={[0, 0.08, 0.03]}>
                <boxGeometry args={[0.17, 0.13, 0.04]} />
                <meshStandardMaterial color="#E5BA5A" metalness={0.7} roughness={0.28} />
              </mesh>
            </group>
          ))}
          {/* Curved leather carrying handle with brass D-rings on front */}
          <mesh position={[0, 0.18, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.18, 0.032, 10, 18, Math.PI]} />
            <meshStandardMaterial color="#462514" roughness={0.65} />
          </mesh>

          {/* Sculpted folded wool & striped shirt nestled inside left compartment (zero lid clip!) */}
          <group position={[-0.36, 0.37, 0.04]}>
            <mesh geometry={foldedGarmentGeo} position={[0, -0.02, 0]} scale={[1, 0.78, 1]}>
              <meshStandardMaterial color="#3A4756" roughness={0.88} />
            </mesh>
            <mesh geometry={foldedGarmentGeo} position={[0.04, 0.06, -0.02]} scale={[0.88, 0.60, 0.84]}>
              <meshStandardMaterial color="#D8CEBA" roughness={0.85} />
            </mesh>
            {/* Folded collar detail + cream laundry tag */}
            <mesh position={[0.18, 0.11, 0.16]} rotation={[0, -0.25, 0]}>
              <boxGeometry args={[0.26, 0.02, 0.12]} />
              <meshStandardMaterial color="#F2EBD8" roughness={0.8} />
            </mesh>
          </group>

          {/* Authentic multi-part turned wooden bobbin wound with rare orange waxed thread! */}
          <group position={[0.46, 0.44, 0.06]} rotation={[0.06, 0.25, -0.08]}>
            {/* Bottom & top turned wooden spool flanges */}
            <mesh position={[0, -0.11, 0]}>
              <cylinderGeometry args={[0.19, 0.20, 0.04, 22]} />
              <meshStandardMaterial color="#7D522D" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.11, 0]}>
              <cylinderGeometry args={[0.20, 0.19, 0.04, 22]} />
              <meshStandardMaterial color="#8F6037" roughness={0.7} />
            </mesh>
            {/* Center dark borehole */}
            <mesh position={[0, 0.132, 0]}>
              <cylinderGeometry args={[0.052, 0.052, 0.01, 14]} />
              <meshStandardMaterial color="#23160C" />
            </mesh>
            {/* Wound vibrant Barbour orange waxed thread core */}
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.156, 0.156, 0.20, 22]} />
              <meshStandardMaterial color="#FF8429" emissive="#B8450C" emissiveIntensity={0.48} roughness={0.44} />
            </mesh>
            {/* Subtle thread ridge rings */}
            {[-0.065, -0.02, 0.025, 0.068].map((ry, i) => (
              <mesh key={i} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.156, 0.011, 8, 22]} />
                <meshStandardMaterial color="#E26416" roughness={0.48} />
              </mesh>
            ))}
          </group>
          <NoInkPlane
            args={[1.45, 1.45]}
            map={glowTex}
            position={[0.46, 0.62, 0.14]}
            opacity={0.42}
            additive
            depthWrite={false}
          />

          {/* Hinged rounded leather lid opening smoothly with brass stay hinges */}
          <group position={[0, 0.36, -0.55]} rotation={[lidAngle, 0, 0]}>
            <mesh geometry={suitcaseLidGeo} position={[0, 0.08, 0.55]}>
              <meshStandardMaterial map={leatherTex} roughness={0.62} />
            </mesh>
            {/* Plaid inside lid lining */}
            <mesh position={[0, 0.0, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.64, 0.94]} />
              <meshStandardMaterial map={liningTex} roughness={0.86} />
            </mesh>
          </group>
        </group>
      )}

      <FloatingMotes sec={sec} count={22} color="#F7C97E" opacity={0.24} area={[4.2, 3.8, 4.0]} center={[0, 2.0, 0]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 3. Forensic Pathology Lab Stage (S11 Prof Cleland & S12 Layered OTS Extraction)
// ---------------------------------------------------------------------------
export const ForensicLabStage: React.FC<{
  sec: number;
  clelandTex: THREE.Texture;
  otsFgTex?: THREE.Texture;
  fobExtractTex?: THREE.Texture;
  otsMode: boolean;
}> = ({ sec, clelandTex, otsFgTex, fobExtractTex, otsMode }) => {
  const tileTex = useMemo(() => makeCheckerTileTex("#28313D", "#1E2630", "#121820"), []);
  const woodTex = useMemo(() => makeWoodDeskTex(), []);
  const lampBeam = useMemo(() => makeLightBeamTex("245, 224, 168"), []);
  const trousersGeo = useMemo(() => createRoundedBoxGeometry(2.15, 0.14, 1.05, 0.14, 0.03), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial map={tileTex} roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.2, -4.6]}>
        <planeGeometry args={[14, 7]} />
        <meshStandardMaterial color="#1C232D" roughness={0.88} />
      </mesh>

      {/* Background vintage pathology specimen shelf & amber reagent bottles for 3D depth */}
      <group position={[1.45, 2.15, -3.9]}>
        <mesh>
          <boxGeometry args={[2.2, 0.08, 0.42]} />
          <meshStandardMaterial map={woodTex} roughness={0.82} />
        </mesh>
        {[-0.7, -0.32, 0.08, 0.52, 0.85].map((bx, i) => (
          <group key={i} position={[bx, 0.18 + (i % 2) * 0.03, 0]}>
            <mesh>
              <cylinderGeometry args={[0.07, 0.075, 0.28 + (i % 2) * 0.06, 12]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#6C4622" : "#3E5A68"} roughness={0.35} metalness={0.15} />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.03, 0.04, 0.08, 10]} />
              <meshStandardMaterial color="#201812" roughness={0.7} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Overhead vintage surgical enamel lamp */}
      <group position={[0, 4.12, -0.25]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.7, 10]} />
          <meshStandardMaterial color="#4A5563" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.62, 0]}>
          <coneGeometry args={[0.56, 0.28, 22]} />
          <meshStandardMaterial color="#2D3744" metalness={0.38} roughness={0.48} />
        </mesh>
        <mesh position={[0, -0.74, 0]}>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshBasicMaterial color="#FFF0C4" />
        </mesh>
        <NoInkPlane
          args={[3.6, 4.3]}
          map={lampBeam}
          position={[0, -2.6, 0.1]}
          opacity={0.28}
          additive
          depthWrite={false}
        />
      </group>

      {!otsMode ? (
        <>
          {/* Stainless steel pathology table with tubular chrome legs & lower tray */}
          <group position={[0, 0.94, -0.35]}>
            {/* Beveled stainless tabletop */}
            <mesh position={[0, -0.02, 0]}>
              <boxGeometry args={[3.45, 0.12, 1.55]} />
              <meshStandardMaterial color="#677382" metalness={0.48} roughness={0.38} />
            </mesh>
            {/* Lower instrument shelf */}
            <mesh position={[0, -0.62, 0]}>
              <boxGeometry args={[3.15, 0.06, 1.32]} />
              <meshStandardMaterial color="#444E5C" metalness={0.42} roughness={0.45} />
            </mesh>
            {/* Tubular steel legs */}
            {[
              [-1.56, -0.64],
              [1.56, -0.64],
              [-1.56, 0.64],
              [1.56, 0.64],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, -0.48, lz]}>
                <cylinderGeometry args={[0.042, 0.042, 0.92, 10]} />
                <meshStandardMaterial color="#7C8896" metalness={0.58} roughness={0.32} />
              </mesh>
            ))}
            {/* Sculpted folded dark wool trousers laid flat on stainless table */}
            <mesh geometry={trousersGeo} position={[0.25, 0.11, 0.04]}>
              <meshStandardMaterial color="#343A44" roughness={0.92} />
            </mesh>
            <mesh position={[0.45, 0.19, 0.12]}>
              <boxGeometry args={[0.32, 0.025, 0.1]} />
              <meshStandardMaterial color="#181C24" />
            </mesh>
          </group>

          {/* Prof. Sir John Cleland standing cleanly behind stainless table */}
          <NoInkPlane args={[1.92, 3.2]} map={clelandTex} position={[-0.36, 1.52, -1.24]} />
        </>
      ) : (
        /* S12 OTS: True depth-layered FG Cleland shoulder silhouette -> MG detailed hand/tweezers/fob pocket! */
        <group>
          {/* Stainless table surface underneath extraction art */}
          <mesh position={[0, 0.65, -0.35]}>
            <boxGeometry args={[4.4, 0.14, 2.2]} />
            <meshStandardMaterial color="#586472" metalness={0.45} roughness={0.42} />
          </mesh>
          {/* Midground high-detail fob pocket + rolled paper + twin-pronged tweezers + Cleland's hand */}
          {fobExtractTex && (
            <NoInkPlane
              args={[2.32, 2.32]}
              map={fobExtractTex}
              position={[0.18, 1.76, 0.06]}
              fog={false}
            />
          )}
          {/* Foreground organic curved OTS silhouette of Prof. Cleland's shoulder & head framing left ~18% */}
          {otsFgTex && (
            <NoInkPlane
              args={[2.15, 2.86]}
              map={otsFgTex}
              position={[-0.78, 1.66, 1.28]}
              fog={false}
              depthWrite={false}
              renderOrder={5}
            />
          )}
        </group>
      )}

      <FloatingMotes sec={sec} count={18} color="#E6DFC8" opacity={0.2} area={[4.0, 3.5, 3.5]} center={[0, 2.0, 0]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 4. Glenelg Twilight Street & Sculpted 1940s Streamlined Sedan (S15, S16)
// ---------------------------------------------------------------------------
function create1948SedanBodyGeo(): THREE.ExtrudeGeometry {
  // Smooth streamlined 1948 Australian sedan fastback side profile (Holden 48-215 / Ford Deluxe)
  const s = new THREE.Shape();
  s.moveTo(-1.92, -0.18);
  // Front rounded grille nose & hood
  s.quadraticCurveTo(-1.98, 0.14, -1.78, 0.34);
  s.quadraticCurveTo(-1.42, 0.44, -0.92, 0.44);
  // Gently raked windshield & curved roofline
  s.lineTo(-0.56, 0.94);
  s.quadraticCurveTo(0.08, 1.06, 0.78, 0.94);
  // Classic 1940s sloped fastback trunk curve
  s.quadraticCurveTo(1.38, 0.80, 1.76, 0.42);
  s.quadraticCurveTo(1.96, 0.24, 1.94, -0.18);
  // Underbody line
  s.lineTo(-1.92, -0.18);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.46,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

function createFenderGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.52, -0.14);
  s.quadraticCurveTo(-0.50, 0.34, 0.0, 0.36);
  s.quadraticCurveTo(0.50, 0.34, 0.52, -0.14);
  s.lineTo(0.36, -0.14);
  s.quadraticCurveTo(0.32, 0.18, 0.0, 0.20);
  s.quadraticCurveTo(-0.32, 0.18, -0.36, -0.14);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

export const GlenelgCarStreetStage: React.FC<{
  sec: number;
  witnessTex?: THREE.Texture;
  detectiveTex?: THREE.Texture;
  actionCarMode: boolean;
  u: number;
}> = ({ sec, witnessTex, detectiveTex, actionCarMode, u }) => {
  const skyTex = useMemo(() => makeCoastalDawnSkyTex(), []);
  const lampBeam = useMemo(() => makeLightBeamTex("242, 200, 122"), []);
  const sedanBodyGeo = useMemo(() => create1948SedanBodyGeo(), []);
  const fenderGeo = useMemo(() => createFenderGeo(), []);
  const bookGeo = useMemo(() => createRoundedBoxGeometry(0.42, 0.56, 0.09, 0.03, 0.012), []);

  const dropT = actionCarMode ? easeOutCubic(smoothstep(0.08, 0.78, u)) : 0;

  return (
    <group>
      <NoInkPlane args={[24, 16]} map={skyTex} position={[0, 4.8, -11]} fog={false} />
      {/* Wet asphalt Jetty Road & concrete curb */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 14]} />
        <meshStandardMaterial color="#1A212B" roughness={0.56} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.11, -2.2]}>
        <boxGeometry args={[20, 0.22, 2.6]} />
        <meshStandardMaterial color="#37404C" roughness={0.86} />
      </mesh>

      {/* Vintage 1948 Streamlined Australian Sedan (organic curved fastback, visible open rear window!) */}
      <group position={[actionCarMode ? 0.02 : -0.35, 0.94, actionCarMode ? -0.35 : -2.35]}>
        {/* Sculpted streamlined body (slightly lifted steel-blue so curved 1948 silhouette pops under moonlight) */}
        <mesh geometry={sedanBodyGeo} position={[0, 0.28, 0]}>
          <meshStandardMaterial color="#3B536E" roughness={0.36} metalness={0.34} />
        </mesh>

        {/* Rounded sculpted front & rear wheel-arch fenders */}
        {[-1.16, 1.12].map((fx, i) => (
          <mesh key={i} geometry={fenderGeo} position={[fx, -0.04, 0.80]}>
            <meshStandardMaterial color="#456080" roughness={0.34} metalness={0.36} />
          </mesh>
        ))}

        {/* Streamlined chrome side trim spear & door handles (cleanly outside z=0.81 bevel!) */}
        <mesh position={[-0.02, 0.14, 0.845]}>
          <boxGeometry args={[3.42, 0.045, 0.035]} />
          <meshStandardMaterial color="#DCE6F0" metalness={0.82} roughness={0.18} />
        </mesh>
        {[-0.22, 0.64].map((hx, i) => (
          <mesh key={i} position={[hx, 0.24, 0.855]}>
            <boxGeometry args={[0.16, 0.035, 0.035]} />
            <meshStandardMaterial color="#E2ECF5" metalness={0.85} roughness={0.16} />
          </mesh>
        ))}

        {/* Wrap-around chrome front & rear bumpers */}
        {[-1.98, 1.98].map((bx, i) => (
          <mesh key={i} position={[bx, -0.22, 0]}>
            <boxGeometry args={[0.14, 0.14, 1.72]} />
            <meshStandardMaterial color="#D6E2EE" metalness={0.84} roughness={0.2} />
          </mesh>
        ))}

        {/* Chrome-bezel round 1940s headlight */}
        <group position={[-1.92, 0.12, 0.50]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <cylinderGeometry args={[0.15, 0.16, 0.1, 18]} />
            <meshStandardMaterial color="#D8E4F0" metalness={0.82} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.02, 18]} />
            <meshBasicMaterial color="#FFE5A0" />
          </mesh>
        </group>

        {/* Front side window trimmed cleanly INSIDE the raked 1948 A-pillar roofline */}
        <group position={[-0.36, 0.56, 0.83]}>
          <mesh>
            <planeGeometry args={[0.52, 0.34]} />
            <meshBasicMaterial color="#1F3348" />
          </mesh>
          <mesh position={[0, -0.18, 0.015]}>
            <boxGeometry args={[0.56, 0.035, 0.03]} />
            <meshStandardMaterial color="#DCE6F0" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>

        {/* OPEN REAR PASSENGER WINDOW clearly visible with warm interior cabin glow & upholstery */}
        <group position={[0.42, 0.60, 0.83]}>
          {/* Dark outer window channel border */}
          <mesh position={[0, 0, -0.005]}>
            <planeGeometry args={[0.88, 0.46]} />
            <meshBasicMaterial color="#101822" />
          </mesh>
          {/* Warm backlit leather rear cabin interior */}
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[0.80, 0.40]} />
            <meshBasicMaterial color="#5E4931" />
          </mesh>
          {/* Interior rear seat backrest silhouette inside open window */}
          <mesh position={[0.18, -0.06, 0.012]}>
            <planeGeometry args={[0.34, 0.28]} />
            <meshBasicMaterial color="#3A2B1D" />
          </mesh>
          {/* Chrome window sill & top drip rail */}
          <mesh position={[0, -0.22, 0.02]}>
            <boxGeometry args={[0.90, 0.045, 0.04]} />
            <meshStandardMaterial color="#DCE6F0" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.22, 0.02]}>
            <boxGeometry args={[0.90, 0.035, 0.04]} />
            <meshStandardMaterial color="#DCE6F0" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>

        {/* Detailed 1940s Whitewall Tires + Domed Chrome Hubcaps */}
        {[-1.16, 1.12].map((wx, idx) => (
          <group key={idx} position={[wx, -0.34, 0.82]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.36, 0.36, 0.2, 24]} />
              <meshStandardMaterial color="#13171F" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0, 0.105]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.02, 22]} />
              <meshStandardMaterial color="#DFDACB" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0, 0.12]}>
              <sphereGeometry args={[0.13, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color="#DDE6F0" metalness={0.85} roughness={0.18} />
            </mesh>
          </group>
        ))}

        {/* Detailed leather-bound Rubaiyat book arcing cleanly into the open rear window (ZERO sill or roof clipping!) */}
        {actionCarMode && (
          <group
            position={[
              lerp(1.16, 0.42, dropT),
              lerp(1.50, 0.68, dropT) + Math.sin(dropT * Math.PI) * 0.28,
              lerp(1.54, 1.02, dropT),
            ]}
            rotation={[dropT * 0.22, lerp(-0.22, 0.24, dropT), lerp(-0.16, 0.08, dropT)]}
          >
            {/* Cream page block */}
            <mesh position={[0.02, 0, 0]}>
              <boxGeometry args={[0.40, 0.54, 0.075]} />
              <meshStandardMaterial color="#E8DEC4" roughness={0.8} />
            </mesh>
            {/* Burgundy leather cover */}
            <mesh geometry={bookGeo}>
              <meshStandardMaterial color="#8A242C" emissive="#4E1218" emissiveIntensity={0.52} roughness={0.48} />
            </mesh>
            {/* Gold title embossing */}
            <mesh position={[0, 0.09, 0.05]}>
              <planeGeometry args={[0.26, 0.1]} />
              <meshBasicMaterial color="#F2D17B" />
            </mesh>
          </group>
        )}
      </group>

      {/* Vintage streetlamp warm glow */}
      <NoInkPlane
        args={[3.2, 5.2]}
        map={lampBeam}
        position={[1.75, 2.5, -1.4]}
        opacity={0.26}
        additive
        depthWrite={false}
      />

      {!actionCarMode && witnessTex && detectiveTex && (
        <>
          <NoInkPlane args={[1.64, 2.74]} map={witnessTex} position={[-0.50, 1.35, -0.14]} />
          <NoInkPlane args={[1.64, 2.74]} map={detectiveTex} position={[0.62, 1.35, -0.06]} />
        </>
      )}

      <FloatingMotes sec={sec} count={18} color="#9AC5E6" opacity={0.2} area={[4.5, 3.6, 3.8]} center={[0, 1.9, 0]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 5. Cold War Espionage Archive Corridor Stage (S20) — Organic Spy Silhouette!
// ---------------------------------------------------------------------------
export const ColdWarArchiveStage: React.FC<{
  sec: number;
  spyTex: THREE.Texture;
  u: number;
}> = ({ sec, spyTex, u }) => {
  const tileTex = useMemo(() => makeCheckerTileTex("#1F2633", "#151B26", "#0B0F17"), []);
  const glassTex = useMemo(() => makeArchiveGlassTex(), []);
  const beamTex = useMemo(() => makeLightBeamTex("235, 92, 102"), []);

  const spyX = lerp(-0.62, 0.62, 0.35 * u + 0.65 * (0.5 - 0.5 * Math.cos(Math.PI * u)));

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[12, 16]} />
        <meshStandardMaterial map={tileTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 3.0, -5.0]}>
        <planeGeometry args={[12, 7]} />
        <meshStandardMaterial color="#10141E" roughness={0.92} />
      </mesh>

      {/* Detailed Olive-Slate Steel Filing Cabinets with drawer seams & brass pulls */}
      {[-3.25, 3.25].map((cx, side) =>
        [-4.0, -2.5, -1.0, 0.5].map((cz, k) => (
          <group key={`${side}-${k}`} position={[cx, 1.38, cz]}>
            <mesh>
              <boxGeometry args={[0.92, 2.76, 1.2]} />
              <meshStandardMaterial color={k % 2 === 0 ? "#2E3A4C" : "#253040"} roughness={0.62} metalness={0.28} />
            </mesh>
            {/* 4 drawer faces & chrome/brass pulls facing corridor */}
            {[-0.96, -0.32, 0.32, 0.96].map((dy, d) => (
              <group key={d} position={[side === 0 ? 0.47 : -0.47, dy, 0]}>
                <mesh>
                  <boxGeometry args={[0.03, 0.56, 1.08]} />
                  <meshStandardMaterial color="#344358" roughness={0.58} metalness={0.3} />
                </mesh>
                <mesh position={[side === 0 ? 0.03 : -0.03, 0.08, 0]}>
                  <boxGeometry args={[0.03, 0.06, 0.24]} />
                  <meshStandardMaterial color="#D4B05A" metalness={0.75} roughness={0.25} />
                </mesh>
              </group>
            ))}
          </group>
        )),
      )}

      {/* Wooden Door Frame + Frosted Archive Glass ("ARSIP RAHASIA 1948-2022") */}
      <group position={[0, 1.98, -4.55]}>
        {/* Outer timber door casing */}
        <mesh position={[0, 0, -0.06]}>
          <boxGeometry args={[2.56, 3.92, 0.16]} />
          <meshStandardMaterial color="#231B1A" roughness={0.82} />
        </mesh>
        {/* Backlit frosted glass panel */}
        <NoInkPlane args={[2.22, 3.58]} map={glassTex} position={[0, 0, 0.03]} fog={false} />
        {/* Organic full-body anatomical noir spy silhouette striding smoothly behind glass */}
        <NoInkPlane
          args={[1.68, 2.80]}
          map={spyTex}
          position={[spyX, -0.32, 0.06]}
          opacity={0.92}
          fog={false}
          depthWrite={false}
        />
        {/* Wooden cross-mullion glass divider in front for authentic office-door depth */}
        <mesh position={[0, 0.96, 0.08]}>
          <boxGeometry args={[2.28, 0.08, 0.06]} />
          <meshStandardMaterial color="#231B1A" roughness={0.82} />
        </mesh>
      </group>

      <NoInkPlane
        args={[3.2, 4.8]}
        map={beamTex}
        position={[0, 2.2, -3.5]}
        opacity={0.24}
        additive
        depthWrite={false}
      />
      <FloatingMotes sec={sec} count={24} color="#E8848E" opacity={0.24} area={[4.0, 3.8, 5.0]} center={[0, 1.9, -1.2]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 6. Modern Cyan DNA Lab & Sculptural 1948 Police Plaster Cast Stage (S22)
// ---------------------------------------------------------------------------
export const DnaPlasterCastStage: React.FC<{
  sec: number;
  plasterCastTex: THREE.Texture;
  handForcepsTex: THREE.Texture;
}> = ({ sec, plasterCastTex, handForcepsTex }) => {
  const glowTex = useMemo(() => makeRadialGlowTex("102, 227, 255"), []);
  const beamTex = useMemo(() => makeLightBeamTex("102, 227, 255"), []);
  const helixPairs = useMemo(() => Array.from({ length: 11 }, (_, i) => i), []);

  return (
    <group>
      {/* Modern dark-slate genomic laboratory bench with stainless edge */}
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[6.0, 1.05, 2.8]} />
        <meshStandardMaterial color="#10202D" roughness={0.44} metalness={0.24} />
      </mesh>
      <mesh position={[0, 1.05, 1.38]}>
        <boxGeometry args={[6.0, 0.06, 0.08]} />
        <meshStandardMaterial color="#588094" metalness={0.65} roughness={0.25} />
      </mesh>
      {/* Clean sterile dark cyan laboratory wall */}
      <mesh position={[0, 2.8, -3.8]}>
        <planeGeometry args={[12, 7]} />
        <meshStandardMaterial color="#0A1520" roughness={0.85} />
      </mesh>

      {/* Smooth Rotating 3D Cyan DNA Double Helix on NOINK layer so InkPass NEVER bleeds over foreground gloved arm */}
      <group
        position={[0.84, 1.82, -1.18]}
        ref={(g) => {
          if (g) g.traverse((obj) => obj.layers.set(NOINK));
        }}
      >
        {helixPairs.map((i) => {
          const y = (i - 5) * 0.165;
          const ang = i * 0.56 + sec * 1.45;
          const r = 0.34;
          const x1 = Math.cos(ang) * r;
          const z1 = Math.sin(ang) * r;
          return (
            <group key={i} position={[0, y, 0]}>
              <mesh position={[x1, 0, z1]}>
                <sphereGeometry args={[0.048, 12, 12]} />
                <meshBasicMaterial color="#66E3FF" toneMapped={false} />
              </mesh>
              <mesh position={[-x1, 0, -z1]}>
                <sphereGeometry args={[0.048, 12, 12]} />
                <meshBasicMaterial color="#A8F2FF" toneMapped={false} />
              </mesh>
              <mesh rotation={[0, -ang, Math.PI / 2]}>
                <cylinderGeometry args={[0.013, 0.013, r * 1.88, 8]} />
                <meshBasicMaterial color="#38A8C8" transparent opacity={0.68} toneMapped={false} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Sculptural 1948 Police Plaster Cast Bust (exact Somerton Man anatomy, NO cone nose!) */}
      <NoInkPlane
        args={[1.82, 3.04]}
        map={plasterCastTex}
        position={[-0.36, 2.24, 0.02]}
        fog={false}
      />

      {/* Nitrile-Gloved Researcher Hand & Precision Stainless Forceps cleanly below title text */}
      <NoInkPlane
        args={[1.98, 1.98]}
        map={handForcepsTex}
        position={[0.20, 2.42, 0.22]}
        fog={false}
        depthWrite={false}
        renderOrder={4}
      />

      <NoInkPlane args={[2.5, 2.5]} map={glowTex} position={[0.1, 2.35, -0.35]} opacity={0.3} additive depthWrite={false} />
      <NoInkPlane args={[3.2, 4.4]} map={beamTex} position={[0, 2.2, -0.25]} opacity={0.2} additive depthWrite={false} />
      <FloatingMotes sec={sec} count={20} color="#7CEBFF" opacity={0.26} area={[4.0, 3.8, 3.5]} center={[0, 2.2, 0]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 7. 3D Detective / Forensic Evidence Table Presentation Stage
//    (S04, S05, S08, S09, S10, S13, S14, S17, S18, S19, S21, S23, S24)
// ---------------------------------------------------------------------------
export const EvidenceTableStage: React.FC<{
  sec: number;
  cardTex: THREE.Texture;
  glowRgb?: string;
  tiltY?: number;
}> = ({ sec, cardTex, glowRgb = "242, 201, 76", tiltY = 0.02 }) => {
  const woodTex = useMemo(() => makeWoodDeskTex(), []);
  const beamTex = useMemo(() => makeLightBeamTex(glowRgb), [glowRgb]);
  const glowTex = useMemo(() => makeRadialGlowTex(glowRgb), [glowRgb]);

  return (
    <group>
      {/* 3D Detective Desk base + beveled edge + architectural backdrop wall */}
      <mesh position={[0, 0.1, 0.4]}>
        <boxGeometry args={[7.5, 0.45, 3.6]} />
        <meshStandardMaterial map={woodTex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.34, 1.95]}>
        <boxGeometry args={[7.5, 0.06, 0.12]} />
        <meshStandardMaterial color="#463323" roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.6, -2.4]}>
        <planeGeometry args={[10, 7]} />
        <meshStandardMaterial color="#121720" roughness={0.92} />
      </mesh>
      <NoInkPlane
        args={[3.6, 4.4]}
        map={beamTex}
        position={[0, 2.2, -0.6]}
        opacity={0.26}
        additive
        depthWrite={false}
      />
      <NoInkPlane
        args={[3.2, 3.2]}
        map={glowTex}
        position={[0, 1.95, -0.42]}
        opacity={0.3}
        additive
        depthWrite={false}
      />
      {/* Crisp NOINK Hero Evidence Card positioned cleanly above subtitle safe zone */}
      <NoInkPlane
        args={[1.84, 1.84]}
        map={cardTex}
        position={[0, 2.24, 0.08]}
        rotation={[0, tiltY + Math.sin(sec * 0.55) * 0.01, 0]}
        fog={false}
      />
      <FloatingMotes
        sec={sec}
        count={18}
        color={`rgb(${glowRgb})`}
        opacity={0.22}
        area={[3.6, 3.2, 2.4]}
        center={[0, 2.0, 0.2]}
      />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 8. Half-Shadow Editorial Close-Up Stage (S25)
// ---------------------------------------------------------------------------
export const CloseupShadowStage: React.FC<{ sec: number; manTex: THREE.Texture }> = ({ sec, manTex }) => {
  const mistGlow = useMemo(() => makeRadialGlowTex("145, 175, 205"), []);
  const rimBeam = useMemo(() => makeLightBeamTex("235, 118, 124"), []);

  return (
    <group>
      <mesh position={[0, 2.2, -2.5]}>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color="#0D121B" roughness={0.9} />
      </mesh>
      <NoInkPlane args={[2.38, 3.96]} map={manTex} position={[0, 1.88, 0]} fog={false} />
      <NoInkPlane
        args={[3.0, 4.5]}
        map={rimBeam}
        position={[-1.1, 2.2, -0.8]}
        opacity={0.24}
        additive
        depthWrite={false}
      />
      <NoInkPlane
        args={[5.2, 1.8]}
        map={mistGlow}
        position={[Math.sin(sec * 0.42) * 0.35, 0.78, 0.6]}
        opacity={0.25}
        depthWrite={false}
      />
      <FloatingMotes sec={sec} count={16} color="#C4D8EC" opacity={0.2} area={[3.4, 3.2, 2.5]} center={[0, 2.0, 0.4]} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// 9. Finale Top-Down Locked Cipher Evidence Table Stage (S26)
// ---------------------------------------------------------------------------
export const FinaleTopDownTableStage: React.FC<{
  sec: number;
  tableTex: THREE.Texture;
  u: number;
}> = ({ sec, tableTex, u }) => {
  const beamTex = useMemo(() => makeLightBeamTex("245, 198, 108"), []);
  const padlockTex = useMemo(() => makePadlockGlowTex(), []);
  const bookGeo = useMemo(() => createRoundedBoxGeometry(0.74, 0.16, 1.08, 0.04, 0.015), []);
  const lockOpacity = smoothstep(0.32, 0.84, u);

  return (
    <group>
      {/* Top-down physical evidence surface rendered horizontally on XZ plane */}
      <NoInkPlane
        args={[4.2, 4.2]}
        map={tableTex}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        fog={false}
      />
      {/* Sculpted 3D burgundy Rubaiyat book resting cleanly inward on left edge */}
      <group position={[-1.28, 0.09, 0.18]} rotation={[0, 0.12, 0]}>
        <mesh geometry={bookGeo}>
          <meshStandardMaterial color="#6D2229" roughness={0.58} />
        </mesh>
        <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.52, 0.84]} />
          <meshBasicMaterial color="#4D171C" />
        </mesh>
        <mesh position={[0, 0.088, -0.14]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.38, 0.14]} />
          <meshBasicMaterial color="#E6BF63" />
        </mesh>
      </group>

      {/* Detailed 3D Brass Magnifier resting cleanly inward on right edge */}
      <group position={[1.22, 0.08, 0.62]} rotation={[0, -0.52, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.27, 0.042, 14, 28]} />
          <meshStandardMaterial color="#E2B755" metalness={0.68} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.24, 24]} />
          <meshBasicMaterial color="#8AC4DC" transparent opacity={0.22} />
        </mesh>
        <mesh position={[0, 0, 0.54]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.048, 0.56, 12]} />
          <meshStandardMaterial color="#3B271B" roughness={0.72} />
        </mesh>
      </group>

      {/* Clean NOINK golden padlock emblem settling softly near bottom corner (NO wireframe lines!) */}
      {lockOpacity > 0.01 && (
        <NoInkPlane
          args={[0.78, 0.78]}
          map={padlockTex}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0.74, 0.06, 0.84]}
          opacity={0.72 * lockOpacity}
          fog={false}
          depthWrite={false}
        />
      )}

      <NoInkPlane
        args={[3.6, 3.6]}
        map={beamTex}
        position={[0, 1.8, -0.8]}
        opacity={0.18}
        additive
        depthWrite={false}
      />
      <FloatingMotes sec={sec} count={16} color="#F2C94C" opacity={0.22} area={[3.4, 2.0, 3.4]} center={[0, 1.2, 0]} />
    </group>
  );
};
