"""Generic 7-Stage Episode Production Runner (Bagian D).

Executes all BUILD steps for ONE episode strictly from its `episode_config.json`,
NEVER rendering MP4 during the build phase (BUILD-ALL-FIRST rule!):
  1. Workspace check / scaffold verify
  2. TTS synthesis (`tts.batch_auth.run_episode_tts` + single batch auth + SHA-256 cache)
  3. Word alignment (`tts.aligner.align_wav_to_words_manifest` + Indonesian digits + RMS onset + `words.ts`)
  4. Audio synthesis & mixing (`audio_engine.mixer.mix_episode_audio` + License Gate)
  5. Single-source-of-truth Timeline (`pipeline.timeline.build_episode_timeline` + `timeline.ts`)
  6. Subtitle export & clipping audit (`export-episode-subtitles.ts` via `npx.cmd tsx` or callback)
  7. Remotion composition registration (`register-composition.mjs` via `node` or callback)

All heavy/external steps accept injectable callbacks so tests run 100% offline in milliseconds.
"""

from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path
from typing import Any, Callable, Mapping

from audio_engine.mixer import mix_episode_audio
from tts.aligner import (
    TranscribeFn,
    align_wav_to_words_manifest,
    export_words_ts,
    frame_at,
    validate_words_manifest,
)
from tts.batch_auth import BatchTTSAuthorization, run_episode_tts
from tts.cache import TTSAudioCache
from tts.client import InteractionsTransport
from tts.geraikita import (
    GERAIKITA_MANIFEST_PROVIDER,
    GeraiKitaBatchAuthorization,
    GeraiKitaTTSClient,
    GeraiKitaTransportFn,
    is_geraikita_provider,
    validate_manifest_tts_metadata,
)
from tts.quota import QuotaManager
from tts.voice_direction import load_voice_direction, normalize_voice_direction, validate_voice_direction

from .config import (
    CARTOON_KIT_ROOT,
    DEFAULT_AUDIO_LIBRARY_ROOT,
    DEFAULT_MIXING_CONFIG_PATH,
    EpisodeConfig,
)
from .qa_runner import sha256_file
from .scaffolder import scaffold_remotion_scene_stub
from .timeline import build_episode_timeline, export_timeline_ts

SubtitleExportFn = Callable[[EpisodeConfig], dict[str, Any]]
RegisterCompFn = Callable[[EpisodeConfig, int], dict[str, Any]]


def _npx_bin() -> str:
    return "npx.cmd" if os.name == "nt" else "npx"


def default_subtitle_export(ep: EpisodeConfig, *, kit_root: Path = CARTOON_KIT_ROOT) -> dict[str, Any]:
    """Invoke `cartoon-short-kit/scripts/export-episode-subtitles.ts` via `npx.cmd tsx`."""
    cmd = [
        _npx_bin(),
        "tsx",
        str(kit_root / "scripts" / "export-episode-subtitles.ts"),
        "--words",
        ep.words_path,
        "--out-dir",
        ep.subtitles_dir,
        "--basename",
        ep.episode_id,
        "--shots",
        ep.shots_path,
        "--preset",
        ep.subtitle_preset,
        "--genre",
        ep.theme_genre,
        "--fps",
        str(int(ep.render_configuration.get("fps", 30))),
        "--report",
        ep.subtitle_audit_path,
    ]
    proc = subprocess.run(cmd, cwd=str(kit_root), capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Subtitle export failed for '{ep.episode_id}' (exit {proc.returncode}): "
            f"{proc.stderr.strip() or proc.stdout.strip()}"
        )
    return json.loads(Path(ep.subtitle_audit_path).read_text(encoding="utf-8"))


def default_register_composition(
    ep: EpisodeConfig,
    duration_frames: int,
    *,
    kit_root: Path = CARTOON_KIT_ROOT,
    index_file: Path | None = None,
    ts_file: Path | None = None,
) -> dict[str, Any]:
    """Invoke `cartoon-short-kit/scripts/register-composition.mjs register --update`."""
    cmd = [
        "node",
        str(kit_root / "scripts" / "register-composition.mjs"),
        "register",
        "--id",
        ep.composition_id,
        "--episode-id",
        ep.episode_id,
        "--module",
        ep.scene_module_path,
        "--export",
        ep.scene_export_name,
        "--frames",
        str(int(duration_frames)),
        "--fps",
        str(int(ep.render_configuration.get("fps", 30))),
        "--width",
        str(int(ep.render_configuration.get("width", 1080))),
        "--height",
        str(int(ep.render_configuration.get("height", 1920))),
        "--audio-file",
        ep.public_audio_rel,
        "--preset",
        ep.subtitle_preset,
        "--genre",
        ep.theme_genre,
        "--batch-id",
        ep.batch_id,
        "--update",
    ]
    if ep.series_id:
        cmd.extend(["--series-id", ep.series_id])
    if ep.part_number is not None:
        cmd.extend(["--part-number", str(int(ep.part_number))])
    if index_file is not None:
        cmd.extend(["--index-file", str(index_file)])
    if ts_file is not None:
        cmd.extend(["--ts-file", str(ts_file)])

    proc = subprocess.run(cmd, cwd=str(kit_root), capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Composition registration failed for '{ep.composition_id}' (exit {proc.returncode}): "
            f"{proc.stderr.strip() or proc.stdout.strip()}"
        )
    return json.loads(proc.stdout)


def _sync_shots_and_cue_duration(ep: EpisodeConfig, audio_duration_s: float, tail_pad_s: float = 1.2) -> float:
    """Extend single-shot scaffold or short closing shot to cover narration without time-stretching."""
    fps = int(ep.render_configuration.get("fps", 30))
    max_dur = float(ep.render_configuration.get("max_duration_seconds", 90.0))
    if audio_duration_s > max_dur:
        raise ValueError(
            f"Episode '{ep.episode_id}' narration ({audio_duration_s:.3f}s) exceeds {max_dur}s max; "
            "revise script instead of time-stretching."
        )

    shots_p = Path(ep.shots_path)
    shots = json.loads(shots_p.read_text(encoding="utf-8"))
    cur_dur = float(shots.get("duration_seconds") or 0.0)
    desired = cur_dur
    shot_list = shots.get("shots") or []
    is_single_placeholder = len(shot_list) == 1 and "Placeholder scaffold" in str(shot_list[0].get("notes", ""))
    if is_single_placeholder:
        desired = round(min(max_dur, audio_duration_s + tail_pad_s), 2)
    elif cur_dur < audio_duration_s + 0.05:
        desired = round(min(max_dur, audio_duration_s + tail_pad_s), 2)

    if abs(desired - cur_dur) > 1e-3 and shot_list:
        shots["duration_seconds"] = desired
        shots["duration_frames"] = frame_at(desired, fps)
        shot_list[-1]["end_time"] = desired
        shot_list[-1]["end_frame"] = frame_at(desired, fps)
        shots_p.write_text(json.dumps(shots, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    cs_p = Path(ep.audio_cue_sheet_path)
    if cs_p.is_file():
        cs = json.loads(cs_p.read_text(encoding="utf-8"))
        if abs(float(cs.get("duration_seconds") or 0.0) - desired) > 0.25:
            cs["duration_seconds"] = desired
            cs_p.write_text(json.dumps(cs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return desired


def build_episode_assets(
    ep: EpisodeConfig,
    *,
    cache: TTSAudioCache,
    quota_manager: QuotaManager,
    tts_mode: str = "dry-run",  # "live" | "mock" | "skip_if_present" | "dry-run"
    batch_auth: BatchTTSAuthorization | None = None,
    tts_transport: InteractionsTransport | None = None,
    batch_tts: Mapping[str, Any] | None = None,
    geraikita_cache_dir: str | Path | None = None,
    geraikita_auth: GeraiKitaBatchAuthorization | None = None,
    geraikita_transport: GeraiKitaTransportFn | None = None,
    geraikita_batches_root: str | Path | None = None,
    geraikita_api_key: str | None = None,
    transcribe_fn: TranscribeFn | None = None,
    subtitle_export_fn: SubtitleExportFn | None = None,
    register_comp_fn: RegisterCompFn | None = None,
    mixing_config_path: Path = DEFAULT_MIXING_CONFIG_PATH,
    audio_library_root: Path = DEFAULT_AUDIO_LIBRARY_ROOT,
    kit_root: Path = CARTOON_KIT_ROOT,
    use_ffmpeg_audio: bool = True,
    copy_audio_to_public: bool = True,
    ensure_scene_stub: bool = True,
    force: bool = False,
    validate_with_sdk_schema: bool = True,
) -> dict[str, Any]:
    """Run all build-phase steps for one episode. NEVER invokes MP4 rendering."""
    completed: list[str] = []
    summary: dict[str, Any] = {
        "episode_id": ep.episode_id,
        "composition_id": ep.composition_id,
        "rendered_mp4": False,  # Guaranteed false in build phase
        "steps": {},
    }

    # Step 1: Verify voice_direction.json (canonical v2 or legacy auto-normalized)
    vdir_p = Path(ep.voice_direction_path)
    if not vdir_p.is_file():
        raise FileNotFoundError(f"Missing voice_direction.json: {vdir_p}")
    raw_vdir = load_voice_direction(vdir_p)
    vd_errs = validate_voice_direction(raw_vdir, require_non_empty_transcript=True)
    if vd_errs:
        raise ValueError(f"Invalid voice_direction.json for '{ep.episode_id}': {'; '.join(vd_errs[:3])}")
    norm_vdir = normalize_voice_direction(raw_vdir)
    completed.append("voice_direction_validated")
    summary["steps"]["voice_direction"] = {
        "valid": True,
        "source_format": norm_vdir["source_format_detected"],
        "segments": len(norm_vdir["segments"]),
    }

    # Step 2: TTS synthesis (single-shot, cached, batch-authorized)
    raw_wav = Path(ep.audio_raw_path)
    if batch_tts is not None:
        gk_meta = validate_manifest_tts_metadata(batch_tts)
        batch_vid = gk_meta["voice_id"]
        batch_vname = gk_meta["voice_name"]
        if is_geraikita_provider(norm_vdir.get("provider")):
            vd_vid = str(norm_vdir.get("voice_id") or "").strip().lower()
            if vd_vid and vd_vid != batch_vid:
                raise ValueError(
                    f"Episode '{ep.episode_id}' voice_direction.json voice_id={vd_vid!r} conflicts with "
                    f"batch manifest voice_id={batch_vid!r} ({batch_vname}). Mixing voices is forbidden."
                )
        if tts_mode == "skip_if_present" and raw_wav.is_file() and raw_wav.stat().st_size > 44:
            tts_res = {
                "outcome": "REUSED_EXISTING",
                "mode": "existing",
                "provider": GERAIKITA_MANIFEST_PROVIDER,
                "model": gk_meta["model"],
                "voice_id": batch_vid,
                "voice_name": batch_vname,
                "cache_hit": True,
                "output_wav_path": str(raw_wav),
            }
        else:
            gk_cache_root = Path(geraikita_cache_dir) if geraikita_cache_dir is not None else cache.cache_dir
            if tts_mode == "mock" and geraikita_transport is None:
                raise ValueError(
                    "tts_mode='mock' for GeraiKita requires an explicit offline geraikita_transport."
                )
            gk_client = GeraiKitaTTSClient(
                cache_root=gk_cache_root,
                batches_root=geraikita_batches_root,
                transport=geraikita_transport,
            )
            if tts_mode == "dry-run":
                gk_out = gk_client.dry_run_episode(
                    episode_id=ep.episode_id,
                    batch_id=ep.batch_id,
                    voice=batch_vid,
                    manifest_tts=gk_meta,
                    category_id=ep.story_type,
                    text=norm_vdir["tts_transcript"],
                    manifest_tts_provider=GERAIKITA_MANIFEST_PROVIDER,
                )
                tts_res = {
                    "outcome": "DRY_RUN",
                    "mode": "dry-run",
                    "provider": GERAIKITA_MANIFEST_PROVIDER,
                    "model": gk_meta["model"],
                    "voice_id": batch_vid,
                    "voice_name": batch_vname,
                    "cache_hit": gk_out["planned_live_requests"] == 0,
                    "chunk_count": gk_out["chunk_count"],
                    "chunk_voices": [batch_vid] * gk_out["chunk_count"],
                    "estimated_gp": gk_out["estimated_gp_uncached"],
                    "actual_gp_charged": None,
                    "fingerprint": gk_out["narration_hash"],
                }
                if not raw_wav.is_file():
                    raise RuntimeError(
                        f"Episode '{ep.episode_id}' is in tts_mode='dry-run' and has no existing narration_raw.wav at {raw_wav}."
                    )
            else:
                effective_key = geraikita_api_key
                if tts_mode == "mock" and not effective_key:
                    effective_key = "gk-MOCK-OFFLINE-TEST-KEY"
                gk_out = gk_client.synthesize_episode(
                    episode_id=ep.episode_id,
                    batch_id=ep.batch_id,
                    voice=batch_vid,
                    manifest_tts=gk_meta,
                    category_id=ep.story_type,
                    text=norm_vdir["tts_transcript"],
                    output_wav_path=raw_wav,
                    live=True,
                    batch_auth=geraikita_auth,
                    api_key=effective_key,
                    manifest_tts_provider=GERAIKITA_MANIFEST_PROVIDER,
                )
                all_cached = gk_out["live_calls_made"] == 0
                meta_p = Path(ep.audio_meta_path)
                meta_p.parent.mkdir(parents=True, exist_ok=True)
                meta_doc = {
                    "episode_id": ep.episode_id,
                    "batch_id": ep.batch_id,
                    "story_type": ep.story_type,
                    "provider": GERAIKITA_MANIFEST_PROVIDER,
                    "model": gk_meta["model"],
                    "voice_id": batch_vid,
                    "voice_name": batch_vname,
                    "mode": tts_mode,
                    "narration_hash": gk_out["narration_hash"],
                    "chunk_count": gk_out["chunk_count"],
                    "chunk_voices": gk_out["chunk_voices"],
                    "chunk_fingerprints": gk_out["chunk_fingerprints"],
                    "cache_hit_chunks": gk_out["cache_hit_chunks"],
                    "live_calls_made": gk_out["live_calls_made"],
                    "estimated_gp": gk_out["estimated_gp"],
                    "actual_gp_charged": gk_out["actual_gp_charged"],
                    "wav_sha256": gk_out["wav_sha256"],
                    "duration_seconds": gk_out["wav_duration_seconds"],
                }
                meta_p.write_text(json.dumps(meta_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                tts_res = {
                    "outcome": "CACHE_HIT" if all_cached else "SYNTHESIZED",
                    "mode": tts_mode,
                    "provider": GERAIKITA_MANIFEST_PROVIDER,
                    "model": gk_meta["model"],
                    "voice_id": batch_vid,
                    "voice_name": batch_vname,
                    "cache_hit": all_cached,
                    "chunk_count": gk_out["chunk_count"],
                    "chunk_voices": gk_out["chunk_voices"],
                    "chunk_fingerprints": gk_out["chunk_fingerprints"],
                    "cache_hit_chunks": gk_out["cache_hit_chunks"],
                    "live_calls_made": gk_out["live_calls_made"],
                    "estimated_gp": gk_out["estimated_gp"],
                    "actual_gp_charged": gk_out["actual_gp_charged"],
                    "fingerprint": gk_out["narration_hash"],
                }
        completed.append("tts_complete")
        summary["steps"]["tts"] = tts_res
    else:
        if tts_mode == "skip_if_present" and raw_wav.is_file() and raw_wav.stat().st_size > 44:
            tts_res = {
                "outcome": "REUSED_EXISTING",
                "mode": "existing",
                "cache_hit": True,
                "output_wav_path": str(raw_wav),
            }
        elif tts_mode == "dry-run":
            tts_res = run_episode_tts(
                episode_id=ep.episode_id,
                voice_direction=norm_vdir,
                output_wav_path=raw_wav,
                meta_json_path=ep.audio_meta_path,
                cache=cache,
                quota_manager=quota_manager,
                mode="dry-run",
                batch_auth=batch_auth,
                validate_with_sdk_schema=validate_with_sdk_schema,
            )
            if not raw_wav.is_file():
                raise RuntimeError(
                    f"Episode '{ep.episode_id}' is in tts_mode='dry-run' and has no existing narration_raw.wav at {raw_wav}."
                )
        else:
            tts_res = run_episode_tts(
                episode_id=ep.episode_id,
                voice_direction=norm_vdir,
                output_wav_path=raw_wav,
                meta_json_path=ep.audio_meta_path,
                cache=cache,
                quota_manager=quota_manager,
                mode=tts_mode,
                batch_auth=batch_auth,
                transport=tts_transport,
                validate_with_sdk_schema=validate_with_sdk_schema,
            )
        completed.append("tts_complete")
        summary["steps"]["tts"] = {
            "outcome": tts_res.get("outcome"),
            "mode": tts_res.get("mode"),
            "cache_hit": tts_res.get("cache_hit"),
            "fingerprint": tts_res.get("fingerprint"),
        }

    # Step 3: Word alignment (skip cleanly if already aligned against identical raw WAV SHA-256)
    words_p = Path(ep.words_path)
    raw_sha = sha256_file(raw_wav)
    words_manifest: dict[str, Any] | None = None
    if not force and words_p.is_file():
        existing_w = json.loads(words_p.read_text(encoding="utf-8"))
        if existing_w.get("audio_sha256") == raw_sha and not validate_words_manifest(existing_w):
            words_manifest = existing_w

    fps = int(ep.render_configuration.get("fps", 30))
    if words_manifest is None:
        overrides_p = Path(ep.subtitles_dir) / "alignment_overrides.json"
        overrides = json.loads(overrides_p.read_text(encoding="utf-8")) if overrides_p.is_file() else None
        words_manifest = align_wav_to_words_manifest(
            raw_wav,
            norm_vdir["reference_transcript_clean"],
            content_id=ep.episode_id,
            fps=fps,
            narrator_id=norm_vdir["narrator_id"],
            language=norm_vdir["language"],
            transcribe_fn=transcribe_fn,
            output_json_path=words_p,
            reconcile_indonesian_numbers=True,
            snap_post_pause_onsets=True,
            voice_direction=norm_vdir,
            alignment_overrides=overrides,
        )

    video_dur_s = _sync_shots_and_cue_duration(ep, float(words_manifest["duration_seconds"]))
    words_manifest["video_duration_seconds"] = video_dur_s
    words_manifest["video_duration_frames"] = frame_at(video_dur_s, fps)
    words_p.write_text(json.dumps(words_manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Export typed words.ts for Remotion scene
    export_words_ts(
        words_manifest,
        ep.words_ts_path,
        symbol_prefix=ep.episode_id,
        types_import_path="../../../lib/types",
    )
    completed.append("alignment_complete")
    summary["steps"]["alignment"] = {
        "word_count": len(words_manifest.get("words") or []),
        "narration_duration_s": words_manifest["duration_seconds"],
        "video_duration_s": video_dur_s,
        "status": (words_manifest.get("alignment_summary") or {}).get("status"),
        "needs_review_count": (words_manifest.get("alignment_summary") or {}).get("needs_review_count"),
    }

    # Step 4: Audio synthesis & mixing (cue sheet + audio_mixing_config + License Gate)
    pub_copy = (kit_root / "public" / ep.public_audio_rel) if copy_audio_to_public else None
    mix_p = Path(ep.audio_mix_path)
    mix_rep_p = Path(ep.audio_mix_report_path)
    mix_report: dict[str, Any]
    if not force and mix_p.is_file() and mix_rep_p.is_file():
        prev_rep = json.loads(mix_rep_p.read_text(encoding="utf-8"))
        if prev_rep.get("narration_raw_sha256") == raw_sha:
            mix_report = prev_rep
        else:
            mix_report = mix_episode_audio(
                episode_dir=ep.episode_directory,
                cue_sheet_path=ep.audio_cue_sheet_path,
                narration_raw_path=raw_wav,
                output_mix_path=mix_p,
                narration_master_path=ep.audio_master_path,
                public_copy_path=pub_copy,
                mixing_config_path=mixing_config_path,
                audio_library_root=audio_library_root,
                report_output_path=mix_rep_p,
                use_ffmpeg=use_ffmpeg_audio,
            )
    else:
        mix_report = mix_episode_audio(
            episode_dir=ep.episode_directory,
            cue_sheet_path=ep.audio_cue_sheet_path,
            narration_raw_path=raw_wav,
            output_mix_path=mix_p,
            narration_master_path=ep.audio_master_path,
            public_copy_path=pub_copy,
            mixing_config_path=mixing_config_path,
            audio_library_root=audio_library_root,
            report_output_path=mix_rep_p,
            use_ffmpeg=use_ffmpeg_audio,
        )
    completed.append("audio_mixed")
    summary["steps"]["audio_mix"] = mix_report["mix_summary"]

    # Step 5: Single-Source-of-Truth Timeline (shots.json + words.json + audio_cue_sheet.json)
    shots_manifest = json.loads(Path(ep.shots_path).read_text(encoding="utf-8"))
    cue_sheet = json.loads(Path(ep.audio_cue_sheet_path).read_text(encoding="utf-8"))
    short_qa_p = Path(ep.qa_directory) / "short_qa_shots.json"
    timeline = build_episode_timeline(
        content_id=ep.episode_id,
        shots_manifest=shots_manifest,
        words_manifest=words_manifest,
        cue_sheet=cue_sheet,
        fps=fps,
        max_duration_s=float(ep.render_configuration.get("max_duration_seconds", 90.0)),
        output_json_path=ep.timeline_path,
        short_qa_out_path=short_qa_p,
    )
    if not timeline["validation"]["valid"]:
        raise ValueError(
            f"Timeline validation failed for '{ep.episode_id}': "
            + "; ".join(timeline["validation"]["errors"][:4])
        )
    export_timeline_ts(
        timeline,
        ep.timeline_ts_path,
        symbol_prefix=ep.episode_id,
        import_path="../../../lib/timeline",
    )
    completed.append("timeline_built")
    summary["steps"]["timeline"] = timeline["validation"]

    # Step 6: Subtitle export (.srt + karaoke .vtt + subtitle_audit.json)
    sub_fn = subtitle_export_fn or (lambda cfg: default_subtitle_export(cfg, kit_root=kit_root))
    sub_audit = sub_fn(ep)
    if not sub_audit.get("passed", False):
        raise ValueError(f"Subtitle audit failed for '{ep.episode_id}': {sub_audit}")
    completed.append("subtitles_exported")
    summary["steps"]["subtitles"] = sub_audit

    # Step 7: Remotion scene presence check (+ starter stub if requested) & registration
    scene_p = Path(ep.scene_module_path)
    if not scene_p.is_file():
        if ensure_scene_stub:
            scaffold_remotion_scene_stub(ep, overwrite=False)
        else:
            raise FileNotFoundError(f"Missing Remotion scene module: {scene_p}")

    dur_frames = int(timeline["duration_frames"])
    reg_fn = register_comp_fn or (lambda cfg, fr: default_register_composition(cfg, fr, kit_root=kit_root))
    reg_res = reg_fn(ep, dur_frames)
    completed.append("composition_registered")
    summary["steps"]["registration"] = reg_res

    summary["steps_completed"] = completed
    summary["duration_seconds"] = timeline["duration_seconds"]
    summary["duration_frames"] = dur_frames
    return summary
