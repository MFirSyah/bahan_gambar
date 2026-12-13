"""Single Source of Truth (SSOT) Episode Timeline builder & validator.

Unifies:
- `words.json` (karaoke subtitle word timings — immutable narration source)
- `shots.json` (scene/shot cuts, camera moves, lighting presets, subtitle overrides)
- `audio_cue_sheet.json` (BGM, ambience, foley, SFX cues, intentional silence drops)

into one validated `timeline.json` (plus optional TypeScript `timeline.ts` and
`short_qa.py` shot definition export) so timestamps never need to be manually
copied across separate scripts.
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any, Mapping

from tts.aligner import frame_at, validate_words_manifest

TIMELINE_SCHEMA_VERSION = "2.0.0"
MAX_SHORTS_DURATION_S = 90.0


def build_phrase_timeline(
    words_manifest: Mapping[str, Any],
    *,
    fps: int = 30,
    min_phrase_s: float = 1.35,
    max_phrase_s: float = 2.9,
    pause_break_s: float = 0.24,
) -> list[dict[str, Any]]:
    """Build phrase-level timeline directly from final `words.json` audio alignment (PHASE 5).

    Never estimates duration from raw text length; every phrase boundary comes strictly
    from aligned audio timestamps.
    """
    words = list(words_manifest.get("words") or [])
    if not words:
        return []

    phrases: list[dict[str, Any]] = []
    cur: list[Mapping[str, Any]] = []

    def _flush() -> None:
        if not cur:
            return
        st = float(cur[0].get("start_time", cur[0].get("start", 0.0)))
        et = float(cur[-1].get("end_time", cur[-1].get("end", st + 0.2)))
        txt = " ".join(str(w.get("word") or "").strip() for w in cur if str(w.get("word") or "").strip())
        phrases.append(
            {
                "phrase_id": f"P{len(phrases) + 1:02d}",
                "start_time": round(st, 3),
                "end_time": round(et, 3),
                "start_frame": frame_at(st, fps),
                "end_frame": frame_at(et, fps),
                "duration_seconds": round(max(0.05, et - st), 3),
                "word_start_index": int(cur[0].get("index", 0)),
                "word_end_index": int(cur[-1].get("index", 0)),
                "word_count": len(cur),
                "text": txt,
            }
        )
        cur.clear()

    for idx, w in enumerate(words):
        cur.append(w)
        st0 = float(cur[0].get("start_time", cur[0].get("start", 0.0)))
        et = float(w.get("end_time", w.get("end", st0)))
        span = et - st0
        word_txt = str(w.get("word") or "").strip()
        ends_sent = bool(re.search(r"[.!?…]+[\"”']?$", word_txt))
        ends_clause = bool(re.search(r"[,;:—]+[\"”']?$", word_txt))
        next_gap = 0.0
        if idx + 1 < len(words):
            next_st = float(words[idx + 1].get("start_time", words[idx + 1].get("start", et)))
            next_gap = max(0.0, next_st - et)

        should_break = False
        if ends_sent and span >= min_phrase_s * 0.75:
            should_break = True
        elif next_gap >= pause_break_s and span >= min_phrase_s * 0.8:
            should_break = True
        elif ends_clause and span >= min_phrase_s:
            should_break = True
        elif span >= max_phrase_s:
            should_break = True

        if should_break:
            _flush()
    _flush()
    return phrases


def build_audio_driven_storyboard(
    words_manifest: Mapping[str, Any],
    *,
    content_id: str,
    story_type: str = "fiction",
    video_duration_s: float | None = None,
    fps: int = 30,
    width: int = 1080,
    height: int = 1920,
    cue_sheet: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Generate a high-density, audio-driven `shots.json` storyboard directly from `words.json`.

    Guarantees continuous zero-drift coverage `[0.0, video_duration_s]`, rich shot-type variety,
    dynamic camera motion parameters, character/environment animation hooks, and exact
    phrase/subtitle anchors linked to final audio timestamps.
    """
    narr_dur = float(words_manifest.get("duration_seconds") or 0.0)
    vid_dur = round(float(video_duration_s or max(narr_dur + 1.2, 2.0)), 3)
    vid_dur = min(MAX_SHORTS_DURATION_S, vid_dur)

    # Target ~2.1–2.4 s average shot length so 60–85 s Shorts land squarely in 25–35 distinct shots!
    phrases = build_phrase_timeline(words_manifest, fps=fps, min_phrase_s=1.35, max_phrase_s=2.7)
    if not phrases:
        phrases = [
            {
                "phrase_id": "P01",
                "start_time": 0.0,
                "end_time": vid_dur,
                "start_frame": 0,
                "end_frame": frame_at(vid_dur, fps),
                "duration_seconds": vid_dur,
                "word_start_index": 0,
                "word_end_index": 0,
                "word_count": 0,
                "text": "Opening establishing frame",
            }
        ]

    shot_type_cycle = [
        "establishing_wide",
        "low_angle",
        "extreme_closeup_object",
        "medium_character",
        "tracking_shot",
        "closeup_face",
        "detail_insert",
        "over_the_shoulder",
        "pov_character",
        "high_angle",
        "environmental_cinematic",
        "map_document",
        "action_shot",
        "reveal_shot",
        "top_down",
    ]
    camera_cycle = [
        {"move": "fast_push_in", "speed": 1.35, "easing": "ease_out_cubic"},
        {"move": "dynamic_tilt_up", "speed": 1.25, "easing": "ease_in_out_sine"},
        {"move": "rapid_dolly_in", "speed": 1.5, "easing": "ease_out_cubic"},
        {"move": "fast_tracking", "speed": 1.3, "easing": "linear"},
        {"move": "whip_pan_right", "speed": 1.6, "easing": "ease_out_cubic"},
        {"move": "controlled_orbit", "speed": 1.15, "easing": "ease_in_out_sine"},
        {"move": "parallax_pass", "speed": 1.25, "easing": "ease_in_out_sine"},
        {"move": "speed_ramp_push", "speed": 1.45, "easing": "speed_ramp"},
        {"move": "dolly_out_reveal", "speed": 1.25, "easing": "ease_out_cubic"},
        {"move": "whip_pan_left", "speed": 1.55, "easing": "ease_out_cubic"},
        {"move": "foreground_to_background", "speed": 1.3, "easing": "ease_in_out_sine"},
        {"move": "match_cut_push", "speed": 1.35, "easing": "ease_out_cubic"},
    ]
    lighting_by_type = {
        "forgotten_history": ("golden_heritage", "warm_courtyard", "misty_ruins", "coastal_voyage", "sunset_citadel"),
        "history_revisited": ("golden_heritage", "archive_excavation", "warm_courtyard", "doc_neutral", "misty_ruins"),
        "true_story": ("amber_hall", "dim_slate", "doc_neutral", "crimson_twist"),
        "folklore": ("folklore_amber", "dim_slate", "cyan_room", "crimson_twist"),
        "fiction": ("amber_hall", "cyan_room", "dim_slate", "crimson_twist"),
    }
    st_key = str(story_type or "forgotten_history").lower()
    lights = lighting_by_type.get(st_key, lighting_by_type["forgotten_history"])
    if st_key in ("forgotten_history", "history_revisited"):
        camera_cycle = [
            {"move": "slow_push_in", "speed": 0.95, "easing": "ease_in_out_sine"},
            {"move": "tracking_right", "speed": 0.9, "easing": "ease_in_out_sine"},
            {"move": "dolly_out_reveal", "speed": 0.95, "easing": "ease_in_out_sine"},
            {"move": "parallax_pass", "speed": 0.95, "easing": "ease_in_out_sine"},
            {"move": "dynamic_tilt_up", "speed": 0.9, "easing": "ease_in_out_sine"},
            {"move": "controlled_orbit", "speed": 0.85, "easing": "ease_in_out_sine"},
            {"move": "foreground_to_background", "speed": 0.95, "easing": "ease_in_out_sine"},
            {"move": "tracking_left", "speed": 0.9, "easing": "ease_in_out_sine"},
            {"move": "match_cut_push", "speed": 0.95, "easing": "ease_in_out_sine"},
            {"move": "dynamic_tilt_down", "speed": 0.9, "easing": "ease_in_out_sine"},
        ]

    bgm_beds = [
        b for b in ((cue_sheet or {}).get("continuous_beds") or [])
        if any(k in str(b.get("role") or "").lower() for k in ("bgm", "score", "music", "drone"))
    ]
    bgm_name = str(bgm_beds[0].get("preset") or bgm_beds[0].get("id") or "bgm_score") if bgm_beds else "bgm_score"
    all_sfx = list((cue_sheet or {}).get("sfx_cues") or []) + list((cue_sheet or {}).get("foley_cues") or [])

    shots: list[dict[str, Any]] = []
    for idx, ph in enumerate(phrases):
        st = 0.0 if idx == 0 else float(shots[-1]["end_time"])
        if idx == len(phrases) - 1:
            et = vid_dur
        else:
            next_st = float(phrases[idx + 1]["start_time"])
            et = round(max(st + 0.4, min(vid_dur - 0.1, 0.5 * (float(ph["end_time"]) + next_st))), 3)
        sf = frame_at(st, fps)
        ef = frame_at(et, fps)
        stype = shot_type_cycle[idx % len(shot_type_cycle)]
        cam_spec = dict(camera_cycle[idx % len(camera_cycle)])
        light = lights[idx % len(lights)]
        shot_sfx = [
            str(c.get("cue_id") or c.get("id") or "SFX")
            for c in all_sfx
            if st <= float(c.get("t_sec", -1.0)) < et
        ]
        shots.append(
            {
                "shot_id": f"S{idx + 1:02d}",
                "label": f"{stype.replace('_', ' ').title()}: {ph['text'][:48]}",
                "shot_type": stype,
                "start_time": round(st, 3),
                "end_time": round(et, 3),
                "start_frame": sf,
                "end_frame": ef,
                "visual_offset_frames": 0,
                "transition_in": "poster_frame_0" if idx == 0 else ("whip_cut" if "whip" in cam_spec["move"] else "hard_cut"),
                "lighting_preset": light,
                "dof_enabled": False,
                "camera_move": cam_spec["move"],
                "camera_motion": cam_spec,
                "narration_anchor": {
                    "phrase_id": ph["phrase_id"],
                    "text": ph["text"],
                    "word_start_index": ph["word_start_index"],
                    "word_end_index": ph["word_end_index"],
                    "audio_start_time": ph["start_time"],
                    "audio_end_time": ph["end_time"],
                },
                "subtitle_anchor": ph["text"],
                "visual_asset": f"{content_id}_{stype}_{idx + 1:02d}",
                "character_action": "subtle_reactive_turn_and_gesture",
                "environment_action": "atmospheric_fog_drift_and_light_shift",
                "motion_events": [
                    {
                        "event_id": f"ME-{idx + 1:02d}",
                        "t_sec": round(float(ph["start_time"]), 3),
                        "frame": frame_at(float(ph["start_time"]), fps),
                        "trigger_word": (ph["text"].split()[0] if ph["text"].split() else ""),
                        "action": "beat_accent_motion",
                        "target": "scene_rig",
                    }
                ],
                "sfx_cue": shot_sfx,
                "bgm_cue": {"preset": bgm_name, "intensity": round(0.65 + 0.35 * (idx / max(1, len(phrases) - 1)), 2)},
                "intentional_stillness": False,
                "subtitle_position_override": None,
                "notes": f"Audio-driven beat {ph['phrase_id']} ({ph['start_time']:.2f}s–{ph['end_time']:.2f}s)",
            }
        )

    return {
        "schema_version": TIMELINE_SCHEMA_VERSION,
        "content_id": content_id,
        "fps": fps,
        "rounding_policy": "Math.round(seconds * fps)",
        "width": width,
        "height": height,
        "duration_seconds": vid_dur,
        "duration_frames": frame_at(vid_dur, fps),
        "audio_driven": True,
        "phrase_count": len(phrases),
        "shots": shots,
    }

# Data-driven default subtitle accent colors per lighting preset category
LIGHTING_SUBTITLE_ACCENTS: dict[str, str] = {
    "golden_heritage": "#F6D34A",
    "warm_courtyard": "#F6D34A",
    "archive_excavation": "#F6D34A",
    "misty_ruins": "#F3C167",
    "coastal_voyage": "#F6D34A",
    "sunset_citadel": "#FACC15",
    "corridor_amber": "#F5CB4C",
    "amber": "#F5CB4C",
    "gold": "#E3B34C",
    "warm": "#F5CB4C",
    "cyan": "#66E3FF",
    "phone_cyan": "#66E3FF",
    "cold": "#7AE4FF",
    "lcd_green": "#6BF2A2",
    "crimson": "#FF5765",
    "alarm_red": "#FF4757",
    "twist": "#FF5765",
    "violet": "#C084FC",
    "folklore": "#E5B454",
    "documentary": "#F2C94C",
}


def infer_subtitle_accent(shot: Mapping[str, Any]) -> str | None:
    explicit = shot.get("subtitle_accent_color")
    if explicit:
        return str(explicit)
    preset = str(shot.get("lighting_preset") or "").lower()
    for token, color in LIGHTING_SUBTITLE_ACCENTS.items():
        if token in preset:
            return color
    return None


def build_short_qa_shots(shots_manifest: Mapping[str, Any]) -> dict[str, Any]:
    """Convert studio `shots.json` (`shot_id`/`start_frame`/`end_frame`) into `short_qa.py` format."""
    fps = int(shots_manifest.get("fps") or 30)
    out_shots: list[dict[str, Any]] = []
    planned: list[list[int]] = []
    stillness: list[list[int]] = []
    for idx, s in enumerate(shots_manifest.get("shots") or [], start=1):
        sf = int(s["start_frame"]) if "start_frame" in s else frame_at(float(s["start_time"]), fps)
        ef = int(s["end_frame"]) if "end_frame" in s else frame_at(float(s["end_time"]), fps)
        sid = s.get("shot_id") or s.get("id") or f"S{idx:02d}"
        out_shots.append({"id": str(sid), "a": sf, "b": ef})
        for pf in s.get("planned_flash_frames") or []:
            if isinstance(pf, list) and len(pf) == 2:
                planned.append([int(pf[0]), int(pf[1])])
            elif isinstance(pf, int):
                planned.append([pf, pf + 1])
        if s.get("intentional_stillness"):
            stillness.append([sf, ef])
    for pf in shots_manifest.get("planned") or []:
        if isinstance(pf, list) and len(pf) == 2:
            planned.append([int(pf[0]), int(pf[1])])
    return {
        "shots": out_shots,
        "planned": planned,
        "intentional_stillness": stillness,
    }


def validate_shots_manifest(
    shots_manifest: Mapping[str, Any],
    *,
    max_duration_s: float = MAX_SHORTS_DURATION_S,
) -> tuple[list[str], list[str]]:
    """Validate `shots.json` coverage, zero-drift `frameAt()`, monotonicity & duration cap."""
    errors: list[str] = []
    warnings: list[str] = []
    if not isinstance(shots_manifest, Mapping):
        return ["shots.json must be a JSON object"], warnings

    fps = int(shots_manifest.get("fps") or 30)
    dur_s = shots_manifest.get("duration_seconds")
    if not isinstance(dur_s, (int, float)) or dur_s <= 0:
        errors.append(f"shots.json invalid duration_seconds: {dur_s!r}")
        return errors, warnings
    dur_s = float(dur_s)
    if dur_s > max_duration_s:
        errors.append(f"shots.json duration_seconds ({dur_s}s) exceeds {max_duration_s}s limit")

    expected_df = frame_at(dur_s, fps)
    if shots_manifest.get("duration_frames") != expected_df:
        errors.append(
            f"shots.json duration_frames drift: expected {expected_df}, got {shots_manifest.get('duration_frames')}"
        )

    shots = shots_manifest.get("shots")
    if not isinstance(shots, list) or len(shots) == 0:
        errors.append("shots.json must contain at least one shot in 'shots[]'")
        return errors, warnings

    seen_ids: set[str] = set()
    prev_end_t = 0.0
    prev_end_f = 0
    for idx, s in enumerate(shots):
        sid = str(s.get("shot_id") or "").strip()
        if not sid:
            errors.append(f"shots[{idx}] missing shot_id")
        elif sid in seen_ids:
            errors.append(f"shots[{idx}] duplicate shot_id '{sid}'")
        else:
            seen_ids.add(sid)

        st = float(s.get("start_time", -1))
        et = float(s.get("end_time", -1))
        if st < 0 or et <= st:
            errors.append(f"shots[{idx}] ({sid}) invalid time span [{st}, {et}]")
            continue
        if et > dur_s + 0.01:
            errors.append(f"shots[{idx}] ({sid}) end_time ({et}) exceeds duration_seconds ({dur_s})")
        exp_sf = frame_at(st, fps)
        exp_ef = frame_at(et, fps)
        if s.get("start_frame") != exp_sf:
            errors.append(f"shots[{idx}] ({sid}) start_frame drift: expected {exp_sf}, got {s.get('start_frame')}")
        if s.get("end_frame") != exp_ef:
            errors.append(f"shots[{idx}] ({sid}) end_frame drift: expected {exp_ef}, got {s.get('end_frame')}")
        if idx == 0 and abs(st) > 1e-3:
            errors.append(f"shots[0] ({sid}) must start at 0.0s, got {st}s")
        elif idx > 0:
            gap_t = st - prev_end_t
            if gap_t < -0.005:
                errors.append(f"shots[{idx}] ({sid}) overlaps previous shot by {-gap_t:.3f}s")
            elif gap_t > 0.005:
                errors.append(f"shots[{idx}] ({sid}) has timeline gap of {gap_t:.3f}s after previous shot")
            if s.get("start_frame") != prev_end_f:
                warnings.append(
                    f"shots[{idx}] ({sid}) start_frame {s.get('start_frame')} != prev end_frame {prev_end_f}"
                )
        if s.get("dof_enabled") is True:
            warnings.append(f"shots[{idx}] ({sid}) has dof_enabled=true (verify subject/text readability; default is false)")
        prev_end_t = et
        prev_end_f = exp_ef

    if abs(prev_end_t - dur_s) > 0.02:
        errors.append(f"Last shot ends at {prev_end_t:.3f}s, expected duration_seconds={dur_s:.3f}s")

    return errors, warnings


def build_episode_timeline(
    *,
    content_id: str,
    shots_manifest: Mapping[str, Any],
    words_manifest: Mapping[str, Any],
    cue_sheet: Mapping[str, Any],
    fps: int = 30,
    max_duration_s: float = MAX_SHORTS_DURATION_S,
    output_json_path: str | Path | None = None,
    short_qa_out_path: str | Path | None = None,
) -> dict[str, Any]:
    """Build and cross-validate the single-source-of-truth `timeline.json`."""
    errors: list[str] = []
    warnings: list[str] = []

    shot_errs, shot_warns = validate_shots_manifest(shots_manifest, max_duration_s=max_duration_s)
    errors.extend(shot_errs)
    warnings.extend(shot_warns)

    word_errs = validate_words_manifest(words_manifest)
    errors.extend(f"words.json: {e}" for e in word_errs)

    vid_dur = float(shots_manifest.get("duration_seconds") or 0.0)
    narr_dur = float(words_manifest.get("duration_seconds") or 0.0)
    audio_dur = float(cue_sheet.get("duration_seconds") or vid_dur)

    if vid_dur > max_duration_s:
        errors.append(f"Video duration {vid_dur}s exceeds maximum {max_duration_s}s")
    if narr_dur > vid_dur + 0.05:
        errors.append(
            f"Narration duration ({narr_dur:.3f}s) exceeds shots duration ({vid_dur:.3f}s) — "
            "extend closing shot tail rather than time-stretching narration!"
        )
    if abs(audio_dur - vid_dur) > 0.25:
        errors.append(
            f"Audio cue sheet duration ({audio_dur:.3f}s) differs from shots duration ({vid_dur:.3f}s) by >0.25s"
        )

    words = list(words_manifest.get("words") or [])
    for w in words:
        if float(w.get("end_time", 0.0)) > vid_dur + 0.05:
            errors.append(f"Word #{w.get('index')} ({w.get('word')!r}) ends past video duration ({vid_dur}s)")

    # Derive subtitle position & accent color overrides directly from shots.json
    subtitle_position_overrides: list[dict[str, Any]] = []
    subtitle_accent_overrides: list[dict[str, Any]] = []
    normalized_shots: list[dict[str, Any]] = []

    for s in shots_manifest.get("shots") or []:
        st = float(s["start_time"])
        et = float(s["end_time"])
        sf = frame_at(st, fps)
        ef = frame_at(et, fps)
        accent = infer_subtitle_accent(s)
        pos_ov = s.get("subtitle_position_override")
        if pos_ov:
            subtitle_position_overrides.append(
                {
                    "shot_id": s["shot_id"],
                    "startFrame": sf,
                    "endFrame": ef,
                    "position": str(pos_ov),
                }
            )
        if accent:
            subtitle_accent_overrides.append(
                {
                    "shot_id": s["shot_id"],
                    "startFrame": sf,
                    "endFrame": ef,
                    "color": accent,
                    "lighting_preset": s.get("lighting_preset"),
                }
            )
        # Derive linked subtitle_anchor automatically from words.json if omitted in shots.json
        overlapping_sub_words = [
            str(w.get("word") or "")
            for w in words
            if float(w.get("end_time", w.get("end", 0.0))) >= st
            and float(w.get("start_time", w.get("start", 0.0))) < et
        ]
        sub_anchor = s.get("subtitle_anchor") or (" ".join(overlapping_sub_words).strip() or None)
        cam_motion = s.get("camera_motion")
        cam_move_str = (
            str(cam_motion.get("move") or s.get("camera_move") or "slow_push_in")
            if isinstance(cam_motion, Mapping)
            else str(s.get("camera_move") or cam_motion or "slow_push_in")
        )
        norm_motion_events = []
        for ev in s.get("motion_events") or []:
            if not isinstance(ev, Mapping):
                continue
            ev_t = float(ev.get("t_sec", st))
            norm_motion_events.append(
                {
                    "event_id": str(ev.get("event_id") or f"{s['shot_id']}_ME"),
                    "t_sec": round(ev_t, 4),
                    "frame": int(ev.get("frame", frame_at(ev_t, fps))),
                    "trigger_word": str(ev.get("trigger_word") or ""),
                    "action": str(ev.get("action") or ""),
                    "target": str(ev.get("target") or ""),
                    "intensity": float(ev.get("intensity", 1.0)),
                    "duration_s": float(ev.get("duration_s", 0.6)),
                    **({"intentional_anticipation": True} if ev.get("intentional_anticipation") else {}),
                }
            )
        normalized_shots.append(
            {
                "shot_id": s["shot_id"],
                "label": s.get("label", ""),
                "shot_type": s.get("shot_type"),
                "start_time": st,
                "end_time": et,
                "start_frame": sf,
                "end_frame": ef,
                "duration_seconds": round(max(0.0, et - st), 4),
                "duration_frames": max(0, ef - sf),
                "transition_in": s.get("transition_in", "hard_cut"),
                "lighting_preset": s.get("lighting_preset", "dim_slate"),
                "camera_move": cam_move_str,
                "camera_motion": cam_motion if isinstance(cam_motion, Mapping) else {"move": cam_move_str, "speed": 1.0},
                "narration_anchor": s.get("narration_anchor"),
                "subtitle_anchor": sub_anchor,
                "visual_asset": s.get("visual_asset") or s.get("label", ""),
                **(
                    {"visual_plate_path": str(s["visual_plate_path"])}
                    if s.get("visual_plate_path")
                    else {}
                ),
                **(
                    {"depth_plate_path": str(s["depth_plate_path"])}
                    if s.get("depth_plate_path")
                    else {}
                ),
                **(
                    {"depth_relief": float(s["depth_relief"])}
                    if s.get("depth_relief") is not None
                    else {}
                ),
                **(
                    {"camera_spec": dict(s["camera_spec"])}
                    if isinstance(s.get("camera_spec"), Mapping)
                    else {}
                ),
                **(
                    {"living_history_fx": dict(s["living_history_fx"])}
                    if isinstance(s.get("living_history_fx"), Mapping)
                    else {}
                ),
                "character_action": s.get("character_action") or s.get("acting", ""),
                "environment_action": s.get("environment_action") or "",
                "motion_events": norm_motion_events,
                "sfx_cue": s.get("sfx_cue") or [],
                "bgm_cue": s.get("bgm_cue"),
                "dof_enabled": bool(s.get("dof_enabled", False)),
                "intentional_stillness": bool(s.get("intentional_stillness", False)),
                "intentional_edge_clipping": bool(s.get("intentional_edge_clipping", False)),
                "subtitle_position_override": pos_ov,
                "subtitle_accent_color": accent,
                "notes": s.get("notes", ""),
            }
        )

    # Link audio cues to absolute frames, hosting shot_id, and speech-pause overlap audit
    audio_cues: list[dict[str, Any]] = []
    for section in ("sfx_cues", "foley_cues"):
        for c in cue_sheet.get(section) or []:
            t_s = float(c["t_sec"])
            f_idx = frame_at(t_s, fps)
            if t_s < 0 or t_s > vid_dur + 0.01:
                errors.append(f"Audio cue {c.get('cue_id')} t_sec={t_s} outside [0, {vid_dur}]")
            host_shot = next(
                (sh["shot_id"] for sh in normalized_shots if sh["start_time"] <= t_s < sh["end_time"]),
                normalized_shots[-1]["shot_id"] if normalized_shots else None,
            )
            overlapping_words = [
                w["word"]
                for w in words
                if float(w["start_time"]) <= t_s <= float(w["end_time"])
            ]
            in_pause = len(overlapping_words) == 0
            if not in_pause and not c.get("allow_during_speech", False):
                warnings.append(
                    f"Cue {c.get('cue_id')} at {t_s:.2f}s overlaps spoken word(s) {overlapping_words} "
                    "(set allow_during_speech=true if intentional bed/riser/texture)."
                )
            audio_cues.append(
                {
                    "cue_id": str(c.get("cue_id") or c.get("id") or "SFX"),
                    "section": section,
                    "t_sec": t_s,
                    "frame": f_idx,
                    "shot_id": host_shot,
                    "gain": float(c.get("gain", 0.22)),
                    "pan": float(c.get("pan", 0.0)),
                    "asset": c.get("asset") or c.get("preset") or c.get("asset_id") or c.get("file"),
                    "impulse_group": c.get("impulse_group"),
                    "impulse_strength": float(c.get("impulse_strength", c.get("gain", 0.22))),
                    "in_speech_pause": in_pause,
                    "overlapping_words": overlapping_words,
                    "purpose": c.get("purpose", ""),
                }
            )

    # Attach hosted audio_cues into each shot's `sfx_cue` list when not manually specified
    for sh in normalized_shots:
        if not sh.get("sfx_cue"):
            sh["sfx_cue"] = [c["cue_id"] for c in audio_cues if c.get("shot_id") == sh["shot_id"]]

    # Collect silence drops
    silence_drops: list[dict[str, Any]] = []
    raw_drops = list(cue_sheet.get("silence_drops") or [])
    legacy_drop = (cue_sheet.get("mix_summary") or {}).get("intentional_silence_drop")
    if isinstance(legacy_drop, Mapping) and not raw_drops:
        raw_drops.append(legacy_drop)
    for dr in raw_drops:
        s0, s1 = float(dr["start_s"]), float(dr["end_s"])
        if s1 <= s0 or s0 < 0 or s1 > vid_dur + 0.05:
            errors.append(f"Silence drop [{s0}, {s1}] out of range [0, {vid_dur}]")
        silence_drops.append(
            {
                "start_s": s0,
                "end_s": s1,
                "start_frame": frame_at(s0, fps),
                "end_frame": frame_at(s1, fps),
                "ramp_out_ms": float(dr.get("ramp_out_ms", 120.0)),
                "ramp_in_ms": float(dr.get("ramp_in_ms", 180.0)),
                "reason": str(dr.get("reason", "")),
            }
        )

    short_qa = build_short_qa_shots(shots_manifest)

    timeline: dict[str, Any] = {
        "schema_version": TIMELINE_SCHEMA_VERSION,
        "content_id": content_id,
        "fps": fps,
        "rounding_policy": "Math.round(seconds * fps)",
        "width": int(shots_manifest.get("width") or 1080),
        "height": int(shots_manifest.get("height") or 1920),
        "narration_duration_seconds": round(narr_dur, 4),
        "audio_duration_seconds": round(audio_dur, 4),
        "duration_seconds": round(vid_dur, 4),
        "duration_frames": frame_at(vid_dur, fps),
        "sources": {
            "shots": "shots.json",
            "words": "subtitles/words.json",
            "audio_cue_sheet": "audio/audio_cue_sheet.json",
        },
        "validation": {
            "valid": len(errors) == 0,
            "error_count": len(errors),
            "warning_count": len(warnings),
            "errors": errors,
            "warnings": warnings,
            "zero_cumulative_drift_verified": len(shot_errs) == 0 and len(word_errs) == 0,
            "word_count": len(words),
            "needs_review_word_count": sum(1 for w in words if w.get("alignment_status") == "needs_review"),
            "shot_count": len(normalized_shots),
            "audio_cue_count": len(audio_cues),
            "cues_in_speech_pause": sum(1 for c in audio_cues if c["in_speech_pause"]),
        },
        "shots": normalized_shots,
        "audio_cues": audio_cues,
        "continuous_beds": list(cue_sheet.get("continuous_beds") or []),
        "silence_drops": silence_drops,
        "subtitle_position_overrides": subtitle_position_overrides,
        "subtitle_accent_overrides": subtitle_accent_overrides,
        "short_qa": short_qa,
    }

    if output_json_path is not None:
        op = Path(output_json_path)
        op.parent.mkdir(parents=True, exist_ok=True)
        op.write_text(json.dumps(timeline, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if short_qa_out_path is not None:
        qp = Path(short_qa_out_path)
        qp.parent.mkdir(parents=True, exist_ok=True)
        qp.write_text(json.dumps(short_qa, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return timeline


def export_timeline_ts(
    timeline: Mapping[str, Any],
    ts_out_path: str | Path,
    *,
    symbol_prefix: str = "EPISODE",
    import_path: str = "../../lib/timeline",
) -> Path:
    """Emit a typed TypeScript module so Remotion compositions read `timeline.json` cleanly at runtime."""
    prefix = re.sub(r"[^A-Za-z0-9_]", "_", symbol_prefix).upper() or "EPISODE"
    if prefix[0].isdigit():
        prefix = f"EP_{prefix}"
    payload = {
        "content_id": timeline["content_id"],
        "fps": timeline["fps"],
        "width": timeline["width"],
        "height": timeline["height"],
        "duration_seconds": timeline["duration_seconds"],
        "duration_frames": timeline["duration_frames"],
        "shots": timeline["shots"],
        "audio_cues": timeline["audio_cues"],
        "silence_drops": timeline["silence_drops"],
        "subtitle_position_overrides": timeline["subtitle_position_overrides"],
        "subtitle_accent_overrides": timeline["subtitle_accent_overrides"],
    }
    src = (
        f'import type {{ EpisodeTimelineData }} from "{import_path}";\n\n'
        f"export const {prefix}_TIMELINE: EpisodeTimelineData = "
        f"{json.dumps(payload, indent=2, ensure_ascii=False)};\n"
    )
    out = Path(ts_out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(src, encoding="utf-8")
    return out
