"""Automatic, Resume-Safe `SIAP_UPLOAD` Batch & Single-Video Packager.

Enforces the strict flat single-folder-per-batch structure:

  SIAP_UPLOAD/
  └── <Batch or Series Folder Name>/
      ├── <Episode 1 Title>.mp4
      ├── <Episode 2 Title>.mp4
      ├── ...
      └── judul-deskripsi.txt

Hard structural invariants:
- Exactly ONE folder per batch or series inside `SIAP_UPLOAD/`.
- ALL MP4 files of that batch placed directly inside the batch folder (NO per-video subfolders).
- Exactly ONE combined `judul-deskripsi.txt` directly inside the batch folder (NO per-video TXT,
  NO global TXT directly inside `SIAP_UPLOAD/`).
- Every episode remains a separate MP4 (NEVER concatenated/merged).
- COPY ONLY (NEVER move, rename, delete, re-encode, compress, or modify source MP4 files).
- Strict SHA-256 verification on source (when recorded in manifest/QA report) and copied destination.
- Strict QA gate: refuses to package unless EVERY episode is `QA_PASSED` (`qa_status == "PASSED"`).
- Resume-safe: tracks progress in `production/batches/<batch_id>/reports/packaging_state.json`
  (never pollutes `SIAP_UPLOAD/` with extra state files), cleans stale `.tmp` files, skips already
  SHA-256-verified MP4 copies, and refuses to overwrite conflicting files with differing hashes.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence
from urllib.parse import urlparse

from .config import DEFAULT_SIAP_UPLOAD_ROOT, EpisodeConfig
from .manifest import atomic_write_json, load_manifest, save_manifest, utc_now_iso
from .qa_runner import sha256_file

METADATA_TXT_FILENAME = "judul-deskripsi.txt"
DEFAULT_UNPUBLISHED_LABEL = "BELUM DIPUBLIKASIKAN"
PACKAGING_SCHEMA_VERSION = "1.1.0"

_WINDOWS_INVALID_CHARS_RE = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
_SEQ_PREFIX_RE = re.compile(r"^\d{2,}_+")
_WINDOWS_RESERVED_NAMES: frozenset[str] = frozenset(
    {
        "CON",
        "PRN",
        "AUX",
        "NUL",
        *(f"COM{i}" for i in range(1, 10)),
        *(f"LPT{i}" for i in range(1, 10)),
    }
)
_PART_SUBTITLE_RE = re.compile(
    r"^.+?(?:[—–\-|]\s*)?(?:part|bagian|episode|ep\.?)\s*\d+\s*[:\-–—]\s*(.+)$",
    flags=re.IGNORECASE,
)
_COUNT_SUFFIX_RE = re.compile(r"\(\s*\d+\s*(?:parts?|videos?|episode[s]?)\s*\)$", flags=re.IGNORECASE)
_HASHTAG_RE = re.compile(r"^#[A-Za-z0-9_]+$")

CopyFn = Callable[[Path, Path], None]


class PackagingError(RuntimeError):
    """Raised when `SIAP_UPLOAD` packaging violates a QA, integrity, conflict, or metadata rule."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "PACKAGING_ERROR",
        stage: str = "packaging",
        episode_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.stage = stage
        self.episode_id = episode_id


@dataclass(frozen=True)
class EpisodeUploadMetadata:
    """Validated metadata entry rendered into one `VIDEO NN` block of `judul-deskripsi.txt`."""

    episode_id: str
    episode_number: int
    short_title: str
    filename: str
    main_title: str
    alt_titles: tuple[str, str, str]
    description: str
    hashtags: tuple[str, ...]
    youtube_url: str


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _atomic_write_text_utf8(path: Path, text: str) -> str:
    """Atomically write UTF-8 text and return its SHA-256 digest."""
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = text.encode("utf-8")
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(raw)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise
    return _sha256_bytes(raw)


def sanitize_windows_name(raw: str, *, max_len: int = 120, fallback_label: str = "nama") -> str:
    """Sanitize a folder or file stem for Windows NTFS without losing title identity.

    Preserves internal dots (e.g. ``Siaran Pukul 01.12``), strips illegal Windows characters,
    collapses whitespace, trims trailing spaces/dots, and avoids reserved device names.
    """
    text = str(raw or "").strip()
    if not text:
        raise PackagingError(
            f"Cannot sanitize empty {fallback_label} for Windows path.",
            code="INVALID_NAME",
            stage="naming",
        )
    # Replace colons with a clean separator first to preserve readability ("Part 1: Judul" -> "Part 1 - Judul")
    text = re.sub(r"\s*:\s*", " - ", text)
    # Replace forward/back slashes with spaces or dashes
    text = re.sub(r"\s*[/\\|]\s*", " - ", text)
    # Strip remaining forbidden characters (< > " ? * and control chars)
    text = _WINDOWS_INVALID_CHARS_RE.sub("", text)
    # Collapse repeated whitespace and repeated dash separators
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(?:\s*-\s*){2,}", " - ", text)
    # Strip leading/trailing spaces and trailing dots (invalid on Windows)
    text = text.strip().rstrip(". ").lstrip()
    if len(text) > max_len:
        text = text[:max_len].rstrip(". -")
    if not text:
        raise PackagingError(
            f"Sanitized {fallback_label} became empty from raw input {raw!r}.",
            code="INVALID_NAME",
            stage="naming",
        )
    stem_check = text.split(".", 1)[0].strip().upper()
    if stem_check in _WINDOWS_RESERVED_NAMES:
        text = f"{text}_video"
    return text


def _humanize_batch_id(batch_id: str) -> str:
    cleaned = re.sub(r"^batch_\d{8}_", "", batch_id.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"[_-]+", " ", cleaned).strip()
    return cleaned.title() if cleaned else batch_id.strip()


def extract_episode_short_title(
    full_title: str,
    *,
    series_title: str = "",
    fallback_id: str = "",
) -> str:
    """Extract clean episode title (e.g. ``Suara di Mesin Penjawab``) from full series title."""
    raw = str(full_title or "").strip()
    if not raw:
        return fallback_id or "Untitled Video"

    m = _PART_SUBTITLE_RE.match(raw)
    if m:
        candidate = m.group(1).strip()
        if candidate:
            return candidate

    if series_title:
        st = series_title.strip()
        pattern = re.compile(rf"^{re.escape(st)}\s*[—–\-:|]\s*(.+)$", flags=re.IGNORECASE)
        ms = pattern.match(raw)
        if ms:
            candidate = ms.group(1).strip()
            candidate = re.sub(r"^(?:part|bagian|episode|ep\.?)\s*\d+\s*[:\-–—]\s*", "", candidate, flags=re.IGNORECASE)
            if candidate:
                return candidate.strip()

    return raw


def compute_sequence_padding_width(total_episodes: int) -> int:
    """Compute zero-padding width: ``max(2, digits_of_total_episodes)``.

    Examples:
      - 1..99 episodes  -> width 2 (``01_`` .. ``99_``)
      - 100..999        -> width 3 (``001_`` .. ``999_``)
    """
    n = int(total_episodes)
    if n < 1:
        raise PackagingError(
            f"total_episodes must be >= 1 to compute sequence padding width, got {total_episodes!r}.",
            code="EMPTY_BATCH",
            stage="naming",
        )
    return max(2, len(str(n)))


def strip_leading_sequence_prefix(raw_stem: str) -> str:
    """Strip an existing leading ``NN_`` / ``NNN_`` prefix (idempotent normalization)."""
    cleaned = str(raw_stem or "").strip()
    stripped = _SEQ_PREFIX_RE.sub("", cleaned).strip()
    return stripped or cleaned


def format_sequential_mp4_filename(
    sequence_number: int,
    title_or_filename: str,
    total_episodes: int,
) -> str:
    """Format canonical sequentially numbered MP4 filename: ``[SEQUENCE]_[EPISODE TITLE].mp4``.

    Strips any pre-existing ``NN_`` prefix so overrides remain idempotent without doubling prefixes.
    Does NOT modify YouTube titles or descriptions.
    """
    seq = int(sequence_number)
    if seq < 1:
        raise PackagingError(
            f"sequence_number must be >= 1, got {sequence_number!r}.",
            code="INVALID_NAME",
            stage="naming",
        )
    width = compute_sequence_padding_width(total_episodes)
    raw = str(title_or_filename or "").strip()
    if raw.lower().endswith(".mp4"):
        raw = raw[:-4]
    base_stem = strip_leading_sequence_prefix(raw)
    max_stem_len = max(16, 120 - (width + 1))
    clean_stem = sanitize_windows_name(base_stem, max_len=max_stem_len, fallback_label="MP4 filename")
    return f"{seq:0{width}d}_{clean_stem}.mp4"


def resolve_canonical_episode_order(manifest: Mapping[str, Any]) -> list[str]:
    """Return canonical episode IDs for sequential numbering.

    - Never uses alphabetical sorting or render completion timestamps.
    - For ``multipart`` series where every episode has a valid positive integer ``part_number``,
      sorts stably by ``(part_number, manifest_episode_order_index)``.
    - For ``standalone`` batches (or when ``part_number`` is absent/incomplete), preserves
      the planned ``manifest["episode_order"]`` verbatim.
    """
    raw_order = [str(eid) for eid in (manifest.get("episode_order") or [])]
    batch_type = str(manifest.get("batch_type") or "standalone")
    episodes_map: Mapping[str, Any] = manifest.get("episodes") or {}

    if batch_type != "multipart" or len(raw_order) <= 1:
        return raw_order

    indexed: list[tuple[int, int, str]] = []
    seen_parts: set[int] = set()
    for idx, eid in enumerate(raw_order):
        ep = episodes_map.get(eid)
        if not isinstance(ep, Mapping):
            return raw_order
        pn_raw = ep.get("part_number")
        if isinstance(pn_raw, bool) or pn_raw is None:
            return raw_order
        try:
            pn = int(pn_raw)
        except (TypeError, ValueError):
            return raw_order
        if pn < 1 or pn in seen_parts:
            return raw_order
        seen_parts.add(pn)
        indexed.append((pn, idx, eid))

    indexed.sort(key=lambda t: (t[0], t[1]))
    return [eid for _, _, eid in indexed]


def compute_batch_folder_name(
    *,
    batch_type: str,
    total_episodes: int,
    series_title: str = "",
    batch_title: str = "",
    batch_id: str = "",
    single_video_title: str = "",
) -> str:
    """Compute canonical folder name inside `SIAP_UPLOAD/`.

    Rules:
    - Single video (``total_episodes == 1``): ``[Judul Video]``
    - Multipart Series (``batch_type == "multipart"`` and ``total > 1``): ``[Judul Series] ([N] Parts)``
    - Standalone Batch (``batch_type == "standalone"`` and ``total > 1``): ``[Nama Batch] ([N] Videos)``
    """
    if total_episodes <= 0:
        raise PackagingError("Cannot compute folder name for batch with 0 episodes.", code="EMPTY_BATCH", stage="naming")

    if total_episodes == 1:
        base = batch_title.strip() or single_video_title.strip() or series_title.strip() or _humanize_batch_id(batch_id)
        return sanitize_windows_name(base, fallback_label="single video folder name")

    raw_base = batch_title.strip() or series_title.strip()
    if not raw_base or raw_base == batch_id:
        raw_base = _humanize_batch_id(batch_id) if batch_id else raw_base
    clean_base = sanitize_windows_name(raw_base, max_len=104, fallback_label="batch folder name")

    # Avoid doubling suffix if caller already included "(6 Parts)" / "(3 Videos)"
    if _COUNT_SUFFIX_RE.search(clean_base):
        return sanitize_windows_name(clean_base, fallback_label="batch folder name")

    unit = "Parts" if batch_type == "multipart" else "Videos"
    return sanitize_windows_name(f"{clean_base} ({total_episodes} {unit})", fallback_label="batch folder name")


def resolve_siap_upload_root(
    manifest: Mapping[str, Any] | None = None,
    siap_upload_root: str | Path | None = None,
) -> Path:
    """Resolve target `SIAP_UPLOAD` root (explicit arg > manifest key > workspace default)."""
    if siap_upload_root is not None:
        return Path(siap_upload_root).resolve()
    if manifest and manifest.get("siap_upload_root"):
        return Path(str(manifest["siap_upload_root"])).resolve()
    return DEFAULT_SIAP_UPLOAD_ROOT.resolve()


def _load_qa_report_if_exists(qa_report_path: str | Path | None) -> dict[str, Any] | None:
    if not qa_report_path:
        return None
    p = Path(qa_report_path)
    if not p.is_file():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as exc:
        raise PackagingError(
            f"QA report JSON is unreadable or corrupt: {p} ({exc})",
            code="CORRUPT_QA_REPORT",
            stage="qa_gate",
        ) from exc


def _probe_mp4_integrity(mp4_path: Path, episode_id: str) -> dict[str, Any]:
    """Optional ffprobe container/stream check on real MP4 outputs."""
    try:
        raw = subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(mp4_path)],
            text=True,
            stderr=subprocess.PIPE,
        )
        data = json.loads(raw)
    except Exception as exc:
        raise PackagingError(
            f"ffprobe verification failed for '{episode_id}' ({mp4_path}): {exc}",
            code="SOURCE_MP4_CORRUPT",
            stage="source_verify",
            episode_id=episode_id,
        ) from exc
    streams = data.get("streams") or []
    has_video = any(s.get("codec_type") == "video" for s in streams)
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    dur = float((data.get("format") or {}).get("duration") or 0.0)
    if not has_video or not has_audio or dur <= 0.0:
        raise PackagingError(
            f"ffprobe check failed for '{episode_id}': has_video={has_video}, has_audio={has_audio}, duration={dur}",
            code="SOURCE_MP4_CORRUPT",
            stage="source_verify",
            episode_id=episode_id,
        )
    return {"duration_s": round(dur, 3), "has_video": has_video, "has_audio": has_audio}


def resolve_and_verify_source_mp4(
    episode_entry: Mapping[str, Any],
    *,
    verify_ffprobe: bool = False,
) -> dict[str, Any]:
    """Locate and cryptographically verify an episode's QA-passed source MP4.

    Never modifies, renames, or substitutes the source file.
    If ``output_path`` (e.g. ``out/FINAL.mp4``) was renamed on disk inside ``episodes/part_NN/out/``,
    it is resolved ONLY if an ``.mp4`` in that directory matches the exact QA-verified SHA-256
    recorded in ``batch_manifest.json`` or ``qa_report.json``.
    """
    eid = str(episode_entry.get("episode_id") or "unknown")
    qa_rep = _load_qa_report_if_exists(episode_entry.get("qa_report_path"))
    if qa_rep is not None and qa_rep.get("passed") is not True:
        raise PackagingError(
            f"Episode '{eid}' qa_report.json did not pass QA (passed={qa_rep.get('passed')!r}).",
            code="QA_REPORT_NOT_PASSED",
            stage="qa_gate",
            episode_id=eid,
        )

    expected_sha = str(
        episode_entry.get("mp4_sha256")
        or (qa_rep.get("mp4_sha256") if qa_rep else "")
        or ""
    ).strip().lower() or None

    expected_size_raw = (episode_entry.get("video_specs") or {}).get("size_bytes")
    if expected_size_raw is None and qa_rep is not None:
        expected_size_raw = qa_rep.get("size_bytes")
    expected_size = int(expected_size_raw) if expected_size_raw is not None else None

    primary_raw = episode_entry.get("output_path")
    primary = Path(str(primary_raw)).resolve() if primary_raw else None

    resolved_path: Path | None = None
    resolution_mode = "manifest_output_path"

    if primary is not None and primary.is_file():
        resolved_path = primary
    else:
        # Strict fallback: search ONLY `<episode_dir>/out/*.mp4` with exact SHA-256 verification
        ep_dir_raw = episode_entry.get("episode_directory")
        out_dir = (Path(str(ep_dir_raw)).resolve() / "out") if ep_dir_raw else (primary.parent if primary else None)
        if out_dir is not None and out_dir.is_dir() and expected_sha:
            matches: list[Path] = []
            for cand in sorted(out_dir.glob("*.mp4")):
                if cand.is_file() and cand.stat().st_size > 0:
                    if sha256_file(cand).lower() == expected_sha:
                        matches.append(cand.resolve())
            if len(matches) == 1:
                resolved_path = matches[0]
                resolution_mode = "out_dir_verified_sha256_match"
            elif len(matches) > 1:
                raise PackagingError(
                    f"Ambiguous source MP4 for '{eid}' in {out_dir}: multiple files match SHA-256 {expected_sha}.",
                    code="AMBIGUOUS_SOURCE_MP4",
                    stage="source_resolve",
                    episode_id=eid,
                )

    if resolved_path is None or not resolved_path.is_file():
        raise PackagingError(
            f"Source MP4 not found for episode '{eid}': expected {primary_raw!r}"
            + (" (and no SHA-256-matching MP4 found in episode out/ directory)." if expected_sha else "."),
            code="SOURCE_MP4_MISSING",
            stage="source_resolve",
            episode_id=eid,
        )

    actual_size = resolved_path.stat().st_size
    if actual_size <= 0:
        raise PackagingError(
            f"Source MP4 is empty (0 bytes) for episode '{eid}': {resolved_path}",
            code="SOURCE_MP4_EMPTY",
            stage="source_verify",
            episode_id=eid,
        )

    if expected_size is not None and actual_size != expected_size:
        raise PackagingError(
            f"Source MP4 size mismatch for '{eid}': actual={actual_size} bytes != expected={expected_size} bytes ({resolved_path})",
            code="SOURCE_SIZE_MISMATCH",
            stage="source_verify",
            episode_id=eid,
        )

    actual_sha = sha256_file(resolved_path).lower()
    if expected_sha is not None and actual_sha != expected_sha:
        raise PackagingError(
            f"Source MP4 SHA-256 mismatch for '{eid}': actual={actual_sha} != expected={expected_sha} ({resolved_path})",
            code="SOURCE_SHA256_MISMATCH",
            stage="source_verify",
            episode_id=eid,
        )

    probe_info = _probe_mp4_integrity(resolved_path, eid) if verify_ffprobe else None
    return {
        "episode_id": eid,
        "manifest_output_path": str(primary).replace("\\", "/") if primary else None,
        "resolved_path": resolved_path,
        "resolved_path_str": str(resolved_path).replace("\\", "/"),
        "resolution_mode": resolution_mode,
        "size_bytes": actual_size,
        "sha256": actual_sha,
        "expected_sha256": expected_sha,
        "ffprobe": probe_info,
    }


def _parse_script_sections(script_path: Path) -> dict[str, str]:
    """Extract Hook, Premis, Konflik, and Verbatim text from an episode's `SCRIPT.md`."""
    if not script_path.is_file():
        return {}
    text = script_path.read_text(encoding="utf-8")
    out: dict[str, str] = {}

    def _grab(header_pattern: str) -> str:
        m = re.search(
            rf"^##\s+{header_pattern}\s*\r?\n(.*?)(?=^##\s+|\Z)",
            text,
            flags=re.IGNORECASE | re.MULTILINE | re.DOTALL,
        )
        if not m:
            return ""
        body = m.group(1).strip()
        # Remove placeholder markers
        if body in {"*(TBD)*", "(TBD)"}:
            return ""
        return re.sub(r"\s+", " ", body).strip()

    out["hook"] = _grab(r"Hook")
    out["premise"] = _grab(r"Premis")
    conflict_block = _grab(r"Konflik(?:\s*&\s*Cliffhanger\s*/\s*Payoff)?")
    if conflict_block:
        mc = re.search(r"\*\*Konflik:\*\*\s*(.+?)(?=\s*-\s*\*\*|$)", conflict_block)
        out["conflict"] = mc.group(1).strip() if mc else conflict_block
    return out


def _default_hashtags_for_niche(niche: str, story_type: str, batch_type: str, total: int) -> list[str]:
    low = f"{niche} {story_type}".lower()
    if "history_revisited" in low or "revisited" in low:
        tags = ["#SejarahTerbaru", "#LivingHistory", "#Arkeologi", "#FaktaSejarah", "#SejarahTerlupakan", "#Shorts"]
    elif "forgotten_history" in low or "forgotten" in low or "sejarah" in low:
        tags = ["#SejarahTerlupakan", "#LivingHistory", "#FaktaSejarah", "#SejarahNusantara", "#SejarahDunia", "#Shorts"]
    elif "folklore" in low or "legend" in low:
        tags = ["#UrbanLegend", "#FolkloreIndonesia", "#Misteri", "#CeritaHoror", "#MitosNusantara", "#Shorts"]
    elif "true_story" in low or "nyata" in low or "documentary" in low:
        tags = ["#KisahNyata", "#KisahMisterius", "#Misteri", "#FaktaMisteri", "#CeritaPendek", "#Shorts"]
    else:
        tags = ["#HororIndonesia", "#Misteri", "#CeritaHoror", "#ThrillerPsikologis", "#KisahMisterius", "#Shorts"]
    if batch_type == "multipart" and total > 1:
        tags.append("#CeritaBersambung")
    return tags[:7]


def _auto_build_episode_metadata(
    *,
    manifest: Mapping[str, Any],
    ep_entry: Mapping[str, Any],
    episode_number: int,
    total_episodes: int,
    override: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Merge explicit metadata override with deterministic episode-specific defaults from SCRIPT.md."""
    ov = dict(override or {})
    eid = str(ep_entry["episode_id"])
    batch_type = str(manifest.get("batch_type") or "standalone")
    series_title = str(manifest.get("series_title") or "").strip()
    niche = str(manifest.get("niche") or "Horor & Misteri Psikologis")
    story_type = str(manifest.get("story_type") or "fiction")
    full_title = str(ep_entry.get("title") or eid).strip()

    short_title = str(
        ov.get("short_title")
        or ov.get("episode_title")
        or extract_episode_short_title(full_title, series_title=series_title, fallback_id=eid)
    ).strip()

    raw_filename_base = str(ov.get("filename") or short_title).strip()
    filename = format_sequential_mp4_filename(episode_number, raw_filename_base, total_episodes)

    # Load SCRIPT.md context for relevant per-episode copy when override omits fields
    ep_cfg_data: dict[str, Any] = {}
    cfg_path_raw = ep_entry.get("episode_config_path")
    if cfg_path_raw and Path(str(cfg_path_raw)).is_file():
        ep_cfg_data = json.loads(Path(str(cfg_path_raw)).read_text(encoding="utf-8"))
    ext_meta = ((ep_cfg_data.get("extensions") or {}).get("upload_metadata")) or {}
    if isinstance(ext_meta, Mapping):
        merged = dict(ext_meta)
        merged.update({k: v for k, v in ov.items() if v is not None})
        ov = merged

    script_path_raw = ep_cfg_data.get("script_path") or (
        str(Path(str(ep_entry["episode_directory"])) / "SCRIPT.md") if ep_entry.get("episode_directory") else ""
    )
    script_info = _parse_script_sections(Path(script_path_raw)) if script_path_raw else {}

    is_multipart = batch_type == "multipart" and total_episodes > 1
    part_num = int(ep_entry.get("part_number") or episode_number)
    series_label = series_title or _humanize_batch_id(str(manifest.get("batch_id") or ""))

    if "main_title" in ov and ov["main_title"] is not None:
        main_title = str(ov["main_title"]).strip()
    elif is_multipart:
        main_title = f"{short_title} | {series_label} (Part {part_num})"
    else:
        main_title = short_title

    if "alt_titles" in ov and ov["alt_titles"] is not None:
        alt_titles = [str(x).strip() for x in ov["alt_titles"]]
    elif is_multipart:
        alt_titles = [
            f"Misteri di Balik {short_title}... ({series_label} Part {part_num})",
            f"{series_label} Part {part_num}: Rahasia {short_title}",
            f"Apa yang Sebenarnya Terjadi di {short_title}? (Bagian {part_num})",
        ]
    else:
        alt_titles = [
            f"Misteri di Balik {short_title}...",
            f"Kisah Tak Terduga: {short_title}",
            f"Rahasia Gelap {short_title} yang Bikin Merinding",
        ]

    if "description" in ov and ov["description"] is not None:
        description = str(ov["description"]).strip()
    else:
        hook = script_info.get("hook") or f"Sebuah kejanggalan baru muncul dalam kisah {short_title}."
        conflict = script_info.get("conflict") or ""
        # Keep description teaser-like and unique per episode
        parts_txt = [hook]
        if conflict and conflict.lower() not in hook.lower():
            parts_txt.append(conflict)
        if is_multipart:
            if part_num < total_episodes:
                parts_txt.append(
                    f"Episode {part_num} dari {total_episodes} dalam serial {series_label}: {short_title}. "
                    f"Simak petunjuk kecil di setiap adegan sebelum lanjut ke Part {part_num + 1}."
                )
            else:
                parts_txt.append(
                    f"Episode penutup (Part {part_num} dari {total_episodes}) serial {series_label}: {short_title}. "
                    "Semua petunjuk dari episode sebelumnya akhirnya terjawab di sini."
                )
        else:
            parts_txt.append(
                f"Kisah singkat #{episode_number:02d} ({short_title}) — tonton sampai akhir untuk melihat jawabannya."
            )
        if story_type == "folklore":
            parts_txt.append("Catatan: Cerita ini diangkat dari tradisi/legenda rakyat dan bukan otomatis fakta terverifikasi.")
        elif story_type in ("forgotten_history", "history_revisited"):
            parts_txt.append("Catatan: Disusun berdasarkan sumber sejarah & riset yang dapat ditelusuri; visual animasi merupakan ilustrasi rekonstruksi periode.")
        elif story_type == "true_story":
            parts_txt.append("Catatan: Diadaptasi dari kisah nyata dengan dramatisasi visual.")
        description = "\n\n".join(p.strip() for p in parts_txt if p.strip())

    if "hashtags" in ov and ov["hashtags"] is not None:
        raw_tags = ov["hashtags"]
        if isinstance(raw_tags, str):
            hashtags = [t.strip() for t in raw_tags.split() if t.strip()]
        else:
            hashtags = [str(t).strip() for t in raw_tags if str(t).strip()]
    else:
        hashtags = _default_hashtags_for_niche(niche, story_type, batch_type, total_episodes)

    yt_raw = ov.get("youtube_url")
    if yt_raw is None:
        yt_raw = ep_entry.get("youtube_url")
    youtube_url = str(yt_raw).strip() if yt_raw and str(yt_raw).strip() else DEFAULT_UNPUBLISHED_LABEL

    return {
        "episode_id": eid,
        "episode_number": episode_number,
        "short_title": short_title,
        "filename": filename,
        "main_title": main_title,
        "alt_titles": alt_titles,
        "description": description,
        "hashtags": hashtags,
        "youtube_url": youtube_url,
    }


def _is_valid_http_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
    except Exception:
        return False
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc) and "." in parsed.netloc and " " not in url


def validate_batch_metadata(
    items: Sequence[Mapping[str, Any]],
    *,
    batch_type: str,
    total_episodes: int,
    series_title: str = "",
) -> list[EpisodeUploadMetadata]:
    """Strictly validate all episode metadata entries before writing files."""
    if len(items) != total_episodes:
        raise PackagingError(
            f"Metadata count mismatch: got {len(items)} entries for batch of {total_episodes} episodes.",
            code="INVALID_METADATA",
            stage="metadata_validate",
        )

    validated: list[EpisodeUploadMetadata] = []
    seen_filenames: dict[str, str] = {}
    seen_descriptions: dict[str, str] = {}

    for expected_num, raw in enumerate(items, start=1):
        eid = str(raw.get("episode_id") or "").strip()
        ep_num = int(raw.get("episode_number") or 0)
        if not eid:
            raise PackagingError(
                f"Metadata entry #{expected_num} is missing episode_id.",
                code="INVALID_METADATA",
                stage="metadata_validate",
            )
        if ep_num != expected_num:
            raise PackagingError(
                f"Metadata sequence error for '{eid}': expected VIDEO {expected_num:02d}, got {ep_num:02d}.",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )

        short_title = str(raw.get("short_title") or "").strip()
        filename = str(raw.get("filename") or "").strip()
        if not short_title or not filename or not filename.lower().endswith(".mp4"):
            raise PackagingError(
                f"Invalid filename/short_title for '{eid}': short_title={short_title!r}, filename={filename!r}",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )
        if "/" in filename or "\\" in filename or ".." in filename:
            raise PackagingError(
                f"Filename for '{eid}' must not contain path separators or '..': {filename!r}",
                code="INVALID_FILENAME",
                stage="metadata_validate",
                episode_id=eid,
            )
        seq_width = compute_sequence_padding_width(total_episodes)
        expected_prefix = f"{expected_num:0{seq_width}d}_"
        if not filename.startswith(expected_prefix):
            raise PackagingError(
                f"Filename for '{eid}' must start with sequential prefix '{expected_prefix}', got {filename!r}",
                code="INVALID_FILENAME",
                stage="metadata_validate",
                episode_id=eid,
            )
        fn_key = filename.lower()
        if fn_key in seen_filenames:
            raise PackagingError(
                f"Duplicate MP4 filename detected (case-insensitive): {filename!r} used by both "
                f"'{seen_filenames[fn_key]}' and '{eid}'.",
                code="DUPLICATE_FILENAME",
                stage="metadata_validate",
                episode_id=eid,
            )
        seen_filenames[fn_key] = eid

        main_title = str(raw.get("main_title") or "").strip()
        if not main_title:
            raise PackagingError(
                f"Missing main_title for '{eid}'.",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )
        if batch_type == "multipart" and total_episodes > 1:
            if not re.search(rf"(?:part|bagian|ep\.?)\s*{expected_num}\b", main_title, flags=re.IGNORECASE):
                raise PackagingError(
                    f"Multipart main_title for '{eid}' must retain part number (Part {expected_num}): {main_title!r}",
                    code="INVALID_METADATA",
                    stage="metadata_validate",
                    episode_id=eid,
                )
            st_clean = series_title.strip()
            if st_clean and "_" not in st_clean and st_clean.lower() not in main_title.lower():
                raise PackagingError(
                    f"Multipart main_title for '{eid}' must retain series title '{st_clean}': {main_title!r}",
                    code="INVALID_METADATA",
                    stage="metadata_validate",
                    episode_id=eid,
                )

        alt_raw = raw.get("alt_titles")
        if not isinstance(alt_raw, (list, tuple)) or len(alt_raw) != 3:
            raise PackagingError(
                f"Episode '{eid}' must have exactly 3 alt_titles, got {len(alt_raw) if isinstance(alt_raw, (list, tuple)) else type(alt_raw).__name__}.",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )
        alts = tuple(str(x).strip() for x in alt_raw)
        if any(not a for a in alts) or len({a.lower() for a in alts}) != 3:
            raise PackagingError(
                f"Episode '{eid}' alt_titles must contain 3 non-empty distinct titles: {alts!r}",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )

        desc = str(raw.get("description") or "").strip()
        if len(desc) < 20:
            raise PackagingError(
                f"Episode '{eid}' description is missing or too short ({len(desc)} chars).",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )
        desc_key = re.sub(r"\s+", " ", desc).lower()
        if desc_key in seen_descriptions:
            raise PackagingError(
                f"Duplicate description detected between '{seen_descriptions[desc_key]}' and '{eid}'. "
                "Every episode must have its own unique description.",
                code="DUPLICATE_DESCRIPTION",
                stage="metadata_validate",
                episode_id=eid,
            )
        seen_descriptions[desc_key] = eid

        tags_raw = raw.get("hashtags")
        if not isinstance(tags_raw, (list, tuple)) or not (5 <= len(tags_raw) <= 8):
            raise PackagingError(
                f"Episode '{eid}' must have 5-8 hashtags, got {len(tags_raw) if isinstance(tags_raw, (list, tuple)) else type(tags_raw).__name__}.",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )
        tags = tuple(str(t).strip() for t in tags_raw)
        if any(not _HASHTAG_RE.match(t) for t in tags) or len({t.lower() for t in tags}) != len(tags):
            raise PackagingError(
                f"Episode '{eid}' has invalid or duplicate hashtag(s): {tags!r}",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )

        yt = str(raw.get("youtube_url") or "").strip()
        if yt != DEFAULT_UNPUBLISHED_LABEL and not _is_valid_http_url(yt):
            raise PackagingError(
                f"Episode '{eid}' has invalid youtube_url {yt!r} (expected valid https:// URL or '{DEFAULT_UNPUBLISHED_LABEL}').",
                code="INVALID_METADATA",
                stage="metadata_validate",
                episode_id=eid,
            )

        validated.append(
            EpisodeUploadMetadata(
                episode_id=eid,
                episode_number=ep_num,
                short_title=short_title,
                filename=filename,
                main_title=main_title,
                alt_titles=(alts[0], alts[1], alts[2]),
                description=desc,
                hashtags=tags,
                youtube_url=yt,
            )
        )

    return validated


def render_metadata_txt(
    *,
    batch_header_title: str,
    batch_type: str,
    episodes: Sequence[EpisodeUploadMetadata],
) -> str:
    """Render the single combined `judul-deskripsi.txt` (UTF-8 plain text)."""
    total = len(episodes)
    if total == 1:
        jenis = "SINGLE VIDEO"
    elif batch_type == "multipart":
        jenis = "MULTIPART SERIES"
    else:
        jenis = "STANDALONE BATCH"

    lines: list[str] = [
        "=" * 50,
        f"BATCH: {batch_header_title.strip().upper()}",
        f"TOTAL VIDEO: {total}",
        f"JENIS: {jenis}",
        "=" * 50,
    ]
    pad_width = compute_sequence_padding_width(max(1, total))
    for item in episodes:
        lines.extend(
            [
                "",
                "",
                "#" * 50,
                f"VIDEO {item.episode_number:0{pad_width}d}",
                "#" * 50,
                "",
                "NAMA FILE:",
                item.filename,
                "",
                "JUDUL UTAMA:",
                item.main_title,
                "",
                "ALTERNATIF JUDUL:",
                f"1. {item.alt_titles[0]}",
                f"2. {item.alt_titles[1]}",
                f"3. {item.alt_titles[2]}",
                "",
                "DESKRIPSI:",
                item.description,
                "",
                "HASHTAG:",
                " ".join(item.hashtags),
                "",
                "YOUTUBE:",
                item.youtube_url,
            ]
        )
    lines.append("")
    return "\n".join(lines)


def _load_metadata_file(path: Path) -> dict[str, Any]:
    if not path.is_file():
        raise PackagingError(
            f"Metadata override file not found: {path}",
            code="METADATA_FILE_MISSING",
            stage="metadata_load",
        )
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise PackagingError(
            f"Failed to parse metadata override JSON {path}: {exc}",
            code="METADATA_FILE_CORRUPT",
            stage="metadata_load",
        ) from exc
    if not isinstance(data, dict):
        raise PackagingError(
            f"Metadata override JSON must be an object, got {type(data).__name__}.",
            code="INVALID_METADATA",
            stage="metadata_load",
        )
    return data


def _extract_episode_override_map(
    raw_doc: Mapping[str, Any] | None,
    episode_order: Sequence[str],
) -> dict[str, dict[str, Any]]:
    if not raw_doc:
        return {}
    eps = raw_doc.get("episodes")
    if isinstance(eps, Mapping):
        return {str(k): dict(v) for k, v in eps.items() if isinstance(v, Mapping)}
    if isinstance(eps, list):
        mapped: dict[str, dict[str, Any]] = {}
        for idx, item in enumerate(eps):
            if not isinstance(item, Mapping):
                continue
            eid = str(item.get("episode_id") or "").strip()
            if not eid and idx < len(episode_order):
                eid = episode_order[idx]
            if eid:
                mapped[eid] = dict(item)
        return mapped
    return {}


def _default_chunked_copy(src: Path, dst_tmp: Path) -> None:
    """Copy raw bytes unmodified in 1 MiB chunks with fsync (never re-encode or move)."""
    with src.open("rb") as fin, dst_tmp.open("wb") as fout:
        while True:
            buf = fin.read(1 << 20)
            if not buf:
                break
            fout.write(buf)
        fout.flush()
        os.fsync(fout.fileno())


def _cleanup_stale_tmp_files(dest_dir: Path) -> list[str]:
    removed: list[str] = []
    if not dest_dir.is_dir():
        return removed
    for child in sorted(dest_dir.iterdir()):
        if child.is_file() and child.name.startswith(".") and child.name.endswith(".tmp"):
            try:
                child.unlink()
                removed.append(child.name)
            except OSError:
                pass
    return removed


def _verify_folder_structure(
    *,
    dest_dir: Path,
    siap_root: Path,
    expected_filenames: Sequence[str],
    expected_hashes: Mapping[str, str],
    expected_txt_sha256: str,
) -> dict[str, Any]:
    """Strict structural & cryptographic audit of a packaged `SIAP_UPLOAD/<batch>/` folder."""
    errors: list[str] = []

    # Never allow a global judul-deskripsi.txt at root SIAP_UPLOAD/
    root_txt = siap_root / METADATA_TXT_FILENAME
    if root_txt.exists():
        errors.append(f"Forbidden global {METADATA_TXT_FILENAME} found at root: {root_txt}")

    if not dest_dir.is_dir():
        errors.append(f"Destination batch folder does not exist: {dest_dir}")
        return {"ok": False, "errors": errors, "mp4_count": 0, "txt_count": 0, "subfolder_count": 0}

    entries = list(dest_dir.iterdir())
    subfolders = [e.name for e in entries if e.is_dir()]
    files = [e for e in entries if e.is_file()]
    if subfolders:
        errors.append(f"Forbidden subfolder(s) inside batch upload folder: {sorted(subfolders)}")

    mp4_files = [f for f in files if f.suffix.lower() == ".mp4"]
    txt_files = [f for f in files if f.suffix.lower() == ".txt"]
    other_files = [f.name for f in files if f.suffix.lower() not in {".mp4", ".txt"}]

    if other_files:
        errors.append(f"Unexpected non-MP4/non-TXT file(s) inside batch folder: {sorted(other_files)}")

    expected_set = {fn.lower(): fn for fn in expected_filenames}
    actual_mp4_map = {f.name.lower(): f for f in mp4_files}

    missing_mp4s = [orig for low, orig in expected_set.items() if low not in actual_mp4_map]
    extra_mp4s = [f.name for low, f in actual_mp4_map.items() if low not in expected_set]
    if missing_mp4s:
        errors.append(f"Missing expected MP4 file(s): {missing_mp4s}")
    if extra_mp4s:
        errors.append(f"Unexpected extra MP4 file(s) inside batch folder: {sorted(extra_mp4s)}")

    if len(txt_files) != 1 or txt_files[0].name != METADATA_TXT_FILENAME:
        errors.append(
            f"Expected exactly 1 TXT file named '{METADATA_TXT_FILENAME}', found: {sorted(f.name for f in txt_files)}"
        )
    else:
        actual_txt_sha = sha256_file(txt_files[0]).lower()
        if actual_txt_sha != expected_txt_sha256.lower():
            errors.append(
                f"{METADATA_TXT_FILENAME} SHA-256 mismatch: actual={actual_txt_sha} != expected={expected_txt_sha256}"
            )

    verified_hashes: dict[str, str] = {}
    for fn in expected_filenames:
        f = actual_mp4_map.get(fn.lower())
        if f is None:
            continue
        actual_sha = sha256_file(f).lower()
        exp_sha = expected_hashes[fn].lower()
        verified_hashes[fn] = actual_sha
        if actual_sha != exp_sha:
            errors.append(f"Destination MP4 SHA-256 mismatch for '{fn}': actual={actual_sha} != source={exp_sha}")

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "folder_path": str(dest_dir).replace("\\", "/"),
        "mp4_count": len(mp4_files),
        "txt_count": len(txt_files),
        "subfolder_count": len(subfolders),
        "files": sorted(f.name for f in files),
        "verified_sha256": verified_hashes,
    }


def _persist_packaging_state(
    *,
    state_path: Path,
    state: dict[str, Any],
    manifest: dict[str, Any],
    manifest_path: Path,
) -> None:
    state["last_updated"] = utc_now_iso()
    atomic_write_json(state_path, state)
    manifest["packaging"] = {
        "schema_version": PACKAGING_SCHEMA_VERSION,
        "status": state["status"],
        "folder_name": state.get("folder_name"),
        "folder_path": state.get("folder_path"),
        "metadata_txt_path": state.get("metadata_txt_path"),
        "metadata_txt_sha256": state.get("metadata_txt_sha256"),
        "state_path": str(state_path).replace("\\", "/"),
        "total_episodes": state.get("total_episodes", 0),
        "mp4_packaged_count": state.get("mp4_packaged_count", 0),
        "mp4_copied_count": state.get("mp4_copied_count", 0),
        "mp4_skipped_verified_count": state.get("mp4_skipped_verified_count", 0),
        "txt_count": 1 if state.get("metadata_txt_verified") else 0,
        "all_sha256_verified": bool(state.get("all_sha256_verified")),
        "completed_at_utc": state.get("completed_at_utc"),
        "failed_episodes": [e["episode_id"] for e in (state.get("errors") or []) if e.get("episode_id")],
        "error_count": len(state.get("errors") or []),
        "last_error": (state.get("errors") or [None])[-1],
        "last_updated": state["last_updated"],
    }
    save_manifest(manifest, manifest_path)


def package_batch(
    batch_dir: str | Path,
    *,
    siap_upload_root: str | Path | None = None,
    metadata_path: str | Path | None = None,
    metadata_overrides: Mapping[str, Any] | None = None,
    batch_title: str | None = None,
    verify_ffprobe: bool = False,
    overwrite_metadata_txt: bool = False,
    migrate_unnumbered_copies: bool = False,
    copy_fn: CopyFn | None = None,
    raise_on_error: bool = True,
) -> dict[str, Any]:
    """Package a fully `QA_PASSED` batch into `SIAP_UPLOAD/<Batch Folder>/`.

    Creates exactly ONE folder containing all sequentially numbered episode MP4 copies
    (``[SEQUENCE]_[EPISODE TITLE].mp4``) and ONE ``judul-deskripsi.txt``.
    Never modifies, moves, deletes, or re-encodes source MP4 files.

    When ``migrate_unnumbered_copies=True``, pre-existing unnumbered MP4 copies inside
    the destination ``SIAP_UPLOAD/<Batch Folder>/`` whose name matches an episode's
    unnumbered title AND whose SHA-256 matches either the verified source MP4 or this
    batch's own previous ``packaging_state.json`` are retired ONLY AFTER every new
    numbered MP4 copy is written and SHA-256-verified. Source MP4s are never touched.
    """
    bdir = Path(batch_dir).resolve()
    manifest, mf_path = load_manifest(bdir)
    batch_id = str(manifest["batch_id"])
    batch_type = str(manifest.get("batch_type") or "standalone")
    episode_order: list[str] = resolve_canonical_episode_order(manifest)
    episodes_map: Mapping[str, Any] = manifest.get("episodes") or {}
    total = len(episode_order)

    siap_root = resolve_siap_upload_root(manifest, siap_upload_root)
    state_path = (bdir / "reports" / "packaging_state.json").resolve()
    prev_state: dict[str, Any] = {}
    if state_path.is_file():
        try:
            prev_state = json.loads(state_path.read_text(encoding="utf-8"))
        except Exception:
            prev_state = {}

    state: dict[str, Any] = {
        "schema_version": PACKAGING_SCHEMA_VERSION,
        "batch_id": batch_id,
        "batch_type": batch_type,
        "series_id": manifest.get("series_id"),
        "series_title": manifest.get("series_title"),
        "siap_upload_root": str(siap_root).replace("\\", "/"),
        "status": "IN_PROGRESS",
        "total_episodes": total,
        "folder_name": prev_state.get("folder_name"),
        "folder_path": prev_state.get("folder_path"),
        "metadata_txt_path": prev_state.get("metadata_txt_path"),
        "metadata_txt_sha256": prev_state.get("metadata_txt_sha256"),
        "metadata_txt_action": None,
        "metadata_txt_verified": False,
        "mp4_packaged_count": 0,
        "mp4_copied_count": 0,
        "mp4_skipped_verified_count": 0,
        "stale_tmp_cleaned": [],
        "all_sha256_verified": False,
        "episodes": [],
        "verification": None,
        "errors": [],
        "started_at_utc": prev_state.get("started_at_utc") or utc_now_iso(),
        "completed_at_utc": None,
        "last_updated": utc_now_iso(),
    }

    def _fail(exc: PackagingError) -> dict[str, Any]:
        err_rec = {
            "timestamp_utc": utc_now_iso(),
            "code": exc.code,
            "stage": exc.stage,
            "episode_id": exc.episode_id,
            "message": str(exc),
        }
        state["errors"].append(err_rec)
        state["status"] = "FAILED"
        state["all_sha256_verified"] = False
        state["completed_at_utc"] = None
        _persist_packaging_state(state_path=state_path, state=state, manifest=manifest, manifest_path=mf_path)
        if raise_on_error:
            raise exc
        return dict(state)

    # 1. Hard QA gate — ALL episodes MUST be QA_PASSED before any packaging begins!
    if total == 0:
        return _fail(PackagingError("Batch contains 0 episodes in episode_order.", code="EMPTY_BATCH", stage="qa_gate"))

    not_passed: list[str] = []
    for eid in episode_order:
        ep = episodes_map.get(eid)
        if not ep:
            not_passed.append(f"{eid} (missing record)")
            continue
        pst = ep.get("production_status")
        qst = ep.get("qa_status")
        if pst != "QA_PASSED" or qst != "PASSED":
            not_passed.append(f"{eid} (production_status={pst}, qa_status={qst})")
    if not_passed:
        return _fail(
            PackagingError(
                "QA GATE BLOCKED: Cannot package batch until ALL episodes are QA_PASSED. "
                f"Blocking episode(s): {'; '.join(not_passed)}",
                code="QA_GATE_BLOCKED",
                stage="qa_gate",
            )
        )

    # 2. Load optional metadata overrides (explicit dict > explicit file > planning/upload_metadata.json > manifest)
    try:
        meta_doc: dict[str, Any] = {}
        default_meta_file = bdir / "planning" / "upload_metadata.json"
        if isinstance(manifest.get("upload_metadata"), Mapping):
            meta_doc.update(dict(manifest["upload_metadata"]))
        if default_meta_file.is_file():
            meta_doc.update(_load_metadata_file(default_meta_file))
        if metadata_path is not None:
            meta_doc.update(_load_metadata_file(Path(metadata_path).resolve()))
        if metadata_overrides is not None:
            meta_doc.update(dict(metadata_overrides))

        ep_override_map = _extract_episode_override_map(meta_doc, episode_order)

        raw_meta_items: list[dict[str, Any]] = []
        for idx, eid in enumerate(episode_order, start=1):
            ep_entry = episodes_map[eid]
            raw_meta_items.append(
                _auto_build_episode_metadata(
                    manifest=manifest,
                    ep_entry=ep_entry,
                    episode_number=idx,
                    total_episodes=total,
                    override=ep_override_map.get(eid),
                )
            )

        validated_meta = validate_batch_metadata(
            raw_meta_items,
            batch_type=batch_type,
            total_episodes=total,
            series_title=str(meta_doc.get("series_title") or manifest.get("series_title") or ""),
        )

        eff_batch_title = str(
            batch_title
            or meta_doc.get("batch_title")
            or meta_doc.get("series_title")
            or manifest.get("batch_title")
            or ""
        ).strip()
        eff_series_title = str(meta_doc.get("series_title") or manifest.get("series_title") or "").strip()
        single_title = validated_meta[0].short_title if total == 1 else ""

        folder_name = compute_batch_folder_name(
            batch_type=batch_type,
            total_episodes=total,
            series_title=eff_series_title,
            batch_title=eff_batch_title,
            batch_id=batch_id,
            single_video_title=single_title,
        )
        header_title = (
            eff_batch_title
            or (single_title if total == 1 else eff_series_title)
            or _humanize_batch_id(batch_id)
        )
        metadata_txt_content = render_metadata_txt(
            batch_header_title=header_title,
            batch_type=batch_type,
            episodes=validated_meta,
        )
        expected_txt_sha = _sha256_bytes(metadata_txt_content.encode("utf-8"))
    except PackagingError as exc:
        return _fail(exc)
    except Exception as exc:
        return _fail(PackagingError(f"Unexpected metadata error: {exc}", code="INVALID_METADATA", stage="metadata_prepare"))

    dest_dir = (siap_root / folder_name).resolve()
    # Guard against path traversal outside siap_root
    try:
        dest_dir.relative_to(siap_root)
    except ValueError:
        return _fail(
            PackagingError(
                f"Resolved destination folder escapes SIAP_UPLOAD root: {dest_dir}",
                code="INVALID_DESTINATION",
                stage="naming",
            )
        )
    if dest_dir == siap_root:
        return _fail(
            PackagingError("Destination batch folder must be a direct child of SIAP_UPLOAD, not root itself.", code="INVALID_DESTINATION", stage="naming")
        )

    dest_txt_path = dest_dir / METADATA_TXT_FILENAME
    state["folder_name"] = folder_name
    state["folder_path"] = str(dest_dir).replace("\\", "/")
    state["metadata_txt_path"] = str(dest_txt_path).replace("\\", "/")

    # Check destination folder pre-existing anomalies before copying
    if dest_dir.exists() and not dest_dir.is_dir():
        return _fail(
            PackagingError(
                f"Destination path exists and is a file, not a directory: {dest_dir}",
                code="DESTINATION_CONFLICT",
                stage="prepare_dir",
            )
        )

    dest_dir.mkdir(parents=True, exist_ok=True)
    state["stale_tmp_cleaned"] = _cleanup_stale_tmp_files(dest_dir)

    expected_fn_low = {m.filename.lower() for m in validated_meta}
    existing_subdirs = [c.name for c in sorted(dest_dir.iterdir()) if c.is_dir()]
    if existing_subdirs:
        return _fail(
            PackagingError(
                f"Destination folder contains unexpected subfolder(s): {existing_subdirs}. "
                "Refusing to mix/delete existing content.",
                code="UNEXPECTED_SUBFOLDER",
                stage="prepare_dir",
            )
        )
    legacy_unnumbered_candidates: list[Path] = []
    if migrate_unnumbered_copies:
        expected_unnumbered_low = {
            f"{sanitize_windows_name(strip_leading_sequence_prefix(m.filename[:-4])).lower()}.mp4"
            for m in validated_meta
        } | {f"{sanitize_windows_name(m.short_title).lower()}.mp4" for m in validated_meta}
        known_batch_hashes: set[str] = set()
        for prev_ep in prev_state.get("episodes") or []:
            if isinstance(prev_ep, Mapping):
                for hk in ("destination_sha256", "source_sha256"):
                    hv = str(prev_ep.get(hk) or "").strip().lower()
                    if hv:
                        known_batch_hashes.add(hv)
        for eid in episode_order:
            ep_sha = str((episodes_map.get(eid) or {}).get("mp4_sha256") or "").strip().lower()
            if ep_sha:
                known_batch_hashes.add(ep_sha)
        for child in sorted(dest_dir.iterdir()):
            if not child.is_file():
                continue
            low = child.name.lower()
            if low in expected_fn_low or child.name == METADATA_TXT_FILENAME:
                continue
            if low in expected_unnumbered_low:
                child_sha = sha256_file(child).lower()
                if child_sha in known_batch_hashes:
                    legacy_unnumbered_candidates.append(child)

    legacy_low = {p.name.lower() for p in legacy_unnumbered_candidates}
    existing_foreign_files = [
        c.name
        for c in sorted(dest_dir.iterdir())
        if c.is_file()
        and c.name.lower() not in expected_fn_low
        and c.name.lower() not in legacy_low
        and c.name != METADATA_TXT_FILENAME
    ]
    if existing_foreign_files:
        return _fail(
            PackagingError(
                f"Destination folder '{dest_dir}' already contains unrelated/conflicting file(s): {existing_foreign_files}.",
                code="DESTINATION_CONFLICT",
                stage="prepare_dir",
            )
        )
    state["migrated_legacy_unnumbered_files"] = []

    _persist_packaging_state(state_path=state_path, state=state, manifest=manifest, manifest_path=mf_path)

    # 3. Copy + verify SHA-256 for every episode sequentially in episode_order (resume-safe)
    do_copy = copy_fn or _default_chunked_copy
    expected_hashes: dict[str, str] = {}
    ep_records: list[dict[str, Any]] = []
    copied_count = 0
    skipped_count = 0
    first_failure: PackagingError | None = None

    for meta in validated_meta:
        eid = meta.episode_id
        ep_entry = episodes_map[eid]
        dest_mp4 = dest_dir / meta.filename
        rec: dict[str, Any] = {
            "episode_number": meta.episode_number,
            "episode_id": eid,
            "short_title": meta.short_title,
            "filename": meta.filename,
            "destination_path": str(dest_mp4).replace("\\", "/"),
            "status": "PENDING",
            "action": None,
            "source_path": None,
            "source_resolution_mode": None,
            "size_bytes": None,
            "source_sha256": None,
            "destination_sha256": None,
            "sha256_match": False,
            "youtube_url": meta.youtube_url,
            "error": None,
        }
        try:
            src_info = resolve_and_verify_source_mp4(ep_entry, verify_ffprobe=verify_ffprobe)
            src_path: Path = src_info["resolved_path"]
            src_sha: str = src_info["sha256"]
            src_size: int = src_info["size_bytes"]
            rec["source_path"] = src_info["resolved_path_str"]
            rec["source_resolution_mode"] = src_info["resolution_mode"]
            rec["size_bytes"] = src_size
            rec["source_sha256"] = src_sha
            expected_hashes[meta.filename] = src_sha

            if dest_mp4.exists():
                if not dest_mp4.is_file():
                    raise PackagingError(
                        f"Destination MP4 path exists but is not a file: {dest_mp4}",
                        code="DESTINATION_CONFLICT",
                        stage="copy_check",
                        episode_id=eid,
                    )
                dst_size = dest_mp4.stat().st_size
                dst_sha = sha256_file(dest_mp4).lower()
                if dst_size == src_size and dst_sha == src_sha:
                    rec["destination_sha256"] = dst_sha
                    rec["sha256_match"] = True
                    rec["action"] = "skipped_already_verified"
                    rec["status"] = "VERIFIED"
                    skipped_count += 1
                else:
                    raise PackagingError(
                        f"Destination file already exists with different content for '{eid}': {dest_mp4} "
                        f"(dest_sha256={dst_sha}, source_sha256={src_sha}). Refusing to overwrite unverified file.",
                        code="DESTINATION_CONFLICT",
                        stage="copy_check",
                        episode_id=eid,
                    )
            else:
                tmp_mp4 = dest_dir / f".{meta.filename}.part.{os.getpid()}.tmp"
                try:
                    do_copy(src_path, tmp_mp4)
                    if not tmp_mp4.is_file():
                        raise PackagingError(
                            f"Copy operation did not produce temporary file for '{eid}': {tmp_mp4}",
                            code="COPY_FAILED",
                            stage="copy",
                            episode_id=eid,
                        )
                    tmp_sha = sha256_file(tmp_mp4).lower()
                    tmp_size = tmp_mp4.stat().st_size
                    if tmp_size != src_size or tmp_sha != src_sha:
                        raise PackagingError(
                            f"SHA-256 mismatch after copying '{eid}': copied={tmp_sha} ({tmp_size} B) "
                            f"!= source={src_sha} ({src_size} B).",
                            code="COPY_SHA256_MISMATCH",
                            stage="verify_copy",
                            episode_id=eid,
                        )
                    try:
                        shutil.copystat(src_path, tmp_mp4)
                    except OSError:
                        pass
                    os.replace(tmp_mp4, dest_mp4)
                except PackagingError:
                    tmp_mp4.unlink(missing_ok=True)
                    raise
                except Exception as exc:
                    tmp_mp4.unlink(missing_ok=True)
                    raise PackagingError(
                        f"Failed to copy MP4 for '{eid}' ({src_path} -> {dest_mp4}): {exc}",
                        code="COPY_FAILED",
                        stage="copy",
                        episode_id=eid,
                    ) from exc

                final_sha = sha256_file(dest_mp4).lower()
                if final_sha != src_sha:
                    raise PackagingError(
                        f"Post-replace SHA-256 verification failed for '{eid}': dest={final_sha} != source={src_sha}",
                        code="COPY_SHA256_MISMATCH",
                        stage="verify_copy",
                        episode_id=eid,
                    )
                rec["destination_sha256"] = final_sha
                rec["sha256_match"] = True
                rec["action"] = "copied_and_verified"
                rec["status"] = "VERIFIED"
                copied_count += 1

        except PackagingError as exc:
            rec["status"] = "FAILED"
            rec["error"] = {"code": exc.code, "stage": exc.stage, "message": str(exc)}
            state["errors"].append(
                {
                    "timestamp_utc": utc_now_iso(),
                    "code": exc.code,
                    "stage": exc.stage,
                    "episode_id": eid,
                    "message": str(exc),
                }
            )
            if first_failure is None:
                first_failure = exc
        ep_records.append(rec)
        state["episodes"] = list(ep_records)
        state["mp4_copied_count"] = copied_count
        state["mp4_skipped_verified_count"] = skipped_count
        state["mp4_packaged_count"] = copied_count + skipped_count
        _persist_packaging_state(state_path=state_path, state=state, manifest=manifest, manifest_path=mf_path)
        if first_failure is not None:
            # Stop right away on copy/integrity error so state captures exact interruption point
            # while leaving already-verified earlier MP4s intact for resume!
            state["status"] = "FAILED"
            state["all_sha256_verified"] = False
            _persist_packaging_state(state_path=state_path, state=state, manifest=manifest, manifest_path=mf_path)
            if raise_on_error:
                raise first_failure
            return dict(state)

    # 3b. Retire verified legacy unnumbered copies inside SIAP_UPLOAD/<batch>/ ONLY after all numbered copies are SHA-256 verified
    retired_legacy: list[str] = []
    for old_copy in legacy_unnumbered_candidates:
        if old_copy.is_file() and old_copy.name.lower() not in expected_fn_low:
            old_copy.unlink()
            retired_legacy.append(old_copy.name)
    state["migrated_legacy_unnumbered_files"] = retired_legacy

    # 4. Write the SINGLE combined `judul-deskripsi.txt` (resume-safe, conflict-checked)
    try:
        prev_txt_sha = str(prev_state.get("metadata_txt_sha256") or "").lower() or None
        if dest_txt_path.exists():
            cur_txt_sha = sha256_file(dest_txt_path).lower()
            if cur_txt_sha == expected_txt_sha.lower():
                state["metadata_txt_action"] = "skipped_already_verified"
            elif overwrite_metadata_txt or (prev_txt_sha is not None and cur_txt_sha == prev_txt_sha):
                _atomic_write_text_utf8(dest_txt_path, metadata_txt_content)
                state["metadata_txt_action"] = "updated"
            else:
                raise PackagingError(
                    f"Existing {METADATA_TXT_FILENAME} at {dest_txt_path} differs from generated metadata "
                    "and does not match previous packaging state. Refusing to overwrite without verification "
                    "(pass overwrite_metadata_txt=True / --update-metadata-txt if intentional).",
                    code="DESTINATION_METADATA_CONFLICT",
                    stage="write_metadata",
                )
        else:
            _atomic_write_text_utf8(dest_txt_path, metadata_txt_content)
            state["metadata_txt_action"] = "created"

        written_txt_sha = sha256_file(dest_txt_path).lower()
        if written_txt_sha != expected_txt_sha.lower():
            raise PackagingError(
                f"{METADATA_TXT_FILENAME} verification failed after write: {written_txt_sha} != {expected_txt_sha}",
                code="METADATA_SHA256_MISMATCH",
                stage="verify_metadata",
            )
        state["metadata_txt_sha256"] = written_txt_sha
        state["metadata_txt_verified"] = True
    except PackagingError as exc:
        return _fail(exc)

    # 5. Final end-to-end structure & SHA-256 verification
    ver = _verify_folder_structure(
        dest_dir=dest_dir,
        siap_root=siap_root,
        expected_filenames=[m.filename for m in validated_meta],
        expected_hashes=expected_hashes,
        expected_txt_sha256=expected_txt_sha,
    )
    state["verification"] = ver
    if not ver["ok"]:
        return _fail(
            PackagingError(
                "Final SIAP_UPLOAD folder verification failed: " + "; ".join(ver["errors"]),
                code="FINAL_VERIFICATION_FAILED",
                stage="final_verify",
            )
        )

    state["status"] = "COMPLETED"
    state["all_sha256_verified"] = True
    state["completed_at_utc"] = utc_now_iso()
    _persist_packaging_state(state_path=state_path, state=state, manifest=manifest, manifest_path=mf_path)
    return dict(state)


def verify_packaged_batch(
    batch_dir: str | Path,
    *,
    siap_upload_root: str | Path | None = None,
    verify_ffprobe: bool = False,
) -> dict[str, Any]:
    """Re-verify an already packaged batch in `SIAP_UPLOAD/` against its source MP4 SHA-256 hashes."""
    bdir = Path(batch_dir).resolve()
    manifest, _ = load_manifest(bdir)
    state_path = bdir / "reports" / "packaging_state.json"
    if not state_path.is_file():
        return {
            "ok": False,
            "batch_id": manifest["batch_id"],
            "errors": [f"Packaging state file not found: {state_path}"],
        }
    state = json.loads(state_path.read_text(encoding="utf-8"))
    if state.get("status") != "COMPLETED":
        return {
            "ok": False,
            "batch_id": manifest["batch_id"],
            "status": state.get("status"),
            "errors": [f"Packaging status is {state.get('status')!r}, expected 'COMPLETED'."],
        }

    siap_root = resolve_siap_upload_root(manifest, siap_upload_root or state.get("siap_upload_root"))
    dest_dir = Path(str(state["folder_path"])).resolve()
    ep_recs = state.get("episodes") or []
    expected_filenames: list[str] = []
    expected_hashes: dict[str, str] = {}
    errors: list[str] = []

    episodes_map = manifest.get("episodes") or {}
    for rec in ep_recs:
        eid = rec["episode_id"]
        fn = rec["filename"]
        expected_filenames.append(fn)
        try:
            src_info = resolve_and_verify_source_mp4(episodes_map[eid], verify_ffprobe=verify_ffprobe)
            expected_hashes[fn] = src_info["sha256"]
        except PackagingError as exc:
            errors.append(str(exc))
            expected_hashes[fn] = str(rec.get("source_sha256") or "")

    ver = _verify_folder_structure(
        dest_dir=dest_dir,
        siap_root=siap_root,
        expected_filenames=expected_filenames,
        expected_hashes=expected_hashes,
        expected_txt_sha256=str(state.get("metadata_txt_sha256") or ""),
    )
    all_errors = errors + list(ver["errors"])

    # Also verify sequential MP4 filename prefix rule & judul-deskripsi.txt VIDEO NN blocks in order
    pad_width = compute_sequence_padding_width(max(1, len(expected_filenames)))
    for idx, fn in enumerate(expected_filenames, start=1):
        exp_pref = f"{idx:0{pad_width}d}_"
        if not fn.startswith(exp_pref):
            all_errors.append(
                f"Filename at sequence #{idx} lacks expected sequential prefix '{exp_pref}': {fn}"
            )

    txt_path = dest_dir / METADATA_TXT_FILENAME
    if txt_path.is_file():
        txt = txt_path.read_text(encoding="utf-8")
        found_blocks = [int(x) for x in re.findall(r"^VIDEO\s+(\d{2,})$", txt, flags=re.MULTILINE)]
        expected_blocks = list(range(1, len(expected_filenames) + 1))
        if found_blocks != expected_blocks:
            all_errors.append(
                f"{METADATA_TXT_FILENAME} video block ordering mismatch: found={found_blocks}, expected={expected_blocks}"
            )
        for fn in expected_filenames:
            if f"NAMA FILE:\n{fn}\n" not in txt.replace("\r\n", "\n"):
                all_errors.append(f"{METADATA_TXT_FILENAME} missing exact NAMA FILE entry: {fn}")

    return {
        "ok": len(all_errors) == 0,
        "batch_id": manifest["batch_id"],
        "folder_name": state.get("folder_name"),
        "folder_path": str(dest_dir).replace("\\", "/"),
        "mp4_count": ver["mp4_count"],
        "txt_count": ver["txt_count"],
        "subfolder_count": ver["subfolder_count"],
        "files": ver.get("files", []),
        "verified_sha256": ver.get("verified_sha256", {}),
        "errors": all_errors,
    }


def package_single_episode(
    episode_config_path: str | Path,
    *,
    siap_upload_root: str | Path = DEFAULT_SIAP_UPLOAD_ROOT,
    metadata_override: Mapping[str, Any] | None = None,
    verify_ffprobe: bool = False,
    overwrite_metadata_txt: bool = False,
    copy_fn: CopyFn | None = None,
) -> dict[str, Any]:
    """Package ONE standalone QA-passed episode outside a multi-episode batch queue.

    Produces:
      ``SIAP_UPLOAD/<Judul Video>/<Judul Video>.mp4``
      ``SIAP_UPLOAD/<Judul Video>/judul-deskripsi.txt``
    """
    cfg_p = Path(episode_config_path).resolve()
    ep = EpisodeConfig.load(cfg_p)
    qa_rep = _load_qa_report_if_exists(ep.qa_report_path)
    if qa_rep is None or qa_rep.get("passed") is not True:
        raise PackagingError(
            f"Cannot package single episode '{ep.episode_id}': QA report missing or not passed ({ep.qa_report_path}).",
            code="QA_GATE_BLOCKED",
            stage="qa_gate",
            episode_id=ep.episode_id,
        )

    ep_entry = {
        "episode_id": ep.episode_id,
        "part_number": 1,
        "total_parts": 1,
        "title": ep.title,
        "episode_directory": ep.episode_directory,
        "episode_config_path": str(cfg_p).replace("\\", "/"),
        "output_path": ep.output_mp4_path,
        "qa_report_path": ep.qa_report_path,
        "production_status": "QA_PASSED",
        "qa_status": "PASSED",
        "mp4_sha256": qa_rep.get("mp4_sha256"),
        "video_specs": {"size_bytes": qa_rep.get("size_bytes")} if qa_rep.get("size_bytes") is not None else None,
    }
    synthetic_manifest = {
        "batch_id": ep.batch_id or ep.episode_id,
        "batch_type": "standalone",
        "series_id": None,
        "series_title": ep.title,
        "niche": ep.niche,
        "story_type": ep.story_type,
        "total_episodes": 1,
        "episode_order": [ep.episode_id],
        "episodes": {ep.episode_id: ep_entry},
    }

    raw_meta = _auto_build_episode_metadata(
        manifest=synthetic_manifest,
        ep_entry=ep_entry,
        episode_number=1,
        total_episodes=1,
        override=metadata_override,
    )
    validated = validate_batch_metadata([raw_meta], batch_type="standalone", total_episodes=1)[0]
    folder_name = compute_batch_folder_name(
        batch_type="standalone",
        total_episodes=1,
        single_video_title=validated.short_title,
        batch_id=ep.episode_id,
    )
    siap_root = Path(siap_upload_root).resolve()
    dest_dir = (siap_root / folder_name).resolve()
    try:
        dest_dir.relative_to(siap_root)
    except ValueError as exc:
        raise PackagingError(
            f"Resolved destination folder escapes SIAP_UPLOAD root: {dest_dir}",
            code="INVALID_DESTINATION",
            stage="naming",
            episode_id=ep.episode_id,
        ) from exc
    if dest_dir == siap_root:
        raise PackagingError(
            "Destination folder must be a direct child of SIAP_UPLOAD, not root itself.",
            code="INVALID_DESTINATION",
            stage="naming",
            episode_id=ep.episode_id,
        )
    dest_dir.mkdir(parents=True, exist_ok=True)
    _cleanup_stale_tmp_files(dest_dir)

    existing_subdirs = [c.name for c in sorted(dest_dir.iterdir()) if c.is_dir()]
    if existing_subdirs:
        raise PackagingError(
            f"Destination folder contains unexpected subfolder(s): {existing_subdirs}.",
            code="UNEXPECTED_SUBFOLDER",
            stage="prepare_dir",
            episode_id=ep.episode_id,
        )
    existing_foreign = [
        c.name
        for c in sorted(dest_dir.iterdir())
        if c.is_file() and c.name.lower() != validated.filename.lower() and c.name != METADATA_TXT_FILENAME
    ]
    if existing_foreign:
        raise PackagingError(
            f"Destination folder '{dest_dir}' already contains unrelated file(s): {existing_foreign}.",
            code="DESTINATION_CONFLICT",
            stage="prepare_dir",
            episode_id=ep.episode_id,
        )

    state_path = Path(ep.qa_directory).resolve() / "packaging_state.json"
    prev_state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.is_file() else {}

    src_info = resolve_and_verify_source_mp4(ep_entry, verify_ffprobe=verify_ffprobe)
    dest_mp4 = dest_dir / validated.filename
    do_copy = copy_fn or _default_chunked_copy

    if dest_mp4.exists():
        dst_sha = sha256_file(dest_mp4).lower()
        if dst_sha != src_info["sha256"] or dest_mp4.stat().st_size != src_info["size_bytes"]:
            raise PackagingError(
                f"Destination conflict for '{ep.episode_id}': {dest_mp4} already exists with different SHA-256.",
                code="DESTINATION_CONFLICT",
                stage="copy_check",
                episode_id=ep.episode_id,
            )
        action = "skipped_already_verified"
    else:
        tmp_mp4 = dest_dir / f".{validated.filename}.part.{os.getpid()}.tmp"
        try:
            do_copy(src_info["resolved_path"], tmp_mp4)
            tmp_sha = sha256_file(tmp_mp4).lower()
            if tmp_sha != src_info["sha256"] or tmp_mp4.stat().st_size != src_info["size_bytes"]:
                raise PackagingError(
                    f"SHA-256 mismatch after copying '{ep.episode_id}': {tmp_sha} != {src_info['sha256']}",
                    code="COPY_SHA256_MISMATCH",
                    stage="verify_copy",
                    episode_id=ep.episode_id,
                )
            try:
                shutil.copystat(src_info["resolved_path"], tmp_mp4)
            except OSError:
                pass
            os.replace(tmp_mp4, dest_mp4)
        except Exception:
            tmp_mp4.unlink(missing_ok=True)
            raise
        action = "copied_and_verified"

    txt_content = render_metadata_txt(
        batch_header_title=validated.short_title,
        batch_type="standalone",
        episodes=[validated],
    )
    exp_txt_sha = _sha256_bytes(txt_content.encode("utf-8"))
    dest_txt = dest_dir / METADATA_TXT_FILENAME
    if dest_txt.exists():
        cur_txt_sha = sha256_file(dest_txt).lower()
        prev_txt_sha = str(prev_state.get("metadata_txt_sha256") or "").lower() or None
        if cur_txt_sha != exp_txt_sha:
            if overwrite_metadata_txt or (prev_txt_sha is not None and cur_txt_sha == prev_txt_sha):
                _atomic_write_text_utf8(dest_txt, txt_content)
            else:
                raise PackagingError(
                    f"Existing {METADATA_TXT_FILENAME} at {dest_txt} differs from generated metadata.",
                    code="DESTINATION_METADATA_CONFLICT",
                    stage="write_metadata",
                    episode_id=ep.episode_id,
                )
    else:
        _atomic_write_text_utf8(dest_txt, txt_content)

    ver = _verify_folder_structure(
        dest_dir=dest_dir,
        siap_root=siap_root,
        expected_filenames=[validated.filename],
        expected_hashes={validated.filename: src_info["sha256"]},
        expected_txt_sha256=exp_txt_sha,
    )
    if not ver["ok"]:
        raise PackagingError(
            "Single-episode SIAP_UPLOAD verification failed: " + "; ".join(ver["errors"]),
            code="FINAL_VERIFICATION_FAILED",
            stage="final_verify",
            episode_id=ep.episode_id,
        )

    result = {
        "schema_version": PACKAGING_SCHEMA_VERSION,
        "status": "COMPLETED",
        "episode_id": ep.episode_id,
        "folder_name": folder_name,
        "folder_path": str(dest_dir).replace("\\", "/"),
        "filename": validated.filename,
        "destination_mp4_path": str(dest_mp4).replace("\\", "/"),
        "metadata_txt_path": str(dest_txt).replace("\\", "/"),
        "metadata_txt_sha256": exp_txt_sha,
        "source_path": src_info["resolved_path_str"],
        "source_sha256": src_info["sha256"],
        "destination_sha256": src_info["sha256"],
        "all_sha256_verified": True,
        "action": action,
        "verification": ver,
        "completed_at_utc": utc_now_iso(),
    }
    atomic_write_json(state_path, result)
    return result
