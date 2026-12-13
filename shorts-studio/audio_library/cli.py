"""Command-line interface for the local-only Phase 3E Audio Asset Library.

Usage:
    python -m audio_library status
    python -m audio_library import <local_file> --source bigsoundbank --type ambience ...
    python -m audio_library import-sonniss-zip <local_zip> --bundle "..." ...
    python -m audio_library check-gate <ASSET_ID>
    python -m audio_library approve <ASSET_ID> --approved-by user
    python -m audio_library reject <ASSET_ID> --reason "..."
    python -m audio_library quarantine <ASSET_ID> --reason "..."
    python -m audio_library search --mood ominous --intensity high
    python -m audio_library plan <scenes.json> --project-id <id> --output <audio_requirements.json>
    python -m audio_library record-usage --project-id <id> --asset-id <ID> --scene-id <S> --usage-type sfx ...
    python -m audio_library generate-credits <audio_usage_manifest.json>
    python -m audio_library verify-integrity
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Sequence

from .attribution import generate_project_attribution
from .license_gate import resolve_sonniss_license_version
from .models import (
    ALLOWED_CONTENT_ID_DISPUTE_STATUS,
    ALLOWED_DISTRIBUTION_MODES,
    DEFAULT_LIBRARY_ROOT,
    AudioLibraryError,
    read_json,
)
from .pipeline import validate_project_audio_plan
from .planner import build_audio_requirement_manifest
from .registry import AudioLibraryManager


def _split_csv(val: str | None) -> list[str]:
    if not val:
        return []
    return [x.strip() for x in val.split(",") if x.strip()]


def _print_json(obj: object) -> None:
    print(json.dumps(obj, indent=2, ensure_ascii=False))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m audio_library",
        description="Local-only, license-safe reusable audio asset library (Sonniss, BigSoundBank, ZapSplat).",
    )
    p.add_argument(
        "--library-root",
        default=str(DEFAULT_LIBRARY_ROOT),
        help="Path to audio library root (default: production/audio-library).",
    )
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("init", help="Initialize audio library directory structure and empty registries.")
    sub.add_parser("status", help="Show library asset counts and blocked legacy count.")
    sub.add_parser("verify-integrity", help="Verify SHA-256 of all stored audio files & license evidence.")

    rsv = sub.add_parser(
        "resolve-sonniss-version",
        help="Resolve applicable Sonniss #GameAudioGDC license version strictly from download_date (YYYY-MM-DD).",
    )
    rsv.add_argument("download_date", help="Actual download date (YYYY-MM-DD), NOT bundle year.")
    rsv.add_argument("--claimed-version", default=None, help="Optional claimed license version to compare (e.g. 2.0 or 1.0).")
    rsv.add_argument("--claimed-revision", default=None, help="Optional claimed revision (pre_2024_amendment | amended_2024-01-28 | effective_2026-08-27).")

    imp = sub.add_parser("import", help="Import a manually downloaded LOCAL audio file into pending-review.")
    imp.add_argument("file", help="Local path to audio file (remote URLs are strictly rejected).")
    imp.add_argument("--source", required=True, help="Sonniss | BigSoundBank | ZapSplat")
    imp.add_argument("--type", required=True, dest="asset_type", help="bgm | sound_effect | ambience | foley")
    imp.add_argument("--title", required=True)
    imp.add_argument("--category", default="horror")
    imp.add_argument("--horror-subcategory", default=None)
    imp.add_argument("--description", default="")
    imp.add_argument("--creator", default="unknown")
    imp.add_argument("--source-url", default="")
    imp.add_argument("--download-date", default=None, help="YYYY-MM-DD")
    imp.add_argument("--license-name", default="")
    imp.add_argument("--license-url", default="")
    imp.add_argument("--license-version", default=None)
    imp.add_argument("--license-revision", default=None, help="Sonniss revision: pre_2024_amendment | amended_2024-01-28 | effective_2026-08-27.")
    imp.add_argument("--license-amendment-date", default=None, help="Sonniss amendment date YYYY-MM-DD (e.g. 2024-01-28).")
    imp.add_argument("--license-checked-date", default=None, help="YYYY-MM-DD")
    imp.add_argument("--evidence", action="append", default=[], help="Local path to license evidence file (repeatable).")
    imp.add_argument("--commercial-use", default="pending", choices=["allowed", "not_allowed", "pending", "unknown"])
    imp.add_argument("--reuse-allowed", default="pending_review", choices=["allowed", "not_allowed", "pending_review", "unknown"])
    imp.add_argument("--attribution-required", choices=["true", "false"], default=None)
    imp.add_argument("--attribution-text", default="")
    imp.add_argument("--content-id-status", default="unknown", choices=["not_registered_confirmed", "registered", "unknown", "not_applicable"])
    imp.add_argument("--content-id-active-claim", action="store_true", help="Flag active unresolved Content ID claim.")
    imp.add_argument("--content-id-dispute-status", default="none", choices=list(ALLOWED_CONTENT_ID_DISPUTE_STATUS))
    imp.add_argument("--distribution-mode", default="audiovisual_project", choices=list(ALLOWED_DISTRIBUTION_MODES))
    imp.add_argument("--is-gdc-bundle", action="store_true", help="Sonniss: confirm asset is from #GameAudioGDC Bundle.")
    imp.add_argument("--bundle-name", default=None, help="Sonniss: GDC bundle name/year.")
    imp.add_argument("--license-effective-date", default=None, help="Sonniss: YYYY-MM-DD (e.g. 2026-08-27 for v2.0).")
    imp.add_argument("--license-version-matches-date", action="store_true", help="Sonniss: confirm version matches download date.")
    imp.add_argument("--bundled-license-copy", action="append", default=[], help="Sonniss: supplemental license file from archive.")
    imp.add_argument("--evidence-source", default="official_website_snapshot", choices=["official_website_snapshot", "official_and_bundled", "bundle_archive_only"])
    imp.add_argument("--ai-usage-compliant", action="store_true", help="Sonniss/ZapSplat: confirm no AI/ML training or external AI upload.")
    imp.add_argument("--ai-usage-evidence", default=None, help="Optional note/reference for AI compliance check.")
    imp.add_argument("--bsb-free-verified", action="store_true", help="BigSoundBank: confirm 'Free and Royalty Free' label.")
    imp.add_argument("--bsb-certificate", default=None, help="BigSoundBank: optional local License Certificate PDF/PNG.")
    imp.add_argument("--zapsplat-tier", choices=["basic", "premium", "cc0"], default="basic")
    imp.add_argument("--zapsplat-limit-respected", choices=["true", "false"], default=None, help="ZapSplat Basic: explicit confirmation whether account download limit was respected.")
    imp.add_argument("--zapsplat-premium-proof", action="append", default=[])
    imp.add_argument("--zapsplat-premium-start", default=None, help="ZapSplat Premium active start date YYYY-MM-DD.")
    imp.add_argument("--zapsplat-premium-end", default=None, help="ZapSplat Premium active end date YYYY-MM-DD (optional if still active).")
    imp.add_argument("--zapsplat-premium-attr-free", action="store_true")
    imp.add_argument("--zapsplat-cc0-verified", action="store_true", help="ZapSplat: confirm specific asset carries CC0 1.0 label.")
    imp.add_argument("--mood", default="", help="Comma-separated moods, e.g. ominous,eerie")
    imp.add_argument("--intensity", default="unknown", choices=["very_low", "low", "medium", "high", "peak", "unknown"])
    imp.add_argument("--atmosphere", default="", help="Comma-separated atmospheres")
    imp.add_argument("--sound-character", default="", help="Comma-separated sound characters")
    imp.add_argument("--cinematic-function", default="", help="Comma-separated functions")
    imp.add_argument("--scene-context", default="", help="Comma-separated scene contexts")
    imp.add_argument("--beats", default="", help="Comma-separated Voice B beats (hook,mystery,escalation,climax,reveal_payoff)")
    imp.add_argument("--tags", default="", help="Comma-separated tags")
    imp.add_argument("--notes", default="")

    iz = sub.add_parser("import-sonniss-zip", help="Locally extract a downloaded Sonniss #GameAudioGDC ZIP/RAR into pending-review.")
    iz.add_argument("archive", help="Local path to .zip or .rar archive.")
    iz.add_argument("--bundle-name", required=True)
    iz.add_argument("--non-gdc-bundle", action="store_true", help="Mark if archive is NOT a #GameAudioGDC bundle (will fail GDC gate).")
    iz.add_argument("--download-date", default=None, help="Actual download date YYYY-MM-DD (never substituted automatically).")
    iz.add_argument("--license-version", default=None, help="Published license version for download date (e.g. '2.0' or '1.0').")
    iz.add_argument("--license-revision", default=None, help="Optional explicit revision (pre_2024_amendment | amended_2024-01-28 | effective_2026-08-27).")
    iz.add_argument("--license-amendment-date", default=None, help="Optional amendment date YYYY-MM-DD (e.g. 2024-01-28).")
    iz.add_argument("--evidence", action="append", required=True, help="Official published license snapshot on download date.")
    iz.add_argument("--bundled-license-copy", action="append", default=[], help="Supplemental license copy inside archive.")
    iz.add_argument("--evidence-source", default="official_website_snapshot", choices=["official_website_snapshot", "official_and_bundled", "bundle_archive_only"])
    iz.add_argument("--type", default="sound_effect", dest="asset_type")
    iz.add_argument("--category", default="horror")
    iz.add_argument("--license-effective-date", default=None, help="YYYY-MM-DD (e.g. 2026-08-27 for Version 2.0).")
    iz.add_argument("--license-version-matches-date", action="store_true")
    iz.add_argument("--ai-usage-compliant", action="store_true")
    iz.add_argument("--commercial-use", default="pending", choices=["allowed", "not_allowed", "pending", "unknown"])
    iz.add_argument("--reuse-allowed", default="pending_review", choices=["allowed", "not_allowed", "pending_review", "unknown"])
    iz.add_argument("--distribution-mode", default="audiovisual_project", choices=list(ALLOWED_DISTRIBUTION_MODES))

    cg = sub.add_parser("check-gate", help="Inspect License Gate eligibility for an asset without approving.")
    cg.add_argument("asset_id")

    ap = sub.add_parser("approve", help="Manually approve an asset after it passes the License Gate.")
    ap.add_argument("asset_id")
    ap.add_argument("--approved-by", required=True)
    ap.add_argument("--notes", default="")
    ap.add_argument("--checked-date", default=None, help="YYYY-MM-DD")

    rj = sub.add_parser("reject", help="Reject an asset and move it to rejected/.")
    rj.add_argument("asset_id")
    rj.add_argument("--reason", required=True)

    qr = sub.add_parser("quarantine", help="Quarantine an asset.")
    qr.add_argument("asset_id")
    qr.add_argument("--reason", required=True)
    qr.add_argument("--bucket", default="unknown", choices=["mixkit", "pixabay", "unknown"])

    sr = sub.add_parser("search", help="Search library assets (defaults to APPROVED only).")
    sr.add_argument("--query", default=None)
    sr.add_argument("--type", dest="asset_type", default=None)
    sr.add_argument("--category", default=None)
    sr.add_argument("--source", default=None)
    sr.add_argument("--min-duration", type=float, default=None)
    sr.add_argument("--max-duration", type=float, default=None)
    sr.add_argument("--mood", default="")
    sr.add_argument("--intensity", default=None)
    sr.add_argument("--atmosphere", default="")
    sr.add_argument("--sound-character", default="")
    sr.add_argument("--cinematic-function", default="")
    sr.add_argument("--horror-subcategory", default=None)
    sr.add_argument("--scene-context", default="")
    sr.add_argument("--beat", default=None)
    sr.add_argument("--tags", default="")
    sr.add_argument("--status", default=None)
    sr.add_argument("--include-unapproved", action="store_true")

    pl = sub.add_parser("plan", help="Generate Voice B audio_requirements.json from a scenes JSON file.")
    pl.add_argument("scenes_json", help="Path to JSON file containing a list of scenes or {'scenes': [...]}.")
    pl.add_argument("--project-id", required=True)
    pl.add_argument("--niche", default="")
    pl.add_argument("--output", default=None)

    vp = sub.add_parser("validate-plan", help="Validate an audio_requirements.json against approved assets.")
    vp.add_argument("plan_json")

    ru = sub.add_parser("record-usage", help="Record usage of an APPROVED asset in a project.")
    ru.add_argument("--project-id", required=True)
    ru.add_argument("--asset-id", required=True)
    ru.add_argument("--scene-id", required=True)
    ru.add_argument("--usage-type", required=True, help="bgm | sfx | ambience | foley")
    ru.add_argument("--start-ms", type=int, default=None)
    ru.add_argument("--end-ms", type=int, default=None)
    ru.add_argument("--gain-db", type=float, default=None)
    ru.add_argument("--notes", default="")
    ru.add_argument("--manifest", default=None, help="Path to project audio_usage_manifest.json")

    gc = sub.add_parser("generate-credits", help="Generate audio_credits.md & youtube_description_audio_credits.txt.")
    gc.add_argument("usage_manifest", help="Path to project audio_usage_manifest.json")
    gc.add_argument("--output-dir", default=None)
    gc.add_argument("--include-voluntary-cc0", action="store_true")

    return p


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    mgr = AudioLibraryManager(args.library_root)

    try:
        if args.command == "init":
            mgr.init_library()
            _print_json(mgr.summary())
            return 0

        if args.command == "status":
            _print_json(mgr.summary())
            return 0

        if args.command == "verify-integrity":
            res = mgr.verify_integrity()
            _print_json(res)
            return 0 if res["ok"] else 1

        if args.command == "resolve-sonniss-version":
            r = resolve_sonniss_license_version(
                args.download_date,
                claimed_version=args.claimed_version,
                claimed_revision=args.claimed_revision,
                library_root=mgr.library_root,
            )
            _print_json({
                "status": r.status,
                "download_date": r.download_date,
                "resolved_version": r.resolved_version,
                "resolved_revision": r.resolved_revision,
                "effective_date": r.effective_date,
                "amendment_date": r.amendment_date,
                "earliest_archived_evidence_date": r.earliest_archived_evidence_date,
                "superseded_on": r.superseded_on,
                "explicit_ai_clause_present": r.explicit_ai_clause_present,
                "ai_training_right_granted": r.ai_training_right_granted,
                "free_distribution_right_removed": r.free_distribution_right_removed,
                "license_free_distribution_right_present": r.free_distribution_right_present,
                "license_original_form_resale_prohibited": r.original_form_resale_prohibited,
                "license_explicit_distribution_prohibition_present": r.explicit_distribution_prohibition_present,
                "license_written_permission_exception_referenced": r.written_permission_exception_referenced,
                "license_distribution_rights_status": r.distribution_rights_status,
                "license_synchronized_project_use_allowed": r.synchronized_project_use_allowed,
                "verbatim_clause_text_verified_locally": r.verbatim_clause_text_verified_locally,
                "studio_raw_sfx_distribution_allowed": r.studio_raw_sfx_distribution_allowed,
                "license_url": r.license_url,
                "claimed_version": r.claimed_version,
                "claimed_revision": r.claimed_revision,
                "recommended_asset_status": r.recommended_asset_status,
                "message": r.message,
                "warnings": r.warnings,
            })
            return 0 if r.status == "version_verified" else 2

        if args.command == "import":
            spec = {}
            src_low = args.source.strip().lower()
            if "sonniss" in src_low:
                spec = {
                    "is_gdc_bundle": bool(args.is_gdc_bundle),
                    "bundle_name": args.bundle_name or "",
                    "license_effective_date": args.license_effective_date,
                    "license_version_matches_download_date": bool(args.license_version_matches_date),
                    "bundled_license_copy_paths": args.bundled_license_copy,
                    "license_evidence_source": args.evidence_source,
                    "ai_usage_compliant": bool(args.ai_usage_compliant),
                }
            elif "bigsoundbank" in src_low:
                spec = {
                    "free_and_royalty_free_verified": bool(args.bsb_free_verified),
                    "license_certificate_path": args.bsb_certificate,
                }
            elif "zapsplat" in src_low:
                lim_val = None
                if args.zapsplat_limit_respected == "true":
                    lim_val = True
                elif args.zapsplat_limit_respected == "false":
                    lim_val = False
                spec = {
                    "license_tier": args.zapsplat_tier,
                    "premium_subscription_evidence_paths": args.zapsplat_premium_proof,
                    "premium_period_start": args.zapsplat_premium_start,
                    "premium_period_end": args.zapsplat_premium_end,
                    "premium_attribution_free_confirmed": bool(args.zapsplat_premium_attr_free),
                    "zapsplat_cc0_verified": bool(args.zapsplat_cc0_verified),
                    "ai_usage_compliant": bool(args.ai_usage_compliant) if args.zapsplat_tier != "cc0" else True,
                }
                if args.zapsplat_tier == "basic":
                    spec["account_download_limit_respected"] = lim_val
            attr_req = None
            if args.attribution_required == "true":
                attr_req = True
            elif args.attribution_required == "false":
                attr_req = False
            res = mgr.import_local_file(
                args.file,
                source_platform=args.source,
                asset_type=args.asset_type,
                title=args.title,
                category=args.category,
                horror_subcategory=args.horror_subcategory,
                description=args.description,
                creator=args.creator,
                source_url=args.source_url,
                download_date=args.download_date,
                license_name=args.license_name,
                license_url=args.license_url,
                license_version=args.license_version,
                license_revision=args.license_revision,
                license_amendment_date=args.license_amendment_date,
                license_checked_date=args.license_checked_date,
                license_evidence_files=args.evidence,
                commercial_use=args.commercial_use,
                reuse_allowed=args.reuse_allowed,
                attribution_required=attr_req,
                attribution_text=args.attribution_text,
                ai_usage_compliant=bool(args.ai_usage_compliant) if ("sonniss" in src_low or ("zapsplat" in src_low and args.zapsplat_tier != "cc0")) else None,
                ai_usage_evidence=args.ai_usage_evidence,
                intended_distribution_mode=args.distribution_mode,
                content_id_status=args.content_id_status,
                content_id_active_claim=bool(args.content_id_active_claim),
                content_id_dispute_status=args.content_id_dispute_status,
                source_specific=spec,
                mood=_split_csv(args.mood),
                intensity=args.intensity,
                atmosphere=_split_csv(args.atmosphere),
                sound_character=_split_csv(args.sound_character),
                cinematic_function=_split_csv(args.cinematic_function),
                scene_context=_split_csv(args.scene_context),
                voice_b_beats=_split_csv(args.beats),
                tags=_split_csv(args.tags),
                notes=args.notes,
            )
            _print_json({
                "asset_id": res.asset_id,
                "status": res.status,
                "is_exact_duplicate": res.is_exact_duplicate,
                "possible_duplicates": res.possible_duplicates,
                "gate_eligible": res.gate_preview.eligible if res.gate_preview else None,
                "gate_reasons": res.gate_preview.reasons if res.gate_preview else [],
                "message": res.message,
            })
            return 0

        if args.command == "import-sonniss-zip":
            results = mgr.import_sonniss_archive(
                args.archive,
                bundle_name=args.bundle_name,
                is_gdc_bundle=not bool(args.non_gdc_bundle),
                download_date=args.download_date,
                license_version=args.license_version,
                license_revision=args.license_revision,
                license_amendment_date=args.license_amendment_date,
                license_evidence_files=args.evidence,
                bundled_license_copy_files=args.bundled_license_copy or None,
                license_evidence_source=args.evidence_source,
                asset_type=args.asset_type,
                category=args.category,
                license_effective_date=args.license_effective_date,
                license_version_matches_download_date=bool(args.license_version_matches_date),
                ai_usage_compliant=bool(args.ai_usage_compliant),
                intended_distribution_mode=args.distribution_mode,
                commercial_use=args.commercial_use,
                reuse_allowed=args.reuse_allowed,
            )
            _print_json([{"asset_id": r.asset_id, "status": r.status, "duplicate": r.is_exact_duplicate} for r in results])
            return 0

        if args.command == "check-gate":
            g = mgr.check_license_gate(args.asset_id)
            _print_json({
                "asset_id": args.asset_id,
                "eligible": g.eligible,
                "license_rights_valid": g.license_rights_valid,
                "studio_policy_compliant": g.studio_policy_compliant,
                "distribution_restriction_source": g.distribution_restriction_source,
                "source_key": g.source_key,
                "evidence_files_verified": g.evidence_files_verified,
                "attribution_required_effective": g.attribution_required_effective,
                "sonniss_version_status": g.sonniss_version_resolution.status if g.sonniss_version_resolution else None,
                "sonniss_resolved_version": g.sonniss_version_resolution.resolved_version if g.sonniss_version_resolution else None,
                "sonniss_resolved_revision": g.sonniss_version_resolution.resolved_revision if g.sonniss_version_resolution else None,
                "sonniss_explicit_ai_clause": g.sonniss_version_resolution.explicit_ai_clause_present if g.sonniss_version_resolution else None,
                "sonniss_distribution_rights_status": g.sonniss_version_resolution.distribution_rights_status if g.sonniss_version_resolution else None,
                "reasons": g.reasons,
                "license_reasons": g.license_reasons,
                "studio_policy_reasons": g.studio_policy_reasons,
                "manual_review_flags": g.manual_review_flags,
                "warnings": g.warnings,
            })
            return 0 if g.eligible else 2

        if args.command == "approve":
            a = mgr.approve_asset(
                args.asset_id,
                approved_by=args.approved_by,
                gate_notes=args.notes,
                license_checked_date=args.checked_date,
            )
            _print_json({"asset_id": a["asset_id"], "status": a["status"], "file_path": a["file_path"], "approval": a["approval"]})
            return 0

        if args.command == "reject":
            a = mgr.reject_asset(args.asset_id, reason=args.reason)
            _print_json({"asset_id": a["asset_id"], "status": a["status"], "file_path": a["file_path"]})
            return 0

        if args.command == "quarantine":
            a = mgr.quarantine_asset(args.asset_id, reason=args.reason, bucket=args.bucket)
            _print_json({"asset_id": a["asset_id"], "status": a["status"], "file_path": a["file_path"]})
            return 0

        if args.command == "search":
            hits = mgr.search_assets(
                query=args.query,
                asset_type=args.asset_type,
                category=args.category,
                source_platform=args.source,
                min_duration=args.min_duration,
                max_duration=args.max_duration,
                mood=_split_csv(args.mood) or None,
                intensity=args.intensity,
                atmosphere=_split_csv(args.atmosphere) or None,
                sound_character=_split_csv(args.sound_character) or None,
                cinematic_function=_split_csv(args.cinematic_function) or None,
                horror_subcategory=args.horror_subcategory,
                scene_context=_split_csv(args.scene_context) or None,
                voice_b_beat=args.beat,
                tags=_split_csv(args.tags) or None,
                status=args.status,
                approved_only=not args.include_unapproved,
            )
            _print_json({"count": len(hits), "assets": hits})
            return 0

        if args.command == "plan":
            raw = read_json(Path(args.scenes_json))
            scenes = raw["scenes"] if isinstance(raw, dict) and "scenes" in raw else raw
            manifest = build_audio_requirement_manifest(
                mgr,
                project_id=args.project_id,
                scenes=scenes,
                niche=args.niche,
                output_path=args.output,
            )
            _print_json(manifest["summary"])
            return 0

        if args.command == "validate-plan":
            plan = read_json(Path(args.plan_json))
            res = validate_project_audio_plan(mgr, plan)
            _print_json(res)
            return 0 if res["valid_no_unapproved"] else 2

        if args.command == "record-usage":
            rec = mgr.record_project_usage(
                project_id=args.project_id,
                asset_id=args.asset_id,
                scene_id=args.scene_id,
                usage_type=args.usage_type,
                start_ms=args.start_ms,
                end_ms=args.end_ms,
                gain_db=args.gain_db,
                editing_notes=args.notes,
                project_manifest_path=args.manifest,
            )
            _print_json(rec)
            return 0

        if args.command == "generate-credits":
            res = generate_project_attribution(
                mgr,
                usage_manifest_path=args.usage_manifest,
                output_dir=args.output_dir,
                include_voluntary_cc0=bool(args.include_voluntary_cc0),
            )
            _print_json({
                "project_id": res.project_id,
                "used_asset_ids": res.used_asset_ids,
                "mandatory_credit_lines": res.mandatory_credit_lines,
                "voluntary_credit_lines": res.voluntary_credit_lines,
                "credits_md": str(res.credits_md_path),
                "youtube_description_txt": str(res.youtube_txt_path),
                "usage_manifest": str(res.usage_manifest_path),
            })
            return 0

        parser.error(f"Unknown command: {args.command}")
        return 2
    except AudioLibraryError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
