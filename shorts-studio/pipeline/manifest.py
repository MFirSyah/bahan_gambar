"""Batch Manifest data model, atomic persistence & strict State Machine.

Primary Episode State Machine:
  PLANNED -> BUILDING -> BUILT -> VALIDATED -> QUEUED -> RENDERING -> RENDERED -> QA_PASSED

Recoverable failure / pause states (never erase prior succeeded episodes):
  BUILD_FAILED, VALIDATION_FAILED, RENDER_FAILED, QA_FAILED, PENDING_QUOTA, BLOCKED

Core invariant (BUILD-ALL-FIRST, RENDER-AT-THE-END):
  The render queue CANNOT activate unless EVERY episode in `episode_order` has completed
  build (`BUILT` or later) AND passed batch validation (`validation_status == "PASSED"`).
"""

from __future__ import annotations

import datetime as dt
import json
import os
import tempfile
from pathlib import Path
from typing import Any, Mapping

from tts.errors import TTSConfigError
from tts.geraikita import (
    build_manifest_tts_metadata,
    is_geraikita_provider,
    normalize_geraikita_voice,
    validate_manifest_tts_metadata,
)

MANIFEST_SCHEMA_VERSION = "1.0.0"

EPISODE_STATES: frozenset[str] = frozenset(
    {
        "PLANNED",
        "BUILDING",
        "BUILT",
        "VALIDATED",
        "QUEUED",
        "RENDERING",
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "QA_RUNNING",
        "QA_PASSED",
        "BUILD_FAILED",
        "VALIDATION_FAILED",
        "RENDER_FAILED",
        "QA_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
        "PENDING_QUOTA",
        "BLOCKED",
    }
)

BUILT_OR_LATER_STATES: frozenset[str] = frozenset(
    {
        "BUILT",
        "VALIDATED",
        "QUEUED",
        "RENDERING",
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "QA_RUNNING",
        "QA_PASSED",
        "RENDER_FAILED",
        "QA_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
    }
)

RENDER_ELIGIBLE_STATES: frozenset[str] = frozenset(
    {
        "VALIDATED",
        "QUEUED",
        "RENDERING",
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "QA_RUNNING",
        "QA_PASSED",
        "RENDER_FAILED",
        "QA_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
    }
)

ALLOWED_STATE_TRANSITIONS: dict[str, set[str]] = {
    "PLANNED": {"BUILDING", "PENDING_QUOTA", "BLOCKED"},
    "BUILDING": {"BUILT", "BUILD_FAILED", "FAILED", "PENDING_QUOTA", "BLOCKED"},
    "BUILD_FAILED": {"BUILDING", "BLOCKED"},
    "PENDING_QUOTA": {"BUILDING", "BLOCKED"},
    "BLOCKED": {"PLANNED", "BUILDING"},
    "BUILT": {"VALIDATED", "VALIDATION_FAILED", "BUILDING"},
    "VALIDATION_FAILED": {"BUILDING", "BUILT", "VALIDATED"},
    "VALIDATED": {"QUEUED", "RENDERING", "BUILDING", "VALIDATION_FAILED"},
    "QUEUED": {"RENDERING", "RENDER_FAILED", "FAILED", "VALIDATED", "RECOVERY_REQUIRED"},
    "RENDERING": {
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "RENDER_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
    },
    "RENDER_ARTIFACTS_COMPLETE": {
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "RENDER_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
    },
    "RENDER_PROCESS_CLEANUP": {
        "RENDERED",
        "RENDER_FAILED",
        "FAILED",
        "RECOVERY_REQUIRED",
    },
    "RENDER_FAILED": {"QUEUED", "RENDERING", "BUILDING", "RECOVERY_REQUIRED"},
    "FAILED": {"QUEUED", "RENDERING", "BUILDING", "RECOVERY_REQUIRED"},
    "RECOVERY_REQUIRED": {
        "QUEUED",
        "RENDERING",
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "QA_RUNNING",
        "RENDER_FAILED",
        "FAILED",
    },
    "RENDERED": {"QA_RUNNING", "QA_PASSED", "QA_FAILED", "FAILED", "RECOVERY_REQUIRED"},
    "QA_RUNNING": {"QA_PASSED", "QA_FAILED", "FAILED", "RECOVERY_REQUIRED"},
    "QA_FAILED": {"QUEUED", "RENDERING", "BUILDING", "RECOVERY_REQUIRED"},
    "QA_PASSED": set(),  # Terminal success (never silently overwritten during resume!)
}


class ManifestStateError(ValueError):
    """Raised on illegal episode state transition or BUILD-ALL-FIRST invariant violation."""


def utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def atomic_write_json(path: str | Path, payload: Mapping[str, Any]) -> None:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=f".{p.name}.", suffix=".tmp", dir=str(p.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, p)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def load_manifest(batch_dir_or_file: str | Path) -> tuple[dict[str, Any], Path]:
    p = Path(batch_dir_or_file).resolve()
    mf = p if p.name.endswith(".json") else (p / "batch_manifest.json")
    if not mf.is_file():
        raise FileNotFoundError(f"Batch manifest not found: {mf}")
    return json.loads(mf.read_text(encoding="utf-8")), mf


def save_manifest(manifest: dict[str, Any], manifest_path: str | Path) -> None:
    manifest["last_updated"] = utc_now_iso()
    manifest["batch_status"] = compute_batch_status(manifest)
    atomic_write_json(manifest_path, manifest)


def is_geraikita_batch_manifest(manifest: Mapping[str, Any]) -> bool:
    """Return True if *manifest* belongs to a GeraiKita batch (never mutates *manifest*)."""
    tts_block = manifest.get("tts")
    if isinstance(tts_block, Mapping) and is_geraikita_provider(tts_block.get("provider")):
        return True
    if is_geraikita_provider(manifest.get("tts_provider")):
        return True
    policy = manifest.get("tts_provider_policy")
    if isinstance(policy, Mapping) and is_geraikita_provider(policy.get("provider")):
        return True
    return False


def get_batch_tts_config(manifest: Mapping[str, Any]) -> dict[str, str] | None:
    """Return validated `manifest['tts']` metadata, or `None` for legacy batches without it.

    Never guesses, backfills, or mutates legacy manifests that do not carry a `tts` block.
    Raises `ManifestStateError` when a `tts` block is present but invalid or when a
    GeraiKita batch manifest is missing its required `tts` metadata.
    """
    tts_block = manifest.get("tts")
    if tts_block is None:
        if is_geraikita_batch_manifest(manifest):
            raise ManifestStateError(
                f"GeraiKita batch '{manifest.get('batch_id')}' is missing required 'tts' voice metadata "
                "in batch_manifest.json (expected 'laura' or 'arnold')."
            )
        return None
    try:
        return validate_manifest_tts_metadata(tts_block)
    except TTSConfigError as exc:
        raise ManifestStateError(
            f"Invalid 'tts' metadata in batch '{manifest.get('batch_id')}': {exc}"
        ) from exc


def has_partial_or_complete_tts(manifest: Mapping[str, Any]) -> bool:
    """Return True when at least one episode already has TTS started, cached, or synthesized."""
    auth = manifest.get("tts_authorization")
    if isinstance(auth, Mapping):
        if int(auth.get("dispatched_requests") or 0) > 0:
            return True
        if auth.get("dispatched_live_episodes") or auth.get("cache_hit_episodes"):
            return True
    episodes = manifest.get("episodes") or {}
    for ep in episodes.values():
        if not isinstance(ep, Mapping):
            continue
        if str(ep.get("tts_status") or "").upper() in {"SYNTHESIZED", "CACHE_HIT"}:
            return True
        if ep.get("tts_request_info"):
            return True
        ep_dir = ep.get("episode_directory")
        if ep_dir:
            raw_wav = Path(str(ep_dir)) / "audio" / "narration_raw.wav"
            try:
                if raw_wav.is_file() and raw_wav.stat().st_size > 44:
                    return True
            except OSError:
                pass
    return False


def needs_batch_voice_selection(manifest: Mapping[str, Any]) -> bool:
    """Return False when resuming a batch with valid `tts` metadata or a legacy batch."""
    if manifest.get("tts") is not None:
        # Validate rather than silently re-asking on corrupt metadata
        get_batch_tts_config(manifest)
        return False
    if not is_geraikita_batch_manifest(manifest):
        # Legacy/Gemini batch without `tts` metadata -> NEVER re-ask, guess, or rewrite!
        return False
    if has_partial_or_complete_tts(manifest):
        raise ManifestStateError(
            f"Batch '{manifest.get('batch_id')}' already has partial TTS audio without valid 'tts' metadata; "
            "refusing to assign or change voice automatically."
        )
    return True


def assert_batch_voice_unchanged(
    manifest: Mapping[str, Any],
    requested_voice_id: str | None = None,
) -> dict[str, str] | None:
    """Ensure manifest voice metadata is preserved on resume/build and matches any requested voice."""
    existing = get_batch_tts_config(manifest)
    if requested_voice_id is None:
        return existing
    try:
        req_norm = normalize_geraikita_voice(requested_voice_id)
    except TTSConfigError as exc:
        raise ManifestStateError(str(exc)) from exc

    if existing is None:
        raise ManifestStateError(
            f"Batch '{manifest.get('batch_id')}' is a legacy batch without GeraiKita 'tts' metadata; "
            f"refusing to assign or rewrite voice to {req_norm!r}."
        )
    if req_norm != existing["voice_id"]:
        raise ManifestStateError(
            f"Batch '{manifest.get('batch_id')}' is locked to voice '{existing['voice_name']}' "
            f"({existing['voice_id']!r}). Refusing to change voice to {req_norm!r}."
        )
    return existing


def set_batch_tts_voice(manifest: dict[str, Any], voice_id: str | None) -> dict[str, str]:
    """Attach canonical `manifest['tts']` ONLY on an uninitialized GeraiKita batch (never mutates existing!)."""
    if not is_geraikita_batch_manifest(manifest):
        raise ManifestStateError(
            f"Refusing to attach GeraiKita 'tts' metadata to non-GeraiKita/legacy batch '{manifest.get('batch_id')}'."
        )
    if has_partial_or_complete_tts(manifest):
        raise ManifestStateError(
            f"Cannot set or change voice for batch '{manifest.get('batch_id')}': "
            "TTS audio has already been generated for one or more episodes."
        )
    try:
        new_meta = build_manifest_tts_metadata(voice_id)
    except TTSConfigError as exc:
        raise ManifestStateError(str(exc)) from exc

    if manifest.get("tts") is not None:
        existing = get_batch_tts_config(manifest)
        assert existing is not None
        if existing["voice_id"] != new_meta["voice_id"]:
            raise ManifestStateError(
                f"Batch '{manifest.get('batch_id')}' already has voice '{existing['voice_name']}' "
                f"({existing['voice_id']!r}); refusing to overwrite with {new_meta['voice_id']!r}."
            )
        return existing

    manifest["tts"] = new_meta
    return new_meta


def make_episode_entry(
    *,
    episode_id: str,
    part_number: int,
    total_parts: int,
    title: str,
    composition_id: str,
    episode_directory: str,
    episode_config_path: str,
    output_path: str,
    qa_report_path: str,
    benchmark_path: str,
    temp_frames_dir: str,
    previous_part_id: str | None = None,
    next_part_id: str | None = None,
) -> dict[str, Any]:
    return {
        "episode_id": episode_id,
        "part_number": part_number,
        "total_parts": total_parts,
        "title": title,
        "composition_id": composition_id,
        "episode_directory": episode_directory.replace("\\", "/"),
        "episode_config_path": episode_config_path.replace("\\", "/"),
        "output_path": output_path.replace("\\", "/"),
        "qa_report_path": qa_report_path.replace("\\", "/"),
        "benchmark_path": benchmark_path.replace("\\", "/"),
        "temp_frames_dir": temp_frames_dir.replace("\\", "/"),
        "previous_part_id": previous_part_id,
        "next_part_id": next_part_id,
        "production_status": "PLANNED",
        "validation_status": "PENDING",
        "render_status": "PENDING",
        "qa_status": "PENDING",
        "tts_status": "PENDING",
        "tts_request_info": None,
        "steps_completed": [],
        "duration_seconds": None,
        "video_specs": None,
        "mp4_sha256": None,
        "render_time_seconds": None,
        "intermediates_cleaned": False,
        "error_log": [],
        "last_updated": utc_now_iso(),
    }


def transition_episode_state(
    manifest: dict[str, Any],
    episode_id: str,
    new_state: str,
    *,
    stage: str | None = None,
    error_message: str | None = None,
    allow_same: bool = False,
) -> dict[str, Any]:
    """Validate and perform a state-machine transition on one episode inside `manifest`."""
    if new_state not in EPISODE_STATES:
        raise ManifestStateError(f"Unknown episode state: {new_state!r}")
    episodes = manifest.get("episodes") or {}
    if episode_id not in episodes:
        raise ManifestStateError(f"Unknown episode_id in batch '{manifest.get('batch_id')}': {episode_id!r}")
    ep = episodes[episode_id]
    cur = str(ep.get("production_status") or "PLANNED")

    if cur == new_state:
        if not allow_same:
            raise ManifestStateError(f"Episode '{episode_id}' is already in state '{cur}'")
    elif new_state not in ALLOWED_STATE_TRANSITIONS.get(cur, set()):
        raise ManifestStateError(
            f"Illegal state transition for '{episode_id}': '{cur}' -> '{new_state}'"
        )

    ep["production_status"] = new_state
    now = utc_now_iso()
    ep["last_updated"] = now

    # Keep sub-status fields synchronized
    if new_state == "VALIDATED":
        ep["validation_status"] = "PASSED"
    elif new_state == "VALIDATION_FAILED":
        ep["validation_status"] = "FAILED"
    elif new_state == "QUEUED":
        ep["render_status"] = "QUEUED"
    elif new_state == "RENDERING":
        ep["render_status"] = "IN_PROGRESS"
    elif new_state == "RENDER_ARTIFACTS_COMPLETE":
        ep["render_status"] = "ARTIFACTS_COMPLETE"
    elif new_state == "RENDER_PROCESS_CLEANUP":
        ep["render_status"] = "CLEANING_UP"
    elif new_state == "RENDERED":
        ep["render_status"] = "SUCCEEDED"
    elif new_state in {"RENDER_FAILED", "FAILED"}:
        ep["render_status"] = "FAILED"
    elif new_state == "RECOVERY_REQUIRED":
        ep["render_status"] = "RECOVERY_REQUIRED"
    elif new_state == "QA_RUNNING":
        ep["qa_status"] = "RUNNING"
        ep["render_status"] = "SUCCEEDED"
    elif new_state == "QA_PASSED":
        ep["qa_status"] = "PASSED"
        ep["render_status"] = "SUCCEEDED"
    elif new_state == "QA_FAILED":
        ep["qa_status"] = "FAILED"
    elif new_state == "BUILDING":
        # Rebuild invalidates stale validation
        ep["validation_status"] = "PENDING"

    if error_message:
        ep.setdefault("error_log", []).append(
            {
                "timestamp_utc": now,
                "stage": stage or new_state.lower(),
                "from_state": cur,
                "to_state": new_state,
                "message": str(error_message),
            }
        )
    return ep


def reopen_episode_for_authorized_repair(
    manifest: dict[str, Any],
    episode_id: str,
    *,
    authorized: bool = False,
    reason: str,
    target_state: str = "VALIDATED",
) -> dict[str, Any]:
    """Explicitly reopen a terminal `QA_PASSED` episode for user-authorized visual-only repair.

    Keeps normal `transition_episode_state` strictly blocking `QA_PASSED -> *` so automated
    resume/queue runs can never accidentally overwrite verified episodes.
    """
    if not authorized:
        raise ManifestStateError(
            f"Refusing to reopen '{episode_id}': explicit authorized=True is required."
        )
    if not str(reason or "").strip():
        raise ManifestStateError("A non-empty audit reason is required to reopen an episode.")
    if target_state not in {"VALIDATED", "QUEUED"}:
        raise ManifestStateError(f"Unsupported repair target_state: {target_state!r}")
    episodes = manifest.get("episodes") or {}
    if episode_id not in episodes:
        raise ManifestStateError(f"Unknown episode_id: {episode_id!r}")
    ep = episodes[episode_id]
    prev_state = str(ep.get("production_status") or "")
    now = utc_now_iso()
    ep.setdefault("repair_history", []).append(
        {
            "timestamp_utc": now,
            "previous_status": prev_state,
            "previous_mp4_sha256": ep.get("mp4_sha256"),
            "target_state": target_state,
            "reason": str(reason).strip(),
        }
    )
    ep["production_status"] = target_state
    ep["render_status"] = "PENDING" if target_state == "VALIDATED" else "QUEUED"
    ep["qa_status"] = "PENDING"
    ep["intermediates_cleaned"] = False
    ep["last_updated"] = now
    return ep


def check_all_episodes_built(manifest: Mapping[str, Any]) -> tuple[bool, list[str]]:
    """Verify every episode has reached `BUILT` (or later) before batch validation/render."""
    episodes = manifest.get("episodes") or {}
    order = manifest.get("episode_order") or []
    if not order:
        return False, ["Batch has 0 episodes in episode_order"]
    blockers: list[str] = []
    for eid in order:
        ep = episodes.get(eid)
        if not ep:
            blockers.append(f"Missing episode record '{eid}'")
            continue
        st = ep.get("production_status")
        if st not in BUILT_OR_LATER_STATES:
            blockers.append(f"Episode '{eid}' is '{st}' (must be BUILT before validation/render)")
    return len(blockers) == 0, blockers


def check_render_queue_gate(manifest: Mapping[str, Any]) -> tuple[bool, list[str]]:
    """Enforce hard BUILD-ALL-FIRST & VALIDATE-ALL gate prior to ANY MP4 rendering."""
    episodes = manifest.get("episodes") or {}
    order = manifest.get("episode_order") or []
    if not order:
        return False, ["Batch has 0 episodes in episode_order"]
    blockers: list[str] = []
    for eid in order:
        ep = episodes.get(eid)
        if not ep:
            blockers.append(f"Missing episode record '{eid}'")
            continue
        st = ep.get("production_status")
        vst = ep.get("validation_status")
        if st not in RENDER_ELIGIBLE_STATES:
            blockers.append(
                f"BUILD-ALL-FIRST GATE: Episode '{eid}' has status='{st}' "
                "(ALL episodes must be BUILT and VALIDATED before any MP4 render starts)"
            )
        elif vst != "PASSED":
            blockers.append(
                f"VALIDATION GATE: Episode '{eid}' has validation_status='{vst}' (expected 'PASSED')"
            )
    return len(blockers) == 0, blockers


def compute_batch_status(manifest: Mapping[str, Any]) -> str:
    episodes = manifest.get("episodes") or {}
    order = manifest.get("episode_order") or []
    if not order:
        return "EMPTY"
    states = [str((episodes.get(eid) or {}).get("production_status") or "PLANNED") for eid in order]
    if all(s == "QA_PASSED" for s in states):
        return "COMPLETED_VERIFIED"
    if any(s in {"RENDERING", "RENDER_ARTIFACTS_COMPLETE", "RENDER_PROCESS_CLEANUP", "QA_RUNNING"} for s in states):
        return "RENDERING"
    if any(s == "RECOVERY_REQUIRED" for s in states):
        return "RECOVERY_REQUIRED"
    if any(s == "BUILDING" for s in states):
        return "BUILDING"
    if any(s == "PENDING_QUOTA" for s in states):
        return "PAUSED_PENDING_QUOTA"
    if all(s in {"VALIDATED", "QUEUED", "RENDERED", "QA_PASSED"} for s in states):
        if any(s in {"QUEUED", "RENDERED", "QA_PASSED"} for s in states):
            return "RENDER_QUEUE_ACTIVE"
        return "VALIDATED_READY_TO_RENDER"
    if any(s in {"RENDER_FAILED", "QA_FAILED", "FAILED"} for s in states):
        return "PARTIAL_WITH_RENDER_OR_QA_FAILURES"
    if any(s == "VALIDATION_FAILED" for s in states):
        return "VALIDATION_FAILED"
    if any(s == "BUILD_FAILED" for s in states):
        return "BUILD_FAILED"
    if all(s == "BUILT" for s in states):
        return "BUILT_PENDING_VALIDATION"
    if all(s == "PLANNED" for s in states):
        return "PLANNED"
    return "IN_PROGRESS"
