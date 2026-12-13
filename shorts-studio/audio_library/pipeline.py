"""Shorts production pipeline integration guards (Phase 3E — Phase K).

Lightweight, read-only validation helpers called by `/buat-short` Step 5 without
altering Gemini TTS, Charon voice config, subtitle rendering, Remotion, or mixing presets.
"""
from __future__ import annotations

from typing import Any

from .models import AssetNotApprovedError, AudioLibraryError
from .registry import AudioLibraryManager


def select_approved_asset(manager: AudioLibraryManager, asset_id: str) -> dict[str, Any]:
    """Select one asset for production; raises `AssetNotApprovedError` for any non-approved status."""
    return manager.get_approved_asset(asset_id)


def check_no_unapproved_assets(
    manager: AudioLibraryManager,
    asset_ids: list[str],
) -> tuple[bool, list[str]]:
    """Validate that every referenced library `asset_id` has status `'approved'`."""
    violations: list[str] = []
    for aid in asset_ids:
        if not aid or aid == "NARRATION_SOURCE":
            continue
        try:
            manager.get_approved_asset(aid)
        except (AssetNotApprovedError, AudioLibraryError) as exc:
            violations.append(str(exc))
    return (len(violations) == 0, violations)


def validate_project_audio_plan(
    manager: AudioLibraryManager,
    plan: dict[str, Any],
) -> dict[str, Any]:
    """Validate a project `audio_requirements.json` before production rendering."""
    reqs = plan.get("requirements") or []
    violations: list[str] = []
    manual_action_required: list[dict[str, Any]] = []
    approved_selected: list[str] = []

    for r in reqs:
        role = str(r.get("audio_role") or "").upper()
        if role == "SILENCE":
            continue
        aid = r.get("selected_asset_id")
        st = r.get("fulfillment_status")
        if aid:
            try:
                manager.get_approved_asset(str(aid))
                approved_selected.append(str(aid))
            except (AssetNotApprovedError, AudioLibraryError) as exc:
                violations.append(f"{r.get('requirement_id')} ({r.get('scene_id')}): {exc}")
        elif st == "needs_manual_acquisition":
            sugg = r.get("manual_search_suggestions") or {}
            manual_action_required.append({
                "requirement_id": r.get("requirement_id"),
                "scene_id": r.get("scene_id"),
                "audio_role": role,
                "description": r.get("description"),
                "priority": r.get("priority"),
                "search_keywords": sugg.get("search_keywords") or [],
                "message": "Asset belum tersedia di approved library — unduh manual melalui situs resmi lalu impor ke inbox/.",
            })

    ready_for_render = (len(violations) == 0) and (
        not any(m["priority"] in ("critical", "high") for m in manual_action_required)
    )
    return {
        "valid_no_unapproved": len(violations) == 0,
        "ready_for_render": ready_for_render,
        "approved_selected_ids": sorted(set(approved_selected)),
        "violations": violations,
        "manual_action_required": manual_action_required,
    }


def validate_cue_sheet_against_registry(
    manager: AudioLibraryManager,
    cue_sheet: dict[str, Any],
) -> tuple[bool, list[str]]:
    """Verify every non-voice, non-silence cue in a cue sheet uses ONLY an `approved` asset ID."""
    ids_to_check: list[str] = []
    for cue in cue_sheet.get("cues") or []:
        layer = str(cue.get("layer") or "").lower()
        if layer in ("voice", "silence"):
            continue
        aid = cue.get("asset_id")
        if not aid:
            return False, [f"Cue {cue.get('cue_id')} (layer={layer}) is missing `asset_id`."]
        ids_to_check.append(str(aid))
    return check_no_unapproved_assets(manager, ids_to_check)
