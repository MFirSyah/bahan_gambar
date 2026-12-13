import React from "react";
import type { StandardEpisodeProps } from "../../../lib/editorial25d";
import {
  LivingHistoryShell,
  LivingHistoryTimelineStage,
} from "../../../lib/livingHistoryWorld";
import { EP019_LOBU_TUA_P02_TIMELINE } from "./timeline";
import { EP019_LOBU_TUA_P02_WORDS } from "./words";

export const Ep019LobuTuaP02Scene: React.FC<StandardEpisodeProps> = (props) => (
  <LivingHistoryShell
    words={EP019_LOBU_TUA_P02_WORDS}
    timeline={EP019_LOBU_TUA_P02_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_D"}
    themeGenre={props.themeGenre ?? "documentary"}
    cleanReferenceMode={false}
    {...props}
  >
    <LivingHistoryTimelineStage timeline={EP019_LOBU_TUA_P02_TIMELINE} />
  </LivingHistoryShell>
);
