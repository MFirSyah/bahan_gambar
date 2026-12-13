import type { EpisodeTimelineData } from "../../../lib/timeline";

export const EP005_SIARAN_PUKUL_0112_P03_TIMELINE: EpisodeTimelineData = {
  "content_id": "ep005_siaran_pukul_0112_p03",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "duration_seconds": 63.64,
  "duration_frames": 1909,
  "shots": [
    {
      "shot_id": "S01",
      "label": "Poster: Memasuki Ruang Arsip Gelap",
      "start_time": 0.0,
      "end_time": 12.6,
      "start_frame": 0,
      "end_frame": 378,
      "duration_frames": 378,
      "transition_in": "poster_frame_0",
      "lighting_preset": "amber_hall",
      "camera_move": "rear_tracking_glide",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F5CB4C",
      "notes": "Rak pita reel-to-reel tinggi di kiri & kanan, debu melayang."
    },
    {
      "shot_id": "S02",
      "label": "Close-Up: Galih Terdiam Membeku",
      "start_time": 12.6,
      "end_time": 15.1,
      "start_frame": 378,
      "end_frame": 453,
      "duration_frames": 75,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "tightening_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F5CB4C",
      "notes": "Reaksi sebelum bukti kabel tergunting ditampilkan."
    },
    {
      "shot_id": "S03",
      "label": "Insert: Kabel EXT 02 Tergunting Rata",
      "start_time": 15.1,
      "end_time": 19.05,
      "start_frame": 453,
      "end_frame": 572,
      "duration_frames": 119,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "macro_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "100% tajam: EXT 02 · KABEL TERGUNTING RATA."
    },
    {
      "shot_id": "S04",
      "label": "High-Angle: Ruangan Tanpa Jendela",
      "start_time": 19.05,
      "end_time": 29.4,
      "start_frame": 572,
      "end_frame": 882,
      "duration_frames": 310,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "high_angle_glide",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AE4FF",
      "notes": "Menegaskan tidak ada jendela maupun pintu lain."
    },
    {
      "shot_id": "S05",
      "label": "Push-In: Panel Sekering Terbuka",
      "start_time": 29.4,
      "end_time": 39.1,
      "start_frame": 882,
      "end_frame": 1173,
      "duration_frames": 291,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "tightening_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Menjelaskan bagaimana lampu koridor dimatikan pukul 01.12."
    },
    {
      "shot_id": "S06",
      "label": "Insert: Gulungan Pita Label GALIH",
      "start_time": 39.1,
      "end_time": 48.1,
      "start_frame": 1173,
      "end_frame": 1443,
      "duration_frames": 270,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "macro_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F5CB4C",
      "notes": "100% tajam: label masking tape GALIH · POTONGAN 01:12."
    },
    {
      "shot_id": "S07",
      "label": "Cliffhanger: Pita Berputar & Selotip",
      "start_time": 48.1,
      "end_time": 63.64,
      "start_frame": 1443,
      "end_frame": 1909,
      "duration_frames": 466,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "macro_push_in",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5765",
      "notes": "Twist P3: ramalan dirangkai dari potongan siaran sendiri."
    }
  ],
  "audio_cues": [
    {
      "cue_id": "SFX-01",
      "section": "sfx_cues",
      "t_sec": 0.45,
      "frame": 14,
      "shot_id": "S01",
      "gain": 0.26,
      "pan": -0.1,
      "asset": "door_open_creak",
      "impulse_group": null,
      "impulse_strength": 0.26,
      "in_speech_pause": false,
      "overlapping_words": [
        "ruang"
      ],
      "purpose": "Archive door creak on opening hook"
    },
    {
      "cue_id": "SFX-02",
      "section": "sfx_cues",
      "t_sec": 15.8,
      "frame": 474,
      "shot_id": "S03",
      "gain": 0.28,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Shock cut to snipped telephone cord"
    },
    {
      "cue_id": "SFX-03",
      "section": "sfx_cues",
      "t_sec": 31.6,
      "frame": 948,
      "shot_id": "S05",
      "gain": 0.2,
      "pan": 0.15,
      "asset": "metal_click",
      "impulse_group": null,
      "impulse_strength": 0.2,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Fuse box metallic presence"
    },
    {
      "cue_id": "SFX-04",
      "section": "sfx_cues",
      "t_sec": 49.6,
      "frame": 1488,
      "shot_id": "S07",
      "gain": 0.24,
      "pan": 0.0,
      "asset": "metal_click",
      "impulse_group": null,
      "impulse_strength": 0.24,
      "in_speech_pause": false,
      "overlapping_words": [
        "pita"
      ],
      "purpose": "Portable tape deck PLAY button click"
    },
    {
      "cue_id": "SFX-05",
      "section": "sfx_cues",
      "t_sec": 51.0,
      "frame": 1530,
      "shot_id": "S07",
      "gain": 0.17,
      "pan": 0.0,
      "asset": "twist_riser",
      "impulse_group": null,
      "impulse_strength": 0.17,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Rising dread before tape splice payoff"
    },
    {
      "cue_id": "SFX-06",
      "section": "sfx_cues",
      "t_sec": 61.35,
      "frame": 1841,
      "shot_id": "S07",
      "gain": 0.36,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.36,
      "in_speech_pause": false,
      "overlapping_words": [
        "belas."
      ],
      "purpose": "Finale sting on 'satu dua belas'"
    },
    {
      "cue_id": "FOL-01",
      "section": "foley_cues",
      "t_sec": 4.0,
      "frame": 120,
      "shot_id": "S01",
      "gain": 0.18,
      "pan": 0.0,
      "asset": "footsteps_walk",
      "impulse_group": null,
      "impulse_strength": 0.18,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Slow careful steps into archive"
    },
    {
      "cue_id": "FOL-02",
      "section": "foley_cues",
      "t_sec": 43.95,
      "frame": 1319,
      "shot_id": "S06",
      "gain": 0.16,
      "pan": 0.05,
      "asset": "paper_rustle",
      "impulse_group": null,
      "impulse_strength": 0.16,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Lifting tape box label"
    }
  ],
  "silence_drops": [
    {
      "start_s": 14.4,
      "end_s": 15.8,
      "start_frame": 432,
      "end_frame": 474,
      "ramp_out_ms": 120.0,
      "ramp_in_ms": 180.0,
      "reason": "Hening penuh setelah 'Galih terdiam.' sebelum kabel terputus"
    }
  ],
  "subtitle_position_overrides": [],
  "subtitle_accent_overrides": [
    {
      "shot_id": "S01",
      "startFrame": 0,
      "endFrame": 378,
      "color": "#F5CB4C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S02",
      "startFrame": 378,
      "endFrame": 453,
      "color": "#F5CB4C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S03",
      "startFrame": 453,
      "endFrame": 572,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S04",
      "startFrame": 572,
      "endFrame": 882,
      "color": "#7AE4FF",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S05",
      "startFrame": 882,
      "endFrame": 1173,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S06",
      "startFrame": 1173,
      "endFrame": 1443,
      "color": "#F5CB4C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S07",
      "startFrame": 1443,
      "endFrame": 1909,
      "color": "#FF5765",
      "lighting_preset": "crimson_twist"
    }
  ]
};
