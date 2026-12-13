import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { EffectComposer as EffectComposerImpl } from "postprocessing";
import { continueRender, delayRender, useCurrentFrame, useRemotionEnvironment } from "remotion";

/**
 * Synchronizes `@react-three/postprocessing` v3.2+ (`EffectComposer` initializes
 * asynchronously across multiple React commits with `useState(null)`) with
 * `@remotion/three`'s `renderStill` / headless frame renderer (`frameloop="never"`).
 *
 * Without this gate, Remotion captures Frame 0 or cold-mount `renderStill` frames
 * before `composer.passes` are mounted, producing a blank WebGL canvas.
 */
export const usePostComposerSync = (
  composerRef: React.RefObject<EffectComposerImpl | null | undefined>,
  minPasses: number = 2,
): void => {
  const frame = useCurrentFrame();
  const { advance, gl, size } = useThree();
  const { isRendering } = useRemotionEnvironment();
  const readyHoldRef = useRef<number | null>(null);
  const isReadyRef = useRef(false);

  // Hold render until EffectComposer instance + passes have finished mounting
  useEffect(() => {
    if (!isRendering || isReadyRef.current) return;
    if (readyHoldRef.current === null) {
      readyHoldRef.current = delayRender("Waiting for EffectComposer passes to mount");
    }

    let cancelled = false;
    let rafId = 0;
    let attempts = 0;

    const checkAndFlush = () => {
      if (cancelled) return;
      const composer = composerRef.current;
      attempts += 1;
      if ((composer && composer.passes.length >= minPasses) || attempts >= 24) {
        if (composer) {
          composer.setSize(size.width, size.height);
        }
        advance(performance.now());
        gl.getContext().flush();
        isReadyRef.current = true;
        if (readyHoldRef.current !== null) {
          continueRender(readyHoldRef.current);
          readyHoldRef.current = null;
        }
        return;
      }
      rafId = requestAnimationFrame(checkAndFlush);
    };

    rafId = requestAnimationFrame(checkAndFlush);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (readyHoldRef.current !== null) {
        continueRender(readyHoldRef.current);
        readyHoldRef.current = null;
      }
    };
  }, [advance, composerRef, gl, isRendering, minPasses, size.height, size.width]);

  // On subsequent frames after mount, advance AFTER child components commit
  useEffect(() => {
    if (!isRendering || !isReadyRef.current) return;
    const composer = composerRef.current;
    if (composer && composer.passes.length >= minPasses) {
      advance(performance.now());
      gl.getContext().flush();
    }
  }, [advance, composerRef, frame, gl, isRendering, minPasses]);
};
