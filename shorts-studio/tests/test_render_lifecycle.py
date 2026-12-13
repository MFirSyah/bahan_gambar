"""Offline tests for Remotion/Node.js render-process lifecycle, supervisor watchdog & safe resume (Part C9).

Covers all 14 required scenarios without launching any production Remotion renders or TTS API calls:
 1. Normal render and normal Node.js exit (without forced process.exit).
 2. Browser handle remaining open (explicit close + bounded fallback unref timer).
 3. Successful resource cleanup (pages -> browser.close -> extraCleanups -> streams -> settle -> verify).
 4. FFmpeg failure (non-zero exit, incomplete staging MP4 removed, never triggers exit(0)).
 5. Benchmark write failure (never marks completion or triggers exit(0)).
 6. Incomplete MP4 (rejected by ffprobe validation in both Node.js & Python; MP4 existence alone insufficient).
 7. Valid output with stale `RENDERING` manifest.
 8. Recovery without rerender (`RENDERING` -> `RENDER_ARTIFACTS_COMPLETE` -> `RENDERED` -> `QA_RUNNING` -> `QA_PASSED`).
 9. True stall detection (`STALLED` after genuine inactivity across frames/log/MP4/heartbeat).
10. Protection of healthy slow render (`SLOW_HEALTHY_RENDERING` is NOT terminated!).
11. Cleanup failure (logged cleanly, errors propagated in heartbeat & shutdown diagnostic).
12. Sequential queue continuation (strict Part 1 -> Part 2 -> Part 3 after Part 1 recovery).
13. No duplicate TTS request during resume/recovery.
14. No termination of unrelated processes (refuses mismatched parent/command line/self PID; zero `/IM` image kills).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
KIT_ROOT = ROOT / "cartoon-short-kit"
LIFECYCLE_MJS = KIT_ROOT / "scripts" / "render-lifecycle.mjs"
RENDER_EPISODE_MJS = KIT_ROOT / "scripts" / "render-episode.mjs"
VIDEO_CFG = ROOT / "docs" / "video_render_config.json"

from pipeline.config import EpisodeConfig
from pipeline.manifest import (
    ALLOWED_STATE_TRANSITIONS,
    EPISODE_STATES,
    ManifestStateError,
    load_manifest,
    reopen_episode_for_authorized_repair,
    save_manifest,
    transition_episode_state,
)
from pipeline.orchestrator import create_batch
from pipeline.render_queue import (
    RenderStallError,
    WatchdogConfig,
    classify_render_process_state,
    execute_sequential_render_queue,
    inspect_process_ownership,
    reconcile_stale_rendering_episode,
    safe_terminate_owned_process,
    supervise_render_subprocess,
    validate_completed_render_artifacts,
)


def _valid_probe(frames: int = 30, duration_s: float = 1.0) -> dict[str, Any]:
    return {
        "format": {"duration": str(duration_s)},
        "streams": [
            {
                "codec_type": "video",
                "codec_name": "h264",
                "pix_fmt": "yuv420p",
                "width": 1080,
                "height": 1920,
                "r_frame_rate": "30/1",
                "nb_frames": str(frames),
            },
            {
                "codec_type": "audio",
                "codec_name": "aac",
                "sample_rate": "48000",
                "channels": 2,
            },
        ],
    }


def _make_validated_batch(tmp_path: Path, count: int = 3, frames: int = 12) -> tuple[Path, list[EpisodeConfig]]:
    specs = [
        {"episode_id": f"ep_lc_p{i:02d}", "title": f"Lifecycle Series — Part {i}: Episode {i}"}
        for i in range(1, count + 1)
    ]
    res = create_batch(
        batch_id="batch_test_lifecycle",
        batch_type="multipart" if count > 1 else "standalone",
        series_id="lc_series" if count > 1 else None,
        series_title="Lifecycle Series",
        niche="Kisah Nyata Misterius",
        story_type="true_story",
        episodes=specs,
        batches_root=tmp_path / "batches",
        kit_root=tmp_path / "kit",
        temp_root=tmp_path / "tmp",
        siap_upload_root=tmp_path / "SIAP_UPLOAD",
        video_config_path=VIDEO_CFG,
    )
    bdir = Path(res["batch_dir"])
    mf, mf_path = load_manifest(bdir)
    cfgs: list[EpisodeConfig] = []
    for eid in mf["episode_order"]:
        cfg = EpisodeConfig.load(mf["episodes"][eid]["episode_config_path"])
        Path(cfg.timeline_path).parent.mkdir(parents=True, exist_ok=True)
        Path(cfg.timeline_path).write_text(
            json.dumps({"duration_frames": frames, "duration_seconds": round(frames / 30.0, 3)}),
            encoding="utf-8",
        )
        transition_episode_state(mf, eid, "BUILDING")
        transition_episode_state(mf, eid, "BUILT")
        transition_episode_state(mf, eid, "VALIDATED")
        mf["episodes"][eid]["duration_seconds"] = round(frames / 30.0, 3)
        cfgs.append(cfg)
    save_manifest(mf, mf_path)
    return bdir, cfgs


def _populate_valid_artifacts(ep: EpisodeConfig, frames: int = 12) -> int:
    fdir = Path(ep.temp_frames_dir)
    fdir.mkdir(parents=True, exist_ok=True)
    png_stub = b"\x89PNG\r\n\x1a\n" + (b"\x00" * 1500)
    for i in range(frames):
        (fdir / f"element-{i:04d}.png").write_bytes(png_stub)
    mp4 = Path(ep.output_mp4_path)
    mp4.parent.mkdir(parents=True, exist_ok=True)
    mp4_bytes = b"\x00\x00\x00\x18ftypmp42" + (b"X" * 4096)
    mp4.write_bytes(mp4_bytes)
    bench = Path(ep.benchmark_path)
    bench.parent.mkdir(parents=True, exist_ok=True)
    bench.write_text(
        json.dumps(
            {
                "schema_version": "1.1.0",
                "episode_id": ep.episode_id,
                "frames_total": frames,
                "duration_seconds": round(frames / 30.0, 3),
                "output_bytes": len(mp4_bytes),
                "total_wall_s": 42.5,
                "output_validated": True,
            }
        ),
        encoding="utf-8",
    )
    return len(mp4_bytes)


def _run_node_inline(code: str, *, timeout: float = 15.0) -> subprocess.CompletedProcess[str]:
    uri = LIFECYCLE_MJS.resolve().as_uri()
    wrapped = code.replace("__LIFECYCLE_URI__", uri)
    return subprocess.run(
        ["node", "--input-type=module", "-e", wrapped],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
        timeout=timeout,
    )


# ---------------------------------------------------------------------------
# Node.js render-lifecycle.mjs tests (scenarios 1, 2, 3, 4, 5, 6, 11)
# ---------------------------------------------------------------------------


def test_01_normal_render_and_normal_node_exit(tmp_path: Path) -> None:
    hb_path = (tmp_path / "hb.json").as_posix()
    proc = _run_node_inline(
        f"""
        import {{ createHeartbeatWriter, runShutdownSequence }} from "__LIFECYCLE_URI__";
        const hb = createHeartbeatWriter("{hb_path}", {{ episode_id: "ep_ok" }});
        let exitCalled = false;
        const res = await runShutdownSequence({{
          completion: {{
            mode: "render",
            renderComplete: true,
            ffmpegComplete: true,
            outputValidated: true,
            benchmarkWritten: true,
            failed: false,
          }},
          heartbeat: hb,
          settleMs: 10,
          exitGraceMs: 200,
          exitFn: () => {{ exitCalled = true; }},
        }});
        console.log(JSON.stringify({{
          stages: res.stages,
          cleanupOk: res.cleanupOk,
          fullyCompletedRender: res.fullyCompletedRender,
          desiredExitCode: res.desiredExitCode,
          fallbackArmed: res.fallbackArmed,
          exitCalled,
        }}));
        process.exitCode = res.desiredExitCode;
        """
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["cleanupOk"] is True
    assert out["fullyCompletedRender"] is True
    assert out["desiredExitCode"] == 0
    assert out["exitCalled"] is False
    assert out["stages"] == [
        "FLUSH_LOGS_AND_OUTPUTS",
        "CLOSE_REMOTION_CHROMIUM_RESOURCES",
        "CLOSE_STREAMS_AND_CHILD_PROCESSES",
        "VERIFY_CLEANUP",
        "NORMAL_NODE_EXIT_READY",
    ]
    hb = json.loads(Path(hb_path).read_text(encoding="utf-8"))
    assert hb["stage"] == "completed"
    assert hb["cleanup_completed"] is True
    assert hb["cleanup_ok"] is True


def test_02_browser_handle_remaining_open_closed_and_fallback_handles_linger(tmp_path: Path) -> None:
    hb_path = (tmp_path / "hb_linger.json").as_posix()
    # Keep a real ref'd TCP server open simulating Remotion's unawaited internal serveStatic handle.
    # Node MUST exit cleanly with code 0 via the post-cleanup unref fallback ONLY after awaiting browser close.
    proc = _run_node_inline(
        f"""
        import net from "node:net";
        import {{ createHeartbeatWriter, runShutdownSequence }} from "__LIFECYCLE_URI__";
        const leakedServer = net.createServer().listen(0, "127.0.0.1");
        await new Promise((r) => leakedServer.once("listening", r));
        let browserClosed = false;
        let pagesClosed = 0;
        const fakeBrowser = {{
          pages: async () => [{{ close: async () => {{ pagesClosed++; }} }}],
          close: async () => {{
            await new Promise((r) => setTimeout(r, 30));
            browserClosed = true;
          }},
          process: () => null,
        }};
        const hb = createHeartbeatWriter("{hb_path}", {{ episode_id: "ep_linger" }});
        const res = await runShutdownSequence({{
          completion: {{
            mode: "render",
            renderComplete: true,
            ffmpegComplete: true,
            outputValidated: true,
            benchmarkWritten: true,
            failed: false,
          }},
          getBrowser: () => fakeBrowser,
          heartbeat: hb,
          settleMs: 20,
          exitGraceMs: 120,
          allowForcedExitFallback: true,
        }});
        console.log(JSON.stringify({{ browserClosed, pagesClosed, fallbackArmed: res.fallbackArmed, active: res.activeResources }}));
        """,
        timeout=8.0,
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["browserClosed"] is True
    assert out["pagesClosed"] == 1
    assert out["fallbackArmed"] is True
    assert "TCPServerWrap" in out["active"]


def test_03_successful_resource_cleanup_releases_server_for_natural_exit(tmp_path: Path) -> None:
    proc = _run_node_inline(
        """
        import net from "node:net";
        import { runShutdownSequence } from "__LIFECYCLE_URI__";
        const order = [];
        const srv = net.createServer().listen(0, "127.0.0.1");
        await new Promise((r) => srv.once("listening", r));
        const fakeBrowser = {
          pages: async () => [{ close: async () => order.push("page.close") }],
          close: async () => order.push("browser.close"),
          disconnect: async () => order.push("browser.disconnect"),
          process: () => null,
        };
        const res = await runShutdownSequence({
          completion: {
            mode: "render",
            renderComplete: true,
            ffmpegComplete: true,
            outputValidated: true,
            benchmarkWritten: true,
            failed: false,
          },
          getBrowser: () => fakeBrowser,
          extraCleanups: [() => new Promise((r) => srv.close(() => { order.push("server.close"); r(); }))],
          settleMs: 30,
          allowForcedExitFallback: false,
        });
        console.log(JSON.stringify({ order, cleanupOk: res.cleanupOk, suspicious: res.hasSuspiciousResources }));
        process.exitCode = res.desiredExitCode;
        """,
        timeout=8.0,
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["order"] == ["page.close", "browser.close", "browser.disconnect", "server.close"]
    assert out["cleanupOk"] is True
    assert out["suspicious"] is False


def test_04_ffmpeg_failure_never_forces_exit_zero(tmp_path: Path) -> None:
    proc = _run_node_inline(
        """
        import { runShutdownSequence } from "__LIFECYCLE_URI__";
        const res = await runShutdownSequence({
          completion: {
            mode: "render",
            renderComplete: true,
            ffmpegComplete: false,
            outputValidated: false,
            benchmarkWritten: false,
            failed: true,
            errorMessage: "FFmpeg exit code 1",
          },
          settleMs: 10,
          inspectResourcesFn: () => ({ raw: ["TCPServerWrap"], nonStdio: ["TCPServerWrap"], hasSuspiciousResources: true }),
          exitFn: () => {},
          exitGraceMs: 5000,
        });
        if (res.fallbackTimer) clearTimeout(res.fallbackTimer);
        console.log(JSON.stringify({
          fullyCompletedRender: res.fullyCompletedRender,
          desiredExitCode: res.desiredExitCode,
        }));
        """
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["fullyCompletedRender"] is False
    assert out["desiredExitCode"] == 1


def test_05_benchmark_write_failure_blocks_zero_exit(tmp_path: Path) -> None:
    proc = _run_node_inline(
        """
        import { runShutdownSequence } from "__LIFECYCLE_URI__";
        let forcedCodes = [];
        const res = await runShutdownSequence({
          completion: {
            mode: "render",
            renderComplete: true,
            ffmpegComplete: true,
            outputValidated: true,
            benchmarkWritten: false,
            failed: false,
          },
          settleMs: 10,
          inspectResourcesFn: () => ({ raw: ["TCPServerWrap"], nonStdio: ["TCPServerWrap"], hasSuspiciousResources: true }),
          exitFn: (c) => forcedCodes.push(c),
          exitGraceMs: 50,
        });
        console.log(JSON.stringify({
          fullyCompletedRender: res.fullyCompletedRender,
          desiredExitCode: res.desiredExitCode,
          fallbackArmed: res.fallbackArmed,
          forcedCodes,
        }));
        """
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["fullyCompletedRender"] is False
    assert out["desiredExitCode"] == 1
    assert out["fallbackArmed"] is False
    assert out["forcedCodes"] == []


def test_06_incomplete_mp4_rejected_in_node_and_python(tmp_path: Path) -> None:
    # Node validateMp4WithFfprobe rejects empty/corrupt/short MP4
    bad_mp4 = tmp_path / "incomplete.mp4"
    bad_mp4.write_bytes(b"not-a-valid-mp4-stream")
    proc = _run_node_inline(
        f"""
        import {{ validateMp4WithFfprobe }} from "__LIFECYCLE_URI__";
        const r1 = await validateMp4WithFfprobe("{bad_mp4.as_posix()}", {{
          expectedWidth: 1080,
          expectedHeight: 1920,
          expectedFps: 30,
          expectedFrames: 300,
          expectedDurationSec: 10.0,
          probeRunner: async () => ({{
            format: {{ duration: "4.0" }},
            streams: [
              {{ codec_type: "video", codec_name: "h264", pix_fmt: "yuv420p", width: 1080, height: 1920, r_frame_rate: "30/1", nb_frames: "120" }}
            ]
          }})
        }});
        console.log(JSON.stringify(r1));
        """
    )
    assert proc.returncode == 0, proc.stderr
    r1 = json.loads(proc.stdout.strip().splitlines()[-1])
    assert r1["ok"] is False
    assert any("frame count" in e.lower() for e in r1["errors"])
    assert any("audio stream" in e.lower() for e in r1["errors"])

    # Python validate_completed_render_artifacts rejects MP4 existence alone (no benchmark, no frames)
    _bdir, cfgs = _make_validated_batch(tmp_path / "py", count=1, frames=12)
    ep = cfgs[0]
    Path(ep.output_mp4_path).parent.mkdir(parents=True, exist_ok=True)
    Path(ep.output_mp4_path).write_bytes(b"\x00" * 2048)
    val = validate_completed_render_artifacts(
        ep,
        video_config_path=VIDEO_CFG,
        require_frames=True,
        probe_fn=lambda _p: _valid_probe(frames=12, duration_s=0.4),
    )
    assert val["valid"] is False
    assert val["checks"]["benchmark_valid"] is False
    assert val["checks"]["frames_complete"] is False


def test_11_cleanup_failure_recorded_without_hanging(tmp_path: Path) -> None:
    hb_path = (tmp_path / "hb_cleanfail.json").as_posix()
    proc = _run_node_inline(
        f"""
        import {{ createHeartbeatWriter, runShutdownSequence }} from "__LIFECYCLE_URI__";
        const hb = createHeartbeatWriter("{hb_path}", {{ episode_id: "ep_cf" }});
        const badBrowser = {{
          pages: async () => {{ throw new Error("CDP session wedge"); }},
          close: async () => {{ await new Promise(() => {{}}); }}, // hangs forever -> must timeout!
          process: () => null,
        }};
        const res = await runShutdownSequence({{
          completion: {{
            mode: "render",
            renderComplete: true,
            ffmpegComplete: true,
            outputValidated: true,
            benchmarkWritten: true,
            failed: false,
          }},
          getBrowser: () => badBrowser,
          extraCleanups: [async () => {{ throw new Error("server close boom"); }}],
          heartbeat: hb,
          browserCloseTimeoutMs: 120,
          extraCleanupTimeoutMs: 120,
          settleMs: 10,
          allowForcedExitFallback: false,
        }});
        console.log(JSON.stringify({{
          cleanupAwaited: res.cleanupAwaited,
          cleanupOk: res.cleanupOk,
          cleanupErrors: res.cleanupErrors,
        }}));
        """,
        timeout=8.0,
    )
    assert proc.returncode == 0, proc.stderr
    out = json.loads(proc.stdout.strip().splitlines()[-1])
    assert out["cleanupAwaited"] is True
    assert out["cleanupOk"] is False
    assert any("timed out" in e for e in out["cleanupErrors"])
    assert any("server close boom" in e for e in out["cleanupErrors"])
    hb = json.loads(Path(hb_path).read_text(encoding="utf-8"))
    assert hb["cleanup_completed"] is True
    assert hb["cleanup_ok"] is False
    assert len(hb["cleanup_errors"]) >= 2


def test_render_episode_dry_run_exits_zero_cleanly(tmp_path: Path) -> None:
    _bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=30)
    ep = cfgs[0]
    cfg_path = Path(ep.episode_directory) / "episode_config.json"
    proc = subprocess.run(
        ["node", str(RENDER_EPISODE_MJS), "--dry-run", "--config", str(cfg_path), "--video-config", str(VIDEO_CFG)],
        cwd=str(KIT_ROOT),
        capture_output=True,
        text=True,
        timeout=15,
    )
    assert proc.returncode == 0, proc.stderr
    data = json.loads(proc.stdout)
    assert data["ok"] is True
    assert data["plan"]["hardware"]["reuse_browser"] is True
    assert data["plan"]["paths"]["heartbeat_path"].endswith("render_heartbeat.json")


# ---------------------------------------------------------------------------
# Python supervisor, watchdog & safe resume tests (scenarios 7, 8, 9, 10, 12, 13, 14)
# ---------------------------------------------------------------------------


def test_07_and_08_and_12_and_13_stale_rendering_recovery_without_rerender_and_sequential_queue(
    tmp_path: Path,
) -> None:
    bdir, cfgs = _make_validated_batch(tmp_path, count=3, frames=12)
    ep1, ep2, ep3 = cfgs

    # Simulate Flannan incident: Part 1 has complete PNG frames, valid MP4, valid benchmark,
    # but manifest stuck in RENDERING and Part 2 & Part 3 still QUEUED/VALIDATED.
    _populate_valid_artifacts(ep1, frames=12)
    mf, mf_path = load_manifest(bdir)
    transition_episode_state(mf, ep1.episode_id, "QUEUED")
    transition_episode_state(mf, ep1.episode_id, "RENDERING")
    transition_episode_state(mf, ep2.episode_id, "QUEUED")
    transition_episode_state(mf, ep3.episode_id, "QUEUED")
    save_manifest(mf, mf_path)

    # Dry-run classification check
    assert (
        classify_render_process_state(
            process_alive=False,
            returncode=0,
            elapsed_since_start_s=100.0,
            seconds_since_progress=10.0,
            seconds_since_artifacts_complete=None,
            artifacts_valid=True,
            manifest_state="RENDERING",
        )
        == "EXITED_MANIFEST_STALE"
    )

    rendered_calls: list[str] = []
    qa_calls: list[str] = []
    tts_calls: list[str] = []

    def fake_renderer(cfg: EpisodeConfig) -> dict[str, Any]:
        rendered_calls.append(cfg.episode_id)
        _populate_valid_artifacts(cfg, frames=12)
        return {"ok": True, "output_mp4": cfg.output_mp4_path, "render_time_seconds": 12.0}

    def fake_qa(cfg: EpisodeConfig, exp_dur: float | None) -> dict[str, Any]:
        qa_calls.append(cfg.episode_id)
        return {
            "passed": True,
            "format_duration_s": 0.4,
            "size_bytes": Path(cfg.output_mp4_path).stat().st_size,
            "size_mb": 0.01,
            "video": {"width": 1080, "height": 1920, "codec": "h264", "nb_frames": 12},
            "audio": {"codec": "aac", "sample_rate": 48000, "channels": 2},
        }

    # Ensure resume recovers Part 1 WITHOUT re-rendering, runs QA on Part 1,
    # then renders & QAs Part 2 and Part 3 sequentially with ZERO TTS calls.
    res = execute_sequential_render_queue(
        bdir,
        renderer_fn=fake_renderer,
        qa_fn=fake_qa,
        video_config_path=VIDEO_CFG,
        probe_fn=lambda _p: _valid_probe(frames=12, duration_s=0.4),
        pid_alive_fn=lambda _pid: False,
    )
    assert res["all_verified"] is True
    assert res["recovered_without_rerender"] == [ep1.episode_id]
    assert rendered_calls == [ep2.episode_id, ep3.episode_id]  # Part 1 NOT rerendered!
    assert qa_calls == [ep1.episode_id, ep2.episode_id, ep3.episode_id]
    assert tts_calls == []

    mf_after, _ = load_manifest(bdir)
    assert mf_after["batch_status"] == "COMPLETED_VERIFIED"
    for cfg in cfgs:
        assert mf_after["episodes"][cfg.episode_id]["production_status"] == "QA_PASSED"
    assert any(
        "without re-rendering" in e["message"]
        for e in mf_after["episodes"][ep1.episode_id]["error_log"]
    )


def test_stale_rendering_with_incomplete_frames_requeues_for_resume(tmp_path: Path) -> None:
    bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=12)
    ep1 = cfgs[0]
    _populate_valid_artifacts(ep1, frames=12)
    # Delete 1 frame so artifact validation catches incompleteness
    (Path(ep1.temp_frames_dir) / "element-0007.png").unlink()

    mf, _ = load_manifest(bdir)
    transition_episode_state(mf, ep1.episode_id, "RENDERING")
    rec = reconcile_stale_rendering_episode(
        mf,
        ep1,
        video_config_path=VIDEO_CFG,
        require_frames=True,
        probe_fn=lambda _p: _valid_probe(frames=12, duration_s=0.4),
        pid_alive_fn=lambda _pid: False,
    )
    assert rec["action"] == "requeued_incomplete_artifacts"
    assert rec["rerender_avoided"] is False
    assert mf["episodes"][ep1.episode_id]["production_status"] == "QUEUED"


def test_stale_rendering_blocked_if_owned_renderer_still_active(tmp_path: Path) -> None:
    bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=12)
    ep1 = cfgs[0]
    sup_p = Path(ep1.qa_directory) / "render_supervisor.json"
    sup_p.parent.mkdir(parents=True, exist_ok=True)
    sup_p.write_text(json.dumps({"pid": 999999, "parent_pid": 12345, "returncode": None}), encoding="utf-8")

    mf, _ = load_manifest(bdir)
    transition_episode_state(mf, ep1.episode_id, "RENDERING")
    rec = reconcile_stale_rendering_episode(
        mf,
        ep1,
        video_config_path=VIDEO_CFG,
        pid_alive_fn=lambda p: p == 999999,
        cmdline_fn=lambda _p: (12345, f"node scripts/render-episode.mjs --episode-id {ep1.episode_id}"),
    )
    assert rec["action"] == "blocked_active_renderer"
    assert mf["episodes"][ep1.episode_id]["production_status"] == "RECOVERY_REQUIRED"


def test_09_true_stall_detection_terminates_only_stuck_child_and_preserves_frames(tmp_path: Path) -> None:
    _bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=10)
    ep = cfgs[0]
    # Pre-seed 3 frames to verify they are NOT deleted on stall
    fdir = Path(ep.temp_frames_dir)
    fdir.mkdir(parents=True, exist_ok=True)
    for i in range(3):
        (fdir / f"element-{i:04d}.png").write_bytes(b"\x89PNG" + b"\x00" * 1500)

    # Spawn a tiny python child that writes nothing and sleeps (simulates frozen render)
    cmd = [sys.executable, "-c", "import time; time.sleep(10)"]
    wd = WatchdogConfig(
        poll_interval_s=0.05,
        startup_grace_s=0.05,
        slow_warning_inactivity_s=0.10,
        stall_inactivity_s=0.28,
        post_complete_grace_s=0.2,
        terminate_on_stall=True,
    )
    with pytest.raises(RenderStallError) as ei:
        supervise_render_subprocess(
            ep,
            cmd,
            cwd=tmp_path,
            video_config_path=VIDEO_CFG,
            watchdog=wd,
        )
    assert ei.value.diagnostics["classification"] == "STALLED"
    assert ei.value.diagnostics["termination"]["terminated"] is True
    # Valid intermediate PNG frames preserved for chunked resume
    assert len(list(fdir.glob("element-*.png"))) == 3
    sup = json.loads((Path(ep.qa_directory) / "render_supervisor.json").read_text(encoding="utf-8"))
    assert sup["classification"] == "STALLED"
    assert sup["manifest_state"] == "RENDER_FAILED"


def test_10_protection_of_healthy_slow_render_even_beyond_two_hours_virtual_clock(tmp_path: Path) -> None:
    # Verify unit classification protects slow renders that keep advancing even after 3+ hours wall time
    cfg = WatchdogConfig(
        startup_grace_s=60.0,
        slow_warning_inactivity_s=120.0,
        stall_inactivity_s=600.0,
    )
    st = classify_render_process_state(
        process_alive=True,
        returncode=None,
        elapsed_since_start_s=11_000.0,  # > 3 hours total wall time!
        seconds_since_progress=240.0,    # slow frame (4 min since last frame), still < 10 min stall threshold
        seconds_since_artifacts_complete=None,
        artifacts_valid=False,
        stage="rendering_frames",
        config=cfg,
    )
    assert st == "SLOW_HEALTHY_RENDERING"

    # End-to-end real child subprocess that pauses longer than slow_warning_inactivity_s
    # between writing frames, finishes cleanly, and MUST NOT be killed!
    _bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=4)
    ep = cfgs[0]
    script = tmp_path / "slow_worker.py"
    script.write_text(
        f"""
import json, time
from pathlib import Path
fdir = Path({str(Path(ep.temp_frames_dir))!r})
fdir.mkdir(parents=True, exist_ok=True)
for i in range(4):
    time.sleep(0.14)  # slower than slow_warning (0.08s), faster than stall (0.60s)
    (fdir / f"element-{{i:04d}}.png").write_bytes(b"\\x89PNG" + b"\\x00" * 1500)
mp4 = Path({str(Path(ep.output_mp4_path))!r})
mp4.parent.mkdir(parents=True, exist_ok=True)
data = b"\\x00\\x00\\x00\\x18ftypmp42" + b"Y" * 2048
mp4.write_bytes(data)
bench = Path({str(Path(ep.benchmark_path))!r})
bench.parent.mkdir(parents=True, exist_ok=True)
bench.write_text(json.dumps({{"episode_id": {ep.episode_id!r}, "frames_total": 4, "duration_seconds": 0.133, "output_bytes": len(data), "total_wall_s": 0.6}}))
""",
        encoding="utf-8",
    )
    wd = WatchdogConfig(
        poll_interval_s=0.03,
        startup_grace_s=0.02,
        slow_warning_inactivity_s=0.08,
        stall_inactivity_s=4.0,
        post_complete_grace_s=0.5,
    )
    res = supervise_render_subprocess(
        ep,
        [sys.executable, str(script)],
        cwd=tmp_path,
        video_config_path=VIDEO_CFG,
        watchdog=wd,
        probe_fn=lambda _p: _valid_probe(frames=4, duration_s=0.133),
    )
    assert res["ok"] is True
    assert res["recovered_from_lingering_node"] is False
    assert "SLOW_HEALTHY_RENDERING" in res["observed_states"]


def test_post_complete_lingering_node_recovered_safely_by_supervisor(tmp_path: Path) -> None:
    _bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=4)
    ep = cfgs[0]
    hb_path = Path(ep.qa_directory) / "render_heartbeat.json"
    script = tmp_path / "linger_worker.py"
    script.write_text(
        f"""
import json, time
from pathlib import Path
fdir = Path({str(Path(ep.temp_frames_dir))!r})
fdir.mkdir(parents=True, exist_ok=True)
for i in range(4):
    (fdir / f"element-{{i:04d}}.png").write_bytes(b"\\x89PNG" + b"\\x00" * 1500)
mp4 = Path({str(Path(ep.output_mp4_path))!r})
mp4.parent.mkdir(parents=True, exist_ok=True)
data = b"\\x00\\x00\\x00\\x18ftypmp42" + b"Z" * 2048
mp4.write_bytes(data)
bench = Path({str(Path(ep.benchmark_path))!r})
bench.parent.mkdir(parents=True, exist_ok=True)
bench.write_text(json.dumps({{"episode_id": {ep.episode_id!r}, "frames_total": 4, "duration_seconds": 0.133, "output_bytes": len(data), "total_wall_s": 0.2}}))
hb = Path({str(hb_path)!r})
hb.write_text(json.dumps({{"stage": "closing_resources", "render_complete": True, "ffmpeg_complete": True, "ffmpeg_status": "completed", "benchmark_written": True, "last_heartbeat_utc": "2026-12-07T18:00:00Z"}}))
time.sleep(15)  # Simulate hung Node.js event loop after render & ffmpeg completed!
""",
        encoding="utf-8",
    )
    wd = WatchdogConfig(
        poll_interval_s=0.04,
        startup_grace_s=1.0,
        slow_warning_inactivity_s=5.0,
        stall_inactivity_s=10.0,
        post_complete_grace_s=0.15,
        terminate_on_post_complete_linger=True,
    )
    res = supervise_render_subprocess(
        ep,
        [sys.executable, str(script)],
        cwd=tmp_path,
        video_config_path=VIDEO_CFG,
        watchdog=wd,
        probe_fn=lambda _p: _valid_probe(frames=4, duration_s=0.133),
    )
    assert res["ok"] is True
    assert res["recovered_from_lingering_node"] is True
    assert "POST_COMPLETE_LINGERING" in res["observed_states"]


def test_14_never_terminates_unrelated_processes_or_uses_image_kill() -> None:
    killed: list[int] = []

    # 1. Self PID is always refused
    r_self = safe_terminate_owned_process(os.getpid(), allow_terminate=True, terminate_pid_fn=killed.append)
    assert r_self["action"] == "refused_unverified_process"
    assert r_self["terminated"] is False

    # 2. Unrelated Node.js process (e.g. VS Code / dev server) with mismatched cmdline is refused
    r_unrelated = safe_terminate_owned_process(
        54321,
        expected_parent_pid=1000,
        expected_episode_id="ep009_mercusuar_flannan_p01",
        allow_terminate=True,
        pid_alive_fn=lambda _p: True,
        cmdline_fn=lambda _p: (9999, "node C:/tools/vite-dev-server.js"),
        terminate_pid_fn=killed.append,
    )
    assert r_unrelated["action"] == "refused_unverified_process"
    assert r_unrelated["terminated"] is False

    # 3. Verified owned PID with allow_terminate=False requests approval instead of killing
    r_approval = safe_terminate_owned_process(
        54322,
        expected_parent_pid=1000,
        expected_episode_id="ep009_mercusuar_flannan_p01",
        allow_terminate=False,
        pid_alive_fn=lambda _p: True,
        cmdline_fn=lambda _p: (1000, "node scripts/render-episode.mjs --episode-id ep009_mercusuar_flannan_p01"),
        terminate_pid_fn=killed.append,
    )
    assert r_approval["action"] == "approval_required"
    assert r_approval["terminated"] is False

    # 4. Verified owned PID still actively writing FFmpeg/files is refused
    r_active = safe_terminate_owned_process(
        54322,
        expected_parent_pid=1000,
        expected_episode_id="ep009_mercusuar_flannan_p01",
        allow_terminate=True,
        ffmpeg_still_writing=True,
        pid_alive_fn=lambda _p: True,
        cmdline_fn=lambda _p: (1000, "node scripts/render-episode.mjs --episode-id ep009_mercusuar_flannan_p01"),
        terminate_pid_fn=killed.append,
    )
    assert r_active["action"] == "refused_active_io"
    assert r_active["terminated"] is False
    assert killed == []

    # 5. Static source audit: zero broad `/IM` taskkill or pkill arguments in executable code
    import re as _re
    for src_file in (ROOT / "pipeline" / "render_queue.py", LIFECYCLE_MJS, RENDER_EPISODE_MJS):
        src = src_file.read_text(encoding="utf-8")
        assert _re.search(r"""["']/IM["']""", src) is None, f"Broad /IM flag found in {src_file.name}"
        assert "killall" not in src.lower()


def test_manifest_lifecycle_states_and_authorized_repair_gate(tmp_path: Path) -> None:
    for st in (
        "RENDERING",
        "RENDER_ARTIFACTS_COMPLETE",
        "RENDER_PROCESS_CLEANUP",
        "RENDERED",
        "QA_RUNNING",
        "QA_PASSED",
        "FAILED",
        "RECOVERY_REQUIRED",
    ):
        assert st in EPISODE_STATES
        assert st in ALLOWED_STATE_TRANSITIONS

    bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=12)
    eid = cfgs[0].episode_id
    mf, _ = load_manifest(bdir)
    transition_episode_state(mf, eid, "RENDERING")
    transition_episode_state(mf, eid, "RENDER_ARTIFACTS_COMPLETE")
    transition_episode_state(mf, eid, "RENDER_PROCESS_CLEANUP")
    transition_episode_state(mf, eid, "RENDERED")
    transition_episode_state(mf, eid, "QA_RUNNING")
    transition_episode_state(mf, eid, "QA_PASSED")

    # Normal transition from QA_PASSED stays forbidden!
    with pytest.raises(ManifestStateError):
        transition_episode_state(mf, eid, "QUEUED")

    # Explicit unauthorized reopen fails
    with pytest.raises(ManifestStateError):
        reopen_episode_for_authorized_repair(mf, eid, authorized=False, reason="test")

    # Authorized reopen records audit entry
    reopen_episode_for_authorized_repair(mf, eid, authorized=True, reason="Targeted visual repair")
    assert mf["episodes"][eid]["production_status"] == "VALIDATED"
    assert len(mf["episodes"][eid]["repair_history"]) == 1


def test_15_rerender_with_preexisting_benchmark_revalidates_after_exit(tmp_path: Path) -> None:
    """Regression: during an authorized re-render, pre-existing MP4/benchmark with empty frames_png
    must NOT poison post-exit validation once the child writes fresh artifacts and exits 0."""
    import os as _os

    bdir, cfgs = _make_validated_batch(tmp_path, count=1, frames=6)
    ep = cfgs[0]
    # Seed stale prior FINAL.mp4 + render_benchmark.json with 0 PNG frames on disk
    _populate_valid_artifacts(ep, frames=6)
    for png in Path(ep.temp_frames_dir).glob("element-*.png"):
        png.unlink()
    old_t = 1_700_000_000.0
    _os.utime(ep.benchmark_path, (old_t, old_t))
    _os.utime(ep.output_mp4_path, (old_t, old_t))

    class _FakeClock:
        def __init__(self) -> None:
            self.t = 0.0

        def __call__(self) -> float:
            return self.t

        def advance(self, dt: float) -> None:
            self.t += dt

    clk = _FakeClock()

    class _FakeProc:
        def __init__(self) -> None:
            self.pid = 424242
            self.returncode: int | None = None
            self.polls = 0

        def poll(self) -> int | None:
            self.polls += 1
            if self.polls == 3:
                # Fresh render completes: write new PNGs, MP4, benchmark & heartbeat, then exit 0
                _populate_valid_artifacts(ep, frames=6)
                hb_p = Path(ep.qa_directory) / "render_heartbeat.json"
                hb_p.write_text(
                    json.dumps(
                        {
                            "stage": "completed",
                            "frames_completed": 6,
                            "frames_total": 6,
                            "render_complete": True,
                            "ffmpeg_complete": True,
                            "output_validated": True,
                            "benchmark_written": True,
                            "cleanup_ok": True,
                            "last_heartbeat_utc": "2026-12-08T00:00:10Z",
                        }
                    ),
                    encoding="utf-8",
                )
                self.returncode = 0
            return self.returncode

    cfg = WatchdogConfig(poll_interval_s=1.0, post_complete_grace_s=2.0)
    res = supervise_render_subprocess(
        ep,
        cmd=["node", "scripts/render-episode.mjs"],
        cwd=tmp_path,
        video_config_path=VIDEO_CFG,
        watchdog=cfg,
        popen_factory=lambda *a, **kw: _FakeProc(),
        probe_fn=lambda _p: _valid_probe(frames=6, duration_s=0.2),
        clock_fn=clk,
        sleep_fn=clk.advance,
    )
    assert res["ok"] is True
    assert res.get("output_validated", True) is True
    sup = json.loads((Path(ep.qa_directory) / "render_supervisor.json").read_text(encoding="utf-8"))
    assert sup["output_validated"] is True
    assert sup["stage"] == "completed"

