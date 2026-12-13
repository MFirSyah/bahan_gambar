"""Constants, domain exceptions, and atomic JSON helpers for `audio_library`."""
from __future__ import annotations

import datetime as dt
import json
import os
import re
from pathlib import Path
from typing import Any

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_LIBRARY_ROOT = WORKSPACE_ROOT / "production" / "audio-library"

AUDIO_DIRECTION_NAME = "Voice B — Cinematic Mystery Narrator"
DEFAULT_NARRATOR_VOICE = "Charon"
TARGET_NEW_ASSETS_PER_PROJECT_GUIDELINE = 10

SUPPORTED_AUDIO_EXTENSIONS = {
    ".wav",
    ".mp3",
    ".flac",
    ".ogg",
    ".aif",
    ".aiff",
    ".m4a",
}

ALLOWED_ASSET_STATUSES = (
    "inbox",
    "pending_review",
    "approved",
    "rejected",
    "quarantined",
    "legacy_review",
)

ALLOWED_LEGACY_AUDIT_STATUSES = (
    "legacy_review",
    "legacy_manual_verified",
    "legacy_automated_suspect",
    "legacy_unknown",
    "legacy_blocked",
)

ALLOWED_ACQUISITION_METHODS = (
    "manual_browser_download",
    "automated_site_download",
    "automated_scraping",
    "local_file_processing_only",
    "unknown",
)

ALLOWED_ASSET_TYPES = ("bgm", "sound_effect", "ambience", "foley")

ASSET_TYPE_TO_PREFIX = {
    "bgm": "BGM",
    "sound_effect": "SFX",
    "ambience": "AMB",
    "foley": "FOL",
}

ASSET_TYPE_TO_SEQ_KEY = {
    "bgm": "bgm",
    "sound_effect": "sfx",
    "ambience": "ambience",
    "foley": "foley",
}

ASSET_TYPE_TO_SUBDIR = {
    "bgm": "bgm",
    "sound_effect": "sfx",
    "ambience": "ambience",
    "foley": "foley",
}

ALLOWED_INTENSITIES = ("very_low", "low", "medium", "high", "peak", "unknown")
ALLOWED_COMMERCIAL_USE = ("allowed", "not_allowed", "pending", "unknown")
ALLOWED_REUSE_ALLOWED = ("allowed", "not_allowed", "pending_review", "unknown")
ALLOWED_CONTENT_ID_STATUS = (
    "not_registered_confirmed",
    "registered",
    "unknown",
    "not_applicable",
)

ALLOWED_CONTENT_ID_DISPUTE_STATUS = (
    "none",
    "pending_manual_review",
    "dispute_in_progress",
    "resolved_cleared",
    "resolved_withdrawn",
    "unknown",
)

ALLOWED_AI_TRAINING_POLICIES = (
    "prohibited_without_express_written_permission",
    "no_explicit_clause_no_right_granted_studio_prohibits",
    "prohibited",
    "permitted_with_express_written_permission",
    "not_restricted_by_license_studio_disallows",
    "unknown",
)

ALLOWED_AI_RESTRICTION_SOURCES = (
    "license_and_studio_policy",
    "archive_no_grant_and_studio_policy",
    "license_only",
    "internal_studio_policy_only",
    "written_permission_exception",
    "unknown",
)

ALLOWED_SONNISS_REVISIONS = (
    "pre_2024_amendment",
    "amended_2024-01-28",
    "effective_2026-08-27",
)

ALLOWED_DISTRIBUTION_RIGHTS_STATUSES = (
    "free_distribution_right_present_resale_prohibited",
    "free_distribution_right_removed_resale_prohibited",
    "explicit_distribution_prohibition_absent_written_permission",
    "prohibited_by_standard_license",
    "not_restricted_by_license_cc0",
    "unverified",
)

ALLOWED_DISTRIBUTION_RESTRICTION_SOURCES = (
    "license_and_studio_policy",
    "license_right_removed_and_studio_policy",
    "license_only",
    "internal_studio_policy_only",
    "written_permission_exception_studio_still_prohibits",
    "unknown",
)

SYNCHRONIZED_DISTRIBUTION_MODES = (
    "audiovisual_project",
    "synchronized_media",
)

SALE_DISTRIBUTION_MODES = ("sfx_resale",)

NON_SALE_RAW_DISTRIBUTION_MODES = (
    "raw_asset_pack",
    "sound_library",
    "template_pack_raw_sfx",
    "standalone_soundboard",
)

# Standalone raw SFX distribution / resale modes blocked from production approval.
# Whether a given mode is rejected by LICENSE terms, a REMOVED license right, or
# INTERNAL STUDIO POLICY ONLY depends strictly on the source and applicable revision.
FORBIDDEN_DISTRIBUTION_MODES = (
    "raw_asset_pack",
    "sound_library",
    "sfx_resale",
    "template_pack_raw_sfx",
    "standalone_soundboard",
)

ALLOWED_DISTRIBUTION_MODES = SYNCHRONIZED_DISTRIBUTION_MODES + FORBIDDEN_DISTRIBUTION_MODES

SONNISS_LICENSE_URL = "https://sonniss.com/gdc-bundle-license/"
SONNISS_PREVIOUS_VERSIONS_URL = "https://sonniss.com/gdc-bundle-license/previous-versions/"
SONNISS_V1_EARLIEST_ARCHIVED_DATE = "2023-10-22"  # Earliest provable archive evidence, NOT first publication date!
SONNISS_V1_PRE_AMENDMENT_LAST_DATE = "2024-01-27"
SONNISS_V1_AMENDMENT_DATE = "2024-01-28"
SONNISS_V1_LAST_DATE = "2026-08-26"
SONNISS_V2_EFFECTIVE_DATE = "2026-08-27"

# Official 3-period Sonniss #GameAudioGDC Bundle License history (from previous-versions archive):
#   1. 2023-10-22 .. 2024-01-27 : Version 1.0 (pre_2024_amendment) — earliest archived evidence,
#      NOT first publication date; NO explicit 'NO AI TRAINING OR USAGE' clause; contained a free
#      distribution right within license scope (distinct from prohibition on selling SFX in original
#      form); did NOT contain v2.0's later explicit broad distribution prohibition; archive notes NO
#      version ever granted AI training rights.
#   2. 2024-01-28 .. 2026-08-26 : Version 1.0 (amended_2024-01-28) — added explicit 'NO AI TRAINING OR USAGE'
#      clause, removed the prior free distribution right (without equating that removal to v2.0's later
#      explicit broad prohibition clause), and retained prohibition on selling SFX in original form.
#   3. 2026-08-27 .. present    : Version 2.0 (effective_2026-08-27) — current published license with
#      explicit prohibition on distributing, publishing, sublicensing, or making SFX available to third
#      parties as SFX within license scope, subject to written permission per the license.
# Dates strictly BEFORE 2023-10-22 return `historical_version_unverified` (pending_review).
# NOTE: No verbatim offline snapshot of sonniss.com license pages is bundled (`verbatim_clause_text_verified_locally=False`);
# users must save the official website snapshot at download time without inventing article wording.
DEFAULT_SONNISS_LICENSE_SCHEDULE: tuple[dict[str, Any], ...] = (
    {
        "version": "2.0",
        "revision": "effective_2026-08-27",
        "effective_from": SONNISS_V2_EFFECTIVE_DATE,
        "effective_until": None,
        "amendment_date": None,
        "earliest_archived_evidence_date": SONNISS_V2_EFFECTIVE_DATE,
        "superseded_on": None,
        "explicit_ai_clause_present": True,
        "ai_training_right_granted": False,
        "free_distribution_right_removed": True,
        "license_free_distribution_right_present": False,
        "license_original_form_resale_prohibited": True,
        "license_explicit_distribution_prohibition_present": True,
        "license_written_permission_exception_referenced": True,
        "license_distribution_rights_status": "explicit_distribution_prohibition_absent_written_permission",
        "license_synchronized_project_use_allowed": True,
        "verbatim_clause_text_verified_locally": False,
        "studio_raw_sfx_distribution_allowed": False,
        "license_url": SONNISS_LICENSE_URL,
        "source": "official_current_version",
    },
    {
        "version": "1.0",
        "revision": "amended_2024-01-28",
        "effective_from": SONNISS_V1_AMENDMENT_DATE,
        "effective_until": SONNISS_V1_LAST_DATE,
        "amendment_date": SONNISS_V1_AMENDMENT_DATE,
        "earliest_archived_evidence_date": SONNISS_V1_AMENDMENT_DATE,
        "superseded_on": SONNISS_V2_EFFECTIVE_DATE,
        "explicit_ai_clause_present": True,
        "ai_training_right_granted": False,
        "free_distribution_right_removed": True,
        "license_free_distribution_right_present": False,
        "license_original_form_resale_prohibited": True,
        "license_explicit_distribution_prohibition_present": False,
        "license_written_permission_exception_referenced": None,
        "license_distribution_rights_status": "free_distribution_right_removed_resale_prohibited",
        "license_synchronized_project_use_allowed": True,
        "verbatim_clause_text_verified_locally": False,
        "studio_raw_sfx_distribution_allowed": False,
        "license_url": SONNISS_PREVIOUS_VERSIONS_URL,
        "source": "official_previous_versions_archive",
    },
    {
        "version": "1.0",
        "revision": "pre_2024_amendment",
        "effective_from": None,  # First publication date is NOT stated by Sonniss — never fabricate!
        "earliest_verified_date": SONNISS_V1_EARLIEST_ARCHIVED_DATE,
        "earliest_archived_evidence_date": SONNISS_V1_EARLIEST_ARCHIVED_DATE,
        "effective_until": SONNISS_V1_PRE_AMENDMENT_LAST_DATE,
        "amendment_date": None,
        "superseded_on": SONNISS_V1_AMENDMENT_DATE,
        "explicit_ai_clause_present": False,
        "ai_training_right_granted": False,
        "free_distribution_right_removed": False,
        "license_free_distribution_right_present": True,
        "license_original_form_resale_prohibited": True,
        "license_explicit_distribution_prohibition_present": False,
        "license_written_permission_exception_referenced": None,
        "license_distribution_rights_status": "free_distribution_right_present_resale_prohibited",
        "license_synchronized_project_use_allowed": True,
        "verbatim_clause_text_verified_locally": False,
        "studio_raw_sfx_distribution_allowed": False,
        "license_url": SONNISS_PREVIOUS_VERSIONS_URL,
        "source": "official_previous_versions_archive",
    },
)

SONNISS_RESOLUTION_STATUSES = (
    "version_verified",
    "version_mismatch",
    "download_date_missing",
    "historical_version_unverified",
)

ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT = (
    "Sound effects and music obtained from https://www.zapsplat.com"
)
ZAPSPLAT_CC0_LICENSE_URL = "https://www.zapsplat.com/license-type/cc0-1-0-universal/"

# Voice B 5-stage emotional progression (Phase 3E §6.2)
VOICE_B_BEATS = ("hook", "mystery", "escalation", "climax", "reveal_payoff")

# Mapping from Phase 3D 7 beats to Voice B 5 stages (interoperability only; never alters Phase 3D docs)
PHASE3D_TO_VOICE_B_BEAT = {
    "hook": "hook",
    "mystery_investigation": "mystery",
    "unease_foreboding": "mystery",
    "escalation": "escalation",
    "shock_discovery": "climax",
    "final_reveal": "reveal_payoff",
    "resolution": "reveal_payoff",
}

WHITELISTED_SOURCES: dict[str, dict[str, Any]] = {
    "sonniss": {
        "display_name": "Sonniss",
        "full_name": "Sonniss #GameAudioGDC Game Audio Bundle",
        "scope": "gdc_bundle_only",
        "official_url": "https://gdc.sonniss.com/",
        "license_url": "https://sonniss.com/gdc-bundle-license/",
        "previous_versions_url": "https://sonniss.com/gdc-bundle-license/previous-versions/",
        "domains": ("gdc.sonniss.com", "sonniss.com"),
    },
    "bigsoundbank": {
        "display_name": "BigSoundBank",
        "full_name": "BigSoundBank",
        "official_url": "https://bigsoundbank.com/",
        "license_url": "https://bigsoundbank.com/licenses.html",
        "domains": ("bigsoundbank.com", "www.bigsoundbank.com"),
    },
    "zapsplat": {
        "display_name": "ZapSplat",
        "full_name": "ZapSplat",
        "official_url": "https://www.zapsplat.com/",
        "license_url": "https://www.zapsplat.com/license-type/standard-license/",
        "cc0_license_url": "https://www.zapsplat.com/license-type/cc0-1-0-universal/",
        "faq_url": "https://www.zapsplat.com/faq/",
        "how_to_credit_url": "https://www.zapsplat.com/how-to-credit-us/",
        "domains": ("zapsplat.com", "www.zapsplat.com"),
    },
}

DEPRECATED_SOURCES = ("mixkit", "pixabay", "opengameart")

_SOURCE_ALIASES = {
    "sonniss": "sonniss",
    "sonniss gdc": "sonniss",
    "sonniss gdc game audio bundle": "sonniss",
    "bigsoundbank": "bigsoundbank",
    "big sound bank": "bigsoundbank",
    "bigsoundbank.com": "bigsoundbank",
    "zapsplat": "zapsplat",
    "zapsplat.com": "zapsplat",
}

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_URL_HOST_RE = re.compile(r"^https?://([A-Za-z0-9.-]+)(?::\d+)?(?:/|\?|$)", re.IGNORECASE)
_ASSET_ID_RE = re.compile(r"^(BGM|SFX|AMB|FOL)-\d{4}$")


class AudioLibraryError(Exception):
    """Base error for audio library operations."""


class SourceNotWhitelistedError(AudioLibraryError):
    """Raised when an import or acquisition uses a source outside the 3 official sources."""


class AutomatedDownloadProhibitedError(AudioLibraryError):
    """Raised whenever a remote URL download or scraping operation is requested."""


class LicenseGateError(AudioLibraryError):
    """Raised when an asset fails license provenance checks and cannot be approved."""


class AssetNotApprovedError(AudioLibraryError):
    """Raised when production pipeline attempts to use a non-approved asset."""


class DuplicateAssetError(AudioLibraryError):
    """Raised in strict mode if an identical SHA-256 file already exists."""


class SecretInMetadataError(AudioLibraryError):
    """Raised when credential/token/cookie patterns are detected in asset metadata."""


def utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def normalize_source_key(source_platform: str) -> str:
    key = re.sub(r"\s+", " ", (source_platform or "").strip().lower())
    if key in _SOURCE_ALIASES:
        return _SOURCE_ALIASES[key]
    raise SourceNotWhitelistedError(
        f"Source platform {source_platform!r} is NOT on the official Phase 3E whitelist "
        f"(allowed: Sonniss, BigSoundBank, ZapSplat)."
    )


def normalize_asset_type(asset_type: str) -> str:
    val = (asset_type or "").strip().lower().replace("-", "_").replace(" ", "_")
    alias = {
        "bgm": "bgm",
        "music": "bgm",
        "sfx": "sound_effect",
        "sound_effect": "sound_effect",
        "sound_effects": "sound_effect",
        "transition": "sound_effect",
        "amb": "ambience",
        "ambience": "ambience",
        "ambient": "ambience",
        "fol": "foley",
        "foley": "foley",
    }
    if val not in alias:
        raise AudioLibraryError(
            f"Invalid asset_type {asset_type!r}. Allowed: {', '.join(ALLOWED_ASSET_TYPES)}."
        )
    return alias[val]


def is_valid_iso_date(value: str | None) -> bool:
    if not value or not _DATE_RE.match(value.strip()):
        return False
    try:
        dt.date.fromisoformat(value.strip())
        return True
    except ValueError:
        return False


def extract_url_host(url: str | None) -> str | None:
    if not url:
        return None
    m = _URL_HOST_RE.match(url.strip())
    return m.group(1).lower() if m else None


def is_remote_url(value: str | None) -> bool:
    if not value:
        return False
    v = value.strip().lower()
    return v.startswith(("http://", "https://", "ftp://", "sftp://"))


def is_valid_asset_id(asset_id: str) -> bool:
    return bool(_ASSET_ID_RE.match(asset_id or ""))


def slugify_filename(name: str, max_len: int = 80) -> str:
    stem = re.sub(r"[^A-Za-z0-9_-]+", "-", name.strip().lower()).strip("-_")
    return (stem or "audio")[:max_len]


def normalize_tag_list(values: list[str] | tuple[str, ...] | None) -> list[str]:
    if not values:
        return []
    seen: set[str] = set()
    out: list[str] = []
    for item in values:
        clean = re.sub(r"\s+", "_", str(item).strip().lower())
        clean = re.sub(r"[^a-z0-9_-]", "", clean)
        if clean and clean not in seen:
            seen.add(clean)
            out.append(clean)
    return out


def atomic_write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def to_posix_rel(path: Path, base: Path) -> str:
    try:
        return path.resolve().relative_to(base.resolve()).as_posix()
    except ValueError:
        return path.resolve().as_posix()
