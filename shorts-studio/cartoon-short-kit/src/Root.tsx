import React from "react";
import { Composition } from "remotion";
import { DUMMY_DURATION_FRAMES } from "./data/dummy-narration";
import { DEFAULT_FPS } from "./lib/timing";
import { ALL_SUBTITLE_PRESET_IDS } from "./subtitles/subtitle.presets";
import type { SubtitlePresetId } from "./subtitles/subtitle.types";
import { BRIDGE_FRAMES, BridgeShort } from "./videos/bridge/Bridge";
import {
  EP001_VIDEO_FRAMES,
  KamarNomorTujuh,
  type Ep001Props,
} from "./videos/ep001_kamar_nomor_tujuh/KamarNomorTujuh";
import {
  REGISTERED_EPISODES,
  validateUniqueCompositionIds,
} from "./videos/episodeRegistry";
import { TechnicalBenchmark6s } from "./videos/smoke-test/BenchmarkScene";
import { StudioSmokeTest, type SmokeTestProps } from "./videos/smoke-test/SmokeTestScene";
import { FlannanP01DynamicPreviewScene } from "./videos/qa_preview_flannan_dynamic/FlannanP01DynamicPreviewScene";
import { FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE } from "./videos/qa_preview_flannan_dynamic/previewTimeline";
import {
  LIVING_HISTORY_PREVIEW_FRAMES,
  LivingHistoryPreviewScene,
} from "./videos/living_history_preview/LivingHistoryPreviewScene";

const SmokeComp = StudioSmokeTest as React.FC<Record<string, unknown>>;
const BenchComp = TechnicalBenchmark6s as React.FC<Record<string, unknown>>;
const Ep001Comp = KamarNomorTujuh as React.FC<Record<string, unknown>>;
const FlannanDynamicPreviewComp = FlannanP01DynamicPreviewScene as React.FC<Record<string, unknown>>;
const LivingHistoryPreviewComp = LivingHistoryPreviewScene as React.FC<Record<string, unknown>>;

const STATIC_COMPOSITION_IDS: readonly string[] = [
  "Ep001KamarNomorTujuh",
  "StudioSmokeTest",
  ...ALL_SUBTITLE_PRESET_IDS.map((p) => `SubtitlePreset${p.replace("PRESET_", "")}`),
  "TechnicalBenchmark6s",
  "BridgeShort",
  "FlannanP01DynamicPreview",
  "LivingHistoryPreview",
];

export const RemotionRoot: React.FC = () => {
  validateUniqueCompositionIds(STATIC_COMPOSITION_IDS, REGISTERED_EPISODES);

  return (
    <>
      {/* Dynamically registered batch / standalone episode compositions (via register-composition.mjs) */}
      {REGISTERED_EPISODES.map((ep) => (
        <Composition
          key={ep.id}
          id={ep.id}
          component={ep.component}
          durationInFrames={ep.durationInFrames}
          fps={ep.fps}
          width={ep.width}
          height={ep.height}
          defaultProps={ep.defaultProps}
        />
      ))}

      {/* EP001 — Kamar Nomor Tujuh (Production Reference — DO NOT MODIFY, 1080x1920 @ 30 FPS) */}
      <Composition
        id="Ep001KamarNomorTujuh"
        component={Ep001Comp}
        durationInFrames={EP001_VIDEO_FRAMES}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
        defaultProps={
          {
            audioFile: "ep001/ep001_final_mix.wav",
            subtitleEnabled: true,
            subtitlePreset: "PRESET_A",
            showSafeZoneGuides: false,
            muteAudio: false,
          } satisfies Ep001Props as Record<string, unknown>
        }
      />

      {/* Main Phase 1 reusable 2D-on-3D smoke test & dynamic subtitle composition */}
      <Composition
        id="StudioSmokeTest"
        component={SmokeComp}
        durationInFrames={DUMMY_DURATION_FRAMES}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
        defaultProps={
          {
            preset: "PRESET_A",
            subtitleEnabled: true,
            subtitlePosition: "lower-middle",
            showSafeZoneGuides: false,
            showTopPresetTag: false,
            lightingMood: "twilight",
          } satisfies SmokeTestProps as Record<string, unknown>
        }
      />

      {/* One-click Remotion Studio preview compositions for all 6 mandatory presets (A-F) */}
      {ALL_SUBTITLE_PRESET_IDS.map((presetId: SubtitlePresetId) => {
        const suffix = presetId.replace("PRESET_", "");
        return (
          <Composition
            key={presetId}
            id={`SubtitlePreset${suffix}`}
            component={SmokeComp}
            durationInFrames={DUMMY_DURATION_FRAMES}
            fps={DEFAULT_FPS}
            width={1080}
            height={1920}
            defaultProps={
              {
                preset: presetId,
                subtitleEnabled: true,
                subtitlePosition: "lower-middle",
                showSafeZoneGuides: true,
                showTopPresetTag: true,
                lightingMood: "twilight",
              } satisfies SmokeTestProps as Record<string, unknown>
            }
          />
        );
      })}

      {/* Separate 6-second technical MP4 benchmark (dummy synthesized WAV + Preset A subtitle) */}
      <Composition
        id="TechnicalBenchmark6s"
        component={BenchComp}
        durationInFrames={180}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
        defaultProps={{
          audioFile: "benchmark_dummy_6s.wav",
          preset: "PRESET_A",
          subtitleEnabled: true,
          subtitlePosition: "lower-middle",
          showSafeZoneGuides: false,
          showTopPresetTag: false,
          lightingMood: "twilight",
        }}
      />

      {/* Upstream claude-animated-shorts reference template composition */}
      <Composition
        id="BridgeShort"
        component={BridgeShort}
        durationInFrames={BRIDGE_FRAMES}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
      />

      {/* Isolated Phase 7 QA Preview (28-shot dynamic footage + audible BGM; never touches legacy batch!) */}
      <Composition
        id="FlannanP01DynamicPreview"
        component={FlannanDynamicPreviewComp}
        durationInFrames={FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE.duration_frames}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
        defaultProps={{
          audioFile: "qa_previews/flannan_p01_preview_mix.wav",
          subtitleEnabled: true,
          subtitlePreset: "PRESET_D",
          themeGenre: "documentary",
          showSafeZoneGuides: false,
          muteAudio: false,
        }}
      />
      {/* Living History — Animated Worlds Style Preview (4-shot clean visual direction check, RX 570 safe) */}
      <Composition
        id="LivingHistoryPreview"
        component={LivingHistoryPreviewComp}
        durationInFrames={LIVING_HISTORY_PREVIEW_FRAMES}
        fps={DEFAULT_FPS}
        width={1080}
        height={1920}
        defaultProps={{
          cleanReferenceMode: true,
          subtitleEnabled: false,
          subtitlePreset: "PRESET_D",
          themeGenre: "documentary",
          showSafeZoneGuides: false,
          muteAudio: true,
        }}
      />
    </>
  );
};
