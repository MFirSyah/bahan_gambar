"""Strict License Gate, Sonniss version resolver & secret-leak guard (Phase 3E.1.2).

Key principles:
- Whitelist membership NEVER grants automatic approval.
- Sonniss #GameAudioGDC license version is resolved strictly from ACTUAL `download_date`
  (NOT bundle year, NOT import date, NOT file creation/mtime).
- License rights (what the applicable license text permits or restricts on `download_date`)
  are STRICTLY separated from internal studio policy (stricter studio restrictions), for both
  AI training AND standalone raw SFX distribution across all three Sonniss revisions.
- Content ID status is separated from legal license rights: `unknown` never invalidates
  a verified license; `not_registered_confirmed` never guarantees zero false claims;
  `registered` or active unresolved claims trigger manual review without accusing illegality.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Sequence

from .models import (
    DEFAULT_SONNISS_LICENSE_SCHEDULE,
    FORBIDDEN_DISTRIBUTION_MODES,
    SALE_DISTRIBUTION_MODES,
    SONNISS_PREVIOUS_VERSIONS_URL,
    WHITELISTED_SOURCES,
    ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT,
    SecretInMetadataError,
    extract_url_host,
    is_valid_iso_date,
    normalize_source_key,
    read_json,
)

# Credential/secret patterns forbidden in metadata fields (Phase 3E §8)
_SECRET_VALUE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("google_api_key", re.compile(r"AIza[0-9A-Za-z_-]{20,}")),
    ("bearer_token", re.compile(r"\bBearer\s+[A-Za-z0-9._\-]{16,}", re.IGNORECASE)),
    ("jwt_token", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")),
    ("private_key_block", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("cookie_header", re.compile(r"\b(?:PHPSESSID|sessionid|connect\.sid|cf_clearance|__cf_bm)\s*=", re.IGNORECASE)),
    ("inline_password", re.compile(r"\b(?:password|passwd|api_key|secret_key|session_token)\s*[:=]\s*['\"]?[^\s'\"]{6,}", re.IGNORECASE)),
]

_FORBIDDEN_KEY_NAMES = {
    "api_key",
    "apikey",
    "password",
    "passwd",
    "cookie",
    "cookies",
    "session_token",
    "access_token",
    "refresh_token",
    "authorization",
    "secret",
    "client_secret",
}

_BSB_FREE_LABEL_RE = re.compile(r"free\s+and\s+royalty[- ]free", re.IGNORECASE)
_CC0_LABEL_RE = re.compile(
    r"(?:creative\s+commons\s+zero|cc0(?:\s*1\.0)?|publicdomain/zero/1\.0)",
    re.IGNORECASE,
)
_TEXT_EVIDENCE_EXTS = {".html", ".htm", ".txt", ".md", ".json"}
_VISUAL_EVIDENCE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".pdf"}


@dataclass(frozen=True)
class SonnissVersionResolution:
    """Result of resolving the applicable Sonniss #GameAudioGDC license version & revision."""

    status: str  # version_verified | version_mismatch | download_date_missing | historical_version_unverified
    download_date: str | None
    resolved_version: str | None
    resolved_revision: str | None
    effective_date: str | None
    amendment_date: str | None
    earliest_archived_evidence_date: str | None
    superseded_on: str | None
    explicit_ai_clause_present: bool | None
    ai_training_right_granted: bool | None
    free_distribution_right_removed: bool | None
    license_url: str
    claimed_version: str | None
    claimed_revision: str | None
    recommended_asset_status: str  # pending_review | eligible_for_gate
    message: str
    warnings: list[str] = field(default_factory=list)
    free_distribution_right_present: bool | None = None
    original_form_resale_prohibited: bool | None = None
    explicit_distribution_prohibition_present: bool | None = None
    written_permission_exception_referenced: bool | None = None
    distribution_rights_status: str | None = None
    synchronized_project_use_allowed: bool | None = None
    verbatim_clause_text_verified_locally: bool | None = None
    studio_raw_sfx_distribution_allowed: bool = False


@dataclass(frozen=True)
class LicenseGateResult:
    eligible: bool
    source_key: str
    license_rights_valid: bool = False
    reasons: list[str] = field(default_factory=list)
    manual_review_flags: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    evidence_files_verified: int = 0
    attribution_required_effective: bool = False
    sonniss_version_resolution: SonnissVersionResolution | None = None
    studio_policy_compliant: bool = True
    license_reasons: list[str] = field(default_factory=list)
    studio_policy_reasons: list[str] = field(default_factory=list)
    distribution_restriction_source: str | None = None


_DEFAULT_SONNISS_BY_REVISION: dict[str, dict[str, Any]] = {
    str(item["revision"]): item for item in DEFAULT_SONNISS_LICENSE_SCHEDULE if item.get("revision")
}


def get_sonniss_revision_defaults(revision: str | None) -> dict[str, Any] | None:
    """Return canonical default license-rights fields for a known Sonniss revision."""
    if not revision:
        return None
    entry = _DEFAULT_SONNISS_BY_REVISION.get(str(revision).strip())
    return dict(entry) if entry is not None else None


def compute_sonniss_distribution_restriction_source(
    revision: str | None,
    intended_distribution_mode: str | None = "audiovisual_project",
    *,
    has_written_permission: bool = False,
) -> str:
    """Distinguish whether standalone raw SFX distribution is restricted by license,
    removal of a prior license right, or internal studio policy only.
    """
    mode = str(intended_distribution_mode or "audiovisual_project").strip().lower()
    is_sale = mode in SALE_DISTRIBUTION_MODES
    if revision == "pre_2024_amendment":
        if is_sale:
            return (
                "written_permission_exception_studio_still_prohibits"
                if has_written_permission
                else "license_and_studio_policy"
            )
        return "internal_studio_policy_only"
    if revision == "amended_2024-01-28":
        if has_written_permission:
            return "written_permission_exception_studio_still_prohibits"
        if is_sale:
            return "license_and_studio_policy"
        return "license_right_removed_and_studio_policy"
    if revision == "effective_2026-08-27":
        if has_written_permission:
            return "written_permission_exception_studio_still_prohibits"
        return "license_and_studio_policy"
    return "internal_studio_policy_only"


def _load_sonniss_schedule(library_root: Path | None = None) -> Sequence[dict[str, Any]]:
    if library_root is not None:
        sr_path = library_root / "manifests" / "source_registry.json"
        if sr_path.is_file():
            try:
                sr = read_json(sr_path)
                sched = (
                    sr.get("whitelisted_sources", {})
                    .get("sonniss", {})
                    .get("license_version_schedule")
                )
                if isinstance(sched, list) and sched:
                    return sched
            except Exception:
                pass
    return DEFAULT_SONNISS_LICENSE_SCHEDULE


def resolve_sonniss_license_version(
    download_date: str | None,
    *,
    claimed_version: str | None = None,
    claimed_revision: str | None = None,
    schedule: Sequence[dict[str, Any]] | None = None,
    library_root: Path | None = None,
) -> SonnissVersionResolution:
    """Determine the applicable Sonniss #GameAudioGDC license version & revision from `download_date`.

    Official archive periods:
    - 2023-10-22 .. 2024-01-27 -> version '1.0', revision 'pre_2024_amendment'
      (2023-10-22 is earliest provable archived evidence, NOT first publication date;
       no explicit 'NO AI TRAINING OR USAGE' clause; no AI training right granted.)
    - 2024-01-28 .. 2026-08-26 -> version '1.0', revision 'amended_2024-01-28'
      (explicit 'NO AI TRAINING OR USAGE' clause added; free distribution right removed.)
    - 2026-08-27 onward        -> version '2.0', revision 'effective_2026-08-27'
    - Before 2023-10-22        -> status 'historical_version_unverified' (pending_review)
    - Missing / invalid date   -> status 'download_date_missing' (pending_review)

    NEVER uses bundle year, import date, today's date, or file creation/mtime.
    """
    raw_claimed_ver = str(claimed_version).strip() if claimed_version is not None and str(claimed_version).strip() else None
    raw_claimed_rev = str(claimed_revision).strip() if claimed_revision is not None and str(claimed_revision).strip() else None

    if download_date is None or not str(download_date).strip():
        return SonnissVersionResolution(
            status="download_date_missing",
            download_date=None,
            resolved_version=None,
            resolved_revision=None,
            effective_date=None,
            amendment_date=None,
            earliest_archived_evidence_date=None,
            superseded_on=None,
            explicit_ai_clause_present=None,
            ai_training_right_granted=None,
            free_distribution_right_removed=None,
            license_url=WHITELISTED_SOURCES["sonniss"]["license_url"],
            claimed_version=raw_claimed_ver,
            claimed_revision=raw_claimed_rev,
            recommended_asset_status="pending_review",
            message=(
                "Actual download_date (YYYY-MM-DD) is missing. Do NOT guess from bundle year, "
                "file creation/modification time, or import date."
            ),
        )

    dl = str(download_date).strip()
    if not is_valid_iso_date(dl):
        return SonnissVersionResolution(
            status="download_date_missing",
            download_date=dl,
            resolved_version=None,
            resolved_revision=None,
            effective_date=None,
            amendment_date=None,
            earliest_archived_evidence_date=None,
            superseded_on=None,
            explicit_ai_clause_present=None,
            ai_training_right_granted=None,
            free_distribution_right_removed=None,
            license_url=WHITELISTED_SOURCES["sonniss"]["license_url"],
            claimed_version=raw_claimed_ver,
            claimed_revision=raw_claimed_rev,
            recommended_asset_status="pending_review",
            message=f"Invalid download_date format {dl!r}; expected strict YYYY-MM-DD.",
        )

    entries = schedule if schedule is not None else _load_sonniss_schedule(library_root)
    for entry in entries:
        ver = str(entry.get("version") or "").strip()
        rev = str(entry.get("revision") or "").strip() or None
        eff_from = entry.get("effective_from")
        earliest_verified = entry.get("earliest_verified_date") or entry.get("earliest_archived_evidence_date") or eff_from
        earliest_archived = entry.get("earliest_archived_evidence_date") or earliest_verified
        eff_until = entry.get("effective_until")
        amend_date = entry.get("amendment_date")
        superseded_on = entry.get("superseded_on")
        ai_clause = entry.get("explicit_ai_clause_present")
        ai_granted = entry.get("ai_training_right_granted")
        free_dist_removed = entry.get("free_distribution_right_removed")
        fallback_entry = _DEFAULT_SONNISS_BY_REVISION.get(rev or "", {})
        free_dist_present = entry.get(
            "license_free_distribution_right_present",
            fallback_entry.get("license_free_distribution_right_present"),
        )
        orig_resale_prohib = entry.get(
            "license_original_form_resale_prohibited",
            fallback_entry.get("license_original_form_resale_prohibited"),
        )
        explicit_dist_prohib = entry.get(
            "license_explicit_distribution_prohibition_present",
            fallback_entry.get("license_explicit_distribution_prohibition_present"),
        )
        written_perm_ref = entry.get(
            "license_written_permission_exception_referenced",
            fallback_entry.get("license_written_permission_exception_referenced"),
        )
        dist_rights_status = entry.get(
            "license_distribution_rights_status",
            fallback_entry.get("license_distribution_rights_status"),
        )
        sync_use_allowed = entry.get(
            "license_synchronized_project_use_allowed",
            fallback_entry.get("license_synchronized_project_use_allowed"),
        )
        verbatim_verified = entry.get(
            "verbatim_clause_text_verified_locally",
            fallback_entry.get("verbatim_clause_text_verified_locally"),
        )
        studio_raw_allowed = bool(
            entry.get(
                "studio_raw_sfx_distribution_allowed",
                fallback_entry.get("studio_raw_sfx_distribution_allowed", False),
            )
        )
        lic_url = str(entry.get("license_url") or WHITELISTED_SOURCES["sonniss"]["license_url"])

        in_window = False
        if eff_from and eff_until is None:
            in_window = dl >= str(eff_from)
        elif eff_until is not None and earliest_verified is not None:
            in_window = str(earliest_verified) <= dl <= str(eff_until)

        if not in_window:
            continue

        warnings: list[str] = []
        if rev == "pre_2024_amendment":
            warnings.append(
                f"Version 1.0 (pre_2024_amendment): {earliest_archived} is the earliest provable "
                "archived evidence date (NOT the first publication date). This pre-amendment text lacked "
                "an explicit 'NO AI TRAINING OR USAGE' section, contained a free distribution right within "
                "license scope (distinct from the prohibition on selling SFX in original form) that was "
                "removed on 2024-01-28, never affirmatively granted AI training rights, and internal studio "
                "policy separately prohibits standalone raw SFX distribution and AI training."
            )

        ver_mismatch = raw_claimed_ver is not None and raw_claimed_ver != ver
        rev_mismatch = raw_claimed_rev is not None and rev is not None and raw_claimed_rev != rev
        if ver_mismatch or rev_mismatch:
            parts: list[str] = []
            if ver_mismatch:
                parts.append(f"claimed version {raw_claimed_ver!r} != resolved {ver!r}")
            if rev_mismatch:
                parts.append(f"claimed revision {raw_claimed_rev!r} != resolved {rev!r}")
            return SonnissVersionResolution(
                status="version_mismatch",
                download_date=dl,
                resolved_version=ver,
                resolved_revision=rev,
                effective_date=str(eff_from) if eff_from else None,
                amendment_date=str(amend_date) if amend_date else None,
                earliest_archived_evidence_date=str(earliest_archived) if earliest_archived else None,
                superseded_on=str(superseded_on) if superseded_on else None,
                explicit_ai_clause_present=bool(ai_clause) if ai_clause is not None else None,
                ai_training_right_granted=bool(ai_granted) if ai_granted is not None else None,
                free_distribution_right_removed=bool(free_dist_removed) if free_dist_removed is not None else None,
                license_url=lic_url,
                claimed_version=raw_claimed_ver,
                claimed_revision=raw_claimed_rev,
                recommended_asset_status="pending_review",
                message=(
                    f"Download date {dl} resolves to Sonniss GDC Bundle License Version {ver} "
                    f"(revision={rev!r}): {'; '.join(parts)}. "
                    "Version and revision depend on actual download date, not bundle year."
                ),
                warnings=warnings,
                free_distribution_right_present=bool(free_dist_present) if free_dist_present is not None else None,
                original_form_resale_prohibited=bool(orig_resale_prohib) if orig_resale_prohib is not None else None,
                explicit_distribution_prohibition_present=bool(explicit_dist_prohib) if explicit_dist_prohib is not None else None,
                written_permission_exception_referenced=bool(written_perm_ref) if written_perm_ref is not None else None,
                distribution_rights_status=str(dist_rights_status) if dist_rights_status is not None else None,
                synchronized_project_use_allowed=bool(sync_use_allowed) if sync_use_allowed is not None else None,
                verbatim_clause_text_verified_locally=bool(verbatim_verified) if verbatim_verified is not None else None,
                studio_raw_sfx_distribution_allowed=studio_raw_allowed,
            )

        return SonnissVersionResolution(
            status="version_verified",
            download_date=dl,
            resolved_version=ver,
            resolved_revision=rev,
            effective_date=str(eff_from) if eff_from else None,
            amendment_date=str(amend_date) if amend_date else None,
            earliest_archived_evidence_date=str(earliest_archived) if earliest_archived else None,
            superseded_on=str(superseded_on) if superseded_on else None,
            explicit_ai_clause_present=bool(ai_clause) if ai_clause is not None else None,
            ai_training_right_granted=bool(ai_granted) if ai_granted is not None else None,
            free_distribution_right_removed=bool(free_dist_removed) if free_dist_removed is not None else None,
            license_url=lic_url,
            claimed_version=raw_claimed_ver,
            claimed_revision=raw_claimed_rev,
            recommended_asset_status="eligible_for_gate",
            message=(
                f"Resolved Sonniss GDC Bundle License Version {ver} "
                f"(revision={rev}) for download_date {dl}."
            ),
            warnings=warnings,
            free_distribution_right_present=bool(free_dist_present) if free_dist_present is not None else None,
            original_form_resale_prohibited=bool(orig_resale_prohib) if orig_resale_prohib is not None else None,
            explicit_distribution_prohibition_present=bool(explicit_dist_prohib) if explicit_dist_prohib is not None else None,
            written_permission_exception_referenced=bool(written_perm_ref) if written_perm_ref is not None else None,
            distribution_rights_status=str(dist_rights_status) if dist_rights_status is not None else None,
            synchronized_project_use_allowed=bool(sync_use_allowed) if sync_use_allowed is not None else None,
            verbatim_clause_text_verified_locally=bool(verbatim_verified) if verbatim_verified is not None else None,
            studio_raw_sfx_distribution_allowed=studio_raw_allowed,
        )

    return SonnissVersionResolution(
        status="historical_version_unverified",
        download_date=dl,
        resolved_version=None,
        resolved_revision=None,
        effective_date=None,
        amendment_date=None,
        earliest_archived_evidence_date=None,
        superseded_on=None,
        explicit_ai_clause_present=None,
        ai_training_right_granted=None,
        free_distribution_right_removed=None,
        license_url=SONNISS_PREVIOUS_VERSIONS_URL,
        claimed_version=raw_claimed_ver,
        claimed_revision=raw_claimed_rev,
        recommended_asset_status="pending_review",
        message=(
            f"Download date {dl} precedes the earliest provable archived license evidence (2023-10-22). "
            f"Do NOT invent a first publication date or guess the version; verify manually against "
            f"{SONNISS_PREVIOUS_VERSIONS_URL} (asset remains 'pending_review')."
        ),
    )


def scan_metadata_for_secrets(obj: Any, path: str = "$") -> list[str]:
    """Recursively scan metadata for API keys, passwords, cookies, or session tokens."""
    findings: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            k_norm = str(k).strip().lower()
            child = f"{path}.{k}"
            if k_norm in _FORBIDDEN_KEY_NAMES and v not in (None, "", [], {}):
                findings.append(f"Forbidden secret key name at {child}")
            findings.extend(scan_metadata_for_secrets(v, child))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            findings.extend(scan_metadata_for_secrets(item, f"{path}[{idx}]"))
    elif isinstance(obj, str):
        for label, pat in _SECRET_VALUE_PATTERNS:
            if pat.search(obj):
                findings.append(f"Potential {label} detected at {path}")
    return findings


def assert_no_secrets_in_metadata(obj: Any) -> None:
    findings = scan_metadata_for_secrets(obj)
    if findings:
        raise SecretInMetadataError(
            "Refused to save metadata containing forbidden credential/cookie/token patterns: "
            + "; ".join(findings)
        )


def _resolve_evidence_path(raw: str, library_root: Path, workspace_root: Path) -> Path | None:
    if not raw or not str(raw).strip():
        return None
    p = Path(raw)
    if p.is_absolute():
        return p if p.is_file() else None
    for base in (workspace_root, library_root.parent, library_root):
        cand = base / p
        if cand.is_file():
            return cand
    return None


def _text_evidence_matches(evidence_files: list[Path], pattern: re.Pattern[str]) -> bool:
    for ef in evidence_files:
        if ef.suffix.lower() in _TEXT_EVIDENCE_EXTS:
            try:
                txt = ef.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            if pattern.search(txt):
                return True
    return False


def _has_visual_evidence(evidence_files: list[Path]) -> bool:
    return any(ef.suffix.lower() in _VISUAL_EVIDENCE_EXTS for ef in evidence_files)


def _verify_file_list(
    raw_paths: Any,
    library_root: Path,
    workspace_root: Path,
) -> list[Path]:
    out: list[Path] = []
    if not isinstance(raw_paths, list):
        return out
    for raw in raw_paths:
        rp = _resolve_evidence_path(str(raw), library_root, workspace_root)
        if rp is not None and rp.stat().st_size > 0:
            out.append(rp)
    return out


def evaluate_license_gate(
    asset: dict[str, Any],
    library_root: Path,
    workspace_root: Path | None = None,
    *,
    sonniss_schedule: Sequence[dict[str, Any]] | None = None,
) -> LicenseGateResult:
    """Evaluate whether an asset satisfies ALL mandatory License Gate rules.

    Separates three independent layers:
    - `license_rights_valid` / `license_reasons`: source whitelist, acquisition provenance,
      license version/revision, AI clauses, attribution obligations, and license-level
      distribution terms on `download_date`.
    - `studio_policy_compliant` / `studio_policy_reasons`: stricter internal studio policies
      (e.g., prohibiting standalone raw SFX packaging/distribution even where a license such
      as Sonniss v1.0 `pre_2024_amendment` or CC0 1.0 permits free distribution).
    - `manual_review_flags`: informational Content ID / active-claim review holds
      (NEVER mislabeled as proof of illegality or lack of license).

    Never mutates `asset` and never approves automatically.
    """
    ws_root = workspace_root or library_root.parent.parent
    reasons: list[str] = []
    studio_policy_reasons: list[str] = []
    manual_review_flags: list[str] = []
    warnings: list[str] = []
    sonniss_res: SonnissVersionResolution | None = None
    dist_restriction_src: str | None = None

    secret_hits = scan_metadata_for_secrets(asset)
    if secret_hits:
        reasons.extend(secret_hits)

    # 1. Source whitelist check
    raw_source = str(asset.get("source_platform") or "")
    try:
        source_key = normalize_source_key(raw_source)
    except Exception:
        return LicenseGateResult(
            eligible=False,
            source_key=raw_source.lower() or "unknown",
            license_rights_valid=False,
            reasons=[
                f"Source platform {raw_source!r} is not whitelisted "
                "(only Sonniss #GameAudioGDC Bundle, BigSoundBank, and ZapSplat are eligible)."
            ],
        )

    src_cfg = WHITELISTED_SOURCES[source_key]

    # 2. Acquisition method check (automated scraping / site download blocked)
    acq = str(asset.get("acquisition_method") or "unknown")
    if acq in ("automated_site_download", "automated_scraping"):
        reasons.append(
            f"acquisition_method is {acq!r}; Phase 3E requires manual browser download "
            "(note: this does not assert the underlying license text is void, but blocks auto-approval)."
        )
    elif acq != "manual_browser_download":
        reasons.append(
            f"acquisition_method is {acq!r}; must be verified as 'manual_browser_download' before approval."
        )

    # 3. License evidence files must exist locally and be non-empty
    raw_evidence = asset.get("license_evidence_paths") or []
    verified_files: list[Path] = []
    if not isinstance(raw_evidence, list) or len(raw_evidence) == 0:
        reasons.append("Missing permanent local license evidence (`license_evidence_paths` is empty).")
    else:
        for item in raw_evidence:
            resolved = _resolve_evidence_path(str(item), library_root, ws_root)
            if resolved is None:
                reasons.append(f"License evidence file not found on disk: {item!r}.")
            elif resolved.stat().st_size == 0:
                reasons.append(f"License evidence file is empty (0 bytes): {item!r}.")
            else:
                verified_files.append(resolved)

    # 4. General commercial use & reuse verification
    if asset.get("commercial_use") != "allowed":
        reasons.append(
            f"commercial_use is {asset.get('commercial_use')!r}; must be explicitly verified as 'allowed'."
        )
    if asset.get("reuse_allowed") != "allowed":
        reasons.append(
            f"reuse_allowed is {asset.get('reuse_allowed')!r}; must be explicitly verified as 'allowed'."
        )
    if not str(asset.get("license_name") or "").strip():
        reasons.append("license_name is empty.")
    if not str(asset.get("license_url") or "").strip():
        reasons.append("license_url is empty.")

    # Source audio file presence check
    file_path_raw = str(asset.get("file_path") or "")
    if not _resolve_evidence_path(file_path_raw, library_root, ws_root):
        reasons.append(f"Stored audio file not found on disk: {file_path_raw!r}.")

    spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
    effective_attr = bool(asset.get("attribution_required"))
    dist_mode = str(asset.get("intended_distribution_mode") or "audiovisual_project").strip().lower()

    # 5. Source-specific mandatory gates
    if source_key == "sonniss":
        # Scope: ONLY Sonniss #GameAudioGDC Bundle is whitelisted
        if spec.get("is_gdc_bundle") is not True:
            reasons.append(
                "Sonniss gate: whitelist covers ONLY Sonniss #GameAudioGDC Bundles "
                "(`source_specific.is_gdc_bundle` must be explicitly verified `true`; "
                "paid/marketplace Sonniss packs use separate licenses)."
            )
        bundle_name = str(spec.get("bundle_name") or "").strip()
        if not bundle_name:
            reasons.append("Sonniss gate: missing `source_specific.bundle_name` proving GDC bundle origin.")

        # Bundled in-archive license copy cannot be the SOLE determinant of version
        ev_source = str(spec.get("license_evidence_source") or "official_website_snapshot").strip().lower()
        if ev_source == "bundle_archive_only":
            reasons.append(
                "Sonniss gate: an in-archive license copy cannot be the sole version proof; "
                "save the official license published on sonniss.com for the actual download date "
                "(keep any bundled copy only as supplemental evidence)."
            )

        # Centralized download-date version & revision resolution (NEVER uses bundle year or import date!)
        claimed_ver = asset.get("license_version")
        claimed_rev = asset.get("license_revision")
        if not claimed_rev:
            claimed_rev = spec.get("license_revision")
        sonniss_res = resolve_sonniss_license_version(
            asset.get("download_date"),
            claimed_version=str(claimed_ver) if claimed_ver is not None else None,
            claimed_revision=str(claimed_rev) if claimed_rev is not None else None,
            schedule=sonniss_schedule,
            library_root=library_root,
        )
        warnings.extend(sonniss_res.warnings)

        # Revision-aware distribution rights vs internal studio policy (Phase 3E.1.2)
        dist_written_perm = _verify_file_list(
            spec.get("distribution_written_permission_evidence_paths"), library_root, ws_root
        )
        is_raw_dist = (dist_mode in FORBIDDEN_DISTRIBUTION_MODES) or (spec.get("distribute_as_raw_asset_pack") is True)
        eff_dist_mode = dist_mode if dist_mode in FORBIDDEN_DISTRIBUTION_MODES else "raw_asset_pack"
        is_sale_mode = eff_dist_mode in SALE_DISTRIBUTION_MODES

        if asset.get("raw_sfx_distribution_allowed_by_studio") is True:
            studio_policy_reasons.append(
                "[STUDIO POLICY] Sonniss gate: internal studio policy prohibits distributing or selling "
                "raw SFX as standalone products (`raw_sfx_distribution_allowed_by_studio` must be `false`)."
            )

        # Validate optional distribution-rights metadata fields ONLY when present (backward-compatible)
        meta_free_dist = asset.get("license_free_distribution_right_present")
        if (
            meta_free_dist is not None
            and sonniss_res.free_distribution_right_present is not None
            and bool(meta_free_dist) != sonniss_res.free_distribution_right_present
        ):
            reasons.append(
                f"[LICENSE] Sonniss gate: `license_free_distribution_right_present` is {meta_free_dist!r}, "
                f"contradicting resolved revision {sonniss_res.resolved_revision!r} "
                f"(expected {sonniss_res.free_distribution_right_present!r})."
            )

        meta_explicit_prohib = asset.get("license_explicit_distribution_prohibition_present")
        if (
            meta_explicit_prohib is not None
            and sonniss_res.explicit_distribution_prohibition_present is not None
            and bool(meta_explicit_prohib) != sonniss_res.explicit_distribution_prohibition_present
        ):
            reasons.append(
                f"[LICENSE] Sonniss gate: `license_explicit_distribution_prohibition_present` is "
                f"{meta_explicit_prohib!r}, contradicting resolved revision {sonniss_res.resolved_revision!r} "
                f"(expected {sonniss_res.explicit_distribution_prohibition_present!r}; do not retroactively claim "
                "Version 2.0's explicit broad prohibition on Version 1.0 pre- or post-amendment texts)."
            )

        meta_resale_prohib = asset.get("license_original_form_resale_prohibited")
        if meta_resale_prohib is False and not dist_written_perm:
            reasons.append(
                "[LICENSE] Sonniss gate: `license_original_form_resale_prohibited` cannot be `false` "
                "without saved written permission (`source_specific.distribution_written_permission_evidence_paths`); "
                "selling SFX in their original form is prohibited separately from free distribution rights."
            )

        meta_dist_status = asset.get("license_distribution_rights_status")
        if (
            meta_dist_status is not None
            and sonniss_res.status == "version_verified"
            and sonniss_res.distribution_rights_status is not None
            and str(meta_dist_status).strip() != sonniss_res.distribution_rights_status
        ):
            reasons.append(
                f"[LICENSE] Sonniss gate: `license_distribution_rights_status` is {meta_dist_status!r}; "
                f"expected {sonniss_res.distribution_rights_status!r} for revision {sonniss_res.resolved_revision!r}."
            )

        meta_dist_src = asset.get("distribution_restriction_source")
        if meta_dist_src is not None and sonniss_res.status == "version_verified":
            expected_dist_src = compute_sonniss_distribution_restriction_source(
                sonniss_res.resolved_revision,
                eff_dist_mode if is_raw_dist else dist_mode,
                has_written_permission=bool(dist_written_perm),
            )
            if str(meta_dist_src).strip() != expected_dist_src:
                reasons.append(
                    f"[LICENSE] Sonniss gate: `distribution_restriction_source` is {meta_dist_src!r}; "
                    f"expected {expected_dist_src!r} for revision {sonniss_res.resolved_revision!r} "
                    f"and mode {(eff_dist_mode if is_raw_dist else dist_mode)!r} "
                    "(do not misrepresent internal studio policy as a Sonniss license clause)."
                )

        if is_raw_dist:
            rev = sonniss_res.resolved_revision
            dist_restriction_src = compute_sonniss_distribution_restriction_source(
                rev,
                eff_dist_mode,
                has_written_permission=bool(dist_written_perm),
            )
            if rev == "pre_2024_amendment":
                if is_sale_mode:
                    if dist_written_perm:
                        studio_policy_reasons.append(
                            f"[STUDIO POLICY] Sonniss gate (v1.0 pre_2024_amendment): written permission evidence "
                            f"was supplied for the license exception, but distribution mode {eff_dist_mode!r} "
                            "remains blocked by internal studio policy (`raw_sfx_distribution_allowed_by_studio=false`)."
                        )
                    else:
                        reasons.append(
                            f"[LICENSE] Sonniss gate (v1.0 pre_2024_amendment): distribution mode {eff_dist_mode!r} "
                            "is prohibited by the license rule against selling SFX in their original form "
                            "(distinct from the pre-amendment free distribution right; verify verbatim text at "
                            f"{SONNISS_PREVIOUS_VERSIONS_URL})."
                        )
                        studio_policy_reasons.append(
                            f"[STUDIO POLICY] Sonniss gate: internal studio policy "
                            f"(`raw_sfx_distribution_allowed_by_studio=false`) prohibits selling or packaging raw SFX "
                            f"as standalone products (mode={eff_dist_mode!r})."
                        )
                else:
                    # Non-sale raw distribution: pre_2024_amendment text contained a free distribution right;
                    # rejection originates strictly from INTERNAL STUDIO POLICY, NOT a broad license ban!
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate (v1.0 pre_2024_amendment): distribution mode {eff_dist_mode!r} "
                        "is rejected by internal studio policy only (`raw_sfx_distribution_allowed_by_studio=false`), "
                        "NOT by a broad Sonniss license distribution prohibition. Pre-2024-01-28 Version 1.0 text "
                        "contained a free distribution right within license scope (distinct from its prohibition on "
                        f"selling SFX in original form); verify verbatim scope at {SONNISS_PREVIOUS_VERSIONS_URL}."
                    )
                    warnings.append(
                        "Sonniss v1.0 (pre_2024_amendment): non-sale standalone distribution is blocked by internal "
                        "studio policy; exact verbatim scope of the pre-amendment free distribution clause is not "
                        "verified from a local offline snapshot, and selling SFX in original form remains prohibited."
                    )
            elif rev == "amended_2024-01-28":
                if dist_written_perm:
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate (v1.0 amended_2024-01-28): written permission evidence was "
                        f"supplied, but distribution mode {eff_dist_mode!r} remains blocked by internal studio policy "
                        "(`raw_sfx_distribution_allowed_by_studio=false`)."
                    )
                elif is_sale_mode:
                    reasons.append(
                        f"[LICENSE] Sonniss gate (v1.0 amended_2024-01-28): distribution mode {eff_dist_mode!r} "
                        "is prohibited under the license prohibition against selling SFX in their original form "
                        "(and the prior free distribution right was removed on 2024-01-28; this is distinct from "
                        "Version 2.0's later explicit broad clause)."
                    )
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate: internal studio policy "
                        f"(`raw_sfx_distribution_allowed_by_studio=false`) prohibits selling or packaging raw SFX "
                        f"as standalone products (mode={eff_dist_mode!r})."
                    )
                else:
                    reasons.append(
                        f"[LICENSE — FREE DISTRIBUTION RIGHT REMOVED] Sonniss gate (v1.0 amended_2024-01-28): "
                        f"distribution mode {eff_dist_mode!r} lacks an affirmative license grant because the free "
                        "distribution right from the pre-2024 text was removed on 2024-01-28 (no written permission "
                        "evidence saved). Removal of that right is NOT equated with Version 2.0's broader explicit "
                        f"prohibition clause introduced on 2026-08-27; verify verbatim wording at {SONNISS_PREVIOUS_VERSIONS_URL}."
                    )
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate: internal studio policy "
                        f"(`raw_sfx_distribution_allowed_by_studio=false`) prohibits standalone raw SFX distribution "
                        f"(mode={eff_dist_mode!r})."
                    )
            elif rev == "effective_2026-08-27":
                if dist_written_perm:
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate (v2.0 effective_2026-08-27): written permission evidence "
                        f"satisfies the license exception check, but distribution mode {eff_dist_mode!r} remains "
                        "blocked by internal studio policy (`raw_sfx_distribution_allowed_by_studio=false`)."
                    )
                else:
                    reasons.append(
                        f"[LICENSE] Sonniss gate (v2.0 effective_2026-08-27): distribution mode {eff_dist_mode!r} "
                        "violates the explicit Version 2.0 license prohibition against distributing, publishing, "
                        "sublicensing, or making SFX available to third parties as SFX within license scope without "
                        "written permission as stated in the license."
                    )
                    studio_policy_reasons.append(
                        f"[STUDIO POLICY] Sonniss gate: internal studio policy "
                        f"(`raw_sfx_distribution_allowed_by_studio=false`) prohibits packaging, distributing, or "
                        f"selling raw SFX as standalone products (mode={eff_dist_mode!r})."
                    )
            else:
                studio_policy_reasons.append(
                    f"[STUDIO POLICY] Sonniss gate (unverified revision): distribution mode {eff_dist_mode!r} "
                    "is rejected by internal studio policy (`raw_sfx_distribution_allowed_by_studio=false`); "
                    "no revision-specific license distribution clause is asserted while download_date/version is unverified."
                )

        if sonniss_res.status == "download_date_missing":
            reasons.append(f"Sonniss gate [{sonniss_res.status}]: {sonniss_res.message}")
        elif sonniss_res.status == "historical_version_unverified":
            reasons.append(f"Sonniss gate [{sonniss_res.status}]: {sonniss_res.message}")
        elif sonniss_res.status == "version_mismatch":
            reasons.append(f"Sonniss gate [{sonniss_res.status}]: {sonniss_res.message}")
        elif not claimed_ver or not str(claimed_ver).strip():
            reasons.append(
                f"Sonniss gate: `license_version` must be explicitly set to resolved published version "
                f"{sonniss_res.resolved_version!r} (for download_date {sonniss_res.download_date})."
            )

        if spec.get("license_version_matches_download_date") is not True:
            reasons.append(
                "Sonniss gate: `source_specific.license_version_matches_download_date` must be confirmed `true` "
                "(confirming version/revision matches the actual download date, not bundle year)."
            )

        lic_eff = spec.get("license_effective_date")
        if lic_eff is not None and str(lic_eff).strip():
            eff_s = str(lic_eff).strip()
            if not is_valid_iso_date(eff_s):
                reasons.append("Sonniss gate: `source_specific.license_effective_date` must be YYYY-MM-DD.")
            elif is_valid_iso_date(asset.get("download_date")) and eff_s > str(asset.get("download_date")).strip():
                reasons.append(
                    f"Sonniss gate: license_effective_date ({eff_s}) is AFTER download_date "
                    f"({asset.get('download_date')}); use the license version in effect on download date."
                )
            elif sonniss_res.effective_date and eff_s != sonniss_res.effective_date:
                reasons.append(
                    f"Sonniss gate: license_effective_date ({eff_s}) does not match Version "
                    f"{sonniss_res.resolved_version} ({sonniss_res.resolved_revision}) effective date "
                    f"({sonniss_res.effective_date})."
                )
            elif sonniss_res.resolved_revision == "pre_2024_amendment":
                reasons.append(
                    f"Sonniss gate: pre_2024_amendment has no published initial effective date "
                    f"(leave `license_effective_date` null instead of {eff_s!r}; 2023-10-22 is earliest archived evidence)."
                )

        lic_amend = asset.get("license_amendment_date") or spec.get("license_amendment_date")
        if lic_amend is not None and str(lic_amend).strip():
            am_s = str(lic_amend).strip()
            if not is_valid_iso_date(am_s):
                reasons.append("Sonniss gate: `license_amendment_date` must be YYYY-MM-DD.")
            elif sonniss_res.amendment_date is not None and am_s != sonniss_res.amendment_date:
                reasons.append(
                    f"Sonniss gate: `license_amendment_date` ({am_s}) does not match "
                    f"revision {sonniss_res.resolved_revision} amendment date ({sonniss_res.amendment_date})."
                )

        # AI training policy: distinguish explicit clause presence vs archive no-grant vs studio policy!
        written_perm = _verify_file_list(
            spec.get("ai_training_written_permission_evidence_paths"), library_root, ws_root
        )
        clause_present = asset.get("license_ai_training_clause_present")
        if (
            clause_present is not None
            and sonniss_res.explicit_ai_clause_present is not None
            and bool(clause_present) != sonniss_res.explicit_ai_clause_present
        ):
            reasons.append(
                f"Sonniss gate: `license_ai_training_clause_present` is {clause_present!r}, contradicting "
                f"resolved revision {sonniss_res.resolved_revision!r} "
                f"(expected {sonniss_res.explicit_ai_clause_present!r}; do not claim pre-2024 text had an explicit AI clause)."
            )

        right_granted = asset.get("license_ai_training_right_granted")
        if right_granted is True and not written_perm:
            reasons.append(
                "Sonniss gate: official archive confirms NO Sonniss GDC license version ever granted "
                "affirmative AI training rights (`license_ai_training_right_granted` cannot be true without written permission)."
            )

        if asset.get("ai_usage_allowed_by_studio") is True and not written_perm:
            studio_policy_reasons.append(
                "[STUDIO POLICY] Sonniss gate: internal studio policy prohibits AI training "
                "(`ai_usage_allowed_by_studio` must be `false`)."
            )

        expected_ai_policy = (
            "no_explicit_clause_no_right_granted_studio_prohibits"
            if sonniss_res.resolved_revision == "pre_2024_amendment"
            else "prohibited_without_express_written_permission"
        )
        ai_policy = str(asset.get("ai_training_policy") or expected_ai_policy)
        if asset.get("ai_training_allowed") is True or ai_policy == "permitted_with_express_written_permission":
            if not written_perm:
                reasons.append(
                    "Sonniss gate: AI training cannot be marked permitted without saved express written "
                    "permission (`source_specific.ai_training_written_permission_evidence_paths`)."
                )
        elif sonniss_res.status == "version_verified" and ai_policy != expected_ai_policy:
            reasons.append(
                f"Sonniss gate: `ai_training_policy` is {ai_policy!r}; expected {expected_ai_policy!r} "
                f"for revision {sonniss_res.resolved_revision!r}."
            )

        ai_compliant = asset.get("ai_usage_compliant")
        if ai_compliant is None:
            ai_compliant = spec.get("ai_usage_compliant")
        if ai_compliant is not True:
            reasons.append(
                "Sonniss gate: `ai_usage_compliant` must be confirmed `true` "
                "(no sending audio to external AI services or using SFX to train/improve AI technology)."
            )

        src_url = str(asset.get("source_url") or "").strip()
        if not src_url:
            reasons.append("Sonniss gate: `source_url` (e.g. https://gdc.sonniss.com/) is required.")
        else:
            host = extract_url_host(src_url)
            if host not in src_cfg["domains"]:
                reasons.append(f"Sonniss gate: `source_url` host {host!r} is not an official Sonniss domain.")
        if asset.get("asset_type") == "bgm":
            warnings.append(
                "Sonniss GDC bundles are primarily SFX/foley/impacts; confirm this file is truly BGM by listening."
            )

    elif source_key == "bigsoundbank":
        src_url = str(asset.get("source_url") or "").strip()
        host = extract_url_host(src_url)
        if not src_url or host not in src_cfg["domains"]:
            reasons.append("BigSoundBank gate: valid `source_url` on bigsoundbank.com is required.")
        elif src_url.rstrip("/") in ("https://bigsoundbank.com", "https://www.bigsoundbank.com"):
            reasons.append(
                "BigSoundBank gate: `source_url` must point to the specific asset page, not only the homepage."
            )

        label_in_evidence = _text_evidence_matches(verified_files, _BSB_FREE_LABEL_RE)
        flag_verified = spec.get("free_and_royalty_free_verified") is True
        if not flag_verified:
            reasons.append(
                "BigSoundBank gate: per-asset `Free and Royalty Free` label not verified "
                "(`source_specific.free_and_royalty_free_verified` must be `true`)."
            )
        elif not label_in_evidence:
            if not _has_visual_evidence(verified_files):
                reasons.append(
                    "BigSoundBank gate: saved text/HTML evidence does NOT contain the required "
                    "'Free and Royalty Free' label (and no screenshot/certificate PDF was provided)."
                )
            else:
                warnings.append(
                    "BigSoundBank evidence is image/PDF only; confirm the 'Free and Royalty Free' label is legible."
                )

        lic_name_lower = str(asset.get("license_name") or "").lower()
        if "cc0" not in lic_name_lower:
            reasons.append("BigSoundBank gate: `license_name` must verify CC0 1.0 Universal.")

        # License Certificate is strongly recommended optional evidence — NEVER a mandatory block
        if not spec.get("license_certificate_path"):
            warnings.append(
                "Optional recommended evidence: generate a signed License Certificate PDF via "
                "BigSoundBank free account -> Favorites -> License certificate."
            )

        if asset.get("raw_sfx_distribution_allowed_by_studio") is True:
            studio_policy_reasons.append(
                "[STUDIO POLICY] BigSoundBank gate: internal studio policy prohibits packaging or selling "
                "raw audio as standalone products (`raw_sfx_distribution_allowed_by_studio` must be `false`; "
                "NOT a restriction inside CC0 1.0)."
            )
        if dist_mode in FORBIDDEN_DISTRIBUTION_MODES or spec.get("distribute_as_raw_asset_pack") is True:
            eff_mode = dist_mode if dist_mode in FORBIDDEN_DISTRIBUTION_MODES else "raw_asset_pack"
            dist_restriction_src = "internal_studio_policy_only"
            studio_policy_reasons.append(
                f"[STUDIO POLICY] BigSoundBank CC0 gate: distribution mode {eff_mode!r} is rejected by "
                "internal studio policy only (`raw_sfx_distribution_allowed_by_studio=false`), NOT by CC0 1.0 license terms."
            )

    elif source_key == "zapsplat":
        src_url = str(asset.get("source_url") or "").strip()
        host = extract_url_host(src_url)
        if not src_url or host not in src_cfg["domains"]:
            reasons.append("ZapSplat gate: valid `source_url` on zapsplat.com is required.")
        elif src_url.rstrip("/") in ("https://www.zapsplat.com", "https://zapsplat.com"):
            reasons.append(
                "ZapSplat gate: `source_url` must point to the specific asset page, not only the homepage."
            )

        tier = str(spec.get("license_tier") or "basic").strip().lower()
        if tier not in ("basic", "premium", "cc0"):
            reasons.append(
                f"ZapSplat gate: `source_specific.license_tier` must be 'basic', 'premium', or 'cc0' (got {tier!r})."
            )
        elif tier == "cc0":
            # Exception for specific ZapSplat assets explicitly marked CC0 1.0 Universal
            cc0_flag = spec.get("zapsplat_cc0_verified") is True
            cc0_in_text = _text_evidence_matches(verified_files, _CC0_LABEL_RE)
            if not cc0_flag:
                reasons.append(
                    "ZapSplat CC0 gate: `source_specific.zapsplat_cc0_verified` must be `true` "
                    "(do not assume ZapSplat assets are CC0 without per-asset proof; default to 'basic')."
                )
            elif not cc0_in_text and not _has_visual_evidence(verified_files):
                reasons.append(
                    "ZapSplat CC0 gate: saved text/HTML evidence does NOT verify a CC0 1.0 label "
                    "(and no screenshot/PDF was provided)."
                )
            if "cc0" not in str(asset.get("license_name") or "").lower():
                reasons.append("ZapSplat CC0 gate: `license_name` must reference CC0 1.0 Universal.")
            if asset.get("raw_sfx_distribution_allowed_by_studio") is True:
                studio_policy_reasons.append(
                    "[STUDIO POLICY] ZapSplat CC0 gate: internal studio policy prohibits standalone raw audio "
                    "distribution (`raw_sfx_distribution_allowed_by_studio` must be `false`; NOT a restriction inside CC0 1.0)."
                )
            if dist_mode in FORBIDDEN_DISTRIBUTION_MODES or spec.get("distribute_as_raw_asset_pack") is True:
                eff_mode = dist_mode if dist_mode in FORBIDDEN_DISTRIBUTION_MODES else "raw_asset_pack"
                dist_restriction_src = "internal_studio_policy_only"
                studio_policy_reasons.append(
                    f"[STUDIO POLICY] ZapSplat CC0 gate: distribution mode {eff_mode!r} is rejected by "
                    "internal studio policy only (`raw_sfx_distribution_allowed_by_studio=false`), NOT by CC0 1.0 license terms."
                )
            effective_attr = bool(asset.get("attribution_required"))
        else:
            # Standard License (basic or premium) shared restrictions
            if asset.get("raw_sfx_distribution_allowed_by_studio") is True:
                studio_policy_reasons.append(
                    "[STUDIO POLICY] ZapSplat gate: internal studio policy prohibits standalone raw audio "
                    "distribution (`raw_sfx_distribution_allowed_by_studio` must be `false`)."
                )
            if dist_mode in FORBIDDEN_DISTRIBUTION_MODES or spec.get("distribute_as_raw_asset_pack") is True:
                eff_mode = dist_mode if dist_mode in FORBIDDEN_DISTRIBUTION_MODES else "raw_asset_pack"
                dist_restriction_src = "license_and_studio_policy"
                reasons.append(
                    f"[LICENSE] ZapSplat gate: distribution mode {eff_mode!r} violates Standard License prohibition "
                    "against raw file redistribution or standalone soundboard products."
                )
                studio_policy_reasons.append(
                    f"[STUDIO POLICY] ZapSplat gate: internal studio policy "
                    f"(`raw_sfx_distribution_allowed_by_studio=false`) prohibits standalone raw audio distribution "
                    f"(mode={eff_mode!r})."
                )
            # AI/ML training strictly prohibited under ZapSplat Standard License
            ai_policy = str(asset.get("ai_training_policy") or "prohibited")
            if asset.get("ai_training_allowed") is True or ai_policy != "prohibited":
                reasons.append(
                    "ZapSplat Standard License gate: AI/ML training is prohibited "
                    "(`ai_training_allowed` must be `false` and `ai_training_policy` must be 'prohibited')."
                )
            ai_compliant = asset.get("ai_usage_compliant")
            if ai_compliant is None:
                ai_compliant = spec.get("ai_usage_compliant")
            if ai_compliant is not True:
                reasons.append(
                    "ZapSplat Standard License gate: `ai_usage_compliant` must be confirmed `true` "
                    "(do not use ZapSplat audio to train/fine-tune/improve AI/ML models)."
                )

            if tier == "basic":
                effective_attr = True
                # Strict account download limit check for Basic accounts (true=pass, false=reject, null/missing/unknown=pending_review)
                limit_val = spec.get("account_download_limit_respected")
                if limit_val is False:
                    reasons.append(
                        "ZapSplat Basic gate: `source_specific.account_download_limit_respected` is `false`; "
                        "rejected due to Basic account download limit violation."
                    )
                elif limit_val is not True:
                    reasons.append(
                        f"ZapSplat Basic gate: `source_specific.account_download_limit_respected` is {limit_val!r} "
                        "(missing/null/unknown); explicit `true` confirmation is required before approval "
                        "(do not treat empty or unknown values as compliance)."
                    )
                if asset.get("attribution_required") is not True:
                    reasons.append(
                        "ZapSplat Basic gate: `attribution_required` MUST be `true` under Basic/Free Standard License "
                        "(unless specific asset CC0 proof is verified under tier='cc0')."
                    )
                attr_text = str(asset.get("attribution_text") or "").strip()
                if not attr_text or "zapsplat" not in attr_text.lower():
                    reasons.append(
                        "ZapSplat Basic gate: `attribution_text` must credit ZapSplat "
                        f"(e.g., {ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT!r})."
                    )
                fmt = str(asset.get("file_format") or "").lower()
                if fmt != "mp3":
                    reasons.append(
                        f"ZapSplat Basic gate: expected MP3 format for Basic/Free access (got {fmt!r}); "
                        "verify format matches actual account access tier."
                    )
            else:  # premium
                prem_ok = _verify_file_list(
                    spec.get("premium_subscription_evidence_paths"), library_root, ws_root
                )
                if not prem_ok:
                    reasons.append(
                        "ZapSplat Premium gate: missing saved proof of active Premium subscription "
                        "(`source_specific.premium_subscription_evidence_paths`). Default to 'basic' with mandatory attribution."
                    )
                dl_date = asset.get("download_date")
                if not is_valid_iso_date(dl_date):
                    reasons.append(
                        "ZapSplat Premium gate: `download_date` (YYYY-MM-DD) is required to verify download "
                        "occurred during an active Premium subscription period."
                    )
                else:
                    dl_s = str(dl_date).strip()
                    p_start = spec.get("premium_period_start")
                    p_end = spec.get("premium_period_end")
                    if not is_valid_iso_date(p_start):
                        reasons.append(
                            "ZapSplat Premium gate: `source_specific.premium_period_start` (YYYY-MM-DD) is required "
                            "to confirm download occurred while Premium was active (do not strip attribution from older Basic downloads)."
                        )
                    elif dl_s < str(p_start).strip():
                        reasons.append(
                            f"ZapSplat Premium gate: download_date ({dl_s}) is BEFORE premium_period_start ({p_start}); "
                            "files downloaded while on Basic still require ZapSplat attribution."
                        )
                    if p_end is not None and str(p_end).strip():
                        if not is_valid_iso_date(p_end):
                            reasons.append("ZapSplat Premium gate: `source_specific.premium_period_end` must be YYYY-MM-DD.")
                        elif dl_s > str(p_end).strip():
                            reasons.append(
                                f"ZapSplat Premium gate: download_date ({dl_s}) is AFTER premium_period_end ({p_end}); "
                                "files downloaded after Premium ended revert to Basic attribution rules."
                            )
                fmt = str(asset.get("file_format") or "").lower()
                if fmt not in ("mp3", "wav"):
                    reasons.append(
                        f"ZapSplat Premium gate: unexpected format {fmt!r} (expected 'wav' or 'mp3')."
                    )
                if asset.get("attribution_required") is False and spec.get("premium_attribution_free_confirmed") is not True:
                    reasons.append(
                        "ZapSplat Premium gate: cannot waive attribution without "
                        "`source_specific.premium_attribution_free_confirmed = true`."
                    )
                effective_attr = bool(asset.get("attribution_required"))

        if not is_valid_iso_date(asset.get("download_date")):
            warnings.append("ZapSplat: `download_date` is recommended whenever available.")

    # License rights evaluation is STRICTLY separate from internal studio policy AND Content ID!
    license_rights_valid = len(reasons) == 0
    studio_policy_compliant = len(studio_policy_reasons) == 0

    # 6. Informational Content ID / active claim review checks (NEVER replaces license validity!)
    cid_status = str(asset.get("content_id_status") or "unknown").strip().lower()
    active_claim = bool(asset.get("content_id_active_claim"))
    dispute_status = str(asset.get("content_id_dispute_status") or "none").strip().lower()

    if cid_status == "registered" and dispute_status != "resolved_cleared":
        manual_review_flags.append(
            "Content ID check (informational, NOT a claim of illegality): `content_id_status` is 'registered' "
            "and requires manual clearance review (`content_id_dispute_status='resolved_cleared'`) before studio approval."
        )
    if active_claim and dispute_status != "resolved_cleared":
        manual_review_flags.append(
            "Active Content ID claim unresolved (`content_id_active_claim=true`): hold in `pending_review` "
            "until dispute/manual review is marked `resolved_cleared`."
        )
    if cid_status == "unknown":
        warnings.append(
            "content_id_status is 'unknown' (informational only; does NOT invalidate verified license rights)."
        )
    elif cid_status == "not_registered_confirmed":
        warnings.append(
            "content_id_status is 'not_registered_confirmed' (note: does NOT guarantee zero third-party false claims)."
        )

    if not asset.get("license_checked_date"):
        warnings.append("Set `license_checked_date` (YYYY-MM-DD) when reviewing license evidence.")

    all_blocking = reasons + studio_policy_reasons + manual_review_flags
    return LicenseGateResult(
        eligible=len(all_blocking) == 0,
        source_key=source_key,
        license_rights_valid=license_rights_valid,
        reasons=all_blocking,
        manual_review_flags=manual_review_flags,
        warnings=warnings,
        evidence_files_verified=len(verified_files),
        attribution_required_effective=effective_attr,
        sonniss_version_resolution=sonniss_res,
        studio_policy_compliant=studio_policy_compliant,
        license_reasons=list(reasons),
        studio_policy_reasons=list(studio_policy_reasons),
        distribution_restriction_source=dist_restriction_src,
    )
