"""Voice B — Cinematic Mystery Narrator project-based audio requirement planner.

Builds `audio_requirements.json` from scene specifications:
- Matches ONLY `approved` assets in the local reusable library.
- Prioritizes reusing existing approved assets over requesting new downloads.
- Never forces BGM or SFX onto every scene; supports explicit intentional silence.
- Suggests search keywords and official whitelisted source URLs for manual browser
  download when an asset is missing. NEVER downloads or scrapes automatically.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from .models import (
    ALLOWED_INTENSITIES,
    AUDIO_DIRECTION_NAME,
    DEFAULT_NARRATOR_VOICE,
    PHASE3D_TO_VOICE_B_BEAT,
    TARGET_NEW_ASSETS_PER_PROJECT_GUIDELINE,
    VOICE_B_BEATS,
    WHITELISTED_SOURCES,
    AudioLibraryError,
    atomic_write_json,
    normalize_tag_list,
    utc_now_iso,
)
from .registry import AudioLibraryManager

ROLE_TO_ASSET_TYPE = {
    "BGM": "bgm",
    "SFX": "sound_effect",
    "AMBIENCE": "ambience",
    "FOLEY": "foley",
}

VOICE_B_BEAT_DEFAULTS: dict[str, dict[str, Any]] = {
    "hook": {
        "default_mood": ["intriguing", "mysterious"],
        "default_intensity": "medium",
        "default_function": ["attention_hook", "atmosphere_setup"],
        "guidance": "Menarik perhatian, terasa mendesak, penuh rasa penasaran, tegas dan jelas; hindari musik ramai yang menutupi kalimat pembuka Charon.",
    },
    "mystery": {
        "default_mood": ["mysterious", "curious", "ominous"],
        "default_intensity": "low",
        "default_function": ["investigation_bed", "atmosphere_setup"],
        "guidance": "Terkendali, penuh rasa ingin tahu; beri ruang lebar bagi detail penting dan artikulasi narator.",
    },
    "escalation": {
        "default_mood": ["tense", "ominous", "uneasy"],
        "default_intensity": "high",
        "default_function": ["tension_building", "rising_pressure"],
        "guidance": "Intensitas meningkat bertahap; bangun lapisan audio secara selektif tanpa menumpuk terlalu banyak SFX bersamaan.",
    },
    "climax": {
        "default_mood": ["dramatic", "intense", "suspenseful"],
        "default_intensity": "high",
        "default_function": ["climax_accent", "dramatic_emphasis"],
        "guidance": "Tegas dan dramatis namun tetap natural; fokus pada satu momen puncak yang jelas.",
    },
    "reveal_payoff": {
        "default_mood": ["eerie", "ominous", "chilling"],
        "default_intensity": "low",
        "default_function": ["reveal_support", "aftermath_space"],
        "guidance": "Lebih terkendali dan misterius; pertimbangkan audio drop atau keheningan singkat tepat sebelum reveal agar twist membekas.",
    },
}

# Small Indonesian -> English keyword helper for better manual search queries on English audio sites
_ID_TO_EN_KEYWORDS = {
    "langkah": "footsteps",
    "kaki": "footsteps",
    "lorong": "hallway corridor",
    "bangunan": "building",
    "kosong": "empty abandoned",
    "tua": "old",
    "pintu": "door",
    "kayu": "wooden",
    "berderit": "creak",
    "decit": "creak",
    "ketukan": "knocking",
    "jam": "clock",
    "detak": "ticking",
    "angin": "wind",
    "hujan": "rain",
    "malam": "night",
    "guntur": "thunder",
    "petir": "thunder",
    "kunci": "keys lock",
    "kaca": "glass",
    "pecah": "shatter break",
    "logam": "metallic",
    "dentuman": "cinematic impact boom",
    "bisikan": "eerie whisper",
    "jantung": "heartbeat",
    "sunyi": "quiet room tone",
    "ruangan": "room ambience",
    "hutan": "forest night",
    "statis": "radio static",
    "listrik": "electric hum flicker",
    "tegang": "suspense tension",
    "misteri": "dark mystery ambient",
    "horor": "horror drone eerie",
    "tangga": "stairs",
    "telepon": "phone vibration",
}


def _normalize_beat(raw: str | None) -> str:
    val = (raw or "mystery").strip().lower().replace("-", "_").replace(" ", "_").replace("/", "_")
    if val in VOICE_B_BEATS:
        return val
    if val in PHASE3D_TO_VOICE_B_BEAT:
        return PHASE3D_TO_VOICE_B_BEAT[val]
    if val in ("reveal", "payoff"):
        return "reveal_payoff"
    raise AudioLibraryError(
        f"Unknown Voice B emotional_beat {raw!r}. Allowed: {', '.join(VOICE_B_BEATS)}."
    )


def _recommended_sources_for_role(role: str, description: str) -> list[dict[str, str]]:
    desc_l = description.lower()
    if role == "BGM":
        return [
            {
                "source": "ZapSplat",
                "priority": "primary",
                "official_url": WHITELISTED_SOURCES["zapsplat"]["official_url"],
                "license_url": WHITELISTED_SOURCES["zapsplat"]["license_url"],
                "note": "Prioritized for suspense music / dark ambient underscore (Basic tier requires ZapSplat attribution).",
            },
            {
                "source": "BigSoundBank",
                "priority": "secondary_atmospheric_bed",
                "official_url": WHITELISTED_SOURCES["bigsoundbank"]["official_url"],
                "license_url": WHITELISTED_SOURCES["bigsoundbank"]["license_url"],
                "note": "Check for tonal ambient beds marked 'Free and Royalty Free' (CC0 1.0).",
            },
        ]
    if role == "AMBIENCE":
        return [
            {
                "source": "BigSoundBank",
                "priority": "primary",
                "official_url": WHITELISTED_SOURCES["bigsoundbank"]["official_url"],
                "license_url": WHITELISTED_SOURCES["bigsoundbank"]["license_url"],
                "note": "Prioritized for ambience, room tone, nature, and field recordings marked 'Free and Royalty Free' (CC0 1.0).",
            },
            {
                "source": "ZapSplat",
                "priority": "secondary",
                "official_url": WHITELISTED_SOURCES["zapsplat"]["official_url"],
                "license_url": WHITELISTED_SOURCES["zapsplat"]["license_url"],
                "note": "Additional dark atmospheres & environmental beds (record license tier & attribution).",
            },
            {
                "source": "Sonniss",
                "priority": "tertiary",
                "official_url": WHITELISTED_SOURCES["sonniss"]["official_url"],
                "license_url": WHITELISTED_SOURCES["sonniss"]["license_url"],
                "note": "High-resolution environmental effects from manually downloaded GDC bundles (verify license version for download date).",
            },
        ]
    # SFX / FOLEY
    is_field_nature = any(k in desc_l for k in ("rain", "hujan", "wind", "angin", "thunder", "guntur", "forest", "hutan", "crickets"))
    order = ["bigsoundbank", "sonniss", "zapsplat"] if is_field_nature else ["sonniss", "zapsplat", "bigsoundbank"]
    notes = {
        "sonniss": "Prioritized for cinematic impacts, horror effects, foley, doors, footsteps, mechanical sounds, hits, and transitions.",
        "zapsplat": "Strong for additional horror SFX and risers (Basic tier requires ZapSplat attribution; format is MP3).",
        "bigsoundbank": "Ideal for natural/realistic foley and environmental recordings marked 'Free and Royalty Free' (CC0 1.0).",
    }
    return [
        {
            "source": WHITELISTED_SOURCES[k]["display_name"],
            "priority": ["primary", "secondary", "tertiary"][idx],
            "official_url": WHITELISTED_SOURCES[k]["official_url"],
            "license_url": WHITELISTED_SOURCES[k]["license_url"],
            "note": notes[k],
        }
        for idx, k in enumerate(order)
    ]


def _suggest_search_keywords(
    role: str,
    description: str,
    mood: list[str],
    atmosphere: list[str],
    scene_context: list[str],
) -> list[str]:
    tokens = re.findall(r"[a-zA-Z0-9]+", description.lower())
    translated: list[str] = []
    for tok in tokens:
        if tok in _ID_TO_EN_KEYWORDS:
            translated.append(_ID_TO_EN_KEYWORDS[tok])
        elif len(tok) >= 4 and tok.isascii():
            # Keep likely English nouns/adjectives while skipping very common Indonesian glue words
            if tok not in {"yang", "dengan", "untuk", "pada", "dari", "dalam", "saat", "secara", "perlahan", "halus", "ketika", "sebelum", "sesudah", "suara", "efek", "musik", "adegan"}:
                translated.append(tok)

    keywords: list[str] = []
    if translated:
        keywords.append(" ".join(dict.fromkeys(" ".join(translated).split()))[:60])
    if scene_context:
        keywords.append(" ".join(s.replace("_", " ") for s in scene_context[:2]))
    if role == "BGM":
        m_part = " ".join(mood[:2]) if mood else "dark mystery"
        keywords.append(f"{m_part} cinematic suspense ambient underscore")
    elif role == "AMBIENCE":
        a_part = " ".join(a.replace("_", " ") for a in atmosphere[:2]) if atmosphere else "dark room"
        keywords.append(f"{a_part} ambience loop")
    else:
        lead = translated[0] if translated else role.lower()
        m0 = mood[0] if mood else "eerie"
        keywords.append(f"{m0} {lead} sound effect")

    deduped: list[str] = []
    for kw in keywords:
        clean = re.sub(r"\s+", " ", kw).strip()
        if clean and clean not in deduped:
            deduped.append(clean)
    return deduped[:4]


def _score_approved_candidate(
    asset: dict[str, Any],
    *,
    mood: set[str],
    intensity: str,
    atmosphere: set[str],
    cinematic_function: set[str],
    scene_context: set[str],
    sound_character: set[str],
    beat: str,
    estimated_duration: float,
    description: str,
) -> float:
    score = 0.0
    a_mood = set(asset.get("mood") or [])
    a_atmo = set(asset.get("atmosphere") or [])
    a_func = set(asset.get("cinematic_function") or [])
    a_ctx = set(asset.get("scene_context") or [])
    a_char = set(asset.get("sound_character") or [])
    a_beats = set(asset.get("voice_b_beats") or [])

    score += 3.0 * len(mood.intersection(a_mood))
    score += 3.0 * len(atmosphere.intersection(a_atmo))
    score += 2.5 * len(cinematic_function.intersection(a_func))
    score += 4.0 * len(scene_context.intersection(a_ctx))
    score += 2.0 * len(sound_character.intersection(a_char))
    if beat in a_beats:
        score += 2.0
    if intensity != "unknown" and str(asset.get("intensity") or "").lower() == intensity:
        score += 2.0

    # Text overlap on description (including Indonesian -> English translations) vs title/description/tags
    raw_desc_words = set(re.findall(r"[a-z0-9]{3,}", description.lower()))
    expanded_desc_words = set(raw_desc_words)
    for w in raw_desc_words:
        if w in _ID_TO_EN_KEYWORDS:
            expanded_desc_words.update(_ID_TO_EN_KEYWORDS[w].split())
    hay_words = set(
        re.findall(
            r"[a-z0-9]{3,}",
            " ".join([
                str(asset.get("title") or ""),
                str(asset.get("description") or ""),
                " ".join(asset.get("tags") or []),
            ]).lower(),
        )
    )
    text_hits = len(expanded_desc_words.intersection(hay_words))
    score += 1.5 * text_hits

    # For specific spot SFX/FOLEY, require at least one concrete semantic anchor so unrelated
    # cues do not accidentally match solely on generic beat-default mood (e.g. 'ominous').
    if asset.get("asset_type") in ("sound_effect", "foley"):
        concrete_hits = (
            len(scene_context.intersection(a_ctx))
            + len(atmosphere.intersection(a_atmo))
            + len(sound_character.intersection(a_char))
            + text_hits
        )
        if concrete_hits == 0:
            return 0.0

    # Duration suitability bonus (avoid far too short clips for long beds)
    dur = float(asset.get("duration_seconds") or 0.0)
    if estimated_duration > 0 and dur > 0:
        if dur >= estimated_duration * 0.8:
            score += 1.0
        elif asset.get("asset_type") in ("bgm", "ambience") and dur < estimated_duration * 0.4:
            score -= 1.0

    # Mild preference for verified non-registered Content ID status when otherwise tied
    if asset.get("content_id_status") == "not_registered_confirmed":
        score += 0.3
    return round(score, 3)


def build_audio_requirement_manifest(
    manager: AudioLibraryManager,
    *,
    project_id: str,
    scenes: list[dict[str, Any]],
    niche: str = "",
    min_match_score: float = 3.0,
    target_new_assets_guideline: int = TARGET_NEW_ASSETS_PER_PROJECT_GUIDELINE,
    output_path: Path | str | None = None,
) -> dict[str, Any]:
    """Generate a Voice B project audio requirement manifest matched against APPROVED assets only.

    Each item in `scenes` may specify:
    - `scene_id` (e.g. "SCENE-001")
    - `emotional_beat` ("hook" | "mystery" | "escalation" | "climax" | "reveal_payoff")
    - `start_ms`, `end_ms` (or `estimated_duration_seconds`)
    - `mood`, `intensity`, `atmosphere`, `scene_context`, `sound_character`, `cinematic_function`
    - `needs`: optional explicit list of dicts `{audio_role, description, priority, narrative_reason, ...}`
      OR boolean flags `needs_bgm` (default False), `needs_sfx` (default False),
      `needs_ambience` (default False), `needs_foley` (default False), `needs_silence` (default False).
      NOTE: BGM and SFX are NEVER forced onto a scene when omitted/False!
    """
    if not project_id or not project_id.strip():
        raise AudioLibraryError("project_id is required.")

    requirements: list[dict[str, Any]] = []
    reused_ids: list[str] = []
    fulfilled_count = 0
    manual_needed_count = 0
    silence_count = 0
    req_counter = 0

    for scene in scenes:
        scene_id = str(scene.get("scene_id") or f"SCENE-{len(requirements) + 1:03d}").strip()
        beat = _normalize_beat(scene.get("emotional_beat") or scene.get("beat"))
        beat_defaults = VOICE_B_BEAT_DEFAULTS[beat]

        start_ms = int(scene.get("start_ms") or 0)
        end_ms = int(scene.get("end_ms") or start_ms)
        default_dur = float(
            scene.get("estimated_duration_seconds")
            if scene.get("estimated_duration_seconds") is not None
            else max(0.0, (end_ms - start_ms) / 1000.0)
        )

        base_mood = normalize_tag_list(scene.get("mood")) or list(beat_defaults["default_mood"])
        base_intensity = str(scene.get("intensity") or beat_defaults["default_intensity"]).strip().lower()
        if base_intensity not in ALLOWED_INTENSITIES:
            base_intensity = "unknown"
        base_atmo = normalize_tag_list(scene.get("atmosphere"))
        base_func = normalize_tag_list(scene.get("cinematic_function")) or list(beat_defaults["default_function"])
        base_ctx = normalize_tag_list(scene.get("scene_context"))
        base_char = normalize_tag_list(scene.get("sound_character"))

        raw_needs: list[dict[str, Any]] = []
        if isinstance(scene.get("needs"), list):
            raw_needs.extend(scene["needs"])
        else:
            if scene.get("needs_bgm") is True:
                raw_needs.append({
                    "audio_role": "BGM",
                    "description": scene.get("bgm_description") or f"Cinematic mystery BGM for {beat}",
                    "narrative_reason": scene.get("bgm_reason") or beat_defaults["guidance"],
                    "priority": scene.get("bgm_priority") or "high",
                })
            if scene.get("needs_ambience") is True:
                raw_needs.append({
                    "audio_role": "AMBIENCE",
                    "description": scene.get("ambience_description") or f"Low-level ambience for {scene_id}",
                    "narrative_reason": scene.get("ambience_reason") or "Establishes physical space under Charon narration.",
                    "priority": scene.get("ambience_priority") or "medium",
                })
            if scene.get("needs_sfx") is True:
                raw_needs.append({
                    "audio_role": "SFX",
                    "description": scene.get("sfx_description") or scene.get("visual_action") or f"Contextual SFX for {scene_id}",
                    "narrative_reason": scene.get("sfx_reason") or "Supports visual action or story clue.",
                    "priority": scene.get("sfx_priority") or "medium",
                })
            if scene.get("needs_foley") is True:
                raw_needs.append({
                    "audio_role": "FOLEY",
                    "description": scene.get("foley_description") or f"Foley detail for {scene_id}",
                    "narrative_reason": scene.get("foley_reason") or "Adds tactile realism to character/object movement.",
                    "priority": scene.get("foley_priority") or "low",
                })
            if scene.get("needs_silence") is True:
                raw_needs.append({
                    "audio_role": "SILENCE",
                    "description": scene.get("silence_description") or "Intentional audio drop / strategic silence before reveal (voice remains unmuted).",
                    "narrative_reason": scene.get("silence_reason") or "Heightens anticipation before key narration line.",
                    "priority": "high",
                })

        # Note: if raw_needs is empty, this scene is intentionally narration-only (or carries previous bed).
        for need in raw_needs:
            req_counter += 1
            req_id = f"REQ-{req_counter:03d}"
            role = str(need.get("audio_role") or "SFX").strip().upper()
            if role not in ("BGM", "SFX", "AMBIENCE", "FOLEY", "SILENCE"):
                raise AudioLibraryError(f"Invalid audio_role {role!r} in scene {scene_id}")

            desc = str(need.get("description") or "").strip() or f"{role} for {scene_id}"
            n_mood = normalize_tag_list(need.get("mood")) or base_mood
            n_int = str(need.get("intensity") or base_intensity).strip().lower()
            if n_int not in ALLOWED_INTENSITIES:
                n_int = "unknown"
            n_atmo = normalize_tag_list(need.get("atmosphere")) or base_atmo
            n_func = normalize_tag_list(need.get("cinematic_function")) or base_func
            n_ctx = normalize_tag_list(need.get("scene_context")) or base_ctx
            n_char = normalize_tag_list(need.get("sound_character")) or base_char
            n_start = int(need.get("start_ms") if need.get("start_ms") is not None else start_ms)
            n_end = int(need.get("end_ms") if need.get("end_ms") is not None else end_ms)
            n_dur = float(
                need.get("estimated_duration_seconds")
                if need.get("estimated_duration_seconds") is not None
                else max(0.0, (n_end - n_start) / 1000.0) if n_end > n_start else default_dur
            )
            priority = str(need.get("priority") or "medium").strip().lower()
            if priority not in ("critical", "high", "medium", "low", "optional"):
                priority = "medium"

            if role == "SILENCE":
                silence_count += 1
                requirements.append({
                    "requirement_id": req_id,
                    "project_id": project_id.strip(),
                    "scene_id": scene_id,
                    "emotional_beat": beat,
                    "audio_role": "SILENCE",
                    "description": desc,
                    "narrative_reason": str(need.get("narrative_reason") or "Strategic silence / audio drop; Charon narration is NEVER muted."),
                    "affected_layers": need.get("affected_layers") or ["bgm", "ambience", "sfx"],
                    "mood": n_mood,
                    "intensity": n_int,
                    "atmosphere": n_atmo,
                    "cinematic_function": normalize_tag_list(n_func + ["strategic_silence"]),
                    "scene_context": n_ctx,
                    "estimated_duration_seconds": round(n_dur, 3),
                    "timing": {"start_ms": n_start, "end_ms": n_end},
                    "priority": priority,
                    "selected_asset_id": None,
                    "candidate_asset_ids": [],
                    "fulfillment_status": "intentional_silence",
                    "manual_search_suggestions": None,
                })
                continue

            # Search strictly among APPROVED assets only (NEVER pending/rejected/quarantined/legacy!)
            target_type = ROLE_TO_ASSET_TYPE[role]
            pool = manager.search_assets(asset_type=target_type, approved_only=True)
            scored: list[tuple[float, dict[str, Any]]] = []
            for cand in pool:
                sc = _score_approved_candidate(
                    cand,
                    mood=set(n_mood),
                    intensity=n_int,
                    atmosphere=set(n_atmo),
                    cinematic_function=set(n_func),
                    scene_context=set(n_ctx),
                    sound_character=set(n_char),
                    beat=beat,
                    estimated_duration=n_dur,
                    description=desc,
                )
                if sc >= min_match_score:
                    scored.append((sc, cand))
            scored.sort(key=lambda pair: (-pair[0], pair[1]["asset_id"]))

            if scored:
                best_asset = scored[0][1]
                best_id = best_asset["asset_id"]
                fulfilled_count += 1
                if best_id not in reused_ids:
                    reused_ids.append(best_id)
                requirements.append({
                    "requirement_id": req_id,
                    "project_id": project_id.strip(),
                    "scene_id": scene_id,
                    "emotional_beat": beat,
                    "audio_role": role,
                    "description": desc,
                    "narrative_reason": str(need.get("narrative_reason") or beat_defaults["guidance"]),
                    "mood": n_mood,
                    "intensity": n_int,
                    "atmosphere": n_atmo,
                    "cinematic_function": n_func,
                    "scene_context": n_ctx,
                    "estimated_duration_seconds": round(n_dur, 3),
                    "timing": {"start_ms": n_start, "end_ms": n_end},
                    "priority": priority,
                    "selected_asset_id": best_id,
                    "match_score": scored[0][0],
                    "candidate_asset_ids": [c["asset_id"] for _, c in scored[:5]],
                    "fulfillment_status": "fulfilled_approved_reuse",
                    "manual_search_suggestions": None,
                })
            else:
                manual_needed_count += 1
                rec_sources = _recommended_sources_for_role(role, desc)
                inbox_folders = [f"production/audio-library/inbox/{s['source'].lower()}/" for s in rec_sources]
                requirements.append({
                    "requirement_id": req_id,
                    "project_id": project_id.strip(),
                    "scene_id": scene_id,
                    "emotional_beat": beat,
                    "audio_role": role,
                    "description": desc,
                    "narrative_reason": str(need.get("narrative_reason") or beat_defaults["guidance"]),
                    "mood": n_mood,
                    "intensity": n_int,
                    "atmosphere": n_atmo,
                    "cinematic_function": n_func,
                    "scene_context": n_ctx,
                    "estimated_duration_seconds": round(n_dur, 3),
                    "timing": {"start_ms": n_start, "end_ms": n_end},
                    "priority": priority,
                    "selected_asset_id": None,
                    "candidate_asset_ids": [],
                    "fulfillment_status": "needs_manual_acquisition",
                    "manual_search_suggestions": {
                        "recommended_sources": rec_sources,
                        "search_keywords": _suggest_search_keywords(role, desc, n_mood, n_atmo, n_ctx),
                        "inbox_drop_folders": inbox_folders,
                        "reminder": (
                            "Unduh secara MANUAL melalui browser resmi (tanpa scraper/downloader), "
                            "simpan bukti lisensi, taruh di folder inbox, lalu jalankan `python -m audio_library import`."
                        ),
                    },
                })

    manifest = {
        "$schema": "../../production/audio-library/manifests/audio_requirement.schema.json",
        "schema_version": "1.0.0",
        "project_id": project_id.strip(),
        "audio_direction": AUDIO_DIRECTION_NAME,
        "narrator_voice": DEFAULT_NARRATOR_VOICE,
        "niche": niche.strip(),
        "generated_at_utc": utc_now_iso(),
        "target_new_assets_guideline": int(target_new_assets_guideline),
        "target_guideline_disclaimer": (
            "Operational efficiency guideline only (~10 new assets/project). "
            "NOT a license limit and NOT a legal safety guarantee. Prioritize reusing approved assets first."
        ),
        "voice_b_principles": [
            "Narration (Charon) is always the primary audio element.",
            "BGM and SFX are optional per scene — never force audio onto every scene.",
            "Leave room for atmosphere, breathing pauses, and intentional silence before reveals.",
            "Never assign rigid mixing dB numbers without measurement and direct audition.",
        ],
        "summary": {
            "scenes_analyzed": len(scenes),
            "total_requirements": len(requirements),
            "fulfilled_by_approved_library": fulfilled_count,
            "needs_manual_acquisition": manual_needed_count,
            "silence_cues": silence_count,
            "exceeds_guideline_target": manual_needed_count > int(target_new_assets_guideline),
            "reused_asset_ids": reused_ids,
            "guideline_warning": (
                f"Requires {manual_needed_count} new manual downloads, exceeding the ~{target_new_assets_guideline} "
                "internal efficiency guideline. Review whether existing approved assets or silence can cover lower-priority cues."
                if manual_needed_count > int(target_new_assets_guideline)
                else None
            ),
        },
        "requirements": requirements,
    }

    if output_path is not None:
        atomic_write_json(Path(output_path), manifest)
    return manifest
