/**
 * Living History — Animated Worlds: Hybrid 3D Depth-Parallax & Atmospheric WebGL Rig
 *
 * Production-integrated inside the existing Remotion + Three.js + React Three Fiber engine
 * (`cartoon-short-kit/`) and optimized for AMD Ryzen 5 2400G + Radeon RX 570 4 GB:
 *   - Replaces primitive boxGeometry & flat thick-outline Canvas2D cartoons on Living History
 *     episodes with cinema-grade stylized-3D art plates projected onto a subdivided 3D
 *     depth-displaced mesh (`64x96` segments, ~12k tris) with true 3D camera parallax.
 *   - Preloads & caches all unique shot plates + depth maps ONCE per episode before frame 0
 *     so chunked `renderFrames({ concurrency: 2 })` in `render-episode.mjs` swaps shots
 *     synchronously in 0ms with zero blank frames and zero cut-lag.
 *   - Renders directly via Three.js native WebGL2 renderer with `#include <colorspace_fragment>`
 *     linear-to-sRGB calibration (NO harsh black cartoon `InkPass`, exact film tone fidelity).
 *   - Exports `LivingHistoryTimelineStage` + `resolveLivingHistoryCameraSpec` so production
 *     scenes scaffolded by `pipeline/scaffolder.py` consume SSOT `timeline.ts` directly.
 */
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import {
  EditorialCameraSync,
  clamp01,
  createCanvas2D,
  finalizeCanvasTexture,
  hash2,
  lerp,
  makeRadialGlowTexture,
  smoothGlide,
  type CameraRigPose,
  type StandardEpisodeProps,
} from "./editorial25d";
import {
  getActiveShot,
  getShotProgress,
  getSubtitleAccentForFrame,
  getSubtitleOverridesFromTimeline,
  type EpisodeTimelineData,
  type TimelineLivingHistoryCameraSpec,
} from "./timeline";
import type { WordTiming } from "./types";
import { DynamicSubtitle } from "../subtitles/DynamicSubtitle";
import type { SubtitleConfigOverrides } from "../subtitles/subtitle.config";

// ---------------------------------------------------------------------------
// 1. Cached Preloader for Remotion + Three.js Textures (0-blank-frame guarantee)
// ---------------------------------------------------------------------------

interface LoadedPlates {
  colorTex: THREE.Texture;
  depthTex: THREE.Texture | null;
}

const TEXTURE_CACHE = new Map<string, THREE.Texture>();
const TEXTURE_INFLIGHT = new Map<string, Promise<THREE.Texture>>();

function loadThreeTextureCached(publicRelPath: string, isColor: boolean): Promise<THREE.Texture> {
  const cacheKey = `${isColor ? "srgb" : "lin"}::${publicRelPath}`;
  const existing = TEXTURE_CACHE.get(cacheKey);
  if (existing) {
    return Promise.resolve(existing);
  }
  const inflight = TEXTURE_INFLIGHT.get(cacheKey);
  if (inflight) {
    return inflight;
  }
  const url = staticFile(publicRelPath);
  const promise = new Promise<THREE.Texture>((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 4;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        TEXTURE_CACHE.set(cacheKey, tex);
        TEXTURE_INFLIGHT.delete(cacheKey);
        resolve(tex);
      },
      undefined,
      (err) => {
        TEXTURE_INFLIGHT.delete(cacheKey);
        reject(err);
      },
    );
  });
  TEXTURE_INFLIGHT.set(cacheKey, promise);
  return promise;
}

function getCachedTextureSync(publicRelPath: string, isColor: boolean): THREE.Texture | null {
  return TEXTURE_CACHE.get(`${isColor ? "srgb" : "lin"}::${publicRelPath}`) ?? null;
}

/**
 * Preload & GPU-init all unique color + depth plates for an episode ONCE on mount.
 * Prevents shot-boundary stalls or blank frames during chunked `renderFrames({ concurrency: 2 })`.
 */
export function usePreloadedEpisodePlates(
  specs: ReadonlyArray<{ colorPath: string; depthPath?: string | null }>,
): boolean {
  const { gl, scene, camera, advance } = useThree();
  const sig = specs.map((s) => `${s.colorPath}|${s.depthPath ?? ""}`).join(";;");

  const allCachedNow = specs.every(
    (s) =>
      getCachedTextureSync(s.colorPath, true) !== null &&
      (!s.depthPath || getCachedTextureSync(s.depthPath, false) !== null),
  );

  const [readySig, setReadySig] = useState<string | null>(() => (allCachedNow ? sig : null));
  const [pendingHandle, setPendingHandle] = useState<{ sig: string; id: number } | null>(() =>
    allCachedNow ? null : { sig, id: delayRender(`Preload LivingHistory episode plates (${specs.length} shots)`) },
  );

  if (readySig !== sig && pendingHandle?.sig !== sig) {
    if (pendingHandle) continueRender(pendingHandle.id);
    if (allCachedNow) {
      setReadySig(sig);
      setPendingHandle(null);
    } else {
      setPendingHandle({
        sig,
        id: delayRender(`Preload LivingHistory episode plates (${specs.length} shots)`),
      });
    }
  }

  useEffect(() => {
    if (allCachedNow) {
      setReadySig(sig);
      return;
    }
    let cancelled = false;
    const jobs: Array<Promise<THREE.Texture>> = [];
    const seen = new Set<string>();
    for (const s of specs) {
      if (s.colorPath && !seen.has(`c:${s.colorPath}`)) {
        seen.add(`c:${s.colorPath}`);
        jobs.push(loadThreeTextureCached(s.colorPath, true));
      }
      if (s.depthPath && !seen.has(`d:${s.depthPath}`)) {
        seen.add(`d:${s.depthPath}`);
        jobs.push(loadThreeTextureCached(s.depthPath, false));
      }
    }

    Promise.all(jobs)
      .then((textures) => {
        if (cancelled) return;
        for (const t of textures) {
          gl.initTexture(t);
        }
        setReadySig(sig);
      })
      .catch((err) => {
        console.error("[LivingHistory] Failed preloading episode plates:", err);
        if (!cancelled && pendingHandle?.sig === sig) {
          continueRender(pendingHandle.id);
          setPendingHandle(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sig, allCachedNow, gl]);

  useLayoutEffect(() => {
    if (readySig === sig && pendingHandle && pendingHandle.sig === sig) {
      advance(performance.now());
      gl.render(scene, camera);
      const idToRelease = pendingHandle.id;
      setPendingHandle(null);
      requestAnimationFrame(() => {
        gl.render(scene, camera);
        continueRender(idToRelease);
      });
    }
  }, [readySig, sig, pendingHandle, advance, gl, scene, camera]);

  return readySig === sig || allCachedNow;
}

function useLivingHistoryPlates(
  colorPlatePath: string,
  depthPlatePath?: string,
): LoadedPlates | null {
  const { gl, scene, camera, advance } = useThree();
  const key = `${colorPlatePath}|${depthPlatePath ?? ""}`;

  const syncColor = getCachedTextureSync(colorPlatePath, true);
  const syncDepth = depthPlatePath ? getCachedTextureSync(depthPlatePath, false) : null;
  const isSyncReady = Boolean(syncColor && (!depthPlatePath || syncDepth));

  const [loaded, setLoaded] = useState<{ key: string; plates: LoadedPlates } | null>(() =>
    isSyncReady && syncColor ? { key, plates: { colorTex: syncColor, depthTex: syncDepth } } : null,
  );

  const [pendingHandle, setPendingHandle] = useState<{ key: string; id: number } | null>(() =>
    isSyncReady ? null : { key, id: delayRender(`Load LivingHistory plates: ${colorPlatePath}`) },
  );

  if (!isSyncReady && loaded?.key !== key && pendingHandle?.key !== key) {
    if (pendingHandle) continueRender(pendingHandle.id);
    setPendingHandle({
      key,
      id: delayRender(`Load LivingHistory plates: ${colorPlatePath}`),
    });
  }

  useEffect(() => {
    if (isSyncReady && syncColor) {
      setLoaded({ key, plates: { colorTex: syncColor, depthTex: syncDepth } });
      return;
    }
    let cancelled = false;
    Promise.all([
      loadThreeTextureCached(colorPlatePath, true),
      depthPlatePath ? loadThreeTextureCached(depthPlatePath, false) : Promise.resolve(null),
    ])
      .then(([colorTex, depthTex]) => {
        if (cancelled) return;
        gl.initTexture(colorTex);
        if (depthTex) gl.initTexture(depthTex);
        setLoaded({ key, plates: { colorTex, depthTex } });
      })
      .catch((err) => {
        console.error(`[LivingHistory] Failed loading plate ${colorPlatePath}:`, err);
        if (!cancelled && pendingHandle && pendingHandle.key === key) {
          continueRender(pendingHandle.id);
          setPendingHandle(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [key, colorPlatePath, depthPlatePath, isSyncReady, gl]);

  useLayoutEffect(() => {
    if (loaded?.key === key && pendingHandle && pendingHandle.key === key) {
      advance(performance.now());
      gl.render(scene, camera);
      const idToRelease = pendingHandle.id;
      setPendingHandle(null);
      requestAnimationFrame(() => {
        gl.render(scene, camera);
        continueRender(idToRelease);
      });
    }
  }, [loaded, key, pendingHandle, advance, gl, scene, camera]);

  if (isSyncReady && syncColor) {
    return { colorTex: syncColor, depthTex: syncDepth };
  }
  return loaded?.key === key ? loaded.plates : null;
}

// ---------------------------------------------------------------------------
// 2. Soft-Feathered Volumetric Sunbeam Texture (zero hard polygon edges!)
// ---------------------------------------------------------------------------

let CACHED_SUNBEAM_TEX: THREE.CanvasTexture | null = null;
let CACHED_DUST_TEX: THREE.CanvasTexture | null = null;

function getSoftSunbeamTexture(): THREE.CanvasTexture {
  if (CACHED_SUNBEAM_TEX) return CACHED_SUNBEAM_TEX;
  const w = 256;
  const h = 512;
  const [c, g] = createCanvas2D(w, h);
  g.clearRect(0, 0, w, h);

  const imgData = g.createImageData(w, h);
  const data = imgData.data;
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const vertFade = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5) * (1 - v) ** 1.4;
    const beamHalfWidth = 0.18 + 0.28 * v;
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1) - 0.5;
      const horiz = Math.exp(-((u / beamHalfWidth) ** 2) * 2.6);
      const alpha = Math.max(0, Math.min(1, horiz * vertFade * 0.9));
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 234;
      data[idx + 2] = 178;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  g.putImageData(imgData, 0, 0);
  CACHED_SUNBEAM_TEX = finalizeCanvasTexture(c);
  return CACHED_SUNBEAM_TEX;
}

function getDustGlowTexture(): THREE.CanvasTexture {
  if (!CACHED_DUST_TEX) {
    CACHED_DUST_TEX = makeRadialGlowTexture("rgba(255, 244, 210, 0.85)", 128);
  }
  return CACHED_DUST_TEX;
}

// ---------------------------------------------------------------------------
// 3. Safe Bounded 3D Depth-Parallax Camera Move Resolver (Zero Distortion)
// ---------------------------------------------------------------------------

export type LivingHistoryShotCameraSpec = TimelineLivingHistoryCameraSpec;

/**
 * Resolve a canonical studio `camera_move` name (from `timeline.ts`) into a safe,
 * distortion-free 3D depth-parallax trajectory bounded inside the 1.14x plate margin.
 * Explicit per-shot `customSpec` always takes priority.
 */
export function resolveLivingHistoryCameraSpec(
  cameraMove?: string | null,
  customSpec?: LivingHistoryShotCameraSpec | null,
): LivingHistoryShotCameraSpec {
  if (customSpec) {
    return customSpec;
  }
  const mv = (cameraMove || "slow_push_in").toLowerCase();
  if (mv.includes("dolly_out") || mv.includes("pull_out")) {
    return {
      fromPos: [0.0, 0.0, 13.35],
      toPos: [0.0, 0.04, 14.12],
      fromLook: [0.0, 0.0, 0.0],
      toLook: [0.0, 0.02, 0.0],
      fromFov: 33.2,
      toFov: 34.0,
    };
  }
  if (mv.includes("tracking_right") || mv.includes("fast_tracking")) {
    return {
      fromPos: [-0.14, -0.04, 14.08],
      toPos: [0.12, 0.04, 13.45],
      fromLook: [-0.03, 0.0, 0.0],
      toLook: [0.05, 0.03, 0.0],
      fromFov: 34.0,
      toFov: 33.3,
    };
  }
  if (mv.includes("tracking_left")) {
    return {
      fromPos: [0.14, 0.03, 14.08],
      toPos: [-0.12, -0.03, 13.45],
      fromLook: [0.03, 0.0, 0.0],
      toLook: [-0.05, 0.0, 0.0],
      fromFov: 34.0,
      toFov: 33.3,
    };
  }
  if (mv.includes("tilt_up")) {
    return {
      fromPos: [0.0, -0.14, 14.05],
      toPos: [0.0, 0.14, 13.5],
      fromLook: [0.0, -0.08, 0.0],
      toLook: [0.0, 0.08, 0.0],
      fromFov: 34.0,
      toFov: 33.4,
    };
  }
  if (mv.includes("tilt_down")) {
    return {
      fromPos: [0.0, 0.14, 14.05],
      toPos: [0.0, -0.14, 13.5],
      fromLook: [0.0, 0.08, 0.0],
      toLook: [0.0, -0.08, 0.0],
      fromFov: 34.0,
      toFov: 33.4,
    };
  }
  if (mv.includes("orbit") || mv.includes("parallax")) {
    return {
      fromPos: [-0.15, 0.06, 14.1],
      toPos: [0.14, -0.05, 13.48],
      fromLook: [0.0, 0.0, 0.0],
      toLook: [0.0, -0.02, 0.0],
      fromFov: 34.0,
      toFov: 33.3,
    };
  }
  if (mv.includes("foreground_to_background")) {
    return {
      fromPos: [-0.1, -0.05, 14.12],
      toPos: [0.08, 0.06, 13.35],
      fromLook: [-0.02, -0.02, 0.0],
      toLook: [0.04, 0.04, 0.0],
      fromFov: 34.0,
      toFov: 33.1,
    };
  }
  // Default: calm smooth push-in (slow_push_in / match_cut_push / locked micro-glide)
  return {
    fromPos: [0.08, 0.05, 14.12],
    toPos: [-0.06, -0.03, 13.45],
    fromLook: [0.0, 0.02, 0.0],
    toLook: [-0.02, 0.0, 0.0],
    fromFov: 34.0,
    toFov: 33.3,
  };
}

export function interpolateShotCamera(
  spec: LivingHistoryShotCameraSpec,
  progress01: number,
): CameraRigPose {
  const u = smoothGlide(clamp01(progress01));
  return {
    position: [
      lerp(spec.fromPos[0], spec.toPos[0], u),
      lerp(spec.fromPos[1], spec.toPos[1], u),
      lerp(spec.fromPos[2], spec.toPos[2], u),
    ],
    lookAt: [
      lerp(spec.fromLook[0], spec.toLook[0], u),
      lerp(spec.fromLook[1], spec.toLook[1], u),
      lerp(spec.fromLook[2], spec.toLook[2], u),
    ],
    fov: lerp(spec.fromFov ?? 34, spec.toFov ?? 33.2, u),
  };
}

// ---------------------------------------------------------------------------
// 4. 3D Depth-Displaced Parallax Plate + Live Atmospheric Particles & Sunbeams
// ---------------------------------------------------------------------------

export interface LivingHistoryDepthStageProps {
  /** Public-relative path to the hero stylized-3D plate (9:16 PNG). */
  colorPlatePath: string;
  /** Optional public-relative path to grayscale depth map (white = near, black = far). */
  depthPlatePath?: string;
  /** Maximum Z-extrusion depth in Three.js world units (safe non-distorting range: 0.45 - 0.85). */
  depthRelief?: number;
  /** Deterministic camera trajectory for this shot. */
  cameraSpec: LivingHistoryShotCameraSpec;
  /** Shot progress [0..1] for smooth camera glide. */
  shotProgress01: number;
  /** Timeline seconds for deterministic live atmospheric motion. */
  sec: number;
  /** Atmospheric tuning per shot (never one-size-fits-all). */
  bgHex?: string;
  fogHex?: string;
  sunBeamOpacity?: number;
  sunBeamRotationZ?: number;
  sunBeamPos?: [number, number, number];
  dustCount?: number;
  dustColor?: string;
  dustOpacity?: number;
  vignetteStrength?: number;
  warmHighlightTint?: string;
  exposureBoost?: number;
}

const DEPTH_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uHasDepth;
  uniform float uDepthRelief;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    float d = 0.0;
    if (uHasDepth > 0.5) {
      d = texture2D(uDepthMap, uv).r;
    } else {
      d = smoothstep(0.95, 0.12, uv.y) * 0.45;
    }
    vDepth = d;
    vec3 displaced = position + normal * (d * uDepthRelief);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const DEPTH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uColorMap;
  uniform float uTime;
  uniform float uVignette;
  uniform float uExposure;
  uniform vec3 uWarmTint;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec4 tex = texture2D(uColorMap, vUv);
    vec3 col = tex.rgb * uExposure;

    // Gentle organic sunlit atmospheric shimmer on sunlit highlights
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float shimmer = 0.014 * sin(uTime * 1.1 + vUv.x * 3.0 - vUv.y * 2.2) * smoothstep(0.4, 0.9, luma);
    col += uWarmTint * shimmer;

    // Subtle cinematic edge vignette (keeps center crisp and true to plate)
    vec2 centered = (vUv - 0.5) * vec2(1.0, 1.04);
    float vig = 1.0 - uVignette * smoothstep(0.36, 0.88, length(centered));
    col *= clamp(vig, 0.8, 1.0);

    gl_FragColor = vec4(col, tex.a);
    #include <colorspace_fragment>
  }
`;

export const LivingHistoryDepthStage: React.FC<LivingHistoryDepthStageProps> = ({
  colorPlatePath,
  depthPlatePath,
  depthRelief = 0.68,
  cameraSpec,
  shotProgress01,
  sec,
  bgHex = "#242B35",
  fogHex = "#7A6A56",
  sunBeamOpacity = 0.12,
  sunBeamRotationZ = -0.36,
  sunBeamPos = [1.1, 1.85, 1.2],
  dustCount = 22,
  dustColor = "#FFE8B8",
  dustOpacity = 0.34,
  vignetteStrength = 0.1,
  warmHighlightTint = "#FFE4B0",
  exposureBoost = 1.0,
}) => {
  const plates = useLivingHistoryPlates(colorPlatePath, depthPlatePath);
  const pose = useMemo(
    () => interpolateShotCamera(cameraSpec, shotProgress01),
    [cameraSpec, shotProgress01],
  );

  // Oversized 9:16 plane (world aspect 9:16 -> 4.5 x 8.0, scaled 1.14x to prevent edge reveal during parallax)
  const planeW = 4.5 * 1.14;
  const planeH = 8.0 * 1.14;

  const shaderMat = useMemo(() => {
    if (!plates) return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        uColorMap: { value: plates.colorTex },
        uDepthMap: { value: plates.depthTex },
        uHasDepth: { value: plates.depthTex ? 1.0 : 0.0 },
        uDepthRelief: { value: depthRelief },
        uTime: { value: sec },
        uVignette: { value: vignetteStrength },
        uExposure: { value: exposureBoost },
        uWarmTint: { value: new THREE.Color(warmHighlightTint) },
      },
      vertexShader: DEPTH_VERTEX_SHADER,
      fragmentShader: DEPTH_FRAGMENT_SHADER,
      toneMapped: false,
    });
  }, [plates]);

  if (shaderMat && plates) {
    shaderMat.uniforms.uColorMap.value = plates.colorTex;
    shaderMat.uniforms.uDepthMap.value = plates.depthTex;
    shaderMat.uniforms.uHasDepth.value = plates.depthTex ? 1.0 : 0.0;
    shaderMat.uniforms.uDepthRelief.value = depthRelief;
    shaderMat.uniforms.uTime.value = sec;
    shaderMat.uniforms.uVignette.value = vignetteStrength;
    shaderMat.uniforms.uExposure.value = exposureBoost;
    (shaderMat.uniforms.uWarmTint.value as THREE.Color).set(warmHighlightTint);
  }

  const beamTex = useMemo(() => getSoftSunbeamTexture(), []);
  const dustTex = useMemo(() => getDustGlowTexture(), []);

  const dustMotes = useMemo(
    () =>
      Array.from({ length: dustCount }, (_, i) => ({
        x: (hash2(i, 1.7) - 0.5) * 4.4,
        y: (hash2(i, 3.1) - 0.5) * 7.2,
        z: 0.85 + hash2(i, 5.3) * 1.45,
        size: 0.032 + hash2(i, 7.9) * 0.048,
        speed: 0.25 + hash2(i, 11.3) * 0.35,
        phase: hash2(i, 13.7) * Math.PI * 2,
      })),
    [dustCount],
  );

  return (
    <>
      <EditorialCameraSync pose={pose} bgHex={bgHex} fogHex={fogHex} fogDensity={0.0} />

      {shaderMat ? (
        <mesh position={[0, 0, 0]} material={shaderMat}>
          <planeGeometry args={[planeW, planeH, 64, 96]} />
        </mesh>
      ) : null}

      {/* Soft-feathered live volumetric sunlight shaft floating in 3D space */}
      {sunBeamOpacity > 0.005 ? (
        <mesh position={sunBeamPos} rotation={[0, 0, sunBeamRotationZ]} renderOrder={5}>
          <planeGeometry args={[4.4, 8.2]} />
          <meshBasicMaterial
            map={beamTex}
            transparent
            opacity={sunBeamOpacity * (0.92 + 0.08 * Math.sin(sec * 0.9))}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ) : null}

      {/* Live 3D depth-sorted drifting golden dust / pollen motes */}
      {dustMotes.map((m, i) => (
        <mesh
          key={i}
          position={[
            m.x + Math.sin(sec * m.speed + m.phase) * 0.18,
            m.y + Math.cos(sec * m.speed * 0.65 + m.phase) * 0.14 + sec * 0.04,
            m.z,
          ]}
          renderOrder={8}
        >
          <planeGeometry args={[m.size, m.size]} />
          <meshBasicMaterial
            map={dustTex}
            color={dustColor}
            transparent
            opacity={dustOpacity * (0.55 + 0.45 * Math.sin(sec * 1.3 + m.phase))}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  );
};

// ---------------------------------------------------------------------------
// 5. Production SSOT Timeline Stage (Directly Wired to `pipeline/timeline.py`)
// ---------------------------------------------------------------------------

export interface LivingHistoryTimelineStageProps {
  timeline: EpisodeTimelineData;
  /** Optional fallback plate path if a draft shot omits `visual_plate_path`. */
  fallbackPlatePath?: string;
}

/**
 * Production drop-in stage for `/buat-short` Living History episodes.
 * Preloads all unique episode plates on mount, reads the active shot from SSOT `timeline.ts`,
 * resolves its safe 3D depth-parallax camera trajectory, and renders `LivingHistoryDepthStage`.
 */
export const LivingHistoryTimelineStage: React.FC<LivingHistoryTimelineStageProps> = ({
  timeline,
  fallbackPlatePath = "living_history_preview/shot1_wide_plate.png",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const preloadSpecs = useMemo(
    () =>
      timeline.shots.map((s) => ({
        colorPath: s.visual_plate_path || fallbackPlatePath,
        depthPath: s.depth_plate_path || undefined,
      })),
    [timeline.shots, fallbackPlatePath],
  );
  usePreloadedEpisodePlates(preloadSpecs);

  const shot = getActiveShot(timeline, frame) ?? timeline.shots[0];
  const uShot = shot ? getShotProgress(shot, frame) : 0;
  const colorPlatePath = shot?.visual_plate_path || fallbackPlatePath;
  const depthPlatePath = shot?.depth_plate_path || undefined;
  const depthRelief = typeof shot?.depth_relief === "number" ? shot.depth_relief : 0.68;
  const cameraSpec = resolveLivingHistoryCameraSpec(shot?.camera_move, shot?.camera_spec);
  const fx = shot?.living_history_fx;

  return (
    <LivingHistoryDepthStage
      colorPlatePath={colorPlatePath}
      depthPlatePath={depthPlatePath}
      depthRelief={depthRelief}
      cameraSpec={cameraSpec}
      shotProgress01={uShot}
      sec={sec}
      bgHex={fx?.bgHex ?? "#2A343B"}
      sunBeamOpacity={fx?.sunBeamOpacity ?? 0.12}
      sunBeamRotationZ={fx?.sunBeamRotationZ ?? -0.38}
      sunBeamPos={fx?.sunBeamPos ?? [1.15, 1.75, 1.2]}
      dustCount={fx?.dustCount ?? 20}
      dustOpacity={fx?.dustOpacity ?? 0.32}
      vignetteStrength={fx?.vignetteStrength ?? 0.12}
    />
  );
};

// ---------------------------------------------------------------------------
// 6. Living History Episode Shell (Clean Reference Mode + Production Subtitle Mode)
// ---------------------------------------------------------------------------

export interface LivingHistoryShellProps extends StandardEpisodeProps {
  words?: readonly WordTiming[];
  timeline?: EpisodeTimelineData;
  backgroundHex?: string;
  subtitleConfigOverrides?: SubtitleConfigOverrides;
  cameraFov?: number;
  /** When true, omits ALL overlays and subtitles for pure 9:16 visual reference rendering. */
  cleanReferenceMode?: boolean;
  underSubtitleOverlay?: React.ReactNode;
  children: React.ReactNode;
}

export const LivingHistoryShell: React.FC<LivingHistoryShellProps> = ({
  words = [],
  timeline,
  audioFile,
  subtitleEnabled = true,
  subtitlePreset = "PRESET_D",
  themeGenre = "documentary",
  showSafeZoneGuides = false,
  muteAudio = false,
  backgroundHex = "#1E242D",
  subtitleConfigOverrides,
  cameraFov = 34,
  cleanReferenceMode = false,
  underSubtitleOverlay,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const positionOverrides = useMemo(
    () => (timeline ? getSubtitleOverridesFromTimeline(timeline) : undefined),
    [timeline],
  );
  const activeAccent = timeline ? getSubtitleAccentForFrame(timeline, frame) : undefined;

  const subCfg: SubtitleConfigOverrides = useMemo(
    () => ({
      enabled: !cleanReferenceMode && subtitleEnabled,
      preset: subtitlePreset,
      themeGenre,
      position: "lower-middle",
      positionOverrides,
      ...(activeAccent ? { activeHighlightColor: activeAccent } : {}),
      ...subtitleConfigOverrides,
    }),
    [
      cleanReferenceMode,
      subtitleEnabled,
      subtitlePreset,
      themeGenre,
      positionOverrides,
      activeAccent,
      subtitleConfigOverrides,
    ],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: backgroundHex }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: cameraFov, near: 0.1, far: 100, position: [0, 0, 14.0] }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NoToneMapping,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        {children}
      </ThreeCanvas>

      {audioFile && !muteAudio ? <Audio src={staticFile(audioFile)} /> : null}

      {!cleanReferenceMode ? underSubtitleOverlay ?? null : null}

      {!cleanReferenceMode && subtitleEnabled && words.length > 0 ? (
        <DynamicSubtitle
          words={words}
          config={subCfg}
          showSafeZoneGuides={showSafeZoneGuides}
        />
      ) : null}
    </AbsoluteFill>
  );
};
