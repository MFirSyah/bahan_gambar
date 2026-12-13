"""Automated Sequential Batch Render Queue with Process Supervision & Safe Recovery.

Strict guarantees:
1. BUILD-ALL-FIRST + VALIDATE-ALL gate (`check_render_queue_gate`):
   REFUSES to start if ANY episode is not `VALIDATED` (or already post-validation on resume).
2. ZERO PARALLEL RENDERING (`MAX_PARALLEL_RENDERS = 1` + exclusive lock file
   `production/batches/{batch_id}/.render_queue.lock`).
3. Strict sequential order matching `manifest["episode_order"]` (Part 1 -> Part N).
4. Supervised Node.js / Remotion execution (`subprocess.Popen` + live heartbeat & progress
   tracking in `render_supervisor.json` — never blindly blocks forever on `subprocess.run`).
5. Activity-aware watchdog distinguishing:
   - `HEALTHY_RENDERING`
   - `SLOW_HEALTHY_RENDERING` (protected — NEVER terminated merely for being slow!)
   - `POST_COMPLETE_LINGERING` (valid MP4 + frames + benchmark exist, Node still alive)
   - `STALLED` (real inactivity across frames, log, temp/MP4 bytes & heartbeat)
   - `FAILED` (non-zero return code)
   - `EXITED_MANIFEST_STALE` (process already exited while manifest stayed `RENDERING`)
6. Safe ownership-verified process termination: NEVER kills unrelated Node.js / Chromium
   processes (no image-name `taskkill /IM`). Only acts on a verified owned child PID tree.
7. Safe resume reconciliation (`reconcile_stale_rendering_episode`): if a stale `RENDERING`
   episode already has valid `FINAL.mp4` (FFprobe-verified), complete expected PNG frames,
   and valid `render_benchmark.json`, reconciles directly to `RENDERED` -> `QA_RUNNING` ->
   `QA_PASSED` WITHOUT re-rendering or triggering TTS!
8. Error isolation & safe cleanup: removes ONLY episode `k`'s active-batch intermediates
   AFTER episode `k` reaches `QA_PASSED` and `keep_intermediates == False`.
"""

from __future__ import annotations

import contextlib
import dataclasses
import datetime as dt
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Callable, Iterator, Mapping

from .cleanup import cleanup_episode_intermediates
from .config import (
    CARTOON_KIT_ROOT,
    DEFAULT_REMOTION_TMP_ROOT,
    DEFAULT_VIDEO_CONFIG_PATH,
    MAX_PARALLEL_RENDERS,
    EpisodeConfig,
    load_video_render_config,
)
from .manifest import (
    ManifestStateError,
    atomic_write_json,
    check_render_queue_gate,
    load_manifest,
    save_manifest,
    transition_episode_state,
    utc_now_iso,
)
from .qa_runner import run_episode_qa, sha256_file

RendererFn = Callable[[EpisodeConfig], dict[str, Any]]
QAFn = Callable[[EpisodeConfig, float | None], dict[str, Any]]
ProbeFn = Callable[[Path], dict[str, Any]]

_FRAME_PNG_RE = re.compile(r"^element-(\d+)\.png$")

STALE_RENDER_STATES: frozenset[str] = frozenset(
    {"RENDERING", "RENDER_ARTIFACTS_COMPLETE", "RENDER_PROCESS_CLEANUP", "RECOVERY_REQUIRED"}
)


class RenderQueueError(RuntimeError):
    """Raised when render queue gate or concurrency lock prevents execution."""


class RenderStallError(RuntimeError):
    """Raised when the render supervisor detects a true inactivity stall."""

    def __init__(self, message: str, *, diagnostics: Mapping[str, Any] | None = None) -> None:
        super().__init__(message)
        self.diagnostics: dict[str, Any] = dict(diagnostics or {})


@dataclasses.dataclass(frozen=True)
class WatchdogConfig:
    """Inactivity-based watchdog thresholds (NOT a fixed 2-hour wall-clock timeout)."""

    poll_interval_s: float = 2.0
    startup_grace_s: float = 180.0
    slow_warning_inactivity_s: float = 120.0
    stall_inactivity_s: float = 600.0
    ffmpeg_stall_inactivity_s: float = 300.0
    post_complete_grace_s: float = 30.0
    terminate_on_post_complete_linger: bool = True
    terminate_on_stall: bool = True
    require_complete_frames_for_recovery: bool = True


def _parse_fps(rate_str: str) -> float:
    raw = str(rate_str or "0").strip()
    if "/" in raw:
        num, den = raw.split("/", 1)
        d = float(den)
        return float(num) / d if d else 0.0
    return float(raw)


def is_pid_running(pid: int | None) -> bool:
    """Read-only check whether an OS PID exists without sending a lethal signal."""
    if not isinstance(pid, int) or isinstance(pid, bool) or pid <= 0:
        return False
    if os.name == "nt":
        try:
            proc = subprocess.run(
                ["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            out = (proc.stdout or "").strip()
            if not out or "No tasks are running" in out or "INFO:" in out:
                return False
            return f'"{pid}"' in out
        except Exception:
            pass
    try:
        os.kill(pid, 0)
        return True
    except PermissionError:
        return True
    except OSError:
        return False


def inspect_process_ownership(
    pid: int | None,
    *,
    expected_parent_pid: int | None = None,
    expected_episode_id: str | None = None,
    expected_markers: tuple[str, ...] = ("render-episode.mjs",),
    pid_alive_fn: Callable[[int | None], bool] = is_pid_running,
    cmdline_fn: Callable[[int], tuple[int | None, str] | None] | None = None,
) -> dict[str, Any]:
    """Read-only verification of PID ownership, parent-child relationship & command markers.

    Never terminates any process. Used before any recovery or termination decision.
    """
    info: dict[str, Any] = {
        "pid": pid,
        "alive": False,
        "parent_pid": None,
        "command_line": None,
        "expected_parent_pid": expected_parent_pid,
        "parent_matches": None,
        "marker_matches": None,
        "episode_matches": None,
        "verified_owned": False,
        "reason": "invalid_pid",
    }
    if not isinstance(pid, int) or isinstance(pid, bool) or pid <= 0:
        return info
    if pid == os.getpid():
        info["alive"] = True
        info["reason"] = "refuse_self_pid"
        return info

    alive = bool(pid_alive_fn(pid))
    info["alive"] = alive
    if not alive:
        info["reason"] = "not_running"
        return info

    ppid: int | None = None
    cmd_str: str = ""
    if cmdline_fn is not None:
        meta = cmdline_fn(pid)
        if meta is not None:
            ppid, cmd_str = meta[0], str(meta[1] or "")
    elif os.name == "nt":
        try:
            ps_cmd = (
                f"$p = Get-CimInstance Win32_Process -Filter 'ProcessId={pid}' -ErrorAction SilentlyContinue; "
                "if ($p) { @{ ppid=$p.ParentProcessId; cmd=$p.CommandLine; name=$p.Name } | ConvertTo-Json -Compress }"
            )
            r = subprocess.run(
                ["powershell", "-NoProfile", "-Command", ps_cmd],
                capture_output=True,
                text=True,
                timeout=6,
            )
            raw = (r.stdout or "").strip()
            if raw.startswith("{"):
                parsed = json.loads(raw)
                ppid = int(parsed["ppid"]) if parsed.get("ppid") is not None else None
                cmd_str = str(parsed.get("cmd") or parsed.get("name") or "")
        except Exception:
            pass

    info["parent_pid"] = ppid
    info["command_line"] = cmd_str or None

    parent_ok = True if expected_parent_pid is None else (ppid == expected_parent_pid)
    info["parent_matches"] = None if expected_parent_pid is None else parent_ok

    low_cmd = cmd_str.lower()
    marker_ok = (
        True
        if not expected_markers
        else (bool(cmd_str) and any(m.lower() in low_cmd for m in expected_markers))
    )
    info["marker_matches"] = None if not expected_markers else marker_ok

    ep_ok = (
        True
        if not expected_episode_id
        else (bool(cmd_str) and expected_episode_id.lower() in low_cmd)
    )
    info["episode_matches"] = None if not expected_episode_id else ep_ok

    # Require positive evidence of ownership before marking verified_owned=True!
    has_positive_check = bool(expected_parent_pid is not None or expected_markers or expected_episode_id)
    if has_positive_check and parent_ok and marker_ok and ep_ok:
        info["verified_owned"] = True
        info["reason"] = "ownership_verified"
    else:
        info["verified_owned"] = False
        reasons = []
        if expected_parent_pid is not None and not parent_ok:
            reasons.append(f"parent_pid={ppid}!=expected({expected_parent_pid})")
        if expected_markers and not marker_ok:
            reasons.append("command_line_marker_mismatch")
        if expected_episode_id and not ep_ok:
            reasons.append("episode_id_mismatch")
        info["reason"] = "; ".join(reasons) or "unverified_ownership"
    return info


def safe_terminate_owned_process(
    pid: int | None,
    *,
    proc: subprocess.Popen[Any] | None = None,
    expected_parent_pid: int | None = None,
    expected_episode_id: str | None = None,
    expected_markers: tuple[str, ...] = ("render-episode.mjs",),
    allow_terminate: bool = False,
    files_still_changing: bool = False,
    ffmpeg_still_writing: bool = False,
    pid_alive_fn: Callable[[int | None], bool] = is_pid_running,
    cmdline_fn: Callable[[int], tuple[int | None, str] | None] | None = None,
    terminate_pid_fn: Callable[[int], None] | None = None,
) -> dict[str, Any]:
    """Terminate ONLY a verified owned process tree when explicitly permitted and truly idle.

    - Direct child `Popen` spawned by this exact process (`proc` passed with matching `proc.pid`)
      is inherently owned by `os.getpid()` unless `files_still_changing` or `ffmpeg_still_writing`.
    - External/orphaned PIDs require `inspect_process_ownership(...)[verified_owned] == True`.
    - Refuses termination whenever `allow_terminate=False`, `files_still_changing=True`,
      or `ffmpeg_still_writing=True`.
    - NEVER invokes broad `taskkill /IM node.exe` or `/IM chrome.exe`.
    """
    is_direct_child = proc is not None and proc.pid == pid
    if is_direct_child:
        alive = proc.poll() is None
        ownership = {
            "pid": pid,
            "alive": alive,
            "parent_pid": os.getpid(),
            "verified_owned": True,
            "reason": "direct_popen_child",
        }
    else:
        ownership = inspect_process_ownership(
            pid,
            expected_parent_pid=expected_parent_pid,
            expected_episode_id=expected_episode_id,
            expected_markers=expected_markers,
            pid_alive_fn=pid_alive_fn,
            cmdline_fn=cmdline_fn,
        )

    if not ownership["alive"]:
        return {"action": "noop_not_running", "terminated": True, "ownership": ownership}
    if not ownership["verified_owned"]:
        return {
            "action": "refused_unverified_process",
            "terminated": False,
            "ownership": ownership,
            "reason": f"Refusing to terminate PID {pid}: {ownership['reason']}",
        }
    if files_still_changing or ffmpeg_still_writing:
        return {
            "action": "refused_active_io",
            "terminated": False,
            "ownership": ownership,
            "reason": f"Refusing to terminate PID {pid}: output files or FFmpeg still active.",
        }
    if not allow_terminate:
        return {
            "action": "approval_required",
            "terminated": False,
            "ownership": ownership,
            "reason": f"PID {pid} verified owned, but allow_terminate=False (approval required).",
        }

    assert isinstance(pid, int)
    if terminate_pid_fn is not None:
        terminate_pid_fn(pid)
        return {"action": "terminated_via_hook", "terminated": True, "ownership": ownership}

    if is_direct_child and proc is not None:
        try:
            proc.terminate()
            proc.wait(timeout=3.0)
            return {"action": "terminated_graceful", "terminated": True, "ownership": ownership}
        except subprocess.TimeoutExpired:
            pass
        except OSError:
            pass

    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/PID", str(pid), "/T", "/F"],
            capture_output=True,
            text=True,
            timeout=10,
        )
    else:
        try:
            os.kill(pid, 9)
        except OSError:
            pass

    if is_direct_child and proc is not None:
        try:
            proc.wait(timeout=5.0)
        except Exception:
            pass
        return {"action": "killed_pid_tree", "terminated": proc.poll() is not None, "ownership": ownership}

    return {"action": "killed_pid_tree", "terminated": not pid_alive_fn(pid), "ownership": ownership}


def count_valid_png_frames(frames_dir: str | Path, *, min_bytes: int = 1024) -> dict[str, Any]:
    """Count valid `element-<N>.png` intermediate frames and check 0..max continuity."""
    fdir = Path(frames_dir)
    if not fdir.is_dir():
        return {"exists": False, "valid_count": 0, "indices_found": 0, "latest_mtime": 0.0}
    valid_indices: set[int] = set()
    latest_mtime = 0.0
    try:
        for entry in os.scandir(fdir):
            if not entry.is_file():
                continue
            m = _FRAME_PNG_RE.match(entry.name)
            if not m:
                continue
            try:
                st = entry.stat()
            except OSError:
                continue
            if st.st_size >= min_bytes:
                valid_indices.add(int(m.group(1)))
                if st.st_mtime > latest_mtime:
                    latest_mtime = st.st_mtime
    except OSError:
        return {"exists": True, "valid_count": 0, "indices_found": 0, "latest_mtime": 0.0}
    return {
        "exists": True,
        "valid_count": len(valid_indices),
        "indices_found": len(valid_indices),
        "latest_mtime": latest_mtime,
        "valid_indices": valid_indices,
    }


def _default_ffprobe(mp4_path: Path) -> dict[str, Any]:
    raw = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(mp4_path)],
        text=True,
        stderr=subprocess.PIPE,
        timeout=30,
    )
    return json.loads(raw)


def _read_json_safe(path: Path) -> dict[str, Any] | None:
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _expected_frames_for_episode(ep: EpisodeConfig, benchmark: Mapping[str, Any] | None = None) -> int | None:
    for p_raw in (ep.timeline_path, ep.shots_path):
        if p_raw and Path(p_raw).is_file():
            doc = _read_json_safe(Path(p_raw))
            if doc and isinstance(doc.get("duration_frames"), (int, float)) and int(doc["duration_frames"]) > 0:
                return int(doc["duration_frames"])
    if benchmark and isinstance(benchmark.get("frames_total"), (int, float)) and int(benchmark["frames_total"]) > 0:
        return int(benchmark["frames_total"])
    return None


def validate_completed_render_artifacts(
    ep: EpisodeConfig,
    *,
    video_config_path: str | Path = DEFAULT_VIDEO_CONFIG_PATH,
    require_frames: bool = True,
    expected_frames: int | None = None,
    expected_duration_s: float | None = None,
    probe_fn: ProbeFn | None = None,
) -> dict[str, Any]:
    """Verify whether an episode's on-disk render output is truly complete and valid.

    An MP4 file's existence alone is NEVER sufficient. Requires:
    - Non-empty `FINAL.mp4`
    - Valid `render_benchmark.json` matching `episode_id`, positive `frames_total`, and exact `output_bytes`
    - Complete `0..expected_frames-1` valid PNG frames when `require_frames=True`
    - Valid FFprobe inspection: resolution, FPS, video codec, pix_fmt, frame count,
      audio stream (aac, sample_rate, channels), and duration within tolerance.
    """
    vcfg = load_video_render_config(video_config_path)
    vid_spec = vcfg.get("video") or {}
    aud_spec = vcfg.get("audio") or {}
    rem_spec = vcfg.get("remotion") or {}
    qa_spec = vcfg.get("qa") or {}

    mp4_path = Path(ep.output_mp4_path)
    bench_path = Path(ep.benchmark_path)
    frames_dir = Path(ep.temp_frames_dir)
    min_png_bytes = int(rem_spec.get("min_valid_png_bytes", 1024))

    errors: list[str] = []
    checks: dict[str, bool] = {}

    # 1. MP4 presence & non-empty
    mp4_ok = mp4_path.is_file() and mp4_path.stat().st_size > 0
    checks["mp4_exists_nonempty"] = mp4_ok
    mp4_size = mp4_path.stat().st_size if mp4_ok else 0
    if not mp4_ok:
        errors.append(f"FINAL.mp4 missing or empty: {mp4_path}")

    # 2. Valid render_benchmark.json
    bench = _read_json_safe(bench_path)
    bench_ok = False
    if bench is None:
        errors.append(f"render_benchmark.json missing or corrupt: {bench_path}")
    else:
        b_ep = str(bench.get("episode_id") or "")
        b_frames = bench.get("frames_total")
        b_bytes = bench.get("output_bytes")
        b_errs: list[str] = []
        if b_ep and b_ep != ep.episode_id:
            b_errs.append(f"benchmark episode_id={b_ep!r} != {ep.episode_id!r}")
        if not isinstance(b_frames, int) or b_frames <= 0:
            b_errs.append(f"benchmark frames_total invalid: {b_frames!r}")
        if mp4_ok and isinstance(b_bytes, int) and b_bytes > 0 and b_bytes != mp4_size:
            b_errs.append(f"benchmark output_bytes={b_bytes} != actual MP4 size={mp4_size}")
        if b_errs:
            errors.extend(b_errs)
        else:
            bench_ok = True
    checks["benchmark_valid"] = bench_ok

    exp_frames = expected_frames if expected_frames is not None else _expected_frames_for_episode(ep, bench)
    if exp_frames is not None and bench and isinstance(bench.get("frames_total"), int):
        if int(bench["frames_total"]) != int(exp_frames):
            checks["benchmark_frame_count_matches"] = False
            errors.append(
                f"benchmark frames_total={bench['frames_total']} != expected timeline frames={exp_frames}"
            )
        else:
            checks["benchmark_frame_count_matches"] = True

    # 3. Intermediate PNG frame completeness (required during stale RENDERING recovery)
    frame_info = count_valid_png_frames(frames_dir, min_bytes=min_png_bytes)
    valid_png_count = int(frame_info["valid_count"])
    if require_frames:
        if exp_frames is None or exp_frames <= 0:
            checks["frames_complete"] = False
            errors.append("Cannot verify frame completeness: expected frame count unknown.")
        else:
            indices: set[int] = frame_info.get("valid_indices") or set()
            missing_indices = [i for i in range(exp_frames) if i not in indices]
            checks["frames_complete"] = len(missing_indices) == 0
            if missing_indices:
                errors.append(
                    f"Incomplete PNG frames: {valid_png_count}/{exp_frames} valid "
                    f"(first missing: {missing_indices[:5]})"
                )
    else:
        checks["frames_complete"] = True

    # 4. FFprobe validation
    probe_summary: dict[str, Any] | None = None
    if mp4_ok:
        try:
            probe = (probe_fn or _default_ffprobe)(mp4_path)
        except Exception as exc:
            checks["ffprobe_valid"] = False
            errors.append(f"ffprobe failed on {mp4_path}: {exc}")
            probe = None

        if probe is not None:
            streams = probe.get("streams") or []
            v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
            a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
            fmt_dur = float((probe.get("format") or {}).get("duration") or 0.0)

            exp_w = int(vid_spec.get("width", 1080))
            exp_h = int(vid_spec.get("height", 1920))
            exp_fps = float(vid_spec.get("fps", 30))
            max_dur = float(vid_spec.get("max_duration_seconds", 90.0))
            exp_vcodec = str(vid_spec.get("expected_probe_codec", "h264"))
            exp_pix = str(vid_spec.get("pix_fmt", "yuv420p"))
            exp_acodec = str(aud_spec.get("codec", "aac"))
            exp_asr = int(aud_spec.get("sample_rate_hz", 48000))
            exp_ach = int(aud_spec.get("channels", 2))
            dur_tol = float(qa_spec.get("duration_tolerance_seconds", 0.25))

            if v_stream is None:
                checks["video_stream"] = False
                errors.append("MP4 missing video stream.")
            else:
                w, h = int(v_stream.get("width") or 0), int(v_stream.get("height") or 0)
                fps_val = _parse_fps(str(v_stream.get("r_frame_rate") or "0"))
                vcodec = str(v_stream.get("codec_name") or "")
                pix_fmt = str(v_stream.get("pix_fmt") or "")
                nb_frames = int(v_stream.get("nb_frames") or 0)
                checks["resolution"] = (w == exp_w and h == exp_h)
                checks["fps"] = abs(fps_val - exp_fps) < 0.05
                checks["video_codec"] = (vcodec == exp_vcodec)
                checks["pix_fmt"] = (pix_fmt == exp_pix)
                checks["video_frame_count"] = (
                    nb_frames > 0 and (exp_frames is None or abs(nb_frames - exp_frames) <= 1)
                )
                if not checks["resolution"]:
                    errors.append(f"Resolution {w}x{h} != {exp_w}x{exp_h}")
                if not checks["fps"]:
                    errors.append(f"FPS {fps_val:.3f} != {exp_fps}")
                if not checks["video_codec"]:
                    errors.append(f"Video codec {vcodec!r} != {exp_vcodec!r}")
                if not checks["pix_fmt"]:
                    errors.append(f"Pixel format {pix_fmt!r} != {exp_pix!r}")
                if not checks["video_frame_count"]:
                    errors.append(f"MP4 nb_frames={nb_frames} != expected {exp_frames}")

            if a_stream is None:
                checks["audio_stream"] = False
                errors.append("MP4 missing audio stream.")
            else:
                acodec = str(a_stream.get("codec_name") or "")
                asr = int(a_stream.get("sample_rate") or 0)
                ach = int(a_stream.get("channels") or 0)
                checks["audio_stream"] = (acodec == exp_acodec and asr == exp_asr and ach == exp_ach)
                if not checks["audio_stream"]:
                    errors.append(f"Audio stream {acodec} {asr}Hz {ach}ch != {exp_acodec} {exp_asr}Hz {exp_ach}ch")

            ref_dur = expected_duration_s
            if ref_dur is None and bench and isinstance(bench.get("duration_seconds"), (int, float)):
                ref_dur = float(bench["duration_seconds"])
            elif ref_dur is None and exp_frames is not None:
                ref_dur = exp_frames / max(1.0, exp_fps)

            checks["duration_valid"] = 0 < fmt_dur <= max_dur + 0.05
            if not checks["duration_valid"]:
                errors.append(f"Duration {fmt_dur:.3f}s out of bounds (0, {max_dur}s]")
            if ref_dur is not None:
                checks["duration_matches"] = abs(fmt_dur - ref_dur) <= (dur_tol + 0.1)
                if not checks["duration_matches"]:
                    errors.append(f"Duration {fmt_dur:.3f}s differs from expected {ref_dur:.3f}s")

            checks["ffprobe_valid"] = all(
                checks.get(k, True)
                for k in (
                    "video_stream",
                    "resolution",
                    "fps",
                    "video_codec",
                    "pix_fmt",
                    "video_frame_count",
                    "audio_stream",
                    "duration_valid",
                    "duration_matches",
                )
            )
            probe_summary = {
                "duration_seconds": round(fmt_dur, 3),
                "video": v_stream,
                "audio": a_stream,
            }
    else:
        checks["ffprobe_valid"] = False

    valid = len(errors) == 0 and all(checks.values())
    return {
        "valid": valid,
        "episode_id": ep.episode_id,
        "mp4_path": str(mp4_path).replace("\\", "/"),
        "mp4_size_bytes": mp4_size,
        "benchmark_path": str(bench_path).replace("\\", "/"),
        "benchmark": bench,
        "expected_frames": exp_frames,
        "valid_png_count": valid_png_count,
        "require_frames": require_frames,
        "checks": checks,
        "errors": errors,
        "probe": probe_summary,
    }


def classify_render_process_state(
    *,
    process_alive: bool,
    returncode: int | None,
    elapsed_since_start_s: float,
    seconds_since_progress: float,
    seconds_since_artifacts_complete: float | None,
    artifacts_valid: bool,
    stage: str = "rendering_frames",
    manifest_state: str = "RENDERING",
    config: WatchdogConfig | None = None,
) -> str:
    """Classify live render state into one of the 6 canonical supervisor categories.

    Returns one of:
    - ``HEALTHY_RENDERING``
    - ``SLOW_HEALTHY_RENDERING``
    - ``POST_COMPLETE_LINGERING``
    - ``STALLED``
    - ``FAILED``
    - ``EXITED_MANIFEST_STALE``
    """
    cfg = config or WatchdogConfig()

    if not process_alive:
        if returncode is not None and returncode != 0:
            return "FAILED"
        if manifest_state in STALE_RENDER_STATES:
            return "EXITED_MANIFEST_STALE"
        return "EXITED_MANIFEST_STALE" if not artifacts_valid else "HEALTHY_RENDERING"

    # Process is STILL alive
    if artifacts_valid:
        if (
            seconds_since_artifacts_complete is not None
            and seconds_since_artifacts_complete >= cfg.post_complete_grace_s
        ):
            return "POST_COMPLETE_LINGERING"
        return "HEALTHY_RENDERING"

    # Protect initial bundle / browser launch startup window
    if elapsed_since_start_s < cfg.startup_grace_s and stage in {
        "starting",
        "initializing",
        "bundling",
        "opening_browser",
        "selecting_composition",
    }:
        return "HEALTHY_RENDERING"

    stall_limit = (
        cfg.ffmpeg_stall_inactivity_s
        if stage == "encoding_ffmpeg"
        else cfg.stall_inactivity_s
    )
    if seconds_since_progress >= stall_limit:
        return "STALLED"
    if seconds_since_progress >= cfg.slow_warning_inactivity_s:
        return "SLOW_HEALTHY_RENDERING"
    return "HEALTHY_RENDERING"


def check_active_renderer_for_episode(
    ep: EpisodeConfig,
    *,
    pid_alive_fn: Callable[[int | None], bool] = is_pid_running,
    cmdline_fn: Callable[[int], tuple[int | None, str] | None] | None = None,
) -> dict[str, Any]:
    """Read-only check whether a previous renderer/FFmpeg process is still actively writing."""
    qa_dir = Path(ep.qa_directory)
    sup = _read_json_safe(qa_dir / "render_supervisor.json")
    hb = _read_json_safe(qa_dir / "render_heartbeat.json")

    candidates: list[tuple[str, int, int | None]] = []
    if sup and isinstance(sup.get("pid"), int) and sup.get("returncode") is None:
        candidates.append(("render_supervisor", int(sup["pid"]), sup.get("parent_pid")))
    if hb and isinstance(hb.get("pid"), int) and hb.get("stage") not in {"completed", "failed"}:
        pid = int(hb["pid"])
        if not any(c[1] == pid for c in candidates):
            candidates.append(("render_heartbeat", pid, hb.get("parent_pid")))

    active_records: list[dict[str, Any]] = []
    for source, pid, ppid in candidates:
        own = inspect_process_ownership(
            pid,
            expected_parent_pid=ppid if isinstance(ppid, int) else None,
            expected_episode_id=ep.episode_id,
            expected_markers=("render-episode.mjs",),
            pid_alive_fn=pid_alive_fn,
            cmdline_fn=cmdline_fn,
        )
        if own["alive"] and own["verified_owned"]:
            active_records.append({"source": source, **own})

    return {
        "active": len(active_records) > 0,
        "active_processes": active_records,
        "supervisor_snapshot": sup,
        "heartbeat_snapshot": hb,
    }


def reconcile_stale_rendering_episode(
    manifest: dict[str, Any],
    ep_cfg: EpisodeConfig,
    *,
    video_config_path: str | Path = DEFAULT_VIDEO_CONFIG_PATH,
    require_frames: bool = True,
    probe_fn: ProbeFn | None = None,
    pid_alive_fn: Callable[[int | None], bool] = is_pid_running,
    cmdline_fn: Callable[[int], tuple[int | None, str] | None] | None = None,
    mutate_manifest: bool = True,
) -> dict[str, Any]:
    """Safely reconcile an episode left in a stale `RENDERING` / cleanup state on resume.

    1. Verifies NO active owned renderer process is still writing to the episode.
    2. Validates `FINAL.mp4` + `render_benchmark.json` + complete PNG frames (when required).
    3. If ALL artifacts are valid -> transitions directly to `RENDERED` (no re-render!).
    4. If artifacts are incomplete/corrupt -> transitions to `RENDER_FAILED` -> `QUEUED`
       so chunked resume renders only missing frames.
    5. Never initiates any TTS request.
    """
    eid = ep_cfg.episode_id
    ep_entry = manifest["episodes"][eid]
    cur_state = str(ep_entry.get("production_status") or "")
    if cur_state not in STALE_RENDER_STATES:
        return {
            "episode_id": eid,
            "action": "noop_not_stale",
            "previous_state": cur_state,
            "new_state": cur_state,
            "rerender_avoided": False,
        }

    active_chk = check_active_renderer_for_episode(
        ep_cfg,
        pid_alive_fn=pid_alive_fn,
        cmdline_fn=cmdline_fn,
    )
    if active_chk["active"]:
        if mutate_manifest and cur_state != "RECOVERY_REQUIRED":
            transition_episode_state(
                manifest,
                eid,
                "RECOVERY_REQUIRED",
                stage="resume_recovery",
                error_message=(
                    f"Active owned renderer process still running for '{eid}': "
                    f"{[p['pid'] for p in active_chk['active_processes']]}. Refusing concurrent resume."
                ),
            )
        return {
            "episode_id": eid,
            "action": "blocked_active_renderer",
            "previous_state": cur_state,
            "new_state": ep_entry["production_status"],
            "active_processes": active_chk["active_processes"],
            "rerender_avoided": False,
        }

    exp_dur = ep_entry.get("duration_seconds")
    val = validate_completed_render_artifacts(
        ep_cfg,
        video_config_path=video_config_path,
        require_frames=require_frames,
        expected_duration_s=float(exp_dur) if isinstance(exp_dur, (int, float)) else None,
        probe_fn=probe_fn,
    )

    if val["valid"]:
        bench = val.get("benchmark") or {}
        if mutate_manifest:
            if cur_state == "RENDERING":
                transition_episode_state(manifest, eid, "RENDER_ARTIFACTS_COMPLETE")
            if ep_entry["production_status"] in {"RENDER_ARTIFACTS_COMPLETE", "RENDER_PROCESS_CLEANUP", "RECOVERY_REQUIRED"}:
                transition_episode_state(
                    manifest,
                    eid,
                    "RENDERED",
                    stage="resume_recovery",
                    error_message=(
                        "Recovered valid completed FINAL.mp4, PNG frames, and render_benchmark.json "
                        "from stale RENDERING state without re-rendering."
                    ),
                )
            ep_entry["mp4_sha256"] = sha256_file(ep_cfg.output_mp4_path)
            if isinstance(bench.get("total_wall_s"), (int, float)):
                ep_entry["render_time_seconds"] = round(float(bench["total_wall_s"]), 2)
        return {
            "episode_id": eid,
            "action": "recovered_to_rendered_without_rerender",
            "previous_state": cur_state,
            "new_state": ep_entry["production_status"] if mutate_manifest else "RENDERED",
            "rerender_avoided": True,
            "validation": val,
        }

    reason = "; ".join(val["errors"][:4]) or "Incomplete render artifacts"
    if mutate_manifest:
        transition_episode_state(
            manifest,
            eid,
            "RENDER_FAILED",
            stage="resume_recovery",
            error_message=f"Recovered from interrupted {cur_state} state (incomplete artifacts: {reason}).",
        )
        transition_episode_state(manifest, eid, "QUEUED")
    return {
        "episode_id": eid,
        "action": "requeued_incomplete_artifacts",
        "previous_state": cur_state,
        "new_state": ep_entry["production_status"] if mutate_manifest else "QUEUED",
        "rerender_avoided": False,
        "validation": val,
    }


@contextlib.contextmanager
def _exclusive_queue_lock(lock_path: Path) -> Iterator[None]:
    """Ensure only ONE sequential render queue process runs per batch."""
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(str(lock_path), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError as exc:
        raise RenderQueueError(
            f"PARALLEL_RENDER_BLOCKED: Active render queue lock exists at {lock_path}. "
            f"Parallel rendering is forbidden (max_parallel_renders={MAX_PARALLEL_RENDERS})."
        ) from exc
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(
                json.dumps(
                    {
                        "pid": os.getpid(),
                        "started_at_utc": utc_now_iso(),
                        "max_parallel_renders": MAX_PARALLEL_RENDERS,
                    }
                )
                + "\n"
            )
        yield
    finally:
        try:
            lock_path.unlink(missing_ok=True)
        except OSError:
            pass


def _staging_mp4_snapshot(mp4_path: Path) -> tuple[int, float]:
    total_size = 0
    max_mtime = 0.0
    if mp4_path.is_file():
        try:
            st = mp4_path.stat()
            total_size += st.st_size
            max_mtime = max(max_mtime, st.st_mtime)
        except OSError:
            pass
    parent = mp4_path.parent
    if parent.is_dir():
        stem = mp4_path.stem
        for cand in parent.glob(f".{stem}.*.tmp.mp4"):
            try:
                st = cand.stat()
                total_size += st.st_size
                max_mtime = max(max_mtime, st.st_mtime)
            except OSError:
                pass
    return total_size, max_mtime


def supervise_render_subprocess(
    ep: EpisodeConfig,
    cmd: list[str],
    *,
    cwd: Path,
    video_config_path: Path = DEFAULT_VIDEO_CONFIG_PATH,
    watchdog: WatchdogConfig | None = None,
    probe_fn: ProbeFn | None = None,
    clock_fn: Callable[[], float] = time.monotonic,
    sleep_fn: Callable[[float], None] = time.sleep,
    popen_factory: Callable[..., subprocess.Popen[Any]] = subprocess.Popen,
) -> dict[str, Any]:
    """Run and supervise a single episode renderer process using inactivity-based watchdog."""
    cfg = watchdog or WatchdogConfig()
    vcfg = load_video_render_config(video_config_path)
    min_png_bytes = int((vcfg.get("remotion") or {}).get("min_valid_png_bytes", 1024))

    qa_dir = Path(ep.qa_directory)
    qa_dir.mkdir(parents=True, exist_ok=True)
    log_path = qa_dir / "render_episode.log"
    hb_path = qa_dir / "render_heartbeat.json"
    sup_path = qa_dir / "render_supervisor.json"
    mp4_path = Path(ep.output_mp4_path)
    bench_path = Path(ep.benchmark_path)
    frames_dir = Path(ep.temp_frames_dir)

    # Clear stale heartbeat from prior run so progress tracking is fresh
    try:
        hb_path.unlink(missing_ok=True)
    except OSError:
        pass

    started_iso = utc_now_iso()
    t0 = clock_fn()
    last_progress_t = t0
    artifacts_complete_since_t: float | None = None

    prev_frame_count = int(count_valid_png_frames(frames_dir, min_bytes=min_png_bytes)["valid_count"])
    prev_log_bytes = 0
    prev_mp4_bytes, prev_mp4_mtime = _staging_mp4_snapshot(mp4_path)
    prev_hb_stamp = ""
    prev_hb_stage = "starting"
    prev_bench_mtime = bench_path.stat().st_mtime if bench_path.is_file() else 0.0

    recovered_from_linger = False
    termination_info: dict[str, Any] | None = None
    last_validation: dict[str, Any] | None = None
    observed_states: list[str] = []

    def _write_supervisor(
        *,
        pid: int | None,
        stage: str,
        frames_done: int,
        frames_total: int | None,
        ffmpeg_status: str,
        classification: str,
        returncode: int | None,
        output_validated: bool,
        manifest_state: str,
        hb_utc: str | None,
        note: str | None = None,
    ) -> None:
        if not observed_states or observed_states[-1] != classification:
            observed_states.append(classification)
        payload = {
            "schema_version": "1.0.0",
            "pid": pid,
            "parent_pid": os.getpid(),
            "episode_id": ep.episode_id,
            "batch_id": ep.batch_id,
            "started_at_utc": started_iso,
            "last_supervisor_poll_utc": utc_now_iso(),
            "last_heartbeat_utc": hb_utc,
            "elapsed_seconds": round(max(0.0, clock_fn() - t0), 2),
            "seconds_since_progress": round(max(0.0, clock_fn() - last_progress_t), 2),
            "stage": stage,
            "frames_completed": frames_done,
            "frames_total": frames_total,
            "ffmpeg_status": ffmpeg_status,
            "child_returncode": returncode,
            "output_validated": output_validated,
            "manifest_state": manifest_state,
            "classification": classification,
            "recovered_from_lingering_node": recovered_from_linger,
            "termination": termination_info,
            "note": note,
        }
        try:
            atomic_write_json(sup_path, payload)
        except OSError:
            pass

    initial_bench_mtime = bench_path.stat().st_mtime if bench_path.is_file() else 0.0
    with log_path.open("w", encoding="utf-8", errors="replace") as log_fh:
        proc = popen_factory(
            cmd,
            cwd=str(cwd),
            stdout=log_fh,
            stderr=subprocess.STDOUT,
        )
        child_pid = proc.pid
        _write_supervisor(
            pid=child_pid,
            stage="starting",
            frames_done=prev_frame_count,
            frames_total=_expected_frames_for_episode(ep),
            ffmpeg_status="pending",
            classification="HEALTHY_RENDERING",
            returncode=None,
            output_validated=False,
            manifest_state="RENDERING",
            hb_utc=None,
        )

        while True:
            rc = proc.poll()
            now = clock_fn()

            hb = _read_json_safe(hb_path)
            hb_utc = str(hb.get("last_heartbeat_utc") or "") if hb else ""
            stage = str(hb.get("stage") or prev_hb_stage) if hb else prev_hb_stage
            ffmpeg_status = str(hb.get("ffmpeg_status") or "pending") if hb else "pending"
            frames_total = (
                int(hb["frames_total"])
                if hb and isinstance(hb.get("frames_total"), int) and hb["frames_total"] > 0
                else _expected_frames_for_episode(ep)
            )

            f_info = count_valid_png_frames(frames_dir, min_bytes=min_png_bytes)
            cur_frames = int(f_info["valid_count"])
            if hb and isinstance(hb.get("frames_completed"), int) and hb["frames_completed"] > cur_frames:
                cur_frames = int(hb["frames_completed"])

            try:
                log_fh.flush()
            except OSError:
                pass
            cur_log_bytes = log_path.stat().st_size if log_path.is_file() else 0
            cur_mp4_bytes, cur_mp4_mtime = _staging_mp4_snapshot(mp4_path)
            cur_bench_mtime = bench_path.stat().st_mtime if bench_path.is_file() else 0.0

            files_changed = (
                cur_frames > prev_frame_count
                or cur_mp4_bytes != prev_mp4_bytes
                or cur_mp4_mtime > prev_mp4_mtime
                or cur_bench_mtime > prev_bench_mtime
            )
            progress_detected = (
                files_changed
                or cur_log_bytes > prev_log_bytes
                or (hb_utc != "" and hb_utc != prev_hb_stamp)
                or stage != prev_hb_stage
            )
            if progress_detected:
                last_progress_t = now
                prev_frame_count = max(prev_frame_count, cur_frames)
                prev_log_bytes = cur_log_bytes
                prev_mp4_bytes = cur_mp4_bytes
                prev_mp4_mtime = cur_mp4_mtime
                prev_bench_mtime = cur_bench_mtime
                if hb_utc:
                    prev_hb_stamp = hb_utc
                prev_hb_stage = stage

            if rc is not None:
                break

            # Probe post-complete lingering ONLY when benchmark was freshly written during THIS run & MP4 exists
            artifacts_valid = False
            bench_is_fresh = cur_bench_mtime > 0 and (
                initial_bench_mtime == 0.0 or cur_bench_mtime > initial_bench_mtime
            )
            hb_says_done = bool(
                hb and hb.get("render_complete") and hb.get("ffmpeg_complete") and hb.get("benchmark_written")
            )
            bench_ready = bench_path.is_file() and mp4_path.is_file() and (bench_is_fresh or hb_says_done)
            if bench_ready and (hb_says_done or (now - last_progress_t) >= min(5.0, cfg.post_complete_grace_s)):
                if last_validation is None or not last_validation.get("valid") or files_changed:
                    last_validation = validate_completed_render_artifacts(
                        ep,
                        video_config_path=video_config_path,
                        require_frames=cfg.require_complete_frames_for_recovery,
                        probe_fn=probe_fn,
                    )
                artifacts_valid = bool(last_validation.get("valid"))
                if artifacts_valid and artifacts_complete_since_t is None:
                    artifacts_complete_since_t = now
            else:
                artifacts_complete_since_t = None

            since_complete = (
                (now - artifacts_complete_since_t) if artifacts_complete_since_t is not None else None
            )
            classification = classify_render_process_state(
                process_alive=True,
                returncode=None,
                elapsed_since_start_s=(now - t0),
                seconds_since_progress=(now - last_progress_t),
                seconds_since_artifacts_complete=since_complete,
                artifacts_valid=artifacts_valid,
                stage=stage,
                manifest_state="RENDERING",
                config=cfg,
            )

            _write_supervisor(
                pid=child_pid,
                stage=stage,
                frames_done=cur_frames,
                frames_total=frames_total,
                ffmpeg_status=ffmpeg_status,
                classification=classification,
                returncode=None,
                output_validated=artifacts_valid,
                manifest_state="RENDER_ARTIFACTS_COMPLETE" if artifacts_valid else "RENDERING",
                hb_utc=hb_utc or None,
            )

            if classification == "POST_COMPLETE_LINGERING":
                ffmpeg_active = ffmpeg_status == "running" or bool(
                    hb and isinstance(hb.get("ffmpeg_pid"), int) and is_pid_running(int(hb["ffmpeg_pid"]))
                )
                termination_info = safe_terminate_owned_process(
                    child_pid,
                    proc=proc,
                    expected_parent_pid=os.getpid(),
                    expected_episode_id=ep.episode_id,
                    allow_terminate=cfg.terminate_on_post_complete_linger,
                    files_still_changing=files_changed,
                    ffmpeg_still_writing=ffmpeg_active,
                )
                if termination_info.get("terminated"):
                    recovered_from_linger = True
                    _write_supervisor(
                        pid=child_pid,
                        stage="completed_after_linger_cleanup",
                        frames_done=cur_frames,
                        frames_total=frames_total,
                        ffmpeg_status="completed",
                        classification="POST_COMPLETE_LINGERING",
                        returncode=proc.poll(),
                        output_validated=True,
                        manifest_state="RENDERED",
                        hb_utc=hb_utc or None,
                        note="Verified completed MP4, PNG frames, and benchmark; terminated lingering child Node PID.",
                    )
                    break
                if not cfg.terminate_on_post_complete_linger:
                    raise RenderStallError(
                        f"POST_COMPLETE_LINGERING for '{ep.episode_id}' (PID {child_pid}): "
                        "render artifacts are complete and validated, but Node.js remained alive "
                        "and terminate_on_post_complete_linger=False.",
                        diagnostics={
                            "classification": classification,
                            "pid": child_pid,
                            "episode_id": ep.episode_id,
                            "artifacts_valid": True,
                            "termination": termination_info,
                        },
                    )

            elif classification == "STALLED":
                termination_info = safe_terminate_owned_process(
                    child_pid,
                    proc=proc,
                    expected_parent_pid=os.getpid(),
                    expected_episode_id=ep.episode_id,
                    allow_terminate=cfg.terminate_on_stall,
                    files_still_changing=files_changed,
                    ffmpeg_still_writing=False,
                )
                diag = {
                    "classification": "STALLED",
                    "pid": child_pid,
                    "episode_id": ep.episode_id,
                    "stage": stage,
                    "frames_completed": cur_frames,
                    "frames_total": frames_total,
                    "seconds_since_progress": round(now - last_progress_t, 2),
                    "termination": termination_info,
                    "observed_states": list(observed_states),
                }
                _write_supervisor(
                    pid=child_pid,
                    stage=stage,
                    frames_done=cur_frames,
                    frames_total=frames_total,
                    ffmpeg_status=ffmpeg_status,
                    classification="STALLED",
                    returncode=proc.poll(),
                    output_validated=False,
                    manifest_state="RENDER_FAILED",
                    hb_utc=hb_utc or None,
                    note=f"True render stall after {diag['seconds_since_progress']}s without progress.",
                )
                raise RenderStallError(
                    f"Render STALLED for '{ep.episode_id}' (PID {child_pid}, stage={stage}, "
                    f"frames={cur_frames}/{frames_total}, inactive={diag['seconds_since_progress']}s).",
                    diagnostics=diag,
                )

            sleep_fn(cfg.poll_interval_s)

    elapsed = round(max(0.0, clock_fn() - t0), 2)
    final_rc = proc.returncode if not recovered_from_linger else 0
    hb_final = _read_json_safe(hb_path)

    if not recovered_from_linger and final_rc != 0:
        tail = log_path.read_text(encoding="utf-8", errors="replace")[-800:] if log_path.is_file() else ""
        _write_supervisor(
            pid=child_pid,
            stage=str((hb_final or {}).get("stage") or "failed"),
            frames_done=prev_frame_count,
            frames_total=_expected_frames_for_episode(ep),
            ffmpeg_status=str((hb_final or {}).get("ffmpeg_status") or "failed"),
            classification="FAILED",
            returncode=final_rc,
            output_validated=False,
            manifest_state="RENDER_FAILED",
            hb_utc=str((hb_final or {}).get("last_heartbeat_utc") or "") or None,
            note=f"Child exited with return code {final_rc}",
        )
        raise RuntimeError(
            f"render-episode.mjs failed for '{ep.episode_id}' (exit {final_rc}): {tail}"
        )

    bench = _read_json_safe(bench_path) or {}
    # Always re-validate final on-disk artifacts after clean child exit so a stale mid-render
    # validation snapshot (e.g. from pre-existing files during an authorized re-render) is NEVER reused.
    if not recovered_from_linger or last_validation is None or not last_validation.get("valid"):
        last_validation = validate_completed_render_artifacts(
            ep,
            video_config_path=video_config_path,
            require_frames=False,
            probe_fn=probe_fn,
        )
    if not last_validation.get("valid"):
        err_str = "; ".join(last_validation.get("errors") or ["Unknown output validation error"])
        _write_supervisor(
            pid=child_pid,
            stage="validation_failed",
            frames_done=prev_frame_count,
            frames_total=_expected_frames_for_episode(ep),
            ffmpeg_status="completed",
            classification="FAILED",
            returncode=final_rc,
            output_validated=False,
            manifest_state="RENDER_FAILED",
            hb_utc=str((hb_final or {}).get("last_heartbeat_utc") or "") or None,
            note=f"Post-exit validation failed: {err_str}",
        )
        raise RuntimeError(
            f"render-episode.mjs exited 0 for '{ep.episode_id}', but output validation failed: {err_str}"
        )

    _write_supervisor(
        pid=child_pid,
        stage="completed",
        frames_done=int(bench.get("frames_total") or prev_frame_count),
        frames_total=int(bench.get("frames_total") or 0) or _expected_frames_for_episode(ep),
        ffmpeg_status="completed",
        classification="POST_COMPLETE_LINGERING" if recovered_from_linger else "HEALTHY_RENDERING",
        returncode=final_rc,
        output_validated=True,
        manifest_state="RENDERED",
        hb_utc=str((hb_final or {}).get("last_heartbeat_utc") or "") or None,
    )
    return {
        "ok": True,
        "output_mp4": ep.output_mp4_path,
        "render_time_seconds": bench.get("total_wall_s", elapsed),
        "benchmark": bench,
        "supervisor_path": str(sup_path).replace("\\", "/"),
        "pid": child_pid,
        "recovered_from_lingering_node": recovered_from_linger,
        "observed_states": observed_states,
        "cleanup_ok": bool((hb_final or {}).get("cleanup_ok", True)),
        "cleanup_errors": list((hb_final or {}).get("cleanup_errors") or []),
    }


def default_remotion_renderer(
    ep: EpisodeConfig,
    *,
    kit_root: Path = CARTOON_KIT_ROOT,
    video_config_path: Path = DEFAULT_VIDEO_CONFIG_PATH,
    temp_root: Path = DEFAULT_REMOTION_TMP_ROOT,
    serve_url: str | None = None,
    watchdog: WatchdogConfig | None = None,
    probe_fn: ProbeFn | None = None,
) -> dict[str, Any]:
    """Invoke and supervise `cartoon-short-kit/scripts/render-episode.mjs --render`."""
    cmd = [
        "node",
        str(kit_root / "scripts" / "render-episode.mjs"),
        "--render",
        "--config",
        str(Path(ep.episode_directory) / "episode_config.json"),
        "--video-config",
        str(video_config_path),
        "--tmp-root",
        str(temp_root),
    ]
    if serve_url:
        cmd.extend(["--serve-url", serve_url])

    return supervise_render_subprocess(
        ep,
        cmd,
        cwd=kit_root,
        video_config_path=video_config_path,
        watchdog=watchdog,
        probe_fn=probe_fn,
    )


def write_render_queue_file(manifest: Mapping[str, Any], batch_dir: Path) -> Path:
    """Emit deterministic `render_queue.json` listing sequential jobs."""
    order = manifest.get("episode_order") or []
    jobs = []
    for pos, eid in enumerate(order, start=1):
        ep = manifest["episodes"][eid]
        jobs.append(
            {
                "queue_position": pos,
                "episode_id": eid,
                "part_number": ep.get("part_number"),
                "composition_id": ep.get("composition_id"),
                "episode_config_path": ep.get("episode_config_path"),
                "output_path": ep.get("output_path"),
                "production_status": ep.get("production_status"),
                "validation_status": ep.get("validation_status"),
                "render_status": ep.get("render_status"),
                "qa_status": ep.get("qa_status"),
            }
        )
    payload = {
        "schema_version": "1.0.0",
        "batch_id": manifest["batch_id"],
        "max_parallel_renders": MAX_PARALLEL_RENDERS,
        "execution_mode": "sequential",
        "total_jobs": len(jobs),
        "jobs": jobs,
    }
    qpath = batch_dir / "render_queue.json"
    atomic_write_json(qpath, payload)
    return qpath


def execute_sequential_render_queue(
    batch_dir: str | Path,
    *,
    renderer_fn: RendererFn | None = None,
    qa_fn: QAFn | None = None,
    continue_on_error: bool = True,
    keep_intermediates: bool | None = None,
    temp_root: Path | None = None,
    video_config_path: Path = DEFAULT_VIDEO_CONFIG_PATH,
    kit_root: Path = CARTOON_KIT_ROOT,
    dry_run: bool = False,
    on_status_change: Callable[[str, str], None] | None = None,
    watchdog: WatchdogConfig | None = None,
    probe_fn: ProbeFn | None = None,
    pid_alive_fn: Callable[[int | None], bool] = is_pid_running,
    cmdline_fn: Callable[[int], tuple[int | None, str] | None] | None = None,
    require_frames_for_recovery: bool = True,
) -> dict[str, Any]:
    """Execute the batch render queue sequentially from Part 1 to Part N."""
    bdir = Path(batch_dir).resolve()
    manifest, mf_path = load_manifest(bdir)

    # Hard gate: ALL episodes MUST be BUILT & VALIDATED before ANY render executes!
    gate_ok, blockers = check_render_queue_gate(manifest)
    if not gate_ok:
        raise RenderQueueError(
            "Cannot start render queue — batch gate blocked:\n  - " + "\n  - ".join(blockers)
        )

    # Verify distinct output MP4 paths (never merge parts into a single MP4!)
    order: list[str] = list(manifest["episode_order"])
    out_paths = [str(Path(manifest["episodes"][eid]["output_path"]).resolve()).lower() for eid in order]
    if len(set(out_paths)) != len(out_paths):
        raise RenderQueueError("Duplicate output MP4 path detected across episodes; each part MUST have its own MP4.")

    eff_temp_root = Path(temp_root or manifest.get("temp_root") or DEFAULT_REMOTION_TMP_ROOT).resolve()
    eff_keep = (
        bool(manifest.get("keep_intermediates", False))
        if keep_intermediates is None
        else bool(keep_intermediates)
    )

    if dry_run:
        plan_jobs = []
        for pos, eid in enumerate(order, start=1):
            ep = manifest["episodes"][eid]
            st = ep.get("production_status")
            skip = st == "QA_PASSED" and Path(ep["output_path"]).is_file()
            action = "skip_already_qa_passed" if skip else "would_render_and_qa"
            if st in STALE_RENDER_STATES:
                ep_cfg = EpisodeConfig.load(ep["episode_config_path"])
                rec = reconcile_stale_rendering_episode(
                    manifest,
                    ep_cfg,
                    video_config_path=video_config_path,
                    require_frames=require_frames_for_recovery,
                    probe_fn=probe_fn,
                    pid_alive_fn=pid_alive_fn,
                    cmdline_fn=cmdline_fn,
                    mutate_manifest=False,
                )
                action = f"would_{rec['action']}"
            plan_jobs.append(
                {
                    "queue_position": pos,
                    "episode_id": eid,
                    "composition_id": ep["composition_id"],
                    "output_path": ep["output_path"],
                    "action": action,
                    "current_status": st,
                }
            )
        return {
            "batch_id": manifest["batch_id"],
            "dry_run": True,
            "execution_mode": "sequential",
            "max_parallel_renders": MAX_PARALLEL_RENDERS,
            "jobs": plan_jobs,
        }

    r_fn = renderer_fn or (
        lambda cfg: default_remotion_renderer(
            cfg,
            kit_root=kit_root,
            video_config_path=video_config_path,
            temp_root=eff_temp_root,
            watchdog=watchdog,
            probe_fn=probe_fn,
        )
    )
    q_fn = qa_fn or (
        lambda cfg, exp_d: run_episode_qa(
            cfg,
            video_config_path=video_config_path,
            expected_duration_s=exp_d,
        )
    )

    lock_path = bdir / ".render_queue.lock"
    executed_order: list[str] = []
    skipped_order: list[str] = []
    recovered_without_rerender: list[str] = []
    failed_order: list[str] = []
    cleanup_results: list[dict[str, Any]] = []
    recovery_records: list[dict[str, Any]] = []

    with _exclusive_queue_lock(lock_path):
        # Reconcile stale interrupted episodes safely BEFORE queueing pending ones
        for eid in order:
            ep_entry = manifest["episodes"][eid]
            st = ep_entry["production_status"]
            if st in {"VALIDATED", "RENDER_FAILED", "QA_FAILED", "FAILED"}:
                transition_episode_state(manifest, eid, "QUEUED")
                if on_status_change:
                    on_status_change(eid, "QUEUED")
            elif st in STALE_RENDER_STATES:
                ep_cfg = EpisodeConfig.load(ep_entry["episode_config_path"])
                rec = reconcile_stale_rendering_episode(
                    manifest,
                    ep_cfg,
                    video_config_path=video_config_path,
                    require_frames=require_frames_for_recovery,
                    probe_fn=probe_fn,
                    pid_alive_fn=pid_alive_fn,
                    cmdline_fn=cmdline_fn,
                    mutate_manifest=True,
                )
                recovery_records.append(rec)
                if rec["action"] == "recovered_to_rendered_without_rerender":
                    recovered_without_rerender.append(eid)
                    if on_status_change:
                        on_status_change(eid, "RENDERED")
                elif rec["action"] == "requeued_incomplete_artifacts":
                    if on_status_change:
                        on_status_change(eid, "QUEUED")
                elif rec["action"] == "blocked_active_renderer":
                    if on_status_change:
                        on_status_change(eid, "RECOVERY_REQUIRED")
            elif st == "QA_RUNNING":
                # Interrupted during QA -> re-run QA safely without re-rendering if MP4 exists
                transition_episode_state(
                    manifest,
                    eid,
                    "RECOVERY_REQUIRED",
                    stage="resume_recovery",
                    error_message="Interrupted during QA_RUNNING; recovering to re-run QA.",
                )
                if Path(ep_entry["output_path"]).is_file():
                    transition_episode_state(manifest, eid, "RENDERED")
                else:
                    transition_episode_state(manifest, eid, "QUEUED")
        save_manifest(manifest, mf_path)
        write_render_queue_file(manifest, bdir)

        for eid in order:
            ep_entry = manifest["episodes"][eid]
            ep_cfg = EpisodeConfig.load(ep_entry["episode_config_path"])

            # Never start/touch an episode whose active owned renderer is still running!
            if ep_entry["production_status"] == "RECOVERY_REQUIRED":
                failed_order.append(eid)
                if not continue_on_error:
                    break
                continue

            # Resume-safe skip for already verified episodes
            if ep_entry["production_status"] == "QA_PASSED":
                mp4_p = Path(ep_cfg.output_mp4_path)
                if mp4_p.is_file() and mp4_p.stat().st_size > 0:
                    exp_hash = ep_entry.get("mp4_sha256")
                    if not exp_hash or sha256_file(mp4_p) == exp_hash:
                        skipped_order.append(eid)
                        continue

            # Ensure previously RENDERED / recovered episode goes straight to QA without re-rendering
            need_render = ep_entry["production_status"] != "RENDERED" or not Path(ep_cfg.output_mp4_path).is_file()

            if need_render:
                if ep_entry["production_status"] == "RENDERED":
                    transition_episode_state(
                        manifest,
                        eid,
                        "QA_FAILED",
                        stage="render_precheck",
                        error_message="Expected MP4 missing; re-queueing render.",
                    )
                    transition_episode_state(manifest, eid, "QUEUED")
                transition_episode_state(manifest, eid, "RENDERING")
                save_manifest(manifest, mf_path)
                write_render_queue_file(manifest, bdir)
                if on_status_change:
                    on_status_change(eid, "RENDERING")

                t0 = time.monotonic()
                try:
                    render_res = r_fn(ep_cfg)
                    rt = render_res.get("render_time_seconds")
                    ep_entry["render_time_seconds"] = round(
                        float(rt) if isinstance(rt, (int, float)) else (time.monotonic() - t0), 2
                    )
                    if not Path(ep_cfg.output_mp4_path).is_file():
                        raise RuntimeError(f"Renderer exited OK but MP4 missing: {ep_cfg.output_mp4_path}")
                    ep_entry["mp4_sha256"] = sha256_file(ep_cfg.output_mp4_path)
                    transition_episode_state(manifest, eid, "RENDER_ARTIFACTS_COMPLETE")
                    transition_episode_state(manifest, eid, "RENDER_PROCESS_CLEANUP")
                    transition_episode_state(manifest, eid, "RENDERED")
                    save_manifest(manifest, mf_path)
                    if on_status_change:
                        on_status_change(eid, "RENDERED")
                except Exception as exc:
                    ep_entry["render_time_seconds"] = round(time.monotonic() - t0, 2)
                    transition_episode_state(
                        manifest,
                        eid,
                        "RENDER_FAILED",
                        stage="render",
                        error_message=str(exc),
                    )
                    # NEVER delete intermediates of a failed episode!
                    save_manifest(manifest, mf_path)
                    write_render_queue_file(manifest, bdir)
                    failed_order.append(eid)
                    if on_status_change:
                        on_status_change(eid, "RENDER_FAILED")
                    if not continue_on_error:
                        break
                    continue

            # Run automated QA immediately after render reaches valid RENDERED state
            try:
                transition_episode_state(manifest, eid, "QA_RUNNING")
                save_manifest(manifest, mf_path)
                exp_dur = ep_entry.get("duration_seconds")
                qa_res = q_fn(ep_cfg, float(exp_dur) if isinstance(exp_dur, (int, float)) else None)
                if qa_res.get("passed"):
                    if qa_res.get("format_duration_s") is not None:
                        ep_entry["duration_seconds"] = qa_res["format_duration_s"]
                    if qa_res.get("video") or qa_res.get("audio"):
                        ep_entry["video_specs"] = {
                            "video": qa_res.get("video"),
                            "audio": qa_res.get("audio"),
                            "size_bytes": qa_res.get("size_bytes"),
                            "size_mb": qa_res.get("size_mb"),
                        }
                    if qa_res.get("mp4_sha256"):
                        ep_entry["mp4_sha256"] = qa_res["mp4_sha256"]
                    transition_episode_state(manifest, eid, "QA_PASSED")
                    executed_order.append(eid)
                    if on_status_change:
                        on_status_change(eid, "QA_PASSED")
                    # Safe intermediate cleanup ONLY after QA_PASSED
                    cl = cleanup_episode_intermediates(
                        batch_id=manifest["batch_id"],
                        episode_id=eid,
                        episode_entry=ep_entry,
                        temp_root=eff_temp_root,
                        keep_intermediates=eff_keep,
                        dry_run=False,
                    )
                    if cl["action"] == "deleted":
                        ep_entry["intermediates_cleaned"] = True
                    cleanup_results.append(cl)
                else:
                    fail_msg = "; ".join(str(x) for x in (qa_res.get("failures") or ["QA failed"]))
                    transition_episode_state(
                        manifest,
                        eid,
                        "QA_FAILED",
                        stage="qa",
                        error_message=fail_msg,
                    )
                    failed_order.append(eid)
                    if on_status_change:
                        on_status_change(eid, "QA_FAILED")
                    if not continue_on_error:
                        save_manifest(manifest, mf_path)
                        write_render_queue_file(manifest, bdir)
                        break
            except Exception as exc:
                if ep_entry["production_status"] in {"RENDERED", "QA_RUNNING"}:
                    transition_episode_state(
                        manifest,
                        eid,
                        "QA_FAILED",
                        stage="qa",
                        error_message=str(exc),
                    )
                failed_order.append(eid)
                if on_status_change:
                    on_status_change(eid, "QA_FAILED")
                if not continue_on_error:
                    save_manifest(manifest, mf_path)
                    write_render_queue_file(manifest, bdir)
                    break

            save_manifest(manifest, mf_path)
            write_render_queue_file(manifest, bdir)

    return {
        "batch_id": manifest["batch_id"],
        "batch_status": manifest["batch_status"],
        "execution_mode": "sequential",
        "max_parallel_renders": MAX_PARALLEL_RENDERS,
        "executed_qa_passed": executed_order,
        "skipped_already_qa_passed": skipped_order,
        "recovered_without_rerender": recovered_without_rerender,
        "recovery_records": recovery_records,
        "failed": failed_order,
        "all_verified": manifest["batch_status"] == "COMPLETED_VERIFIED",
        "cleanup": cleanup_results,
    }
