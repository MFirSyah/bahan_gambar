"""CLI for the Automated Multi-Episode Batch Production System (`python -m pipeline`)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from tts.config import PRIMARY_MODEL, PRIMARY_VOICE_CANDIDATE

from .config import (
    BATCHES_ROOT,
    DEFAULT_QUOTA_CONFIG_PATH,
    DEFAULT_REGISTRY_PATH,
    DEFAULT_SIAP_UPLOAD_ROOT,
    DEFAULT_TTS_CACHE_DIR,
    DEFAULT_VIDEO_CONFIG_PATH,
    EpisodeConfig,
)
from .manifest import load_manifest, save_manifest
from .orchestrator import (
    authorize_batch_tts,
    build_all_episodes,
    build_single_episode,
    cleanup_batch,
    create_batch,
    generate_report,
    package_batch_to_siap_upload,
    run_automated_batch,
    run_render_queue,
    tts_preflight,
    validate_batch,
)
from .packager import package_single_episode, verify_packaged_batch
from .qa_runner import run_episode_qa, verify_asset_manifest
from .render_queue import reconcile_stale_rendering_episode


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m pipeline",
        description="Antigravity 3D Shorts Studio — Automated Batch Orchestrator (Build-All-First, Render-at-the-End).",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    cb = sub.add_parser("create-batch", help="Create batch folder, planning docs, episode workspaces & batch_manifest.json.")
    cb.add_argument("--spec", required=True, help="Path to JSON batch specification file.")
    cb.add_argument("--voice", default=None, help="Explicit batch-level GeraiKita voice ID ('laura' or 'arnold').")
    cb.add_argument("--batches-root", default=str(BATCHES_ROOT))
    cb.add_argument("--kit-root", default=None)
    cb.add_argument("--siap-upload-root", default=None)
    cb.add_argument("--keep-intermediates", action="store_true")
    cb.add_argument("--create-scene-stubs", action="store_true")
    cb.add_argument("--register-registry", action="store_true")
    cb.add_argument("--approve-registry", action="store_true")
    cb.add_argument("--registry", default=str(DEFAULT_REGISTRY_PATH))

    pf = sub.add_parser("tts-preflight", help="Offline TTS cache + quota projection across all episodes (0 API calls).")
    pf.add_argument("--batch-dir", required=True)
    pf.add_argument("--model", default=PRIMARY_MODEL)
    pf.add_argument("--use-retake-reserve", action="store_true")
    pf.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH))
    pf.add_argument("--cache-dir", default=str(DEFAULT_TTS_CACHE_DIR))

    az = sub.add_parser("authorize-tts", help="Record ONE batch-level TTS authorization gate after user approval.")
    az.add_argument("--batch-dir", required=True)
    az.add_argument("--authorized-by", default="user_explicit_batch_approval")
    az.add_argument("--max-live-requests", type=int, default=None)
    az.add_argument("--model", default=None)
    az.add_argument("--voice", default=None)
    az.add_argument("--use-retake-reserve", action="store_true")
    az.add_argument("--allow-flash-lite", action="store_true")
    az.add_argument("--notes", default="")
    az.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH))
    az.add_argument("--cache-dir", default=str(DEFAULT_TTS_CACHE_DIR))

    be = sub.add_parser("build-episode", help="Build ONE episode's assets & Remotion registration (NO MP4 render).")
    be.add_argument("--batch-dir", required=True)
    be.add_argument("--episode-id", required=True)
    be.add_argument("--tts-mode", choices=["dry-run", "skip_if_present", "live"], default="dry-run")
    be.add_argument("--voice", default=None, help="Optional voice guard check; must match manifest tts.voice_id.")
    be.add_argument("--force", action="store_true")
    be.add_argument("--no-scene-stub", action="store_true")
    be.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH))
    be.add_argument("--cache-dir", default=str(DEFAULT_TTS_CACHE_DIR))

    ba = sub.add_parser("build-all", help="Build ALL episodes sequentially (Part 1..N). NO MP4 rendering.")
    ba.add_argument("--batch-dir", required=True)
    ba.add_argument("--tts-mode", choices=["dry-run", "skip_if_present", "live"], default="dry-run")
    ba.add_argument("--voice", default=None, help="Optional voice guard check; must match manifest tts.voice_id.")
    ba.add_argument("--stop-on-error", action="store_true")
    ba.add_argument("--force", action="store_true")
    ba.add_argument("--no-scene-stub", action="store_true")
    ba.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH))
    ba.add_argument("--cache-dir", default=str(DEFAULT_TTS_CACHE_DIR))

    vb = sub.add_parser("validate-batch", help="Validate ALL built episodes and generate render_queue.json.")
    vb.add_argument("--batch-dir", required=True)
    vb.add_argument("--comp-index", default=None, help="Optional registeredEpisodes.index.json to verify IDs.")
    vb.add_argument("--max-duration", type=float, default=90.0)

    rq = sub.add_parser("render-queue", help="Run automated sequential render queue (max_parallel_renders=1) + auto-package SIAP_UPLOAD.")
    rq.add_argument("--batch-dir", required=True)
    rq.add_argument("--dry-run", action="store_true")
    rq.add_argument("--stop-on-error", action="store_true")
    rq.add_argument("--keep-intermediates", action="store_true")
    rq.add_argument("--siap-upload-root", default=None)
    rq.add_argument("--metadata", default=None, help="Optional upload_metadata.json path for SIAP_UPLOAD.")
    rq.add_argument("--batch-title", default=None)
    rq.add_argument("--verify-package-ffprobe", action="store_true")

    rs = sub.add_parser("resume", help="Resume a batch render queue & auto-package SIAP_UPLOAD (skips already QA_PASSED episodes).")
    rs.add_argument("--batch-dir", required=True)
    rs.add_argument("--voice", default=None, help="Optional guard check; resume preserves manifest tts.voice_id and rejects mismatch.")
    rs.add_argument("--dry-run", action="store_true")
    rs.add_argument("--stop-on-error", action="store_true")
    rs.add_argument("--keep-intermediates", action="store_true")
    rs.add_argument("--siap-upload-root", default=None)
    rs.add_argument("--metadata", default=None, help="Optional upload_metadata.json path for SIAP_UPLOAD.")
    rs.add_argument("--batch-title", default=None)
    rs.add_argument("--verify-package-ffprobe", action="store_true")

    ra = sub.add_parser("run-all", help="Execute build-all -> validate-batch -> render-queue -> auto-package -> report.")
    ra.add_argument("--batch-dir", required=True)
    ra.add_argument("--tts-mode", choices=["dry-run", "skip_if_present", "live"], default="dry-run")
    ra.add_argument("--dry-run-render", action="store_true")
    ra.add_argument("--stop-on-error", action="store_true")
    ra.add_argument("--keep-intermediates", action="store_true")
    ra.add_argument("--siap-upload-root", default=None)
    ra.add_argument("--metadata", default=None, help="Optional upload_metadata.json path for SIAP_UPLOAD.")
    ra.add_argument("--batch-title", default=None)
    ra.add_argument("--verify-package-ffprobe", action="store_true")
    ra.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH))
    ra.add_argument("--cache-dir", default=str(DEFAULT_TTS_CACHE_DIR))

    pk = sub.add_parser("package", aliases=["package-batch"], help="Package a QA_PASSED batch into SIAP_UPLOAD/<Batch Folder>/ (resume-safe).")
    pk.add_argument("--batch-dir", required=True)
    pk.add_argument("--siap-upload-root", default=None)
    pk.add_argument("--metadata", default=None, help="Optional upload_metadata.json override file.")
    pk.add_argument("--batch-title", default=None, help="Optional explicit batch/series display title.")
    pk.add_argument("--verify-ffprobe", action="store_true")
    pk.add_argument("--update-metadata-txt", action="store_true", help="Allow updating existing judul-deskripsi.txt if content changed.")
    pk.add_argument(
        "--migrate-unnumbered",
        action="store_true",
        help="Safely replace verified legacy unnumbered MP4 copies inside SIAP_UPLOAD/<batch>/ after numbered copies pass SHA-256 verification.",
    )

    rc = sub.add_parser("reconcile-render", help="Inspect or safely reconcile stale RENDERING episodes without unnecessary re-render.")
    rc.add_argument("--batch-dir", required=True)
    rc.add_argument("--apply", action="store_true", help="Persist state reconciliation into batch_manifest.json (default: dry-run check).")

    vp = sub.add_parser("verify-package", help="Verify SIAP_UPLOAD folder structure & SHA-256 digests against source MP4s.")
    vp.add_argument("--batch-dir", required=True)
    vp.add_argument("--siap-upload-root", default=None)
    vp.add_argument("--verify-ffprobe", action="store_true")

    qa = sub.add_parser("qa-episode", help="Run full ffprobe/ffmpeg/SHA-256 QA on one episode's MP4.")
    qa.add_argument("--config", required=True, help="Path to episode_config.json.")
    qa.add_argument("--video-config", default=str(DEFAULT_VIDEO_CONFIG_PATH))
    qa.add_argument("--expected-duration", type=float, default=None)
    qa.add_argument("--skip-frame-scan", action="store_true")
    qa.add_argument("--package-single", action="store_true", help="Auto-package this standalone single video into SIAP_UPLOAD if QA passes.")
    qa.add_argument("--siap-upload-root", default=str(DEFAULT_SIAP_UPLOAD_ROOT))

    vm = sub.add_parser("verify-manifest", help="Verify SHA-256 integrity of an ASSET_MANIFEST.json.")
    vm.add_argument("--file", required=True)

    cl = sub.add_parser("cleanup", help="Safely remove intermediate PNGs of QA_PASSED episodes in active batch.")
    cl.add_argument("--batch-dir", required=True)
    cl.add_argument("--dry-run", action="store_true")
    cl.add_argument("--keep-intermediates", action="store_true")

    st = sub.add_parser("status", help="Show batch status summary from batch_manifest.json.")
    st.add_argument("--batch-dir", required=True)

    rp = sub.add_parser("report", help="Generate batch_qa_report.json and FINAL_BATCH_REPORT.md.")
    rp.add_argument("--batch-dir", required=True)

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.cmd == "create-batch":
            spec = json.loads(Path(args.spec).read_text(encoding="utf-8"))
            spec_tts = spec.get("tts") if isinstance(spec.get("tts"), dict) else {}
            cli_voice = args.voice if args.voice is not None else (spec.get("voice_id") if spec.get("voice_id") is not None else spec_tts.get("voice_id"))
            out = create_batch(
                batch_id=spec["batch_id"],
                batch_type=spec["batch_type"],
                niche=spec["niche"],
                story_type=spec["story_type"],
                episodes=spec["episodes"],
                series_id=spec.get("series_id"),
                series_title=spec.get("series_title", ""),
                batch_title=spec.get("batch_title", ""),
                series_logline=spec.get("series_logline", ""),
                voice_id=cli_voice,
                batches_root=args.batches_root,
                kit_root=args.kit_root or spec.get("kit_root") or CARTOON_KIT_ROOT,
                siap_upload_root=args.siap_upload_root or spec.get("siap_upload_root"),
                keep_intermediates=bool(args.keep_intermediates or spec.get("keep_intermediates", False)),
                create_scene_stubs=bool(args.create_scene_stubs or spec.get("create_scene_stubs", False)),
                register_in_content_registry=bool(args.register_registry),
                approve_in_registry=bool(args.approve_registry),
                registry_path=args.registry,
                session_id=spec.get("session_id"),
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "tts-preflight":
            out = tts_preflight(
                args.batch_dir,
                model=args.model,
                respect_reserve=not args.use_retake_reserve,
                quota_config_path=args.quota_config,
                cache_dir=args.cache_dir,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "authorize-tts":
            out = authorize_batch_tts(
                args.batch_dir,
                authorized_by=args.authorized_by,
                max_live_requests=args.max_live_requests,
                model=args.model,
                voice=args.voice,
                respect_reserve=not args.use_retake_reserve,
                allow_flash_lite=bool(args.allow_flash_lite),
                notes=args.notes,
                quota_config_path=args.quota_config,
                cache_dir=args.cache_dir,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "build-episode":
            out = build_single_episode(
                args.batch_dir,
                args.episode_id,
                tts_mode=args.tts_mode,
                requested_voice_id=args.voice,
                force=bool(args.force),
                ensure_scene_stub=not args.no_scene_stub,
                quota_config_path=args.quota_config,
                cache_dir=args.cache_dir,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "build-all":
            out = build_all_episodes(
                args.batch_dir,
                tts_mode=args.tts_mode,
                requested_voice_id=args.voice,
                continue_on_error=not args.stop_on_error,
                force=bool(args.force),
                ensure_scene_stub=not args.no_scene_stub,
                quota_config_path=args.quota_config,
                cache_dir=args.cache_dir,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if not out["failed"] else 1

        if args.cmd == "validate-batch":
            out = validate_batch(
                args.batch_dir,
                require_composition_in_index=Path(args.comp_index) if args.comp_index else None,
                max_duration_s=args.max_duration,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if out["valid"] else 1

        if args.cmd in ("render-queue", "resume"):
            out = run_render_queue(
                args.batch_dir,
                continue_on_error=not args.stop_on_error,
                keep_intermediates=True if args.keep_intermediates else None,
                dry_run=bool(args.dry_run),
                siap_upload_root=args.siap_upload_root,
                metadata_path=args.metadata,
                batch_title=args.batch_title,
                verify_package_ffprobe=bool(args.verify_package_ffprobe),
                requested_voice_id=getattr(args, "voice", None),
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if (args.dry_run or out.get("ready_for_upload")) else 1

        if args.cmd == "run-all":
            out = run_automated_batch(
                args.batch_dir,
                tts_mode=args.tts_mode,
                continue_on_error=not args.stop_on_error,
                keep_intermediates=True if args.keep_intermediates else None,
                dry_run_render=bool(args.dry_run_render),
                siap_upload_root=args.siap_upload_root,
                metadata_path=args.metadata,
                batch_title=args.batch_title,
                verify_package_ffprobe=bool(args.verify_package_ffprobe),
                build_kwargs={
                    "quota_config_path": args.quota_config,
                    "cache_dir": args.cache_dir,
                },
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if (args.dry_run_render or out.get("ready_for_upload")) else 1

        if args.cmd in ("package", "package-batch"):
            out = package_batch_to_siap_upload(
                args.batch_dir,
                siap_upload_root=args.siap_upload_root,
                metadata_path=args.metadata,
                batch_title=args.batch_title,
                verify_ffprobe=bool(args.verify_ffprobe),
                overwrite_metadata_txt=bool(args.update_metadata_txt),
                migrate_unnumbered_copies=bool(args.migrate_unnumbered),
                raise_on_error=False,
            )
            if out.get("status") == "COMPLETED":
                generate_report(args.batch_dir)
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if out.get("status") == "COMPLETED" else 1

        if args.cmd == "reconcile-render":
            mf, mf_path = load_manifest(args.batch_dir)
            actions = []
            for eid in mf.get("episode_order") or []:
                ep = (mf.get("episodes") or {}).get(eid) or {}
                if ep.get("production_status") in (
                    "RENDERING",
                    "RENDER_ARTIFACTS_COMPLETE",
                    "RENDER_PROCESS_CLEANUP",
                    "RECOVERY_REQUIRED",
                ):
                    ep_cfg = EpisodeConfig.load(ep["episode_config_path"])
                    actions.append(reconcile_stale_rendering_episode(mf, ep_cfg, mutate_manifest=bool(args.apply)))
            if args.apply and actions:
                save_manifest(mf, mf_path)
            print(json.dumps({"batch_id": mf["batch_id"], "applied": bool(args.apply), "reconciled": actions}, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "verify-package":
            out = verify_packaged_batch(
                args.batch_dir,
                siap_upload_root=args.siap_upload_root,
                verify_ffprobe=bool(args.verify_ffprobe),
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if out.get("ok") else 1

        if args.cmd == "qa-episode":
            ep = EpisodeConfig.load(args.config)
            out = run_episode_qa(
                ep,
                video_config_path=args.video_config,
                expected_duration_s=args.expected_duration,
                scan_frames=not args.skip_frame_scan,
            )
            if out["passed"] and args.package_single:
                out["packaging"] = package_single_episode(
                    args.config,
                    siap_upload_root=args.siap_upload_root,
                )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if out["passed"] else 1

        if args.cmd == "verify-manifest":
            out = verify_asset_manifest(args.file)
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if out["ok"] else 1

        if args.cmd == "cleanup":
            out = cleanup_batch(
                args.batch_dir,
                keep_intermediates=True if args.keep_intermediates else None,
                dry_run=bool(args.dry_run),
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "status":
            manifest, _ = load_manifest(args.batch_dir)
            summary = {
                "batch_id": manifest["batch_id"],
                "batch_type": manifest["batch_type"],
                "series_id": manifest.get("series_id"),
                "batch_status": manifest["batch_status"],
                "tts_provider": manifest.get("tts_provider"),
                "tts": manifest.get("tts"),
                "packaging_status": (manifest.get("packaging") or {}).get("status"),
                "packaging_folder": (manifest.get("packaging") or {}).get("folder_path"),
                "total_episodes": manifest["total_episodes"],
                "tts_authorized": bool((manifest.get("tts_authorization") or {}).get("authorized")),
                "tts_live_dispatched": len((manifest.get("tts_authorization") or {}).get("dispatched_live_episodes") or []),
                "tts_max_live_requests": (manifest.get("tts_authorization") or {}).get("max_live_requests"),
                "episodes": [
                    {
                        "episode_id": eid,
                        "part": manifest["episodes"][eid].get("part_number"),
                        "composition_id": manifest["episodes"][eid].get("composition_id"),
                        "production_status": manifest["episodes"][eid].get("production_status"),
                        "validation_status": manifest["episodes"][eid].get("validation_status"),
                        "render_status": manifest["episodes"][eid].get("render_status"),
                        "qa_status": manifest["episodes"][eid].get("qa_status"),
                        "tts_status": manifest["episodes"][eid].get("tts_status"),
                        "errors": len(manifest["episodes"][eid].get("error_log") or []),
                    }
                    for eid in manifest["episode_order"]
                ],
                "last_updated": manifest.get("last_updated"),
            }
            print(json.dumps(summary, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "report":
            out = generate_report(args.batch_dir)
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0
    except Exception as exc:
        print(f"ERROR ({type(exc).__name__}): {exc}", file=sys.stderr)
        return 2
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
