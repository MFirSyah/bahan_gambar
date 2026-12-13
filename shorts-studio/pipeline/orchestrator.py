"""Batch Production Orchestrator — BUILD-ALL-FIRST, RENDER-AT-THE-END (Bagian B & C).

Lifecycle:
  1. `create_batch()` — initializes `batch_manifest.json`, planning docs & per-episode folders.
  2. `tts_preflight()` — computes exact offline TTS cache + quota projection across all episodes.
  3. `authorize_batch_tts()` — records ONE batch-level authorization gate for all episodes.
  4. `build_all_episodes()` — builds Part 1 -> Part N sequentially (ZERO MP4 renders, ZERO per-part prompts).
  5. `validate_batch()` — validates ALL built episodes (completeness, unique IDs/paths, timeline,
     duration <= 90 s, license gate, subtitle clipping/no-box) and generates `render_queue.json`.
  6. `run_render_queue()` — activates sequential render queue ONLY after ALL parts are `VALIDATED`.
  7. `generate_report()` — produces `reports/batch_qa_report.json` & `reports/FINAL_BATCH_REPORT.md`.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence

from audio_engine.mixer import validate_audio_cue_sheet
from tts.aligner import TranscribeFn, validate_words_manifest
from tts.batch_auth import BatchTTSAuthorization, plan_batch_tts
from tts.cache import TTSAudioCache
from tts.client import InteractionsTransport
from tts.config import PRIMARY_MODEL, PRIMARY_VOICE_CANDIDATE, QuotaConfig
from tts.errors import TTSConfigError, TTSDailyQuotaExhaustedError
from tts.geraikita import (
    GERAIKITA_COST_GP_PER_REQUEST,
    GERAIKITA_MANIFEST_PROVIDER,
    GERAIKITA_MODEL,
    GERAIKITA_PROVIDER,
    GeraiKitaBatchAuthorization,
    GeraiKitaChunkCache,
    GeraiKitaTransportFn,
    build_manifest_tts_metadata,
    estimate_geraikita_batch_cost,
    evaluate_tts_migration_gate,
    get_voice_option,
    is_geraikita_provider,
    normalize_geraikita_voice,
)
from tts.quota import QuotaManager
from tts.voice_direction import load_voice_direction, validate_voice_direction

from .cleanup import cleanup_batch_intermediates
from .config import (
    BATCHES_ROOT,
    CARTOON_KIT_ROOT,
    DEFAULT_AUDIO_LIBRARY_ROOT,
    DEFAULT_MIXING_CONFIG_PATH,
    DEFAULT_QUOTA_CONFIG_PATH,
    DEFAULT_REGISTRY_PATH,
    DEFAULT_REGISTRY_SCHEMA_PATH,
    DEFAULT_REMOTION_TMP_ROOT,
    DEFAULT_SIAP_UPLOAD_ROOT,
    DEFAULT_TTS_CACHE_DIR,
    DEFAULT_VIDEO_CONFIG_PATH,
    MAX_BATCH_EPISODES,
    EpisodeConfig,
    default_render_configuration,
    load_video_render_config,
    slugify_id,
)
from .episode_runner import RegisterCompFn, SubtitleExportFn, build_episode_assets
from .manifest import (
    MANIFEST_SCHEMA_VERSION,
    ManifestStateError,
    assert_batch_voice_unchanged,
    check_all_episodes_built,
    get_batch_tts_config,
    has_partial_or_complete_tts,
    is_geraikita_batch_manifest,
    load_manifest,
    make_episode_entry,
    needs_batch_voice_selection,
    save_manifest,
    transition_episode_state,
    utc_now_iso,
)
from .packager import package_batch, verify_packaged_batch
from .qa_runner import write_batch_qa_and_final_report
from .render_queue import QAFn, RendererFn, execute_sequential_render_queue, write_render_queue_file
from .scaffolder import scaffold_batch_planning_docs, scaffold_episode_workspace
from .timeline import validate_shots_manifest


class BatchOrchestratorError(ValueError):
    """Raised when batch creation or validation fails a hard rule."""


def _import_content_registry():
    import importlib.util

    mod_path = Path(__file__).resolve().parent.parent / "scripts" / "content_registry.py"
    if "studio_content_registry" in sys.modules:
        return sys.modules["studio_content_registry"]
    spec = importlib.util.spec_from_file_location("studio_content_registry", str(mod_path))
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules["studio_content_registry"] = mod
    spec.loader.exec_module(mod)
    return mod


def _sync_registry_status(
    registry_path: Path | None,
    schema_path: Path,
    episode_id: str,
    *,
    production_status: str,
    legacy_status: str | None = None,
    output_path: str | None = None,
) -> None:
    if registry_path is None or not registry_path.is_file():
        return
    cr = _import_content_registry()
    data = cr.load_registry(registry_path)
    if not any(it.get("content_id") == episode_id for it in data.get("items", [])):
        return
    try:
        cr.update_status(
            data,
            episode_id,
            new_status=legacy_status,
            output_path=output_path,
            production_status=production_status,
        )
        cr.save_registry_atomic(data, registry_path, schema_path)
    except Exception:
        # Never corrupt or block batch manifest if registry transition is optional/already ahead
        pass


def create_batch(
    *,
    batch_id: str,
    batch_type: str,  # "standalone" | "multipart"
    niche: str,
    story_type: str,
    episodes: Sequence[Mapping[str, Any]],
    series_id: str | None = None,
    series_title: str = "",
    batch_title: str = "",
    series_logline: str = "",
    voice_id: str | None = None,
    batches_root: str | Path = BATCHES_ROOT,
    kit_root: str | Path = CARTOON_KIT_ROOT,
    temp_root: str | Path = DEFAULT_REMOTION_TMP_ROOT,
    siap_upload_root: str | Path | None = None,
    video_config_path: str | Path = DEFAULT_VIDEO_CONFIG_PATH,
    keep_intermediates: bool = False,
    create_scene_stubs: bool = False,
    register_in_content_registry: bool = False,
    approve_in_registry: bool = False,
    registry_path: str | Path = DEFAULT_REGISTRY_PATH,
    registry_schema_path: str | Path = DEFAULT_REGISTRY_SCHEMA_PATH,
    session_id: str | None = None,
    overwrite_existing_files: bool = False,
) -> dict[str, Any]:
    """Create a new batch folder, `batch_manifest.json`, planning docs & all episode folders."""
    clean_batch_id = slugify_id(batch_id, max_len=48)
    if batch_type not in ("standalone", "multipart"):
        raise BatchOrchestratorError(f"batch_type must be 'standalone' or 'multipart', got {batch_type!r}")
    if not episodes or not (1 <= len(episodes) <= MAX_BATCH_EPISODES):
        raise BatchOrchestratorError(f"Batch must contain 1..{MAX_BATCH_EPISODES} episodes, got {len(episodes)}")
    if batch_type == "multipart" and not series_id:
        series_id = slugify_id(series_title or clean_batch_id, max_len=48)
    clean_series_id = slugify_id(series_id, max_len=48) if series_id else None

    bdir = (Path(batches_root).resolve() / clean_batch_id).resolve()
    mf_path = bdir / "batch_manifest.json"
    if mf_path.exists() and not overwrite_existing_files:
        raise BatchOrchestratorError(
            f"Batch '{clean_batch_id}' already exists at {mf_path}. "
            "Use a unique batch_id or resume the existing batch."
        )
    bdir.mkdir(parents=True, exist_ok=True)

    kroot = Path(kit_root).resolve()
    troot = Path(temp_root).resolve()
    broot_res = Path(batches_root).resolve()
    if siap_upload_root is not None:
        su_root = Path(siap_upload_root).resolve()
    elif broot_res == BATCHES_ROOT.resolve():
        su_root = DEFAULT_SIAP_UPLOAD_ROOT.resolve()
    else:
        su_root = (broot_res.parent / "SIAP_UPLOAD").resolve()
    vcfg_p = Path(video_config_path).resolve()
    vcfg = load_video_render_config(vcfg_p)
    rcfg = default_render_configuration(vcfg)

    total = len(episodes)
    normalized_specs: list[dict[str, Any]] = []
    seen_ep_ids: set[str] = set()
    for idx, raw_sp in enumerate(episodes, start=1):
        eid = slugify_id(str(raw_sp.get("episode_id") or raw_sp.get("content_id") or f"{clean_batch_id}_part_{idx:02d}"))
        if eid in seen_ep_ids:
            raise BatchOrchestratorError(f"Duplicate episode_id inside batch spec: '{eid}'")
        seen_ep_ids.add(eid)
        sp = dict(raw_sp)
        sp["episode_id"] = eid
        sp["content_id"] = eid
        sp["part_number"] = int(sp.get("part_number") or idx)
        sp["total_parts"] = total
        normalized_specs.append(sp)

    now = utc_now_iso()
    gate_eval = evaluate_tts_migration_gate(
        batches_root=broot_res,
        batch_id=clean_batch_id,
        episode_id=normalized_specs[0]["episode_id"] if normalized_specs else None,
    )
    frozen_provider = gate_eval["active_provider"]
    batch_tts_meta: dict[str, str] | None = None
    if frozen_provider == GERAIKITA_PROVIDER:
        if voice_id is None or not str(voice_id).strip():
            raise BatchOrchestratorError(
                "Batch voice-over selection is required before creating a GeraiKita batch. "
                "Please choose 'laura' (Laura) or 'arnold' (Arnold). "
                "Automatic defaults and category-based voice mapping are disabled."
            )
        try:
            batch_tts_meta = build_manifest_tts_metadata(voice_id)
        except TTSConfigError as exc:
            raise BatchOrchestratorError(str(exc)) from exc
        # Ensure no individual episode tries to mix a different voice
        for sp in normalized_specs:
            ep_v = sp.get("voice_id") if sp.get("voice_id") is not None else sp.get("voice")
            if ep_v is not None and str(ep_v).strip():
                try:
                    ep_vn = normalize_geraikita_voice(str(ep_v))
                except TTSConfigError as exc:
                    raise BatchOrchestratorError(
                        f"Invalid voice {ep_v!r} on episode '{sp['episode_id']}': {exc}"
                    ) from exc
                if ep_vn != batch_tts_meta["voice_id"]:
                    raise BatchOrchestratorError(
                        f"Voice mixing forbidden in batch '{clean_batch_id}': episode '{sp['episode_id']}' "
                        f"specified {ep_vn!r}, but batch voice is '{batch_tts_meta['voice_name']}' "
                        f"({batch_tts_meta['voice_id']!r})."
                    )
    elif voice_id is not None:
        if gate_eval["gate_status"] == "LOCKED_LEGACY_PROTECTED":
            raise BatchOrchestratorError(
                f"Cannot assign GeraiKita voice {voice_id!r} to protected legacy batch '{clean_batch_id}'."
            )
        try:
            get_voice_option(voice_id)
        except TTSConfigError as exc:
            raise BatchOrchestratorError(str(exc)) from exc

    planning_created = scaffold_batch_planning_docs(
        bdir,
        batch_id=clean_batch_id,
        batch_type=batch_type,
        niche=niche,
        story_type=story_type,
        series_id=clean_series_id,
        series_title=series_title or clean_batch_id,
        episodes_spec=normalized_specs,
        tts_metadata=batch_tts_meta,
        overwrite=overwrite_existing_files,
    )

    ep_entries: dict[str, dict[str, Any]] = {}
    ep_order: list[str] = []
    seen_comp_ids: set[str] = set()
    scaffolded_files: list[str] = list(planning_created)

    for idx, sp in enumerate(normalized_specs, start=1):
        ep_cfg, created = scaffold_episode_workspace(
            batch_dir=bdir,
            batch_id=clean_batch_id,
            batch_type=batch_type,
            series_id=clean_series_id,
            part_number=idx,
            total_parts=total,
            spec=sp,
            niche=niche,
            story_type=story_type,
            kit_root=kroot,
            temp_root=troot,
            video_config_path=vcfg_p,
            tts_metadata=batch_tts_meta,
            create_scene_stub=create_scene_stubs,
            overwrite=overwrite_existing_files,
        )
        if ep_cfg.composition_id in seen_comp_ids:
            raise BatchOrchestratorError(f"Duplicate composition_id inside batch: '{ep_cfg.composition_id}'")
        seen_comp_ids.add(ep_cfg.composition_id)
        sp["composition_id"] = ep_cfg.composition_id

        prev_id = normalized_specs[idx - 2]["episode_id"] if (batch_type == "multipart" and idx > 1) else None
        next_id = normalized_specs[idx]["episode_id"] if (batch_type == "multipart" and idx < total) else None
        ep_entries[ep_cfg.episode_id] = make_episode_entry(
            episode_id=ep_cfg.episode_id,
            part_number=idx,
            total_parts=total,
            title=ep_cfg.title,
            composition_id=ep_cfg.composition_id,
            episode_directory=ep_cfg.episode_directory,
            episode_config_path=str(Path(ep_cfg.episode_directory) / "episode_config.json"),
            output_path=ep_cfg.output_mp4_path,
            qa_report_path=ep_cfg.qa_report_path,
            benchmark_path=ep_cfg.benchmark_path,
            temp_frames_dir=ep_cfg.temp_frames_dir,
            previous_part_id=prev_id,
            next_part_id=next_id,
        )
        if batch_tts_meta is not None:
            ep_entries[ep_cfg.episode_id]["story_type"] = ep_cfg.story_type
        ep_order.append(ep_cfg.episode_id)
        scaffolded_files.extend(created)

    if batch_tts_meta is not None:
        initial_tts_auth = GeraiKitaBatchAuthorization(
            batch_id=clean_batch_id,
            authorized=False,
            authorized_by="",
            authorized_at_utc="",
            provider=GERAIKITA_PROVIDER,
            model=GERAIKITA_MODEL,
            voice_id=batch_tts_meta["voice_id"],
            voice_name=batch_tts_meta["voice_name"],
            max_live_requests=0,
            estimated_max_gp=0,
            allowed_episode_ids=list(ep_order),
        ).to_dict()
        initial_tts_auth["voice"] = batch_tts_meta["voice_id"]
        initial_tts_auth["dispatched_live_episodes"] = []
        initial_tts_auth["cache_hit_episodes"] = []
    else:
        initial_tts_auth = BatchTTSAuthorization(
            batch_id=clean_batch_id,
            authorized=False,
            authorized_by="",
            authorized_at_utc="",
            model=PRIMARY_MODEL,
            voice=PRIMARY_VOICE_CANDIDATE,
            max_live_requests=0,
            allowed_episode_ids=list(ep_order),
        ).to_dict()

    manifest: dict[str, Any] = {
        "schema_version": MANIFEST_SCHEMA_VERSION,
        "batch_id": clean_batch_id,
        "batch_type": batch_type,
        "series_id": clean_series_id,
        "series_title": series_title or batch_title or clean_batch_id,
        "batch_title": batch_title or series_title or "",
        "niche": niche,
        "story_type": story_type,
        **({"tts": batch_tts_meta} if batch_tts_meta is not None else {}),
        "tts_provider": frozen_provider,
        "tts_provider_policy": {
            "frozen_at_creation_utc": now,
            "provider": frozen_provider,
            "model": GERAIKITA_MODEL if batch_tts_meta is not None else PRIMARY_MODEL,
            "resolved_voice": batch_tts_meta["voice_id"] if batch_tts_meta is not None else PRIMARY_VOICE_CANDIDATE,
            **(
                {
                    "voice_name": batch_tts_meta["voice_name"],
                    "voice_selection_mode": "explicit_batch_level",
                    "automatic_category_mapping_enabled": False,
                }
                if batch_tts_meta is not None
                else {}
            ),
            "gate_status": gate_eval["gate_status"],
            "all_nine_legacy_qa_passed": gate_eval["all_nine_legacy_qa_passed"],
        },
        "total_episodes": total,
        "episode_order": ep_order,
        "batch_status": "PLANNED",
        "build_all_before_render": True,
        "max_parallel_renders": 1,
        "keep_intermediates": bool(keep_intermediates),
        "temp_root": str(troot).replace("\\", "/"),
        "kit_root": str(kroot).replace("\\", "/"),
        "siap_upload_root": str(su_root).replace("\\", "/"),
        "registry_path": str(Path(registry_path).resolve()).replace("\\", "/") if register_in_content_registry else None,
        "render_config": rcfg,
        "tts_authorization": initial_tts_auth,
        "tts_preflight": None,
        "planning_docs": {
            "story_bible": str(bdir / "planning" / "STORY_BIBLE.md").replace("\\", "/"),
            "character_bible": str(bdir / "planning" / "CHARACTER_BIBLE.md").replace("\\", "/"),
            "continuity": str(bdir / "planning" / "CONTINUITY.md").replace("\\", "/"),
            "episode_outline": str(bdir / "planning" / "EPISODE_OUTLINE.md").replace("\\", "/"),
        },
        "shared_assets_dir": str(bdir / "shared").replace("\\", "/"),
        "render_queue_path": str(bdir / "render_queue.json").replace("\\", "/"),
        "batch_qa_report_path": str(bdir / "reports" / "batch_qa_report.json").replace("\\", "/"),
        "final_report_path": str(bdir / "reports" / "FINAL_BATCH_REPORT.md").replace("\\", "/"),
        "packaging": {
            "status": "PENDING",
            "folder_name": None,
            "folder_path": None,
            "metadata_txt_path": None,
            "state_path": str(bdir / "reports" / "packaging_state.json").replace("\\", "/"),
            "total_episodes": total,
            "mp4_packaged_count": 0,
            "txt_count": 0,
            "all_sha256_verified": False,
        },
        "episodes": ep_entries,
        "creation_time": now,
        "last_updated": now,
    }
    save_manifest(manifest, mf_path)

    reg_summary = None
    if register_in_content_registry:
        cr = _import_content_registry()
        rp = Path(registry_path).resolve()
        sp_path = Path(registry_schema_path).resolve()
        rdata = cr.load_registry(rp)
        reg_summary = cr.register_batch(
            rdata,
            batch_id=clean_batch_id,
            batch_type=batch_type,
            niche=niche,
            story_type=story_type,
            episodes=normalized_specs,
            series_id=clean_series_id,
            series_title=series_title or clean_batch_id,
            series_logline=series_logline,
            approve=approve_in_registry,
            session_id=session_id,
        )
        cr.save_registry_atomic(rdata, rp, sp_path)

    return {
        "batch_id": clean_batch_id,
        "batch_dir": str(bdir).replace("\\", "/"),
        "manifest_path": str(mf_path).replace("\\", "/"),
        "total_episodes": total,
        "episode_order": ep_order,
        "tts_provider": frozen_provider,
        "tts": batch_tts_meta,
        "files_created_count": len(scaffolded_files),
        "registry_summary": reg_summary,
    }


def get_resume_voice_state(
    batch_dir: str | Path,
    *,
    requested_voice_id: str | None = None,
) -> dict[str, Any]:
    """Read-only resume check returning preserved manifest voice without re-asking or mutating legacy batches."""
    manifest, mf_path = load_manifest(batch_dir)
    if is_geraikita_batch_manifest(manifest):
        tts_cfg = assert_batch_voice_unchanged(manifest, requested_voice_id)
        return {
            "batch_id": manifest["batch_id"],
            "manifest_path": str(mf_path).replace("\\", "/"),
            "provider_kind": "geraikita",
            "needs_voice_selection": False,
            "voice_locked": True,
            "has_partial_or_complete_tts": has_partial_or_complete_tts(manifest),
            "tts": tts_cfg,
        }
    if requested_voice_id is not None:
        assert_batch_voice_unchanged(manifest, requested_voice_id)
    return {
        "batch_id": manifest["batch_id"],
        "manifest_path": str(mf_path).replace("\\", "/"),
        "provider_kind": "legacy_without_tts_metadata",
        "needs_voice_selection": needs_batch_voice_selection(manifest),
        "voice_locked": True,
        "has_partial_or_complete_tts": has_partial_or_complete_tts(manifest),
        "tts": None,
    }


def _make_quota_and_cache(
    *,
    quota_config_path: str | Path = DEFAULT_QUOTA_CONFIG_PATH,
    cache_dir: str | Path = DEFAULT_TTS_CACHE_DIR,
    quota_manager: QuotaManager | None = None,
    cache: TTSAudioCache | None = None,
) -> tuple[QuotaManager, TTSAudioCache]:
    if quota_manager is None:
        qp = Path(quota_config_path)
        qcfg = QuotaConfig.from_json_file(qp) if qp.is_file() else QuotaConfig.unconfigured_default()
        quota_manager = QuotaManager(qcfg)
    if cache is None:
        cache = TTSAudioCache(cache_dir)
    return quota_manager, cache


def tts_preflight(
    batch_dir: str | Path,
    *,
    model: str = PRIMARY_MODEL,
    respect_reserve: bool = True,
    allow_flash_lite: bool = False,
    quota_config_path: str | Path = DEFAULT_QUOTA_CONFIG_PATH,
    cache_dir: str | Path = DEFAULT_TTS_CACHE_DIR,
    quota_manager: QuotaManager | None = None,
    cache: TTSAudioCache | None = None,
    save_to_manifest: bool = True,
) -> dict[str, Any]:
    """Compute batch-wide offline TTS cache + quota projection (ZERO API calls)."""
    manifest, mf_path = load_manifest(batch_dir)
    if is_geraikita_batch_manifest(manifest):
        tts_cfg = get_batch_tts_config(manifest)
        assert tts_cfg is not None
        gk_cache = GeraiKitaChunkCache(cache_dir)
        scripted_items: list[dict[str, Any]] = []
        existing_wav_count = 0
        unscripted_count = 0
        extra_entries: list[dict[str, Any]] = []
        for eid in manifest["episode_order"]:
            ep_cfg = EpisodeConfig.load(manifest["episodes"][eid]["episode_config_path"])
            raw_wav = Path(ep_cfg.audio_raw_path)
            if raw_wav.is_file() and raw_wav.stat().st_size > 44:
                existing_wav_count += 1
                extra_entries.append(
                    {
                        "episode_id": eid,
                        "category_id": ep_cfg.story_type,
                        "voice_id": tts_cfg["voice_id"],
                        "voice_name": tts_cfg["voice_name"],
                        "state": "existing_wav_present",
                        "chunk_count": 0,
                        "cache_hit_chunks": 0,
                        "planned_live_requests": 0,
                        "estimated_gp_uncached": 0,
                    }
                )
                continue
            vd_path = Path(ep_cfg.voice_direction_path)
            vd = load_voice_direction(vd_path) if vd_path.is_file() else {}
            txt = str(vd.get("tts_transcript") or "").strip()
            if not txt:
                unscripted_count += 1
                extra_entries.append(
                    {
                        "episode_id": eid,
                        "category_id": ep_cfg.story_type,
                        "voice_id": tts_cfg["voice_id"],
                        "voice_name": tts_cfg["voice_name"],
                        "state": "planned_not_scripted",
                        "chunk_count": 1,
                        "cache_hit_chunks": 0,
                        "planned_live_requests": 1,
                        "estimated_gp_uncached": GERAIKITA_COST_GP_PER_REQUEST,
                    }
                )
                continue
            scripted_items.append(
                {
                    "episode_id": eid,
                    "story_type": ep_cfg.story_type,
                    "text": txt,
                }
            )
        est = estimate_geraikita_batch_cost(
            scripted_items,
            batch_voice=tts_cfg["voice_id"],
            manifest_tts=tts_cfg,
            batch_type=str(manifest.get("batch_type") or "standalone"),
            batch_story_type=manifest.get("story_type"),
            cache=gk_cache,
        )
        live_needed = int(est["total_planned_live_requests"]) + unscripted_count
        proj: dict[str, Any] = {
            **est,
            "checked_at_utc": utc_now_iso(),
            "tts": tts_cfg,
            "total_episodes": len(manifest["episode_order"]),
            "existing_wav_count": existing_wav_count,
            "unscripted_episode_count": unscripted_count,
            "cache_hit_count": int(est["total_cache_hit_chunks"]),
            "live_requests_needed": live_needed,
            "estimated_gp_total_uncached": live_needed * GERAIKITA_COST_GP_PER_REQUEST,
            "capacity_sufficient_local_ledger": True,
            "capacity_reason": (
                f"GeraiKita GP estimate: {live_needed} request(s) * {GERAIKITA_COST_GP_PER_REQUEST} GP = "
                f"{live_needed * GERAIKITA_COST_GP_PER_REQUEST} GP (verify actual GP balance in GeraiKita)."
            ),
            "episodes": est["episodes"] + extra_entries,
        }
        if save_to_manifest:
            manifest["tts_preflight"] = proj
            save_manifest(manifest, mf_path)
        return proj

    qm, c = _make_quota_and_cache(
        quota_config_path=quota_config_path,
        cache_dir=cache_dir,
        quota_manager=quota_manager,
        cache=cache,
    )
    ep_items = []
    for eid in manifest["episode_order"]:
        ep_cfg = EpisodeConfig.load(manifest["episodes"][eid]["episode_config_path"])
        ep_items.append(
            {
                "episode_id": eid,
                "audio_raw_path": ep_cfg.audio_raw_path,
                "voice_direction_path": ep_cfg.voice_direction_path,
            }
        )
    proj = plan_batch_tts(
        ep_items,
        cache=c,
        quota_manager=qm,
        model=model,
        respect_reserve=respect_reserve,
        allow_flash_lite=allow_flash_lite,
    )
    if save_to_manifest:
        manifest["tts_preflight"] = proj
        save_manifest(manifest, mf_path)
    return proj


def authorize_batch_tts(
    batch_dir: str | Path,
    *,
    authorized_by: str = "user_explicit_batch_approval",
    max_live_requests: int | None = None,
    model: str | None = None,
    voice: str | None = None,
    respect_reserve: bool = True,
    allow_flash_lite: bool = False,
    allow_unverified_multiblock: bool = False,
    notes: str = "",
    quota_config_path: str | Path = DEFAULT_QUOTA_CONFIG_PATH,
    cache_dir: str | Path = DEFAULT_TTS_CACHE_DIR,
    quota_manager: QuotaManager | None = None,
    cache: TTSAudioCache | None = None,
    enforce_quota_capacity: bool = True,
) -> dict[str, Any]:
    """Grant ONE batch-level TTS authorization covering all episodes in `batch_manifest.json`."""
    manifest, mf_path = load_manifest(batch_dir)
    if is_geraikita_batch_manifest(manifest):
        if model is not None and str(model).strip() != GERAIKITA_MODEL:
            raise BatchOrchestratorError(
                f"GeraiKita batch '{manifest['batch_id']}' requires model '{GERAIKITA_MODEL}', got {model!r}."
            )
        try:
            tts_cfg = assert_batch_voice_unchanged(manifest, voice)
        except ManifestStateError as exc:
            raise BatchOrchestratorError(str(exc)) from exc
        assert tts_cfg is not None
        proj = tts_preflight(
            batch_dir,
            cache_dir=cache_dir,
            save_to_manifest=False,
        )
        needed = int(proj["live_requests_needed"])
        budget = needed if max_live_requests is None else int(max_live_requests)
        gk_auth = GeraiKitaBatchAuthorization(
            batch_id=manifest["batch_id"],
            authorized=True,
            authorized_by=authorized_by,
            authorized_at_utc=utc_now_iso(),
            provider=GERAIKITA_PROVIDER,
            model=GERAIKITA_MODEL,
            voice_id=tts_cfg["voice_id"],
            voice_name=tts_cfg["voice_name"],
            max_live_requests=budget,
            estimated_max_gp=budget * GERAIKITA_COST_GP_PER_REQUEST,
            allowed_episode_ids=list(manifest["episode_order"]),
            notes=notes,
        ).to_dict()
        gk_auth["voice"] = tts_cfg["voice_id"]
        gk_auth["dispatched_live_episodes"] = []
        gk_auth["cache_hit_episodes"] = []
        manifest["tts_preflight"] = proj
        manifest["tts_authorization"] = gk_auth
        save_manifest(manifest, mf_path)
        return {
            "batch_id": manifest["batch_id"],
            "tts": tts_cfg,
            "tts_authorization": manifest["tts_authorization"],
            "tts_preflight": proj,
        }

    eff_model = model or PRIMARY_MODEL
    eff_voice = voice or PRIMARY_VOICE_CANDIDATE
    proj = tts_preflight(
        batch_dir,
        model=eff_model,
        respect_reserve=respect_reserve,
        allow_flash_lite=allow_flash_lite,
        quota_config_path=quota_config_path,
        cache_dir=cache_dir,
        quota_manager=quota_manager,
        cache=cache,
        save_to_manifest=False,
    )
    needed = int(proj["live_requests_needed"])
    budget = needed if max_live_requests is None else int(max_live_requests)
    if enforce_quota_capacity and budget > 0 and not proj["capacity_sufficient_local_ledger"]:
        raise BatchOrchestratorError(
            f"Cannot authorize {budget} live TTS request(s): {proj['capacity_reason']}"
        )

    auth = BatchTTSAuthorization(
        batch_id=manifest["batch_id"],
        authorized=True,
        authorized_by=authorized_by,
        authorized_at_utc=utc_now_iso(),
        model=eff_model,
        voice=eff_voice,
        max_live_requests=budget,
        allowed_episode_ids=list(manifest["episode_order"]),
        allow_flash_lite=allow_flash_lite,
        allow_unverified_multiblock=allow_unverified_multiblock,
        respect_reserve=respect_reserve,
        notes=notes,
    )
    manifest["tts_preflight"] = proj
    manifest["tts_authorization"] = auth.to_dict()
    save_manifest(manifest, mf_path)
    return {
        "batch_id": manifest["batch_id"],
        "tts_authorization": manifest["tts_authorization"],
        "tts_preflight": proj,
    }


def build_single_episode(
    batch_dir: str | Path,
    episode_id: str,
    *,
    tts_mode: str = "dry-run",
    quota_config_path: str | Path = DEFAULT_QUOTA_CONFIG_PATH,
    cache_dir: str | Path = DEFAULT_TTS_CACHE_DIR,
    quota_manager: QuotaManager | None = None,
    cache: TTSAudioCache | None = None,
    tts_transport: InteractionsTransport | None = None,
    geraikita_transport: GeraiKitaTransportFn | None = None,
    geraikita_api_key: str | None = None,
    requested_voice_id: str | None = None,
    transcribe_fn: TranscribeFn | None = None,
    subtitle_export_fn: SubtitleExportFn | None = None,
    register_comp_fn: RegisterCompFn | None = None,
    mixing_config_path: Path = DEFAULT_MIXING_CONFIG_PATH,
    audio_library_root: Path = DEFAULT_AUDIO_LIBRARY_ROOT,
    kit_root: Path | None = None,
    use_ffmpeg_audio: bool = True,
    copy_audio_to_public: bool = True,
    ensure_scene_stub: bool = True,
    force: bool = False,
    validate_with_sdk_schema: bool = True,
) -> dict[str, Any]:
    """Build all assets & Remotion registration for ONE episode (ZERO MP4 render!)."""
    manifest, mf_path = load_manifest(batch_dir)
    if episode_id not in manifest["episodes"]:
        raise BatchOrchestratorError(f"Unknown episode_id '{episode_id}' in batch '{manifest['batch_id']}'")

    ep_entry = manifest["episodes"][episode_id]
    try:
        batch_tts_cfg = assert_batch_voice_unchanged(manifest, requested_voice_id)
    except ManifestStateError as exc:
        raise BatchOrchestratorError(str(exc)) from exc

    cur = ep_entry["production_status"]
    if not force and cur in {"BUILT", "VALIDATED", "QUEUED", "RENDERED", "QA_PASSED"}:
        return {"episode_id": episode_id, "action": "skipped_already_built", "production_status": cur}

    qm, c = _make_quota_and_cache(
        quota_config_path=quota_config_path,
        cache_dir=cache_dir,
        quota_manager=quota_manager,
        cache=cache,
    )
    ep_cfg = EpisodeConfig.load(ep_entry["episode_config_path"])
    kroot = Path(kit_root or manifest.get("kit_root") or CARTOON_KIT_ROOT).resolve()
    raw_auth = manifest.get("tts_authorization") or {"batch_id": manifest["batch_id"]}
    gk_auth: GeraiKitaBatchAuthorization | None = None
    batch_auth: BatchTTSAuthorization | None = None
    prev_live_eps = [str(x) for x in (raw_auth.get("dispatched_live_episodes") or [])]
    prev_cache_eps = [str(x) for x in (raw_auth.get("cache_hit_episodes") or [])]
    if batch_tts_cfg is not None:
        gk_auth = GeraiKitaBatchAuthorization.from_dict(raw_auth)
        if gk_auth.voice_id and gk_auth.voice_id != batch_tts_cfg["voice_id"]:
            raise BatchOrchestratorError(
                f"Batch authorization voice mismatch: auth={gk_auth.voice_id!r}, "
                f"manifest.tts={batch_tts_cfg['voice_id']!r}."
            )
    else:
        batch_auth = BatchTTSAuthorization.from_dict(raw_auth)
    reg_p = Path(manifest["registry_path"]) if manifest.get("registry_path") else None

    def _sync_auth_to_manifest(tts_info: Mapping[str, Any] | None = None) -> None:
        if gk_auth is not None and batch_tts_cfg is not None:
            ad = gk_auth.to_dict()
            ad["voice"] = batch_tts_cfg["voice_id"]
            if tts_info:
                if int(tts_info.get("live_calls_made") or 0) > 0 and episode_id not in prev_live_eps:
                    prev_live_eps.append(episode_id)
                elif tts_info.get("cache_hit") and episode_id not in prev_cache_eps:
                    prev_cache_eps.append(episode_id)
            ad["dispatched_live_episodes"] = list(prev_live_eps)
            ad["cache_hit_episodes"] = list(prev_cache_eps)
            manifest["tts_authorization"] = ad
        elif batch_auth is not None:
            manifest["tts_authorization"] = batch_auth.to_dict()

    transition_episode_state(manifest, episode_id, "BUILDING", allow_same=True)
    save_manifest(manifest, mf_path)
    _sync_registry_status(reg_p, DEFAULT_REGISTRY_SCHEMA_PATH, episode_id, production_status="BUILDING")

    try:
        res = build_episode_assets(
            ep_cfg,
            cache=c,
            quota_manager=qm,
            tts_mode=tts_mode,
            batch_auth=batch_auth,
            tts_transport=tts_transport,
            batch_tts=batch_tts_cfg,
            geraikita_cache_dir=cache_dir,
            geraikita_auth=gk_auth,
            geraikita_transport=geraikita_transport,
            geraikita_batches_root=mf_path.parent.parent,
            geraikita_api_key=geraikita_api_key,
            transcribe_fn=transcribe_fn,
            subtitle_export_fn=subtitle_export_fn,
            register_comp_fn=register_comp_fn,
            mixing_config_path=mixing_config_path,
            audio_library_root=audio_library_root,
            kit_root=kroot,
            use_ffmpeg_audio=use_ffmpeg_audio,
            copy_audio_to_public=copy_audio_to_public,
            ensure_scene_stub=ensure_scene_stub,
            force=force,
            validate_with_sdk_schema=validate_with_sdk_schema,
        )
        tts_step_info = res["steps"].get("tts")
        _sync_auth_to_manifest(tts_step_info)
        ep_entry["steps_completed"] = res["steps_completed"]
        ep_entry["duration_seconds"] = res["duration_seconds"]
        ep_entry["tts_request_info"] = tts_step_info
        ep_entry["tts_status"] = (
            "CACHE_HIT" if (tts_step_info or {}).get("cache_hit") else "SYNTHESIZED"
        )
        transition_episode_state(manifest, episode_id, "BUILT")
        save_manifest(manifest, mf_path)
        _sync_registry_status(reg_p, DEFAULT_REGISTRY_SCHEMA_PATH, episode_id, production_status="BUILT")
        return {"episode_id": episode_id, "action": "built", "production_status": "BUILT", "details": res}
    except TTSDailyQuotaExhaustedError as exc:
        _sync_auth_to_manifest()
        ep_entry["tts_status"] = "PENDING_QUOTA"
        transition_episode_state(
            manifest,
            episode_id,
            "PENDING_QUOTA",
            stage="tts",
            error_message=str(exc),
        )
        save_manifest(manifest, mf_path)
        _sync_registry_status(
            reg_p,
            DEFAULT_REGISTRY_SCHEMA_PATH,
            episode_id,
            production_status="PENDING_QUOTA",
            legacy_status="pending_quota",
        )
        raise
    except Exception as exc:
        _sync_auth_to_manifest()
        transition_episode_state(
            manifest,
            episode_id,
            "BUILD_FAILED",
            stage="build",
            error_message=str(exc),
        )
        save_manifest(manifest, mf_path)
        _sync_registry_status(reg_p, DEFAULT_REGISTRY_SCHEMA_PATH, episode_id, production_status="BUILD_FAILED")
        raise


def build_all_episodes(
    batch_dir: str | Path,
    *,
    tts_mode: str = "dry-run",
    continue_on_error: bool = True,
    stop_on_quota_exhausted: bool = True,
    **kwargs: Any,
) -> dict[str, Any]:
    """Automatically build Part 1 -> Part N one by one. ZERO MP4 render, ZERO per-part prompts."""
    manifest, _ = load_manifest(batch_dir)
    built: list[str] = []
    skipped: list[str] = []
    failed: list[dict[str, str]] = []
    quota_halted = False

    for eid in manifest["episode_order"]:
        try:
            r = build_single_episode(batch_dir, eid, tts_mode=tts_mode, **kwargs)
            if r["action"] == "skipped_already_built":
                skipped.append(eid)
            else:
                built.append(eid)
        except TTSDailyQuotaExhaustedError as exc:
            failed.append({"episode_id": eid, "error": str(exc), "reason": "quota_exhausted"})
            if stop_on_quota_exhausted:
                quota_halted = True
                break
        except Exception as exc:
            failed.append({"episode_id": eid, "error": str(exc), "reason": "build_error"})
            if not continue_on_error:
                break

    manifest_after, _ = load_manifest(batch_dir)
    return {
        "batch_id": manifest_after["batch_id"],
        "batch_status": manifest_after["batch_status"],
        "rendered_any_mp4": False,
        "built": built,
        "skipped": skipped,
        "failed": failed,
        "quota_halted": quota_halted,
    }


def validate_batch(
    batch_dir: str | Path,
    *,
    require_composition_in_index: Path | None = None,
    max_duration_s: float = 90.0,
) -> dict[str, Any]:
    """PHASE 3 — Validate ALL episodes before render queue can activate (BUILD-ALL-FIRST)."""
    bdir = Path(batch_dir).resolve()
    manifest, mf_path = load_manifest(bdir)
    reg_p = Path(manifest["registry_path"]) if manifest.get("registry_path") else None

    all_built, built_blockers = check_all_episodes_built(manifest)
    global_errors: list[str] = list(built_blockers)
    per_episode: dict[str, dict[str, Any]] = {}

    expected_gk_voice: str | None = None
    if is_geraikita_batch_manifest(manifest):
        try:
            gk_cfg = get_batch_tts_config(manifest)
            expected_gk_voice = gk_cfg["voice_id"] if gk_cfg else None
        except ManifestStateError as exc:
            global_errors.append(f"batch_tts_metadata: {exc}")

    seen_comp_ids: set[str] = set()
    seen_out_paths: set[str] = set()
    seen_ep_dirs: set[str] = set()

    indexed_comp_ids: set[str] | None = None
    if require_composition_in_index is not None:
        if not require_composition_in_index.is_file():
            global_errors.append(f"Composition registry index missing: {require_composition_in_index}")
            indexed_comp_ids = set()
        else:
            idx_data = json.loads(require_composition_in_index.read_text(encoding="utf-8"))
            indexed_comp_ids = {str(e.get("id")) for e in (idx_data.get("entries") or [])}

    for eid in manifest["episode_order"]:
        ep_entry = manifest["episodes"][eid]
        ep_errors: list[str] = []
        cfg_p = Path(ep_entry["episode_config_path"])
        if not cfg_p.is_file():
            ep_errors.append(f"Missing episode_config.json: {cfg_p}")
            per_episode[eid] = {"valid": False, "errors": ep_errors}
            continue

        ep = EpisodeConfig.load(cfg_p)

        # Uniqueness & anti-conflict checks
        if ep.composition_id in seen_comp_ids:
            ep_errors.append(f"Duplicate composition_id '{ep.composition_id}'")
        seen_comp_ids.add(ep.composition_id)

        out_norm = str(Path(ep.output_mp4_path).resolve()).lower()
        if out_norm in seen_out_paths:
            ep_errors.append(f"Duplicate output_mp4_path '{ep.output_mp4_path}' (each part must have its own MP4)")
        seen_out_paths.add(out_norm)

        dir_norm = str(Path(ep.episode_directory).resolve()).lower()
        if dir_norm in seen_ep_dirs:
            ep_errors.append(f"Duplicate episode_directory '{ep.episode_directory}'")
        seen_ep_dirs.add(dir_norm)

        # Required build artifact checks
        required_files = [
            ("script", ep.script_path),
            ("voice_direction", ep.voice_direction_path),
            ("narration_raw_wav", ep.audio_raw_path),
            ("audio_cue_sheet", ep.audio_cue_sheet_path),
            ("audio_final_mix", ep.audio_mix_path),
            ("words_json", ep.words_path),
            ("words_ts", ep.words_ts_path),
            ("shots_json", ep.shots_path),
            ("timeline_json", ep.timeline_path),
            ("timeline_ts", ep.timeline_ts_path),
            ("subtitle_audit", ep.subtitle_audit_path),
            ("scene_module", ep.scene_module_path),
        ]
        for label, fpath in required_files:
            fp = Path(fpath)
            if not fp.is_file() or fp.stat().st_size == 0:
                ep_errors.append(f"Missing or empty {label}: {fp}")

        # Deep semantic checks when files exist
        if Path(ep.voice_direction_path).is_file():
            vd_loaded = load_voice_direction(ep.voice_direction_path)
            vd_errs = validate_voice_direction(vd_loaded)
            ep_errors.extend(f"voice_direction: {e}" for e in vd_errs)
            if expected_gk_voice is not None and is_geraikita_provider(vd_loaded.get("provider")):
                vd_vid = str(vd_loaded.get("voice_id") or "").strip().lower()
                if vd_vid != expected_gk_voice:
                    ep_errors.append(
                        f"voice_consistency: voice_direction voice_id={vd_vid!r} != batch voice_id={expected_gk_voice!r}"
                    )
        if expected_gk_voice is not None:
            tinfo = ep_entry.get("tts_request_info")
            if isinstance(tinfo, Mapping):
                ti_vid = str(tinfo.get("voice_id") or "").strip().lower()
                if ti_vid and ti_vid != expected_gk_voice:
                    ep_errors.append(
                        f"voice_consistency: tts_request_info voice_id={ti_vid!r} != batch voice_id={expected_gk_voice!r}"
                    )
                for c_idx, cv in enumerate(tinfo.get("chunk_voices") or []):
                    if str(cv).strip().lower() != expected_gk_voice:
                        ep_errors.append(
                            f"voice_consistency: chunk #{c_idx} voice={cv!r} != batch voice_id={expected_gk_voice!r}"
                        )
            meta_p = Path(ep.audio_meta_path)
            if meta_p.is_file():
                ameta = json.loads(meta_p.read_text(encoding="utf-8"))
                if is_geraikita_provider(ameta.get("provider")):
                    am_vid = str(ameta.get("voice_id") or "").strip().lower()
                    if am_vid != expected_gk_voice:
                        ep_errors.append(
                            f"voice_consistency: narration_meta voice_id={am_vid!r} != batch voice_id={expected_gk_voice!r}"
                        )
                    for c_idx, cv in enumerate(ameta.get("chunk_voices") or []):
                        if str(cv).strip().lower() != expected_gk_voice:
                            ep_errors.append(
                                f"voice_consistency: narration_meta chunk #{c_idx} voice={cv!r} != batch voice_id={expected_gk_voice!r}"
                            )
        if Path(ep.words_path).is_file():
            wm = json.loads(Path(ep.words_path).read_text(encoding="utf-8"))
            ep_errors.extend(f"words.json: {e}" for e in validate_words_manifest(wm))
        if Path(ep.shots_path).is_file():
            sm = json.loads(Path(ep.shots_path).read_text(encoding="utf-8"))
            se, _sw = validate_shots_manifest(sm, max_duration_s=max_duration_s)
            ep_errors.extend(f"shots.json: {e}" for e in se)
        if Path(ep.audio_cue_sheet_path).is_file():
            cs = json.loads(Path(ep.audio_cue_sheet_path).read_text(encoding="utf-8"))
            ep_errors.extend(f"audio_cue_sheet: {e}" for e in validate_audio_cue_sheet(cs, max_duration_s=max_duration_s))
        if Path(ep.timeline_path).is_file():
            tl = json.loads(Path(ep.timeline_path).read_text(encoding="utf-8"))
            if not (tl.get("validation") or {}).get("valid", False):
                ep_errors.append(f"timeline.json invalid: {(tl.get('validation') or {}).get('errors')}")
            if float(tl.get("duration_seconds") or 0.0) > max_duration_s:
                ep_errors.append(f"timeline duration {tl.get('duration_seconds')}s > {max_duration_s}s")
        if Path(ep.subtitle_audit_path).is_file():
            sa = json.loads(Path(ep.subtitle_audit_path).read_text(encoding="utf-8"))
            if sa.get("background_mode") != "none":
                ep_errors.append("subtitle_audit: background_mode must be 'none' (no-box rule)")
            if int(sa.get("safe_zone_clip_errors", 1)) != 0:
                ep_errors.append(f"subtitle_audit: safe_zone_clip_errors={sa.get('safe_zone_clip_errors')}")
            if not sa.get("drift_ok", False):
                ep_errors.append("subtitle_audit: drift_ok is false")
        if Path(ep.audio_mix_report_path).is_file():
            mr = json.loads(Path(ep.audio_mix_report_path).read_text(encoding="utf-8"))
            if (mr.get("provenance") or {}).get("legacy_quarantine_used"):
                ep_errors.append("audio_mix_report: legacy/quarantined audio asset was used!")

        sub_dir = Path(ep.subtitles_dir)
        if not list(sub_dir.glob("*.srt")):
            ep_errors.append(f"Missing exported .srt subtitle in {sub_dir}")
        if not list(sub_dir.glob("*.vtt")):
            ep_errors.append(f"Missing exported .vtt subtitle in {sub_dir}")

        if indexed_comp_ids is not None and ep.composition_id not in indexed_comp_ids:
            ep_errors.append(f"Composition '{ep.composition_id}' not registered in Remotion index")

        # Update episode validation state (do NOT downgrade already QA_PASSED episodes on re-validate)
        ep_valid = len(ep_errors) == 0
        cur_st = ep_entry["production_status"]
        if ep_valid and cur_st in {"BUILT", "VALIDATION_FAILED"}:
            transition_episode_state(manifest, eid, "VALIDATED")
            _sync_registry_status(reg_p, DEFAULT_REGISTRY_SCHEMA_PATH, eid, production_status="VALIDATED")
        elif not ep_valid and cur_st in {"BUILT", "VALIDATED"}:
            transition_episode_state(
                manifest,
                eid,
                "VALIDATION_FAILED",
                stage="batch_validation",
                error_message="; ".join(ep_errors[:5]),
            )
            _sync_registry_status(reg_p, DEFAULT_REGISTRY_SCHEMA_PATH, eid, production_status="VALIDATION_FAILED")
        elif not ep_valid:
            ep_entry["validation_status"] = "FAILED"

        per_episode[eid] = {
            "valid": ep_valid,
            "composition_id": ep.composition_id,
            "output_path": ep.output_mp4_path,
            "production_status": ep_entry["production_status"],
            "errors": ep_errors,
        }

    batch_valid = (
        all_built
        and len(global_errors) == 0
        and len(per_episode) == len(manifest["episode_order"])
        and all(v["valid"] for v in per_episode.values())
    )

    save_manifest(manifest, mf_path)
    qpath = write_render_queue_file(manifest, bdir) if batch_valid else None

    return {
        "batch_id": manifest["batch_id"],
        "valid": batch_valid,
        "ready_for_render_queue": batch_valid,
        "all_episodes_built": all_built,
        "batch_status": manifest["batch_status"],
        "render_queue_path": str(qpath).replace("\\", "/") if qpath else None,
        "global_errors": global_errors,
        "episodes": per_episode,
    }


def package_batch_to_siap_upload(
    batch_dir: str | Path,
    *,
    siap_upload_root: str | Path | None = None,
    metadata_path: str | Path | None = None,
    metadata_overrides: Mapping[str, Any] | None = None,
    batch_title: str | None = None,
    verify_ffprobe: bool = False,
    overwrite_metadata_txt: bool = False,
    migrate_unnumbered_copies: bool = False,
    raise_on_error: bool = True,
) -> dict[str, Any]:
    """Package a fully `QA_PASSED` batch into `SIAP_UPLOAD/<Batch Folder>/` (1 folder, numbered MP4s, 1 TXT)."""
    return package_batch(
        batch_dir,
        siap_upload_root=siap_upload_root,
        metadata_path=metadata_path,
        metadata_overrides=metadata_overrides,
        batch_title=batch_title,
        verify_ffprobe=verify_ffprobe,
        overwrite_metadata_txt=overwrite_metadata_txt,
        migrate_unnumbered_copies=migrate_unnumbered_copies,
        raise_on_error=raise_on_error,
    )


def run_render_queue(
    batch_dir: str | Path,
    *,
    renderer_fn: RendererFn | None = None,
    qa_fn: QAFn | None = None,
    continue_on_error: bool = True,
    keep_intermediates: bool | None = None,
    temp_root: Path | None = None,
    dry_run: bool = False,
    auto_package: bool = True,
    siap_upload_root: str | Path | None = None,
    metadata_path: str | Path | None = None,
    metadata_overrides: Mapping[str, Any] | None = None,
    batch_title: str | None = None,
    verify_package_ffprobe: bool = False,
    requested_voice_id: str | None = None,
) -> dict[str, Any]:
    """Execute sequential render queue, auto-package to `SIAP_UPLOAD` once all QA pass, and write final report."""
    bdir = Path(batch_dir).resolve()
    manifest_before, _ = load_manifest(bdir)
    try:
        assert_batch_voice_unchanged(manifest_before, requested_voice_id)
    except ManifestStateError as exc:
        raise BatchOrchestratorError(str(exc)) from exc
    reg_p = Path(manifest_before["registry_path"]) if manifest_before.get("registry_path") else None

    def _on_change(eid: str, st: str) -> None:
        m_now, _ = load_manifest(bdir)
        ep = m_now["episodes"][eid]
        leg = "rendered" if st == "QA_PASSED" else None
        outp = ep["output_path"] if st == "QA_PASSED" else None
        _sync_registry_status(
            reg_p,
            DEFAULT_REGISTRY_SCHEMA_PATH,
            eid,
            production_status=st,
            legacy_status=leg,
            output_path=outp,
        )

    res = execute_sequential_render_queue(
        bdir,
        renderer_fn=renderer_fn,
        qa_fn=qa_fn,
        continue_on_error=continue_on_error,
        keep_intermediates=keep_intermediates,
        temp_root=temp_root,
        dry_run=dry_run,
        on_status_change=_on_change if not dry_run else None,
    )
    if not dry_run:
        if auto_package:
            if res.get("all_verified"):
                pkg_res = package_batch_to_siap_upload(
                    bdir,
                    siap_upload_root=siap_upload_root,
                    metadata_path=metadata_path,
                    metadata_overrides=metadata_overrides,
                    batch_title=batch_title,
                    verify_ffprobe=verify_package_ffprobe,
                    raise_on_error=False,
                )
                res["packaging"] = pkg_res
                res["packaging_completed"] = pkg_res.get("status") == "COMPLETED"
            else:
                res["packaging"] = {
                    "status": "SKIPPED_NOT_ALL_QA_PASSED",
                    "batch_id": res["batch_id"],
                    "all_sha256_verified": False,
                    "reason": "Packaging blocked until every episode in batch achieves QA_PASSED.",
                }
                res["packaging_completed"] = False
        else:
            res["packaging"] = {"status": "SKIPPED_BY_OPTION", "batch_id": res["batch_id"]}
            res["packaging_completed"] = False

        res["ready_for_upload"] = bool(res.get("all_verified") and res.get("packaging_completed"))
        rep = generate_report(bdir)
        res["batch_qa_report_path"] = rep["batch_qa_report_path"]
        res["final_report_path"] = rep["final_report_path"]
    return res


def generate_report(batch_dir: str | Path) -> dict[str, Any]:
    """Generate final batch QA JSON & Markdown report from current `batch_manifest.json`."""
    bdir = Path(batch_dir).resolve()
    manifest, mf_path = load_manifest(bdir)
    json_p, md_p = write_batch_qa_and_final_report(manifest, bdir)
    manifest["batch_qa_report_path"] = str(json_p).replace("\\", "/")
    manifest["final_report_path"] = str(md_p).replace("\\", "/")
    save_manifest(manifest, mf_path)
    pkg = manifest.get("packaging") or {}
    return {
        "batch_id": manifest["batch_id"],
        "batch_status": manifest["batch_status"],
        "all_verified": manifest["batch_status"] == "COMPLETED_VERIFIED",
        "packaging_status": pkg.get("status"),
        "ready_for_upload": bool(
            manifest["batch_status"] == "COMPLETED_VERIFIED" and pkg.get("status") == "COMPLETED"
        ),
        "batch_qa_report_path": str(json_p).replace("\\", "/"),
        "final_report_path": str(md_p).replace("\\", "/"),
    }


def cleanup_batch(
    batch_dir: str | Path,
    *,
    keep_intermediates: bool | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    manifest, mf_path = load_manifest(batch_dir)
    troot = Path(manifest.get("temp_root") or DEFAULT_REMOTION_TMP_ROOT)
    res = cleanup_batch_intermediates(
        manifest,
        temp_root=troot,
        keep_intermediates=keep_intermediates,
        dry_run=dry_run,
    )
    if not dry_run:
        save_manifest(manifest, mf_path)
    return res


def run_automated_batch(
    batch_dir: str | Path,
    *,
    tts_mode: str = "dry-run",
    renderer_fn: RendererFn | None = None,
    qa_fn: QAFn | None = None,
    continue_on_error: bool = True,
    keep_intermediates: bool | None = None,
    require_composition_in_index: Path | None = None,
    dry_run_render: bool = False,
    auto_package: bool = True,
    siap_upload_root: str | Path | None = None,
    metadata_path: str | Path | None = None,
    metadata_overrides: Mapping[str, Any] | None = None,
    batch_title: str | None = None,
    verify_package_ffprobe: bool = False,
    build_kwargs: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Full automated post-approval pipeline: BUILD ALL -> VALIDATE ALL -> RENDER SEQUENTIALLY -> AUTO QA -> AUTO PACKAGE -> REPORT."""
    b_res = build_all_episodes(
        batch_dir,
        tts_mode=tts_mode,
        continue_on_error=continue_on_error,
        **dict(build_kwargs or {}),
    )
    v_res = validate_batch(
        batch_dir,
        require_composition_in_index=require_composition_in_index,
    )
    if not v_res["valid"]:
        rep = generate_report(batch_dir)
        return {
            "phase_stopped": "validation",
            "build": b_res,
            "validation": v_res,
            "render_queue": None,
            "packaging": None,
            "packaging_completed": False,
            "ready_for_upload": False,
            "report": rep,
            "all_verified": False,
        }
    rq_res = run_render_queue(
        batch_dir,
        renderer_fn=renderer_fn,
        qa_fn=qa_fn,
        continue_on_error=continue_on_error,
        keep_intermediates=keep_intermediates,
        dry_run=dry_run_render,
        auto_package=auto_package,
        siap_upload_root=siap_upload_root,
        metadata_path=metadata_path,
        metadata_overrides=metadata_overrides,
        batch_title=batch_title,
        verify_package_ffprobe=verify_package_ffprobe,
    )
    rep = generate_report(batch_dir)
    pkg_completed = bool(rq_res.get("packaging_completed", False)) if not dry_run_render else False
    return {
        "phase_stopped": None,
        "build": b_res,
        "validation": v_res,
        "render_queue": rq_res,
        "packaging": rq_res.get("packaging"),
        "packaging_completed": pkg_completed,
        "ready_for_upload": bool(rep["all_verified"] and pkg_completed),
        "report": rep,
        "all_verified": bool(rep["all_verified"]),
    }
