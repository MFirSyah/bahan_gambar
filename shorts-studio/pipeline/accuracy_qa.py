"""PHASE 2, 3E, 4, 5 & 6 — Content, Visual, Audio, Subtitle & Footage Accuracy QA Engine.

Core principle: final narration audio (`narration_raw.wav` + `words.json`) is the
single primary source of truth for all production elements (shots, motion events,
subtitles, SFX, BGM, and visual overlays).

All checks run 100% offline with zero network calls and zero GP consumption.
"""

from __future__ import annotations

import json
import math
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Mapping, Sequence

from tts.aligner import frame_at, validate_words_manifest

CANONICAL_SHOT_TYPES: frozenset[str] = frozenset(
    {
        "establishing_wide",
        "medium_character",
        "closeup_face",
        "extreme_closeup_object",
        "pov_character",
        "tracking_shot",
        "over_the_shoulder",
        "detail_insert",
        "low_angle",
        "high_angle",
        "top_down",
        "reveal_shot",
        "environmental_cinematic",
        "map_document",
        "action_shot",
    }
)

CANONICAL_CAMERA_MOVES: frozenset[str] = frozenset(
    {
        "fast_push_in",
        "rapid_dolly_in",
        "dolly_out_reveal",
        "whip_pan_left",
        "whip_pan_right",
        "fast_tracking",
        "tracking_left",
        "tracking_right",
        "dynamic_tilt_up",
        "dynamic_tilt_down",
        "controlled_orbit",
        "parallax_pass",
        "foreground_to_background",
        "rack_focus_shift",
        "speed_ramp_push",
        "match_cut_push",
        "slow_push_in",
        "macro_push_in",
        "tightening_push_in",
        "pull_out",
        "tilt_up",
        "drift",
        "suspense_hold",
        "locked",
    }
)

FOLKLORE_FRAMING_MARKERS: tuple[str, ...] = (
    "konon",
    "legenda",
    "cerita rakyat",
    "mitos",
    "tradisi",
    "menurut cerita",
    "diceritakan",
    "kisah turun",
    "folklore",
    "urban legend",
)

# Visual-narration domain consistency checks: if narration mentions key concrete nouns/actions,
# verify the shot metadata (visual_asset / label / character_action / environment_action / notes)
# does not show a direct contradiction.
VISUAL_NARRATION_KEYWORD_EXPECTATIONS: dict[str, tuple[str, ...]] = {
    "mercusuar": ("lighthouse", "mercusuar", "menara", "tower", "lantern", "fresnel", "cupola", "island", "map"),
    "lampu": ("lamp", "lampu", "beam", "fresnel", "lantern", "light", "blackout", "sorot", "gelap", "tower"),
    "kapal": ("ship", "kapal", "archtor", "hesperus", "bridge", "anjungan", "hull", "deck", "bow", "map", "route", "whistle", "peluit", "flare", "suar", "boat", "perahu"),
    "mendayung": ("row", "dayung", "boat", "perahu", "oar", "landing", "darat", "water", "wave"),
    "peluit": ("whistle", "peluit", "funnel", "cerobong", "bridge", "harvie", "steam", "uap"),
    "suar": ("flare", "suar", "rocket", "red", "merah", "sky", "langit"),
    "gerbang": ("gate", "gerbang", "iron", "besi", "padlock", "gembok", "compound", "wall"),
    "pintu": ("door", "pintu", "knob", "handle", "gagang", "kitchen", "dapur", "ajar", "celah"),
    "logbook": ("logbook", "buku", "catatan", "journal", "page", "halaman", "desk", "meja"),
    "tangga": ("stair", "tangga", "climb", "daki", "cliff", "tebing", "step", "boot"),
    "tebing": ("cliff", "tebing", "stair", "tangga", "rock", "batu", "climb", "daki", "island"),
    "bendera": ("flag", "bendera", "pole", "tiang", "halyard", "mast", "island", "binocular", "teropong"),
    "peti": ("crate", "peti", "box", "pasokan", "supply", "dock", "dermaga", "empty", "kosong"),
    "candi": ("candi", "temple", "shrine", "stone", "batu", "relief", "stupa", "courtyard", "kompleks"),
    "prasasti": ("prasasti", "inscription", "stone", "batu", "carved", "ukiran", "text", "aksara", "stele", "artifact"),
    "artefak": ("artefak", "artifact", "relic", "carved", "stone", "ceramic", "pottery", "bronze", "excavation", "museum"),
    "kerajaan": ("kerajaan", "kingdom", "palace", "kraton", "citadel", "temple", "candi", "throne", "ruler", "map"),
    "pelabuhan": ("pelabuhan", "harbor", "port", "dock", "dermaga", "ship", "kapal", "market", "pasar", "coast"),
    "pasar": ("pasar", "market", "stall", "kios", "merchant", "pedagang", "crowd", "village", "street"),
    "naskah": ("naskah", "manuscript", "scroll", "lontar", "book", "document", "archive", "arsip", "paper"),
    "benteng": ("benteng", "fort", "fortress", "citadel", "wall", "bastion", "stone", "gate"),
}


def _norm_token(word: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", str(word or "").lower())


# ---------------------------------------------------------------------------
# PHASE 2A — Narrative Accuracy Audit
# ---------------------------------------------------------------------------


def audit_narrative_accuracy(
    script_text: str,
    *,
    story_type: str,
    source_records: Sequence[Mapping[str, Any] | str] | None = None,
    visual_overlays: Sequence[str] | None = None,
    characters_expected: Sequence[str] | None = None,
) -> dict[str, Any]:
    """Audit script accuracy, provenance records (true_story), and framing (folklore/fiction)."""
    st = str(story_type or "fiction").strip().lower()
    text = str(script_text or "")
    low = text.lower()
    errors: list[str] = []
    warnings: list[str] = []

    if not text.strip():
        errors.append("Script text is empty.")

    sources = [s for s in (source_records or []) if s]
    has_markdown_sources = bool(re.search(r"##\s*sumber", low))
    source_count = len(sources) + (1 if has_markdown_sources and not sources else 0)

    if st in {"true_story", "forgotten_history", "history_revisited"}:
        if source_count == 0:
            errors.append(
                f"Historical/True Story ('{st}') requires verifiable source/reference records "
                "(or '## Sumber' archival section) for names, dates, artifacts, and events."
            )
        # Check for misleading claims of authentic original video footage
        if re.search(r"\b(rekaman asli|original footage|video asli kejadian)\b", low):
            errors.append(
                "Historical reconstruction must not be presented as authentic original footage."
            )
        # Cross-check years printed in Remotion visual overlays against script text
        script_years = set(re.findall(r"\b(\d{3,4})\b", text))
        for ov in visual_overlays or []:
            ov_years = set(re.findall(r"\b(1[0-9]\d{2}|20\d{2})\b", str(ov)))
            if script_years and ov_years and not ov_years.issubset(script_years):
                extra = sorted(ov_years - script_years)
                warnings.append(
                    f"Visual overlay {ov!r} contains year(s) {extra} not explicitly present in script ({sorted(script_years)})."
                )
        # History Revisited / recent-discovery date separation check
        if st == "history_revisited":
            claims_recent = bool(
                re.search(
                    r"\b(penemuan terbaru|temuan terbaru|temuan baru|riset terbaru|penelitian terbaru|baru ditemukan)\b",
                    low,
                )
            )
            has_date_distinction = bool(
                re.search(r"(tanggal peristiwa|tanggal penemuan|tanggal publikasi|tanggal penggalian|tahun publikasi|dipublikasikan)", low)
            ) or len(set(re.findall(r"\b(1[0-9]\d{2}|20\d{2})\b", text))) >= 2
            if claims_recent and not has_date_distinction:
                warnings.append(
                    "History Revisited mentions a recent discovery/study without explicitly distinguishing "
                    "historical event date vs discovery/excavation date vs research publication/news date."
                )
    elif st == "folklore":
        has_marker = any(m in low for m in FOLKLORE_FRAMING_MARKERS)
        if not has_marker:
            warnings.append(
                "Folklore script lacks explicit legend/oral-tradition framing marker (e.g. 'konon', 'legenda', 'tradisi')."
            )
        if re.search(r"\b(terbukti secara ilmiah|fakta sejarah resmi)\b", low):
            errors.append("Folklore content must not claim unverified legend as verified historical fact.")

    # Verify expected characters appear cleanly if supplied
    missing_chars = [c for c in (characters_expected or []) if str(c).lower() not in low]
    if missing_chars:
        warnings.append(f"Expected character(s) not referenced in script: {missing_chars}")

    return {
        "passed": len(errors) == 0,
        "story_type": st,
        "source_record_count": source_count,
        "errors": errors,
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# PHASE 2C — Narration Accuracy Audit (Audio + Alignment/ASR Verification)
# ---------------------------------------------------------------------------


def audit_narration_accuracy(
    source_transcript: str,
    words_manifest: Mapping[str, Any],
    *,
    min_match_ratio: float = 0.90,
) -> dict[str, Any]:
    """Compare final narration words alignment / offline ASR against source transcript."""
    errors: list[str] = []
    warnings: list[str] = []

    ref_tokens = [_norm_token(t) for t in re.sub(r"<[^>]+>", " ", source_transcript or "").split()]
    ref_tokens = [t for t in ref_tokens if t]
    words = list(words_manifest.get("words") or [])
    summary = dict(words_manifest.get("alignment_summary") or {})

    if not words:
        errors.append("words.json contains zero aligned words.")
        return {"passed": False, "errors": errors, "warnings": warnings, "match_ratio": 0.0}

    # Check completeness & unaligned words
    unaligned = list(summary.get("unaligned_reference_words") or [])
    if unaligned:
        warnings.append(
            f"{len(unaligned)} reference word(s) unaligned in offline ASR: "
            + ", ".join(str(u.get("word")) for u in unaligned[:8])
        )

    match_ratio = float(summary.get("match_ratio", len(words) / max(1, len(ref_tokens))))
    if match_ratio < min_match_ratio:
        errors.append(
            f"Narration transcript match_ratio={match_ratio:.3f} below threshold {min_match_ratio:.2f} "
            "(possible truncated/missing/mispronounced narration)."
        )

    # Detect accidental duplicated consecutive phrases (>= 4 words repeated back-to-back, e.g. bad chunk join)
    aligned_norm = [_norm_token(w.get("word", "")) for w in words]
    dup_phrases: list[str] = []
    win = 4
    for i in range(0, max(0, len(aligned_norm) - 2 * win + 1)):
        chunk_a = aligned_norm[i : i + win]
        chunk_b = aligned_norm[i + win : i + 2 * win]
        if chunk_a == chunk_b and any(chunk_a):
            dup_phrases.append(" ".join(chunk_a))
    if dup_phrases:
        errors.append(f"Duplicated consecutive narration phrase detected (possible chunk stitch bug): {dup_phrases[:3]}")

    # Check abnormal internal silence gaps (> 3.2 s) inside spoken narration
    long_gaps: list[dict[str, Any]] = []
    for a, b in zip(words, words[1:]):
        gap = float(b.get("start_time", b.get("start", 0.0))) - float(a.get("end_time", a.get("end", 0.0)))
        if gap > 3.2:
            long_gaps.append({"after_word": a.get("word"), "before_word": b.get("word"), "gap_s": round(gap, 2)})
    if long_gaps:
        warnings.append(f"Unusually long internal silence gap(s) > 3.2s detected: {long_gaps[:3]}")

    return {
        "passed": len(errors) == 0,
        "reference_word_count": len(ref_tokens),
        "aligned_word_count": len(words),
        "unaligned_count": len(unaligned),
        "match_ratio": round(match_ratio, 4),
        "needs_review_count": int(summary.get("needs_review_count", 0)),
        "duplicated_phrases": dup_phrases,
        "long_gaps": long_gaps,
        "errors": errors,
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# PHASE 2D — Subtitle Sync Accuracy Audit (<= 3 frames / 100 ms target)
# ---------------------------------------------------------------------------


def audit_subtitle_sync(
    words_manifest: Mapping[str, Any],
    *,
    fps: int = 30,
    max_delta_frames: int = 3,
    expected_audio_sha256: str | None = None,
    subtitle_audit: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Validate word-level subtitle sync against final audio truth (<= 3 frames tolerance)."""
    errors: list[str] = []
    warnings: list[str] = []

    base_errs = validate_words_manifest(words_manifest)
    errors.extend(base_errs)

    if expected_audio_sha256:
        actual_sha = str(words_manifest.get("audio_sha256") or "")
        if actual_sha != expected_audio_sha256:
            errors.append(
                f"Stale words.json detected: audio_sha256={actual_sha[:12]} != current narration {expected_audio_sha256[:12]}. "
                "Regenerate words.json after changing voice-over."
            )

    summary = dict(words_manifest.get("alignment_summary") or {})
    if summary.get("fake_timestamps_generated") is True:
        errors.append("Subtitle timestamps were fabricated/estimated instead of aligned to final TTS audio.")

    words = list(words_manifest.get("words") or [])
    drift_violations: list[dict[str, Any]] = []
    for w in words:
        st = float(w.get("start_time", w.get("start", 0.0)))
        et = float(w.get("end_time", w.get("end", st)))
        sf = int(w.get("start_frame", frame_at(st, fps)))
        ef = int(w.get("end_frame", frame_at(et, fps)))
        delta_s = abs(sf - frame_at(st, fps))
        delta_e = abs(ef - frame_at(et, fps))
        if delta_s > max_delta_frames or delta_e > max_delta_frames:
            drift_violations.append(
                {"index": w.get("index"), "word": w.get("word"), "delta_start_frames": delta_s, "delta_end_frames": delta_e}
            )
        # Also verify explicit word_delta_frames if present from ASR cross-check
        wd = w.get("sync_delta_frames")
        if isinstance(wd, (int, float)) and abs(wd) > max_delta_frames and not w.get("intentional_timing_offset"):
            drift_violations.append({"index": w.get("index"), "word": w.get("word"), "sync_delta_frames": wd})

    if drift_violations:
        errors.append(
            f"{len(drift_violations)} subtitle word(s) exceed {max_delta_frames}-frame ({round(max_delta_frames * 1000 / fps)} ms) sync tolerance."
        )

    if subtitle_audit is not None:
        if subtitle_audit.get("background_mode") != "none":
            errors.append(f"No-box subtitle rule violated: background_mode={subtitle_audit.get('background_mode')!r}")
        if int(subtitle_audit.get("safe_zone_clip_errors") or 0) > 0:
            errors.append(f"Subtitle safe-zone clipping errors: {subtitle_audit.get('safe_zone_clip_errors')}")
        if subtitle_audit.get("passed") is False:
            errors.append("subtitle_audit.json reported passed=false.")

    return {
        "passed": len(errors) == 0,
        "fps": fps,
        "max_delta_frames": max_delta_frames,
        "word_count": len(words),
        "drift_violations": drift_violations[:10],
        "errors": errors,
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# PHASE 2B, 2E & PHASE 4 — Footage Density, Variety & Audio-Visual Sync QA
# ---------------------------------------------------------------------------


def audit_footage_and_sync(
    timeline: Mapping[str, Any],
    words_manifest: Mapping[str, Any] | None = None,
    *,
    target_min_shots_full_short: int = 25,
    target_max_shots_full_short: int = 35,
    max_static_shot_s: float = 4.0,
    max_motion_sync_delta_frames: int = 3,
    enforce_full_short_density: bool = True,
) -> dict[str, Any]:
    """Audit shot density, visual variety, camera motion params, animation, and <=3-frame AV sync."""
    errors: list[str] = []
    warnings: list[str] = []

    fps = int(timeline.get("fps") or 30)
    dur_s = float(timeline.get("duration_seconds") or 0.0)
    shots = list(timeline.get("shots") or [])
    cues = list(timeline.get("audio_cues") or [])
    words = list((words_manifest or {}).get("words") or [])

    if not shots:
        return {"passed": False, "errors": ["Timeline has 0 shots."], "warnings": []}

    shot_durs = [round(float(s["end_time"]) - float(s["start_time"]), 3) for s in shots]
    avg_dur = round(sum(shot_durs) / len(shot_durs), 2)
    max_dur = max(shot_durs)

    # 1. Shot density gate (for 55–90 s full Shorts: 25–35 shots; scaled proportionally for short test clips)
    if enforce_full_short_density and dur_s >= 55.0:
        if len(shots) < target_min_shots_full_short:
            errors.append(
                f"Shot density too low for {dur_s:.1f}s Short: {len(shots)} shots "
                f"(target {target_min_shots_full_short}–{target_max_shots_full_short} distinct shots)."
            )
        elif len(shots) > target_max_shots_full_short + 10:
            warnings.append(f"Very high shot count ({len(shots)}) for {dur_s:.1f}s; check visual readability.")

    # 2. Check static-shot cap (> 4.0 s without intentional_stillness)
    overlong_shots: list[str] = []
    for s, sd in zip(shots, shot_durs):
        if sd > max_static_shot_s + 0.05 and not s.get("intentional_stillness") and not s.get("dramatic_hold_reason"):
            overlong_shots.append(f"{s['shot_id']} ({sd:.2f}s)")
    if overlong_shots:
        errors.append(
            f"Shot(s) exceed {max_static_shot_s:.1f}s cap without intentional dramatic hold: {', '.join(overlong_shots[:6])}"
        )

    # 3. Variety & anti-repetition check
    distinct_assets: set[str] = set()
    distinct_types: set[str] = set()
    distinct_cameras: set[str] = set()
    consecutive_dups: list[str] = []
    missing_anchors: list[str] = []
    missing_motion_actions: list[str] = []
    visual_mismatches: list[str] = []
    motion_event_sync_errors: list[str] = []
    motion_event_count = 0

    prev_sig: tuple[str, str] | None = None
    run_dup = 1

    for s in shots:
        sid = str(s.get("shot_id") or "")
        st_t = float(s.get("start_time", 0.0))
        et_t = float(s.get("end_time", 0.0))
        asset = str(s.get("visual_asset") or s.get("label") or "").strip()
        stype = str(s.get("shot_type") or "").strip()
        cam_raw = s.get("camera_motion")
        cam_move = (
            str(cam_raw.get("move") or s.get("camera_move") or "")
            if isinstance(cam_raw, Mapping)
            else str(cam_raw or s.get("camera_move") or "")
        ).strip()

        if asset:
            distinct_assets.add(asset)
        if stype:
            distinct_types.add(stype)
        if cam_move:
            distinct_cameras.add(cam_move)

        sig = (asset.lower(), stype.lower())
        if prev_sig is not None and sig == prev_sig and asset:
            run_dup += 1
            if run_dup >= 2:
                consecutive_dups.append(f"{sid} repeats {sig}")
        else:
            run_dup = 1
        prev_sig = sig

        # Every shot must have narration_anchor unless establishing or intentional_stillness
        anchor = s.get("narration_anchor")
        is_exempt = bool(s.get("intentional_stillness")) or stype in {"establishing_wide", "environmental_cinematic"}
        if not anchor and not is_exempt:
            missing_anchors.append(sid)

        # Meaningful visual action (character_action OR environment_action) + camera params
        char_act = str(s.get("character_action") or "").strip()
        env_act = str(s.get("environment_action") or "").strip()
        if not char_act and not env_act and not s.get("intentional_stillness"):
            missing_motion_actions.append(sid)

        # Verify motion_events timestamp & <= 3-frame sync against trigger_word in words.json
        for ev in s.get("motion_events") or []:
            motion_event_count += 1
            ev_t = float(ev.get("t_sec", -1.0))
            ev_f = int(ev.get("frame", frame_at(ev_t, fps)))
            if ev_t < st_t - 0.15 or ev_t > et_t + 0.15:
                motion_event_sync_errors.append(
                    f"{sid}/{ev.get('event_id')}: t_sec={ev_t:.2f}s outside shot [{st_t:.2f}, {et_t:.2f}]"
                )
            if abs(ev_f - frame_at(ev_t, fps)) > 1:
                motion_event_sync_errors.append(
                    f"{sid}/{ev.get('event_id')}: frame={ev_f} != frameAt({ev_t})={frame_at(ev_t, fps)}"
                )
            trig = _norm_token(str(ev.get("trigger_word") or ""))
            if trig and words and not ev.get("intentional_anticipation"):
                candidates = [
                    w
                    for w in words
                    if _norm_token(w.get("word", "")) == trig
                    and float(w.get("start_time", 0.0)) >= st_t - 0.8
                    and float(w.get("start_time", 0.0)) <= et_t + 0.8
                ]
                if candidates:
                    best_dt = min(
                        min(
                            abs(ev_t - float(w.get("start_time", 0.0))),
                            abs(ev_t - float(w.get("end_time", 0.0))),
                        )
                        for w in candidates
                    )
                    best_df = round(best_dt * fps, 2)
                    if best_df > max_motion_sync_delta_frames:
                        motion_event_sync_errors.append(
                            f"{sid}/{ev.get('event_id')}: trigger '{trig}' delta={best_df}f > {max_motion_sync_delta_frames}f"
                        )

        # Visual-narration domain consistency audit
        anchor_text = (
            str(anchor.get("text") if isinstance(anchor, Mapping) else anchor or "")
            + " "
            + str(s.get("subtitle_anchor") or "")
        ).lower()
        visual_blob = " ".join(
            [asset, stype, str(s.get("label") or ""), char_act, env_act, str(s.get("notes") or "")]
        ).lower()
        if anchor_text.strip() and visual_blob.strip():
            for kw, expected_tokens in VISUAL_NARRATION_KEYWORD_EXPECTATIONS.items():
                if re.search(rf"\b{re.escape(kw)}\b", anchor_text):
                    if not any(tok in visual_blob for tok in expected_tokens):
                        visual_mismatches.append(
                            f"{sid}: narration mentions '{kw}' but visual metadata ({asset!r}) has no matching visual cue"
                        )

    if consecutive_dups:
        errors.append(f"Repeated consecutive identical shot compositions: {consecutive_dups[:5]}")
    if missing_anchors:
        errors.append(f"Shot(s) missing narration_anchor: {missing_anchors[:8]}")
    if missing_motion_actions:
        errors.append(f"Shot(s) missing character_action/environment_action (static zoom risk): {missing_motion_actions[:8]}")
    if motion_event_sync_errors:
        errors.append("Motion event sync error(s): " + "; ".join(motion_event_sync_errors[:5]))
    if visual_mismatches:
        warnings.extend(visual_mismatches[:8])

    if dur_s >= 55.0 and len(distinct_types) < 6:
        errors.append(f"Insufficient shot-type variety: only {len(distinct_types)} distinct shot_types (minimum 6 for full Short).")
    if dur_s >= 55.0 and len(distinct_cameras) < 5:
        errors.append(f"Insufficient camera-motion variety: only {len(distinct_cameras)} distinct moves (minimum 5 for full Short).")

    # Verify SFX cues align cleanly with shots (within video bounds & valid frames)
    sfx_sync_errors: list[str] = []
    for c in cues:
        t_s = float(c.get("t_sec", -1.0))
        cf = int(c.get("frame", frame_at(t_s, fps)))
        if abs(cf - frame_at(t_s, fps)) > 1:
            sfx_sync_errors.append(f"{c.get('cue_id')}: frame drift {cf} vs {frame_at(t_s, fps)}")
        if t_s < 0 or t_s > dur_s + 0.05:
            sfx_sync_errors.append(f"{c.get('cue_id')}: t_sec={t_s} outside [0, {dur_s}]")
    if sfx_sync_errors:
        errors.extend(sfx_sync_errors[:5])

    return {
        "passed": len(errors) == 0,
        "duration_seconds": dur_s,
        "shot_count": len(shots),
        "avg_shot_duration_s": avg_dur,
        "max_shot_duration_s": max_dur,
        "distinct_visual_assets": len(distinct_assets),
        "distinct_shot_types": len(distinct_types),
        "shot_types_used": sorted(distinct_types),
        "distinct_camera_moves": len(distinct_cameras),
        "camera_moves_used": sorted(distinct_cameras),
        "motion_event_count": motion_event_count,
        "visual_narration_mismatches": visual_mismatches,
        "errors": errors,
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# PHASE 3E & PHASE 6E — Audio & BGM Quality Gate
# ---------------------------------------------------------------------------


def audit_audio_quality_gate(
    mix_report: Mapping[str, Any],
    *,
    require_bgm: bool = True,
    target_lufs_min: float = -16.5,
    target_lufs_max: float = -13.5,
    max_true_peak_dbtp: float = -0.85,
    manual_listening_verified: bool = False,
) -> dict[str, Any]:
    """Enforce Phase 3E / Phase 6E Audio & BGM Quality Gate.

    Never claims `AUDIO_QA_PASSED` without explicit `manual_listening_verified=True`;
    defaults to `MANUAL_AUDIO_REVIEW_REQUIRED` when technical checks pass.
    """
    errors: list[str] = []
    warnings: list[str] = []

    ms = dict(mix_report.get("mix_summary") or {})
    bgm_diag = dict(mix_report.get("bgm_diagnosis") or {})

    final_lufs = ms.get("final_mix_lufs")
    final_tp = ms.get("final_mix_true_peak_dbtp")

    if final_lufs is None:
        errors.append("Missing final_mix_lufs in audio_mix_report.json.")
    else:
        fl = float(final_lufs)
        if fl < target_lufs_min or fl > target_lufs_max:
            errors.append(
                f"Final mix loudness {fl:.2f} LUFS outside acceptable range [{target_lufs_min}, {target_lufs_max}] LUFS "
                "(target -14 to -16 LUFS)."
            )
        elif fl < -16.0 or fl > -14.0:
            warnings.append(f"Final mix loudness {fl:.2f} LUFS slightly outside ideal [-16.0, -14.0] LUFS window.")

    if final_tp is None:
        errors.append("Missing final_mix_true_peak_dbtp in audio_mix_report.json.")
    elif float(final_tp) > max_true_peak_dbtp:
        errors.append(f"Final true peak {float(final_tp):.2f} dBTP exceeds ceiling ({max_true_peak_dbtp} dBTP; clipping risk).")

    bgm_status = str(bgm_diag.get("status") or ms.get("bgm_diagnosis_status") or "UNKNOWN")
    if require_bgm:
        if bgm_status != "BGM_OK":
            errors.append(
                f"BGM Quality Gate failed: status={bgm_status} ({'; '.join(bgm_diag.get('issues') or ['no details'])})"
            )
        elif bgm_diag.get("passed") is False:
            errors.append(
                f"BGM Quality Gate failed: {'; '.join(bgm_diag.get('issues') or ['BGM out of balance'])}"
            )

    technical_passed = len(errors) == 0
    if not technical_passed:
        status = "AUDIO_QA_FAILED"
    elif manual_listening_verified:
        status = "AUDIO_QA_PASSED"
    else:
        status = "MANUAL_AUDIO_REVIEW_REQUIRED"

    return {
        "technical_passed": technical_passed,
        "audio_qa_status": status,
        "manual_audio_review_required": not manual_listening_verified,
        "bgm_diagnosis_status": bgm_status,
        "final_mix_lufs": final_lufs,
        "final_mix_true_peak_dbtp": final_tp,
        "errors": errors,
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# PHASE 6D — Per-Shot Contact Sheet Generator (FFmpeg, lossless PNG)
# ---------------------------------------------------------------------------


def generate_per_shot_contact_sheet(
    mp4_path: str | Path,
    shots_manifest: Mapping[str, Any],
    output_png_path: str | Path,
    *,
    thumb_width: int = 216,
    thumb_height: int = 384,
    cols: int = 6,
    samples_per_shot: int = 1,
) -> dict[str, Any]:
    """Extract lossless PNG frames at every shot (and optional midpoint) and tile into a contact sheet."""
    mp4 = Path(mp4_path).resolve()
    out_png = Path(output_png_path).resolve()
    out_png.parent.mkdir(parents=True, exist_ok=True)
    shots = list(shots_manifest.get("shots") or [])
    if not mp4.is_file() or not shots:
        raise ValueError(f"Cannot build contact sheet: mp4={mp4} exists={mp4.is_file()}, shots={len(shots)}")

    frame_map: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="shot_sheet_") as tmpd:
        tdir = Path(tmpd)
        seq = 0
        for s in shots:
            st = float(s["start_time"])
            et = float(s["end_time"])
            dur = max(0.05, et - st)
            ts = [st + min(0.35, dur * 0.45)] if samples_per_shot <= 1 else [
                st + min(0.25, dur * 0.2),
                st + dur * 0.6,
            ]
            for idx_s, t in enumerate(ts):
                seq += 1
                fp = tdir / f"f_{seq:03d}.png"
                subprocess.run(
                    [
                        "ffmpeg",
                        "-y",
                        "-hide_banner",
                        "-loglevel",
                        "error",
                        "-ss",
                        f"{t:.3f}",
                        "-i",
                        str(mp4),
                        "-frames:v",
                        "1",
                        "-vf",
                        f"scale={thumb_width}:{thumb_height}",
                        str(fp),
                    ],
                    check=True,
                )
                frame_map.append(
                    {
                        "tile_index": seq,
                        "shot_id": s.get("shot_id"),
                        "sample": "mid" if (samples_per_shot <= 1 or idx_s == 1) else "in",
                        "t_sec": round(t, 2),
                        "duration_s": round(dur, 2),
                        "shot_type": s.get("shot_type"),
                        "camera_move": s.get("camera_move"),
                        "label": s.get("label"),
                    }
                )
        rows = max(1, math.ceil(seq / float(cols)))
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-framerate",
                "1",
                "-i",
                str(tdir / "f_%03d.png"),
                "-vf",
                f"tile={cols}x{rows}:padding=6:margin=8:color=0x10141C",
                "-frames:v",
                "1",
                str(out_png),
            ],
            check=True,
        )

    return {
        "contact_sheet_path": str(out_png).replace("\\", "/"),
        "shot_count": len(shots),
        "tile_count": len(frame_map),
        "grid": f"{cols}x{max(1, math.ceil(len(frame_map) / float(cols)))}",
        "tiles": frame_map,
    }
