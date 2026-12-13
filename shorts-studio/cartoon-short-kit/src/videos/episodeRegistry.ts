/**
 * Generic Remotion Episode Composition Registry.
 *
 * New standalone & multipart batch episodes register into
 * `registeredEpisodes.generated.ts` via `scripts/register-composition.mjs`
 * (or `npm.cmd run register:episode`). `Ep001KamarNomorTujuh` remains
 * registered statically and untouched in `src/Root.tsx`.
 */
import type React from "react";
import { REGISTERED_EPISODE_ENTRIES } from "./registeredEpisodes.generated";

export interface RegisteredEpisodeSpec {
  /** Unique Remotion composition ID (`[A-Za-z0-9-]+`). */
  id: string;
  /** Unique studio episode / content ID (e.g. `s01_part01`). */
  episodeId: string;
  component: React.FC<Record<string, unknown>>;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  defaultProps: Record<string, unknown>;
  batchId?: string;
  seriesId?: string | null;
  partNumber?: number | null;
}

export function validateUniqueCompositionIds(
  staticIds: readonly string[],
  dynamicEntries: readonly RegisteredEpisodeSpec[],
): void {
  const seen = new Set<string>(staticIds);
  const seenEpisodes = new Set<string>();
  for (const entry of dynamicEntries) {
    if (seen.has(entry.id)) {
      throw new Error(`Duplicate Remotion composition ID detected: '${entry.id}'`);
    }
    seen.add(entry.id);
    if (seenEpisodes.has(entry.episodeId)) {
      throw new Error(`Duplicate registered episodeId detected: '${entry.episodeId}'`);
    }
    seenEpisodes.add(entry.episodeId);
    const durSec = entry.durationInFrames / Math.max(1, entry.fps);
    if (durSec > 90.05) {
      throw new Error(
        `Composition '${entry.id}' duration ${durSec.toFixed(2)}s exceeds 90.0s Shorts maximum.`,
      );
    }
  }
}

export const REGISTERED_EPISODES: readonly RegisteredEpisodeSpec[] = REGISTERED_EPISODE_ENTRIES;
