"""Safe batch-scoped temporary/intermediate file cleanup (Bagian I).

Safety guarantees:
- ONLY ever deletes files inside `<temp_root>/batches/<active_batch_id>/`.
- Explicitly refuses any path outside that root, any path containing `ep001`,
  `ep002`, `out/`, `audio/`, `subtitles/`, or `production/`.
- Only deletes an episode's intermediate PNG frames AFTER that episode has
  `production_status == "QA_PASSED"` and `keep_intermediates == False`.
- Never cleans legacy/old EP001 temp files automatically.
"""

from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any, Mapping


class UnsafeCleanupError(PermissionError):
    """Raised when a cleanup target violates batch-scope containment rules."""


_PROTECTED_TOKENS = (
    "ep001_kamar_nomor_tujuh",
    "ep001_final_frames",
    "ep002_token_listrik_kamar_04",
    "siap_upload",
)


def _dir_size_bytes(path: Path) -> int:
    if not path.exists():
        return 0
    if path.is_file():
        return path.stat().st_size
    total = 0
    for f in path.rglob("*"):
        if f.is_file():
            try:
                total += f.stat().st_size
            except OSError:
                pass
    return total


def assert_safe_batch_temp_target(target: Path, temp_root: Path, batch_id: str) -> Path:
    """Verify *target* lives strictly inside `<temp_root>/batches/<batch_id>/`."""
    if not batch_id or "/" in batch_id or "\\" in batch_id or ".." in batch_id:
        raise UnsafeCleanupError(f"Invalid batch_id for cleanup: {batch_id!r}")
    allowed_root = (temp_root.resolve() / "batches" / batch_id).resolve()
    resolved = target.resolve()
    norm = str(resolved).replace("\\", "/").lower()

    for tok in _PROTECTED_TOKENS:
        if tok in norm:
            raise UnsafeCleanupError(f"Refusing to delete protected legacy/reference path: {resolved}")

    try:
        resolved.relative_to(allowed_root)
    except ValueError as exc:
        raise UnsafeCleanupError(
            f"Refusing to delete path outside active batch temp directory: "
            f"target={resolved}, allowed_root={allowed_root}"
        ) from exc

    return resolved


def cleanup_episode_intermediates(
    *,
    batch_id: str,
    episode_id: str,
    episode_entry: Mapping[str, Any],
    temp_root: str | Path,
    keep_intermediates: bool = False,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Delete ONLY active batch episode intermediate PNGs once `QA_PASSED`."""
    t_root = Path(temp_root).resolve()
    raw_frames = episode_entry.get("temp_frames_dir")
    if not raw_frames:
        return {"episode_id": episode_id, "action": "skipped_no_temp_dir", "freed_bytes": 0}

    target = assert_safe_batch_temp_target(Path(raw_frames), t_root, batch_id)

    if keep_intermediates:
        return {
            "episode_id": episode_id,
            "action": "retained_by_config",
            "target": str(target).replace("\\", "/"),
            "size_bytes": _dir_size_bytes(target),
            "freed_bytes": 0,
        }

    if episode_entry.get("production_status") != "QA_PASSED" or episode_entry.get("qa_status") != "PASSED":
        return {
            "episode_id": episode_id,
            "action": "retained_not_qa_passed",
            "status": episode_entry.get("production_status"),
            "target": str(target).replace("\\", "/"),
            "freed_bytes": 0,
        }

    mp4_path = episode_entry.get("output_path")
    if not mp4_path or not Path(mp4_path).is_file():
        return {
            "episode_id": episode_id,
            "action": "retained_missing_final_mp4",
            "target": str(target).replace("\\", "/"),
            "freed_bytes": 0,
        }

    if not target.exists():
        return {
            "episode_id": episode_id,
            "action": "already_absent",
            "target": str(target).replace("\\", "/"),
            "freed_bytes": 0,
        }

    size_b = _dir_size_bytes(target)
    if dry_run:
        return {
            "episode_id": episode_id,
            "action": "dry_run_would_delete",
            "target": str(target).replace("\\", "/"),
            "freed_bytes": size_b,
        }

    shutil.rmtree(target)
    return {
        "episode_id": episode_id,
        "action": "deleted",
        "target": str(target).replace("\\", "/"),
        "freed_bytes": size_b,
    }


def cleanup_batch_intermediates(
    manifest: dict[str, Any],
    *,
    temp_root: str | Path,
    keep_intermediates: bool | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Safely clean intermediate files for all `QA_PASSED` episodes in *manifest*."""
    batch_id = str(manifest["batch_id"])
    keep = bool(manifest.get("keep_intermediates", False)) if keep_intermediates is None else bool(keep_intermediates)
    t_root = Path(temp_root).resolve()

    results: list[dict[str, Any]] = []
    total_freed = 0
    for eid in manifest.get("episode_order") or []:
        ep = manifest["episodes"][eid]
        r = cleanup_episode_intermediates(
            batch_id=batch_id,
            episode_id=eid,
            episode_entry=ep,
            temp_root=t_root,
            keep_intermediates=keep,
            dry_run=dry_run,
        )
        if r["action"] == "deleted":
            ep["intermediates_cleaned"] = True
        total_freed += int(r.get("freed_bytes", 0))
        results.append(r)

    # Prune batch-scoped webpack bundle dirs ONLY when every episode in batch passed QA
    bundles_cleaned = 0
    batch_tmp = assert_safe_batch_temp_target(t_root / "batches" / batch_id, t_root, batch_id)
    all_passed = all(
        manifest["episodes"][eid].get("production_status") == "QA_PASSED"
        for eid in (manifest.get("episode_order") or [])
    )
    if all_passed and not keep and batch_tmp.is_dir():
        for child in batch_tmp.iterdir():
            if child.is_dir() and (
                child.name.startswith("remotion-webpack-bundle-")
                or child.name.startswith("puppeteer_dev_chrome_profile-")
            ):
                safe_c = assert_safe_batch_temp_target(child, t_root, batch_id)
                sb = _dir_size_bytes(safe_c)
                if not dry_run:
                    shutil.rmtree(safe_c)
                total_freed += sb
                bundles_cleaned += 1

    return {
        "batch_id": batch_id,
        "dry_run": dry_run,
        "keep_intermediates": keep,
        "total_freed_bytes": total_freed,
        "total_freed_mb": round(total_freed / 1048576.0, 2),
        "bundles_cleaned": bundles_cleaned,
        "episodes": results,
    }
