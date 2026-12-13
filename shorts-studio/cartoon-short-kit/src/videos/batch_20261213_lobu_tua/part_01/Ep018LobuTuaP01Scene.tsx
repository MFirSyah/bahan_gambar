import React from "react";
import type { StandardEpisodeProps } from "../../../lib/editorial25d";
import {
  LivingHistoryShell,
  LivingHistoryTimelineStage,
} from "../../../lib/livingHistoryWorld";
import { EP018_LOBU_TUA_P01_TIMELINE } from "./timeline";
import { EP018_LOBU_TUA_P01_WORDS } from "./words";

export const Ep018LobuTuaP01Scene: React.FC<StandardEpisodeProps> = (props) => (
  <LivingHistoryShell
    words={EP018_LOBU_TUA_P01_WORDS}
    timeline={EP018_LOBU_TUA_P01_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
    themeGenre={props.themeGenre ?? "documentary"}
    cleanReferenceMode={false}
    {...props}
  >
    <LivingHistoryTimelineStage timeline={EP018_LOBU_TUA_P01_TIMELINE} />
  </LivingHistoryShell>
);
