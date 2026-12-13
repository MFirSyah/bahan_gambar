"""Local-only audio probing, SHA-256 hashing, non-destructive copy, and archive extraction.

Strictly ZERO network access and ZERO external AI/embedding calls.
"""
from __future__ import annotations

import difflib
import hashlib
import json
import os
import re
import shutil
import subprocess
import wave
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .models import SUPPORTED_AUDIO_EXTENSIONS, AudioLibraryError


@dataclass(frozen=True)
class AudioTechInfo:
    file_format: str
    file_size_bytes: int
    duration_seconds: float
    sample_rate: int
    channels: int
    codec: str | None
    bit_rate: int | None
    sha256: str


def compute_sha256(path: Path, chunk_size: int = 1 << 20) -> str:
    """Stream SHA-256 digest of a local file without loading whole file into RAM."""
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(chunk_size)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def lossless_copy_verify(src: Path, dst: Path) -> str:
    """Copy a local file with metadata preserved and verify SHA-256 before returning.

    Never mutates or deletes `src`.
    """
    if not src.exists() or not src.is_file():
        raise AudioLibraryError(f"Source file does not exist: {src}")
    src_sha = compute_sha256(src)
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_name(f".{dst.name}.{os.getpid()}.copytmp")
    shutil.copy2(src, tmp)
    tmp_sha = compute_sha256(tmp)
    if tmp_sha != src_sha:
        try:
            tmp.unlink()
        except OSError:
            pass
        raise AudioLibraryError(
            f"SHA-256 verification failed while copying {src} -> {dst}: {src_sha} != {tmp_sha}"
        )
    os.replace(tmp, dst)
    return src_sha


def lossless_move_verify(src: Path, dst: Path) -> str:
    """Move a managed internal library file via pre-hash -> copy2 -> post-hash -> unlink src."""
    src_resolved = src.resolve()
    dst_resolved = dst.resolve()
    if src_resolved == dst_resolved:
        return compute_sha256(src)
    sha = lossless_copy_verify(src, dst)
    dst_sha = compute_sha256(dst)
    if dst_sha != sha:
        raise AudioLibraryError(f"Post-move SHA-256 verification failed for {dst}")
    src.unlink()
    return sha


def _probe_wav_stdlib(path: Path) -> tuple[float, int, int, str, int | None] | None:
    try:
        with wave.open(str(path), "rb") as wf:
            rate = int(wf.getframerate())
            channels = int(wf.getnchannels())
            frames = int(wf.getnframes())
            sampwidth = int(wf.getsampwidth())
            duration = round(frames / rate, 4) if rate > 0 else 0.0
            codec = f"pcm_s{sampwidth * 8}le" if sampwidth in (2, 3, 4) else "pcm_u8"
            bit_rate = rate * channels * sampwidth * 8 if rate > 0 else None
            return duration, rate, channels, codec, bit_rate
    except (wave.Error, EOFError, OSError):
        return None


def _probe_ffprobe(path: Path) -> tuple[float, int, int, str | None, int | None] | None:
    ffprobe_bin = shutil.which("ffprobe")
    if not ffprobe_bin:
        return None
    try:
        proc = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "error",
                "-select_streams",
                "a:0",
                "-show_entries",
                "stream=codec_name,sample_rate,channels,bit_rate,duration:format=duration,bit_rate,format_name",
                "-of",
                "json",
                str(path),
            ],
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return None
        payload = json.loads(proc.stdout)
        streams = payload.get("streams") or []
        fmt = payload.get("format") or {}
        st = streams[0] if streams else {}
        dur_raw = st.get("duration") or fmt.get("duration") or 0.0
        duration = round(float(dur_raw), 4)
        sample_rate = int(st.get("sample_rate") or 0)
        channels = int(st.get("channels") or 0)
        codec = st.get("codec_name")
        br_raw = st.get("bit_rate") or fmt.get("bit_rate")
        bit_rate = int(br_raw) if br_raw is not None and str(br_raw).isdigit() else None
        return duration, sample_rate, channels, codec, bit_rate
    except (subprocess.SubprocessError, ValueError, KeyError, json.JSONDecodeError, OSError):
        return None


def probe_local_audio(path: Path) -> AudioTechInfo:
    """Read technical metadata and SHA-256 of a local audio file without mutating it."""
    if not path.exists() or not path.is_file():
        raise AudioLibraryError(f"Audio file not found: {path}")
    ext = path.suffix.lower()
    if ext not in SUPPORTED_AUDIO_EXTENSIONS:
        raise AudioLibraryError(
            f"Unsupported audio format {ext!r} for {path.name}. "
            f"Supported: {', '.join(sorted(SUPPORTED_AUDIO_EXTENSIONS))}."
        )
    size = path.stat().st_size
    if size <= 0:
        raise AudioLibraryError(f"Audio file is empty (0 bytes): {path}")

    sha = compute_sha256(path)
    file_format = ext.lstrip(".")

    probed = _probe_ffprobe(path)
    if probed is None and ext == ".wav":
        probed = _probe_wav_stdlib(path)

    if probed is None:
        raise AudioLibraryError(
            f"Could not read valid audio stream metadata from {path.name}. "
            "File may be corrupted or ffprobe is unavailable for this format."
        )

    duration, sample_rate, channels, codec, bit_rate = probed
    if duration < 0 or sample_rate <= 0 or channels <= 0:
        raise AudioLibraryError(
            f"Invalid audio stream values for {path.name}: "
            f"duration={duration}, sample_rate={sample_rate}, channels={channels}."
        )

    return AudioTechInfo(
        file_format=file_format,
        file_size_bytes=size,
        duration_seconds=duration,
        sample_rate=sample_rate,
        channels=channels,
        codec=codec,
        bit_rate=bit_rate,
        sha256=sha,
    )


def _normalize_name(text: str) -> str:
    base = Path(text).stem.lower()
    base = re.sub(r"[^a-z0-9]+", " ", base)
    return re.sub(r"\s+", " ", base).strip()


def find_possible_duplicates(
    candidate_title: str,
    candidate_filename: str,
    candidate_duration: float,
    candidate_sha256: str,
    existing_assets: list[dict[str, Any]],
    duration_tolerance_s: float = 0.35,
    name_similarity_threshold: float = 0.78,
) -> list[dict[str, Any]]:
    """Heuristic metadata-only near-duplicate check (no external AI/embeddings).

    Flags assets with DIFFERENT SHA-256 that share close duration AND similar
    title/filename, so the user can review manually without deleting either file.
    """
    cand_name = _normalize_name(candidate_filename)
    cand_title = _normalize_name(candidate_title)
    matches: list[dict[str, Any]] = []

    for asset in existing_assets:
        if asset.get("sha256") == candidate_sha256:
            continue
        other_dur = float(asset.get("duration_seconds") or 0.0)
        dur_diff = abs(candidate_duration - other_dur)
        if dur_diff > duration_tolerance_s:
            continue

        other_name = _normalize_name(asset.get("original_filename") or asset.get("filename") or "")
        other_title = _normalize_name(asset.get("title") or "")
        sim_name = difflib.SequenceMatcher(None, cand_name, other_name).ratio() if (cand_name and other_name) else 0.0
        sim_title = difflib.SequenceMatcher(None, cand_title, other_title).ratio() if (cand_title and other_title) else 0.0
        best_sim = round(max(sim_name, sim_title), 3)

        if best_sim >= name_similarity_threshold:
            matches.append({
                "asset_id": asset.get("asset_id") or asset.get("legacy_asset_id"),
                "title": asset.get("title") or asset.get("filename"),
                "duration_diff_seconds": round(dur_diff, 4),
                "name_similarity": best_sim,
                "reason": "Different SHA-256 but matching duration and highly similar title/filename; review manually before deleting any file.",
            })
    return matches


def extract_local_archive(archive_path: Path, dest_dir: Path) -> list[Path]:
    """Safely extract a user-downloaded local ZIP (or RAR if local 7z/unrar exists).

    Guards against Zip-Slip path traversal and NEVER accesses the network.
    Returns sorted list of extracted audio file paths.
    """
    if not archive_path.exists() or not archive_path.is_file():
        raise AudioLibraryError(f"Archive not found: {archive_path}")

    ext = archive_path.suffix.lower()
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_resolved = dest_dir.resolve()

    if ext == ".zip":
        extracted_audio: list[Path] = []
        with zipfile.ZipFile(archive_path, "r") as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue
                target = (dest_resolved / member.filename).resolve()
                try:
                    target.relative_to(dest_resolved)
                except ValueError as exc:
                    raise AudioLibraryError(
                        f"Blocked unsafe archive path traversal entry: {member.filename!r}"
                    ) from exc
                target.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(member, "r") as src_f, target.open("wb") as dst_f:
                    shutil.copyfileobj(src_f, dst_f, length=1 << 16)
                if target.suffix.lower() in SUPPORTED_AUDIO_EXTENSIONS:
                    extracted_audio.append(target)
        return sorted(extracted_audio)

    if ext == ".rar":
        tool_7z = shutil.which("7z") or shutil.which("7za")
        tool_unrar = shutil.which("unrar")
        if tool_7z:
            proc = subprocess.run(
                [tool_7z, "x", "-y", f"-o{dest_resolved}", str(archive_path)],
                capture_output=True,
                text=True,
                timeout=300,
                check=False,
            )
            if proc.returncode != 0:
                raise AudioLibraryError(f"7z failed extracting {archive_path.name}: {proc.stderr.strip()}")
        elif tool_unrar:
            proc = subprocess.run(
                [tool_unrar, "x", "-o+", str(archive_path), str(dest_resolved) + os.sep],
                capture_output=True,
                text=True,
                timeout=300,
                check=False,
            )
            if proc.returncode != 0:
                raise AudioLibraryError(f"unrar failed extracting {archive_path.name}: {proc.stderr.strip()}")
        else:
            raise AudioLibraryError(
                f"Cannot extract RAR archive {archive_path.name}: neither `7z` nor `unrar` is installed locally. "
                "Extract the RAR manually on your PC into `production/audio-library/inbox/sonniss/` "
                "and import the extracted local WAV/MP3 files."
            )
        return sorted(
            p for p in dest_resolved.rglob("*")
            if p.is_file() and p.suffix.lower() in SUPPORTED_AUDIO_EXTENSIONS
        )

    raise AudioLibraryError(f"Unsupported archive format {ext!r}. Only local .zip and .rar are supported.")
