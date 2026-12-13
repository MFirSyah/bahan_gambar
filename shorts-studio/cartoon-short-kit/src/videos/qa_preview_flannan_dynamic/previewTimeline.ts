import type { EpisodeTimelineData } from "../../lib/timeline";

export const FLANNAN_P01_DYNAMIC_PREVIEW_TIMELINE: EpisodeTimelineData = {
  "content_id": "ep009_flannan_p01_dynamic_preview",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "duration_seconds": 71.2,
  "duration_frames": 2136,
  "shots": [
    {
      "shot_id": "S01",
      "label": "Poster Wide: Mercusuar Eilean Mor Atlantik Utara",
      "shot_type": "establishing_wide",
      "start_time": 0.0,
      "end_time": 2.95,
      "start_frame": 0,
      "end_frame": 89,
      "duration_seconds": 2.95,
      "duration_frames": 89,
      "transition_in": "poster_frame_0",
      "lighting_preset": "amber_hall",
      "camera_move": "fast_push_in",
      "camera_motion": {
        "move": "fast_push_in",
        "speed": 1.35,
        "intensity": 1.15,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P01",
        "text": "Baru setahun menyala di Atlantik Utara,",
        "audio_start_time": 0.0,
        "audio_end_time": 2.76
      },
      "subtitle_anchor": "Baru setahun menyala di Atlantik Utara,",
      "visual_asset": "lighthouse_island_establishing_wide",
      "character_action": "none_establishing_beacon",
      "environment_action": "golden_lighthouse_beam_sweeping_storm_waves_and_sea_mist",
      "motion_events": [
        {
          "event_id": "ME01",
          "t_sec": 1.04,
          "frame": 31,
          "trigger_word": "menyala",
          "action": "beam_flare_pulse",
          "target": "lighthouse_beacon",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "hook_intro"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S02",
      "label": "Low Angle: Menara Batu Eilean Mor",
      "shot_type": "low_angle",
      "start_time": 2.95,
      "end_time": 5.1,
      "start_frame": 89,
      "end_frame": 153,
      "duration_seconds": 2.15,
      "duration_frames": 64,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "dynamic_tilt_up",
      "camera_motion": {
        "move": "dynamic_tilt_up",
        "speed": 1.35,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P02",
        "text": "mercusuar Eilean Mor",
        "audio_start_time": 3.28,
        "audio_end_time": 4.96
      },
      "subtitle_anchor": "mercusuar Eilean Mor mendadak",
      "visual_asset": "lighthouse_tower_low_angle_tilt",
      "character_action": "none_monument_scale",
      "environment_action": "storm_clouds_racing_behind_lit_stone_tower_and_sweeping_beam",
      "motion_events": [
        {
          "event_id": "ME02",
          "t_sec": 3.28,
          "frame": 98,
          "trigger_word": "mercusuar",
          "action": "tower_tilt_reveal",
          "target": "tower_cupola",
          "intensity": 1.0,
          "duration_s": 1.4
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "establish_scale"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S03",
      "label": "ECU Lensa Fresnel: Lampu Mendadak Padam",
      "shot_type": "extreme_closeup_object",
      "start_time": 5.1,
      "end_time": 7.5,
      "start_frame": 153,
      "end_frame": 225,
      "duration_seconds": 2.4,
      "duration_frames": 72,
      "transition_in": "whip_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.55,
        "intensity": 1.25,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P03",
        "text": "mendadak gelap gulita.",
        "audio_start_time": 4.96,
        "audio_end_time": 6.84
      },
      "subtitle_anchor": "mendadak gelap gulita.",
      "visual_asset": "fresnel_lens_blackout_ecu",
      "character_action": "none_object_focus",
      "environment_action": "spinning_fresnel_prism_flickers_and_snaps_to_cold_blackout",
      "motion_events": [
        {
          "event_id": "ME03",
          "t_sec": 5.84,
          "frame": 175,
          "trigger_word": "gelap",
          "action": "lamp_blackout",
          "target": "fresnel_lamp",
          "intensity": 1.0,
          "duration_s": 0.45
        }
      ],
      "sfx_cue": [
        "SFX-01"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "blackout_sting"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF6B70",
      "notes": ""
    },
    {
      "shot_id": "S04",
      "label": "Environmental Vista: Tebing Basalt Utara Skotlandia",
      "shot_type": "environmental_cinematic",
      "start_time": 7.5,
      "end_time": 10.5,
      "start_frame": 225,
      "end_frame": 315,
      "duration_seconds": 3.0,
      "duration_frames": 90,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "controlled_orbit",
      "camera_motion": {
        "move": "controlled_orbit",
        "speed": 1.25,
        "intensity": 1.15,
        "easing": "ease_in_out_sine"
      },
      "narration_anchor": {
        "phrase_id": "P04",
        "text": "Menara batu di utara Skotlandia itu",
        "audio_start_time": 8.13,
        "audio_end_time": 10.44
      },
      "subtitle_anchor": "Menara batu di utara Skotlandia itu baru",
      "visual_asset": "scottish_cliff_waves_orbit",
      "character_action": "none_landscape_isolation",
      "environment_action": "atlantic_waves_crashing_on_basalt_rocks_under_unlit_stone_tower",
      "motion_events": [
        {
          "event_id": "ME04",
          "t_sec": 8.13,
          "frame": 244,
          "trigger_word": "Menara",
          "action": "wave_surge_spray",
          "target": "cliff_waves",
          "intensity": 1.0,
          "duration_s": 1.2
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "documentary_bed"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S05",
      "label": "Detail Insert: Plakat Kuningan 7 Desember 1899",
      "shot_type": "detail_insert",
      "start_time": 10.5,
      "end_time": 13.1,
      "start_frame": 315,
      "end_frame": 393,
      "duration_seconds": 2.6,
      "duration_frames": 78,
      "transition_in": "hard_cut",
      "lighting_preset": "doc_neutral",
      "camera_move": "parallax_pass",
      "camera_motion": {
        "move": "parallax_pass",
        "speed": 1.3,
        "intensity": 1.1,
        "easing": "ease_in_out_sine"
      },
      "narration_anchor": {
        "phrase_id": "P05",
        "text": "baru beroperasi sejak tujuh Desember",
        "audio_start_time": 10.44,
        "audio_end_time": 13.02
      },
      "subtitle_anchor": "baru beroperasi sejak tujuh Desember delapan",
      "visual_asset": "brass_plaque_1899_gear_insert",
      "character_action": "none_archival_object",
      "environment_action": "clockwork_lantern_gears_turning_with_warm_amber_reflection_sweep",
      "motion_events": [
        {
          "event_id": "ME05",
          "t_sec": 11.92,
          "frame": 358,
          "trigger_word": "tujuh",
          "action": "plaque_glint_sweep",
          "target": "brass_plaque",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "archival_context"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S06",
      "label": "Dolly-Out Reveal: Isolasi 1899 di Tengah Samudra",
      "shot_type": "reveal_shot",
      "start_time": 13.1,
      "end_time": 15.5,
      "start_frame": 393,
      "end_frame": 465,
      "duration_seconds": 2.4,
      "duration_frames": 72,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "dolly_out_reveal",
      "camera_motion": {
        "move": "dolly_out_reveal",
        "speed": 1.4,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P06",
        "text": "delapan belas sembilan puluh sembilan.",
        "audio_start_time": 13.02,
        "audio_end_time": 14.66
      },
      "subtitle_anchor": "delapan belas sembilan puluh sembilan.",
      "visual_asset": "island_isolation_pullback_reveal",
      "character_action": "none_horizon_scale",
      "environment_action": "receding_beacon_glow_swallowed_by_vast_dark_ocean_and_fog",
      "motion_events": [
        {
          "event_id": "ME06",
          "t_sec": 13.02,
          "frame": 391,
          "trigger_word": "delapan",
          "action": "fog_thickening_reveal",
          "target": "ocean_mist",
          "intensity": 1.0,
          "duration_s": 1.5
        }
      ],
      "sfx_cue": [
        "SFX-02"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "transition_swell"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S07",
      "label": "Medium Character Tracking: Tiga Penjaga Bertugas",
      "shot_type": "medium_character",
      "start_time": 15.5,
      "end_time": 19.1,
      "start_frame": 465,
      "end_frame": 573,
      "duration_seconds": 3.6,
      "duration_frames": 108,
      "transition_in": "whip_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "fast_tracking",
      "camera_motion": {
        "move": "fast_tracking",
        "speed": 1.25,
        "intensity": 1.15,
        "easing": "linear"
      },
      "narration_anchor": {
        "phrase_id": "P07",
        "text": "Tiga penjaga berpengalaman bertugas di sana.",
        "audio_start_time": 16.18,
        "audio_end_time": 18.78
      },
      "subtitle_anchor": "Tiga penjaga berpengalaman bertugas di sana.",
      "visual_asset": "three_keepers_walkway_animated",
      "character_action": "three_keepers_walking_checking_lantern_and_turning_heads_in_oilskins",
      "environment_action": "warm_lantern_glare_and_wind_driven_mist_across_stone_parapet",
      "motion_events": [
        {
          "event_id": "ME07",
          "t_sec": 16.18,
          "frame": 485,
          "trigger_word": "Tiga",
          "action": "keepers_patrol_step",
          "target": "three_keepers",
          "intensity": 1.0,
          "duration_s": 2.2
        }
      ],
      "sfx_cue": [
        "FOL-01"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "characters_intro"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S08",
      "label": "Close-Up Karakter: James Ducat (Principal Keeper)",
      "shot_type": "closeup_face",
      "start_time": 19.1,
      "end_time": 20.7,
      "start_frame": 573,
      "end_frame": 621,
      "duration_seconds": 1.6,
      "duration_frames": 48,
      "transition_in": "hard_cut",
      "lighting_preset": "doc_neutral",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.45,
        "intensity": 1.1,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P08",
        "text": "James Ducat,",
        "audio_start_time": 19.52,
        "audio_end_time": 20.42
      },
      "subtitle_anchor": "James Ducat,",
      "visual_asset": "keeper_portrait_james_ducat",
      "character_action": "ducat_blinks_and_turns_gaze_steadily_under_amber_keylight",
      "environment_action": "floating_amber_dust_motes_and_lantern_rim_flicker",
      "motion_events": [
        {
          "event_id": "ME08",
          "t_sec": 19.52,
          "frame": 586,
          "trigger_word": "James",
          "action": "head_turn_nod",
          "target": "james_ducat",
          "intensity": 1.0,
          "duration_s": 0.7
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "roster_beat_1"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S09",
      "label": "Close-Up Karakter: Thomas Marshall (Assistant)",
      "shot_type": "closeup_face",
      "start_time": 20.7,
      "end_time": 22.15,
      "start_frame": 621,
      "end_frame": 665,
      "duration_seconds": 1.45,
      "duration_frames": 44,
      "transition_in": "whip_cut",
      "lighting_preset": "doc_neutral",
      "camera_move": "whip_pan_right",
      "camera_motion": {
        "move": "whip_pan_right",
        "speed": 1.55,
        "intensity": 1.1,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P09",
        "text": "Thomas Marshall,",
        "audio_start_time": 20.96,
        "audio_end_time": 21.82
      },
      "subtitle_anchor": "Thomas Marshall,",
      "visual_asset": "keeper_portrait_thomas_marshall",
      "character_action": "marshall_glances_sideways_clutching_brass_log_ledger",
      "environment_action": "rain_streaks_and_cold_slate_rim_light",
      "motion_events": [
        {
          "event_id": "ME09",
          "t_sec": 20.96,
          "frame": 629,
          "trigger_word": "Thomas",
          "action": "eye_shift_alert",
          "target": "thomas_marshall",
          "intensity": 1.0,
          "duration_s": 0.7
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "roster_beat_2"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S10",
      "label": "Close-Up Karakter: Donald McArthur (Occasional)",
      "shot_type": "closeup_face",
      "start_time": 22.15,
      "end_time": 24.15,
      "start_frame": 665,
      "end_frame": 725,
      "duration_seconds": 2.0,
      "duration_frames": 60,
      "transition_in": "whip_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "whip_pan_left",
      "camera_motion": {
        "move": "whip_pan_left",
        "speed": 1.55,
        "intensity": 1.15,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P10",
        "text": "dan Donald McArthur.",
        "audio_start_time": 22.32,
        "audio_end_time": 23.44
      },
      "subtitle_anchor": "dan Donald McArthur.",
      "visual_asset": "keeper_portrait_donald_mcarthur",
      "character_action": "mcarthur_lifts_chin_uneasily_as_warm_light_dims_to_blue",
      "environment_action": "warm_lamp_fading_into_cold_atlantic_storm_shadow",
      "motion_events": [
        {
          "event_id": "ME10",
          "t_sec": 22.4,
          "frame": 672,
          "trigger_word": "Donald",
          "action": "uneasy_look_up",
          "target": "donald_mcarthur",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [
        "SFX-03"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "roster_beat_3"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S11",
      "label": "Detail Insert: Kronometer Kapal Tengah Malam 15 Des 1900",
      "shot_type": "detail_insert",
      "start_time": 24.15,
      "end_time": 27.8,
      "start_frame": 725,
      "end_frame": 834,
      "duration_seconds": 3.65,
      "duration_frames": 109,
      "transition_in": "whip_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "speed_ramp_push",
      "camera_motion": {
        "move": "speed_ramp_push",
        "speed": 1.45,
        "intensity": 1.2,
        "easing": "speed_ramp"
      },
      "narration_anchor": {
        "phrase_id": "P11",
        "text": "Tengah malam lima belas Desember seribu sembilan ratus,",
        "audio_start_time": 24.78,
        "audio_end_time": 27.22
      },
      "subtitle_anchor": "Tengah malam lima belas Desember seribu sembilan ratus,",
      "visual_asset": "ship_chronometer_midnight_insert",
      "character_action": "none_instrument_detail",
      "environment_action": "brass_chronometer_and_compass_rocking_as_hands_strike_midnight_rain_porthole",
      "motion_events": [
        {
          "event_id": "ME11",
          "t_sec": 24.78,
          "frame": 743,
          "trigger_word": "Tengah",
          "action": "clock_strike_midnight",
          "target": "chronometer_hands",
          "intensity": 1.0,
          "duration_s": 1.4
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "storm_incident_begins"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF6B70",
      "notes": ""
    },
    {
      "shot_id": "S12",
      "label": "Tracking Shot: Kapal Uap SS Archtor Melintas",
      "shot_type": "tracking_shot",
      "start_time": 27.8,
      "end_time": 30.5,
      "start_frame": 834,
      "end_frame": 915,
      "duration_seconds": 2.7,
      "duration_frames": 81,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "fast_tracking",
      "camera_motion": {
        "move": "fast_tracking",
        "speed": 1.5,
        "intensity": 1.3,
        "easing": "linear"
      },
      "narration_anchor": {
        "phrase_id": "P12",
        "text": "kapal uap Archtor melintas",
        "audio_start_time": 28.36,
        "audio_end_time": 30.48
      },
      "subtitle_anchor": "kapal uap Archtor melintas dalam",
      "visual_asset": "ss_archtor_low_water_tracking",
      "character_action": "deck_lantern_figures_bracing_against_gale",
      "environment_action": "iron_steamship_pitching_forward_billowing_funnel_smoke_and_bow_foam",
      "motion_events": [
        {
          "event_id": "ME12",
          "t_sec": 29.04,
          "frame": 871,
          "trigger_word": "Archtor",
          "action": "ship_surge_forward",
          "target": "ss_archtor",
          "intensity": 1.0,
          "duration_s": 1.2
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "archtor_passage"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S13",
      "label": "Action Shot: Gelombang Badai Menghantam Haluan",
      "shot_type": "action_shot",
      "start_time": 30.5,
      "end_time": 32.2,
      "start_frame": 915,
      "end_frame": 966,
      "duration_seconds": 1.7,
      "duration_frames": 51,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "parallax_pass",
      "camera_motion": {
        "move": "parallax_pass",
        "speed": 1.55,
        "intensity": 1.35,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P13",
        "text": "dalam cuaca buruk.",
        "audio_start_time": 30.48,
        "audio_end_time": 31.72
      },
      "subtitle_anchor": "dalam cuaca buruk.",
      "visual_asset": "storm_bow_wave_crash_action",
      "character_action": "none_weather_action",
      "environment_action": "heavy_diagonal_rain_sheets_crashing_waves_and_distant_lightning_flash",
      "motion_events": [
        {
          "event_id": "ME13",
          "t_sec": 30.78,
          "frame": 923,
          "trigger_word": "cuaca",
          "action": "storm_wave_crash",
          "target": "bow_waves",
          "intensity": 1.0,
          "duration_s": 0.85
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "storm_peak"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S14",
      "label": "Over-The-Shoulder: Awak Kapal Menatap ke Gelap",
      "shot_type": "over_the_shoulder",
      "start_time": 32.2,
      "end_time": 33.9,
      "start_frame": 966,
      "end_frame": 1017,
      "duration_seconds": 1.7,
      "duration_frames": 51,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "match_cut_push",
      "camera_motion": {
        "move": "match_cut_push",
        "speed": 1.4,
        "intensity": 1.15,
        "easing": "linear"
      },
      "narration_anchor": {
        "phrase_id": "P14",
        "text": "Awak kapal melihat lampu",
        "audio_start_time": 32.52,
        "audio_end_time": 33.98
      },
      "subtitle_anchor": "Awak kapal melihat lampu",
      "visual_asset": "archtor_lookout_ots_bridge",
      "character_action": "lookout_raises_binoculars_over_wet_bridge_rail_scanning_horizon",
      "environment_action": "driving_storm_spray_and_swaying_bridge_lantern",
      "motion_events": [
        {
          "event_id": "ME14",
          "t_sec": 32.52,
          "frame": 976,
          "trigger_word": "Awak",
          "action": "raise_binoculars",
          "target": "lookout_crew",
          "intensity": 1.0,
          "duration_s": 0.8
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "sighting_buildup"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF6B70",
      "notes": ""
    },
    {
      "shot_id": "S15",
      "label": "POV Teropong: Kubah Lampu Mercusuar Padam Total",
      "shot_type": "pov_character",
      "start_time": 33.9,
      "end_time": 35.95,
      "start_frame": 1017,
      "end_frame": 1079,
      "duration_seconds": 2.05,
      "duration_frames": 62,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.75,
        "intensity": 1.35,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P15",
        "text": "mercusuar padam total.",
        "audio_start_time": 33.98,
        "audio_end_time": 35.36
      },
      "subtitle_anchor": "lampu mercusuar padam total.",
      "visual_asset": "binocular_pov_dead_lighthouse_cupola",
      "character_action": "pov_binocular_vignette_steadies_on_dark_lantern",
      "environment_action": "pitch_black_unlit_lantern_glass_in_pouring_rain_impact_pulse",
      "motion_events": [
        {
          "event_id": "ME15",
          "t_sec": 34.5,
          "frame": 1035,
          "trigger_word": "padam",
          "action": "blackout_impact_zoom",
          "target": "dead_lantern",
          "intensity": 1.0,
          "duration_s": 0.6
        }
      ],
      "sfx_cue": [
        "SFX-04"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "blackout_confirmed"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF6B70",
      "notes": ""
    },
    {
      "shot_id": "S16",
      "label": "Map & Document 3D: Peta Rute Pelabuhan Leith 18 Des",
      "shot_type": "map_document",
      "start_time": 35.95,
      "end_time": 39.75,
      "start_frame": 1079,
      "end_frame": 1193,
      "duration_seconds": 3.8,
      "duration_frames": 114,
      "transition_in": "whip_cut",
      "lighting_preset": "doc_neutral",
      "camera_move": "top_down",
      "camera_motion": {
        "move": "top_down",
        "speed": 1.2,
        "intensity": 1.1,
        "easing": "ease_in_out_sine"
      },
      "narration_anchor": {
        "phrase_id": "P16",
        "text": "Laporan tiba di pelabuhan Leith pada delapan belas Desember,",
        "audio_start_time": 36.42,
        "audio_end_time": 39.52
      },
      "subtitle_anchor": "Laporan tiba di pelabuhan Leith pada delapan belas Desember,",
      "visual_asset": "nautical_chart_3d_table_leith",
      "character_action": "none_archival_map_trace",
      "environment_action": "glowing_amber_shipping_route_tracing_from_eilean_mor_to_leith_under_swinging_lamp",
      "motion_events": [
        {
          "event_id": "ME16",
          "t_sec": 37.76,
          "frame": 1133,
          "trigger_word": "Leith",
          "action": "leith_pin_pulse",
          "target": "map_leith_marker",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [
        "FOL-02"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "investigation_report"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S17",
      "label": "High Angle Badai: Pusaran Gale Menahan SS Hesperus",
      "shot_type": "high_angle",
      "start_time": 39.75,
      "end_time": 43.25,
      "start_frame": 1193,
      "end_frame": 1298,
      "duration_seconds": 3.5,
      "duration_frames": 105,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "dynamic_tilt_down",
      "camera_motion": {
        "move": "dynamic_tilt_down",
        "speed": 1.35,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P17",
        "text": "namun badai menahan kapal pemasok Hesperus.",
        "audio_start_time": 40.06,
        "audio_end_time": 42.68
      },
      "subtitle_anchor": "namun badai menahan kapal pemasok Hesperus.",
      "visual_asset": "hesperus_held_by_atlantic_gale",
      "character_action": "none_vessel_vs_storm",
      "environment_action": "swirling_storm_gale_and_towering_waves_barring_supply_steamer_hesperus",
      "motion_events": [
        {
          "event_id": "ME17",
          "t_sec": 40.42,
          "frame": 1213,
          "trigger_word": "badai",
          "action": "gale_gust_surge",
          "target": "storm_vortex",
          "intensity": 1.0,
          "duration_s": 1.4
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "storm_delay"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    },
    {
      "shot_id": "S18",
      "label": "Dolly-Out Reveal: 26 Desember — Hesperus Mendekati Pulau",
      "shot_type": "reveal_shot",
      "start_time": 43.25,
      "end_time": 46.1,
      "start_frame": 1298,
      "end_frame": 1383,
      "duration_seconds": 2.85,
      "duration_frames": 85,
      "transition_in": "whip_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "dolly_out_reveal",
      "camera_motion": {
        "move": "dolly_out_reveal",
        "speed": 1.35,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P18",
        "text": "Baru dua puluh enam Desember,",
        "audio_start_time": 43.78,
        "audio_end_time": 45.64
      },
      "subtitle_anchor": "Baru dua puluh enam Desember, Kapten",
      "visual_asset": "hesperus_approaching_eilean_mor_dawn_mist",
      "character_action": "none_arrival_establishing",
      "environment_action": "supply_ship_hesperus_gliding_through_cold_gray_mist_toward_silent_island",
      "motion_events": [
        {
          "event_id": "ME18",
          "t_sec": 43.78,
          "frame": 1313,
          "trigger_word": "Baru",
          "action": "mist_parting_reveal",
          "target": "eilean_mor_island",
          "intensity": 1.0,
          "duration_s": 1.4
        }
      ],
      "sfx_cue": [
        "SFX-05"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "arrival_act2"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S19",
      "label": "Medium Character: Kapten Jim Harvie di Anjungan",
      "shot_type": "medium_character",
      "start_time": 46.1,
      "end_time": 48.2,
      "start_frame": 1383,
      "end_frame": 1446,
      "duration_seconds": 2.1,
      "duration_frames": 63,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "fast_push_in",
      "camera_motion": {
        "move": "fast_push_in",
        "speed": 1.4,
        "intensity": 1.15,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P19",
        "text": "Kapten Jim Harvie berhasil merapat.",
        "audio_start_time": 45.88,
        "audio_end_time": 47.68
      },
      "subtitle_anchor": "Kapten Jim Harvie berhasil merapat.",
      "visual_asset": "captain_harvie_bridge_binoculars",
      "character_action": "harvie_lifts_brass_binoculars_scanning_silent_cliff_coat_in_wind",
      "environment_action": "ship_deck_sway_cold_sea_spray_and_distant_tower",
      "motion_events": [
        {
          "event_id": "ME19",
          "t_sec": 46.44,
          "frame": 1393,
          "trigger_word": "Harvie",
          "action": "raise_binoculars",
          "target": "captain_harvie",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "harvie_inspects"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S20",
      "label": "ECU Objek: Tiang Bendera Pulau Kosong Tanpa Bendera",
      "shot_type": "extreme_closeup_object",
      "start_time": 48.2,
      "end_time": 50.45,
      "start_frame": 1446,
      "end_frame": 1514,
      "duration_seconds": 2.25,
      "duration_frames": 68,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "dynamic_tilt_up",
      "camera_motion": {
        "move": "dynamic_tilt_up",
        "speed": 1.45,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P20",
        "text": "Tak ada bendera berkibar.",
        "audio_start_time": 48.64,
        "audio_end_time": 50.06
      },
      "subtitle_anchor": "Tak ada bendera berkibar.",
      "visual_asset": "empty_flagstaff_whipping_halyard_ecu",
      "character_action": "none_clue_insert",
      "environment_action": "bare_white_flagpole_and_loose_halyard_rope_whipping_empty_in_atlantic_wind",
      "motion_events": [
        {
          "event_id": "ME20",
          "t_sec": 49.12,
          "frame": 1474,
          "trigger_word": "bendera",
          "action": "halyard_whip_snap",
          "target": "empty_flagpole",
          "intensity": 1.0,
          "duration_s": 0.9
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "first_anomaly"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S21",
      "label": "Detail Insert: Dermaga Batu Kosong Tanpa Peti Pasokan",
      "shot_type": "detail_insert",
      "start_time": 50.45,
      "end_time": 53.05,
      "start_frame": 1514,
      "end_frame": 1592,
      "duration_seconds": 2.6,
      "duration_frames": 78,
      "transition_in": "hard_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "parallax_pass",
      "camera_motion": {
        "move": "parallax_pass",
        "speed": 1.35,
        "intensity": 1.2,
        "easing": "ease_in_out_sine"
      },
      "narration_anchor": {
        "phrase_id": "P21",
        "text": "Peti pasokan tak diturunkan.",
        "audio_start_time": 50.76,
        "audio_end_time": 52.66
      },
      "subtitle_anchor": "Peti pasokan tak diturunkan.",
      "visual_asset": "empty_landing_dock_swaying_crane_hook",
      "character_action": "none_empty_dock_clue",
      "environment_action": "iron_derrick_hook_swinging_over_bare_wet_stone_dock_with_zero_supply_crates",
      "motion_events": [
        {
          "event_id": "ME21",
          "t_sec": 51.08,
          "frame": 1532,
          "trigger_word": "pasokan",
          "action": "crane_hook_pendulum_swing",
          "target": "empty_crane",
          "intensity": 1.0,
          "duration_s": 1.2
        }
      ],
      "sfx_cue": [],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "second_anomaly"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S22",
      "label": "ECU Objek: Peluit Uap Kuningan Hesperus Berbunyi",
      "shot_type": "extreme_closeup_object",
      "start_time": 53.05,
      "end_time": 54.3,
      "start_frame": 1592,
      "end_frame": 1629,
      "duration_seconds": 1.25,
      "duration_frames": 37,
      "transition_in": "whip_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.7,
        "intensity": 1.25,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P22",
        "text": "Peluit kapal",
        "audio_start_time": 53.44,
        "audio_end_time": 54.2
      },
      "subtitle_anchor": "Peluit kapal dan",
      "visual_asset": "brass_steam_whistle_blast_ecu",
      "character_action": "none_signal_action",
      "environment_action": "pressurized_white_steam_billowing_violently_from_brass_funnel_whistle",
      "motion_events": [
        {
          "event_id": "ME22",
          "t_sec": 53.44,
          "frame": 1603,
          "trigger_word": "Peluit",
          "action": "steam_jet_burst",
          "target": "brass_whistle",
          "intensity": 1.0,
          "duration_s": 0.85
        }
      ],
      "sfx_cue": [
        "SFX-06"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "signal_escalation"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF7266",
      "notes": ""
    },
    {
      "shot_id": "S23",
      "label": "Action Shot: Suar Merah Naik Lalu Dijawab Sunyi",
      "shot_type": "action_shot",
      "start_time": 54.3,
      "end_time": 56.9,
      "start_frame": 1629,
      "end_frame": 1707,
      "duration_seconds": 2.6,
      "duration_frames": 78,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "dynamic_tilt_up",
      "camera_motion": {
        "move": "dynamic_tilt_up",
        "speed": 1.4,
        "intensity": 1.3,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P23",
        "text": "dan suar hanya dijawab sunyi.",
        "audio_start_time": 54.2,
        "audio_end_time": 56.16
      },
      "subtitle_anchor": "dan suar hanya dijawab sunyi.",
      "visual_asset": "red_signal_flare_arc_silent_island",
      "character_action": "none_sky_signal_arc",
      "environment_action": "crimson_flare_rocket_arcing_over_dead_lighthouse_illuminating_cliffs_then_fading_silent",
      "motion_events": [
        {
          "event_id": "ME23",
          "t_sec": 54.34,
          "frame": 1630,
          "trigger_word": "suar",
          "action": "flare_rocket_launch",
          "target": "signal_flare",
          "intensity": 1.0,
          "duration_s": 1.6
        }
      ],
      "sfx_cue": [
        "SFX-07"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "intentional_silence_drop"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF7266",
      "notes": ""
    },
    {
      "shot_id": "S24",
      "label": "Tracking Shot: Joseph Moore Mendayung Perahu ke Darat",
      "shot_type": "tracking_shot",
      "start_time": 56.9,
      "end_time": 59.25,
      "start_frame": 1707,
      "end_frame": 1778,
      "duration_seconds": 2.35,
      "duration_frames": 71,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "fast_tracking",
      "camera_motion": {
        "move": "fast_tracking",
        "speed": 1.45,
        "intensity": 1.25,
        "easing": "linear"
      },
      "narration_anchor": {
        "phrase_id": "P24",
        "text": "Joseph Moore mendayung ke darat,",
        "audio_start_time": 57.21,
        "audio_end_time": 58.92
      },
      "subtitle_anchor": "Joseph Moore mendayung ke darat,",
      "visual_asset": "joseph_moore_rowing_boat_waves",
      "character_action": "moore_pulling_wooden_oars_forward_in_skiff_with_bobbing_bow_lantern",
      "environment_action": "dark_atlantic_swells_and_white_oar_splash_spray_toward_rocky_landing",
      "motion_events": [
        {
          "event_id": "ME24",
          "t_sec": 57.9,
          "frame": 1737,
          "trigger_word": "mendayung",
          "action": "oar_stroke_splash",
          "target": "moore_rowboat",
          "intensity": 1.0,
          "duration_s": 1.1
        }
      ],
      "sfx_cue": [
        "FOL-03"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "landing_return"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S25",
      "label": "Low Angle: Moore Mendaki Tangga Tebing Sendirian",
      "shot_type": "low_angle",
      "start_time": 59.25,
      "end_time": 61.55,
      "start_frame": 1778,
      "end_frame": 1847,
      "duration_seconds": 2.3,
      "duration_frames": 69,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "foreground_to_background",
      "camera_motion": {
        "move": "foreground_to_background",
        "speed": 1.4,
        "intensity": 1.25,
        "easing": "ease_in_out_sine"
      },
      "narration_anchor": {
        "phrase_id": "P25",
        "text": "lalu mendaki tebing sendirian.",
        "audio_start_time": 59.34,
        "audio_end_time": 61.06
      },
      "subtitle_anchor": "lalu mendaki tebing sendirian.",
      "visual_asset": "moore_climbing_cliff_stairs_lantern",
      "character_action": "moore_climbing_wet_stone_stairs_lifting_warm_storm_lantern",
      "environment_action": "lantern_casting_sweeping_amber_shadows_against_steep_cliff_wall_and_mist",
      "motion_events": [
        {
          "event_id": "ME25",
          "t_sec": 59.66,
          "frame": 1790,
          "trigger_word": "mendaki",
          "action": "cliff_step_ascent",
          "target": "joseph_moore",
          "intensity": 1.0,
          "duration_s": 1.5
        }
      ],
      "sfx_cue": [
        "FOL-04"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "ascent_tension"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S26",
      "label": "ECU / Medium: Gerbang Besi Luar Tertutup Rapat",
      "shot_type": "extreme_closeup_object",
      "start_time": 61.55,
      "end_time": 64.25,
      "start_frame": 1847,
      "end_frame": 1928,
      "duration_seconds": 2.7,
      "duration_frames": 81,
      "transition_in": "whip_cut",
      "lighting_preset": "dim_slate",
      "camera_move": "fast_push_in",
      "camera_motion": {
        "move": "fast_push_in",
        "speed": 1.5,
        "intensity": 1.2,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P26",
        "text": "Gerbang luar tertutup rapat.",
        "audio_start_time": 61.96,
        "audio_end_time": 63.92
      },
      "subtitle_anchor": "Gerbang luar tertutup rapat.",
      "visual_asset": "wrought_iron_outer_gate_shut_tight",
      "character_action": "moore_hand_testing_cold_iron_gate_latch_in_lantern_glow",
      "environment_action": "iron_gate_bars_rattling_with_dark_lighthouse_looming_behind_compound_wall",
      "motion_events": [
        {
          "event_id": "ME26",
          "t_sec": 62.78,
          "frame": 1883,
          "trigger_word": "tertutup",
          "action": "gate_rattle_latch",
          "target": "iron_gate",
          "intensity": 1.0,
          "duration_s": 0.6
        }
      ],
      "sfx_cue": [
        "SFX-08"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "climax_gate"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S27",
      "label": "Over-The-Shoulder: Tangan Moore Mendorong Pintu Dapur",
      "shot_type": "over_the_shoulder",
      "start_time": 64.25,
      "end_time": 67.15,
      "start_frame": 1928,
      "end_frame": 2015,
      "duration_seconds": 2.9,
      "duration_frames": 87,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "speed_ramp_push",
      "camera_motion": {
        "move": "speed_ramp_push",
        "speed": 1.45,
        "intensity": 1.2,
        "easing": "speed_ramp"
      },
      "narration_anchor": {
        "phrase_id": "P27",
        "text": "Namun saat ia mendorong pintu dapur,",
        "audio_start_time": 64.54,
        "audio_end_time": 66.68
      },
      "subtitle_anchor": "Namun saat ia mendorong pintu dapur,",
      "visual_asset": "ots_moore_hand_pushing_oak_kitchen_door",
      "character_action": "moore_leans_in_pressing_brass_latch_and_pushing_heavy_oak_door_inward",
      "environment_action": "heavy_oak_door_creaking_ajar_as_cold_cyan_interior_light_spills_out",
      "motion_events": [
        {
          "event_id": "ME27",
          "t_sec": 65.36,
          "frame": 1961,
          "trigger_word": "mendorong",
          "action": "door_push_ajar",
          "target": "oak_kitchen_door",
          "intensity": 1.0,
          "duration_s": 1.4
        }
      ],
      "sfx_cue": [
        "SFX-09"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "climax_push"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F2C94C",
      "notes": ""
    },
    {
      "shot_id": "S28",
      "label": "Cliffhanger Reveal: Celah Pintu Dapur Tidak Terkunci",
      "shot_type": "reveal_shot",
      "start_time": 67.15,
      "end_time": 71.2,
      "start_frame": 2015,
      "end_frame": 2136,
      "duration_seconds": 4.05,
      "duration_frames": 121,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.65,
        "intensity": 1.35,
        "easing": "ease_out_quart"
      },
      "narration_anchor": {
        "phrase_id": "P28",
        "text": "pintunya tidak terkunci.",
        "audio_start_time": 67.34,
        "audio_end_time": 69.24
      },
      "subtitle_anchor": "pintunya tidak terkunci.",
      "visual_asset": "unlocked_kitchen_door_cold_interior_reveal",
      "character_action": "moore_freezes_peering_into_empty_blue_lit_kitchen",
      "environment_action": "door_swings_wide_revealing_cold_empty_room_stopped_clock_and_drifting_dust",
      "motion_events": [
        {
          "event_id": "ME28",
          "t_sec": 68.62,
          "frame": 2059,
          "trigger_word": "terkunci",
          "action": "cliffhanger_door_reveal",
          "target": "kitchen_interior_gap",
          "intensity": 1.0,
          "duration_s": 1.2
        }
      ],
      "sfx_cue": [
        "SFX-10"
      ],
      "bgm_cue": {
        "preset": "score_documentary_tension",
        "state": "cliffhanger_drop"
      },
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7AD3F6",
      "notes": ""
    }
  ],
  "audio_cues": [
    {
      "cue_id": "SFX-01",
      "section": "sfx_cues",
      "t_sec": 5.84,
      "frame": 175,
      "shot_id": "S03",
      "gain": 0.28,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": false,
      "overlapping_words": [
        "mendadak",
        "gelap"
      ],
      "purpose": "Lighthouse beam blackout on 'gelap gulita'"
    },
    {
      "cue_id": "SFX-02",
      "section": "sfx_cues",
      "t_sec": 15.35,
      "frame": 461,
      "shot_id": "S06",
      "gain": 0.16,
      "pan": -0.1,
      "asset": "camera_whoosh_fast",
      "impulse_group": null,
      "impulse_strength": 0.16,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Fast cut to keepers dossier"
    },
    {
      "cue_id": "SFX-03",
      "section": "sfx_cues",
      "t_sec": 24.1,
      "frame": 723,
      "shot_id": "S10",
      "gain": 0.17,
      "pan": 0.12,
      "asset": "camera_whoosh_fast",
      "impulse_group": null,
      "impulse_strength": 0.17,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Whip cut to 15 Dec 1900 storm"
    },
    {
      "cue_id": "SFX-04",
      "section": "sfx_cues",
      "t_sec": 34.5,
      "frame": 1035,
      "shot_id": "S15",
      "gain": 0.26,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.26,
      "in_speech_pause": false,
      "overlapping_words": [
        "mercusuar",
        "padam"
      ],
      "purpose": "Heavy blackout hit on 'padam total'"
    },
    {
      "cue_id": "SFX-05",
      "section": "sfx_cues",
      "t_sec": 43.25,
      "frame": 1298,
      "shot_id": "S18",
      "gain": 0.16,
      "pan": -0.12,
      "asset": "camera_whoosh_fast",
      "impulse_group": null,
      "impulse_strength": 0.16,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Cut to SS Hesperus arrival 26 Dec"
    },
    {
      "cue_id": "SFX-06",
      "section": "sfx_cues",
      "t_sec": 53.05,
      "frame": 1592,
      "shot_id": "S22",
      "gain": 0.22,
      "pan": -0.15,
      "asset": "steam_whistle_foghorn",
      "impulse_group": null,
      "impulse_strength": 0.22,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Hesperus brass steam whistle on 'Peluit kapal'"
    },
    {
      "cue_id": "SFX-07",
      "section": "sfx_cues",
      "t_sec": 54.3,
      "frame": 1629,
      "shot_id": "S23",
      "gain": 0.2,
      "pan": 0.18,
      "asset": "flare_launch_hiss",
      "impulse_group": null,
      "impulse_strength": 0.2,
      "in_speech_pause": false,
      "overlapping_words": [
        "dan"
      ],
      "purpose": "Red signal flare launch on 'dan suar'"
    },
    {
      "cue_id": "SFX-08",
      "section": "sfx_cues",
      "t_sec": 62.78,
      "frame": 1883,
      "shot_id": "S26",
      "gain": 0.24,
      "pan": -0.08,
      "asset": "metal_click",
      "impulse_group": null,
      "impulse_strength": 0.24,
      "in_speech_pause": false,
      "overlapping_words": [
        "luar",
        "tertutup"
      ],
      "purpose": "Heavy outer wrought-iron gate latch"
    },
    {
      "cue_id": "SFX-09",
      "section": "sfx_cues",
      "t_sec": 65.5,
      "frame": 1965,
      "shot_id": "S27",
      "gain": 0.28,
      "pan": 0.08,
      "asset": "door_open_creak",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": false,
      "overlapping_words": [
        "mendorong"
      ],
      "purpose": "Unlocked kitchen door creaking ajar"
    },
    {
      "cue_id": "SFX-10",
      "section": "sfx_cues",
      "t_sec": 68.62,
      "frame": 2059,
      "shot_id": "S28",
      "gain": 0.34,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.34,
      "in_speech_pause": false,
      "overlapping_words": [
        "tidak",
        "terkunci."
      ],
      "purpose": "Cliffhanger drop on 'tidak terkunci'"
    },
    {
      "cue_id": "FOL-01",
      "section": "foley_cues",
      "t_sec": 15.5,
      "frame": 465,
      "shot_id": "S07",
      "gain": 0.16,
      "pan": 0.0,
      "asset": "paper_rustle",
      "impulse_group": null,
      "impulse_strength": 0.16,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Three keepers archival dossier"
    },
    {
      "cue_id": "FOL-02",
      "section": "foley_cues",
      "t_sec": 35.95,
      "frame": 1079,
      "shot_id": "S16",
      "gain": 0.18,
      "pan": -0.08,
      "asset": "paper_rustle",
      "impulse_group": null,
      "impulse_strength": 0.18,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Nautical chart Leith/Hesperus"
    },
    {
      "cue_id": "FOL-03",
      "section": "foley_cues",
      "t_sec": 57.1,
      "frame": 1713,
      "shot_id": "S24",
      "gain": 0.22,
      "pan": -0.05,
      "asset": "water_oar_splash",
      "impulse_group": null,
      "impulse_strength": 0.22,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Joseph Moore rowing wooden boat to landing"
    },
    {
      "cue_id": "FOL-04",
      "section": "foley_cues",
      "t_sec": 59.3,
      "frame": 1779,
      "shot_id": "S25",
      "gain": 0.22,
      "pan": 0.0,
      "asset": "footsteps_walk",
      "impulse_group": null,
      "impulse_strength": 0.22,
      "in_speech_pause": true,
      "overlapping_words": [],
      "purpose": "Moore climbing wet stone cliff stairs"
    }
  ],
  "silence_drops": [
    {
      "start_s": 55.85,
      "end_s": 56.9,
      "start_frame": 1676,
      "end_frame": 1707,
      "ramp_out_ms": 120.0,
      "ramp_in_ms": 180.0,
      "reason": "Hening dramatis sesaat setelah 'hanya dijawab sunyi.'"
    }
  ],
  "subtitle_position_overrides": [],
  "subtitle_accent_overrides": [
    {
      "shot_id": "S01",
      "startFrame": 0,
      "endFrame": 89,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S02",
      "startFrame": 89,
      "endFrame": 153,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S03",
      "startFrame": 153,
      "endFrame": 225,
      "color": "#FF6B70",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S04",
      "startFrame": 225,
      "endFrame": 315,
      "color": "#7AD3F6",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S05",
      "startFrame": 315,
      "endFrame": 393,
      "color": "#F2C94C",
      "lighting_preset": "doc_neutral"
    },
    {
      "shot_id": "S06",
      "startFrame": 393,
      "endFrame": 465,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S07",
      "startFrame": 465,
      "endFrame": 573,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S08",
      "startFrame": 573,
      "endFrame": 621,
      "color": "#F2C94C",
      "lighting_preset": "doc_neutral"
    },
    {
      "shot_id": "S09",
      "startFrame": 621,
      "endFrame": 665,
      "color": "#F2C94C",
      "lighting_preset": "doc_neutral"
    },
    {
      "shot_id": "S10",
      "startFrame": 665,
      "endFrame": 725,
      "color": "#7AD3F6",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S11",
      "startFrame": 725,
      "endFrame": 834,
      "color": "#FF6B70",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S12",
      "startFrame": 834,
      "endFrame": 915,
      "color": "#7AD3F6",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S13",
      "startFrame": 915,
      "endFrame": 966,
      "color": "#7AD3F6",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S14",
      "startFrame": 966,
      "endFrame": 1017,
      "color": "#FF6B70",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S15",
      "startFrame": 1017,
      "endFrame": 1079,
      "color": "#FF6B70",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S16",
      "startFrame": 1079,
      "endFrame": 1193,
      "color": "#7AD3F6",
      "lighting_preset": "doc_neutral"
    },
    {
      "shot_id": "S17",
      "startFrame": 1193,
      "endFrame": 1298,
      "color": "#7AD3F6",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S18",
      "startFrame": 1298,
      "endFrame": 1383,
      "color": "#F2C94C",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S19",
      "startFrame": 1383,
      "endFrame": 1446,
      "color": "#F2C94C",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S20",
      "startFrame": 1446,
      "endFrame": 1514,
      "color": "#F2C94C",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S21",
      "startFrame": 1514,
      "endFrame": 1592,
      "color": "#F2C94C",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S22",
      "startFrame": 1592,
      "endFrame": 1629,
      "color": "#FF7266",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S23",
      "startFrame": 1629,
      "endFrame": 1707,
      "color": "#FF7266",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S24",
      "startFrame": 1707,
      "endFrame": 1778,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S25",
      "startFrame": 1778,
      "endFrame": 1847,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S26",
      "startFrame": 1847,
      "endFrame": 1928,
      "color": "#F2C94C",
      "lighting_preset": "dim_slate"
    },
    {
      "shot_id": "S27",
      "startFrame": 1928,
      "endFrame": 2015,
      "color": "#F2C94C",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S28",
      "startFrame": 2015,
      "endFrame": 2136,
      "color": "#7AD3F6",
      "lighting_preset": "cyan_room"
    }
  ]
};
