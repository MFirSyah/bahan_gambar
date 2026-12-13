import type { EpisodeTimelineData } from "../../../lib/timeline";

export const EP008_SIARAN_PUKUL_0112_P06_TIMELINE: EpisodeTimelineData = {
  "content_id": "ep008_siaran_pukul_0112_p06",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "duration_seconds": 58.15,
  "duration_frames": 1745,
  "shots": [
    {
      "shot_id": "S01",
      "label": "Poster: Lari di Koridor Menuju ON AIR",
      "start_time": 0.0,
      "end_time": 8.0,
      "start_frame": 0,
      "end_frame": 240,
      "duration_frames": 240,
      "transition_in": "poster_frame_0",
      "lighting_preset": "crimson_twist",
      "camera_move": "rear_tracking_glide",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Frame 0 finale penuh adrenalin & cahaya merah dramatis."
    },
    {
      "shot_id": "S02",
      "label": "Insert: Pintu Studio Terkunci Rapat",
      "start_time": 8.0,
      "end_time": 12.55,
      "start_frame": 240,
      "end_frame": 377,
      "duration_frames": 137,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "macro_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Stempel visual TERKUNCI."
    },
    {
      "shot_id": "S03",
      "label": "Insert: Pengeras Suara Koridor Bergetar",
      "start_time": 12.55,
      "end_time": 21.6,
      "start_frame": 377,
      "end_frame": 648,
      "duration_frames": 271,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "macro_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Suara siaran penutupan terdengar persis seperti Galih."
    },
    {
      "shot_id": "S04",
      "label": "Portrait: Galih Membeku — Suara Hidup",
      "start_time": 21.6,
      "end_time": 36.8,
      "start_frame": 648,
      "end_frame": 1104,
      "duration_frames": 456,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "tightening_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Bukan lagi pita kaset, melainkan suara hidup Rendra."
    },
    {
      "shot_id": "S05",
      "label": "Menggedor Kaca Studio Berembun",
      "start_time": 36.8,
      "end_time": 41.35,
      "start_frame": 1104,
      "end_frame": 1241,
      "duration_frames": 137,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "push_in_micro_drift",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Z-sandwich kaca berembun memisahkan Galih & Rendra."
    },
    {
      "shot_id": "S06",
      "label": "REVEAL: Rendra Berjaket Sama & Cangkir Kopi",
      "start_time": 41.35,
      "end_time": 50.8,
      "start_frame": 1241,
      "end_frame": 1524,
      "duration_frames": 283,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "slow_push_in",
      "dof_enabled": false,
      "intentional_stillness": true,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Uncanny double payoff & callback cangkir kopi kiri meja."
    },
    {
      "shot_id": "S07",
      "label": "Closing Pull-Out: Terkunci di Koridor Sunyi",
      "start_time": 50.8,
      "end_time": 58.15,
      "start_frame": 1524,
      "end_frame": 1745,
      "duration_frames": 221,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "slow_pull_out",
      "dof_enabled": false,
      "intentional_stillness": true,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Signature poetic antithesis ending; lampu merah menyala tenang."
    }
  ],
  "audio_cues": [
    {
      "cue_id": "SFX-01",
      "section": "sfx_cues",
      "t_sec": 9.95,
      "frame": 299,
      "shot_id": "S02",
      "gain": 0.3,
      "pan": 0.0,
      "asset": "lock_turn",
      "impulse_group": null,
      "impulse_strength": 0.3,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Rattling locked studio handle"
    },
    {
      "cue_id": "SFX-02",
      "section": "sfx_cues",
      "t_sec": 13.0,
      "frame": 390,
      "shot_id": "S03",
      "gain": 0.14,
      "pan": -0.2,
      "asset": "electronic_beep",
      "impulse_group": null,
      "impulse_strength": 0.14,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Corridor monitor speaker broadcast tone"
    },
    {
      "cue_id": "SFX-03",
      "section": "sfx_cues",
      "t_sec": 37.55,
      "frame": 1127,
      "shot_id": "S05",
      "gain": 0.36,
      "pan": 0.0,
      "asset": "wood_knock_3x",
      "impulse_group": null,
      "impulse_strength": 0.36,
      "in_speech_pause": false,
      "overlapping_words": [
        "Galih"
      ],
      "purpose": "3 desperate glass-pounding knocks"
    },
    {
      "cue_id": "SFX-04",
      "section": "sfx_cues",
      "t_sec": 43.5,
      "frame": 1305,
      "shot_id": "S06",
      "gain": 0.19,
      "pan": 0.0,
      "asset": "twist_riser",
      "impulse_group": null,
      "impulse_strength": 0.19,
      "in_speech_pause": false,
      "overlapping_words": [
        "jaket"
      ],
      "purpose": "Slow eerie swell as Rendra lifts coffee mug"
    },
    {
      "cue_id": "SFX-05",
      "section": "sfx_cues",
      "t_sec": 48.35,
      "frame": 1451,
      "shot_id": "S06",
      "gain": 0.32,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.32,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Chilling turn of Rendra's gaze"
    },
    {
      "cue_id": "SFX-06",
      "section": "sfx_cues",
      "t_sec": 55.75,
      "frame": 1673,
      "shot_id": "S07",
      "gain": 0.42,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.42,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Series finale closing drop"
    },
    {
      "cue_id": "FOL-01",
      "section": "foley_cues",
      "t_sec": 0.35,
      "frame": 11,
      "shot_id": "S01",
      "gain": 0.28,
      "pan": 0.0,
      "asset": "footsteps_walk",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": false,
      "overlapping_words": [
        "Galih"
      ],
      "purpose": "Urgent corridor sprint steps"
    },
    {
      "cue_id": "FOL-02",
      "section": "foley_cues",
      "t_sec": 3.4,
      "frame": 102,
      "shot_id": "S01",
      "gain": 0.24,
      "pan": 0.0,
      "asset": "footsteps_walk",
      "impulse_group": null,
      "impulse_strength": 0.24,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Continued sprint reaching studio door"
    }
  ],
  "silence_drops": [
    {
      "start_s": 36.25,
      "end_s": 37.3,
      "start_frame": 1088,
      "end_frame": 1119,
      "ramp_out_ms": 120.0,
      "ramp_in_ms": 150.0,
      "reason": "Hening ironis setelah 'Hanya angin bukit' sebelum gedoran kaca"
    }
  ],
  "subtitle_position_overrides": [],
  "subtitle_accent_overrides": [
    {
      "shot_id": "S01",
      "startFrame": 0,
      "endFrame": 240,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S02",
      "startFrame": 240,
      "endFrame": 377,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S03",
      "startFrame": 377,
      "endFrame": 648,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S04",
      "startFrame": 648,
      "endFrame": 1104,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S05",
      "startFrame": 1104,
      "endFrame": 1241,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S06",
      "startFrame": 1241,
      "endFrame": 1524,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S07",
      "startFrame": 1524,
      "endFrame": 1745,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    }
  ]
};
