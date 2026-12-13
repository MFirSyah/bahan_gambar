import type { EpisodeTimelineData } from "../../../lib/timeline";

export const EP016_ROLL_FILM_P02_TIMELINE: EpisodeTimelineData = {
  "content_id": "ep016_roll_film_p02",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "duration_seconds": 68.82,
  "duration_frames": 2065,
  "shots": [
    {
      "shot_id": "S01",
      "label": "Poster Part 2: Kamar Gelap Merah Pasca Foto #04",
      "shot_type": "medium_character",
      "start_time": 0.0,
      "end_time": 3.8,
      "start_frame": 0,
      "end_frame": 114,
      "duration_seconds": 3.8,
      "duration_frames": 114,
      "transition_in": "poster_frame_0",
      "lighting_preset": "crimson_twist",
      "camera_move": "slow_push_in",
      "camera_motion": {
        "move": "slow_push_in",
        "speed": 1.06,
        "intensity": 0.84
      },
      "narration_anchor": {
        "text": "Setelah melihat foto punggungnya sendiri yang dipotret kemarin malam,",
        "word_start_index": 0,
        "word_end_index": 8
      },
      "subtitle_anchor": "Setelah melihat foto punggungnya sendiri yang dipotret kemarin malam,",
      "visual_asset": "p2_darkroom_poster",
      "character_action": "Bima membeku memegang cetakan #04 di bawah lampu merah kamar gelap",
      "environment_action": "Foto jemuran bergoyang tipis sementara kalender 12 DES tampak di belakang",
      "motion_events": [
        {
          "event_id": "ME-01",
          "t_sec": 0.96,
          "frame": 29,
          "trigger_word": "punggungnya",
          "action": "Crimson safelight pulses over frozen Bima in darkroom",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": [],
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#E53946",
      "notes": "Frame 0 Poster · Stamp: ROLL FILM · PART 2"
    },
    {
      "shot_id": "S02",
      "label": "Memutar Grendel Kamar Gelap dari Dalam",
      "shot_type": "action_shot",
      "start_time": 3.8,
      "end_time": 7.15,
      "start_frame": 114,
      "end_frame": 215,
      "duration_seconds": 3.35,
      "duration_frames": 101,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "fast_push_in",
      "camera_motion": {
        "move": "fast_push_in",
        "speed": 1.1,
        "intensity": 0.88
      },
      "narration_anchor": {
        "text": "Bima langsung memutar grendel kamar gelap dari dalam.",
        "word_start_index": 9,
        "word_end_index": 16
      },
      "subtitle_anchor": "Bima langsung memutar grendel kamar gelap dari dalam.",
      "visual_asset": "darkroom_deadbolt_lock",
      "character_action": "Bima memutar grendel kuningan pintu kamar gelap dengan bahu tegang",
      "environment_action": "Sorot kunci menegas menunjukkan pintu terkunci rapat dari dalam",
      "motion_events": [
        {
          "event_id": "ME-02",
          "t_sec": 5.06,
          "frame": 152,
          "trigger_word": "grendel",
          "action": "Heavy brass deadbolt clicks locked on darkroom door",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-01",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#F5B863",
      "notes": "Sambungan langsung Part 1"
    },
    {
      "shot_id": "S03",
      "label": "Delapan Bingkai Tersisa di Meja Lampu",
      "shot_type": "medium_character",
      "start_time": 7.15,
      "end_time": 11.1,
      "start_frame": 215,
      "end_frame": 333,
      "duration_seconds": 3.95,
      "duration_frames": 118,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "parallax_pass",
      "camera_motion": {
        "move": "parallax_pass",
        "speed": 1.06,
        "intensity": 0.84
      },
      "narration_anchor": {
        "text": "Masih ada delapan bingkai tersisa di gulungan negatif itu.",
        "word_start_index": 17,
        "word_end_index": 25
      },
      "subtitle_anchor": "Masih ada delapan bingkai tersisa di gulungan negatif itu.",
      "visual_asset": "lightbox_unroll_medium",
      "character_action": "Bima berdiri di depan meja lampu putih membuka sisa gulungan negatif 35mm",
      "environment_action": "Pendar putih dingin meja lampu menerangi wajah dan kacamatanya dari bawah",
      "motion_events": [
        {
          "event_id": "ME-03",
          "t_sec": 9.62,
          "frame": 289,
          "trigger_word": "gulungan",
          "action": "Cold white lightbox glow illuminates Bima's glasses",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "FOL-02",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7CC8F5",
      "notes": "Transisi kontras merah → putih meja lampu"
    },
    {
      "shot_id": "S04",
      "label": "Insert Meja Lampu: Pita 8 Bingkai Negatif",
      "shot_type": "extreme_closeup_object",
      "start_time": 11.1,
      "end_time": 16.8,
      "start_frame": 333,
      "end_frame": 504,
      "duration_seconds": 5.7,
      "duration_frames": 171,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "macro_push_in",
      "camera_motion": {
        "move": "macro_push_in",
        "speed": 1.05,
        "intensity": 0.78
      },
      "narration_anchor": {
        "text": "Dengan jari gemetar, ia membentangkan pita film di atas meja lampu putih.",
        "word_start_index": 26,
        "word_end_index": 37
      },
      "subtitle_anchor": "Dengan jari gemetar, ia membentangkan pita film di atas meja lampu putih.",
      "visual_asset": "negative_strip_card_01",
      "character_action": "Dua lajur pita film 35mm (#05 sampai #12) terbentang tajam di atas kaca putih",
      "environment_action": "Kaca pembesar kuningan meluncur menyisir deretan bingkai negatif",
      "motion_events": [
        {
          "event_id": "ME-04",
          "t_sec": 13.12,
          "frame": 394,
          "trigger_word": "membentangkan",
          "action": "Backlit 35mm frames #05-#12 shine sharply on lightbox",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-02",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7CC8F5",
      "notes": "Inspeksi forensik pita negatif"
    },
    {
      "shot_id": "S05",
      "label": "Bima Mengamati Bingkai 5–10 dengan Loupe",
      "shot_type": "medium_character",
      "start_time": 16.8,
      "end_time": 19.25,
      "start_frame": 504,
      "end_frame": 578,
      "duration_seconds": 2.45,
      "duration_frames": 74,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "controlled_orbit",
      "camera_motion": {
        "move": "controlled_orbit",
        "speed": 1.06,
        "intensity": 0.82
      },
      "narration_anchor": {
        "text": "Pada bingkai kelima sampai kesepuluh,",
        "word_start_index": 38,
        "word_end_index": 42
      },
      "subtitle_anchor": "Pada bingkai kelima sampai kesepuluh,",
      "visual_asset": "bima_loupe_inspect",
      "character_action": "Bima menunduk fokus memegang kaca pembesar di atas pita negatif",
      "environment_action": "Cahaya meja lampu memantul tajam di bingkai kacamatanya",
      "motion_events": [
        {
          "event_id": "ME-05",
          "t_sec": 17.64,
          "frame": 529,
          "trigger_word": "kelima",
          "action": "Bima leans closely over backlit strip with brass loupe",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": [],
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7CC8F5",
      "notes": "Pengamatan pola sudut bidik"
    },
    {
      "shot_id": "S06",
      "label": "Insert Negatif: Lensa Merendah ke Bawah Meja",
      "shot_type": "extreme_closeup_object",
      "start_time": 19.25,
      "end_time": 24.15,
      "start_frame": 578,
      "end_frame": 725,
      "duration_seconds": 4.9,
      "duration_frames": 147,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "controlled_orbit",
      "camera_motion": {
        "move": "controlled_orbit",
        "speed": 1.06,
        "intensity": 0.8
      },
      "narration_anchor": {
        "text": "sudut kamera terus merendah menuju satu titik di bawah meja cetak, yaitu",
        "word_start_index": 43,
        "word_end_index": 54
      },
      "subtitle_anchor": "sudut kamera terus merendah menuju satu titik di bawah meja cetak, yaitu",
      "visual_asset": "negative_strip_card_02",
      "character_action": "Kaca pembesar mengunci bingkai #05–#10 yang seluruhnya menyorot objek di lantai",
      "environment_action": "Siluet brankas laci tampak berulang di tiap bingkai negatif",
      "motion_events": [
        {
          "event_id": "ME-06",
          "t_sec": 19.62,
          "frame": 589,
          "trigger_word": "kamera",
          "action": "Loupe glides over frames #05-#10 aimed under print desk",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-03",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#7CC8F5",
      "notes": "Petunjuk objek di bawah meja cetak"
    },
    {
      "shot_id": "S07",
      "label": "Reveal Brankas Laci Besi Berkode di Bawah Meja",
      "shot_type": "low_angle",
      "start_time": 24.15,
      "end_time": 30.2,
      "start_frame": 725,
      "end_frame": 906,
      "duration_seconds": 6.05,
      "duration_frames": 181,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "dynamic_tilt_down",
      "camera_motion": {
        "move": "dynamic_tilt_down",
        "speed": 1.1,
        "intensity": 0.88
      },
      "narration_anchor": {
        "text": "laci brankas besi berkode peninggalan mendiang ayahnya yang terkunci selama enam tahun.",
        "word_start_index": 55,
        "word_end_index": 66
      },
      "subtitle_anchor": "laci brankas besi berkode peninggalan mendiang ayahnya yang terkunci selama enam tahun.",
      "visual_asset": "darkroom_safe_reveal",
      "character_action": "Kamera turun rendah menyorot brankas laci besi berkarat peninggalan ayah Bima",
      "environment_action": "Pendar amber tipis memantul di roda kunci kombinasi yang terkunci 6 tahun",
      "motion_events": [
        {
          "event_id": "ME-07",
          "t_sec": 24.52,
          "frame": 736,
          "trigger_word": "brankas",
          "action": "Low-angle reveal exposes rusty combination safe under bench",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-04",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#EAB34B",
      "notes": "Prop kunci lintas episode: brankas besi 1984"
    },
    {
      "shot_id": "S08",
      "label": "Napas Bima Tercekat di Meja Lampu",
      "shot_type": "medium_character",
      "start_time": 30.2,
      "end_time": 36.3,
      "start_frame": 906,
      "end_frame": 1089,
      "duration_seconds": 6.1,
      "duration_frames": 183,
      "transition_in": "hard_cut",
      "lighting_preset": "cyan_room",
      "camera_move": "slow_push_in",
      "camera_motion": {
        "move": "slow_push_in",
        "speed": 1.08,
        "intensity": 0.86
      },
      "narration_anchor": {
        "text": "Namun saat mendekatkan kaca pembesar ke tepi foto punggungnya tadi, napas Bima tercekat.",
        "word_start_index": 67,
        "word_end_index": 79
      },
      "subtitle_anchor": "Namun saat mendekatkan kaca pembesar ke tepi foto punggungnya tadi, napas Bima tercekat.",
      "visual_asset": "bima_gasp_loupe_cu",
      "character_action": "Bima mendekatkan kaca pembesar ke tepi foto punggungnya lalu tertegun syok",
      "environment_action": "Sorot putih-merah menajamkan ekspresi kaget di wajahnya",
      "motion_events": [
        {
          "event_id": "ME-08",
          "t_sec": 34.86,
          "frame": 1046,
          "trigger_word": "napas",
          "action": "Bima freezes in shock peering at Photo #04 border",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-05",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5E6B",
      "notes": "Momen kesadaran mekanisme penyusupan"
    },
    {
      "shot_id": "S09",
      "label": "Insert Loupe: Tepi Kayu Kotak Kedap Cahaya",
      "shot_type": "extreme_closeup_object",
      "start_time": 36.3,
      "end_time": 40.8,
      "start_frame": 1089,
      "end_frame": 1224,
      "duration_seconds": 4.5,
      "duration_frames": 135,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "speed_ramp_push",
      "camera_motion": {
        "move": "speed_ramp_push",
        "speed": 1.06,
        "intensity": 0.82
      },
      "narration_anchor": {
        "text": "Bingkai gelap di pinggir gambar itu bukan kusen pintu kamar gelap,",
        "word_start_index": 80,
        "word_end_index": 90
      },
      "subtitle_anchor": "Bingkai gelap di pinggir gambar itu bukan kusen pintu kamar gelap,",
      "visual_asset": "loupe_box_edge_card",
      "character_action": "Perbesaran kaca pembesar menandai tepi persegi kayu di pinggir Foto #04",
      "environment_action": "Kotak indikator merah berkedip di label TEPI KOTAK KAYU",
      "motion_events": [
        {
          "event_id": "ME-09",
          "t_sec": 38.64,
          "frame": 1159,
          "trigger_word": "bukan",
          "action": "Magnified loupe highlights wooden pass-through frame edge",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-06",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5E6B",
      "notes": "REVEAL MEKANISME: BUKAN KUSEN PINTU"
    },
    {
      "shot_id": "S10",
      "label": "Reveal Dinding: Kotak Serah-Terima Kedap Cahaya",
      "shot_type": "reveal_shot",
      "start_time": 40.8,
      "end_time": 44.8,
      "start_frame": 1224,
      "end_frame": 1344,
      "duration_seconds": 4.0,
      "duration_frames": 120,
      "transition_in": "whip_pan",
      "lighting_preset": "crimson_twist",
      "camera_move": "whip_pan_right",
      "camera_motion": {
        "move": "whip_pan_right",
        "speed": 1.14,
        "intensity": 0.9
      },
      "narration_anchor": {
        "text": "melainkan sisi dalam kotak serah-terima film kedap cahaya yang",
        "word_start_index": 91,
        "word_end_index": 99
      },
      "subtitle_anchor": "melainkan sisi dalam kotak serah-terima film kedap cahaya yang",
      "visual_asset": "darkroom_passthrough_wall",
      "character_action": "Kamera menyapu ke dinding kanan menyorot kotak kayu serah-terima kedap cahaya",
      "environment_action": "Pendar redup menegaskan bingkai kotak yang menembus ke konter depan",
      "motion_events": [
        {
          "event_id": "ME-10",
          "t_sec": 42.16,
          "frame": 1265,
          "trigger_word": "kotak",
          "action": "Whip-pan locks onto recessed pass-through box in wall",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-07",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#EAB34B",
      "notes": "Stamp: KOTAK SERAH-TERIMA KEDAP CAHAYA"
    },
    {
      "shot_id": "S11",
      "label": "Insert Loupe: Akses dari Konter Depan",
      "shot_type": "detail_insert",
      "start_time": 44.8,
      "end_time": 48.75,
      "start_frame": 1344,
      "end_frame": 1463,
      "duration_seconds": 3.95,
      "duration_frames": 119,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "controlled_orbit",
      "camera_motion": {
        "move": "controlled_orbit",
        "speed": 1.05,
        "intensity": 0.78
      },
      "narration_anchor": {
        "text": "menembus dinding antara konter depan dan ruang cetak.",
        "word_start_index": 100,
        "word_end_index": 107
      },
      "subtitle_anchor": "menembus dinding antara konter depan dan ruang cetak.",
      "visual_asset": "loupe_box_context_card",
      "character_action": "Sorotan perbesaran menegaskan akses tembus antara konter depan dan ruang cetak",
      "environment_action": "Garis fokus bergerak halus menandai jalur bidikan kamera semalam",
      "motion_events": [
        {
          "event_id": "ME-11",
          "t_sec": 45.5,
          "frame": 1365,
          "trigger_word": "dinding",
          "action": "Loupe crosshairs confirm line of sight from front counter",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": [],
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF5E6B",
      "notes": "Penjelasan logis ruang terkunci"
    },
    {
      "shot_id": "S12",
      "label": "Bima Menarik Daun Kayu Kotak Perlahan",
      "shot_type": "action_shot",
      "start_time": 48.75,
      "end_time": 51.8,
      "start_frame": 1463,
      "end_frame": 1554,
      "duration_seconds": 3.05,
      "duration_frames": 91,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "slow_push_in",
      "camera_motion": {
        "move": "slow_push_in",
        "speed": 1.08,
        "intensity": 0.86
      },
      "narration_anchor": {
        "text": "Bima menarik daun kayu kotak itu perlahan.",
        "word_start_index": 108,
        "word_end_index": 114
      },
      "subtitle_anchor": "Bima menarik daun kayu kotak itu perlahan.",
      "visual_asset": "bima_opens_box_medium",
      "character_action": "Bima melangkah hati-hati dan membuka daun kayu kotak kedap cahaya",
      "environment_action": "Engsel daun kayu berayun membuka rongga gelap kotak berdebu",
      "motion_events": [
        {
          "event_id": "ME-12",
          "t_sec": 49.34,
          "frame": 1480,
          "trigger_word": "menarik",
          "action": "Wooden light-trap door swings open revealing hollow cavity",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-08",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#EAB34B",
      "notes": "Aksi membuka kotak kedap cahaya"
    },
    {
      "shot_id": "S13",
      "label": "Sorot Dekat Rongga Kotak Berdebu",
      "shot_type": "detail_insert",
      "start_time": 51.8,
      "end_time": 56.6,
      "start_frame": 1554,
      "end_frame": 1698,
      "duration_seconds": 4.8,
      "duration_frames": 144,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "rapid_dolly_in",
      "camera_motion": {
        "move": "rapid_dolly_in",
        "speed": 1.08,
        "intensity": 0.86
      },
      "narration_anchor": {
        "text": "Di tepi kayu berdebu tampak goresan logam baru dari laras lensa.",
        "word_start_index": 115,
        "word_end_index": 125
      },
      "subtitle_anchor": "Di tepi kayu berdebu tampak goresan logam baru dari laras lensa.",
      "visual_asset": "passthrough_open_closeup",
      "character_action": "Kamera merapat ke bibir kayu kotak yang terbuka memperlihatkan rongga gelap",
      "environment_action": "Kilau tipis debu dan goresan logam baru tertangkap lampu merah",
      "motion_events": [
        {
          "event_id": "ME-13",
          "t_sec": 53.88,
          "frame": 1616,
          "trigger_word": "goresan",
          "action": "Close-in on open pass-through lip showing fresh scratches",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-09",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#EAB34B",
      "notes": "Bukti fisik goresan laras lensa"
    },
    {
      "shot_id": "S14",
      "label": "Insert Bukti: Goresan Lensa & Kunci Serep KIOS 1984",
      "shot_type": "extreme_closeup_object",
      "start_time": 56.6,
      "end_time": 61.95,
      "start_frame": 1698,
      "end_frame": 1859,
      "duration_seconds": 5.35,
      "duration_frames": 161,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "macro_push_in",
      "camera_motion": {
        "move": "macro_push_in",
        "speed": 1.05,
        "intensity": 0.8
      },
      "narration_anchor": {
        "text": "Di dasarnya tergeletak kunci pintu depan bertanda Kios satu sembilan delapan empat,",
        "word_start_index": 126,
        "word_end_index": 137
      },
      "subtitle_anchor": "Di dasarnya tergeletak kunci pintu depan bertanda Kios satu sembilan delapan empat,",
      "visual_asset": "passthrough_key_card_01",
      "character_action": "Di dasar kayu berdebu tampak goresan logam baru dan kunci serep bertanda KIOS 1984",
      "environment_action": "Label kuning pudar KIOS 1984 terbaca tajam tanpa blur",
      "motion_events": [
        {
          "event_id": "ME-14",
          "t_sec": 57.84,
          "frame": 1735,
          "trigger_word": "kunci",
          "action": "Brass spare key with faded KIOS 1984 tag gleams on dusty wood",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "FOL-03",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#EAB34B",
      "notes": "REVEAL BUKTI KUNCI: KIOS 1984"
    },
    {
      "shot_id": "S15",
      "label": "Bima Menggenggam Kunci yang Hilang 6 Tahun",
      "shot_type": "medium_character",
      "start_time": 61.95,
      "end_time": 65.1,
      "start_frame": 1859,
      "end_frame": 1953,
      "duration_seconds": 3.15,
      "duration_frames": 94,
      "transition_in": "hard_cut",
      "lighting_preset": "crimson_twist",
      "camera_move": "slow_push_in",
      "camera_motion": {
        "move": "slow_push_in",
        "speed": 1.08,
        "intensity": 0.86
      },
      "narration_anchor": {
        "text": "kunci lama yang hilang enam tahun lalu,",
        "word_start_index": 138,
        "word_end_index": 144
      },
      "subtitle_anchor": "kunci lama yang hilang enam tahun lalu,",
      "visual_asset": "bima_holding_key_shock",
      "character_action": "Bima mengangkat kunci serep berlabel KIOS 1984 dengan wajah membeku dingin",
      "environment_action": "Cahaya merah kamar gelap menajamkan rasa terancam yang sunyi",
      "motion_events": [
        {
          "event_id": "ME-15",
          "t_sec": 63.82,
          "frame": 1915,
          "trigger_word": "hilang",
          "action": "Bima stares stunned at recovered 6-year-missing spare key",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-10",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF4E5C",
      "notes": "Koneksi masa lalu 6 tahun lalu"
    },
    {
      "shot_id": "S16",
      "label": "Cliffhanger Part 2 — Kunci Sengaja Ditinggalkan",
      "shot_type": "reveal_shot",
      "start_time": 65.1,
      "end_time": 68.82,
      "start_frame": 1953,
      "end_frame": 2065,
      "duration_seconds": 3.72,
      "duration_frames": 112,
      "transition_in": "hard_cut",
      "lighting_preset": "amber_hall",
      "camera_move": "speed_ramp_push",
      "camera_motion": {
        "move": "speed_ramp_push",
        "speed": 1.08,
        "intensity": 0.84
      },
      "narration_anchor": {
        "text": "sengaja ditinggalkan di dalam sana.",
        "word_start_index": 145,
        "word_end_index": 149
      },
      "subtitle_anchor": "sengaja ditinggalkan di dalam sana.",
      "visual_asset": "passthrough_key_cliffhanger",
      "character_action": "Sorotan tajam mengunci label KIOS 1984 dan goresan logam di dasar kotak",
      "environment_action": "Kilau kuningan menutup Part 2 tepat menuju Bingkai #12 di Part 3",
      "motion_events": [
        {
          "event_id": "ME-16",
          "t_sec": 65.9,
          "frame": 1977,
          "trigger_word": "ditinggalkan",
          "action": "Camera locks tightly onto KIOS 1984 tag in dusty box",
          "target": "",
          "intensity": 1.0,
          "duration_s": 0.65
        }
      ],
      "sfx_cue": "SFX-11",
      "bgm_cue": "BED-01",
      "dof_enabled": false,
      "intentional_stillness": false,
      "intentional_edge_clipping": false,
      "subtitle_position_override": null,
      "subtitle_accent_color": "#FF4E5C",
      "notes": "CLIFFHANGER PART 2 → Lanjut ke Part 3"
    }
  ],
  "audio_cues": [
    {
      "cue_id": "SFX-01",
      "section": "sfx_cues",
      "t_sec": 5.06,
      "frame": 152,
      "shot_id": "S02",
      "gain": 0.26,
      "pan": -0.06,
      "asset": "metal_click",
      "impulse_group": null,
      "impulse_strength": 0.26,
      "in_speech_pause": false,
      "overlapping_words": [
        "memutar",
        "grendel"
      ],
      "purpose": "Heavy darkroom deadbolt latching shut"
    },
    {
      "cue_id": "SFX-02",
      "section": "sfx_cues",
      "t_sec": 13.12,
      "frame": 394,
      "shot_id": "S04",
      "gain": 0.22,
      "pan": 0.0,
      "asset": "whoosh_dark",
      "impulse_group": null,
      "impulse_strength": 0.22,
      "in_speech_pause": false,
      "overlapping_words": [
        "ia",
        "membentangkan"
      ],
      "purpose": "White lightbox switches on illuminating 8 frames"
    },
    {
      "cue_id": "SFX-03",
      "section": "sfx_cues",
      "t_sec": 19.62,
      "frame": 589,
      "shot_id": "S06",
      "gain": 0.22,
      "pan": 0.04,
      "asset": "camera_whoosh_fast",
      "impulse_group": null,
      "impulse_strength": 0.22,
      "in_speech_pause": false,
      "overlapping_words": [
        "sudut",
        "kamera"
      ],
      "purpose": "Camera frames lowering toward workbench floor"
    },
    {
      "cue_id": "SFX-04",
      "section": "sfx_cues",
      "t_sec": 24.52,
      "frame": 736,
      "shot_id": "S07",
      "gain": 0.28,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": false,
      "overlapping_words": [
        "laci",
        "brankas"
      ],
      "purpose": "Reveal of father's locked iron safe drawer"
    },
    {
      "cue_id": "SFX-05",
      "section": "sfx_cues",
      "t_sec": 34.86,
      "frame": 1046,
      "shot_id": "S08",
      "gain": 0.25,
      "pan": 0.0,
      "asset": "twist_riser",
      "impulse_group": null,
      "impulse_strength": 0.25,
      "in_speech_pause": false,
      "overlapping_words": [
        "napas"
      ],
      "purpose": "Bima's breath catches peering through loupe"
    },
    {
      "cue_id": "SFX-06",
      "section": "sfx_cues",
      "t_sec": 38.64,
      "frame": 1159,
      "shot_id": "S09",
      "gain": 0.3,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.3,
      "in_speech_pause": false,
      "overlapping_words": [
        "itu",
        "bukan"
      ],
      "purpose": "Realization that frame border is not the door"
    },
    {
      "cue_id": "SFX-07",
      "section": "sfx_cues",
      "t_sec": 42.16,
      "frame": 1265,
      "shot_id": "S10",
      "gain": 0.24,
      "pan": 0.06,
      "asset": "camera_whoosh_fast",
      "impulse_group": null,
      "impulse_strength": 0.24,
      "in_speech_pause": false,
      "overlapping_words": [
        "dalam",
        "kotak"
      ],
      "purpose": "Cut to pass-through light-trap wooden box"
    },
    {
      "cue_id": "SFX-08",
      "section": "sfx_cues",
      "t_sec": 49.34,
      "frame": 1480,
      "shot_id": "S12",
      "gain": 0.26,
      "pan": 0.05,
      "asset": "door_open_creak",
      "impulse_group": null,
      "impulse_strength": 0.26,
      "in_speech_pause": false,
      "overlapping_words": [
        "Bima",
        "menarik"
      ],
      "purpose": "Wooden pass-through flap creaking open"
    },
    {
      "cue_id": "SFX-09",
      "section": "sfx_cues",
      "t_sec": 53.88,
      "frame": 1616,
      "shot_id": "S13",
      "gain": 0.24,
      "pan": 0.02,
      "asset": "metal_click",
      "impulse_group": null,
      "impulse_strength": 0.24,
      "in_speech_pause": false,
      "overlapping_words": [
        "tampak",
        "goresan"
      ],
      "purpose": "Fresh lens-barrel metallic scrape accent"
    },
    {
      "cue_id": "SFX-10",
      "section": "sfx_cues",
      "t_sec": 63.82,
      "frame": 1915,
      "shot_id": "S15",
      "gain": 0.25,
      "pan": 0.0,
      "asset": "twist_riser",
      "impulse_group": null,
      "impulse_strength": 0.25,
      "in_speech_pause": false,
      "overlapping_words": [
        "yang",
        "hilang"
      ],
      "purpose": "Escalating shock over key missing 6 years"
    },
    {
      "cue_id": "SFX-11",
      "section": "sfx_cues",
      "t_sec": 65.9,
      "frame": 1977,
      "shot_id": "S16",
      "gain": 0.32,
      "pan": 0.0,
      "asset": "twist_sub_impact",
      "impulse_group": null,
      "impulse_strength": 0.32,
      "in_speech_pause": false,
      "overlapping_words": [
        "sengaja",
        "ditinggalkan"
      ],
      "purpose": "Cliffhanger impact on 'sengaja ditinggalkan'"
    },
    {
      "cue_id": "FOL-01",
      "section": "foley_cues",
      "t_sec": 4.66,
      "frame": 140,
      "shot_id": "S02",
      "gain": 0.25,
      "pan": -0.06,
      "asset": "lock_turn",
      "impulse_group": null,
      "impulse_strength": 0.25,
      "in_speech_pause": false,
      "overlapping_words": [
        "langsung",
        "memutar"
      ],
      "purpose": "Bima twisting darkroom latch"
    },
    {
      "cue_id": "FOL-02",
      "section": "foley_cues",
      "t_sec": 9.62,
      "frame": 289,
      "shot_id": "S03",
      "gain": 0.2,
      "pan": 0.0,
      "asset": "paper_rustle",
      "impulse_group": null,
      "impulse_strength": 0.2,
      "in_speech_pause": false,
      "overlapping_words": [
        "di",
        "gulungan"
      ],
      "purpose": "Unrolling 35mm negative strip on lightbox"
    },
    {
      "cue_id": "FOL-03",
      "section": "foley_cues",
      "t_sec": 57.84,
      "frame": 1735,
      "shot_id": "S14",
      "gain": 0.28,
      "pan": 0.04,
      "asset": "key_jingle",
      "impulse_group": null,
      "impulse_strength": 0.28,
      "in_speech_pause": false,
      "overlapping_words": [
        "tergeletak",
        "kunci"
      ],
      "purpose": "Vintage brass spare key KIOS 1984 clinking"
    }
  ],
  "silence_drops": [],
  "subtitle_position_overrides": [],
  "subtitle_accent_overrides": [
    {
      "shot_id": "S01",
      "startFrame": 0,
      "endFrame": 114,
      "color": "#E53946",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S02",
      "startFrame": 114,
      "endFrame": 215,
      "color": "#F5B863",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S03",
      "startFrame": 215,
      "endFrame": 333,
      "color": "#7CC8F5",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S04",
      "startFrame": 333,
      "endFrame": 504,
      "color": "#7CC8F5",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S05",
      "startFrame": 504,
      "endFrame": 578,
      "color": "#7CC8F5",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S06",
      "startFrame": 578,
      "endFrame": 725,
      "color": "#7CC8F5",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S07",
      "startFrame": 725,
      "endFrame": 906,
      "color": "#EAB34B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S08",
      "startFrame": 906,
      "endFrame": 1089,
      "color": "#FF5E6B",
      "lighting_preset": "cyan_room"
    },
    {
      "shot_id": "S09",
      "startFrame": 1089,
      "endFrame": 1224,
      "color": "#FF5E6B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S10",
      "startFrame": 1224,
      "endFrame": 1344,
      "color": "#EAB34B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S11",
      "startFrame": 1344,
      "endFrame": 1463,
      "color": "#FF5E6B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S12",
      "startFrame": 1463,
      "endFrame": 1554,
      "color": "#EAB34B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S13",
      "startFrame": 1554,
      "endFrame": 1698,
      "color": "#EAB34B",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S14",
      "startFrame": 1698,
      "endFrame": 1859,
      "color": "#EAB34B",
      "lighting_preset": "amber_hall"
    },
    {
      "shot_id": "S15",
      "startFrame": 1859,
      "endFrame": 1953,
      "color": "#FF4E5C",
      "lighting_preset": "crimson_twist"
    },
    {
      "shot_id": "S16",
      "startFrame": 1953,
      "endFrame": 2065,
      "color": "#FF4E5C",
      "lighting_preset": "amber_hall"
    }
  ]
};
