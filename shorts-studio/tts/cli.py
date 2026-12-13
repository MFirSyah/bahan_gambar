"""Safe CLI wrapper for Gemini TTS infrastructure (check / quota / cache / dry-run / synthesize / align).

Live API synthesis is NEVER invoked unless `--live` is explicitly supplied AND either:
  - a valid batch-level authorization (`--batch-auth <batch_manifest_or_auth.json>`) covers the episode, OR
  - explicit single-shot `--confirm-live` is passed,
AND actual AI Studio dashboard quota limits are configured & verified in
`docs/tts_quota_limits.json`. Never prints GEMINI_API_KEY or `.env` contents.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .aligner import align_wav_to_words_manifest, export_words_ts
from .batch_auth import BatchTTSAuthorization, run_episode_tts
from .cache import TTSAudioCache
from .client import GeminiTTSClient, TTSRequest
from .config import (
    DEFAULT_CACHE_DIR,
    DEFAULT_LANGUAGE,
    DEFAULT_QUOTA_CONFIG_PATH,
    DEFAULT_SAMPLE_RATE,
    OPTIONAL_LITE_MODEL,
    PRIMARY_MODEL,
    PRIMARY_VOICE_CANDIDATE,
    QuotaConfig,
    check_google_genai_sdk,
    load_env_safely,
)
from .geraikita import (
    GERAIKITA_API_KEY_ENV,
    GERAIKITA_COST_GP_PER_REQUEST,
    GERAIKITA_DEFAULT_CHUNK_CHARS,
    GERAIKITA_DEFAULT_TIMEOUT_S,
    GERAIKITA_ENDPOINT,
    GERAIKITA_MANIFEST_PROVIDER,
    GERAIKITA_MODEL,
    GERAIKITA_PROVIDER,
    VOICE_OPTIONS,
    GeraiKitaChunkCache,
    GeraiKitaTTSClient,
    check_geraikita_env,
    evaluate_tts_migration_gate,
)
from .quota import QuotaManager
from .redact import redact_text
from .voice_direction import (
    load_voice_direction,
    normalize_voice_direction,
    validate_voice_direction,
)


def _load_batch_auth_from_file(path: Path) -> tuple[BatchTTSAuthorization, dict | None, bool]:
    """Load `BatchTTSAuthorization` from standalone auth JSON or `batch_manifest.json`."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, dict) and isinstance(raw.get("tts_authorization"), dict):
        return BatchTTSAuthorization.from_dict(raw["tts_authorization"]), raw, True
    return BatchTTSAuthorization.from_dict(raw), None, False


def _persist_batch_auth(path: Path, auth: BatchTTSAuthorization, wrapper: dict | None, is_manifest: bool) -> None:
    if is_manifest and wrapper is not None:
        wrapper["tts_authorization"] = auth.to_dict()
        tmp = path.with_suffix(path.suffix + ".tmp")
        tmp.write_text(json.dumps(wrapper, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(path)
    else:
        tmp = path.with_suffix(path.suffix + ".tmp")
        tmp.write_text(json.dumps(auth.to_dict(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(path)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m tts.cli",
        description="Antigravity 3D Shorts Studio — Gemini 3.8 TTS CLI (safe offline defaults).",
    )
    p.add_argument("--quota-config", default=str(DEFAULT_QUOTA_CONFIG_PATH), help="Path to non-secret quota JSON.")
    p.add_argument("--cache-dir", default=str(DEFAULT_CACHE_DIR), help="Path to gitignored TTS cache dir.")

    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("check", help="Check SDK version, .env key boolean presence, quota & cache (zero API calls).")

    q_p = sub.add_parser("quota", help="Show timezone-aware (America/Los_Angeles) quota ledger status.")
    q_p.add_argument("--model", default=PRIMARY_MODEL)

    sub.add_parser("cache", help="Show read-only SHA-256 cache summary.")

    d_p = sub.add_parser("dry-run", help="Build payload, validate SDK schema & estimate quota (zero API calls).")
    d_p.add_argument("--text", required=True, help="Verbatim spoken transcript (no stage directions).")
    d_p.add_argument("--voice", default=PRIMARY_VOICE_CANDIDATE, help="Voice ID (default: Charon).")
    d_p.add_argument("--model", default=PRIMARY_MODEL)
    d_p.add_argument("--style", default="", help="Sustained delivery style (sent in speech_metadata.style).")
    d_p.add_argument("--language", default=DEFAULT_LANGUAGE)
    d_p.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE)
    d_p.add_argument("--allow-flash-lite", action="store_true")

    s_p = sub.add_parser(
        "synthesize",
        help="Generic single-shot episode TTS runner wired to GeminiTTSClient (default: dry-run; --live requires authorization).",
    )
    s_p.add_argument("--voice-direction", required=True, help="Path to episode voice_direction.json.")
    s_p.add_argument("--out", required=True, help="Destination narration_raw.wav path.")
    s_p.add_argument("--meta", default=None, help="Destination narration_meta.json path (default: sibling of --out).")
    s_p.add_argument("--episode-id", default=None, help="Episode ID (defaults to voice_direction.content_id).")
    s_p.add_argument("--live", action="store_true", help="Dispatch ONE live Gemini API request (if cache miss).")
    s_p.add_argument(
        "--batch-auth",
        default=None,
        help="Path to batch_manifest.json or standalone batch TTS authorization JSON.",
    )
    s_p.add_argument(
        "--confirm-live",
        action="store_true",
        help="Explicit single-shot live authorization when not using --batch-auth.",
    )
    s_p.add_argument("--use-retake-reserve", action="store_true", help="Allow consuming retake reserve RPD slot.")
    s_p.add_argument("--allow-flash-lite", action="store_true")
    s_p.add_argument(
        "--allow-unverified-multiblock",
        action="store_true",
        help="Opt-in to unverified multi_block_single_request wire mode.",
    )
    s_p.add_argument("--max-rate-wait", type=float, default=65.0)

    v_p = sub.add_parser(
        "validate-voice-direction",
        help="Validate and optionally normalize a voice_direction.json (supports v1 blocks, EP001, perf-config, v2).",
    )
    v_p.add_argument("--file", required=True, help="Path to voice_direction.json.")
    v_p.add_argument("--allow-empty-transcript", action="store_true")
    v_p.add_argument("--write-canonical", default=None, help="Optional destination path to write normalized v2 JSON.")

    a_p = sub.add_parser("align", help="Run local offline faster-whisper word alignment on a WAV file.")
    a_p.add_argument("--wav", required=True, help="Path to local WAV file.")
    a_p.add_argument("--text", required=True, help="Reference transcript string (or @file path).")
    a_p.add_argument("--out", required=True, help="Destination words.json path.")
    a_p.add_argument("--content-id", default="episode_001")
    a_p.add_argument("--language", default=DEFAULT_LANGUAGE)
    a_p.add_argument("--fps", type=int, default=30)
    a_p.add_argument("--voice-direction", default=None, help="Optional voice_direction.json for block_id/delivery/emphasis tags.")
    a_p.add_argument("--overrides", default=None, help="Optional alignment_overrides.json for human-verified adjustments.")
    a_p.add_argument("--video-duration", type=float, default=None, help="Optional padded video duration in seconds.")
    a_p.add_argument("--ts-out", default=None, help="Optional destination TypeScript words module for Remotion.")
    a_p.add_argument("--ts-prefix", default="EPISODE", help="Export symbol prefix for --ts-out (default: EPISODE).")
    a_p.add_argument("--no-reconcile-numbers", action="store_true", help="Disable Indonesian digit/number reconciliation.")
    a_p.add_argument("--no-onset-snap", action="store_true", help="Disable RMS post-pause acoustic onset snapping.")

    gk_c = sub.add_parser(
        "geraikita-check",
        help="Offline readiness check for GeraiKita ElevenLabs TTS (.env key boolean, voice map, cache, gate; 0 API calls).",
    )
    gk_c.add_argument("--batches-root", default=None, help="Optional batches root for activation gate inspection.")

    gk_g = sub.add_parser(
        "geraikita-gate-status",
        help="Evaluate forward-only GeraiKita migration activation gate for an episode/batch (0 API calls).",
    )
    gk_g.add_argument("--episode-id", default=None)
    gk_g.add_argument("--batch-id", default=None)
    gk_g.add_argument("--batches-root", default=None)

    gk_p = sub.add_parser(
        "geraikita-preflight",
        help="Offline dry-run chunking, strict payload validation & GP cost estimate for GeraiKita TTS (0 API calls).",
    )
    gk_p.add_argument("--voice", required=True, help="Explicit batch-level voice ID: 'laura' (Laura) or 'arnold' (Arnold).")
    gk_p.add_argument("--category", default=None, help="Optional editorial story category (never determines voice).")
    gk_p.add_argument("--text", required=True, help="Narration text or @path/to/file.txt.")
    gk_p.add_argument("--episode-id", default="future_ep_001")
    gk_p.add_argument("--batch-id", default="future_batch_preview")
    gk_p.add_argument("--chunk-chars", type=int, default=GERAIKITA_DEFAULT_CHUNK_CHARS)
    gk_p.add_argument("--batches-root", default=None)

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if args.command == "geraikita-check":
            env_st = check_geraikita_env()
            gk_cache = GeraiKitaChunkCache(args.cache_dir)
            gate_new = evaluate_tts_migration_gate(
                batches_root=args.batches_root,
                batch_id="future_batch_probe",
                episode_id="future_ep_probe",
            )
            print(
                json.dumps(
                    {
                        "provider": GERAIKITA_PROVIDER,
                        "manifest_provider": GERAIKITA_MANIFEST_PROVIDER,
                        "endpoint": GERAIKITA_ENDPOINT,
                        "model": GERAIKITA_MODEL,
                        "api_key_env_var": GERAIKITA_API_KEY_ENV,
                        "env_file_exists": env_st.env_file_exists,
                        "api_key_present": env_st.api_key_present,
                        "voice_selection_mode": "explicit_batch_level",
                        "automatic_category_mapping_enabled": False,
                        "voice_options": VOICE_OPTIONS,
                        "default_chunk_chars": GERAIKITA_DEFAULT_CHUNK_CHARS,
                        "default_timeout_seconds": GERAIKITA_DEFAULT_TIMEOUT_S,
                        "documented_cost_gp_per_request": GERAIKITA_COST_GP_PER_REQUEST,
                        "live_calls_made": 0,
                        "new_batch_gate_status": gate_new["gate_status"],
                        "all_nine_legacy_qa_passed": gate_new["all_nine_legacy_qa_passed"],
                        "blocking_legacy_episodes": gate_new["blocking_legacy_episodes"],
                        "cache_summary": gk_cache.summary(),
                    },
                    indent=2,
                    ensure_ascii=False,
                )
            )
            return 0

        if args.command == "geraikita-gate-status":
            gate = evaluate_tts_migration_gate(
                batches_root=args.batches_root,
                episode_id=args.episode_id,
                batch_id=args.batch_id,
            )
            print(json.dumps(gate, indent=2, ensure_ascii=False))
            return 0

        if args.command == "geraikita-preflight":
            raw_text = args.text
            if raw_text.startswith("@"):
                raw_text = Path(raw_text[1:]).read_text(encoding="utf-8")
            gk_client = GeraiKitaTTSClient(
                cache_root=args.cache_dir,
                batches_root=args.batches_root,
                target_chunk_chars=args.chunk_chars,
            )
            out = gk_client.dry_run_episode(
                episode_id=args.episode_id,
                batch_id=args.batch_id,
                voice=args.voice,
                category_id=args.category,
                text=raw_text,
            )
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.command == "validate-voice-direction":
            raw = load_voice_direction(args.file)
            errs = validate_voice_direction(
                raw,
                require_non_empty_transcript=not args.allow_empty_transcript,
            )
            norm = normalize_voice_direction(raw)
            if args.write_canonical and not errs:
                out_p = Path(args.write_canonical)
                out_p.parent.mkdir(parents=True, exist_ok=True)
                out_p.write_text(json.dumps(norm, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            print(
                json.dumps(
                    {
                        "valid": len(errs) == 0,
                        "source_format_detected": norm["source_format_detected"],
                        "schema_version": norm["schema_version"],
                        "content_id": norm["content_id"],
                        "wire_dispatch_mode": norm["wire_dispatch_mode"],
                        "multi_block_live_verified": norm["multi_block_live_verified"],
                        "segment_count": len(norm["segments"]),
                        "errors": errs,
                        "wrote_canonical": args.write_canonical if (args.write_canonical and not errs) else None,
                    },
                    indent=2,
                    ensure_ascii=False,
                )
            )
            return 0 if not errs else 2

        qcfg = (
            QuotaConfig.from_json_file(args.quota_config)
            if Path(args.quota_config).is_file()
            else QuotaConfig.unconfigured_default()
        )
        qm = QuotaManager(qcfg)
        cache = TTSAudioCache(args.cache_dir)

        if args.command == "check":
            sdk_ok, sdk_ver = check_google_genai_sdk()
            env_st = load_env_safely()
            live_ok, live_reason = qm.check_live_ready(PRIMARY_MODEL)
            p_status = qm.get_status(PRIMARY_MODEL)
            lite_limit = qcfg.get_model_limit(OPTIONAL_LITE_MODEL)
            out = {
                "google_genai_sdk_ok": sdk_ok,
                "google_genai_version": sdk_ver,
                "env_file_exists": env_st.env_file_exists,
                "api_key_present": env_st.api_key_present,
                "primary_model": PRIMARY_MODEL,
                "primary_voice_candidate": PRIMARY_VOICE_CANDIDATE,
                "primary_voice_status": "USED_IN_EP001_CONFIG_TEMPLATE_PENDING_LOCK",
                "primary_live_quota_ready": live_ok,
                "primary_live_quota_reason": live_reason,
                "primary_limits": p_status["limits"],
                "primary_local_usage_today_pt": {
                    "rpd_used_today_pt": p_status["usage"]["rpd_used_today_pt"],
                    "requests_succeeded": p_status["usage"]["requests_succeeded"],
                    "requests_failed": p_status["usage"]["requests_failed"],
                    "rpd_remaining_today_pt": p_status["usage"]["rpd_remaining_today_pt"],
                    "rpd_remaining_usable_today_pt": p_status["usage"]["rpd_remaining_usable_today_pt"],
                    "eligible_for_non_retake_request": p_status["usage"]["eligible_for_non_retake_request"],
                },
                "flash_lite_model": OPTIONAL_LITE_MODEL,
                "flash_lite_enabled": bool(lite_limit.enabled) if lite_limit else False,
                "flash_lite_verified_from_dashboard": bool(lite_limit.verified_from_dashboard) if lite_limit else False,
                "auto_fallback_enabled": False,
                "live_authorization_note": "Configuration readiness ONLY — NOT authorization to invoke live Gemini API.",
                "local_ledger_disclaimer": p_status["usage"]["local_ledger_disclaimer"],
                "cache_summary": cache.summary(),
            }
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0 if sdk_ok else 1

        if args.command == "quota":
            print(json.dumps(qm.get_status(args.model), indent=2, ensure_ascii=False))
            return 0

        if args.command == "cache":
            print(json.dumps(cache.summary(), indent=2, ensure_ascii=False))
            return 0

        if args.command == "dry-run":
            client = GeminiTTSClient(mode="mock", cache=cache, quota_manager=qm)
            req = TTSRequest(
                transcript=args.text,
                voice=args.voice,
                model=args.model,
                speech_style=args.style,
                language=args.language,
                sample_rate=args.sample_rate,
                allow_flash_lite=args.allow_flash_lite,
            )
            report = client.dry_run(req)
            out = {
                "fingerprint": report.fingerprint,
                "model": report.model,
                "voice": report.voice,
                "api_version": report.api_version,
                "sdk_schema_validated": report.sdk_schema_validated,
                "cache_hit": report.cache_hit,
                "cache_reason": report.cache_reason,
                "spoken_word_count": report.spoken_word_count,
                "inline_vocal_tags": list(report.inline_vocal_tags),
                "estimated_input_tokens": report.estimated_input_tokens,
                "estimated_duration_range_s": list(report.estimated_duration_range_s),
                "pacing_note": report.pacing_note,
                "live_quota_ready": report.live_quota_ready,
                "live_quota_reason": report.live_quota_reason,
                "warnings": list(report.warnings),
                "request_payload": report.request_payload,
            }
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 0

        if args.command == "synthesize":
            vdir = load_voice_direction(args.voice_direction)
            ep_id = args.episode_id or str(vdir.get("content_id") or Path(args.voice_direction).parent.name)
            out_wav = Path(args.out)
            meta_p = Path(args.meta) if args.meta else out_wav.with_name("narration_meta.json")
            batch_auth = None
            wrapper = None
            is_manifest = False
            auth_path: Path | None = None
            if args.batch_auth:
                auth_path = Path(args.batch_auth)
                batch_auth, wrapper, is_manifest = _load_batch_auth_from_file(auth_path)
            try:
                result = run_episode_tts(
                    episode_id=ep_id,
                    voice_direction=vdir,
                    output_wav_path=out_wav,
                    meta_json_path=meta_p,
                    cache=cache,
                    quota_manager=qm,
                    mode="live" if args.live else "dry-run",
                    batch_auth=batch_auth,
                    confirm_single_live=bool(args.confirm_live),
                    respect_reserve=not args.use_retake_reserve,
                    allow_flash_lite=bool(args.allow_flash_lite),
                    allow_unverified_multiblock=bool(args.allow_unverified_multiblock),
                    max_rate_wait_seconds=float(args.max_rate_wait),
                )
            finally:
                if auth_path is not None and batch_auth is not None and args.live:
                    _persist_batch_auth(auth_path, batch_auth, wrapper, is_manifest)
            print(json.dumps(result, indent=2, ensure_ascii=False))
            return 0

        if args.command == "align":
            text = args.text
            if text.startswith("@"):
                text = Path(text[1:]).read_text(encoding="utf-8")
            vdir_obj = load_voice_direction(args.voice_direction) if args.voice_direction else None
            overrides_obj = (
                json.loads(Path(args.overrides).read_text(encoding="utf-8"))
                if args.overrides
                else None
            )
            manifest = align_wav_to_words_manifest(
                args.wav,
                text,
                content_id=args.content_id,
                fps=args.fps,
                language=args.language,
                output_json_path=args.out,
                reconcile_indonesian_numbers=not args.no_reconcile_numbers,
                snap_post_pause_onsets=not args.no_onset_snap,
                voice_direction=vdir_obj,
                alignment_overrides=overrides_obj,
                video_duration_seconds=args.video_duration,
            )
            if args.ts_out:
                export_words_ts(manifest, args.ts_out, symbol_prefix=args.ts_prefix)
            print(json.dumps(manifest["alignment_summary"], indent=2, ensure_ascii=False))
            return 0

    except Exception as exc:
        print(f"ERROR ({type(exc).__name__}): {redact_text(str(exc))}", file=sys.stderr)
        return 2

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
