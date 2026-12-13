import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import {
  ToneMappingEffect,
  ToneMappingMode,
  type EffectComposer as EffectComposerImpl,
} from "postprocessing";
import { usePostComposerSync } from "../../lib/postSync";
import { frameAt } from "../../lib/timing";
import { DynamicSubtitle } from "../../subtitles/DynamicSubtitle";
import type { SubtitlePresetId } from "../../subtitles/subtitle.types";
import { InkPass, NOINK } from "../bridge/ink";
import {
  drawCaretakerBackWalk,
  drawCaretakerOTS,
  drawCaretakerPortrait,
  drawCaretakerSideListen,
  drawHandWithKey,
  type CaretakerExpr,
  type LightTheme,
} from "./characters";
import { EP001_VIDEO_FRAMES, EP001_WORDS } from "./ep001Words";
import {
  drawPhoneScreen,
  makeCorridorFloorTex,
  makeCorridorWallTex,
  makeDampRoomWallTex,
  makeDoorTex,
  makeKeyholeWallTex,
  makeKnockRingTex,
  makeLightBeamTex,
  makeRadialGlowTex,
  makeRoomFloorTex,
  makeWallClockTex,
} from "./textures";

export { EP001_VIDEO_FRAMES };

export interface Ep001Props {
  audioFile?: string;
  subtitleEnabled?: boolean;
  subtitlePreset?: SubtitlePresetId;
  showSafeZoneGuides?: boolean;
  /** Disable audio when rendering rapid preview stills only if needed */
  muteAudio?: boolean;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Exact knock strike timestamps (seconds), synchronized 1:1 with audio_cue_sheet.json */
const KNOCK_GROUPS: Array<{ times: number[]; strength: number }> = [
  { times: [3.68, 4.04, 4.4], strength: 0.48 },
  { times: [11.78, 12.14, 12.5], strength: 0.42 },
  { times: [25.24, 25.62, 26.0], strength: 1.0 },
  { times: [68.82, 69.2, 69.58], strength: 1.35 },
];

const evalKnockImpulse = (sec: number): { hit: number; ringT: number; strength: number } => {
  let bestHit = 0;
  let bestRingT = -1;
  let bestStrength = 0;
  for (const grp of KNOCK_GROUPS) {
    for (const kt of grp.times) {
      const dt = sec - kt;
      if (dt >= 0 && dt < 0.34) {
        const hit = Math.exp(-dt * 19.0) * Math.cos(dt * 68.0) * grp.strength;
        if (Math.abs(hit) > Math.abs(bestHit)) bestHit = hit;
        const rt = dt / 0.34;
        if (bestRingT < 0 || rt < bestRingT) {
          bestRingT = rt;
          bestStrength = grp.strength;
        }
      }
    }
  }
  return { hit: bestHit, ringT: bestRingT, strength: bestStrength };
};

const makeDynamicCanvas = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
};

/** Subtle deterministic electrical flicker for boarding-house corridor lamp (zero strobing). */
const lampFlicker = (sec: number): number => {
  let f =
    0.96 +
    0.025 * Math.sin(sec * 2.7) +
    0.015 * Math.sin(sec * 7.3 + 1.4);
  // Brief subtle dip at 15.8s and chilling dip near end at 81.45s
  if (sec > 15.65 && sec < 15.95) {
    f -= 0.24 * Math.sin(((sec - 15.65) / 0.3) * Math.PI);
  }
  if (sec > 63.6 && sec < 63.92) {
    f -= 0.28 * Math.sin(((sec - 63.6) / 0.32) * Math.PI);
  }
  if (sec > 81.35 && sec < 81.75) {
    f -= 0.42 * Math.sin(((sec - 81.35) / 0.4) * Math.PI);
  }
  return Math.max(0.45, f);
};

const Ep001World: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;

  // Build reusable procedural textures & dynamic 2D editorial canvases once
  const res = useMemo(() => {
    const corrWall = makeCorridorWallTex(4);
    const corrWallShort = makeCorridorWallTex(1);
    const corrFloor = makeCorridorFloorTex(2.2, 12);
    const roomWall = makeDampRoomWallTex(false);
    const roomWallGhost = makeDampRoomWallTex(true);
    const roomFloor = makeRoomFloorTex();
    const door7Sealed = makeDoorTex({ roomLabel: "7", sealed: true, tornSeal: false });
    const door7Torn = makeDoorTex({ roomLabel: "7", sealed: true, tornSeal: true });
    const door5 = makeDoorTex({ roomLabel: "5", sealed: false });
    const door6 = makeDoorTex({ roomLabel: "6", sealed: false });
    const door8 = makeDoorTex({ roomLabel: "8", sealed: false });
    const clockFace = makeWallClockTex();
    const keyholeWall = makeKeyholeWallTex();
    const beamAmber = makeLightBeamTex(245, 178, 92);
    const beamCyan = makeLightBeamTex(96, 222, 255);
    const beamCrimson = makeLightBeamTex(228, 72, 86);
    const shadowDisk = makeRadialGlowTex(6, 10, 18, 0.72);
    const glowAmber = makeRadialGlowTex(248, 176, 86, 0.65);
    const glowCyan = makeRadialGlowTex(92, 222, 255, 0.85);
    const glowCrimson = makeRadialGlowTex(226, 66, 82, 0.7);
    const dustSprite = makeRadialGlowTex(255, 238, 204, 0.85);
    const knockRing = makeKnockRingTex();

    // Dynamic Canvas2D editorial actors & phone display
    const backWalk = makeDynamicCanvas(600, 1000);
    const sideListen = makeDynamicCanvas(600, 1000);
    const portrait = makeDynamicCanvas(720, 1080);
    const handKey = makeDynamicCanvas(800, 920);
    const ots = makeDynamicCanvas(600, 900);
    const phoneScreen = makeDynamicCanvas(512, 896);

    return {
      corrWall,
      corrWallShort,
      corrFloor,
      roomWall,
      roomWallGhost,
      roomFloor,
      door7Sealed,
      door7Torn,
      door5,
      door6,
      door8,
      clockFace,
      keyholeWall,
      beamAmber,
      beamCyan,
      beamCrimson,
      shadowDisk,
      glowAmber,
      glowCyan,
      glowCrimson,
      dustSprite,
      knockRing,
      backWalk,
      sideListen,
      portrait,
      handKey,
      ots,
      phoneScreen,
    };
  }, []);

  // Construct all 5 lightweight 3D stages inside one shared root group
  const stages = useMemo(() => {
    const root = new THREE.Group();

    // =========================================================================
    // STAGE 1: CORRIDOR + ATTACHED ROOM 7 DOORWAY (S01, S03, S04, S05, S08, S12B, S13, S14B)
    // =========================================================================
    const corridor = new THREE.Group();
    corridor.name = "stage_corridor";

    // Floor (diagonal checkerboard tiles for strong vertical 9:16 perspective)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 20),
      new THREE.MeshLambertMaterial({ map: res.corrFloor, color: "#D6DFEC" }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2.0);
    corridor.add(floor);

    // Ceiling
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 20),
      new THREE.MeshLambertMaterial({ color: "#1A2536" }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 3.6, 2.0);
    corridor.add(ceil);

    // Side corridor walls (x = +-1.48)
    const wallMatL = new THREE.MeshLambertMaterial({ map: res.corrWall });
    const wallMatR = new THREE.MeshLambertMaterial({ map: res.corrWall });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.6), wallMatL);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-1.48, 1.8, 2.0);
    corridor.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.6), wallMatR);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(1.48, 1.8, 2.0);
    corridor.add(rightWall);

    // Far opposite end wall (z = +11.8, seen in S12B OTS look-back down empty corridor!)
    const farEndWall = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.6),
      new THREE.MeshLambertMaterial({ map: res.corrWallShort, color: "#90A4BF" }),
    );
    farEndWall.rotation.y = Math.PI;
    farEndWall.position.set(0, 1.8, 11.8);
    corridor.add(farEndWall);

    // Dim high barred transom window on far end wall (z = +11.74) giving cool moonlight anchor
    const farWin = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.68),
      new THREE.MeshBasicMaterial({ color: "#4D73A6" }),
    );
    farWin.rotation.y = Math.PI;
    farWin.position.set(0, 2.58, 11.74);
    farWin.layers.set(NOINK);
    corridor.add(farWin);
    const barMat = new THREE.MeshBasicMaterial({ color: "#141A26" });
    for (const bx of [-0.58, -0.22, 0.22, 0.58]) {
      const vb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.04), barMat);
      vb.position.set(bx, 2.58, 11.71);
      corridor.add(vb);
    }
    for (const by of [2.24, 2.58, 2.92]) {
      const hb = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.045, 0.04), barMat);
      hb.position.set(0, by, 11.71);
      corridor.add(hb);
    }

    // Architectural ceiling rafters & side pilasters (strong rhythm + Z-sandwich parallax!)
    const timberMat = new THREE.MeshLambertMaterial({ color: "#1B1E28" });
    for (const bz of [-4.2, -1.2, 1.8, 4.8, 7.8, 10.6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.2, 0.22), timberMat);
      beam.position.set(0, 3.5, bz);
      corridor.add(beam);
      for (const sx of [-1.42, 1.42]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.6, 0.18), timberMat);
        pil.position.set(sx, 1.8, bz);
        corridor.add(pil);
      }
    }

    // Neighboring doors along corridor sides (5, 6, 8)
    const addSideDoor = (side: -1 | 1, z: number, tex: THREE.CanvasTexture) => {
      const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.48, 1.24), timberMat);
      frameMesh.position.set(side * 1.44, 1.24, z);
      corridor.add(frameMesh);
      const leaf = new THREE.Mesh(
        new THREE.PlaneGeometry(1.08, 2.34),
        new THREE.MeshLambertMaterial({ map: tex, color: "#B8C2D1" }),
      );
      leaf.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      leaf.position.set(side * 1.37, 1.18, z);
      corridor.add(leaf);
    };
    addSideDoor(-1, -2.6, res.door6);
    addSideDoor(1, 0.3, res.door8);
    addSideDoor(-1, 3.3, res.door5);
    addSideDoor(1, 6.3, res.door6);

    // Back wall around Room 7 doorway (z = -6.0) with REAL cutout opening [-0.60..+0.60, 0..2.42]
    const backWallMat = new THREE.MeshLambertMaterial({ map: res.corrWallShort });
    const bwLeft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.18), backWallMat);
    bwLeft.position.set(-1.075, 1.8, -6.0);
    corridor.add(bwLeft);
    const bwRight = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.18), backWallMat);
    bwRight.position.set(1.075, 1.8, -6.0);
    corridor.add(bwRight);
    const bwTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.18, 0.18), backWallMat);
    bwTop.position.set(0, 3.01, -6.0);
    corridor.add(bwTop);

    // Room 7 heavy timber doorway jamb architrave
    const jambMat = new THREE.MeshLambertMaterial({ color: "#231B18" });
    const jL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.52, 0.26), jambMat);
    jL.position.set(-0.62, 1.26, -5.98);
    corridor.add(jL);
    const jR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.52, 0.26), jambMat);
    jR.position.set(0.62, 1.26, -5.98);
    corridor.add(jR);
    const jT = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.28), jambMat);
    jT.position.set(0, 2.48, -5.98);
    corridor.add(jT);

    // Attached real 3D dark interior of Room 7 behind doorway (z = -6.1..-10.6)
    const backRoomFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 4.6),
      new THREE.MeshLambertMaterial({ map: res.roomFloor, color: "#7C95B0" }),
    );
    backRoomFloor.rotation.x = -Math.PI / 2;
    backRoomFloor.position.set(0, 0.004, -8.35);
    corridor.add(backRoomFloor);
    const backRoomWall = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.4),
      new THREE.MeshLambertMaterial({ map: res.roomWallGhost, color: "#607790" }),
    );
    backRoomWall.position.set(0, 1.7, -10.5);
    corridor.add(backRoomWall);
    const brL = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 3.4),
      new THREE.MeshLambertMaterial({ map: res.roomWall, color: "#526880" }),
    );
    brL.rotation.y = Math.PI / 2;
    brL.position.set(-1.85, 1.7, -8.35);
    corridor.add(brL);
    const brR = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 3.4),
      new THREE.MeshLambertMaterial({ map: res.roomWall, color: "#526880" }),
    );
    brR.rotation.y = -Math.PI / 2;
    brR.position.set(1.85, 1.7, -8.35);
    corridor.add(brR);
    // Faint cold phone speck inside attached Room 7 (visible only when door cracks open)
    const innerRoomLight = new THREE.PointLight("#4AA8C8", 1.8, 6.5, 1.8);
    innerRoomLight.position.set(0, 0.65, -8.3);
    corridor.add(innerRoomLight);

    // Hinged Room 7 door pivot (left jamb x = -0.56, z = -6.0)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.56, 0, -5.99);
    const doorFrontMat = new THREE.MeshLambertMaterial({ map: res.door7Sealed });
    const doorEdgeMat = new THREE.MeshLambertMaterial({ color: "#221814" });
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 2.38, 0.075),
      [doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat, doorFrontMat, doorFrontMat],
    );
    doorLeaf.position.set(0.56, 1.2, 0);
    doorPivot.add(doorLeaf);
    // 3D brass doorknob
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 12, 10),
      new THREE.MeshLambertMaterial({ color: "#D4A754" }),
    );
    knob.position.set(0.96, 1.15, 0.068);
    doorPivot.add(knob);
    corridor.add(doorPivot);

    // Eerie under-door light slit + floor spill glow (offset safely above floor y = 0.016)
    const underSlitMat = new THREE.MeshBasicMaterial({
      color: "#7AD6F0",
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const underSlit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.036), underSlitMat);
    underSlit.position.set(0, 0.024, -5.93);
    underSlit.layers.set(NOINK);
    corridor.add(underSlit);

    const floorSpillMat = new THREE.MeshBasicMaterial({
      map: res.glowCyan,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const floorSpill = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.1), floorSpillMat);
    floorSpill.rotation.x = -Math.PI / 2;
    floorSpill.position.set(0, 0.018, -5.45);
    floorSpill.layers.set(NOINK);
    corridor.add(floorSpill);

    // Subtle knock shockwave ripple rings on Room 7 door face (NOINK + additive)
    const knockRingMat = new THREE.MeshBasicMaterial({
      map: res.knockRing,
      color: "#F6BE78",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const knockRingMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), knockRingMat);
    knockRingMesh.position.set(0.02, 1.48, -5.88);
    knockRingMesh.layers.set(NOINK);
    corridor.add(knockRingMesh);

    // Two hanging vintage corridor pendant lamps (z = -4.2 hero & z = +3.2 rear)
    const makeLamp = (zPos: number) => {
      const piv = new THREE.Group();
      piv.position.set(0, 3.55, zPos);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), timberMat);
      cord.position.y = -0.325;
      piv.add(cord);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.16, 14, 1, true),
        new THREE.MeshLambertMaterial({ color: "#1A2029", side: THREE.DoubleSide }),
      );
      shade.position.y = -0.66;
      piv.add(shade);
      const bulbMat = new THREE.MeshBasicMaterial({ color: "#FFD995" });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), bulbMat);
      bulb.position.y = -0.73;
      bulb.layers.set(NOINK);
      piv.add(bulb);
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          map: res.glowAmber,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.position.y = -0.73;
      halo.layers.set(NOINK);
      piv.add(halo);
      const beamMat = new THREE.MeshBasicMaterial({
        map: res.beamAmber,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.0), beamMat);
      beam.position.set(0, -1.96, 0);
      beam.layers.set(NOINK);
      piv.add(beam);
      corridor.add(piv);
      return { piv, bulbMat, beamMat, halo };
    };
    const lampNear = makeLamp(-4.2);
    const lampMid = makeLamp(3.2);
    const lampFar = makeLamp(9.2);

    // Subtle crimson twist accent beam over Room 7 (off until S13/S14)
    const crimsonBeamMat = new THREE.MeshBasicMaterial({
      map: res.beamCrimson,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const crimsonBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.1), crimsonBeamMat);
    crimsonBeam.position.set(0, 1.55, -5.65);
    crimsonBeam.layers.set(NOINK);
    corridor.add(crimsonBeam);

    // Corridor lights (rich lifted cool slate-indigo ambient + warm directional sodium lamps)
    const corrHemi = new THREE.HemisphereLight("#7CA6DE", "#1E2A42", 1.12);
    corridor.add(corrHemi);
    const corrFill = new THREE.DirectionalLight("#7FA8E0", 0.78);
    corrFill.position.set(-1.5, 3.2, 4.0);
    corridor.add(corrFill);
    const ptNear = new THREE.PointLight("#F2BA6E", 12.5, 11.0, 1.5);
    ptNear.position.set(0, 2.74, -4.2);
    corridor.add(ptNear);
    const ptMid = new THREE.PointLight("#EAB062", 8.8, 10.5, 1.55);
    ptMid.position.set(0, 2.74, 3.2);
    corridor.add(ptMid);
    const ptFar = new THREE.PointLight("#9AB2D4", 6.5, 9.5, 1.5);
    ptFar.position.set(0, 2.74, 9.2);
    corridor.add(ptFar);
    const ptTwist = new THREE.PointLight("#D93F4C", 0, 7.5, 1.5);
    ptTwist.position.set(0.35, 2.05, -4.9);
    corridor.add(ptTwist);

    // Character billboards on NOINK layer + grounded contact shadow
    const contactMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.45),
      new THREE.MeshBasicMaterial({ map: res.shadowDisk, transparent: true, depthWrite: false }),
    );
    contactMesh.rotation.x = -Math.PI / 2;
    contactMesh.position.set(0, 0.015, -3.5);
    contactMesh.layers.set(NOINK);
    corridor.add(contactMesh);

    const charH = 1.92;
    const backCard = new THREE.Mesh(
      new THREE.PlaneGeometry(charH * 0.6, charH),
      new THREE.MeshBasicMaterial({ map: res.backWalk.tex, transparent: true, alphaTest: 0.05 }),
    );
    backCard.layers.set(NOINK);
    corridor.add(backCard);

    const sideCard = new THREE.Mesh(
      new THREE.PlaneGeometry(charH * 0.6, charH),
      new THREE.MeshBasicMaterial({ map: res.sideListen.tex, transparent: true, alphaTest: 0.05 }),
    );
    sideCard.layers.set(NOINK);
    corridor.add(sideCard);

    const otsCard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 1.92),
      new THREE.MeshBasicMaterial({
        map: res.ots.tex,
        transparent: true,
        alphaTest: 0.05,
        side: THREE.DoubleSide,
      }),
    );
    otsCard.layers.set(NOINK);
    corridor.add(otsCard);

    // Deterministic corridor dust motes
    const dustGroup = new THREE.Group();
    const dustGeo = new THREE.PlaneGeometry(0.055, 0.055);
    const dustMat = new THREE.MeshBasicMaterial({
      map: res.dustSprite,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(dustGeo, dustMat);
      const bx = Math.sin(i * 19.7) * 1.15;
      const by = 0.45 + ((i * 0.37) % 2.65);
      const bz = -5.5 + ((i * 0.62) % 12.5);
      m.position.set(bx, by, bz);
      m.userData = { bx, by, bz, ph: i * 1.37 };
      m.layers.set(NOINK);
      dustGroup.add(m);
    }
    corridor.add(dustGroup);

    // Subtle door base wall clock seen high on left wall in corridor for continuity
    const miniClock = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 24),
      new THREE.MeshBasicMaterial({ map: res.clockFace }),
    );
    miniClock.rotation.y = Math.PI / 2;
    miniClock.position.set(-1.45, 2.55, -4.7);
    miniClock.layers.set(NOINK);
    corridor.add(miniClock);

    root.add(corridor);

    // =========================================================================
    // STAGE 2: VINTAGE WALL CLOCK 02:13 CLOSE-UP (S02)
    // =========================================================================
    const clockStage = new THREE.Group();
    clockStage.name = "stage_clock";
    const cwWall = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 6.5),
      new THREE.MeshLambertMaterial({ map: res.corrWallShort, color: "#B8C7DB" }),
    );
    cwWall.position.set(0, 0, -0.15);
    clockStage.add(cwWall);
    // Decorative ceiling crown beam & vertical electrical conduit pipe
    const cwBeam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.34, 0.3), timberMat);
    cwBeam.position.set(0, 1.58, -0.02);
    clockStage.add(cwBeam);
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 5.2, 8),
      new THREE.MeshLambertMaterial({ color: "#283242" }),
    );
    conduit.position.set(0.95, 0, -0.11);
    clockStage.add(conduit);
    // 3D clock drum + dial + animated crimson second hand
    const clockDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.72, 0.14, 40),
      new THREE.MeshLambertMaterial({ color: "#221E24" }),
    );
    clockDrum.rotation.x = Math.PI / 2;
    clockDrum.position.set(0, 0.34, -0.08);
    clockStage.add(clockDrum);
    const clockDropShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({ map: res.shadowDisk, transparent: true, depthWrite: false }),
    );
    clockDropShadow.position.set(0.08, 0.25, -0.13);
    clockDropShadow.layers.set(NOINK);
    clockStage.add(clockDropShadow);
    const clockDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 40),
      new THREE.MeshLambertMaterial({ map: res.clockFace }),
    );
    clockDial.position.set(0, 0.34, 0.0);
    clockDial.layers.set(NOINK);
    clockStage.add(clockDial);
    // Second hand pivot
    const secHandPivot = new THREE.Group();
    secHandPivot.position.set(0, 0.34, 0.025);
    const secHandMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.56, 0.008),
      new THREE.MeshBasicMaterial({ color: "#C93542" }),
    );
    secHandMesh.position.y = 0.21;
    secHandMesh.layers.set(NOINK);
    secHandPivot.add(secHandMesh);
    const capPin = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 16),
      new THREE.MeshBasicMaterial({ color: "#C93542" }),
    );
    capPin.position.z = 0.008;
    capPin.layers.set(NOINK);
    secHandPivot.add(capPin);
    clockStage.add(secHandPivot);

    // Diagonal amber shaft over clock wall
    const cwBeamLight = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.8),
      new THREE.MeshBasicMaterial({
        map: res.beamAmber,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    cwBeamLight.position.set(-0.2, 0.55, 0.25);
    cwBeamLight.rotation.z = -0.35;
    cwBeamLight.layers.set(NOINK);
    clockStage.add(cwBeamLight);

    clockStage.add(new THREE.HemisphereLight("#7E9EC9", "#1B2332", 0.95));
    const cwKey = new THREE.PointLight("#F6BA68", 12, 9, 1.3);
    cwKey.position.set(-1.3, 1.6, 1.8);
    clockStage.add(cwKey);
    root.add(clockStage);

    // =========================================================================
    // STAGE 3: MACRO TREMBLING HAND + BRASS SPARE KEY "7" (S07)
    // =========================================================================
    const keyStage = new THREE.Group();
    keyStage.name = "stage_key";
    const keyBg = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 4.4),
      new THREE.MeshLambertMaterial({ map: res.keyholeWall, color: "#D6C4B2" }),
    );
    keyBg.position.set(0.28, 0.54, -0.35);
    keyStage.add(keyBg);
    // Dark vertical door jamb edge on right for parallax depth
    const keyJamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.4, 0.25), jambMat);
    keyJamb.position.set(1.48, 0.2, -0.25);
    keyStage.add(keyJamb);
    const handPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 2.2),
      new THREE.MeshBasicMaterial({ map: res.handKey.tex, transparent: true, alphaTest: 0.05 }),
    );
    handPlane.position.set(-0.42, 0.02, 0.12);
    handPlane.layers.set(NOINK);
    keyStage.add(handPlane);

    const keyBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.6),
      new THREE.MeshBasicMaterial({
        map: res.beamAmber,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    keyBeam.position.set(-0.1, 0.7, 0.4);
    keyBeam.rotation.z = -0.25;
    keyBeam.layers.set(NOINK);
    keyStage.add(keyBeam);

    keyStage.add(new THREE.HemisphereLight("#7C98BF", "#1E1918", 0.95));
    const keyLamp = new THREE.PointLight("#F8BC66", 13.5, 9, 1.3);
    keyLamp.position.set(-0.8, 1.5, 1.9);
    keyStage.add(keyLamp);
    root.add(keyStage);

    // =========================================================================
    // STAGE 4: EMPTY DAMP ROOM 7 + OLD SMARTPHONE (S09, S10, S11)
    // =========================================================================
    const roomStage = new THREE.Group();
    roomStage.name = "stage_room";
    const rFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 5.4),
      new THREE.MeshLambertMaterial({ map: res.roomFloor, color: "#E4EEFA" }),
    );
    rFloor.rotation.x = -Math.PI / 2;
    rFloor.position.set(0, 0, 0);
    roomStage.add(rFloor);
    const rCeil = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 5.4),
      new THREE.MeshLambertMaterial({ color: "#1F2E42" }),
    );
    rCeil.rotation.x = Math.PI / 2;
    rCeil.position.set(0, 3.3, 0);
    roomStage.add(rCeil);
    const rBack = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.3),
      new THREE.MeshLambertMaterial({ map: res.roomWallGhost, color: "#E2ECF8" }),
    );
    rBack.position.set(0, 1.65, -2.5);
    roomStage.add(rBack);
    const rLeft = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 3.3),
      new THREE.MeshLambertMaterial({ map: res.roomWall, color: "#CFE0F2" }),
    );
    rLeft.rotation.y = Math.PI / 2;
    rLeft.position.set(-2.1, 1.65, 0);
    roomStage.add(rLeft);
    const rRight = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 3.3),
      new THREE.MeshLambertMaterial({ map: res.roomWall, color: "#CFE0F2" }),
    );
    rRight.rotation.y = -Math.PI / 2;
    rRight.position.set(2.1, 1.65, 0);
    roomStage.add(rRight);

    // Foreground doorway framing jambs in S09 (real Z-sandwich depth!)
    const fgDoorFrame = new THREE.Group();
    const fgL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.2), jambMat);
    fgL.position.set(-1.35, 1.7, 2.35);
    fgDoorFrame.add(fgL);
    const fgR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.2), jambMat);
    fgR.position.set(1.35, 1.7, 2.35);
    fgDoorFrame.add(fgR);
    // Faint warm amber hallway light spill stopping sharply at the threshold
    const threshSpill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.3),
      new THREE.MeshBasicMaterial({
        map: res.glowAmber,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    threshSpill.rotation.x = -Math.PI / 2;
    threshSpill.position.set(0, 0.012, 1.85);
    threshSpill.layers.set(NOINK);
    fgDoorFrame.add(threshSpill);
    roomStage.add(fgDoorFrame);

    // Dead empty ceiling bulb socket (no bulb)
    const deadCord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), timberMat);
    deadCord.position.set(0, 3.07, -0.5);
    roomStage.add(deadCord);
    const deadSock = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 10), timberMat);
    deadSock.position.set(0, 2.82, -0.5);
    roomStage.add(deadSock);

    // Old cracked smartphone lying on cold cement floor at (0, 0.02, -0.15)
    const phoneGroup = new THREE.Group();
    phoneGroup.position.set(0, 0.02, -0.15);
    const pBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.032, 0.66),
      new THREE.MeshLambertMaterial({ color: "#151A22" }),
    );
    phoneGroup.add(pBody);
    const pBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.008, 0.635),
      new THREE.MeshLambertMaterial({ color: "#0D1117" }),
    );
    pBezel.position.y = 0.018;
    phoneGroup.add(pBezel);
    // High-res glowing screen plane offset cleanly above bezel (+0.025)
    const pScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.31, 0.54),
      new THREE.MeshBasicMaterial({ map: res.phoneScreen.tex }),
    );
    pScreen.rotation.x = -Math.PI / 2;
    pScreen.position.set(0, 0.026, -0.004);
    pScreen.layers.set(NOINK);
    phoneGroup.add(pScreen);
    // Tiny speaker slot & home button
    const pBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.004, 0.022),
      new THREE.MeshLambertMaterial({ color: "#293240" }),
    );
    pBtn.position.set(0, 0.024, 0.292);
    phoneGroup.add(pBtn);
    roomStage.add(phoneGroup);

    // Phone cyan radial floor glow pool & subtle upward light cone
    const phoneShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.86),
      new THREE.MeshBasicMaterial({ map: res.shadowDisk, transparent: true, depthWrite: false }),
    );
    phoneShadow.rotation.x = -Math.PI / 2;
    phoneShadow.position.set(0.02, 0.008, -0.13);
    phoneShadow.layers.set(NOINK);
    roomStage.add(phoneShadow);

    const phonePoolMat = new THREE.MeshBasicMaterial({
      map: res.glowCyan,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const phonePool = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.3), phonePoolMat);
    phonePool.rotation.x = -Math.PI / 2;
    phonePool.position.set(0, 0.011, -0.15);
    phonePool.layers.set(NOINK);
    roomStage.add(phonePool);

    const phoneConeMat = new THREE.MeshBasicMaterial({
      map: res.beamCyan,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const phoneCone = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.55), phoneConeMat);
    phoneCone.position.set(0, 0.78, -0.15);
    phoneCone.rotation.z = Math.PI; // brighter near floor screen, fades upward!
    phoneCone.layers.set(NOINK);
    roomStage.add(phoneCone);

    // Floating room dust motes
    const roomDust = new THREE.Group();
    const rDustMat = new THREE.MeshBasicMaterial({
      map: res.glowCyan,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.042), rDustMat);
      const bx = Math.sin(i * 15.1) * 1.3;
      const by = 0.2 + ((i * 0.21) % 2.1);
      const bz = -1.7 + ((i * 0.34) % 3.0);
      m.position.set(bx, by, bz);
      m.userData = { bx, by, bz, ph: i * 1.1 };
      m.layers.set(NOINK);
      roomDust.add(m);
    }
    roomStage.add(roomDust);

    const roomHemi = new THREE.HemisphereLight("#8AB4E0", "#2A3B54", 1.35);
    roomStage.add(roomHemi);
    const roomDir = new THREE.DirectionalLight("#8EB8E5", 1.45);
    roomDir.position.set(-0.8, 2.6, 3.2);
    roomStage.add(roomDir);
    const roomBackAmber = new THREE.PointLight("#F0B462", 14.0, 9.5, 1.15);
    roomBackAmber.position.set(0, 1.95, 1.55);
    roomStage.add(roomBackAmber);
    const roomColdFill = new THREE.PointLight("#6BA0CC", 11.5, 9.0, 1.2);
    roomColdFill.position.set(0, 1.75, -0.95);
    roomStage.add(roomColdFill);
    const phoneLight = new THREE.PointLight("#5EDBFA", 0, 5.5, 1.4);
    phoneLight.position.set(0, 0.42, -0.15);
    roomStage.add(phoneLight);
    root.add(roomStage);

    // =========================================================================
    // STAGE 5: DRAMATIC EDITORIAL PORTRAIT CHAMBER (S06, S12A, S14A)
    // =========================================================================
    const portStage = new THREE.Group();
    portStage.name = "stage_portrait";
    const pBackWall = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 6.4),
      new THREE.MeshLambertMaterial({ map: res.corrWallShort, color: "#7E94B0" }),
    );
    pBackWall.position.set(0, 0.2, -1.6);
    portStage.add(pBackWall);
    // Out-of-center vertical wood doorframe edge behind shoulder for depth parallax
    const pDoorEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 5.8, 0.22),
      new THREE.MeshLambertMaterial({ color: "#2A1F1B" }),
    );
    pDoorEdge.position.set(0.95, 0.2, -1.1);
    portStage.add(pDoorEdge);
    const pDoorPlaqueTint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.24),
      new THREE.MeshBasicMaterial({ color: "#9C7332" }),
    );
    pDoorPlaqueTint.position.set(1.22, 0.82, -0.96);
    pDoorPlaqueTint.layers.set(NOINK);
    portStage.add(pDoorPlaqueTint);

    const pBeamMat = new THREE.MeshBasicMaterial({
      map: res.beamAmber,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.6), pBeamMat);
    pBeam.position.set(0.55, 0.6, -0.65);
    pBeam.rotation.z = 0.22;
    pBeam.layers.set(NOINK);
    portStage.add(pBeam);

    const pGlowMat = new THREE.MeshBasicMaterial({
      map: res.glowAmber,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), pGlowMat);
    pGlow.position.set(0.0, 0.35, -0.9);
    pGlow.layers.set(NOINK);
    portStage.add(pGlow);

    const portCard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.68, 2.52),
      new THREE.MeshBasicMaterial({ map: res.portrait.tex, transparent: true, alphaTest: 0.05 }),
    );
    portCard.position.set(0, -0.02, 0.0);
    portCard.layers.set(NOINK);
    portStage.add(portCard);

    const portHemi = new THREE.HemisphereLight("#6888B8", "#121826", 0.78);
    portStage.add(portHemi);
    const portKey = new THREE.PointLight("#F5B05A", 8, 8, 1.4);
    portKey.position.set(1.4, 1.3, 0.8);
    portStage.add(portKey);
    root.add(portStage);

    return {
      root,
      corridor,
      doorPivot,
      doorFrontMat,
      underSlitMat,
      floorSpillMat,
      knockRingMesh,
      knockRingMat,
      lampNear,
      lampMid,
      lampFar,
      crimsonBeamMat,
      corrHemi,
      ptNear,
      ptMid,
      ptFar,
      ptTwist,
      innerRoomLight,
      contactMesh,
      backCard,
      sideCard,
      otsCard,
      dustGroup,
      clockStage,
      secHandPivot,
      keyStage,
      handPlane,
      roomStage,
      fgDoorFrame,
      phoneGroup,
      phonePoolMat,
      phoneConeMat,
      phoneLight,
      roomHemi,
      roomDir,
      roomBackAmber,
      roomColdFill,
      roomDust,
      rDustMat,
      portStage,
      pBackWall,
      pDoorEdge,
      pDoorPlaqueTint,
      pBeam,
      pBeamMat,
      pGlow,
      pGlowMat,
      portCard,
      portKey,
    };
  }, [res]);

  // Subtle editorial 3D world ink pass (characters live on NOINK so never double-outlined)
  const composerRef = useRef<EffectComposerImpl | null>(null);
  usePostComposerSync(composerRef, 3);

  const postFx = useMemo(() => {
    const ink = new InkPass(scene, camera as THREE.PerspectiveCamera, {
      color: "#0A0E17",
      strength: 0.58,
      widthNear: 2.3,
      widthFar: 1.0,
      distNear: 2.2,
      distFar: 18,
      fadeNear: 14,
      fadeFar: 30,
      creaseScale: 0.65,
    });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    return { ink, tone };
  }, [camera, scene]);

  useEffect(() => {
    return () => {
      postFx.ink.dispose();
      Object.values(res).forEach((item) => {
        if ("tex" in item) item.tex.dispose();
        else item.dispose();
      });
    };
  }, [postFx, res]);

  // Hide all stages first, then activate the exact shot from absolute timestamp `sec`
  stages.corridor.visible = false;
  stages.clockStage.visible = false;
  stages.keyStage.visible = false;
  stages.roomStage.visible = false;
  stages.portStage.visible = false;

  const cam = camera as THREE.PerspectiveCamera;
  cam.layers.enable(NOINK);

  const flick = lampFlicker(sec);
  const knock = evalKnockImpulse(sec);

  // Subtle deterministic lamp pendulum sway
  const swayA = Math.sin(sec * 0.92) * 0.032;
  stages.lampNear.piv.rotation.z = swayA;
  stages.lampMid.piv.rotation.z = Math.sin(sec * 0.78 + 1.1) * 0.026;
  stages.lampFar.piv.rotation.z = Math.sin(sec * 0.85 + 2.3) * 0.022;

  // Animate corridor dust motes deterministically
  for (const child of stages.dustGroup.children) {
    const { bx, by, bz, ph } = child.userData as {
      bx: number;
      by: number;
      bz: number;
      ph: number;
    };
    const knockDrop = knock.ringT >= 0 ? Math.sin(knock.ringT * Math.PI) * -0.05 * knock.strength : 0;
    child.position.set(
      bx + Math.sin(sec * 0.55 + ph) * 0.09,
      by + Math.cos(sec * 0.42 + ph) * 0.07 + knockDrop,
      bz,
    );
    child.lookAt(cam.position);
  }

  // Default corridor door & lighting reset
  stages.backCard.visible = false;
  stages.sideCard.visible = false;
  stages.otsCard.visible = false;
  stages.contactMesh.visible = false;
  stages.doorPivot.rotation.y = 0;
  stages.doorPivot.position.set(-0.56, 0, -5.99 + Math.max(0, knock.hit) * 0.045);
  stages.doorFrontMat.map = sec >= 36.15 ? res.door7Torn : res.door7Sealed;
  stages.doorFrontMat.needsUpdate = true;
  stages.crimsonBeamMat.opacity = 0;
  stages.ptTwist.intensity = 0;
  stages.corrHemi.intensity = 1.12;
  stages.ptNear.intensity = 12.6 * flick;
  stages.ptNear.color.set("#F2BA6E");
  stages.ptMid.intensity = 8.8 * flick;
  stages.ptFar.intensity = 6.5 * flick;
  stages.lampNear.beamMat.opacity = 0.25 * flick;
  stages.lampMid.beamMat.opacity = 0.2 * flick;
  stages.underSlitMat.opacity = 0.42;
  stages.underSlitMat.color.set("#7FD4EC");
  stages.floorSpillMat.opacity = 0.22;
  stages.innerRoomLight.intensity = 1.6;

  // Knock ring animation on Room 7 door face
  if (knock.ringT >= 0) {
    const s = lerp(0.28, 1.48, easeOutCubic(knock.ringT));
    stages.knockRingMesh.scale.set(s, s, 1);
    stages.knockRingMat.opacity = (1 - knock.ringT) * (1 - knock.ringT) * Math.min(0.65, 0.42 * knock.strength);
    stages.knockRingMat.color.set(sec >= 64.7 ? "#F06A76" : "#F6C27D");
  } else {
    stages.knockRingMat.opacity = 0;
  }

  const blink = (frame % 98) >= 92 && (frame % 98) <= 95;
  const setFog = (hex: string, near: number, far: number) => {
    if (!scene.fog || !(scene.fog instanceof THREE.Fog)) {
      scene.fog = new THREE.Fog(hex, near, far);
    } else {
      scene.fog.color.set(hex);
      scene.fog.near = near;
      scene.fog.far = far;
    }
    scene.background = new THREE.Color(hex);
  };

  // ===========================================================================
  // SHOT ROUTING (100% deterministic from absolute timestamp `sec`)
  // ===========================================================================
  if (sec < 4.95) {
    // S01 — Poster Hook: Lorong Kos & Pintu Kamar 7 Tersegel (0.00 – 4.95s)
    stages.corridor.visible = true;
    setFog("#121C2E", 5.5, 19.0);
    const u = easeInOutSine(sec / 4.95);
    const jolt = knock.hit * 0.018;
    cam.fov = 44;
    cam.position.set(Math.sin(sec * 0.45) * 0.04, 1.48 - u * 0.04 + jolt, lerp(1.05, -0.35, u));
    cam.lookAt(0, 1.32, -6.0);
    stages.underSlitMat.opacity = 0.52 + 0.14 * Math.sin(sec * 2.2);
    stages.floorSpillMat.opacity = 0.3;
  } else if (sec < 7.75) {
    // S02 — Detail Jam Dinding 02:13 (4.95 – 7.75s)
    stages.clockStage.visible = true;
    setFog("#131D2E", 6, 20);
    const u = clamp01((sec - 4.95) / (7.75 - 4.95));
    // Crisp mechanical ticking second hand synchronized to 5.05, 6.05, 7.05s
    const tickBase = Math.floor(sec - 0.05);
    const frac = clamp01((sec - 0.05 - tickBase) / 0.11);
    const spring = frac < 1 ? easeOutCubic(frac) + Math.sin(frac * Math.PI) * 0.09 : 1;
    const displaySec = (tickBase + spring) % 60;
    stages.secHandPivot.rotation.z = -(displaySec / 60) * Math.PI * 2;

    cam.fov = 38;
    cam.position.set(lerp(-0.22, -0.06, u), lerp(0.14, 0.2, u), lerp(3.52, 3.05, u));
    cam.lookAt(0.0, 0.04, 0.0); // frames entire vintage brass clock cleanly above subtitle!
  } else if (sec < 12.9) {
    // S03 — Penjaga Kos Menyusuri Lorong (7.75 – 12.90s)
    stages.corridor.visible = true;
    setFog("#111B2C", 5.0, 18.5);
    const u = clamp01((sec - 7.75) / (12.9 - 7.75));
    const cz = lerp(1.85, -1.65, u);
    const headLook = sec > 11.65 ? smoothstep(11.65, 12.1, sec) * 0.28 : Math.sin(sec * 0.9) * 0.1;
    drawCaretakerBackWalk(res.backWalk.ctx, 600, 1000, {
      walkPhase: (sec - 7.75) * 4.4,
      theme: "amber_hall",
      holdingKeys: true,
      headLook,
    });
    res.backWalk.tex.needsUpdate = true;

    stages.backCard.visible = true;
    stages.backCard.position.set(0.06, 0.96, cz);
    stages.backCard.rotation.y = 0;
    stages.contactMesh.visible = true;
    stages.contactMesh.position.set(0.06, 0.016, cz);

    cam.fov = 45;
    cam.position.set(
      lerp(-0.26, -0.14, u),
      1.38 + Math.sin(sec * 2.2) * 0.015,
      cz + lerp(2.85, 2.35, u),
    );
    cam.lookAt(0.02, 1.18, -6.0);
  } else if (sec < 19.0) {
    // S04 — Pintu Tersegel 3 Tahun (12.90 – 19.00s)
    stages.corridor.visible = true;
    setFog("#0F1828", 4.0, 15.0);
    const u = easeInOutSine((sec - 12.9) / (19.0 - 12.9));
    stages.ptNear.intensity = 12.8 * flick;
    stages.underSlitMat.opacity = 0.65 + 0.18 * Math.sin(sec * 2.8);
    stages.floorSpillMat.opacity = 0.42;
    cam.fov = 40;
    cam.position.set(lerp(-0.56, 0.32, u), lerp(0.76, 1.56, u), lerp(-2.3, -2.95, u));
    cam.lookAt(0.0, lerp(0.95, 1.38, u), -5.98);
  } else if (sec < 26.5) {
    // S05 — Penjaga di Depan Pintu + 3 Ketukan Tajam (19.00 – 26.50s)
    stages.corridor.visible = true;
    setFog("#111A2B", 4.5, 16.0);
    const u = easeInOutSine((sec - 19.0) / (26.5 - 19.0));
    const flinch = clamp01(Math.abs(knock.hit) * 0.95);
    drawCaretakerSideListen(res.sideListen.ctx, 600, 1000, {
      breath: sec * 2.1,
      flinch,
      theme: "amber_hall",
      facing: 1,
      blink,
      expr: sec >= 25.2 ? "shock" : "listening",
    });
    res.sideListen.tex.needsUpdate = true;

    stages.sideCard.visible = true;
    stages.sideCard.position.set(lerp(-0.56, -0.4, smoothstep(19.0, 22.8, sec)), 0.96, -4.65);
    stages.sideCard.rotation.y = 0.16;
    stages.contactMesh.visible = true;
    stages.contactMesh.position.set(stages.sideCard.position.x, 0.016, -4.65);

    const joltX = knock.hit * 0.032;
    const joltY = Math.abs(knock.hit) * 0.02;
    cam.fov = 44;
    cam.position.set(lerp(-0.14, -0.04, u) + joltX, 1.38 + joltY, lerp(-0.68, -1.42, u));
    cam.lookAt(-0.08, 1.18, -5.85);
  } else if (sec < 31.4) {
    // S06 — Reaksi Suara Perempuan (26.50 – 31.40s)
    stages.portStage.visible = true;
    setFog("#0F1726", 4, 15);
    const u = clamp01((sec - 26.5) / (31.4 - 26.5));
    const expr: CaretakerExpr = sec < 27.5 ? "listening" : sec < 29.1 ? "uneasy" : "tremble";
    drawCaretakerPortrait(res.portrait.ctx, 720, 1080, {
      theme: "amber_hall",
      expr,
      blink,
      lookX: lerp(0.55, 0.25, u),
      lookY: -0.05,
      headTurn: lerp(0.18, 0.05, u),
      breath: sec * 2.4,
      rimSide: "right",
      tremble: sec > 29.0 ? 0.35 : 0.0,
      sweat: sec > 28.4,
    });
    res.portrait.tex.needsUpdate = true;

    stages.pBeamMat.map = res.beamAmber;
    stages.pBeamMat.opacity = 0.32 * flick;
    stages.pGlowMat.map = res.glowAmber;
    stages.pGlowMat.opacity = 0.28 * flick;
    stages.pDoorEdge.visible = true;
    stages.pDoorPlaqueTint.visible = true;
    stages.portKey.color.set("#F5B05A");
    stages.portKey.intensity = 10 * flick;
    stages.portKey.position.set(1.4, 1.2, 0.9);
    (stages.pBackWall.material as THREE.MeshLambertMaterial).color.set("#7E94B0");

    // Restrained handheld micro-drift (<= 4 px equiv) with comfortable headroom
    const driftX = Math.sin(sec * 1.9) * 0.015;
    const driftY = Math.cos(sec * 1.45) * 0.012;
    cam.fov = 39;
    cam.position.set(driftX, 0.18 + driftY, lerp(3.16, 2.74, easeInOutSine(u)));
    cam.lookAt(0, -0.04, 0); // frames entire head cleanly above lower-middle subtitle
  } else if (sec < 36.15) {
    // S07 — Close-Up Tangan Gemetar & Kunci Cadangan "7" (31.40 – 36.15s)
    stages.keyStage.visible = true;
    setFog("#121722", 4, 14);
    const u = clamp01((sec - 31.4) / (36.15 - 31.4));
    const insertT = smoothstep(32.2, 36.0, sec);
    // Deterministic realistic hand tremor (intensifies right on "gemetar." ~33.8–35.0s)
    const tremAmp = sec > 33.2 && sec < 35.6 ? 11.5 : 4.5;
    const tx = Math.sin(sec * 29.0) * tremAmp + Math.cos(sec * 47.0) * tremAmp * 0.45;
    const ty = Math.cos(sec * 33.0) * tremAmp * 0.75;
    drawHandWithKey(res.handKey.ctx, 800, 920, {
      trembleX: tx,
      trembleY: ty,
      theme: "amber_hall",
      insertT,
    });
    res.handKey.tex.needsUpdate = true;

    stages.handPlane.position.set(lerp(-0.46, -0.14, easeInOutSine(insertT)), 0.06, 0.12);
    cam.fov = 42;
    cam.position.set(lerp(-0.08, 0.04, u), lerp(-0.02, 0.04, u), lerp(3.45, 2.98, u));
    cam.lookAt(0.05, -0.12, -0.1); // keeps hand, wooden "7" tag, key blade & keyhole completely inside frame!
  } else if (sec < 38.45) {
    // S08 — Pintu Terbuka ke Kegelapan (36.15 – 38.45s)
    stages.corridor.visible = true;
    setFog("#0E1725", 4.0, 14.0);
    const u = clamp01((sec - 36.15) / (38.45 - 36.15));
    // Smooth hinge swing inward starting right on lock click/creak (~37.18s)
    const swing = easeInOutSine(smoothstep(36.95, 38.42, sec));
    stages.doorPivot.rotation.y = swing * 1.08; // opens ~62 deg inward into dark Room 7!
    stages.underSlitMat.opacity = (1 - swing) * 0.45;
    stages.floorSpillMat.opacity = lerp(0.25, 0.06, swing);
    stages.innerRoomLight.intensity = lerp(1.0, 3.2, swing);
    stages.ptNear.intensity = 12.5 * flick;

    cam.fov = 42;
    cam.position.set(lerp(0.16, 0.02, u), 1.38, lerp(-2.75, -4.15, easeInOutSine(u)));
    cam.lookAt(0.0, 1.24, -7.5);
  } else if (sec < 48.85) {
    // S09 — Kamar Kosong & Ponsel Tua di Lantai (38.45 – 48.85s)
    stages.roomStage.visible = true;
    stages.fgDoorFrame.visible = true;
    setFog("#0F1826", 4.2, 12.0);
    const u = easeInOutSine((sec - 38.45) / (48.85 - 38.45));

    drawPhoneScreen(res.phoneScreen.ctx, 512, 896, {
      mode: "off",
      glow: 0,
      msgReveal: 0,
      pulse: 0,
    });
    res.phoneScreen.tex.needsUpdate = true;
    stages.phonePoolMat.opacity = 0;
    stages.phoneConeMat.opacity = 0;
    stages.phoneLight.intensity = 0;
    stages.roomHemi.intensity = 1.65;
    stages.roomDir.intensity = 1.85;
    stages.roomBackAmber.intensity = 16.5;
    stages.roomColdFill.intensity = 14.5;
    stages.rDustMat.opacity = 0.24;
    stages.phoneGroup.rotation.y = 0.22;

    // Start high establishing wide showing stark emptiness (damp plaster walls, ghost bed outline,
    // no furniture/windows), gliding steadily toward the tiny dark old smartphone on the floor!
    setFog("#182538", 5.5, 16.0);
    cam.fov = 52;
    cam.position.set(lerp(-0.2, 0.05, u), lerp(1.92, 1.04, u), lerp(2.12, 0.96, u));
    cam.lookAt(0, lerp(0.82, 0.04, smoothstep(0.15, 0.95, u)), lerp(-1.85, -0.2, u));
  } else if (sec < 54.85) {
    // S10 — Ponsel Tua Menyala di Lantai (48.85 – 54.85s)
    stages.roomStage.visible = true;
    stages.fgDoorFrame.visible = false;
    setFog("#0C1523", 3.2, 9.5);
    const u = easeInOutSine((sec - 48.85) / (54.85 - 48.85));
    // Crisp cyan wake right at 48.98s ("Ponsel itu menyala.")
    const wakeGlow = easeOutCubic(smoothstep(48.95, 49.42, sec));
    const notifPulse = 0.5 + 0.5 * Math.sin((sec - 50.24) * 5.0);
    drawPhoneScreen(res.phoneScreen.ctx, 512, 896, {
      mode: sec >= 48.95 ? "wake" : "off",
      glow: wakeGlow,
      msgReveal: 0,
      pulse: notifPulse,
    });
    res.phoneScreen.tex.needsUpdate = true;

    stages.phoneGroup.rotation.y = 0.16;
    stages.phonePoolMat.opacity = wakeGlow * 0.72;
    stages.phoneConeMat.opacity = wakeGlow * 0.28;
    stages.phoneLight.intensity = wakeGlow * 9.5;
    stages.roomHemi.intensity = lerp(1.2, 0.58, wakeGlow);
    stages.roomDir.intensity = lerp(0.9, 0.3, wakeGlow);
    stages.roomBackAmber.intensity = 1.6;
    stages.roomColdFill.intensity = lerp(6.0, 2.2, wakeGlow);
    stages.rDustMat.opacity = 0.15 + wakeGlow * 0.35;

    cam.fov = 40;
    const angle = lerp(0.32, 0.04, u);
    const dist = lerp(1.42, 0.98, u);
    cam.position.set(Math.sin(angle) * dist, lerp(0.62, 0.94, u), -0.15 + Math.cos(angle) * dist);
    cam.lookAt(0, -0.04, -0.05); // keeps phone centered above subtitle band
  } else if (sec < 60.25) {
    // S11 — Hero Insert Layar Pesan Misterius (54.85 – 60.25s) — 100% crisp & clear of subtitle!
    stages.roomStage.visible = true;
    stages.fgDoorFrame.visible = false;
    setFog("#0A1220", 3, 9);
    const u = clamp01((sec - 54.85) / (60.25 - 54.85));
    const msgRev = easeOutCubic(smoothstep(54.88, 55.28, sec));
    const pulse = 0.5 + 0.5 * Math.sin(sec * 5.5);

    drawPhoneScreen(res.phoneScreen.ctx, 512, 896, {
      mode: "message",
      glow: 1.0,
      msgReveal: msgRev,
      pulse,
    });
    res.phoneScreen.tex.needsUpdate = true;

    stages.phoneGroup.rotation.y = 0;
    stages.phonePoolMat.opacity = 0.85;
    stages.phoneConeMat.opacity = 0.08; // keep screen crystal clear without fog haze!
    stages.phoneLight.intensity = 9.5;
    stages.roomHemi.intensity = 0.52;
    stages.roomDir.intensity = 0.25;
    stages.roomBackAmber.intensity = 0.6;
    stages.roomColdFill.intensity = 1.6;
    stages.rDustMat.opacity = 0.12;

    // Slight sub-impact camera shudder right at 58.68s ("di belakangmu.")
    const impDt = sec - 58.68;
    const impJolt = impDt >= 0 && impDt < 0.45 ? Math.exp(-impDt * 9) * Math.sin(impDt * 42) * 0.01 : 0;

    // Frame ENTIRE phone (status bar + full "02:13" + SMS bubble + dark bezels) inside upper-center
    // (roughly y = 8%..66%), keeping lower subtitle 100% clear below the phone!
    cam.fov = 40;
    const h = lerp(1.5, 1.38, easeInOutSine(u));
    cam.position.set(impJolt, h, 0.04 + impJolt * 0.4);
    cam.lookAt(0, 0.02, -0.01);
  } else if (sec < 62.3) {
    // S12A — Penjaga Menoleh (Cyan Under-Lit) (60.25 – 62.30s)
    stages.portStage.visible = true;
    setFog("#0A1322", 4, 14);
    const u = clamp01((sec - 60.25) / (62.3 - 60.25));
    const turn = easeInOutSine(smoothstep(60.45, 61.85, sec));
    drawCaretakerPortrait(res.portrait.ctx, 720, 1080, {
      theme: "cyan_room",
      expr: "shock",
      blink: false,
      lookX: lerp(0.0, 0.85, turn),
      lookY: lerp(0.35, -0.05, turn),
      headTurn: lerp(0.0, 0.78, turn),
      breath: sec * 3.0,
      rimSide: "bottom",
      tremble: 0.42,
      sweat: true,
    });
    res.portrait.tex.needsUpdate = true;

    stages.pBeamMat.map = res.beamCyan;
    stages.pBeamMat.opacity = 0.25;
    stages.pGlowMat.map = res.glowCyan;
    stages.pGlowMat.opacity = 0.35;
    stages.pDoorEdge.visible = false;
    stages.pDoorPlaqueTint.visible = false;
    stages.portKey.color.set("#67E0FA");
    stages.portKey.intensity = 10;
    stages.portKey.position.set(0, -1.2, 1.4);
    (stages.pBackWall.material as THREE.MeshLambertMaterial).color.set("#4F6D88");

    cam.fov = 39;
    cam.position.set(lerp(0, -0.08, turn), 0.18, lerp(3.04, 2.74, u));
    cam.lookAt(0, -0.03, 0);
  } else if (sec < 64.7) {
    // S12B — Over-the-Shoulder Lorong Kosong (62.30 – 64.70s)
    stages.corridor.visible = true;
    setFog("#0E1727", 5.5, 19.5);
    const u = easeInOutSine((sec - 62.3) / (64.7 - 62.3));
    drawCaretakerOTS(res.ots.ctx, 600, 900, {
      theme: "dim_slate",
      breath: sec * 2.2,
    });
    res.ots.tex.needsUpdate = true;

    stages.ptMid.intensity = 11.5 * flick;
    stages.ptFar.intensity = 9.0 * flick;
    stages.corrHemi.intensity = 0.76;

    // Camera stands near Room 7 looking BACK down the empty hallway (+Z direction!)
    const camZ = lerp(-4.5, -3.55, u);
    cam.fov = 47;
    cam.position.set(0.14, 1.48, camZ);
    cam.lookAt(-0.04, 1.38, 11.8);

    // Anchor OTS shoulder & turned head silhouette cleanly in bottom-left 24% of viewport
    stages.otsCard.visible = true;
    stages.otsCard.position.set(0.41, 1.06, camZ + 1.48);
    stages.otsCard.rotation.y = Math.PI;
    stages.otsCard.scale.set(0.66, 0.66, 1);
  } else if (sec < 74.45) {
    // S13 — Pintu Kamar 7 Separuh Terbuka + 3 Ketukan Berat (64.70 – 74.45s)
    stages.corridor.visible = true;
    setFog("#0F1320", 3.8, 14.0);
    const u = easeInOutSine((sec - 64.7) / (74.45 - 64.7));
    const twistBuild = smoothstep(68.5, 74.2, sec);

    // Door ajar at ~26 deg, rattling sharply on the 3 heavy knocks (68.82/69.20/69.58s)
    stages.doorPivot.rotation.y = 0.42 - knock.hit * 0.085;
    stages.crimsonBeamMat.opacity = lerp(0.06, 0.34, twistBuild);
    stages.ptTwist.intensity = lerp(2.0, 12.5, twistBuild);
    stages.ptNear.intensity = lerp(12.0, 7.2, twistBuild) * flick;
    stages.innerRoomLight.intensity = lerp(2.4, 0.85, twistBuild);
    stages.underSlitMat.opacity = 0.18;
    stages.floorSpillMat.opacity = 0.14;

    const joltX = knock.hit * 0.045;
    const joltY = Math.abs(knock.hit) * 0.028;
    cam.fov = 40;
    cam.position.set(
      lerp(-0.14, 0.02, u) + joltX,
      lerp(1.42, 1.34, u) + joltY,
      lerp(-1.95, -3.55, u),
    );
    cam.lookAt(0.06, 1.26, -6.1);
  } else if (sec < 77.25) {
    // S14A — Realisasi: "Itu suaranya sendiri." (74.45 – 77.25s)
    stages.portStage.visible = true;
    setFog("#0C0F1A", 3.5, 12);
    const u = easeInOutSine((sec - 74.45) / (77.25 - 74.45));
    drawCaretakerPortrait(res.portrait.ctx, 720, 1080, {
      theme: "crimson_twist",
      expr: "hollow",
      blink: false,
      lookX: 0.0,
      lookY: -0.04,
      headTurn: 0.0,
      breath: sec * 1.4,
      rimSide: "left",
      tremble: sec > 75.85 ? 0.25 : 0.0,
      sweat: true,
    });
    res.portrait.tex.needsUpdate = true;

    stages.pBeamMat.map = res.beamCrimson;
    stages.pBeamMat.opacity = lerp(0.28, 0.44, u);
    stages.pGlowMat.map = res.glowCrimson;
    stages.pGlowMat.opacity = lerp(0.24, 0.42, u);
    stages.pDoorEdge.visible = true;
    stages.pDoorPlaqueTint.visible = false;
    stages.portKey.color.set("#E24B58");
    stages.portKey.intensity = 10.5;
    stages.portKey.position.set(-1.35, 1.0, 0.9);
    (stages.pBackWall.material as THREE.MeshLambertMaterial).color.set("#5B5666");

    // Inexorable slow creeping dolly-in into his haunted eyes with clean headroom
    cam.fov = 38;
    cam.position.set(0, 0.18, lerp(2.92, 2.48, u));
    cam.lookAt(0, -0.01, 0);
  } else {
    // S14B — Closing Pull-Out: "Pak... tolong buka. Saya kedinginan." (77.25 – 83.00s)
    stages.corridor.visible = true;
    setFog("#0D1322", 4.2, 16.5);
    const u = easeInOutSine(clamp01((sec - 77.25) / (83.0 - 77.25)));

    // Door nearly shut — just a chilling narrow crack & glowing cold cyan slit under Room 7
    stages.doorPivot.rotation.y = lerp(0.18, 0.03, smoothstep(77.25, 81.2, sec));
    stages.underSlitMat.opacity = 0.78 + 0.14 * Math.sin(sec * 3.1);
    stages.underSlitMat.color.set("#6EDCF8");
    stages.floorSpillMat.opacity = 0.55;
    stages.crimsonBeamMat.opacity = 0.18;
    stages.ptTwist.intensity = 6.2;
    stages.ptNear.intensity = 10.8 * flick;
    stages.ptMid.intensity = 6.2 * flick;
    stages.corrHemi.intensity = 0.68;

    // Caretaker frozen utterly still facing Room 7, dwarfed by the retreating hallway
    drawCaretakerBackWalk(res.backWalk.ctx, 600, 1000, {
      walkPhase: 0.0,
      theme: "crimson_twist",
      holdingKeys: true,
      headLook: 0,
    });
    res.backWalk.tex.needsUpdate = true;
    stages.backCard.visible = true;
    stages.backCard.position.set(0.0, 0.96, -4.35);
    stages.contactMesh.visible = true;
    stages.contactMesh.position.set(0.0, 0.016, -4.35);

    // Signature slow pull-out dolly!
    cam.fov = 45;
    cam.position.set(0, lerp(1.42, 1.62, u), lerp(-1.35, 3.15, u));
    cam.lookAt(0, 1.24, -6.0);
  }

  // Update room dust motes when roomStage is visible
  if (stages.roomStage.visible) {
    for (const child of stages.roomDust.children) {
      const { bx, by, bz, ph } = child.userData as {
        bx: number;
        by: number;
        bz: number;
        ph: number;
      };
      child.position.set(
        bx + Math.sin(sec * 0.45 + ph) * 0.06,
        by + Math.cos(sec * 0.38 + ph) * 0.05,
        bz,
      );
      child.lookAt(cam.position);
    }
  }

  cam.updateProjectionMatrix();

  return (
    <>
      <primitive object={stages.root} dispose={null} />
      <EffectComposer ref={composerRef} multisampling={4}>
        <primitive object={postFx.ink} dispose={null} />
        <primitive object={postFx.tone} dispose={null} />
      </EffectComposer>
    </>
  );
};

export const KamarNomorTujuh: React.FC<Ep001Props> = ({
  audioFile = "ep001/ep001_final_mix.wav",
  subtitleEnabled = true,
  subtitlePreset = "PRESET_A",
  showSafeZoneGuides = false,
  muteAudio = false,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const sec = frame / fps;

  // Emotion-driven dynamic highlight color (no background box; high WCAG contrast over #000000 stroke)
  let activeHighlightColor = "#F5CB4C"; // Warm editorial gold baseline
  let emphasisHighlightColor = "#FF5967"; // Vivid horror crimson on emphasized words
  if (sec >= 48.85 && sec < 62.3) {
    activeHighlightColor = "#66E3FF"; // Cold spectral cyan matching phone glow
    emphasisHighlightColor = "#FF6674";
  } else if (sec >= 64.7) {
    activeHighlightColor = "#FF5765"; // Dread crimson on final knocks & twist
    emphasisHighlightColor = "#FFD166";
  }

  // Subtle closing dim across last 0.8s (stays lifted >= 0.06 luma so no sudden dead-black error)
  const closingDim = smoothstep(82.15, 83.0, sec) * 0.58;

  // Move subtitle slightly lower (still >= 368 px above bottom edge!) during S11 phone SMS insert
  // so the crisp Indonesian screen text stays 100% unobstructed.
  const positionOverrides = useMemo(
    () => [
      {
        startFrame: frameAt(54.85, 30),
        endFrame: frameAt(60.25, 30),
        position: "bottom-center" as const,
      },
    ],
    [],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0E1626" }}>
      {!muteAudio ? <Audio src={staticFile(audioFile)} volume={1.0} /> : null}

      <ThreeCanvas
        width={width}
        height={height}
        gl={{
          antialias: false,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
          toneMappingExposure: 1.05,
        }}
        camera={{ fov: 44, near: 0.12, far: 60 }}
      >
        <Ep001World />
      </ThreeCanvas>

      {/* Subtle atmospheric dark-indigo edge vignette (strictly behind subtitles) */}
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse 78% 72% at 50% 44%, rgba(10,14,26,0) 42%, rgba(8,12,22,0.48) 100%)",
        }}
      />

      {/* Restrained end-of-short linger dim */}
      {closingDim > 0.005 ? (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            backgroundColor: `rgba(8, 12, 22, ${closingDim.toFixed(3)})`,
          }}
        />
      ) : null}

      {/* Mandatory NO-BOX dynamic word-by-word karaoke subtitle */}
      <DynamicSubtitle
        words={EP001_WORDS}
        showSafeZoneGuides={showSafeZoneGuides}
        config={{
          preset: subtitlePreset,
          enabled: subtitleEnabled,
          position: "lower-middle",
          positionOverrides,
          activeHighlightColor,
          emphasisHighlightColor,
          inactiveTextColor: "#F5F2EC",
          spokenTextColor: "#E2DED6",
          strokeColor: "#000000",
          strokeWidthPx: 13,
          baseFontSizePx: 62,
          minFontSizePx: 46,
          maxLines: 2,
          maxCharsPerLine: 26,
          pauseBreakSeconds: 0.44,
          activeWordScale: 1.09,
          emphasisScaleBoost: 0.04,
          activeWordLiftPx: 3.5,
          transitionDurationFrames: 4,
          lineFadeFrames: 3,
        }}
      />
    </AbsoluteFill>
  );
};
