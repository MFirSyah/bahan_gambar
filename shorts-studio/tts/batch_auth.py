"""Batch-level TTS authorization gate, pre-flight estimator & single-shot runner.

Enforces:
- ONE batch-level authorization covering all episodes in a batch (no per-part prompts).
- SHA-256 cache check BEFORE reservation/live dispatch (cache hits consume 0 quota & 0 auth slots).
- Explicit distinction between `requests_succeeded`, `requests_failed`, and local `requests_reserved`.
- Atomic per-episode single-shot sentinel (`audio/.tts_dispatch.lock.json`) preventing duplicate
  live requests for the same fingerprint (while safely permitting re-dispatch ONLY when a prior
  attempt failed strictly `pre_send=True` before reaching the provider).
- Zero blind retries (`max_retries=0` default).
"""

from __future__ import annotations

import datetime as dt
import json
import os
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Mapping, Sequence

from .cache import TTSAudioCache
from .client import GeminiTTSClient, InteractionsTransport, TTSRequest
from .config import PRIMARY_MODEL, PRIMARY_VOICE_CANDIDATE
from .errors import TTSConfigError, TTSDailyQuotaExhaustedError
from .quota import QuotaManager
from .redact import redact_text
from .voice_direction import load_voice_direction, voice_direction_to_tts_request


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


@dataclass
class BatchTTSAuthorization:
    """Single authorization record granting TTS synthesis budget for an entire batch."""

    batch_id: str
    authorized: bool
    authorized_by: str
    authorized_at_utc: str
    model: str = PRIMARY_MODEL
    voice: str = PRIMARY_VOICE_CANDIDATE
    max_live_requests: int = 0
    allowed_episode_ids: list[str] = field(default_factory=list)
    allow_flash_lite: bool = False
    allow_unverified_multiblock: bool = False
    respect_reserve: bool = True
    dispatched_live_episodes: list[str] = field(default_factory=list)
    cache_hit_episodes: list[str] = field(default_factory=list)
    notes: str = ""

    def remaining_live_budget(self) -> int:
        return max(0, int(self.max_live_requests) - len(self.dispatched_live_episodes))

    def to_dict(self) -> dict[str, Any]:
        return {
            "batch_id": self.batch_id,
            "authorized": self.authorized,
            "authorized_by": self.authorized_by,
            "authorized_at_utc": self.authorized_at_utc,
            "model": self.model,
            "voice": self.voice,
            "max_live_requests": int(self.max_live_requests),
            "allowed_episode_ids": list(self.allowed_episode_ids),
            "allow_flash_lite": bool(self.allow_flash_lite),
            "allow_unverified_multiblock": bool(self.allow_unverified_multiblock),
            "respect_reserve": bool(self.respect_reserve),
            "dispatched_live_episodes": list(self.dispatched_live_episodes),
            "cache_hit_episodes": list(self.cache_hit_episodes),
            "remaining_live_budget": self.remaining_live_budget(),
            "notes": self.notes,
        }

    @classmethod
    def from_dict(cls, raw: Mapping[str, Any]) -> "BatchTTSAuthorization":
        return cls(
            batch_id=str(raw.get("batch_id") or ""),
            authorized=bool(raw.get("authorized", False)),
            authorized_by=str(raw.get("authorized_by") or ""),
            authorized_at_utc=str(raw.get("authorized_at_utc") or ""),
            model=str(raw.get("model") or PRIMARY_MODEL),
            voice=str(raw.get("voice") or PRIMARY_VOICE_CANDIDATE),
            max_live_requests=int(raw.get("max_live_requests") or 0),
            allowed_episode_ids=[str(x) for x in (raw.get("allowed_episode_ids") or [])],
            allow_flash_lite=bool(raw.get("allow_flash_lite", False)),
            allow_unverified_multiblock=bool(raw.get("allow_unverified_multiblock", False)),
            respect_reserve=bool(raw.get("respect_reserve", True)),
            dispatched_live_episodes=[str(x) for x in (raw.get("dispatched_live_episodes") or [])],
            cache_hit_episodes=[str(x) for x in (raw.get("cache_hit_episodes") or [])],
            notes=str(raw.get("notes") or ""),
        )

    def check_episode_authorized(self, episode_id: str, model: str, *, is_cache_hit: bool) -> tuple[bool, str]:
        if is_cache_hit:
            return True, "Cache HIT: zero live API request or quota required."
        if not self.authorized:
            return False, f"Batch '{self.batch_id}' does not have live TTS authorization."
        if model != self.model:
            return False, (
                f"Model mismatch: batch authorized for '{self.model}', requested '{model}'. "
                "Do NOT mix Flash and Flash-Lite in the same batch without explicit approval."
            )
        if self.allowed_episode_ids and episode_id not in self.allowed_episode_ids:
            return False, f"Episode '{episode_id}' is not in authorized allowed_episode_ids for batch '{self.batch_id}'."
        if episode_id in self.dispatched_live_episodes:
            return False, f"Duplicate live dispatch blocked: '{episode_id}' already consumed a live slot in batch '{self.batch_id}'."
        if self.remaining_live_budget() <= 0:
            return False, (
                f"Batch live TTS budget exhausted ({len(self.dispatched_live_episodes)}/{self.max_live_requests} used)."
            )
        return True, "Authorized under batch-level TTS gate."


def plan_batch_tts(
    episodes: Sequence[Mapping[str, Any]],
    *,
    cache: TTSAudioCache,
    quota_manager: QuotaManager,
    model: str = PRIMARY_MODEL,
    respect_reserve: bool = True,
    allow_flash_lite: bool = False,
    allow_unverified_multiblock: bool = False,
) -> dict[str, Any]:
    """Compute offline TTS pre-flight projection for an entire batch (ZERO API calls).

    Each item in *episodes* must contain `episode_id` and either `voice_direction_path`
    or inline `voice_direction` dict (if missing/empty draft, counts as 1 planned request).
    """
    dry_client = GeminiTTSClient(mode="mock", max_retries=0, cache=cache, quota_manager=quota_manager)
    q_status = quota_manager.get_status(model)
    usage = q_status["usage"]
    limits = q_status["limits"]

    per_episode: list[dict[str, Any]] = []
    cache_hits = 0
    existing_wavs = 0
    live_needed = 0
    est_tokens_total = 0
    seen_fingerprints: dict[str, str] = {}

    for ep in episodes:
        eid = str(ep["episode_id"])
        raw_wav = Path(ep["audio_raw_path"]) if ep.get("audio_raw_path") else None
        if raw_wav and raw_wav.is_file() and raw_wav.stat().st_size > 44:
            existing_wavs += 1
            per_episode.append(
                {
                    "episode_id": eid,
                    "state": "existing_wav_present",
                    "cache_hit": True,
                    "needs_live_request": False,
                    "wav_path": str(raw_wav),
                }
            )
            continue

        vdir_obj = ep.get("voice_direction")
        vdir_path = Path(ep["voice_direction_path"]) if ep.get("voice_direction_path") else None
        if vdir_obj is None and vdir_path and vdir_path.is_file():
            vdir_obj = load_voice_direction(vdir_path)

        if not vdir_obj or not str(vdir_obj.get("tts_transcript") or "").strip():
            # Pre-script planning estimate (1 request per Short)
            live_needed += 1
            per_episode.append(
                {
                    "episode_id": eid,
                    "state": "planned_not_scripted",
                    "cache_hit": False,
                    "needs_live_request": True,
                    "estimated_input_tokens": None,
                    "note": "Script/transcript pending; estimated as 1 single-block TTS request.",
                }
            )
            continue

        req = voice_direction_to_tts_request(
            vdir_obj,
            allow_flash_lite=allow_flash_lite,
            allow_unverified_multiblock=allow_unverified_multiblock,
            validate_with_sdk_schema=False,
        )
        rep = dry_client.dry_run(req)
        duplicate_in_batch_of = seen_fingerprints.get(rep.fingerprint)
        if not duplicate_in_batch_of:
            seen_fingerprints[rep.fingerprint] = eid

        if rep.cache_hit:
            cache_hits += 1
            needs_live = False
        elif duplicate_in_batch_of:
            # Second identical payload in same batch will hit cache after first runs
            cache_hits += 1
            needs_live = False
        else:
            live_needed += 1
            needs_live = True
            est_tokens_total += rep.estimated_input_tokens

        per_episode.append(
            {
                "episode_id": eid,
                "state": "cache_hit" if rep.cache_hit else ("dedup_in_batch" if duplicate_in_batch_of else "live_needed"),
                "fingerprint": rep.fingerprint,
                "model": rep.model,
                "voice": rep.voice,
                "cache_hit": rep.cache_hit,
                "duplicate_of_episode": duplicate_in_batch_of,
                "needs_live_request": needs_live,
                "spoken_word_count": rep.spoken_word_count,
                "estimated_input_tokens": rep.estimated_input_tokens,
                "estimated_duration_range_s": list(rep.estimated_duration_range_s),
                "warnings": list(rep.warnings),
            }
        )

    cap_ok, cap_reason = (
        (True, "Zero live requests needed (all served from existing WAV / SHA-256 cache).")
        if live_needed == 0
        else quota_manager.has_capacity_for_request(
            model,
            required_requests=live_needed,
            respect_reserve=respect_reserve,
        )
    )

    return {
        "checked_at_utc": _utc_now_iso(),
        "model": model,
        "total_episodes": len(episodes),
        "existing_wav_count": existing_wavs,
        "cache_hit_count": cache_hits,
        "live_requests_needed": live_needed,
        "estimated_total_input_tokens": est_tokens_total,
        "respect_reserve": respect_reserve,
        "capacity_sufficient_local_ledger": cap_ok,
        "capacity_reason": cap_reason,
        # Explicitly separate succeeded vs failed vs local reserved slots!
        "local_quota_snapshot": {
            "day_pt": q_status["day_pt"],
            "reset_at_pt": q_status["reset_at_pt"],
            "reset_at_utc": q_status["reset_at_utc"],
            "configured_rpd": limits["rpd"],
            "reserve_rpd_for_retakes": limits["reserve_rpd_for_retakes"],
            "rpd_usable_without_reserve": limits["rpd_usable_without_reserve"],
            "local_slots_reserved_today_pt": usage["rpd_used_today_pt"],
            "requests_succeeded_today_pt": usage["requests_succeeded"],
            "requests_failed_today_pt": usage["requests_failed"],
            "requests_unknown_state_today_pt": usage["requests_unknown_state"],
            "requests_cache_hits_today_pt": usage["requests_cache_hits"],
            "rpd_remaining_total_today_pt": usage["rpd_remaining_today_pt"],
            "rpd_remaining_usable_today_pt": usage["rpd_remaining_usable_today_pt"],
            "remote_rpd_exhausted": usage["remote_rpd_exhausted"],
            "disclaimer": usage["local_ledger_disclaimer"],
        },
        "episodes": per_episode,
    }


def run_episode_tts(
    *,
    episode_id: str,
    voice_direction: Mapping[str, Any],
    output_wav_path: str | Path,
    meta_json_path: str | Path,
    cache: TTSAudioCache,
    quota_manager: QuotaManager,
    mode: str = "dry-run",  # "dry-run" | "live" | "mock"
    batch_auth: BatchTTSAuthorization | None = None,
    confirm_single_live: bool = False,
    transport: InteractionsTransport | None = None,
    respect_reserve: bool = True,
    allow_flash_lite: bool = False,
    allow_unverified_multiblock: bool = False,
    max_rate_wait_seconds: float = 65.0,
    validate_with_sdk_schema: bool = True,
) -> dict[str, Any]:
    """Generic single-shot episode TTS synthesis runner.

    - Checks cache first (zero quota / zero auth budget on hit).
    - Enforces atomic `.tts_dispatch.lock.json` sentinel before any non-cached live/mock dispatch.
    - Allows re-dispatch ONLY when the recorded prior attempt failed with `pre_send=True`
      (never reached the provider).
    - Uses `max_retries=0` (zero blind retry).
    """
    out_wav = Path(output_wav_path)
    meta_path = Path(meta_json_path)
    sentinel_path = out_wav.parent / ".tts_dispatch.lock.json"

    req: TTSRequest = voice_direction_to_tts_request(
        voice_direction,
        allow_flash_lite=allow_flash_lite,
        allow_unverified_multiblock=allow_unverified_multiblock,
        validate_with_sdk_schema=validate_with_sdk_schema,
    )

    dry_client = GeminiTTSClient(mode="mock", max_retries=0, cache=cache, quota_manager=quota_manager)
    rep = dry_client.dry_run(req)

    if mode == "dry-run":
        return {
            "episode_id": episode_id,
            "outcome": "DRY_RUN",
            "mode": "dry-run",
            "fingerprint": rep.fingerprint,
            "model": rep.model,
            "voice": rep.voice,
            "api_version": rep.api_version,
            "sdk_schema_validated": rep.sdk_schema_validated,
            "cache_hit": rep.cache_hit,
            "cache_reason": rep.cache_reason,
            "spoken_word_count": rep.spoken_word_count,
            "inline_vocal_tags": list(rep.inline_vocal_tags),
            "estimated_input_tokens": rep.estimated_input_tokens,
            "estimated_duration_range_s": list(rep.estimated_duration_range_s),
            "live_quota_ready": rep.live_quota_ready,
            "live_quota_reason": rep.live_quota_reason,
            "quota_usage": rep.quota_status["usage"],
            "warnings": list(rep.warnings),
            "sentinel_exists": sentinel_path.exists(),
        }

    if mode not in ("live", "mock"):
        raise TTSConfigError(f"Unsupported TTS runner mode: {mode!r}")

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    meta_path.parent.mkdir(parents=True, exist_ok=True)

    # 1. If output WAV already exists with matching fingerprint recorded in meta -> idempotent skip!
    if out_wav.is_file() and meta_path.is_file():
        try:
            prev_meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if (
                prev_meta.get("outcome") in ("SUCCESS", "REUSED_EXISTING")
                and prev_meta.get("fingerprint") == rep.fingerprint
                and out_wav.stat().st_size > 44
            ):
                return {**prev_meta, "outcome": "REUSED_EXISTING", "cache_hit": True, "reused_local_wav": True}
        except Exception:
            pass

    # 2. Enforce authorization gate before any network dispatch (skipped cleanly on cache HIT!)
    if batch_auth is not None:
        ok_auth, auth_msg = batch_auth.check_episode_authorized(
            episode_id, req.model, is_cache_hit=rep.cache_hit
        )
        if not ok_auth:
            raise TTSConfigError(f"TTS_BATCH_AUTH_BLOCKED: {auth_msg}")
    elif mode == "live" and not rep.cache_hit and not confirm_single_live:
        raise TTSConfigError(
            "TTS_AUTH_REQUIRED: Live synthesis requires either a valid BatchTTSAuthorization "
            "(--batch-auth) or explicit single-shot confirmation (--confirm-live)."
        )

    # 3. Pre-check local quota capacity BEFORE writing dispatch sentinel (skip on cache HIT)
    if not rep.cache_hit and (mode == "live" or quota_manager.enforce_in_mock):
        eff_reserve = batch_auth.respect_reserve if batch_auth is not None else respect_reserve
        cap_ok, cap_reason = quota_manager.has_capacity_for_request(
            req.model,
            required_requests=1,
            respect_reserve=eff_reserve,
        )
        if not cap_ok:
            st = quota_manager.get_status(req.model)
            raise TTSDailyQuotaExhaustedError(
                f"TTS_QUOTA_BLOCKED: {cap_reason}",
                model=req.model,
                project_id=quota_manager.config.project_id,
                reset_at_pt=st["reset_at_pt"],
                reset_at_utc=st["reset_at_utc"],
            )

    # 4. Single-shot duplicate-request sentinel (only needed when NOT hitting cache)
    dispatched_at = _utc_now_iso()
    if not rep.cache_hit:
        if sentinel_path.exists():
            prior_lock = {}
            try:
                prior_lock = json.loads(sentinel_path.read_text(encoding="utf-8"))
            except Exception:
                pass
            # Only permit replacement if prior attempt was strictly confirmed pre_send=True
            # (e.g. local sandbox proxy blocked before reaching Google API)
            if prior_lock.get("status") == "failed_pre_send" and prior_lock.get("pre_send") is True:
                sentinel_path.unlink(missing_ok=True)
            else:
                raise TTSConfigError(
                    f"DUPLICATE_DISPATCH_BLOCKED: Sentinel '{sentinel_path}' already exists "
                    f"(status={prior_lock.get('status')!r}, fp={str(prior_lock.get('fingerprint', ''))[:12]}). "
                    "Refusing automatic duplicate request to protect quota."
                )
        fd = os.open(str(sentinel_path), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(
                json.dumps(
                    {
                        "episode_id": episode_id,
                        "fingerprint": rep.fingerprint,
                        "model": req.model,
                        "mode": mode,
                        "status": "in_flight",
                        "pre_send": False,
                        "dispatched_at_utc": dispatched_at,
                    },
                    indent=2,
                )
                + "\n"
            )

    eff_reserve = batch_auth.respect_reserve if batch_auth is not None else respect_reserve
    client = GeminiTTSClient(
        mode=mode,
        max_retries=0,
        cache=cache,
        quota_manager=quota_manager,
        transport=transport,
    )
    t0 = time.monotonic()
    try:
        res = client.synthesize(
            req,
            output_path=out_wav,
            use_cache=True,
            save_to_cache=True,
            wait_if_rate_limited=True,
            max_rate_wait_seconds=max_rate_wait_seconds,
            respect_reserve=eff_reserve,
            overwrite_output=True,
        )
        latency = round(time.monotonic() - t0, 3)
        q_after = quota_manager.get_status(req.model)

        if sentinel_path.exists() and not res.cache_hit:
            sentinel_path.write_text(
                json.dumps(
                    {
                        "episode_id": episode_id,
                        "fingerprint": res.fingerprint,
                        "model": res.model,
                        "mode": res.mode,
                        "status": "succeeded",
                        "pre_send": False,
                        "dispatched_at_utc": dispatched_at,
                        "completed_at_utc": _utc_now_iso(),
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )

        if batch_auth is not None:
            if res.cache_hit:
                if episode_id not in batch_auth.cache_hit_episodes:
                    batch_auth.cache_hit_episodes.append(episode_id)
            else:
                if episode_id not in batch_auth.dispatched_live_episodes:
                    batch_auth.dispatched_live_episodes.append(episode_id)

        meta: dict[str, Any] = {
            "content_id": episode_id,
            "episode_id": episode_id,
            "outcome": "SUCCESS",
            "dispatched_at_utc": dispatched_at,
            "latency_seconds": latency,
            "mode": res.mode,
            "cache_hit": res.cache_hit,
            "attempts": res.attempts,
            "max_retries": 0,
            "fingerprint": res.fingerprint,
            "model": res.model,
            "voice": res.voice,
            "api_version": res.api_version,
            "interaction_id": res.interaction_id,
            "output_wav_path": str(res.output_path) if res.output_path else None,
            "cache_wav_path": str(res.cache_wav_path) if res.cache_wav_path else None,
            "cache_meta_path": str(res.cache_meta_path) if res.cache_meta_path else None,
            "batch_id": batch_auth.batch_id if batch_auth else None,
            "wav_info": {
                "byte_size": res.wav_info.byte_size,
                "format_name": res.wav_info.format_name,
                "channels": res.wav_info.channels,
                "sample_rate": res.wav_info.sample_rate,
                "bits_per_sample": res.wav_info.bits_per_sample,
                "duration_seconds": res.wav_info.duration_seconds,
                "peak_abs": res.wav_info.peak_abs,
                "rms": res.wav_info.rms,
                "is_all_zero": res.wav_info.is_all_zero,
                "sha256": res.wav_info.sha256,
            },
            "usage": {
                "input_tokens": res.usage.input_tokens,
                "output_tokens": res.usage.output_tokens,
                "total_tokens": res.usage.total_tokens,
            },
            "warnings": list(res.warnings),
            "quota_status_after": q_after["usage"],
        }
        meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        return meta

    except Exception as exc:
        latency = round(time.monotonic() - t0, 3)
        is_pre_send = bool(getattr(exc, "pre_send", False))
        server_unknown = bool(getattr(exc, "server_state_unknown", not is_pre_send))

        if sentinel_path.exists():
            sentinel_path.write_text(
                json.dumps(
                    {
                        "episode_id": episode_id,
                        "fingerprint": rep.fingerprint,
                        "model": req.model,
                        "mode": mode,
                        "status": "failed_pre_send" if is_pre_send else "failed_post_or_unknown",
                        "pre_send": is_pre_send,
                        "server_state_unknown": server_unknown,
                        "error_type": type(exc).__name__,
                        "dispatched_at_utc": dispatched_at,
                        "failed_at_utc": _utc_now_iso(),
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )

        # Only count against batch auth budget when request was NOT a confirmed pre-send block
        if batch_auth is not None and not is_pre_send:
            if episode_id not in batch_auth.dispatched_live_episodes:
                batch_auth.dispatched_live_episodes.append(episode_id)

        err_meta = {
            "content_id": episode_id,
            "episode_id": episode_id,
            "outcome": "FAILED_PRE_SEND" if is_pre_send else "FAILED_NO_RETRY",
            "dispatched_at_utc": dispatched_at,
            "latency_seconds": latency,
            "fingerprint": rep.fingerprint,
            "model": req.model,
            "voice": req.voice,
            "error_type": type(exc).__name__,
            "pre_send": is_pre_send,
            "server_state_unknown": server_unknown,
            "http_status": getattr(exc, "http_status", None),
            "error_message": redact_text(str(exc)),
            "batch_id": batch_auth.batch_id if batch_auth else None,
            "quota_status_after": quota_manager.get_status(req.model)["usage"],
        }
        meta_path.write_text(json.dumps(err_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        raise
