"""Timezone-aware Rate Limiter & Quota Manager for Gemini TTS.

Enforces:
- RPM (requests per minute, rolling 60s window)
- TPM (tokens per minute, rolling 60s window when token metrics & limit exist)
- RPD (requests per day, reset strictly at midnight Pacific Time `America/Los_Angeles`)
- Separate quota tracking per `(project_id, model_id)` bucket
- Persistent daily usage ledger JSON (`.tts-quota-log.json`, gitignored)
- Structured success / failure / unknown-state request logging (secret-free)
- Concurrency protection via threading `RLock` + cross-process advisory file lock
- Fail-closed guard: live API mode MUST stop with `TTSQuotaNotConfiguredError`
  when actual AI Studio dashboard limits are null or unverified.
  Mock and dry-run modes remain runnable without live quota limits.
"""

from __future__ import annotations

import contextlib
import datetime as dt
import json
import os
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Iterator, Mapping
from zoneinfo import ZoneInfo

from .config import DEFAULT_TIMEZONE, ModelQuotaLimit, QuotaConfig
from .errors import (
    TTSDailyQuotaExhaustedError,
    TTSQuotaNotConfiguredError,
    TTSRateLimitLocalError,
)
from .redact import redact_mapping, redact_text

LEDGER_SCHEMA_VERSION = "1.0.0"
WINDOW_SECONDS = 60.0
MAX_EVENTS_PER_BUCKET = 500


def get_pacific_zone(tz_name: str = DEFAULT_TIMEZONE) -> ZoneInfo:
    """Return timezone object for Pacific Time (`America/Los_Angeles`, DST-aware)."""
    return ZoneInfo(tz_name)


def pacific_day_bounds(
    now_utc: dt.datetime,
    tz_name: str = DEFAULT_TIMEZONE,
) -> tuple[str, dt.datetime, dt.datetime]:
    """Return `(day_key_pt, next_reset_pt, next_reset_utc)` for *now_utc*.

    Google Gemini API daily quotas (RPD) reset at midnight Pacific Time,
    automatically handling PST (UTC-8) and PDT (UTC-7) transitions.
    """
    if now_utc.tzinfo is None:
        raise ValueError("now_utc must be timezone-aware (UTC).")
    tz = get_pacific_zone(tz_name)
    now_pt = now_utc.astimezone(tz)
    day_key = now_pt.strftime("%Y-%m-%d")
    next_date = now_pt.date() + dt.timedelta(days=1)
    # Midnight local Pacific time on next calendar date
    next_reset_pt = dt.datetime(next_date.year, next_date.month, next_date.day, 0, 0, 0, tzinfo=tz)
    next_reset_utc = next_reset_pt.astimezone(dt.timezone.utc)
    return day_key, next_reset_pt, next_reset_utc


@contextlib.contextmanager
def _interprocess_file_lock(lock_path: Path, timeout_seconds: float = 10.0) -> Iterator[None]:
    """Cross-process exclusive advisory file lock (Windows msvcrt + POSIX fcntl)."""
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    fh = open(lock_path, "a+b")
    try:
        # Ensure at least 1 byte exists for Windows msvcrt.locking
        fh.seek(0, os.SEEK_END)
        if fh.tell() == 0:
            fh.write(b"0")
            fh.flush()
        deadline = time.monotonic() + timeout_seconds
        acquired = False
        while True:
            try:
                fh.seek(0)
                if os.name == "nt":
                    import msvcrt

                    msvcrt.locking(fh.fileno(), msvcrt.LK_NBLCK, 1)
                else:
                    import fcntl

                    fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                acquired = True
                break
            except OSError:
                if time.monotonic() >= deadline:
                    raise TimeoutError(f"Could not acquire quota lock file '{lock_path}' within {timeout_seconds}s.")
                time.sleep(0.02)
        try:
            yield
        finally:
            if acquired:
                fh.seek(0)
                try:
                    if os.name == "nt":
                        import msvcrt

                        msvcrt.locking(fh.fileno(), msvcrt.LK_UNLCK, 1)
                    else:
                        import fcntl

                        fcntl.flock(fh.fileno(), fcntl.LOCK_UN)
                except OSError:
                    pass
    finally:
        fh.close()


def _atomic_write_json(path: Path, payload: Mapping[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=".quotatmp_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


@dataclass(frozen=True)
class QuotaReservation:
    """Token returned when a request slot is atomically reserved."""

    reservation_id: str
    project_id: str
    model_id: str
    day_key_pt: str
    reserved_at_utc: str
    estimated_tokens: int
    mode: str  # "live" or "mock"
    waited_seconds: float = 0.0


class QuotaManager:
    """Thread-safe & process-safe RPM/TPM/RPD limiter with persistent PT daily ledger."""

    _thread_locks_guard = threading.Lock()
    _thread_locks: dict[str, threading.RLock] = {}

    def __init__(
        self,
        config: QuotaConfig,
        *,
        clock: Callable[[], dt.datetime] | None = None,
        sleep_fn: Callable[[float], None] | None = None,
        enforce_in_mock: bool = False,
    ) -> None:
        self.config = config
        self._clock = clock or (lambda: dt.datetime.now(dt.timezone.utc))
        self._sleep = sleep_fn or time.sleep
        self.enforce_in_mock = enforce_in_mock
        self.ledger_path = Path(config.ledger_path)
        self.lock_path = self.ledger_path.with_suffix(self.ledger_path.suffix + ".lock")
        self._rlock = self._get_thread_lock(str(self.ledger_path.resolve()))

    @classmethod
    def _get_thread_lock(cls, key: str) -> threading.RLock:
        with cls._thread_locks_guard:
            lock = cls._thread_locks.get(key)
            if lock is None:
                lock = threading.RLock()
                cls._thread_locks[key] = lock
            return lock

    def _now_utc(self) -> dt.datetime:
        now = self._clock()
        if now.tzinfo is None:
            return now.replace(tzinfo=dt.timezone.utc)
        return now.astimezone(dt.timezone.utc)

    def _bucket_key(self, model_id: str, project_id: str | None = None) -> str:
        pid = project_id or self.config.project_id
        return f"{pid}::{model_id}"

    def _read_ledger_unlocked(self) -> dict[str, Any]:
        if not self.ledger_path.is_file():
            return {
                "schema_version": LEDGER_SCHEMA_VERSION,
                "timezone": self.config.timezone,
                "buckets": {},
            }
        try:
            raw = json.loads(self.ledger_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("buckets"), dict):
                return raw
        except Exception:
            pass
        return {
            "schema_version": LEDGER_SCHEMA_VERSION,
            "timezone": self.config.timezone,
            "buckets": {},
        }

    def _get_or_init_day_unlocked(
        self,
        ledger: dict[str, Any],
        model_id: str,
        project_id: str,
        day_key_pt: str,
        next_reset_pt: dt.datetime,
        next_reset_utc: dt.datetime,
    ) -> dict[str, Any]:
        bkey = self._bucket_key(model_id, project_id)
        bucket = ledger["buckets"].setdefault(
            bkey,
            {
                "project_id": project_id,
                "model_id": model_id,
                "days": {},
                "recent_requests": [],
            },
        )
        day = bucket["days"].setdefault(
            day_key_pt,
            {
                "day_pt": day_key_pt,
                "reset_at_pt": next_reset_pt.isoformat(),
                "reset_at_utc": next_reset_utc.isoformat(),
                "requests_reserved": 0,
                "requests_succeeded": 0,
                "requests_failed": 0,
                "requests_unknown_state": 0,
                "requests_cache_hits": 0,
                "tokens_total": 0,
                "tokens_input": 0,
                "tokens_output": 0,
                "remote_rpd_exhausted": False,
                "remote_rpd_exhausted_at_utc": None,
                "configured_rpd_snapshot": None,
                "events": [],
            },
        )
        return day

    def _prune_recent(self, recent: list[dict[str, Any]], now_ts: float) -> list[dict[str, Any]]:
        cutoff = now_ts - WINDOW_SECONDS
        return [r for r in recent if float(r.get("ts", 0.0)) > cutoff]

    def _require_limit_for_live(self, model_id: str) -> ModelQuotaLimit:
        limit = self.config.get_model_limit(model_id)
        if limit is None:
            raise TTSQuotaNotConfiguredError(
                f"No quota configuration entry exists for model '{model_id}'. "
                "Add actual RPM/TPM/RPD limits from Google AI Studio dashboard to "
                "docs/tts_quota_limits.json before running live API requests."
            )
        ok, reason = limit.validate_for_live()
        if not ok:
            raise TTSQuotaNotConfiguredError(reason, details={"model": model_id, "project_id": self.config.project_id})
        return limit

    def check_live_ready(self, model_id: str) -> tuple[bool, str]:
        """Return (is_ready, human_message) without modifying ledger state."""
        limit = self.config.get_model_limit(model_id)
        if limit is None:
            return False, f"Model '{model_id}' missing from quota config."
        return limit.validate_for_live()

    def _resolve_project_id(self, model_id: str, project_id: str | None = None) -> str:
        if project_id:
            return project_id
        limit = self.config.get_model_limit(model_id)
        if limit and limit.project_id:
            return limit.project_id
        return self.config.project_id

    def has_capacity_for_request(
        self,
        model_id: str,
        *,
        required_requests: int = 1,
        respect_reserve: bool = True,
        project_id: str | None = None,
    ) -> tuple[bool, str]:
        """Check whether local ledger shows enough RPD (including retake reserve).

        For a single non-retake live test with `reserve_rpd_for_retakes=1`, this
        requires at least `1 + 1 = 2` total remaining RPD slots in the local ledger.
        NOTE: Always cross-check actual usage on https://aistudio.google.com/rate-limit
        because local ledger does not reflect external calls made outside this studio.
        """
        st = self.get_status(model_id, project_id=project_id)
        if not st["live_ready"]:
            return False, str(st["live_ready_reason"])
        if st["usage"]["remote_rpd_exhausted"]:
            return False, f"Remote API reported RPD exhausted until {st['reset_at_pt']}."
        rem_total = st["usage"]["rpd_remaining_today_pt"]
        reserve = int(st["limits"]["reserve_rpd_for_retakes"] or 0) if respect_reserve else 0
        min_needed = required_requests + reserve
        if rem_total is None or rem_total < min_needed:
            return False, (
                f"Insufficient local RPD for '{model_id}': {rem_total} remaining, "
                f"need at least {min_needed} ({required_requests} request(s) + {reserve} retake reserve)."
            )
        return True, (
            f"OK (local ledger only: {rem_total} total remaining >= {min_needed} required; "
            f"verify actual dashboard usage before live call)."
        )

    def get_status(
        self,
        model_id: str,
        *,
        project_id: str | None = None,
    ) -> dict[str, Any]:
        """Return timezone-aware snapshot of daily & rolling-minute quota usage."""
        pid = self._resolve_project_id(model_id, project_id)
        now_utc = self._now_utc()
        now_ts = now_utc.timestamp()
        day_key_pt, next_reset_pt, next_reset_utc = pacific_day_bounds(now_utc, self.config.timezone)
        limit = self.config.get_model_limit(model_id)
        live_ok, live_reason = self.check_live_ready(model_id)

        with self._rlock:
            with _interprocess_file_lock(self.lock_path):
                ledger = self._read_ledger_unlocked()
                bkey = self._bucket_key(model_id, pid)
                bucket = ledger["buckets"].get(bkey, {})
                day = (bucket.get("days") or {}).get(day_key_pt, {})
                recent = self._prune_recent(list(bucket.get("recent_requests") or []), now_ts)

        used_rpd = int(day.get("requests_reserved", 0) or 0)
        used_rpm = len(recent)
        # Gemini API TPM meters INPUT tokens per rolling 60s window (not output audio tokens).
        used_tpm = sum(int(r.get("input_tokens", r.get("tokens", 0)) or 0) for r in recent)
        rpd_limit = limit.rpd if limit else None
        reserve_rpd = int(limit.reserve_rpd_for_retakes or 0) if limit else 0
        usable_rpd = max(0, rpd_limit - reserve_rpd) if rpd_limit is not None else None
        remaining_rpd = max(0, rpd_limit - used_rpd) if rpd_limit is not None else None
        remaining_usable_rpd = max(0, usable_rpd - used_rpd) if usable_rpd is not None else None
        remote_exhausted = bool(day.get("remote_rpd_exhausted", False))
        if remote_exhausted and rpd_limit is not None:
            snap = day.get("configured_rpd_snapshot")
            # Clear remote-exhaustion only if user explicitly raised configured RPD limit
            if snap is not None and rpd_limit > int(snap):
                remote_exhausted = False
            else:
                remaining_rpd = 0
                remaining_usable_rpd = 0

        min_req_with_reserve = 1 + reserve_rpd
        eligible_non_retake = bool(
            live_ok
            and not remote_exhausted
            and remaining_rpd is not None
            and remaining_rpd >= min_req_with_reserve
        )

        return {
            "project_id": pid,
            "model_id": model_id,
            "bucket_key": self._bucket_key(model_id, pid),
            "enabled": bool(limit.enabled) if limit else False,
            "role": limit.role if limit else "unknown",
            "timezone": self.config.timezone,
            "tpm_basis": "input_tokens_per_minute",
            "day_pt": day_key_pt,
            "now_utc": now_utc.isoformat(),
            "reset_at_pt": next_reset_pt.isoformat(),
            "reset_at_utc": next_reset_utc.isoformat(),
            "seconds_until_rpd_reset": max(0.0, round((next_reset_utc - now_utc).total_seconds(), 2)),
            "live_ready": live_ok,
            "live_ready_reason": live_reason,
            "limits": {
                "rpm": limit.rpm if limit else None,
                "tpm": limit.tpm if limit else None,
                "rpd": rpd_limit,
                "reserve_rpd_for_retakes": reserve_rpd,
                "rpd_usable_without_reserve": usable_rpd,
                "min_total_rpd_required_with_reserve": min_req_with_reserve,
                "min_request_spacing_seconds": limit.min_request_spacing_seconds if limit else None,
                "verified_from_dashboard": limit.verified_from_dashboard if limit else False,
                "verified_at": limit.verified_at if limit else None,
            },
            "usage": {
                "rpm_used_last_60s": used_rpm,
                "tpm_input_used_last_60s": used_tpm,
                "tpm_used_last_60s": used_tpm,
                "rpd_used_today_pt": used_rpd,
                "rpd_remaining_today_pt": remaining_rpd,
                "rpd_remaining_usable_today_pt": remaining_usable_rpd,
                "eligible_for_non_retake_request": eligible_non_retake,
                "requests_succeeded": int(day.get("requests_succeeded", 0) or 0),
                "requests_failed": int(day.get("requests_failed", 0) or 0),
                "requests_unknown_state": int(day.get("requests_unknown_state", 0) or 0),
                "requests_cache_hits": int(day.get("requests_cache_hits", 0) or 0),
                "tokens_input_today_pt": int(day.get("tokens_input", 0) or 0),
                "tokens_output_today_pt": int(day.get("tokens_output", 0) or 0),
                "tokens_total_today_pt": int(day.get("tokens_total", 0) or 0),
                "remote_rpd_exhausted": remote_exhausted,
                "local_ledger_disclaimer": (
                    "Local ledger tracks requests made through this studio only; "
                    "do NOT assume Google AI Studio dashboard usage is zero without checking "
                    "https://aistudio.google.com/rate-limit."
                ),
            },
        }

    def acquire(
        self,
        model_id: str,
        *,
        estimated_tokens: int = 0,
        mode: str = "live",
        project_id: str | None = None,
        wait_if_rate_limited: bool = True,
        max_wait_seconds: float = 65.0,
        respect_reserve: bool = True,
    ) -> QuotaReservation:
        """Atomically verify and reserve 1 request slot (RPM, input-TPM, RPD).

        - `respect_reserve=True` by default protects `reserve_rpd_for_retakes`
          (for RPD=10, reserve=1: caps normal calls at 9, requiring >= 2 total
          remaining slots). Pass `respect_reserve=False` ONLY for an explicit retake.
        - `estimated_tokens` represents INPUT tokens (per Gemini API TPM definition).
        - In `live` mode, fails closed with `TTSQuotaNotConfiguredError` if
          dashboard quota limits are unset/unverified.
        - In `mock` mode, bypasses live verification unless `enforce_in_mock=True`.
        - Never allows concurrent threads/processes to silently bypass RPD.
        """
        pid = self._resolve_project_id(model_id, project_id)
        if estimated_tokens < 0:
            estimated_tokens = 0

        should_enforce = (mode == "live") or self.enforce_in_mock
        limit: ModelQuotaLimit | None = None
        if should_enforce:
            if mode == "live":
                limit = self._require_limit_for_live(model_id)
            else:
                limit = self.config.get_model_limit(model_id)
                if limit is None or limit.rpm is None or limit.rpd is None:
                    raise TTSQuotaNotConfiguredError(
                        f"Mock quota enforcement enabled, but limits missing for '{model_id}'."
                    )

        total_waited = 0.0
        while True:
            wait_needed = 0.0
            wait_scope = "rpm"

            with self._rlock:
                with _interprocess_file_lock(self.lock_path):
                    now_utc = self._now_utc()
                    now_ts = now_utc.timestamp()
                    day_key_pt, next_reset_pt, next_reset_utc = pacific_day_bounds(
                        now_utc, self.config.timezone
                    )
                    ledger = self._read_ledger_unlocked()
                    day = self._get_or_init_day_unlocked(
                        ledger, model_id, pid, day_key_pt, next_reset_pt, next_reset_utc
                    )
                    bkey = self._bucket_key(model_id, pid)
                    bucket = ledger["buckets"][bkey]
                    recent = self._prune_recent(list(bucket.get("recent_requests") or []), now_ts)
                    bucket["recent_requests"] = recent

                    if not should_enforce:
                        res_id = uuid.uuid4().hex[:12]
                        return QuotaReservation(
                            reservation_id=res_id,
                            project_id=pid,
                            model_id=model_id,
                            day_key_pt=day_key_pt,
                            reserved_at_utc=now_utc.isoformat(),
                            estimated_tokens=estimated_tokens,
                            mode=mode,
                            waited_seconds=0.0,
                        )

                    assert limit is not None and limit.rpd is not None and limit.rpm is not None

                    # 1. Check remote RPD exhaustion flag (unless user reconfigured higher RPD)
                    if day.get("remote_rpd_exhausted"):
                        snap = day.get("configured_rpd_snapshot")
                        if snap is None or limit.rpd <= int(snap):
                            raise TTSDailyQuotaExhaustedError(
                                f"Daily RPD quota for '{model_id}' (project '{pid}') was reported "
                                f"exhausted by Google API on {day_key_pt} PT. Stopping until "
                                f"{next_reset_pt.isoformat()} (or quota reconfiguration).",
                                model=model_id,
                                project_id=pid,
                                reset_at_pt=next_reset_pt.isoformat(),
                                reset_at_utc=next_reset_utc.isoformat(),
                            )
                        day["remote_rpd_exhausted"] = False
                        day["remote_rpd_exhausted_at_utc"] = None

                    # 2. Check local RPD limit (strict hard ceiling)
                    effective_rpd = (
                        max(0, limit.rpd - limit.reserve_rpd_for_retakes)
                        if respect_reserve
                        else limit.rpd
                    )
                    used_rpd = int(day.get("requests_reserved", 0) or 0)
                    if used_rpd >= effective_rpd:
                        reserve_msg = (
                            f" (reserving {limit.reserve_rpd_for_retakes} of {limit.rpd} RPD for retakes)"
                            if respect_reserve and limit.reserve_rpd_for_retakes > 0
                            else ""
                        )
                        raise TTSDailyQuotaExhaustedError(
                            f"Daily RPD limit reached for '{model_id}' (project '{pid}'): "
                            f"{used_rpd}/{effective_rpd} used on {day_key_pt} PT{reserve_msg}. "
                            f"Resets at midnight Pacific Time: {next_reset_pt.isoformat()} "
                            f"({next_reset_utc.isoformat()}).",
                            model=model_id,
                            project_id=pid,
                            reset_at_pt=next_reset_pt.isoformat(),
                            reset_at_utc=next_reset_utc.isoformat(),
                        )

                    # 3. Check optional minimum conservative spacing
                    spacing = limit.effective_spacing_seconds()
                    if spacing > 0 and recent:
                        last_ts = max(float(r["ts"]) for r in recent)
                        gap_wait = (last_ts + spacing) - now_ts
                        if gap_wait > 0:
                            wait_needed = max(wait_needed, gap_wait)
                            wait_scope = "rpm"

                    # 4. Check rolling 60s RPM window
                    if len(recent) >= limit.rpm:
                        oldest_ts = sorted(float(r["ts"]) for r in recent)[len(recent) - limit.rpm]
                        rpm_wait = (oldest_ts + WINDOW_SECONDS) - now_ts
                        if rpm_wait > 0:
                            wait_needed = max(wait_needed, rpm_wait)
                            wait_scope = "rpm"

                    # 5. Check rolling 60s INPUT-token TPM window (per Gemini API Rate Limits docs,
                    # TPM meters input tokens per minute — do NOT mix output audio tokens into TPM).
                    if limit.tpm is not None and estimated_tokens > 0:
                        if estimated_tokens > limit.tpm:
                            raise TTSRateLimitLocalError(
                                f"Single request estimated at {estimated_tokens} input tokens exceeds "
                                f"configured TPM limit ({limit.tpm}) for '{model_id}'.",
                                scope="tpm",
                                wait_seconds=WINDOW_SECONDS,
                                details={"estimated_input_tokens": estimated_tokens, "tpm_limit": limit.tpm},
                            )
                        current_tokens = sum(
                            int(r.get("input_tokens", r.get("tokens", 0)) or 0) for r in recent
                        )
                        if current_tokens + estimated_tokens > limit.tpm:
                            # Find earliest timestamp whose expiry frees enough input token budget
                            sorted_rec = sorted(recent, key=lambda r: float(r["ts"]))
                            freed = 0
                            needed = (current_tokens + estimated_tokens) - limit.tpm
                            tpm_wait = WINDOW_SECONDS
                            for rec in sorted_rec:
                                freed += int(rec.get("input_tokens", rec.get("tokens", 0)) or 0)
                                if freed >= needed:
                                    tpm_wait = max(0.01, (float(rec["ts"]) + WINDOW_SECONDS) - now_ts)
                                    break
                            if tpm_wait > wait_needed:
                                wait_needed = tpm_wait
                                wait_scope = "tpm"

                    # If no wait needed, atomically commit reservation!
                    if wait_needed <= 0:
                        res_id = uuid.uuid4().hex[:12]
                        day["requests_reserved"] = used_rpd + 1
                        day["configured_rpd_snapshot"] = limit.rpd
                        recent.append(
                            {
                                "id": res_id,
                                "ts": now_ts,
                                "input_tokens": int(estimated_tokens),
                                "tokens": int(estimated_tokens),
                                "mode": mode,
                            }
                        )
                        bucket["recent_requests"] = recent
                        ledger["updated_at_utc"] = now_utc.isoformat()
                        _atomic_write_json(self.ledger_path, ledger)
                        return QuotaReservation(
                            reservation_id=res_id,
                            project_id=pid,
                            model_id=model_id,
                            day_key_pt=day_key_pt,
                            reserved_at_utc=now_utc.isoformat(),
                            estimated_tokens=estimated_tokens,
                            mode=mode,
                            waited_seconds=round(total_waited, 4),
                        )

            # Outside locks before sleeping or failing
            if not wait_if_rate_limited or (total_waited + wait_needed) > max_wait_seconds:
                raise TTSRateLimitLocalError(
                    f"Local {wait_scope.upper()} limit reached for '{model_id}' (project '{pid}'): "
                    f"must wait {wait_needed:.2f}s (max_wait_seconds={max_wait_seconds:.2f}s).",
                    scope=wait_scope,  # type: ignore[arg-type]
                    wait_seconds=round(wait_needed, 4),
                    details={"model_id": model_id, "project_id": pid, "scope": wait_scope},
                )
            self._sleep(wait_needed)
            total_waited += wait_needed

    def record_success(
        self,
        reservation: QuotaReservation,
        *,
        input_tokens: int | None = None,
        output_tokens: int | None = None,
        total_tokens: int | None = None,
        fingerprint: str | None = None,
        duration_seconds: float | None = None,
    ) -> None:
        """Record a completed request and reconcile actual token usage if returned."""
        if reservation.mode != "live" and not self.enforce_in_mock:
            return
        with self._rlock:
            with _interprocess_file_lock(self.lock_path):
                now_utc = self._now_utc()
                day_key_pt, next_reset_pt, next_reset_utc = pacific_day_bounds(
                    now_utc, self.config.timezone
                )
                ledger = self._read_ledger_unlocked()
                target_day = reservation.day_key_pt or day_key_pt
                day = self._get_or_init_day_unlocked(
                    ledger,
                    reservation.model_id,
                    reservation.project_id,
                    target_day,
                    next_reset_pt,
                    next_reset_utc,
                )
                day["requests_succeeded"] = int(day.get("requests_succeeded", 0) or 0) + 1

                actual_in = int(input_tokens or 0)
                actual_out = int(output_tokens or 0)
                actual_total = (
                    int(total_tokens)
                    if total_tokens is not None
                    else (actual_in + actual_out if (actual_in or actual_out) else reservation.estimated_tokens)
                )
                day["tokens_input"] = int(day.get("tokens_input", 0) or 0) + actual_in
                day["tokens_output"] = int(day.get("tokens_output", 0) or 0) + actual_out
                day["tokens_total"] = int(day.get("tokens_total", 0) or 0) + actual_total

                # Reconcile rolling 60s TPM window strictly with INPUT tokens per Gemini API docs
                # (https://ai.google.dev/gemini-api/docs/rate-limits). Output audio tokens are logged
                # separately in `tokens_output` / `tokens_total` and NOT counted toward input TPM!
                tpm_input_value = (
                    int(input_tokens)
                    if input_tokens is not None
                    else reservation.estimated_tokens
                )
                bkey = self._bucket_key(reservation.model_id, reservation.project_id)
                bucket = ledger["buckets"][bkey]
                for rec in bucket.get("recent_requests") or []:
                    if rec.get("id") == reservation.reservation_id:
                        rec["input_tokens"] = tpm_input_value
                        rec["output_tokens"] = actual_out
                        rec["tokens"] = tpm_input_value
                        break

                events = day.setdefault("events", [])
                events.append(
                    redact_mapping(
                        {
                            "ts_utc": now_utc.isoformat(),
                            "id": reservation.reservation_id,
                            "status": "success",
                            "mode": reservation.mode,
                            "tokens_total": actual_total,
                            "tokens_input": actual_in,
                            "tokens_output": actual_out,
                            "fingerprint": fingerprint,
                            "duration_seconds": duration_seconds,
                        }
                    )
                )
                if len(events) > MAX_EVENTS_PER_BUCKET:
                    day["events"] = events[-MAX_EVENTS_PER_BUCKET:]

                ledger["updated_at_utc"] = now_utc.isoformat()
                _atomic_write_json(self.ledger_path, ledger)

    def record_failure(
        self,
        reservation: QuotaReservation,
        *,
        error_type: str,
        http_status: int | None = None,
        message: str = "",
        release_rpd_slot: bool = False,
        server_state_unknown: bool = False,
        mark_remote_rpd_exhausted: bool = False,
    ) -> None:
        """Log request failure. Keeps RPD reserved when server state is unknown!"""
        if reservation.mode != "live" and not self.enforce_in_mock:
            return
        with self._rlock:
            with _interprocess_file_lock(self.lock_path):
                now_utc = self._now_utc()
                day_key_pt, next_reset_pt, next_reset_utc = pacific_day_bounds(
                    now_utc, self.config.timezone
                )
                ledger = self._read_ledger_unlocked()
                target_day = reservation.day_key_pt or day_key_pt
                day = self._get_or_init_day_unlocked(
                    ledger,
                    reservation.model_id,
                    reservation.project_id,
                    target_day,
                    next_reset_pt,
                    next_reset_utc,
                )
                if server_state_unknown:
                    day["requests_unknown_state"] = int(day.get("requests_unknown_state", 0) or 0) + 1
                    # Never release RPD slot when server processing status is unknown!
                    release_rpd_slot = False
                else:
                    day["requests_failed"] = int(day.get("requests_failed", 0) or 0) + 1

                if release_rpd_slot:
                    day["requests_reserved"] = max(0, int(day.get("requests_reserved", 0) or 0) - 1)
                    bkey = self._bucket_key(reservation.model_id, reservation.project_id)
                    bucket = ledger["buckets"][bkey]
                    bucket["recent_requests"] = [
                        r for r in (bucket.get("recent_requests") or [])
                        if r.get("id") != reservation.reservation_id
                    ]

                if mark_remote_rpd_exhausted:
                    limit = self.config.get_model_limit(reservation.model_id)
                    day["remote_rpd_exhausted"] = True
                    day["remote_rpd_exhausted_at_utc"] = now_utc.isoformat()
                    if limit and limit.rpd is not None:
                        day["configured_rpd_snapshot"] = limit.rpd

                events = day.setdefault("events", [])
                events.append(
                    {
                        "ts_utc": now_utc.isoformat(),
                        "id": reservation.reservation_id,
                        "status": "unknown_state" if server_state_unknown else "failure",
                        "mode": reservation.mode,
                        "error_type": error_type,
                        "http_status": http_status,
                        "released_slot": release_rpd_slot,
                        "remote_rpd_exhausted": mark_remote_rpd_exhausted,
                        "message": redact_text(message)[:300],
                    }
                )
                if len(events) > MAX_EVENTS_PER_BUCKET:
                    day["events"] = events[-MAX_EVENTS_PER_BUCKET:]

                ledger["updated_at_utc"] = now_utc.isoformat()
                _atomic_write_json(self.ledger_path, ledger)

    def record_cache_hit(
        self,
        model_id: str,
        *,
        fingerprint: str,
        project_id: str | None = None,
    ) -> None:
        """Record a cache hit (consumes ZERO RPM/TPM/RPD quota)."""
        pid = project_id or self.config.project_id
        with self._rlock:
            with _interprocess_file_lock(self.lock_path):
                now_utc = self._now_utc()
                day_key_pt, next_reset_pt, next_reset_utc = pacific_day_bounds(
                    now_utc, self.config.timezone
                )
                ledger = self._read_ledger_unlocked()
                day = self._get_or_init_day_unlocked(
                    ledger, model_id, pid, day_key_pt, next_reset_pt, next_reset_utc
                )
                day["requests_cache_hits"] = int(day.get("requests_cache_hits", 0) or 0) + 1
                ledger["updated_at_utc"] = now_utc.isoformat()
                _atomic_write_json(self.ledger_path, ledger)
