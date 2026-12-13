"""Centralized configuration loader & EpisodeConfig contract for batch production."""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Mapping

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
CARTOON_KIT_ROOT = WORKSPACE_ROOT / "cartoon-short-kit"
PRODUCTION_ROOT = WORKSPACE_ROOT / "production"
BATCHES_ROOT = PRODUCTION_ROOT / "batches"
TEMPLATES_ROOT = PRODUCTION_ROOT / "templates"
DEFAULT_VIDEO_CONFIG_PATH = WORKSPACE_ROOT / "docs" / "video_render_config.json"
DEFAULT_MIXING_CONFIG_PATH = WORKSPACE_ROOT / "docs" / "audio_mixing_config.json"
DEFAULT_QUOTA_CONFIG_PATH = WORKSPACE_ROOT / "docs" / "tts_quota_limits.json"
DEFAULT_REGISTRY_PATH = PRODUCTION_ROOT / "content_registry.json"
DEFAULT_REGISTRY_SCHEMA_PATH = TEMPLATES_ROOT / "content_registry.schema.json"
DEFAULT_AUDIO_LIBRARY_ROOT = PRODUCTION_ROOT / "audio-library"
DEFAULT_TTS_CACHE_DIR = PRODUCTION_ROOT / ".tts-cache"
DEFAULT_REMOTION_TMP_ROOT = CARTOON_KIT_ROOT / ".remotion-tmp"
DEFAULT_SIAP_UPLOAD_ROOT = WORKSPACE_ROOT / "SIAP_UPLOAD"

MAX_BATCH_EPISODES = 9
MAX_PARALLEL_RENDERS = 1


def load_video_render_config(path: str | Path = DEFAULT_VIDEO_CONFIG_PATH) -> dict[str, Any]:
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"Video render config not found: {p}")
    return json.loads(p.read_text(encoding="utf-8"))


def slugify_id(raw: str, *, max_len: int = 48) -> str:
    s = re.sub(r"[^a-z0-9_-]+", "_", raw.strip().lower())
    s = re.sub(r"_+", "_", s).strip("_-")
    if not s:
        s = "ep"
    if not s[0].isalnum():
        s = f"e{s}"
    return s[:max_len]


def make_composition_id(batch_id: str, part_number: int, episode_id: str = "") -> str:
    """Build a valid Remotion composition ID (`[A-Za-z0-9-]+`), unique per episode."""
    # Remotion allows letters, numbers, and hyphens (avoid underscores/spaces)
    base = re.sub(r"[^A-Za-z0-9]+", "", episode_id.title()) if episode_id else ""
    if base and len(base) >= 4:
        return base[:48]
    b_clean = re.sub(r"[^A-Za-z0-9]+", "", batch_id.upper())[:24] or "BATCH"
    return f"{b_clean}-PART{part_number:02d}"


def default_render_configuration(vcfg: Mapping[str, Any] | None = None) -> dict[str, Any]:
    cfg = dict(vcfg) if vcfg else load_video_render_config()
    vid = cfg.get("video") or {}
    aud = cfg.get("audio") or {}
    rem = cfg.get("remotion") or {}
    return {
        "width": int(vid.get("width", 1080)),
        "height": int(vid.get("height", 1920)),
        "fps": int(vid.get("fps", 30)),
        "max_duration_seconds": float(vid.get("max_duration_seconds", 90.0)),
        "target_duration_min_seconds": float(vid.get("target_duration_min_seconds", 60.0)),
        "target_duration_max_seconds": float(vid.get("target_duration_max_seconds", 80.0)),
        "video_codec": str(vid.get("codec", "libx264")),
        "preset": str(vid.get("preset", "medium")),
        "crf": int(vid.get("crf", 20)),
        "pix_fmt": str(vid.get("pix_fmt", "yuv420p")),
        "colorspace": str(vid.get("colorspace", "bt709")),
        "audio_codec": str(aud.get("codec", "aac")),
        "audio_bitrate": str(aud.get("bitrate", "192k")),
        "audio_sample_rate_hz": int(aud.get("sample_rate_hz", 48000)),
        "audio_channels": int(aud.get("channels", 2)),
        "render_method": str(rem.get("render_method", "chunked_renderFrames_system_ffmpeg")),
        "gl": str(rem.get("gl", "angle")),
        "concurrency": int(rem.get("concurrency", 2)),
        "chunk_size": int(rem.get("chunk_size", 500)),
        "intermediate_image_format": str(rem.get("intermediate_image_format", "png")),
        "scale": float(rem.get("final_render_scale", 1.0)),
    }


@dataclass
class EpisodeConfig:
    """Self-contained episode configuration read by generic production runners."""

    schema_version: str
    episode_id: str
    batch_id: str
    batch_type: str  # "standalone" | "multipart"
    series_id: str | None
    part_number: int
    total_parts: int
    title: str
    niche: str
    story_type: str
    composition_id: str
    episode_directory: str
    script_path: str
    character_bible_path: str
    voice_direction_path: str
    sync_beat_sheet_path: str
    audio_raw_path: str
    audio_master_path: str
    audio_meta_path: str
    audio_cue_sheet_path: str
    audio_mix_path: str
    audio_mix_report_path: str
    public_audio_rel: str
    shots_path: str
    words_path: str
    words_ts_path: str
    timeline_path: str
    timeline_ts_path: str
    subtitles_dir: str
    subtitle_audit_path: str
    subtitle_preset: str
    theme_genre: str
    scene_module_path: str
    scene_export_name: str
    output_directory: str
    output_mp4_path: str
    preview_directory: str
    qa_directory: str
    qa_report_path: str
    asset_manifest_path: str
    benchmark_path: str
    temp_frames_dir: str
    shared_assets_dir: str
    render_configuration: dict[str, Any] = field(default_factory=default_render_configuration)
    extensions: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def save(self, path: str | Path | None = None) -> Path:
        dest = Path(path) if path else (Path(self.episode_directory) / "episode_config.json")
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix(dest.suffix + ".tmp")
        tmp.write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(dest)
        return dest

    @classmethod
    def load(cls, path: str | Path) -> "EpisodeConfig":
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        return cls(**raw)
