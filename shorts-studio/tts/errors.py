"""Typed, secret-safe exception hierarchy and HTTP error mapper for Gemini TTS.

Explicitly distinguishes:
- HTTP 400 (bad request / schema error)
- HTTP 401 / 403 (authentication / authorization)
- HTTP 404 (model or endpoint not found)
- HTTP 429 RESOURCE_EXHAUSTED (RPM / TPM vs RPD quota exhaustion + Retry-After)
- HTTP 500 / 503 (transient server error)
- Timeout (server state unknown — NO blind retry!)
- Connection failure
- Empty or corrupt audio response
"""

from __future__ import annotations

import datetime as dt
import email.utils
import re
from typing import Any, Iterable, Literal, Mapping

from .redact import redact_mapping, redact_text

QuotaScope = Literal["rpd", "rpm", "tpm", "unknown"]

_RETRY_DELAY_RE = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*s\s*$", re.IGNORECASE)
_INLINE_RETRY_RE = re.compile(r"(?:retry\s+(?:in|after)\s+)(\d+(?:\.\d+)?)\s*s", re.IGNORECASE)


class TTSError(Exception):
    """Base secret-redacted exception for all TTS infrastructure errors."""

    def __init__(
        self,
        message: str,
        *,
        http_status: int | None = None,
        retryable: bool = False,
        server_state_unknown: bool = False,
        details: Mapping[str, Any] | None = None,
        secrets: Iterable[str] = (),
    ) -> None:
        safe_msg = redact_text(message, secrets)
        super().__init__(safe_msg)
        self.message = safe_msg
        self.http_status = http_status
        self.retryable = retryable
        self.server_state_unknown = server_state_unknown
        self.details: dict[str, Any] = (
            dict(redact_mapping(dict(details), secrets)) if details else {}
        )


class TTSConfigError(TTSError):
    """Invalid or missing TTS configuration."""


class TTSModelSelectionError(TTSConfigError):
    """Unsupported model, disabled optional model, or disallowed fallback."""


class TTSQuotaNotConfiguredError(TTSError):
    """Live API blocked because actual AI Studio dashboard quota limits are unset."""


class TTSDailyQuotaExhaustedError(TTSError):
    """Daily RPD quota exhausted until next midnight Pacific Time (or reconfig)."""

    def __init__(
        self,
        message: str,
        *,
        model: str,
        project_id: str,
        reset_at_pt: str | None = None,
        reset_at_utc: str | None = None,
        http_status: int | None = None,
        details: Mapping[str, Any] | None = None,
        secrets: Iterable[str] = (),
    ) -> None:
        super().__init__(
            message,
            http_status=http_status,
            retryable=False,
            server_state_unknown=False,
            details=details,
            secrets=secrets,
        )
        self.model = model
        self.project_id = project_id
        self.reset_at_pt = reset_at_pt
        self.reset_at_utc = reset_at_utc


class TTSRateLimitLocalError(TTSError):
    """Local RPM/TPM limiter blocked an immediate request."""

    def __init__(
        self,
        message: str,
        *,
        scope: QuotaScope,
        wait_seconds: float,
        details: Mapping[str, Any] | None = None,
    ) -> None:
        super().__init__(
            message,
            http_status=None,
            retryable=True,
            details=details,
        )
        self.scope = scope
        self.wait_seconds = wait_seconds


class TTSBadRequestError(TTSError):
    """HTTP 400 — malformed request payload or invalid parameters."""

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs.setdefault("http_status", 400)
        kwargs["retryable"] = False
        super().__init__(message, **kwargs)


class TTSAuthError(TTSError):
    """HTTP 401 or 403 — missing, invalid, or unauthorized API key."""

    def __init__(self, message: str, *, http_status: int = 401, **kwargs: Any) -> None:
        kwargs["retryable"] = False
        super().__init__(message, http_status=http_status, **kwargs)


class TTSPaymentRequiredError(TTSError):
    """HTTP 402 — insufficient balance / GeraiKita GP credits for TTS request."""

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs.setdefault("http_status", 402)
        kwargs["retryable"] = False
        kwargs["server_state_unknown"] = False
        super().__init__(message, **kwargs)


class TTSNotFoundError(TTSError):
    """HTTP 404 — model ID or v1beta endpoint not found."""

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs.setdefault("http_status", 404)
        kwargs["retryable"] = False
        super().__init__(message, **kwargs)


class TTSRateLimitError(TTSError):
    """HTTP 429 RESOURCE_EXHAUSTED with parsed quota scope and Retry-After."""

    def __init__(
        self,
        message: str,
        *,
        quota_scope: QuotaScope = "unknown",
        retry_after_seconds: float | None = None,
        quota_violations: list[dict[str, Any]] | None = None,
        details: Mapping[str, Any] | None = None,
        secrets: Iterable[str] = (),
    ) -> None:
        super().__init__(
            message,
            http_status=429,
            retryable=(quota_scope != "rpd"),
            server_state_unknown=False,
            details=details,
            secrets=secrets,
        )
        self.quota_scope: QuotaScope = quota_scope
        self.retry_after_seconds = retry_after_seconds
        self.quota_violations: list[dict[str, Any]] = (
            list(redact_mapping(quota_violations, secrets)) if quota_violations else []
        )


class TTSServerError(TTSError):
    """HTTP 500 or 503 — transient Google backend error."""

    def __init__(self, message: str, *, http_status: int = 500, **kwargs: Any) -> None:
        kwargs.setdefault("retryable", True)
        super().__init__(message, http_status=http_status, **kwargs)


class TTSTimeoutError(TTSError):
    """Request timed out — server execution/billing state is UNKNOWN.

    Must NOT be blindly retried automatically to prevent duplicate RPD charges.
    """

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs["retryable"] = False
        kwargs["server_state_unknown"] = True
        super().__init__(message, **kwargs)


class TTSConnectionError(TTSError):
    """Network/transport connection error."""

    def __init__(self, message: str, *, pre_send: bool = False, **kwargs: Any) -> None:
        kwargs.setdefault("retryable", pre_send)
        kwargs.setdefault("server_state_unknown", not pre_send)
        super().__init__(message, **kwargs)
        self.pre_send = pre_send


class TTSLocalProxyBlockedError(TTSConnectionError):
    """Local egress proxy/sandbox rejected request BEFORE it reached Google API.

    Because the provider was never contacted (`pre_send=True`), the local RPD
    reservation slot may be released safely, and automatic retry is disabled
    (`retryable=False`) since retrying inside the same blocked proxy will fail.
    Genuine Google API HTTP 401/403 responses still map to `TTSAuthError`.
    """

    def __init__(self, message: str, *, http_status: int = 403, **kwargs: Any) -> None:
        kwargs["pre_send"] = True
        kwargs["retryable"] = False
        kwargs["server_state_unknown"] = False
        super().__init__(message, http_status=http_status, **kwargs)


_LOCAL_PROXY_BLOCK_SIGNATURES: tuple[str, ...] = (
    "not allowed by policy",
    "blocked by egress proxy",
    "blocked by sandbox",
    "proxyconnect tcp",
)


def _is_local_proxy_policy_block(raw_msg: str, response_json: Any) -> bool:
    """Return True ONLY when an HTTP 403 clearly came from a local egress proxy."""
    # Real Google API JSON errors carry structured `error.status` (e.g. PERMISSION_DENIED)
    if isinstance(response_json, dict):
        err = response_json.get("error") if isinstance(response_json.get("error"), dict) else response_json
        if isinstance(err, dict) and err.get("status") in ("PERMISSION_DENIED", "UNAUTHENTICATED"):
            return False
    low = raw_msg.lower()
    return any(sig in low for sig in _LOCAL_PROXY_BLOCK_SIGNATURES)


class TTSInvalidAudioError(TTSError):
    """API response missing audio, corrupt WAV, or double-wrapped WAV header."""

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs.setdefault("retryable", False)
        super().__init__(message, **kwargs)


class TTSContinuationError(TTSError):
    """Interaction stopped incomplete or raised ContinuationInterruptedError."""

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs["retryable"] = False
        kwargs["server_state_unknown"] = True
        super().__init__(message, **kwargs)


def _extract_error_block(response_json: Any) -> dict[str, Any]:
    if isinstance(response_json, list) and response_json:
        response_json = response_json[0]
    if isinstance(response_json, dict):
        if isinstance(response_json.get("error"), dict):
            return response_json["error"]
        return response_json
    return {}


def parse_retry_after(
    headers: Mapping[str, str] | None = None,
    response_json: Any = None,
    message: str = "",
    *,
    now_utc: dt.datetime | None = None,
) -> float | None:
    """Parse Retry-After header (seconds or HTTP-date) or Google RetryInfo.retryDelay."""
    if headers:
        lower = {str(k).lower(): str(v) for k, v in headers.items()}
        raw = lower.get("retry-after")
        if raw is not None:
            raw_s = raw.strip()
            try:
                val = float(raw_s)
                if val >= 0:
                    return val
            except ValueError:
                try:
                    target = email.utils.parsedate_to_datetime(raw_s)
                    if target.tzinfo is None:
                        target = target.replace(tzinfo=dt.timezone.utc)
                    ref = now_utc or dt.datetime.now(dt.timezone.utc)
                    delta = (target - ref).total_seconds()
                    return max(0.0, delta)
                except Exception:
                    pass

    err_block = _extract_error_block(response_json)
    details = err_block.get("details")
    if isinstance(details, list):
        for item in details:
            if not isinstance(item, dict):
                continue
            retry_delay = item.get("retryDelay") or item.get("retry_delay")
            if isinstance(retry_delay, (int, float)) and retry_delay >= 0:
                return float(retry_delay)
            if isinstance(retry_delay, str):
                m = _RETRY_DELAY_RE.match(retry_delay)
                if m:
                    return float(m.group(1))
            elif isinstance(retry_delay, dict):
                secs = float(retry_delay.get("seconds", 0) or 0)
                nanos = float(retry_delay.get("nanos", 0) or 0)
                total = secs + nanos / 1e9
                if total >= 0:
                    return total

    if message:
        m = _INLINE_RETRY_RE.search(message)
        if m:
            return float(m.group(1))

    return None


def classify_429_scope(
    response_json: Any = None,
    message: str = "",
) -> tuple[QuotaScope, list[dict[str, Any]]]:
    """Distinguish RPD vs RPM vs TPM vs unknown from a Gemini 429 payload."""
    err_block = _extract_error_block(response_json)
    violations: list[dict[str, Any]] = []
    signals: list[str] = []

    if message:
        signals.append(message)
    if isinstance(err_block.get("message"), str):
        signals.append(err_block["message"])

    details = err_block.get("details")
    if isinstance(details, list):
        for item in details:
            if not isinstance(item, dict):
                continue
            raw_viols = item.get("violations")
            if isinstance(raw_viols, list):
                for v in raw_viols:
                    if isinstance(v, dict):
                        violations.append(v)
                        for fld in ("quotaId", "quotaMetric", "subject", "description"):
                            val = v.get(fld)
                            if val:
                                signals.append(str(val))
                        dims = v.get("quotaDimensions")
                        if isinstance(dims, dict):
                            signals.extend(f"{k}={v_}" for k, v_ in dims.items())
            meta = item.get("metadata")
            if isinstance(meta, dict):
                for fld in ("quota_limit", "quota_metric", "consumer"):
                    if meta.get(fld):
                        signals.append(str(meta[fld]))
                if item.get("reason"):
                    signals.append(str(item["reason"]))

    blob = " | ".join(signals).lower()

    # Check RPD (daily) FIRST because RPD exhaustion MUST halt retries immediately.
    rpd_tokens = (
        "perday",
        "per_day",
        "per day",
        "requestsperday",
        "requests_per_day",
        "daily quota",
        "daily limit",
        "daily request",
        "rpd",
    )
    if any(tok in blob for tok in rpd_tokens):
        return "rpd", violations

    tpm_tokens = (
        "tokensperminute",
        "tokens_per_minute",
        "token_per_minute",
        "tokens per minute",
        "inputtokensperminute",
        "outputtokensperminute",
        "input_token_count",
        "token_count",
        "tpm",
    )
    if any(tok in blob for tok in tpm_tokens):
        return "tpm", violations

    rpm_tokens = (
        "requestsperminute",
        "requests_per_minute",
        "request_per_minute",
        "requests per minute",
        "perminute",
        "per_minute",
        "rpm",
    )
    if any(tok in blob for tok in rpm_tokens):
        return "rpm", violations

    return "unknown", violations


def _extract_headers(exc: BaseException) -> Mapping[str, str] | None:
    resp = getattr(exc, "response", None)
    if resp is not None:
        hdrs = getattr(resp, "headers", None)
        if hdrs is not None:
            try:
                return dict(hdrs)
            except Exception:
                pass
    hdrs = getattr(exc, "headers", None)
    if isinstance(hdrs, Mapping):
        return hdrs
    return None


def map_exception_to_tts_error(
    exc: BaseException,
    *,
    model: str = "",
    api_version: str = "v1beta",
    secrets: Iterable[str] = (),
    now_utc: dt.datetime | None = None,
) -> TTSError:
    """Convert SDK, HTTPX, socket, or mock exceptions into typed TTSError."""
    if isinstance(exc, TTSError):
        return exc

    cls_name = type(exc).__name__
    raw_msg = redact_text(str(exc), secrets)

    # Continuation interruption (google-genai >= 3.x)
    if cls_name == "ContinuationInterruptedError":
        return TTSContinuationError(
            f"Gemini TTS interaction interrupted before completion ({raw_msg}). "
            "Server state is partially completed; do not blindly restart without checking quota.",
            secrets=secrets,
        )

    # Timeouts — MUST NOT blindly retry because server may have processed the call
    if isinstance(exc, TimeoutError) or "timeout" in cls_name.lower() or "timedout" in cls_name.lower():
        return TTSTimeoutError(
            f"Gemini TTS request timed out ({raw_msg}). "
            "Server processing status is unknown; automatic blind retry is disabled to protect quota.",
            secrets=secrets,
        )

    # Extract HTTP status code if present (google.genai.errors.APIError or duck-typed)
    code = getattr(exc, "code", None)
    if code is None:
        code = getattr(exc, "status_code", None)
    if code is None:
        resp = getattr(exc, "response", None)
        if resp is not None:
            code = getattr(resp, "status_code", None)

    response_json = getattr(exc, "details", None)
    if response_json is None:
        response_json = getattr(exc, "response_json", None)
    headers = _extract_headers(exc)

    if isinstance(code, int):
        if code == 400:
            return TTSBadRequestError(
                f"HTTP 400 Bad Request for model '{model}' ({api_version}): {raw_msg}. "
                "Verify Interactions API payload, speech_metadata annotations, voice ID, and inline vocal tags.",
                details={"raw_error": response_json} if response_json is not None else None,
                secrets=secrets,
            )
        if code == 403 and _is_local_proxy_policy_block(raw_msg, response_json):
            return TTSLocalProxyBlockedError(
                f"HTTP 403 blocked locally by proxy/sandbox policy before reaching Gemini API ({raw_msg}). "
                "Local quota reservation may be released safely; run outside sandbox with user authorization.",
                http_status=403,
                secrets=secrets,
            )
        if code in (401, 403):
            return TTSAuthError(
                f"HTTP {code} Unauthorized/Forbidden: check GEMINI_API_KEY in .env and AI Studio project permissions ({raw_msg}).",
                http_status=code,
                secrets=secrets,
            )
        if code == 404:
            return TTSNotFoundError(
                f"HTTP 404 Not Found: model '{model}' or endpoint not found under api_version='{api_version}' ({raw_msg}).",
                details={"model": model, "api_version": api_version},
                secrets=secrets,
            )
        if code == 429:
            scope, violations = classify_429_scope(response_json, raw_msg)
            retry_after = parse_retry_after(headers, response_json, raw_msg, now_utc=now_utc)
            hint = (
                "Daily quota (RPD) exhausted; stop requests until midnight Pacific Time or update limits."
                if scope == "rpd"
                else f"Rate limit hit (scope={scope}); retry_after={retry_after}s."
            )
            return TTSRateLimitError(
                f"HTTP 429 RESOURCE_EXHAUSTED [{scope.upper()}] for '{model}': {hint} ({raw_msg})",
                quota_scope=scope,
                retry_after_seconds=retry_after,
                quota_violations=violations,
                details={"scope": scope, "retry_after_seconds": retry_after},
                secrets=secrets,
            )
        if code in (500, 502, 503, 504):
            return TTSServerError(
                f"HTTP {code} transient server error from Gemini API for '{model}': {raw_msg}",
                http_status=code,
                retryable=(code in (500, 502, 503, 504)),
                secrets=secrets,
            )
        return TTSError(
            f"HTTP {code} error from Gemini API for '{model}': {raw_msg}",
            http_status=code,
            retryable=False,
            secrets=secrets,
        )

    # Connection failures (DNS / TCP connect refused before body transmitted vs generic network drop)
    pre_send_names = ("ConnectError", "ConnectionRefusedError", "gaierror", "ProxyError")
    if isinstance(exc, ConnectionRefusedError) or any(n in cls_name for n in pre_send_names):
        return TTSConnectionError(
            f"Unable to connect to Gemini API endpoint before request delivery ({raw_msg}).",
            pre_send=True,
            secrets=secrets,
        )
    if isinstance(exc, (ConnectionError, OSError)) or any(
        k in cls_name.lower() for k in ("networkerror", "remoteprotocolerror", "readerror", "writeerror", "transport")
    ):
        return TTSConnectionError(
            f"Network connection interrupted during Gemini TTS request ({raw_msg}). "
            "Server processing status is unknown; refusing blind automatic retry.",
            pre_send=False,
            secrets=secrets,
        )

    return TTSError(f"Unexpected Gemini TTS error ({cls_name}): {raw_msg}", retryable=False, secrets=secrets)
