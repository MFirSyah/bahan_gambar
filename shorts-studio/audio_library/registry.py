"""Core Reusable Audio Asset Library Manager (Phase 3E).

Manages:
- Directory structure initialization
- Local-only file & Sonniss archive import (NEVER downloads from URLs)
- Technical metadata probing & SHA-256 verification
- Exact SHA-256 deduplication (including collision detection against legacy quarantine)
- Near-duplicate detection (metadata heuristics only, zero external AI)
- Non-destructive original file preservation & derived file registration
- Strict License Gate check & explicit manual approval workflow
- Search by Voice B artistic & technical metadata (defaults to `approved` ONLY)
- Reusable asset usage tracking per project (`audio_usage_manifest.json`)
"""
from __future__ import annotations

import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .license_gate import (
    LicenseGateResult,
    assert_no_secrets_in_metadata,
    compute_sonniss_distribution_restriction_source,
    evaluate_license_gate,
    get_sonniss_revision_defaults,
    resolve_sonniss_license_version,
)
from .media import (
    compute_sha256,
    extract_local_archive,
    find_possible_duplicates,
    lossless_copy_verify,
    lossless_move_verify,
    probe_local_audio,
)
from .models import (
    ALLOWED_ACQUISITION_METHODS,
    ALLOWED_AI_RESTRICTION_SOURCES,
    ALLOWED_AI_TRAINING_POLICIES,
    ALLOWED_ASSET_STATUSES,
    ALLOWED_COMMERCIAL_USE,
    ALLOWED_CONTENT_ID_DISPUTE_STATUS,
    ALLOWED_CONTENT_ID_STATUS,
    ALLOWED_DISTRIBUTION_MODES,
    ALLOWED_DISTRIBUTION_RESTRICTION_SOURCES,
    ALLOWED_DISTRIBUTION_RIGHTS_STATUSES,
    ALLOWED_INTENSITIES,
    ALLOWED_REUSE_ALLOWED,
    ASSET_TYPE_TO_PREFIX,
    ASSET_TYPE_TO_SEQ_KEY,
    ASSET_TYPE_TO_SUBDIR,
    AUDIO_DIRECTION_NAME,
    DEFAULT_LIBRARY_ROOT,
    DEFAULT_NARRATOR_VOICE,
    FORBIDDEN_DISTRIBUTION_MODES,
    VOICE_B_BEATS,
    WHITELISTED_SOURCES,
    WORKSPACE_ROOT,
    ZAPSPLAT_CC0_LICENSE_URL,
    ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT,
    AssetNotApprovedError,
    AudioLibraryError,
    AutomatedDownloadProhibitedError,
    DuplicateAssetError,
    LicenseGateError,
    SourceNotWhitelistedError,
    atomic_write_json,
    is_remote_url,
    is_valid_iso_date,
    normalize_asset_type,
    normalize_source_key,
    normalize_tag_list,
    read_json,
    slugify_filename,
    to_posix_rel,
    utc_now_iso,
)


@dataclass
class ImportResult:
    asset_id: str
    status: str
    is_exact_duplicate: bool
    duplicate_of_asset_id: str | None = None
    legacy_collision: dict[str, Any] | None = None
    possible_duplicates: list[dict[str, Any]] = field(default_factory=list)
    gate_preview: LicenseGateResult | None = None
    asset: dict[str, Any] = field(default_factory=dict)
    message: str = ""


class AudioLibraryManager:
    """Offline manager for `production/audio-library/`."""

    def __init__(
        self,
        library_root: Path | str = DEFAULT_LIBRARY_ROOT,
        workspace_root: Path | str | None = None,
    ) -> None:
        self.library_root = Path(library_root).resolve()
        if workspace_root is not None:
            self.workspace_root = Path(workspace_root).resolve()
        elif self.library_root == DEFAULT_LIBRARY_ROOT.resolve():
            self.workspace_root = WORKSPACE_ROOT.resolve()
        elif self.library_root.name == "audio-library" and self.library_root.parent.name == "production":
            self.workspace_root = self.library_root.parent.parent
        else:
            self.workspace_root = self.library_root.parent

        self.manifests_dir = self.library_root / "manifests"
        self.registry_path = self.manifests_dir / "asset_registry.json"
        self.source_registry_path = self.manifests_dir / "source_registry.json"
        self.internal_blocklist_path = self.manifests_dir / "internal_isolated_hashes.json"
        self.inbox_dir = self.library_root / "inbox"
        self.approved_dir = self.library_root / "approved"
        self.pending_dir = self.library_root / "pending-review"
        self.rejected_dir = self.library_root / "rejected"
        self.derived_dir = self.library_root / "derived"
        self.legacy_dir = self.library_root / "legacy-quarantine"
        self.evidence_dir = self.library_root / "evidence"

    def init_library(self) -> None:
        """Create required directories and initialize empty registries if missing."""
        for d in (
            self.inbox_dir / "sonniss",
            self.inbox_dir / "bigsoundbank",
            self.inbox_dir / "zapsplat",
            self.approved_dir / "bgm",
            self.approved_dir / "sfx",
            self.approved_dir / "ambience",
            self.approved_dir / "foley",
            self.pending_dir,
            self.rejected_dir,
            self.derived_dir,
            self.legacy_dir / "mixkit",
            self.legacy_dir / "pixabay",
            self.legacy_dir / "unknown",
            self.evidence_dir / "sonniss",
            self.evidence_dir / "bigsoundbank",
            self.evidence_dir / "zapsplat",
            self.manifests_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)

        if not self.registry_path.exists():
            now = utc_now_iso()
            atomic_write_json(
                self.registry_path,
                {
                    "schema_version": "1.0.0",
                    "phase": "PHASE 3E",
                    "audio_direction_reference": AUDIO_DIRECTION_NAME,
                    "default_narrator_voice": DEFAULT_NARRATOR_VOICE,
                    "created_at_utc": now,
                    "updated_at_utc": now,
                    "next_sequence": {"bgm": 1, "sfx": 1, "ambience": 1, "foley": 1},
                    "assets": [],
                    "legacy_assets": [],
                },
            )

        if not self.source_registry_path.exists():
            default_src = DEFAULT_LIBRARY_ROOT / "manifests" / "source_registry.json"
            if default_src.exists():
                shutil.copy2(default_src, self.source_registry_path)
            else:
                atomic_write_json(
                    self.source_registry_path,
                    {
                        "schema_version": "1.0.0",
                        "whitelisted_sources": WHITELISTED_SOURCES,
                    },
                )

    def load_registry(self) -> dict[str, Any]:
        if not self.registry_path.exists():
            raise AudioLibraryError(
                f"Asset registry not found at {self.registry_path}. Run `init` first."
            )
        return read_json(self.registry_path)

    def save_registry(self, registry: dict[str, Any]) -> None:
        assert_no_secrets_in_metadata(registry)
        registry["updated_at_utc"] = utc_now_iso()
        atomic_write_json(self.registry_path, registry)

    def load_source_registry(self) -> dict[str, Any]:
        if not self.source_registry_path.exists():
            raise AudioLibraryError(f"Source registry not found at {self.source_registry_path}.")
        return read_json(self.source_registry_path)

    def _allocate_asset_id(self, registry: dict[str, Any], asset_type: str) -> str:
        prefix = ASSET_TYPE_TO_PREFIX[asset_type]
        seq_key = ASSET_TYPE_TO_SEQ_KEY[asset_type]
        seq_map = registry.setdefault("next_sequence", {"bgm": 1, "sfx": 1, "ambience": 1, "foley": 1})
        existing_ids = {a.get("asset_id") for a in registry.get("assets", [])}
        num = int(seq_map.get(seq_key, 1))
        while f"{prefix}-{num:04d}" in existing_ids:
            num += 1
        seq_map[seq_key] = num + 1
        return f"{prefix}-{num:04d}"

    def _find_asset(self, registry: dict[str, Any], asset_id: str) -> dict[str, Any]:
        for asset in registry.get("assets", []):
            if asset.get("asset_id") == asset_id:
                return asset
        raise AudioLibraryError(f"Asset ID not found in registry: {asset_id!r}")

    def _resolve_stored_path(self, raw_path: str) -> Path:
        p = Path(raw_path)
        if p.is_absolute():
            return p
        for base in (self.workspace_root, self.library_root.parent, self.library_root):
            cand = base / p
            if cand.exists():
                return cand
        return self.workspace_root / p

    def _copy_evidence_files(
        self,
        source_key: str,
        asset_id: str,
        evidence_files: list[Path | str] | None,
    ) -> list[str]:
        stored: list[str] = []
        if not evidence_files:
            return stored
        ev_root = self.evidence_dir / source_key / asset_id
        ev_root.mkdir(parents=True, exist_ok=True)
        for item in evidence_files:
            raw_str = str(item).strip()
            if is_remote_url(raw_str):
                raise AutomatedDownloadProhibitedError(
                    f"Remote URL refused for license evidence: {raw_str!r}. "
                    "Save license text/screenshot/certificate locally via browser first."
                )
            src = Path(raw_str)
            if not src.exists() or not src.is_file():
                raise AudioLibraryError(f"Evidence file not found: {src}")
            dst = ev_root / src.name
            if dst.exists() and compute_sha256(dst) != compute_sha256(src):
                dst = ev_root / f"{src.stem}_{compute_sha256(src)[:8]}{src.suffix}"
            lossless_copy_verify(src, dst)
            stored.append(to_posix_rel(dst, self.workspace_root))
        return stored

    def load_blocked_hash_index(self, registry: dict[str, Any] | None = None) -> dict[str, dict[str, Any]]:
        """Build read-only SHA-256 blocklist across legacy assets, staged-only manifests & isolated workspace audio.

        Reads `legacy-quarantine/*/LEGACY_QUARANTINE_MANIFEST.json` strictly read-only without
        modifying any quarantine files. Covers:
        - Workspace legacy assets (`asset_registry.json -> legacy_assets[]`: 25 Mixkit, 16 BSB Phase 3C, 2 OGA)
        - Staged-only scratch hashes recorded in quarantine manifests (8 Mixkit + 1 BigSoundBank when valid 64-hex)
        - Internal/private isolated audio (`manifests/internal_isolated_hashes.json`: 73 reference analysis slices,
          TTS cache Charon WAVs, benchmark_dummy_6s.wav)
        """
        reg = registry if registry is not None else self.load_registry()
        index: dict[str, dict[str, Any]] = {}

        for leg in reg.get("legacy_assets", []):
            h = str(leg.get("sha256") or "").strip().lower()
            if len(h) == 64:
                index[h] = {
                    "category": "legacy_workspace",
                    "id": leg.get("legacy_asset_id"),
                    "source_platform": leg.get("source_platform"),
                    "status": leg.get("legacy_audit_status") or leg.get("status"),
                    "path": leg.get("preserved_original_path"),
                }

        for bucket in ("mixkit", "pixabay", "unknown"):
            mp = self.legacy_dir / bucket / "LEGACY_QUARANTINE_MANIFEST.json"
            if not mp.is_file():
                continue
            try:
                data = read_json(mp)
            except Exception:
                continue
            for item in data.get("workspace_assets") or []:
                h = str(item.get("sha256") or "").strip().lower()
                if len(h) == 64 and h not in index:
                    index[h] = {
                        "category": f"legacy_manifest_{bucket}",
                        "id": item.get("legacy_asset_id") or item.get("filename"),
                        "source_platform": item.get("source_platform") or bucket,
                        "status": item.get("legacy_audit_status") or "quarantined",
                        "path": item.get("preserved_original_path") or item.get("filename"),
                    }
            for item in data.get("scratch_staged_only_assets") or []:
                h = str(item.get("sha256") or "").strip().lower()
                if len(h) == 64 and h not in index:
                    index[h] = {
                        "category": f"legacy_staged_only_{bucket}",
                        "id": item.get("filename"),
                        "source_platform": item.get("source_tag") or bucket,
                        "status": item.get("legacy_audit_status") or "legacy_review",
                        "path": item.get("location") or item.get("filename"),
                    }

        if self.internal_blocklist_path.is_file():
            try:
                iso = read_json(self.internal_blocklist_path)
                for item in iso.get("entries") or []:
                    h = str(item.get("sha256") or "").strip().lower()
                    if len(h) == 64 and h not in index:
                        index[h] = {
                            "category": str(item.get("category") or "internal_isolated"),
                            "id": item.get("label") or item.get("relative_path"),
                            "source_platform": str(item.get("source") or "internal_workspace"),
                            "status": "isolated_non_library",
                            "path": item.get("relative_path"),
                        }
            except Exception:
                pass

        return index

    def import_local_file(
        self,
        source_file: Path | str,
        *,
        source_platform: str,
        asset_type: str,
        title: str,
        category: str = "uncategorized",
        description: str = "",
        creator: str = "unknown",
        source_url: str = "",
        download_date: str | None = None,
        acquisition_method: str = "manual_browser_download",
        license_name: str = "",
        license_url: str = "",
        license_version: str | None = None,
        license_revision: str | None = None,
        license_amendment_date: str | None = None,
        license_checked_date: str | None = None,
        license_evidence_files: list[Path | str] | None = None,
        commercial_use: str = "pending",
        attribution_required: bool | None = None,
        attribution_text: str = "",
        reuse_allowed: str = "pending_review",
        license_ai_training_clause_present: bool | None = None,
        license_ai_training_right_granted: bool | None = None,
        ai_training_allowed: bool | None = None,
        ai_training_policy: str | None = None,
        ai_training_restriction_source: str | None = None,
        ai_usage_allowed_by_studio: bool = False,
        ai_usage_compliant: bool | None = None,
        ai_usage_evidence: str | None = None,
        intended_distribution_mode: str = "audiovisual_project",
        license_free_distribution_right_present: bool | None = None,
        license_original_form_resale_prohibited: bool | None = None,
        license_explicit_distribution_prohibition_present: bool | None = None,
        license_distribution_rights_status: str | None = None,
        distribution_restriction_source: str | None = None,
        raw_sfx_distribution_allowed_by_studio: bool = False,
        license_clause_text_verified_locally: bool | None = None,
        content_id_status: str = "unknown",
        content_id_active_claim: bool = False,
        content_id_dispute_status: str = "none",
        source_specific: dict[str, Any] | None = None,
        mood: list[str] | None = None,
        intensity: str = "unknown",
        atmosphere: list[str] | None = None,
        sound_character: list[str] | None = None,
        cinematic_function: list[str] | None = None,
        horror_subcategory: str | None = None,
        scene_context: list[str] | None = None,
        voice_b_beats: list[str] | None = None,
        tags: list[str] | None = None,
        notes: str = "",
        strict_duplicate_error: bool = False,
    ) -> ImportResult:
        """Import a user-downloaded local audio file into `pending-review/`.

        - NEVER fetches remote URLs.
        - NEVER auto-approves (always enters as `pending_review`).
        - NEVER modifies or deletes the original file at `source_file`.
        - Reuses existing `asset_id` when an identical `SHA-256` already exists.
        """
        raw_src_str = str(source_file).strip()
        if is_remote_url(raw_src_str):
            raise AutomatedDownloadProhibitedError(
                f"Automated downloading from URL {raw_src_str!r} is strictly prohibited. "
                "Download the audio manually using your official browser and import the local file."
            )

        self.init_library()
        src_path = Path(raw_src_str).resolve()
        source_key = normalize_source_key(source_platform)
        canonical_source = WHITELISTED_SOURCES[source_key]["display_name"]
        canonical_type = normalize_asset_type(asset_type)

        if acquisition_method not in ALLOWED_ACQUISITION_METHODS:
            raise AudioLibraryError(f"Invalid acquisition_method: {acquisition_method!r}")
        if intensity not in ALLOWED_INTENSITIES:
            raise AudioLibraryError(f"Invalid intensity: {intensity!r}. Allowed: {ALLOWED_INTENSITIES}")
        if commercial_use not in ALLOWED_COMMERCIAL_USE:
            raise AudioLibraryError(f"Invalid commercial_use: {commercial_use!r}")
        if reuse_allowed not in ALLOWED_REUSE_ALLOWED:
            raise AudioLibraryError(f"Invalid reuse_allowed: {reuse_allowed!r}")
        if content_id_status not in ALLOWED_CONTENT_ID_STATUS:
            raise AudioLibraryError(f"Invalid content_id_status: {content_id_status!r}")
        if content_id_dispute_status not in ALLOWED_CONTENT_ID_DISPUTE_STATUS:
            raise AudioLibraryError(f"Invalid content_id_dispute_status: {content_id_dispute_status!r}")
        if intended_distribution_mode not in ALLOWED_DISTRIBUTION_MODES:
            raise AudioLibraryError(
                f"Invalid intended_distribution_mode: {intended_distribution_mode!r}. Allowed: {ALLOWED_DISTRIBUTION_MODES}"
            )
        if (
            license_distribution_rights_status is not None
            and license_distribution_rights_status not in ALLOWED_DISTRIBUTION_RIGHTS_STATUSES
        ):
            raise AudioLibraryError(
                f"Invalid license_distribution_rights_status: {license_distribution_rights_status!r}"
            )
        if (
            distribution_restriction_source is not None
            and distribution_restriction_source not in ALLOWED_DISTRIBUTION_RESTRICTION_SOURCES
        ):
            raise AudioLibraryError(
                f"Invalid distribution_restriction_source: {distribution_restriction_source!r}"
            )
        if ai_training_policy is not None and ai_training_policy not in ALLOWED_AI_TRAINING_POLICIES:
            raise AudioLibraryError(f"Invalid ai_training_policy: {ai_training_policy!r}")
        if (
            ai_training_restriction_source is not None
            and ai_training_restriction_source not in ALLOWED_AI_RESTRICTION_SOURCES
        ):
            raise AudioLibraryError(
                f"Invalid ai_training_restriction_source: {ai_training_restriction_source!r}"
            )
        if download_date and not is_valid_iso_date(download_date):
            raise AudioLibraryError(f"download_date must be YYYY-MM-DD (got {download_date!r})")
        if license_checked_date and not is_valid_iso_date(license_checked_date):
            raise AudioLibraryError(f"license_checked_date must be YYYY-MM-DD (got {license_checked_date!r})")

        clean_beats = normalize_tag_list(voice_b_beats)
        for b in clean_beats:
            if b not in VOICE_B_BEATS:
                raise AudioLibraryError(f"Invalid voice_b_beat {b!r}. Allowed: {VOICE_B_BEATS}")

        # 1. Probe local technical metadata & compute SHA-256
        tech = probe_local_audio(src_path)
        registry = self.load_registry()

        # 2. Exact SHA-256 duplicate check inside active/managed assets[]
        for existing in registry.get("assets", []):
            if existing.get("sha256") == tech.sha256:
                if strict_duplicate_error:
                    raise DuplicateAssetError(
                        f"Identical audio (SHA-256 {tech.sha256[:16]}...) already exists as {existing['asset_id']}."
                    )
                return ImportResult(
                    asset_id=existing["asset_id"],
                    status=existing["status"],
                    is_exact_duplicate=True,
                    duplicate_of_asset_id=existing["asset_id"],
                    asset=existing,
                    message=(
                        f"Identical audio already exists as {existing['asset_id']} "
                        f"(status={existing['status']}, sha256={tech.sha256[:16]}...). "
                        "No new asset ID was created; reuse the existing asset ID."
                    ),
                )

        # 3. Check collision against complete legacy & isolated-workspace SHA-256 blocklist
        blocked_index = self.load_blocked_hash_index(registry)
        legacy_collision = blocked_index.get(tech.sha256.lower())
        if legacy_collision is not None:
            cat_name = legacy_collision["category"]
            src_name = legacy_collision["source_platform"]
            item_id = legacy_collision["id"]
            if cat_name.startswith("internal_") or legacy_collision["status"] == "isolated_non_library":
                raise SourceNotWhitelistedError(
                    f"Blocked import: file SHA-256 matches isolated non-library workspace audio "
                    f"[{cat_name}] {item_id!r}. Reference video slices, TTS cache, and benchmark fixtures "
                    "must NOT enter the external audio library."
                )
            raise SourceNotWhitelistedError(
                f"Blocked import: file SHA-256 matches quarantined/legacy {src_name} asset "
                f"{item_id!r} (category={cat_name}, status={legacy_collision['status']}). "
                "Legacy Phase 3C hashes cannot be silently imported into the new library."
            )

        # 4. Near-duplicate check (heuristic only, never deletes anything)
        possible_dups = find_possible_duplicates(
            candidate_title=title,
            candidate_filename=src_path.name,
            candidate_duration=tech.duration_seconds,
            candidate_sha256=tech.sha256,
            existing_assets=registry.get("assets", []) + registry.get("legacy_assets", []),
        )

        # 5. Allocate stable immutable Asset ID
        asset_id = self._allocate_asset_id(registry, canonical_type)

        # 6. Copy audio non-destructively into pending-review/ (original stays intact)
        slug = slugify_filename(title or src_path.stem)
        stored_filename = f"{asset_id.lower()}_{slug}.{tech.file_format}"
        dest_audio = self.pending_dir / stored_filename
        copied_sha = lossless_copy_verify(src_path, dest_audio)
        assert copied_sha == tech.sha256

        # 7. Copy permanent local license evidence without modifying originals
        spec = dict(source_specific or {})
        evidence_paths = self._copy_evidence_files(source_key, asset_id, license_evidence_files)

        # Handle per-source defaults & copy supplemental evidence without modifying originals
        resolved_revision: str | None = license_revision.strip() if license_revision else (
            str(spec.get("license_revision")).strip() if spec.get("license_revision") else None
        )
        resolved_amendment_date: str | None = license_amendment_date.strip() if license_amendment_date else (
            str(spec.get("license_amendment_date")).strip() if spec.get("license_amendment_date") else None
        )
        resolved_clause_present: bool | None = license_ai_training_clause_present
        resolved_right_granted: bool | None = license_ai_training_right_granted
        resolved_free_dist_present: bool | None = license_free_distribution_right_present
        resolved_orig_resale_prohib: bool | None = license_original_form_resale_prohibited
        resolved_explicit_dist_prohib: bool | None = license_explicit_distribution_prohibition_present
        resolved_dist_rights_status: str | None = license_distribution_rights_status
        resolved_dist_restriction_src: str | None = distribution_restriction_source
        resolved_verbatim_verified: bool | None = license_clause_text_verified_locally

        if source_key == "zapsplat":
            tier = str(spec.get("license_tier") or "basic").strip().lower()
            spec["license_tier"] = tier
            prem_raw = spec.get("premium_subscription_evidence_paths") or []
            if prem_raw:
                spec["premium_subscription_evidence_paths"] = self._copy_evidence_files(
                    source_key, f"{asset_id}/premium_proof", prem_raw
                )
            # Default attribution policy: Basic ALWAYS requires ZapSplat credit; CC0 optional only when proven
            if attribution_required is None:
                attribution_required = False if tier == "cc0" else True
            if tier == "basic" and not attribution_text.strip():
                attribution_text = ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT
            if not license_url.strip():
                license_url = (
                    ZAPSPLAT_CC0_LICENSE_URL
                    if tier == "cc0"
                    else WHITELISTED_SOURCES["zapsplat"]["license_url"]
                )
            # IMPORTANT (Phase 3E.1.1): Do NOT default Basic download limit compliance to True!
            if tier == "basic":
                spec.setdefault("account_download_limit_respected", None)
            if tier == "cc0":
                resolved_clause_present = False if resolved_clause_present is None else bool(resolved_clause_present)
                resolved_ai_policy = ai_training_policy or "not_restricted_by_license_studio_disallows"
                resolved_ai_source = ai_training_restriction_source or "internal_studio_policy_only"
                resolved_ai_allowed = False if ai_training_allowed is None else bool(ai_training_allowed)
                resolved_ai_compliant = True if ai_usage_compliant is None else bool(ai_usage_compliant)
                if resolved_free_dist_present is None:
                    resolved_free_dist_present = True
                if resolved_orig_resale_prohib is None:
                    resolved_orig_resale_prohib = False
                if resolved_explicit_dist_prohib is None:
                    resolved_explicit_dist_prohib = False
                if resolved_dist_rights_status is None:
                    resolved_dist_rights_status = "not_restricted_by_license_cc0"
                if resolved_dist_restriction_src is None:
                    resolved_dist_restriction_src = "internal_studio_policy_only"
            else:
                resolved_clause_present = True if resolved_clause_present is None else bool(resolved_clause_present)
                resolved_right_granted = False if resolved_right_granted is None else bool(resolved_right_granted)
                resolved_ai_policy = ai_training_policy or "prohibited"
                resolved_ai_source = ai_training_restriction_source or "license_and_studio_policy"
                resolved_ai_allowed = False if ai_training_allowed is None else bool(ai_training_allowed)
                if ai_usage_compliant is not None:
                    resolved_ai_compliant = bool(ai_usage_compliant)
                elif "ai_usage_compliant" in spec:
                    resolved_ai_compliant = bool(spec["ai_usage_compliant"])
                else:
                    resolved_ai_compliant = False
                spec["ai_usage_compliant"] = resolved_ai_compliant
                if resolved_free_dist_present is None:
                    resolved_free_dist_present = False
                if resolved_orig_resale_prohib is None:
                    resolved_orig_resale_prohib = True
                if resolved_explicit_dist_prohib is None:
                    resolved_explicit_dist_prohib = True
                if resolved_dist_rights_status is None:
                    resolved_dist_rights_status = "prohibited_by_standard_license"
                if resolved_dist_restriction_src is None:
                    resolved_dist_restriction_src = "license_and_studio_policy"
        elif source_key == "bigsoundbank":
            cert_raw = spec.get("license_certificate_path")
            if cert_raw:
                copied_certs = self._copy_evidence_files(source_key, f"{asset_id}/certificate", [cert_raw])
                spec["license_certificate_path"] = copied_certs[0]
                if copied_certs[0] not in evidence_paths:
                    evidence_paths.append(copied_certs[0])
            if attribution_required is None:
                attribution_required = False
            if not license_url.strip():
                license_url = WHITELISTED_SOURCES["bigsoundbank"]["license_url"]
            # Do NOT fabricate an AI ban in CC0 1.0 text; distinguish internal studio policy clearly!
            resolved_clause_present = False if resolved_clause_present is None else bool(resolved_clause_present)
            resolved_ai_policy = ai_training_policy or "not_restricted_by_license_studio_disallows"
            resolved_ai_source = ai_training_restriction_source or "internal_studio_policy_only"
            resolved_ai_allowed = False if ai_training_allowed is None else bool(ai_training_allowed)
            resolved_ai_compliant = True if ai_usage_compliant is None else bool(ai_usage_compliant)
            if resolved_free_dist_present is None:
                resolved_free_dist_present = True
            if resolved_orig_resale_prohib is None:
                resolved_orig_resale_prohib = False
            if resolved_explicit_dist_prohib is None:
                resolved_explicit_dist_prohib = False
            if resolved_dist_rights_status is None:
                resolved_dist_rights_status = "not_restricted_by_license_cc0"
            if resolved_dist_restriction_src is None:
                resolved_dist_restriction_src = "internal_studio_policy_only"
        else:  # sonniss
            bundled_raw = spec.get("bundled_license_copy_paths") or []
            if bundled_raw:
                spec["bundled_license_copy_paths"] = self._copy_evidence_files(
                    source_key, f"{asset_id}/bundled_license_copy", bundled_raw
                )
            perm_raw = spec.get("ai_training_written_permission_evidence_paths") or []
            if perm_raw:
                spec["ai_training_written_permission_evidence_paths"] = self._copy_evidence_files(
                    source_key, f"{asset_id}/ai_written_permission", perm_raw
                )
            dist_perm_raw = spec.get("distribution_written_permission_evidence_paths") or []
            if dist_perm_raw:
                spec["distribution_written_permission_evidence_paths"] = self._copy_evidence_files(
                    source_key, f"{asset_id}/distribution_written_permission", dist_perm_raw
                )
            if attribution_required is None:
                attribution_required = False
            if not license_url.strip():
                license_url = WHITELISTED_SOURCES["sonniss"]["license_url"]
            spec.setdefault("is_gdc_bundle", False)
            spec.setdefault("license_evidence_source", "official_website_snapshot")
            spec.setdefault("license_version_matches_download_date", False)

            # Inspect download-date revision purely to default factual clause flags accurately
            # (NEVER auto-fills download_date and NEVER overwrites an explicit caller-supplied version/revision!)
            son_probe = resolve_sonniss_license_version(download_date, library_root=self.library_root)
            if resolved_revision is None and son_probe.resolved_revision is not None:
                resolved_revision = son_probe.resolved_revision
            if resolved_amendment_date is None and son_probe.amendment_date is not None:
                resolved_amendment_date = son_probe.amendment_date
            spec["license_revision"] = resolved_revision
            spec["license_amendment_date"] = resolved_amendment_date

            is_pre_amend = resolved_revision == "pre_2024_amendment"
            if resolved_clause_present is None:
                resolved_clause_present = (
                    son_probe.explicit_ai_clause_present
                    if son_probe.explicit_ai_clause_present is not None
                    else (False if is_pre_amend else None)
                )
            if resolved_right_granted is None:
                # Official archive confirms NO Sonniss GDC license version ever granted AI training rights
                resolved_right_granted = False
            if is_pre_amend:
                resolved_ai_policy = ai_training_policy or "no_explicit_clause_no_right_granted_studio_prohibits"
                resolved_ai_source = ai_training_restriction_source or "archive_no_grant_and_studio_policy"
            else:
                resolved_ai_policy = ai_training_policy or "prohibited_without_express_written_permission"
                resolved_ai_source = ai_training_restriction_source or "license_and_studio_policy"
            resolved_ai_allowed = False if ai_training_allowed is None else bool(ai_training_allowed)
            if ai_usage_compliant is not None:
                resolved_ai_compliant = bool(ai_usage_compliant)
            elif "ai_usage_compliant" in spec:
                resolved_ai_compliant = bool(spec["ai_usage_compliant"])
            else:
                resolved_ai_compliant = False
            spec["ai_usage_compliant"] = resolved_ai_compliant

            # Per-revision Sonniss distribution-rights defaults (strictly separated from studio policy)
            rev_defaults = get_sonniss_revision_defaults(resolved_revision)
            if resolved_free_dist_present is None:
                resolved_free_dist_present = (
                    son_probe.free_distribution_right_present
                    if son_probe.resolved_revision == resolved_revision
                    else (rev_defaults.get("license_free_distribution_right_present") if rev_defaults else None)
                )
            if resolved_orig_resale_prohib is None:
                resolved_orig_resale_prohib = (
                    son_probe.original_form_resale_prohibited
                    if son_probe.resolved_revision == resolved_revision
                    else (rev_defaults.get("license_original_form_resale_prohibited") if rev_defaults else None)
                )
            if resolved_explicit_dist_prohib is None:
                resolved_explicit_dist_prohib = (
                    son_probe.explicit_distribution_prohibition_present
                    if son_probe.resolved_revision == resolved_revision
                    else (rev_defaults.get("license_explicit_distribution_prohibition_present") if rev_defaults else None)
                )
            if resolved_dist_rights_status is None:
                status_val = (
                    son_probe.distribution_rights_status
                    if son_probe.resolved_revision == resolved_revision
                    else (rev_defaults.get("license_distribution_rights_status") if rev_defaults else None)
                )
                resolved_dist_rights_status = status_val or "unverified"
            if resolved_dist_restriction_src is None:
                has_dist_perm = bool(spec.get("distribution_written_permission_evidence_paths"))
                eff_mode_for_src = (
                    "raw_asset_pack"
                    if spec.get("distribute_as_raw_asset_pack") is True
                    and intended_distribution_mode not in FORBIDDEN_DISTRIBUTION_MODES
                    else intended_distribution_mode
                )
                resolved_dist_restriction_src = compute_sonniss_distribution_restriction_source(
                    resolved_revision if son_probe.status == "version_verified" else None,
                    eff_mode_for_src,
                    has_written_permission=has_dist_perm,
                )
            if resolved_verbatim_verified is None:
                resolved_verbatim_verified = (
                    son_probe.verbatim_clause_text_verified_locally
                    if son_probe.resolved_revision == resolved_revision
                    else False
                )

        # Build full metadata record (strictly NO invented assumptions or substituted download_date!)
        note_parts = [notes.strip()] if notes.strip() else []
        asset_record: dict[str, Any] = {
            "asset_id": asset_id,
            "asset_type": canonical_type,
            "category": (category or "uncategorized").strip().lower(),
            "horror_subcategory": horror_subcategory.strip().lower() if horror_subcategory else None,
            "sound_character": normalize_tag_list(sound_character),
            "tags": normalize_tag_list(tags),
            "title": title.strip() or src_path.stem,
            "description": description.strip(),
            "creator": creator.strip() or "unknown",
            "source_platform": canonical_source,
            "source_url": source_url.strip(),
            "original_filename": src_path.name,
            "stored_filename": stored_filename,
            "file_path": to_posix_rel(dest_audio, self.workspace_root),
            "file_size_bytes": tech.file_size_bytes,
            "file_format": tech.file_format,
            "codec": tech.codec,
            "bit_rate": tech.bit_rate,
            "duration_seconds": tech.duration_seconds,
            "sample_rate": tech.sample_rate,
            "channels": tech.channels,
            "sha256": tech.sha256,
            "download_date": download_date.strip() if download_date else None,
            "imported_at_utc": utc_now_iso(),
            "acquisition_method": acquisition_method,
            "license_name": license_name.strip(),
            "license_url": license_url.strip(),
            "license_version": license_version.strip() if license_version else None,
            "license_revision": resolved_revision,
            "license_amendment_date": resolved_amendment_date,
            "license_checked_date": license_checked_date.strip() if license_checked_date else None,
            "license_evidence_paths": evidence_paths,
            "commercial_use": commercial_use,
            "attribution_required": bool(attribution_required),
            "attribution_text": attribution_text.strip(),
            "reuse_allowed": reuse_allowed,
            "intended_distribution_mode": intended_distribution_mode,
            "license_free_distribution_right_present": resolved_free_dist_present,
            "license_original_form_resale_prohibited": resolved_orig_resale_prohib,
            "license_explicit_distribution_prohibition_present": resolved_explicit_dist_prohib,
            "license_distribution_rights_status": resolved_dist_rights_status,
            "distribution_restriction_source": resolved_dist_restriction_src,
            "raw_sfx_distribution_allowed_by_studio": bool(raw_sfx_distribution_allowed_by_studio),
            "license_clause_text_verified_locally": resolved_verbatim_verified,
            "license_ai_training_clause_present": resolved_clause_present,
            "license_ai_training_right_granted": resolved_right_granted,
            "ai_training_allowed": resolved_ai_allowed,
            "ai_training_policy": resolved_ai_policy,
            "ai_training_restriction_source": resolved_ai_source,
            "ai_usage_allowed_by_studio": bool(ai_usage_allowed_by_studio),
            "ai_usage_compliant": resolved_ai_compliant,
            "ai_usage_evidence": ai_usage_evidence.strip() if ai_usage_evidence else None,
            "content_id_status": content_id_status,
            "content_id_active_claim": bool(content_id_active_claim),
            "content_id_dispute_status": content_id_dispute_status,
            "source_specific": spec,
            "mood": normalize_tag_list(mood),
            "intensity": intensity,
            "atmosphere": normalize_tag_list(atmosphere),
            "cinematic_function": normalize_tag_list(cinematic_function),
            "scene_context": normalize_tag_list(scene_context),
            "voice_b_beats": clean_beats,
            "used_in_projects": [],
            "derived_files": [],
            "status": "pending_review",  # NEVER auto-approved!
            "approval": None,
            "possible_duplicates": possible_dups,
            "notes": " | ".join(note_parts),
        }

        # Refuse saving secrets before modifying registry
        try:
            assert_no_secrets_in_metadata(asset_record)
        except Exception:
            if dest_audio.exists():
                dest_audio.unlink()
            raise

        registry.setdefault("assets", []).append(asset_record)
        self.save_registry(registry)

        gate_preview = evaluate_license_gate(asset_record, self.library_root, self.workspace_root)
        return ImportResult(
            asset_id=asset_id,
            status="pending_review",
            is_exact_duplicate=False,
            legacy_collision=legacy_collision,
            possible_duplicates=possible_dups,
            gate_preview=gate_preview,
            asset=asset_record,
            message=(
                f"Imported {src_path.name} as {asset_id} with status 'pending_review'. "
                + (
                    "License Gate prerequisites appear ready; run manual `approve` after human verification."
                    if gate_preview.eligible
                    else f"Pending items before approval: {'; '.join(gate_preview.reasons)}"
                )
            ),
        )

    def import_sonniss_archive(
        self,
        archive_path: Path | str,
        *,
        bundle_name: str,
        download_date: str | None,
        license_version: str | None,
        license_evidence_files: list[Path | str],
        license_revision: str | None = None,
        license_amendment_date: str | None = None,
        is_gdc_bundle: bool = True,
        bundled_license_copy_files: list[Path | str] | None = None,
        license_evidence_source: str = "official_website_snapshot",
        asset_type: str = "sound_effect",
        category: str = "horror",
        source_url: str = "https://gdc.sonniss.com/",
        license_name: str = "Sonniss GDC Game Audio Bundle License",
        license_effective_date: str | None = None,
        license_version_matches_download_date: bool = False,
        ai_usage_compliant: bool = False,
        ai_usage_evidence: str | None = None,
        intended_distribution_mode: str = "audiovisual_project",
        commercial_use: str = "pending",
        reuse_allowed: str = "pending_review",
        mood: list[str] | None = None,
        intensity: str = "unknown",
        atmosphere: list[str] | None = None,
        cinematic_function: list[str] | None = None,
    ) -> list[ImportResult]:
        """Extract a user-downloaded local Sonniss #GameAudioGDC ZIP/RAR archive into `pending-review/`."""
        if is_remote_url(str(archive_path)):
            raise AutomatedDownloadProhibitedError(
                "Automated downloading of Sonniss bundles is strictly prohibited. "
                "Download the archive manually from https://gdc.sonniss.com/ first."
            )
        arc = Path(archive_path).resolve()
        results: list[ImportResult] = []
        with tempfile.TemporaryDirectory(prefix="sonniss_local_extract_") as tmp_dir:
            extracted = extract_local_archive(arc, Path(tmp_dir))
            if not extracted:
                raise AudioLibraryError(f"No supported audio files found inside archive {arc.name}.")
            for audio_file in extracted:
                title = audio_file.stem.replace("_", " ").replace("-", " ").strip()
                spec: dict[str, Any] = {
                    "is_gdc_bundle": bool(is_gdc_bundle),
                    "bundle_name": bundle_name,
                    "archive_filename": arc.name,
                    "license_effective_date": license_effective_date,
                    "license_version_matches_download_date": license_version_matches_download_date,
                    "license_evidence_source": license_evidence_source,
                    "ai_usage_compliant": ai_usage_compliant,
                }
                if bundled_license_copy_files:
                    spec["bundled_license_copy_paths"] = [str(p) for p in bundled_license_copy_files]
                res = self.import_local_file(
                    audio_file,
                    source_platform="Sonniss",
                    asset_type=asset_type,
                    title=title,
                    category=category,
                    source_url=source_url,
                    download_date=download_date,
                    acquisition_method="manual_browser_download",
                    license_name=license_name,
                    license_version=license_version,
                    license_revision=license_revision,
                    license_amendment_date=license_amendment_date,
                    license_evidence_files=license_evidence_files,
                    commercial_use=commercial_use,
                    reuse_allowed=reuse_allowed,
                    ai_usage_compliant=ai_usage_compliant,
                    ai_usage_evidence=ai_usage_evidence,
                    intended_distribution_mode=intended_distribution_mode,
                    source_specific=spec,
                    mood=mood,
                    intensity=intensity,
                    atmosphere=atmosphere,
                    cinematic_function=cinematic_function,
                )
                results.append(res)
        return results

    def update_asset_metadata(
        self,
        asset_id: str,
        updates: dict[str, Any],
        add_evidence_files: list[Path | str] | None = None,
    ) -> dict[str, Any]:
        """Safely update mutable metadata fields (cannot mutate asset_id, sha256, or bypass License Gate)."""
        immutable = {"asset_id", "sha256", "original_filename", "status", "approval", "used_in_projects"}
        blocked = immutable.intersection(updates.keys())
        if blocked:
            raise AudioLibraryError(
                f"Cannot directly edit protected fields {sorted(blocked)}. "
                "Use dedicated approve/reject/quarantine/record_project_usage methods."
            )
        registry = self.load_registry()
        asset = self._find_asset(registry, asset_id)
        for k, v in updates.items():
            if k == "source_specific" and isinstance(v, dict):
                asset.setdefault("source_specific", {}).update(v)
                if "ai_usage_compliant" in v and "ai_usage_compliant" not in updates:
                    asset["ai_usage_compliant"] = bool(v["ai_usage_compliant"])
            elif k in ("mood", "atmosphere", "cinematic_function", "scene_context", "sound_character", "tags", "voice_b_beats"):
                asset[k] = normalize_tag_list(v)
            else:
                asset[k] = v

        # Keep `distribution_restriction_source` consistent if a Sonniss asset's mode or written permission
        # was updated without explicitly passing `distribution_restriction_source`.
        if (
            asset.get("source_platform") == "Sonniss"
            and "distribution_restriction_source" in asset
            and "distribution_restriction_source" not in updates
            and (
                "intended_distribution_mode" in updates
                or (
                    isinstance(updates.get("source_specific"), dict)
                    and (
                        "distribution_written_permission_evidence_paths" in updates["source_specific"]
                        or "distribute_as_raw_asset_pack" in updates["source_specific"]
                    )
                )
            )
        ):
            spec_cur = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
            son_probe = resolve_sonniss_license_version(asset.get("download_date"), library_root=self.library_root)
            cur_mode = str(asset.get("intended_distribution_mode") or "audiovisual_project").strip().lower()
            if spec_cur.get("distribute_as_raw_asset_pack") is True and cur_mode not in FORBIDDEN_DISTRIBUTION_MODES:
                cur_mode = "raw_asset_pack"
            asset["distribution_restriction_source"] = compute_sonniss_distribution_restriction_source(
                son_probe.resolved_revision if son_probe.status == "version_verified" else None,
                cur_mode,
                has_written_permission=bool(spec_cur.get("distribution_written_permission_evidence_paths")),
            )

        if add_evidence_files:
            source_key = normalize_source_key(asset["source_platform"])
            new_ev = self._copy_evidence_files(source_key, asset_id, add_evidence_files)
            cur = asset.setdefault("license_evidence_paths", [])
            for p in new_ev:
                if p not in cur:
                    cur.append(p)

        assert_no_secrets_in_metadata(asset)
        self.save_registry(registry)
        return asset

    def check_license_gate(self, asset_id: str) -> LicenseGateResult:
        registry = self.load_registry()
        asset = self._find_asset(registry, asset_id)
        return evaluate_license_gate(asset, self.library_root, self.workspace_root)

    def approve_asset(
        self,
        asset_id: str,
        *,
        approved_by: str,
        gate_notes: str = "",
        license_checked_date: str | None = None,
    ) -> dict[str, Any]:
        """Explicit manual approval step guarded strictly by the License Gate."""
        if not approved_by or not approved_by.strip():
            raise LicenseGateError("Manual approval requires a non-empty `approved_by` reviewer identifier.")

        registry = self.load_registry()
        asset = self._find_asset(registry, asset_id)

        if license_checked_date:
            if not is_valid_iso_date(license_checked_date):
                raise AudioLibraryError(f"license_checked_date must be YYYY-MM-DD (got {license_checked_date!r})")
            asset["license_checked_date"] = license_checked_date
        elif not asset.get("license_checked_date"):
            asset["license_checked_date"] = utc_now_iso()[:10]

        gate = evaluate_license_gate(asset, self.library_root, self.workspace_root)
        if not gate.eligible:
            asset["status"] = "pending_review"
            self.save_registry(registry)
            raise LicenseGateError(
                f"Asset {asset_id} FAILED License Gate and remains 'pending_review': "
                + " | ".join(gate.reasons)
            )

        # Move audio copy losslessly from pending-review/ -> approved/<subdir>/
        subdir = ASSET_TYPE_TO_SUBDIR[asset["asset_type"]]
        src_audio = self._resolve_stored_path(asset["file_path"])
        dst_audio = self.approved_dir / subdir / asset["stored_filename"]
        moved_sha = lossless_move_verify(src_audio, dst_audio)
        if moved_sha != asset["sha256"]:
            raise AudioLibraryError(f"SHA-256 mismatch during approval move for {asset_id}!")

        asset["file_path"] = to_posix_rel(dst_audio, self.workspace_root)
        asset["status"] = "approved"
        asset["approval"] = {
            "approved_by": approved_by.strip(),
            "approved_at_utc": utc_now_iso(),
            "gate_notes": gate_notes.strip(),
            "warnings": gate.warnings,
        }
        self.save_registry(registry)
        return asset

    def reject_asset(self, asset_id: str, *, reason: str) -> dict[str, Any]:
        registry = self.load_registry()
        asset = self._find_asset(registry, asset_id)
        src_audio = self._resolve_stored_path(asset["file_path"])
        dst_audio = self.rejected_dir / asset["stored_filename"]
        if src_audio.exists():
            lossless_move_verify(src_audio, dst_audio)
            asset["file_path"] = to_posix_rel(dst_audio, self.workspace_root)
        asset["status"] = "rejected"
        asset["approval"] = None
        asset["notes"] = (f"{asset.get('notes', '')} | REJECTED: {reason}".strip(" |"))
        self.save_registry(registry)
        return asset

    def quarantine_asset(self, asset_id: str, *, reason: str, bucket: str = "unknown") -> dict[str, Any]:
        if bucket not in ("mixkit", "pixabay", "unknown"):
            raise AudioLibraryError(f"Invalid quarantine bucket: {bucket!r}")
        registry = self.load_registry()
        asset = self._find_asset(registry, asset_id)
        src_audio = self._resolve_stored_path(asset["file_path"])
        dst_audio = self.legacy_dir / bucket / asset["stored_filename"]
        if src_audio.exists():
            lossless_move_verify(src_audio, dst_audio)
            asset["file_path"] = to_posix_rel(dst_audio, self.workspace_root)
        asset["status"] = "quarantined"
        asset["approval"] = None
        asset["notes"] = (f"{asset.get('notes', '')} | QUARANTINED: {reason}".strip(" |"))
        self.save_registry(registry)
        return asset

    def get_asset(self, asset_id: str) -> dict[str, Any]:
        registry = self.load_registry()
        return self._find_asset(registry, asset_id)

    def get_approved_asset(self, asset_id: str) -> dict[str, Any]:
        """Strict selector for production pipeline: rejects ANY non-approved status."""
        registry = self.load_registry()
        # Check legacy_assets explicitly for clear error message
        for leg in registry.get("legacy_assets", []):
            if leg.get("legacy_asset_id") == asset_id:
                raise AssetNotApprovedError(
                    f"Legacy asset {asset_id} ({leg.get('source_platform')}, status={leg.get('status')}) "
                    "is quarantined/blocked and cannot be selected for new production."
                )
        asset = self._find_asset(registry, asset_id)
        if asset.get("status") != "approved":
            raise AssetNotApprovedError(
                f"Asset {asset_id} has status {asset.get('status')!r}; ONLY 'approved' assets may be used in production."
            )
        spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
        dist_mode = str(asset.get("intended_distribution_mode") or "audiovisual_project").strip().lower()
        if (
            dist_mode in FORBIDDEN_DISTRIBUTION_MODES
            or spec.get("distribute_as_raw_asset_pack") is True
            or asset.get("raw_sfx_distribution_allowed_by_studio") is True
        ):
            src_note = asset.get("distribution_restriction_source") or "internal_studio_policy_only"
            raise AssetNotApprovedError(
                f"Asset {asset_id} cannot be selected for standalone raw distribution/sale "
                f"(mode={dist_mode!r}, restriction_source={src_note!r}); pipeline permits synchronized "
                "audiovisual project use only."
            )
        return asset

    def search_assets(
        self,
        *,
        query: str | None = None,
        asset_type: str | None = None,
        category: str | None = None,
        source_platform: str | None = None,
        min_duration: float | None = None,
        max_duration: float | None = None,
        tags: list[str] | None = None,
        mood: list[str] | None = None,
        intensity: str | None = None,
        atmosphere: list[str] | None = None,
        sound_character: list[str] | None = None,
        cinematic_function: list[str] | None = None,
        horror_subcategory: str | None = None,
        scene_context: list[str] | None = None,
        voice_b_beat: str | None = None,
        status: str | None = None,
        content_id_status: str | None = None,
        license_keyword: str | None = None,
        approved_only: bool = True,
    ) -> list[dict[str, Any]]:
        """Deterministic tag/attribute search (NO external AI/embeddings).

        Defaults to `approved_only=True` so legacy, pending_review, rejected, and
        quarantined assets NEVER appear as selectable candidates for new projects.
        """
        registry = self.load_registry()
        norm_type = normalize_asset_type(asset_type) if asset_type else None
        q = (query or "").strip().lower()
        req_tags = set(normalize_tag_list(tags))
        req_mood = set(normalize_tag_list(mood))
        req_atmo = set(normalize_tag_list(atmosphere))
        req_char = set(normalize_tag_list(sound_character))
        req_func = set(normalize_tag_list(cinematic_function))
        req_ctx = set(normalize_tag_list(scene_context))
        req_beat = (voice_b_beat or "").strip().lower() or None
        req_src = (source_platform or "").strip().lower() or None
        req_cat = (category or "").strip().lower() or None
        req_sub = (horror_subcategory or "").strip().lower() or None
        req_int = (intensity or "").strip().lower() or None
        req_cid = (content_id_status or "").strip().lower() or None
        req_lic = (license_keyword or "").strip().lower() or None

        if status and status not in ALLOWED_ASSET_STATUSES:
            raise AudioLibraryError(f"Invalid status filter: {status!r}")

        results: list[dict[str, Any]] = []
        for asset in registry.get("assets", []):
            st = asset.get("status")
            if approved_only and st != "approved":
                continue
            if status and st != status:
                continue
            if norm_type and asset.get("asset_type") != norm_type:
                continue
            if req_cat and str(asset.get("category") or "").lower() != req_cat:
                continue
            if req_sub and str(asset.get("horror_subcategory") or "").lower() != req_sub:
                continue
            if req_src and str(asset.get("source_platform") or "").lower() != req_src:
                continue
            dur = float(asset.get("duration_seconds") or 0.0)
            if min_duration is not None and dur < min_duration:
                continue
            if max_duration is not None and dur > max_duration:
                continue
            if req_int and str(asset.get("intensity") or "").lower() != req_int:
                continue
            if req_cid and str(asset.get("content_id_status") or "").lower() != req_cid:
                continue
            if req_lic and req_lic not in str(asset.get("license_name") or "").lower():
                continue
            if req_tags and not req_tags.issubset(set(asset.get("tags") or [])):
                continue
            if req_mood and not req_mood.intersection(set(asset.get("mood") or [])):
                continue
            if req_atmo and not req_atmo.intersection(set(asset.get("atmosphere") or [])):
                continue
            if req_char and not req_char.intersection(set(asset.get("sound_character") or [])):
                continue
            if req_func and not req_func.intersection(set(asset.get("cinematic_function") or [])):
                continue
            if req_ctx and not req_ctx.intersection(set(asset.get("scene_context") or [])):
                continue
            if req_beat and req_beat not in (asset.get("voice_b_beats") or []):
                continue
            if q:
                haystack = " ".join([
                    str(asset.get("asset_id") or ""),
                    str(asset.get("title") or ""),
                    str(asset.get("description") or ""),
                    str(asset.get("category") or ""),
                    str(asset.get("horror_subcategory") or ""),
                    str(asset.get("original_filename") or ""),
                    " ".join(asset.get("tags") or []),
                    " ".join(asset.get("mood") or []),
                    " ".join(asset.get("atmosphere") or []),
                    " ".join(asset.get("sound_character") or []),
                    " ".join(asset.get("cinematic_function") or []),
                    " ".join(asset.get("scene_context") or []),
                    str(asset.get("notes") or ""),
                ]).lower()
                if q not in haystack:
                    continue
            results.append(asset)
        return results

    def record_project_usage(
        self,
        *,
        project_id: str,
        asset_id: str,
        scene_id: str,
        usage_type: str,
        start_ms: int | None = None,
        end_ms: int | None = None,
        gain_db: float | None = None,
        editing_notes: str = "",
        project_manifest_path: Path | str | None = None,
    ) -> dict[str, Any]:
        """Record actual usage of an APPROVED asset in a project (supports multi-project reuse).

        Updates BOTH `asset.used_in_projects` in `asset_registry.json` AND the project's
        `audio_usage_manifest.json` (if `project_manifest_path` is provided or derived).
        """
        if not project_id.strip() or not scene_id.strip():
            raise AudioLibraryError("project_id and scene_id must be non-empty.")

        # Enforce hard approval gate
        approved_asset = self.get_approved_asset(asset_id)

        registry = self.load_registry()
        asset = self._find_asset(registry, approved_asset["asset_id"])

        spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
        license_basis = asset.get("license_name") or "verified"
        if asset.get("license_version"):
            license_basis = f"{license_basis} ({asset['license_version']})"
        elif spec.get("license_tier"):
            license_basis = f"{license_basis} [tier={spec['license_tier']}]"

        usage_record = {
            "project_id": project_id.strip(),
            "asset_id": asset["asset_id"],
            "usage_type": usage_type.strip().lower(),
            "scene_id": scene_id.strip(),
            "start_ms": start_ms,
            "end_ms": end_ms,
            "gain_db": gain_db,
            "editing_notes": editing_notes.strip(),
            "source_platform": asset["source_platform"],
            "source_url": asset["source_url"],
            "license_basis": license_basis,
            "license_url": asset["license_url"],
            "attribution_required": bool(asset["attribution_required"]),
            "attribution_text": asset.get("attribution_text") or "",
            "asset_sha256": asset["sha256"],
            "recorded_at_utc": utc_now_iso(),
        }

        asset_entry = {k: v for k, v in usage_record.items() if k != "asset_id"}
        asset.setdefault("used_in_projects", []).append(asset_entry)
        self.save_registry(registry)

        if project_manifest_path is not None:
            mp = Path(project_manifest_path)
            if mp.exists():
                manifest = read_json(mp)
            else:
                manifest = {
                    "schema_version": "1.0.0",
                    "project_id": project_id.strip(),
                    "audio_direction": AUDIO_DIRECTION_NAME,
                    "narrator_voice": DEFAULT_NARRATOR_VOICE,
                    "created_at_utc": utc_now_iso(),
                    "usages": [],
                }
            manifest["updated_at_utc"] = utc_now_iso()
            manifest.setdefault("usages", []).append(usage_record)
            atomic_write_json(mp, manifest)

        return usage_record

    def register_derived_file(
        self,
        parent_asset_id: str,
        derived_file: Path | str,
        *,
        operation: str,
        notes: str = "",
    ) -> dict[str, Any]:
        """Store a non-destructive edited/trimmed/normalized derived file while verifying original SHA-256."""
        registry = self.load_registry()
        asset = self._find_asset(registry, parent_asset_id)
        orig_path = self._resolve_stored_path(asset["file_path"])
        if not orig_path.exists():
            raise AudioLibraryError(f"Original asset file missing for {parent_asset_id}: {orig_path}")
        if compute_sha256(orig_path) != asset["sha256"]:
            raise AudioLibraryError(f"Original asset file integrity broken for {parent_asset_id}!")

        src_der = Path(derived_file).resolve()
        if not src_der.exists():
            raise AudioLibraryError(f"Derived file not found: {src_der}")
        dst_dir = self.derived_dir / parent_asset_id
        dst_der = dst_dir / src_der.name
        der_sha = lossless_copy_verify(src_der, dst_der)

        rec = {
            "derived_path": to_posix_rel(dst_der, self.workspace_root),
            "operation": operation.strip(),
            "sha256": der_sha,
            "parent_sha256_verified": asset["sha256"],
            "notes": notes.strip(),
            "created_at_utc": utc_now_iso(),
        }
        asset.setdefault("derived_files", []).append(rec)
        self.save_registry(registry)
        return rec

    def verify_integrity(self) -> dict[str, Any]:
        """Verify SHA-256 of every stored audio file and presence of every evidence file."""
        registry = self.load_registry()
        checked_assets = 0
        mismatches: list[str] = []
        missing_evidence: list[str] = []

        for asset in registry.get("assets", []):
            checked_assets += 1
            aid = asset["asset_id"]
            ap = self._resolve_stored_path(asset["file_path"])
            if not ap.exists():
                mismatches.append(f"{aid}: missing audio file {asset['file_path']}")
            else:
                got = compute_sha256(ap)
                if got != asset["sha256"]:
                    mismatches.append(f"{aid}: sha256 mismatch ({got[:12]} != {asset['sha256'][:12]})")
            for ev in asset.get("license_evidence_paths") or []:
                ep = self._resolve_stored_path(ev)
                if not ep.exists():
                    missing_evidence.append(f"{aid}: missing evidence {ev}")

        checked_legacy = 0
        legacy_mismatches: list[str] = []
        for leg in registry.get("legacy_assets", []):
            checked_legacy += 1
            lid = leg["legacy_asset_id"]
            lp = self._resolve_stored_path(leg["preserved_original_path"])
            if not lp.exists():
                legacy_mismatches.append(f"{lid}: missing legacy file {leg['preserved_original_path']}")
            else:
                got = compute_sha256(lp)
                if got != leg["sha256"]:
                    legacy_mismatches.append(f"{lid}: legacy sha256 mismatch")

        return {
            "ok": not (mismatches or missing_evidence or legacy_mismatches),
            "checked_assets": checked_assets,
            "checked_legacy_assets": checked_legacy,
            "audio_mismatches": mismatches,
            "missing_evidence": missing_evidence,
            "legacy_mismatches": legacy_mismatches,
        }

    def summary(self) -> dict[str, Any]:
        registry = self.load_registry()
        assets = registry.get("assets", [])
        by_status: dict[str, int] = {s: 0 for s in ALLOWED_ASSET_STATUSES}
        by_source: dict[str, int] = {}
        by_type: dict[str, int] = {}
        for a in assets:
            st = a.get("status", "unknown")
            by_status[st] = by_status.get(st, 0) + 1
            sp = a.get("source_platform", "unknown")
            by_source[sp] = by_source.get(sp, 0) + 1
            at = a.get("asset_type", "unknown")
            by_type[at] = by_type.get(at, 0) + 1

        legacy = registry.get("legacy_assets", [])
        legacy_by_source: dict[str, int] = {}
        for leg in legacy:
            sp = leg.get("source_platform", "unknown")
            legacy_by_source[sp] = legacy_by_source.get(sp, 0) + 1

        blocked_total = len(self.load_blocked_hash_index(registry))
        return {
            "library_root": str(self.library_root),
            "audio_direction": AUDIO_DIRECTION_NAME,
            "default_narrator_voice": DEFAULT_NARRATOR_VOICE,
            "total_assets": len(assets),
            "approved_selectable_count": by_status.get("approved", 0),
            "by_status": by_status,
            "by_source": by_source,
            "by_type": by_type,
            "legacy_blocked_count": len(legacy),
            "legacy_by_source": legacy_by_source,
            "total_blocked_hashes_indexed": blocked_total,
            "next_sequence": registry.get("next_sequence", {}),
        }
