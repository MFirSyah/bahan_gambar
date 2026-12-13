"""Secret redaction helpers and logging filter for TTS infrastructure.

Guarantees GEMINI_API_KEY, Authorization headers, x-goog-api-key headers,
and Google API key patterns (AIza...) are never emitted to logs, error
messages, cache metadata JSON, or quota ledgers.
"""

from __future__ import annotations

import logging
import re
import threading
from typing import Any, Iterable

REDACTED = "[REDACTED]"

_REGISTRY_LOCK = threading.RLock()
_REGISTERED_SECRETS: set[str] = set()

_SENSITIVE_KEY_RE = re.compile(
    r"(?:^|[_\-.])(api[_\-]?key|authorization|x[_\-]goog[_\-]api[_\-]key|"
    r"secret|token|password|credential|bearer|private[_\-]?key)(?:$|[_\-.])",
    re.IGNORECASE,
)

_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    # Google API keys (standard AIza... prefix)
    (re.compile(r"AIza[0-9A-Za-z\-_]{16,}"), REDACTED),
    # Authorization / Bearer tokens
    (re.compile(r"(?i)(authorization\s*[:=]\s*['\"]?)(?:bearer\s+)?[^\s,'\"}\]]+"), rf"\1{REDACTED}"),
    (re.compile(r"(?i)\b(bearer\s+)[A-Za-z0-9\-._~+/]+=*"), rf"\1{REDACTED}"),
    # x-goog-api-key header
    (re.compile(r"(?i)(x-goog-api-key\s*[:=]\s*['\"]?)[^\s,'\"}\]]+"), rf"\1{REDACTED}"),
    # GEMINI_API_KEY=... or GOOGLE_API_KEY=...
    (re.compile(r"(?i)\b((?:gemini|google)_api_key\s*[:=]\s*['\"]?)[^\s,'\"}\]]+"), rf"\1{REDACTED}"),
    # Query string ?key=... or &api_key=...
    (re.compile(r"(?i)([?&](?:api_)?key=)[^&\s'\"}\]]+"), rf"\1{REDACTED}"),
)


def register_secret(secret: str | None) -> None:
    """Register a runtime secret value so all redaction helpers scrub it."""
    if not secret:
        return
    cleaned = secret.strip()
    if len(cleaned) < 6:
        return
    with _REGISTRY_LOCK:
        _REGISTERED_SECRETS.add(cleaned)


def clear_registered_secrets() -> None:
    """Clear registered secrets (intended for isolated unit tests)."""
    with _REGISTRY_LOCK:
        _REGISTERED_SECRETS.clear()


def _snapshot_secrets(extra_secrets: Iterable[str] = ()) -> list[str]:
    with _REGISTRY_LOCK:
        items = set(_REGISTERED_SECRETS)
    for item in extra_secrets:
        if item and len(item.strip()) >= 6:
            items.add(item.strip())
    # Scrub longest first to avoid partial leftovers
    return sorted(items, key=len, reverse=True)


def redact_text(text: str, extra_secrets: Iterable[str] = ()) -> str:
    """Return a copy of *text* with all known secrets and key patterns masked."""
    if not text:
        return text
    out = str(text)
    for secret in _snapshot_secrets(extra_secrets):
        if secret in out:
            out = out.replace(secret, REDACTED)
    for pattern, replacement in _PATTERNS:
        out = pattern.sub(replacement, out)
    return out


def is_sensitive_key(key: str) -> bool:
    """Return True if a dictionary/header key name holds secret material."""
    return bool(_SENSITIVE_KEY_RE.search(str(key)))


def redact_mapping(obj: Any, extra_secrets: Iterable[str] = ()) -> Any:
    """Recursively redact sensitive keys and secret substrings in JSON-like data."""
    if isinstance(obj, dict):
        result: dict[Any, Any] = {}
        for k, v in obj.items():
            if is_sensitive_key(str(k)):
                result[k] = REDACTED
            else:
                result[k] = redact_mapping(v, extra_secrets)
        return result
    if isinstance(obj, list):
        return [redact_mapping(v, extra_secrets) for v in obj]
    if isinstance(obj, tuple):
        return tuple(redact_mapping(v, extra_secrets) for v in obj)
    if isinstance(obj, str):
        return redact_text(obj, extra_secrets)
    if isinstance(obj, bytes):
        # Never dump raw binary blobs into logs/metadata
        return f"<bytes:{len(obj)}>"
    return obj


class SecretRedactingFilter(logging.Filter):
    """Logging filter that scrubs secrets from log messages and args."""

    def __init__(self, extra_secrets: Iterable[str] = ()) -> None:
        super().__init__()
        self._extra = tuple(s for s in extra_secrets if s)

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
            record.msg = redact_text(rendered, self._extra)
            record.args = ()
            if record.exc_text:
                record.exc_text = redact_text(record.exc_text, self._extra)
        except Exception:
            record.msg = redact_text(str(record.msg), self._extra)
            record.args = ()
        return True


def get_safe_logger(name: str, level: int = logging.INFO) -> logging.Logger:
    """Return a logger guarded by SecretRedactingFilter."""
    logger = logging.getLogger(name)
    logger.setLevel(level)
    if not any(isinstance(f, SecretRedactingFilter) for f in logger.filters):
        logger.addFilter(SecretRedactingFilter())
    return logger
