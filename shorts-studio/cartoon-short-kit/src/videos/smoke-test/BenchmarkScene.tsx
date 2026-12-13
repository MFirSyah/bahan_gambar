import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { StudioSmokeTest, type SmokeTestProps } from "./SmokeTestScene";

export interface BenchmarkSceneProps extends SmokeTestProps {
  audioFile?: string;
}

/**
 * Separate 6-second technical benchmark composition (Task 5 Post-Phase 1 Validation).
 * Uses ONLY local synthesized dummy audio (`benchmark_dummy_6s.wav`) and dummy local
 * subtitle timing fixture — NOT a production episode and ZERO TTS API calls.
 */
export const TechnicalBenchmark6s: React.FC<BenchmarkSceneProps> = ({
  audioFile = "benchmark_dummy_6s.wav",
  preset = "PRESET_A",
  lightingMood = "twilight",
  subtitleEnabled = true,
  showSafeZoneGuides = false,
  showTopPresetTag = false,
  ...rest
}) => {
  return (
    <AbsoluteFill>
      <Audio src={staticFile(audioFile)} volume={0.85} />
      <StudioSmokeTest
        preset={preset}
        lightingMood={lightingMood}
        subtitleEnabled={subtitleEnabled}
        showSafeZoneGuides={showSafeZoneGuides}
        showTopPresetTag={showTopPresetTag}
        {...rest}
      />
    </AbsoluteFill>
  );
};
