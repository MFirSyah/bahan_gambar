"""Generic Episode & Batch Final QA Runner (Bagian J).

Verifies rendered MP4 files with ffprobe + ffmpeg:
- Resolution (1080x1920), FPS (30/1), video codec (h264), pix_fmt (yuv420p)
- Duration (<= 90.0 s & within tolerance of expected duration), frame count
- Audio stream (aac, 48 kHz, stereo)
- Full decode integrity (zero ffmpeg errors)
- Per-frame black frame, unplanned white frame & frozen span scan (honoring
  `intentional_stillness` shot flags from studio `shots.json`)
- Subtitle clipping & no-box check (from `subtitle_audit.json`)
- Audio clipping, integrated loudness (ebur128), LRA & true peak ceiling
- `ASSET_MANIFEST.json` generation & SHA-256 integrity verification
- Batch-level QA aggregation (`batch_qa_report.json`)
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import subprocess
from pathlib import Path
from typing import Any, Mapping

import numpy as np

from .accuracy_qa import (
    audit_audio_quality_gate,
    audit_footage_and_sync,
    audit_narration_accuracy,
    audit_narrative_accuracy,
    audit_subtitle_sync,
    generate_per_shot_contact_sheet,
)
from .config import DEFAULT_VIDEO_CONFIG_PATH, EpisodeConfig, load_video_render_config


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sha256_file(path: str | Path) -> str:
    h = hashlib.sha256()
    with Path(path).open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_asset_manifest(manifest_path: str | Path) -> dict[str, Any]:
    """Verify every file entry in an `ASSET_MANIFEST.json` against disk size & SHA-256."""
    mp = Path(manifest_path).resolve()
    data = json.loads(mp.read_text(encoding="utf-8"))
    ep_root = mp.parent
    assets = data.get("assets") or []
    checked = 0
    mismatches: list[dict[str, Any]] = []
    missing: list[str] = []

    for entry in assets:
        rel = entry.get("relative_path")
        raw_p = entry.get("path")
        p = (ep_root / rel) if rel else Path(raw_p)
        if not p.is_file() and raw_p and Path(raw_p).is_file():
            p = Path(raw_p)
        if not p.is_file():
            missing.append(str(rel or raw_p))
            continue
        checked += 1
        actual_size = p.stat().st_size
        actual_sha = sha256_file(p)
        exp_size = entry.get("size_bytes")
        exp_sha = entry.get("sha256")
        if (exp_size is not None and actual_size != exp_size) or (exp_sha and actual_sha != exp_sha):
            mismatches.append(
                {
                    "file": str(rel or p),
                    "expected_size": exp_size,
                    "actual_size": actual_size,
                    "expected_sha256": exp_sha,
                    "actual_sha256": actual_sha,
                }
            )

    return {
        "ok": len(missing) == 0 and len(mismatches) == 0 and len(assets) > 0,
        "manifest_path": str(mp).replace("\\", "/"),
        "total_entries": len(assets),
        "checked_ok": checked - len(mismatches),
        "missing_files": missing,
        "mismatches": mismatches,
    }


def build_episode_asset_manifest(
    ep: EpisodeConfig,
    *,
    qa_summary: Mapping[str, Any] | None = None,
    output_path: str | Path | None = None,
) -> dict[str, Any]:
    """Build SHA-256 `ASSET_MANIFEST.json` for an episode directory."""
    ep_dir = Path(ep.episode_directory).resolve()
    candidates: list[tuple[Path, str, str]] = [
        (Path(ep.script_path), "script_final", "original_episode_script"),
        (Path(ep.character_bible_path), "character_bible", "original_local_documentation"),
        (Path(ep.voice_direction_path), "voice_direction", "original_local_documentation"),
        (Path(ep.sync_beat_sheet_path), "sync_beat_sheet", "original_local_documentation"),
        (Path(ep.shots_path), "shot_plan", "original_local_documentation"),
        (Path(ep.timeline_path), "timeline_ssot", "derived_local_timeline"),
        (Path(ep.audio_raw_path), "narration_raw_tts", "google_gemini_developer_api_or_cached_tts"),
        (Path(ep.audio_meta_path), "narration_meta", "tts_dispatch_metadata"),
        (Path(ep.audio_master_path), "narration_master_48k", "derived_local_resample"),
        (Path(ep.audio_cue_sheet_path), "audio_cue_sheet_json", "original_local_documentation"),
        (Path(ep.audio_mix_path), "audio_final_mix", "original_local_mix"),
        (Path(ep.audio_mix_report_path), "audio_mix_report", "derived_local_mix_report"),
        (Path(ep.words_path), "alignment_final", "local_offline_alignment"),
        (Path(ep.subtitle_audit_path), "subtitle_audit", "derived_local_subtitle_audit"),
        (Path(ep.output_mp4_path), "final_video_mp4", "original_local_render"),
        (Path(ep.benchmark_path), "render_benchmark", "derived_local_telemetry"),
    ]

    assets: list[dict[str, Any]] = []
    seen: set[Path] = set()

    def _add(p: Path, role: str, origin: str) -> None:
        rp = p.resolve()
        if rp in seen or not rp.is_file():
            return
        seen.add(rp)
        try:
            rel = str(rp.relative_to(ep_dir)).replace("\\", "/")
        except ValueError:
            rel = str(rp).replace("\\", "/")
        assets.append(
            {
                "path": str(rp),
                "relative_path": rel,
                "role": role,
                "origin": origin,
                "size_bytes": rp.stat().st_size,
                "sha256": sha256_file(rp),
            }
        )

    for p, role, origin in candidates:
        _add(p, role, origin)

    sub_dir = Path(ep.subtitles_dir)
    if sub_dir.is_dir():
        for ext, role in (("*.srt", "subtitle_srt"), ("*.vtt", "subtitle_vtt")):
            for f in sorted(sub_dir.glob(ext)):
                _add(f, role, "original_local_export")

    sfx_dir = ep_dir / "audio" / "sfx_ambience"
    if sfx_dir.is_dir():
        for f in sorted(sfx_dir.glob("*.wav")):
            _add(f, "supporting_audio_original_local", "original_local_procedural_synthesis")

    mix_report = {}
    if Path(ep.audio_mix_report_path).is_file():
        mix_report = json.loads(Path(ep.audio_mix_report_path).read_text(encoding="utf-8"))
    ext_assets = (mix_report.get("provenance") or {}).get("external_assets") or []

    manifest = {
        "schema_version": "2.0.0",
        "content_id": ep.episode_id,
        "episode_id": ep.episode_id,
        "batch_id": ep.batch_id,
        "series_id": ep.series_id,
        "part_number": ep.part_number,
        "total_parts": ep.total_parts,
        "composition_id": ep.composition_id,
        "title": ep.title,
        "category": ep.niche,
        "story_type": ep.story_type,
        "created_at_utc": _utc_now_iso(),
        "external_audio_assets_used": ext_assets,
        "legacy_quarantine_used": False,
        "final_qa_summary": dict(qa_summary) if qa_summary else None,
        "assets": assets,
    }
    dest = Path(output_path) if output_path else Path(ep.asset_manifest_path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return manifest


def _parse_fps(rate_str: str) -> float:
    if "/" in rate_str:
        num, den = rate_str.split("/", 1)
        d = float(den)
        return float(num) / d if d else 0.0
    return float(rate_str)


def _scan_video_frames(
    mp4_path: Path,
    *,
    qa_cfg: Mapping[str, Any],
    shots_manifest: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Downscaled per-frame RGB scan via FFmpeg detecting black, white, and frozen spans."""
    w, h = 180, 320
    proc = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(mp4_path),
            "-vf",
            f"scale={w}:{h}:flags=area",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-",
        ],
        capture_output=True,
        check=True,
    )
    raw = proc.stdout
    frame_bytes = w * h * 3
    n = len(raw) // frame_bytes
    if n == 0:
        return {
            "scanned_frames": 0,
            "black_frames": [],
            "unplanned_white_frames": [],
            "frozen_spans": [],
            "unplanned_frozen_spans": [],
            "mean_motion_diff": 0.0,
        }
    F = np.frombuffer(raw[: n * frame_bytes], np.uint8).reshape(n, h, w, 3)
    f32 = F.astype(np.float32) / 255.0
    luma = (f32 @ np.array([0.2126, 0.7152, 0.0722], np.float32)).reshape(n, -1).mean(1)
    diff = np.abs(np.diff(F.astype(np.int16), axis=0)).mean(axis=(1, 2, 3)) if n > 1 else np.zeros(0, dtype=np.float32)

    black_thr = float(qa_cfg.get("black_frame_luma_threshold", 0.04))
    white_thr = float(qa_cfg.get("white_frame_luma_threshold", 0.93))
    frozen_thr = float(qa_cfg.get("frozen_frame_diff_threshold", 0.02))
    frozen_min = int(qa_cfg.get("max_unplanned_frozen_span_frames", 12))

    planned_white: set[int] = set()
    still_ranges: list[tuple[int, int]] = []
    if shots_manifest:
        for s in shots_manifest.get("shots") or []:
            sf = int(s.get("start_frame", 0))
            ef = int(s.get("end_frame", sf))
            if s.get("intentional_stillness"):
                still_ranges.append((sf, ef))
            for pf in s.get("planned_flash_frames") or []:
                if isinstance(pf, list) and len(pf) == 2:
                    planned_white.update(range(int(pf[0]), int(pf[1]) + 1))

    black = [int(i) for i in range(n) if float(luma[i]) < black_thr]
    white = [int(i) for i in range(n) if float(luma[i]) > white_thr and i not in planned_white]

    frozen: list[list[int]] = []
    run_start: int | None = None
    for i in range(len(diff)):
        if float(diff[i]) < frozen_thr:
            run_start = i if run_start is None else run_start
        else:
            if run_start is not None and (i - run_start) >= frozen_min:
                frozen.append([run_start, i])
            run_start = None
    if run_start is not None and (len(diff) - run_start) >= frozen_min:
        frozen.append([run_start, len(diff)])

    def _inside_intentional_still(span: list[int]) -> bool:
        a, b = span
        return any(a >= sa and b <= sb for sa, sb in still_ranges)

    unplanned_frozen = [sp for sp in frozen if not _inside_intentional_still(sp)]

    return {
        "scanned_frames": n,
        "black_frame_count": len(black),
        "black_frames_sample": black[:20],
        "unplanned_white_count": len(white),
        "unplanned_white_sample": white[:20],
        "frozen_spans": frozen[:20],
        "unplanned_frozen_spans": unplanned_frozen[:20],
        "mean_motion_diff": round(float(diff.mean()), 3) if len(diff) else 0.0,
    }


def run_episode_qa(
    ep: EpisodeConfig,
    *,
    video_config_path: str | Path = DEFAULT_VIDEO_CONFIG_PATH,
    expected_duration_s: float | None = None,
    scan_frames: bool = True,
    enforce_bgm_quality_gate: bool = True,
    enforce_footage_sync_gate: bool = False,
    manual_audio_review_verified: bool = False,
    generate_contact_sheet: bool = False,
) -> dict[str, Any]:
    """Run full automated technical QA on an episode's rendered `FINAL.mp4`."""
    vcfg = load_video_render_config(video_config_path)
    vid_spec = vcfg.get("video") or {}
    aud_spec = vcfg.get("audio") or {}
    qa_cfg = vcfg.get("qa") or {}

    mp4 = Path(ep.output_mp4_path).resolve()
    qa_dir = Path(ep.qa_directory).resolve()
    qa_dir.mkdir(parents=True, exist_ok=True)
    checks: dict[str, bool] = {}
    failures: list[str] = []
    warnings: list[str] = []

    if not mp4.is_file() or mp4.stat().st_size == 0:
        report = {
            "schema_version": "2.0.0",
            "checked_at_utc": _utc_now_iso(),
            "episode_id": ep.episode_id,
            "composition_id": ep.composition_id,
            "mp4_path": str(mp4).replace("\\", "/"),
            "passed": False,
            "failures": [f"Final MP4 missing or empty: {mp4}"],
            "warnings": [],
            "checks": {"mp4_exists": False},
        }
        Path(ep.qa_report_path).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        return report

    # 1. ffprobe stream & format inspection
    probe = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(mp4)],
            text=True,
        )
    )
    v_stream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "audio"), None)

    fmt_dur = round(float(probe["format"].get("duration", 0.0)), 3)
    exp_w = int(vid_spec.get("width", 1080))
    exp_h = int(vid_spec.get("height", 1920))
    exp_fps = float(vid_spec.get("fps", 30))
    max_dur = float(vid_spec.get("max_duration_seconds", 90.0))
    exp_vcodec = str(vid_spec.get("expected_probe_codec", "h264"))
    exp_pix = str(vid_spec.get("pix_fmt", "yuv420p"))

    if v_stream is None:
        failures.append("No video stream found in MP4")
        checks["video_stream"] = False
    else:
        w, h = int(v_stream["width"]), int(v_stream["height"])
        fps_val = _parse_fps(str(v_stream.get("r_frame_rate", "0")))
        vcodec = str(v_stream.get("codec_name", ""))
        pix_fmt = str(v_stream.get("pix_fmt", ""))
        nb_frames = int(v_stream.get("nb_frames") or 0)
        checks["resolution"] = (w == exp_w and h == exp_h)
        checks["fps"] = abs(fps_val - exp_fps) < 0.05
        checks["video_codec"] = (vcodec == exp_vcodec)
        checks["pix_fmt"] = (pix_fmt == exp_pix)
        checks["frame_count_positive"] = nb_frames > 0
        if not checks["resolution"]:
            failures.append(f"Resolution {w}x{h} != expected {exp_w}x{exp_h}")
        if not checks["fps"]:
            failures.append(f"FPS {fps_val:.3f} != expected {exp_fps}")
        if not checks["video_codec"]:
            failures.append(f"Video codec '{vcodec}' != expected '{exp_vcodec}'")
        if not checks["pix_fmt"]:
            failures.append(f"Pixel format '{pix_fmt}' != expected '{exp_pix}'")

    checks["duration_within_max"] = 0 < fmt_dur <= max_dur + 0.05
    if not checks["duration_within_max"]:
        failures.append(f"Duration {fmt_dur}s exceeds maximum {max_dur}s (or <= 0)")

    if expected_duration_s is not None:
        tol = float(qa_cfg.get("duration_tolerance_seconds", 0.25))
        checks["duration_matches_expected"] = abs(fmt_dur - expected_duration_s) <= tol
        if not checks["duration_matches_expected"]:
            failures.append(f"Duration {fmt_dur}s differs from expected {expected_duration_s:.3f}s (tol {tol}s)")

    loudness: dict[str, Any] = {}
    silences: list[str] = []
    if a_stream is None:
        checks["audio_stream"] = False
        failures.append("No audio stream found in MP4")
    else:
        acodec = str(a_stream.get("codec_name", ""))
        asr = int(a_stream.get("sample_rate") or 0)
        ach = int(a_stream.get("channels") or 0)
        checks["audio_stream"] = (
            acodec == str(aud_spec.get("codec", "aac"))
            and asr == int(aud_spec.get("sample_rate_hz", 48000))
            and ach == int(aud_spec.get("channels", 2))
        )
        if not checks["audio_stream"]:
            failures.append(f"Audio stream {acodec} {asr}Hz {ach}ch != expected aac 48000Hz 2ch")

        eb = subprocess.run(
            ["ffmpeg", "-hide_banner", "-i", str(mp4), "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"],
            capture_output=True,
            text=True,
        )
        tail = eb.stderr[eb.stderr.rfind("Summary:") :]
        for ln in tail.splitlines():
            s = ln.strip()
            if s.startswith("I:"):
                loudness["integrated_lufs"] = float(s.split()[1])
            elif s.startswith("LRA:"):
                loudness["lra_lu"] = float(s.split()[1])
            elif s.startswith("Peak:"):
                loudness["true_peak_dbtp"] = float(s.split()[1])

        tp_ceil = float(aud_spec.get("true_peak_ceiling_dbtp", -1.0))
        tp_val = loudness.get("true_peak_dbtp")
        checks["audio_no_clipping_true_peak"] = (tp_val is None) or (float(tp_val) <= tp_ceil + 0.25)
        if not checks["audio_no_clipping_true_peak"]:
            failures.append(f"Audio true peak {tp_val} dBTP exceeds ceiling {tp_ceil} dBTP (clipping risk)")
        lufs_val = loudness.get("integrated_lufs")
        warn_rng = qa_cfg.get("loudness_warn_range_lufs") or [-20.0, -13.5]
        if lufs_val is not None and not (float(warn_rng[0]) <= float(lufs_val) <= float(warn_rng[1])):
            warnings.append(f"Integrated loudness {lufs_val} LUFS outside reference orientation range {warn_rng}")

        sil_thr = float(aud_spec.get("silence_threshold_db", -45.0))
        sil_min = float(aud_spec.get("silence_min_duration_s", 0.35))
        sd = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-i",
                str(mp4),
                "-map",
                "0:a:0",
                "-af",
                f"silencedetect=n={sil_thr}dB:d={sil_min}",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
        )
        silences = [ln.split("] ")[-1].strip() for ln in sd.stderr.splitlines() if "silence_" in ln]

    # 2. Full decode integrity check
    dec = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(mp4), "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    decode_errors = [ln for ln in dec.stderr.splitlines() if ln.strip()]
    checks["full_decode"] = len(decode_errors) == 0
    if not checks["full_decode"]:
        failures.append(f"Full decode reported {len(decode_errors)} error(s): {decode_errors[0]}")

    # 3. Per-frame visual scan (black / white / frozen spans)
    shots_manifest = json.loads(Path(ep.shots_path).read_text(encoding="utf-8")) if Path(ep.shots_path).is_file() else None
    frame_scan: dict[str, Any] = {"skipped": True}
    if scan_frames and v_stream is not None:
        frame_scan = _scan_video_frames(mp4, qa_cfg=qa_cfg, shots_manifest=shots_manifest)
        max_black = int(qa_cfg.get("max_unplanned_black_frames", 0))
        checks["no_black_frames"] = frame_scan.get("black_frame_count", 0) <= max_black
        checks["no_unplanned_frozen_spans"] = len(frame_scan.get("unplanned_frozen_spans", [])) == 0
        if not checks["no_black_frames"]:
            failures.append(
                f"Detected {frame_scan['black_frame_count']} black frame(s): {frame_scan['black_frames_sample'][:10]}"
            )
        if not checks["no_unplanned_frozen_spans"]:
            failures.append(
                f"Detected unplanned frozen span(s) >= {qa_cfg.get('max_unplanned_frozen_span_frames', 12)}f: "
                f"{frame_scan['unplanned_frozen_spans'][:5]}"
            )

    # 4. Subtitle clipping & no-box verification (from subtitle_audit.json)
    sub_audit_p = Path(ep.subtitle_audit_path)
    sub_audit: dict[str, Any] = {}
    if sub_audit_p.is_file():
        sub_audit = json.loads(sub_audit_p.read_text(encoding="utf-8"))
        checks["subtitle_no_box"] = sub_audit.get("background_mode") == "none"
        checks["subtitle_zero_clipping"] = int(sub_audit.get("safe_zone_clip_errors", 1)) == 0
        checks["subtitle_zero_drift"] = bool(sub_audit.get("drift_ok", False))
        if not checks["subtitle_no_box"]:
            failures.append(f"Subtitle background_mode={sub_audit.get('background_mode')!r} (must be 'none')")
        if not checks["subtitle_zero_clipping"]:
            failures.append(f"Subtitle safe-zone clipping errors: {sub_audit.get('safe_zone_clip_errors')}")
        if not checks["subtitle_zero_drift"]:
            failures.append("Subtitle zero-cumulative-drift audit failed")
    else:
        checks["subtitle_audit_present"] = False
        failures.append(f"Missing subtitle_audit.json: {sub_audit_p}")

    # 4B. Phase 2 / 3E / 4 / 6 Multi-Layer Quality Audits (Story, Sync, Footage, BGM Gate)
    story_audit: dict[str, Any] | None = None
    narration_audit: dict[str, Any] | None = None
    subtitle_sync_audit: dict[str, Any] | None = None
    footage_sync_audit: dict[str, Any] | None = None
    audio_quality_gate: dict[str, Any] | None = None
    contact_sheet_info: dict[str, Any] | None = None

    script_p = Path(ep.script_path)
    if script_p.is_file():
        story_audit = audit_narrative_accuracy(
            script_p.read_text(encoding="utf-8"),
            story_type=ep.story_type,
        )
        if not story_audit["passed"]:
            warnings.extend(f"Story QA: {e}" for e in story_audit["errors"])

    words_p = Path(ep.words_path)
    words_doc: dict[str, Any] | None = None
    if words_p.is_file():
        words_doc = json.loads(words_p.read_text(encoding="utf-8"))
        raw_wav_p = Path(ep.audio_raw_path)
        exp_sha = sha256_file(raw_wav_p) if raw_wav_p.is_file() else None
        subtitle_sync_audit = audit_subtitle_sync(
            words_doc,
            fps=int(ep.render_configuration.get("fps", 30)),
            expected_audio_sha256=exp_sha,
            subtitle_audit=sub_audit if sub_audit else None,
        )
        if not subtitle_sync_audit["passed"]:
            warnings.extend(f"Subtitle sync QA: {e}" for e in subtitle_sync_audit["errors"])
        if words_doc.get("reference_transcript"):
            narration_audit = audit_narration_accuracy(str(words_doc["reference_transcript"]), words_doc)
            if not narration_audit["passed"]:
                warnings.extend(f"Narration QA: {e}" for e in narration_audit["errors"])

    tl_p = Path(ep.timeline_path)
    if tl_p.is_file():
        tl_doc = json.loads(tl_p.read_text(encoding="utf-8"))
        footage_sync_audit = audit_footage_and_sync(
            tl_doc,
            words_doc,
            enforce_full_short_density=enforce_footage_sync_gate,
        )
        if enforce_footage_sync_gate:
            checks["footage_and_sync_qa"] = bool(footage_sync_audit["passed"])
            if not footage_sync_audit["passed"]:
                failures.extend(f"Footage/Sync QA: {e}" for e in footage_sync_audit["errors"])
        elif not footage_sync_audit["passed"]:
            warnings.extend(f"Footage/Sync QA advisory: {e}" for e in footage_sync_audit["errors"])

    mix_rep_p = Path(ep.audio_mix_report_path)
    if mix_rep_p.is_file():
        mix_rep_doc = json.loads(mix_rep_p.read_text(encoding="utf-8"))
        # Apply strict BGM quality gate automatically on v2.1+ upgraded mixes with `bgm_diagnosis`
        has_bgm_diag = isinstance(mix_rep_doc.get("bgm_diagnosis"), Mapping)
        if has_bgm_diag:
            audio_quality_gate = audit_audio_quality_gate(
                mix_rep_doc,
                require_bgm=enforce_bgm_quality_gate,
                manual_listening_verified=manual_audio_review_verified,
            )
            if enforce_bgm_quality_gate:
                checks["bgm_audio_quality_gate"] = bool(audio_quality_gate["technical_passed"])
                if not audio_quality_gate["technical_passed"]:
                    failures.extend(f"Audio/BGM Gate: {e}" for e in audio_quality_gate["errors"])

    if generate_contact_sheet and Path(ep.shots_path).is_file():
        sh_doc = json.loads(Path(ep.shots_path).read_text(encoding="utf-8"))
        if sh_doc.get("shots"):
            contact_sheet_info = generate_per_shot_contact_sheet(
                mp4,
                sh_doc,
                qa_dir / "per_shot_contact_sheet.png",
            )

    audio_qa_status = (
        audio_quality_gate["audio_qa_status"]
        if audio_quality_gate is not None
        else ("AUDIO_QA_PASSED" if manual_audio_review_verified else "MANUAL_AUDIO_REVIEW_REQUIRED")
    )

    # 5. Build & verify ASSET_MANIFEST.json + SHA-256 integrity
    qa_prelim = {
        "checked_at_utc": _utc_now_iso(),
        "episode_id": ep.episode_id,
        "composition_id": ep.composition_id,
        "mp4_path": str(mp4).replace("\\", "/"),
        "mp4_sha256": sha256_file(mp4),
        "size_bytes": mp4.stat().st_size,
        "size_mb": round(mp4.stat().st_size / 1048576.0, 2),
        "format_duration_s": fmt_dur,
        "bit_rate_kbps": round(int(probe["format"].get("bit_rate", 0)) / 1000.0, 1),
        "video": {
            "codec": v_stream.get("codec_name") if v_stream else None,
            "profile": v_stream.get("profile") if v_stream else None,
            "pix_fmt": v_stream.get("pix_fmt") if v_stream else None,
            "width": int(v_stream["width"]) if v_stream else None,
            "height": int(v_stream["height"]) if v_stream else None,
            "r_frame_rate": v_stream.get("r_frame_rate") if v_stream else None,
            "nb_frames": int(v_stream.get("nb_frames") or 0) if v_stream else 0,
        },
        "audio": {
            "codec": a_stream.get("codec_name") if a_stream else None,
            "sample_rate": int(a_stream["sample_rate"]) if a_stream else None,
            "channels": int(a_stream["channels"]) if a_stream else None,
            "bit_rate_kbps": round(int(a_stream.get("bit_rate", 0)) / 1000.0, 1) if a_stream else 0.0,
            "loudness": loudness,
            "silences_below_threshold": silences,
            "audio_qa_status": audio_qa_status,
            "bgm_quality_gate": audio_quality_gate,
        },
        "full_decode_error_count": len(decode_errors),
        "full_decode_errors": decode_errors[:20],
        "frame_scan": frame_scan,
        "subtitle_audit": sub_audit,
        "story_qa": story_audit,
        "narration_qa": narration_audit,
        "subtitle_sync_qa": subtitle_sync_audit,
        "footage_sync_qa": footage_sync_audit,
        "per_shot_contact_sheet": contact_sheet_info,
    }
    build_episode_asset_manifest(ep, qa_summary=qa_prelim)
    manifest_ver = verify_asset_manifest(ep.asset_manifest_path)
    checks["asset_manifest_sha256"] = bool(manifest_ver["ok"])
    if not checks["asset_manifest_sha256"]:
        failures.append(f"ASSET_MANIFEST.json integrity check failed: {manifest_ver}")

    passed = len(failures) == 0 and all(checks.values())
    report = {
        "schema_version": "2.0.0",
        **qa_prelim,
        "asset_manifest_verification": manifest_ver,
        "checks": checks,
        "passed": passed,
        "failures": failures,
        "warnings": warnings,
    }
    rp = Path(ep.qa_report_path)
    rp.parent.mkdir(parents=True, exist_ok=True)
    rp.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return report


def write_batch_qa_and_final_report(manifest: Mapping[str, Any], batch_dir: str | Path) -> tuple[Path, Path]:
    """Generate `reports/batch_qa_report.json` and `reports/FINAL_BATCH_REPORT.md`."""
    bdir = Path(batch_dir).resolve()
    rep_dir = bdir / "reports"
    rep_dir.mkdir(parents=True, exist_ok=True)

    episodes = manifest.get("episodes") or {}
    order = manifest.get("episode_order") or list(episodes.keys())
    rows: list[dict[str, Any]] = []
    passed_count = 0
    failed_count = 0
    pending_count = 0
    total_render_s = 0.0

    for eid in order:
        ep = episodes[eid]
        st = ep.get("production_status")
        qst = ep.get("qa_status")
        rt = ep.get("render_time_seconds")
        if isinstance(rt, (int, float)):
            total_render_s += float(rt)
        if st == "QA_PASSED" and qst == "PASSED":
            passed_count += 1
        elif st in {"BUILD_FAILED", "VALIDATION_FAILED", "RENDER_FAILED", "QA_FAILED", "BLOCKED"}:
            failed_count += 1
        else:
            pending_count += 1
        raw_out = ep.get("output_path")
        mp4_exists = bool(raw_out and Path(raw_out).is_file())
        resolved_out = raw_out
        if not mp4_exists and ep.get("episode_directory") and ep.get("mp4_sha256"):
            out_dir = Path(str(ep["episode_directory"])) / "out"
            exp_sha = str(ep["mp4_sha256"]).lower()
            if out_dir.is_dir():
                for cand in sorted(out_dir.glob("*.mp4")):
                    if cand.is_file() and cand.stat().st_size > 0 and sha256_file(cand).lower() == exp_sha:
                        mp4_exists = True
                        resolved_out = str(cand.resolve()).replace("\\", "/")
                        break
        rows.append(
            {
                "episode_id": eid,
                "part_number": ep.get("part_number"),
                "title": ep.get("title"),
                "composition_id": ep.get("composition_id"),
                "output_path": raw_out,
                "resolved_output_path": resolved_out,
                "mp4_exists": mp4_exists,
                "duration_seconds": ep.get("duration_seconds"),
                "video_specs": ep.get("video_specs"),
                "production_status": st,
                "validation_status": ep.get("validation_status"),
                "render_status": ep.get("render_status"),
                "qa_status": qst,
                "tts_status": ep.get("tts_status"),
                "render_time_seconds": rt,
                "qa_report_path": ep.get("qa_report_path"),
                "error_count": len(ep.get("error_log") or []),
                "errors": ep.get("error_log") or [],
            }
        )

    all_verified = (len(order) > 0) and (passed_count == len(order))
    pkg_summary = manifest.get("packaging")
    ready_for_upload = bool(all_verified and isinstance(pkg_summary, Mapping) and pkg_summary.get("status") == "COMPLETED")
    batch_qa = {
        "schema_version": "1.0.0",
        "generated_at_utc": _utc_now_iso(),
        "batch_id": manifest.get("batch_id"),
        "batch_type": manifest.get("batch_type"),
        "series_id": manifest.get("series_id"),
        "total_episodes": len(order),
        "qa_passed_count": passed_count,
        "failed_count": failed_count,
        "pending_count": pending_count,
        "all_outputs_verified": all_verified,
        "ready_for_upload": ready_for_upload,
        "packaging": pkg_summary,
        "total_render_time_seconds": round(total_render_s, 2),
        "tts_authorization": manifest.get("tts_authorization"),
        "episodes": rows,
    }
    json_path = rep_dir / "batch_qa_report.json"
    json_path.write_text(json.dumps(batch_qa, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    md_lines = [
        f"# FINAL BATCH PRODUCTION REPORT — `{manifest.get('batch_id')}`",
        "",
        f"- **Generated (UTC):** `{batch_qa['generated_at_utc']}`",
        f"- **Batch Type:** `{manifest.get('batch_type')}`"
        + (f" (`series_id`: `{manifest.get('series_id')}`)" if manifest.get("series_id") else ""),
        f"- **Total Episodes:** `{len(order)}` (`QA_PASSED`: `{passed_count}`, `Failed`: `{failed_count}`, `Pending`: `{pending_count}`)",
        f"- **Batch Verified Complete:** `{'YES — ALL VERIFIED' if all_verified else 'NO — REQUIRES ATTENTION'}`",
        f"- **Total Sequential Render Time:** `{round(total_render_s, 2)} s`",
        "",
        "## Status per Episode",
        "",
        "| Part | Episode ID | Composition ID | Status | QA | Durasi (s) | Render Time (s) | Output MP4 |",
        "| :---: | :--- | :--- | :--- | :---: | :---: | :---: | :--- |",
    ]
    for r in rows:
        md_lines.append(
            f"| {r['part_number'] or '-'} | `{r['episode_id']}` | `{r['composition_id']}` | "
            f"`{r['production_status']}` | `{r['qa_status']}` | "
            f"{r['duration_seconds'] if r['duration_seconds'] is not None else '-'} | "
            f"{r['render_time_seconds'] if r['render_time_seconds'] is not None else '-'} | "
            f"`{r['output_path']}` |"
        )

    err_rows = [r for r in rows if r["errors"]]
    md_lines.append("")
    md_lines.append("## Error & Intervensi")
    md_lines.append("")
    if not err_rows:
        md_lines.append("- Tidak ada error tercatat.")
    else:
        for r in err_rows:
            md_lines.append(f"- **`{r['episode_id']}`** (`{r['production_status']}`):")
            for err in r["errors"]:
                msg = err.get("message") if isinstance(err, dict) else str(err)
                stage = err.get("stage") if isinstance(err, dict) else "unknown"
                md_lines.append(f"  - `[{stage}]` {msg}")

    if isinstance(pkg_summary, Mapping):
        md_lines.extend(
            [
                "",
                "## Packaging `SIAP_UPLOAD`",
                "",
                f"- **Status:** `{pkg_summary.get('status')}`",
                f"- **Folder Batch:** `{pkg_summary.get('folder_path') or '-'}`",
                f"- **MP4 Terverifikasi:** `{pkg_summary.get('mp4_packaged_count', 0)}/{pkg_summary.get('total_episodes', len(order))}`",
                f"- **File TXT Gabungan:** `{pkg_summary.get('metadata_txt_path') or '-'}` (`count={pkg_summary.get('txt_count', 0)}`)",
                f"- **SHA-256 Identik Semua:** `{'YES' if pkg_summary.get('all_sha256_verified') else 'NO'}`",
            ]
        )
        last_err = pkg_summary.get("last_error")
        if last_err:
            msg = last_err.get("message") if isinstance(last_err, Mapping) else str(last_err)
            md_lines.append(f"- **Error Terakhir:** `{msg}`")

    md_path = rep_dir / "FINAL_BATCH_REPORT.md"
    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    return json_path, md_path
