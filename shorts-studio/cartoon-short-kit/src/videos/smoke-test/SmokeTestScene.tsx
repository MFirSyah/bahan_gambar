import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import {
  ToneMappingEffect,
  ToneMappingMode,
  type EffectComposer as EffectComposerImpl,
} from "postprocessing";
import { DUMMY_WORDS } from "../../data/dummy-narration";
import { usePostComposerSync } from "../../lib/postSync";
import type { WordTiming } from "../../lib/types";
import { DynamicSubtitle } from "../../subtitles/DynamicSubtitle";
import { SUBTITLE_PRESETS } from "../../subtitles/subtitle.presets";
import type {
  SubtitlePositionMode,
  SubtitlePresetId,
  SubtitleThemeGenre,
} from "../../subtitles/subtitle.types";
import { InkPass, NOINK } from "../bridge/ink";
import { Pen, bodyFront, type Expr, type Outfit } from "../bridge/toon";

export interface SmokeTestProps {
  preset?: SubtitlePresetId;
  themeGenre?: SubtitleThemeGenre;
  themeAccentVariant?: number;
  subtitleEnabled?: boolean;
  subtitlePosition?: SubtitlePositionMode;
  showSafeZoneGuides?: boolean;
  showTopPresetTag?: boolean;
  words?: readonly WordTiming[];
  lightingMood?: "twilight" | "daylight";
}

/** Original neutral dark-coat test figure (not copied from upstream bridge uniforms). */
const SMOKE_INVESTIGATOR: Outfit = {
  jacket: "#2B3A4D",
  pants: "#1E2530",
  boots: "#151922",
  hat: "hair",
  hair: "#241E28",
  belt: null,
  buttons: "#C5A869",
  skin: "#EAC39E",
  build: "adult",
};

const makeStoneGroundTexture = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#3A4252";
  g.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 4;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const seed = Math.sin(r * 37.1 + k * 91.7) * 43758.5453;
      const v = seed - Math.floor(seed);
      const shade = Math.round(52 + v * 28);
      g.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 19})`;
      g.fillRect(k * cw + offset + 3, r * rh + 3, cw - 6, rh - 6);
      g.strokeStyle = "#1E232D";
      g.lineWidth = 4;
      g.strokeRect(k * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const makeWallTexture = (baseHex: string, seamHex: string): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = seamHex;
  g.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
    const ox = ((y / 32) % 2) * 32;
    for (let x = ox; x < 256; x += 64) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 32);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const makeCharacterCanvasTexture = (): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} => {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
};

const makeSkyShaderMaterial = (isDaylight: boolean): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(isDaylight ? "#3C7FD2" : "#0D1528") },
      uMid: { value: new THREE.Color(isDaylight ? "#7EB2E6" : "#223254") },
      uBot: { value: new THREE.Color(isDaylight ? "#C9DDF0" : "#44536E") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.45 + 0.08, 0.0, 1.0);
        vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.35, h));
        col = mix(col, uTop, smoothstep(0.30, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

const SmokeWorldInner: React.FC<{ lightingMood: "twilight" | "daylight" }> = ({
  lightingMood,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const isDay = lightingMood === "daylight";

  const assets = useMemo(() => {
    const groundTex = makeStoneGroundTexture();
    const stoneWallTex = makeWallTexture(isDay ? "#9AA3AF" : "#4A5568", "#1F2633");
    const houseWarmTex = makeWallTexture(isDay ? "#C79C79" : "#6B5752", "#282226");
    const houseCoolTex = makeWallTexture(isDay ? "#8FA5B8" : "#43536B", "#1C2432");
    const skyMat = makeSkyShaderMaterial(isDay);
    const charCard = makeCharacterCanvasTexture();

    // Soft contact shadow disk drawn cleanly via Canvas2D
    const sc = document.createElement("canvas");
    sc.width = 128;
    sc.height = 128;
    const sg = sc.getContext("2d")!;
    const grad = sg.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, "rgba(10, 12, 20, 0.58)");
    grad.addColorStop(1, "rgba(10, 12, 20, 0.0)");
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(sc);

    return {
      groundTex,
      stoneWallTex,
      houseWarmTex,
      houseCoolTex,
      skyMat,
      charCard,
      shadowTex,
    };
  }, [isDay]);

  const root = useMemo(() => {
    const g = new THREE.Group();

    // Sky dome on NOINK layer so world ink pass never outlines it
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), assets.skyMat);
    sky.layers.set(NOINK);
    g.add(sky);

    // Subtle moon / sun disc in upper-right sky (clear of safe zone)
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 32),
      new THREE.MeshBasicMaterial({ color: isDay ? "#FFF7D6" : "#DCE7FF" }),
    );
    moon.position.set(14, 24, -75);
    moon.layers.set(NOINK);
    g.add(moon);

    // Cobblestone courtyard ground (y = 0)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 110),
      new THREE.MeshLambertMaterial({ map: assets.groundTex }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    g.add(ground);

    // Raised stone walkway strip (y = 0.04 to guarantee zero z-fighting with ground)
    const pathMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.08, 28),
      new THREE.MeshLambertMaterial({ color: isDay ? "#8C939E" : "#3E4759" }),
    );
    pathMesh.position.set(0, 0.04, -4);
    g.add(pathMesh);

    // Architectural stone pillars & arch behind character (z = -6.5)
    const pillarGeo = new THREE.BoxGeometry(1.15, 5.4, 1.15);
    const pillarMat = new THREE.MeshLambertMaterial({ map: assets.stoneWallTex });
    for (const px of [-2.9, 2.9]) {
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(px, 2.7, -6.5);
      p.castShadow = true;
      p.receiveShadow = true;
      g.add(p);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.36, 1.48),
        new THREE.MeshLambertMaterial({ color: isDay ? "#B4BCC7" : "#5D697D" }),
      );
      cap.position.set(px, 5.55, -6.5);
      g.add(cap);
    }

    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.72, 1.3),
      new THREE.MeshLambertMaterial({ map: assets.stoneWallTex }),
    );
    lintel.position.set(0, 6.08, -6.5);
    g.add(lintel);

    // Background 3D buildings separated cleanly in Z (no clipping/z-fighting)
    const leftHouse = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 9.2, 6.0),
      new THREE.MeshLambertMaterial({ map: assets.houseWarmTex }),
    );
    leftHouse.position.set(-7.6, 4.6, -13.5);
    g.add(leftHouse);

    const rightHouse = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 10.6, 6.2),
      new THREE.MeshLambertMaterial({ map: assets.houseCoolTex }),
    );
    rightHouse.position.set(7.8, 5.3, -14.8);
    g.add(rightHouse);

    // Warm lit window pane offset 0.08m in front of wall (no z-fighting)
    const winMat = new THREE.MeshBasicMaterial({ color: isDay ? "#CFE4F8" : "#F5C66B" });
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6), winMat);
    winL.position.set(-5.8, 5.6, -10.42);
    winL.layers.set(NOINK);
    g.add(winL);

    const winR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6), winMat);
    winR.position.set(6.0, 6.2, -11.62);
    winR.layers.set(NOINK);
    g.add(winR);

    // Distant silhouette wall
    const farBldg = new THREE.Mesh(
      new THREE.BoxGeometry(14, 7.5, 4),
      new THREE.MeshLambertMaterial({ color: isDay ? "#6E87A3" : "#24314A" }),
    );
    farBldg.position.set(0, 3.75, -28);
    g.add(farBldg);

    // Left vintage street lantern framed cleanly inside 9:16 viewport (no edge clipping)
    const poleMat = new THREE.MeshLambertMaterial({ color: "#1F242E" });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 10), poleMat);
    pole.position.set(-1.55, 1.8, -3.9);
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), poleMat);
    arm.position.set(-1.3, 3.52, -3.9);
    g.add(arm);

    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.36, 8),
      new THREE.MeshBasicMaterial({ color: "#FFD680" }),
    );
    lanternGlass.position.set(-1.05, 3.26, -3.9);
    lanternGlass.layers.set(NOINK);
    g.add(lanternGlass);

    // Low bollard props along walkway
    for (const [bx, bz] of [
      [-1.95, 1.2],
      [1.95, 1.2],
      [1.95, -2.8],
    ]) {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 0.82, 10),
        new THREE.MeshLambertMaterial({ color: isDay ? "#7D8591" : "#374151" }),
      );
      b.position.set(bx, 0.41, bz);
      g.add(b);
    }

    // Contact shadow well above path top (y = 0.095 vs path top 0.08)
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.55),
      new THREE.MeshBasicMaterial({
        map: assets.shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0.15, 0.095, -1.6);
    contact.layers.set(NOINK);
    g.add(contact);

    // 2D-on-3D cartoon character billboard drawn with upstream toon.ts Pen API
    // Placed strictly on NOINK layer so world ink lines never double-outline the card
    const cardH = 2.65;
    const cardW = cardH * 0.6; // matches 600x1000 toon.ts design space
    const charPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardH),
      new THREE.MeshBasicMaterial({
        map: assets.charCard.tex,
        transparent: true,
        alphaTest: 0.08,
        side: THREE.FrontSide,
      }),
    );
    charPlane.position.set(0.15, 0.08 + cardH * 0.4875, -1.6);
    charPlane.layers.set(NOINK);
    charPlane.name = "smoke_character_card";
    g.add(charPlane);

    // Lights
    const hemi = new THREE.HemisphereLight(
      isDay ? "#D8EBFF" : "#6D88BA",
      isDay ? "#6D6A64" : "#1E2230",
      isDay ? 1.15 : 0.78,
    );
    g.add(hemi);

    const key = new THREE.DirectionalLight(isDay ? "#FFF3DC" : "#9BB8F0", isDay ? 1.45 : 0.95);
    key.position.set(8, 14, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    g.add(key);

    const lanternLight = new THREE.PointLight("#FFBB55", isDay ? 0.6 : 18, 14, 1.7);
    lanternLight.position.set(-1.05, 3.15, -3.6);
    g.add(lanternLight);

    // Deterministic atmospheric dust motes
    const dustGroup = new THREE.Group();
    dustGroup.name = "dust_motes";
    const dustGeo = new THREE.SphereGeometry(0.035, 6, 6);
    const dustMat = new THREE.MeshBasicMaterial({
      color: isDay ? "#FFFFFF" : "#FFE4A8",
      transparent: true,
      opacity: isDay ? 0.25 : 0.45,
    });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dustGeo, dustMat);
      const sx = Math.sin(i * 19.3) * 3.2;
      const sy = 0.8 + ((i * 0.43) % 3.8);
      const sz = -0.5 - ((i * 0.71) % 7.5);
      m.position.set(sx, sy, sz);
      m.userData = { baseX: sx, baseY: sy, phase: i * 1.13 };
      m.layers.set(NOINK);
      dustGroup.add(m);
    }
    g.add(dustGroup);

    return g;
  }, [assets, isDay]);

  const composerRef = useRef<EffectComposerImpl | null>(null);
  usePostComposerSync(composerRef, 3); // RenderPass + InkPass + ToneMapping EffectPass

  const postFx = useMemo(() => {
    const ink = new InkPass(scene, camera as THREE.PerspectiveCamera, {
      color: "#0A0A0E",
      widthNear: 3.8,
      widthFar: 2.2,
    });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    return { ink, tone };
  }, [camera, scene]);

  useEffect(() => {
    return () => {
      postFx.ink.dispose();
      assets.groundTex.dispose();
      assets.stoneWallTex.dispose();
      assets.houseWarmTex.dispose();
      assets.houseCoolTex.dispose();
      assets.skyMat.dispose();
      assets.charCard.tex.dispose();
      assets.shadowTex.dispose();
    };
  }, [assets, postFx]);

  // Set fog matching sky horizon
  scene.fog = useMemo(
    () => new THREE.Fog(isDay ? "#C9DDF0" : "#3A4964", 11, 56),
    [isDay],
  );

  // Per-frame deterministic 2D character redraw via toon.ts Pen API
  const sec = frame / fps;
  const blinkCycle = frame % 92;
  const isBlinking = blinkCycle >= 86 && blinkCycle <= 89;
  const expr: Expr =
    sec < 3.4 ? "neutral" : sec < 6.4 ? "nervous" : sec < 9.9 ? "stern" : "shock";
  const headTilt = Math.sin(sec * 1.4) * 2.4;
  const lookDir = sec < 4 ? -0.35 : sec < 8 ? 0.45 : 0.0;

  const { canvas, ctx, tex } = assets.charCard;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pen = new Pen(ctx);
  bodyFront(pen, SMOKE_INVESTIGATOR, {
    mode: "stand",
    phase: sec * 0.45,
    expr,
    blink: isBlinking,
    look: lookDir,
    headTilt,
    tilt: Math.sin(sec * 0.9) * 1.1,
    light: -Math.PI * 0.72,
    seed: 7,
  });
  tex.needsUpdate = true;

  // Deterministic subtle dust drift
  const dust = root.getObjectByName("dust_motes");
  if (dust) {
    for (const child of dust.children) {
      const { baseX, baseY, phase } = child.userData as {
        baseX: number;
        baseY: number;
        phase: number;
      };
      child.position.x = baseX + Math.sin(sec * 0.7 + phase) * 0.18;
      child.position.y = baseY + Math.cos(sec * 0.55 + phase) * 0.14;
    }
  }

  // Deterministic gentle creeping push-in camera (NO static hold, NO DOF blur)
  // Framed so character face sits upper-center (y ~ 560..840px), leaving lower-middle
  // subtitle safe area (y ~ 1250..1500px) completely unobstructed!
  const cam = camera as THREE.PerspectiveCamera;
  cam.layers.enable(NOINK);
  const pushZ = 5.4 - sec * 0.065;
  const swayX = Math.sin(sec * 0.35) * 0.14;
  cam.position.set(swayX, 2.08, pushZ);
  cam.fov = 42;
  cam.lookAt(0.08, 1.42, -1.8);
  cam.updateProjectionMatrix();

  return (
    <>
      <primitive object={root} dispose={null} />
      {/* Note: DOF/blur is intentionally DISABLED by default (bahan.md 3.15.5) */}
      <EffectComposer ref={composerRef} multisampling={4}>
        <primitive object={postFx.ink} dispose={null} />
        <primitive object={postFx.tone} dispose={null} />
      </EffectComposer>
    </>
  );
};

export const StudioSmokeTest: React.FC<SmokeTestProps> = ({
  preset = "PRESET_A",
  themeGenre,
  themeAccentVariant = 0,
  subtitleEnabled = true,
  subtitlePosition = "lower-middle",
  showSafeZoneGuides = false,
  showTopPresetTag = false,
  words = DUMMY_WORDS,
  lightingMood = "twilight",
}) => {
  const { width, height } = useVideoConfig();
  const presetInfo = SUBTITLE_PRESETS[preset];

  return (
    <AbsoluteFill style={{ backgroundColor: lightingMood === "daylight" ? "#B8D0EC" : "#0D1528" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        gl={{
          antialias: false,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
          toneMappingExposure: 1.0,
        }}
        camera={{ fov: 42, near: 0.2, far: 300 }}
      >
        <SmokeWorldInner lightingMood={lightingMood} />
      </ThreeCanvas>

      {/* Optional top header label for comparison sheets ONLY (never behind subtitles) */}
      {showTopPresetTag ? (
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 48,
            right: 48,
            textAlign: "center",
            fontFamily: "'Segoe UI', Arial, sans-serif",
            fontWeight: 800,
            fontSize: 34,
            letterSpacing: "0.04em",
            color: "#FFFFFF",
            WebkitTextStroke: "6px #000000",
            paintOrder: "stroke fill",
            textShadow: "0 3px 8px rgba(0,0,0,0.85)",
            pointerEvents: "none",
          }}
        >
          {presetInfo.displayName.toUpperCase()}
          {themeGenre ? `  ·  THEME: ${themeGenre.toUpperCase()}` : ""}
        </div>
      ) : null}

      <DynamicSubtitle
        words={words}
        showSafeZoneGuides={showSafeZoneGuides}
        config={{
          preset,
          themeGenre,
          themeAccentVariant,
          enabled: subtitleEnabled,
          position: subtitlePosition,
        }}
      />
    </AbsoluteFill>
  );
};
