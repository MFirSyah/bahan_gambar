import type { EpisodeTimelineData } from "../../../lib/timeline";

export const EP_CLI_2_TIMELINE: EpisodeTimelineData = {
  "content_id": "ep_cli_2",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "duration_seconds": 2.8,
  "duration_frames": 84,
  "shots": [
    {
      "shot_id": "S01",
      "label": "Opening Poster & Hook",
      "start_time": 0.0,
      "end_time": 2.8,
      "start_frame": 0,
      "end_frame": 84,
      "duration_frames": 84,
      "transition_in": "poster_frame_0",
      "lighting_preset": "corridor_amber_slate",
      "camera_move": "slow_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F5CB4C",
      "notes": "Placeholder scaffold shot — update from final narration duration & SYNC_BEAT_SHEET.md."
    }
  ],
  "audio_cues": [],
  "silence_drops": [],
  "subtitle_position_overrides": [],
  "subtitle_accent_overrides": [
    {
      "shot_id": "S01",
      "startFrame": 0,
      "endFrame": 84,
      "color": "#F5CB4C",
      "lighting_preset": "corridor_amber_slate"
    }
  ]
};
