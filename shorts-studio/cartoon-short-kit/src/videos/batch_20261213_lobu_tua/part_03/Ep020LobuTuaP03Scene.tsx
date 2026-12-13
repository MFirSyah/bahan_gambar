import React from "react";
import type { StandardEpisodeProps } from "../../../lib/editorial25d";
import {
  LivingHistoryShell,
  LivingHistoryTimelineStage,
} from "../../../lib/livingHistoryWorld";
import { EP020_LOBU_TUA_P03_TIMELINE } from "./timeline";
import { EP020_LOBU_TUA_P03_WORDS } from "./words";

export const Ep020LobuTuaP03Scene: React.FC<StandardEpisodeProps> = (props) => (
  <LivingHistoryShell
    words={EP020_LOBU_TUA_P03_WORDS}
    timeline={EP020_LOBU_TUA_P03_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
    themeGenre={props.themeGenre ?? "documentary"}
    cleanReferenceMode={false}
    {...props}
  >
    <LivingHistoryTimelineStage timeline={EP020_LOBU_TUA_P03_TIMELINE} />
  </LivingHistoryShell>
);
