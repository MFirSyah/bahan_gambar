"""Configuration loading and non-secret schema objects for Gemini TTS.

Security rules:
- Loads GEMINI_API_KEY from `.env` (or existing process env) via python-dotenv.
- NEVER prints, logs, returns in repr, or writes `.env` contents or secret values.
- NEVER modifies `.env` or `.env.example`.
- NEVER hardcodes assumed AI Studio quota integers for live API execution.
"""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from .errors import TTSConfigError, TTSModelSelectionError
from .redact import register_secret

PRIMARY_MODEL = "gemini-3.8-flash-tts"
OPTIONAL_LITE_MODEL = "gemini-3.8-flash-lite-tts"
SUPPORTED_MODELS: tuple[str, ...] = (PRIMARY_MODEL, OPTIONAL_LITE_MODEL)
# Candidate voice for first audition test (pending live audition — NOT final approved voice!)
PRIMARY_VOICE_CANDIDATE = "Charon"

REQUIRED_API_VERSION = "v1beta"
MIN_GOOGLE_GENAI_VERSION: tuple[int, int, int] = (2, 25, 0)

DEFAULT_PROVIDER = "google_gemini_developer_api"
DEFAULT_TIMEZONE = "America/Los_Angeles"
DEFAULT_NARRATOR_ID = "narrator_main"
# Internal application metadata (used for local alignment & words.json; NOT sent on the wire
# because Gemini 3.8 TTS auto-detects spoken language from input text).
DEFAULT_LANGUAGE = "id-ID"
DEFAULT_SAMPLE_RATE = 24000
SUPPORTED_SAMPLE_RATES: tuple[int, ...] = (24000, 16000, 8000)
DEFAULT_MIME_TYPE = "audio/wav"
DEFAULT_FPS = 30

# Strict allowlists derived from official Google Gemini 3.8 TTS documentation
# (https://ai.google.dev/gemini-api/docs/speech-generation and
#  https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts).
# NOTE: SDK Pydantic models (google-genai) are broader because they share types
# with non-TTS audio endpoints (e.g. Lyria `delivery`, legacy `language`).
# Never rely on SDK Pydantic validation alone to guarantee server acceptance.
DOCUMENTED_TOP_LEVEL_KEYS: frozenset[str] = frozenset(
    {"model", "input", "response_format", "generation_config"}
)
DOCUMENTED_RESPONSE_FORMAT_KEYS: frozenset[str] = frozenset(
    {"type", "mime_type", "sample_rate"}
)
DOCUMENTED_SPEECH_CONFIG_SINGLE_KEYS: frozenset[str] = frozenset({"voice"})
DOCUMENTED_SPEECH_CONFIG_MULTI_KEYS: frozenset[str] = frozenset({"voice", "speaker"})
DOCUMENTED_SPEECH_METADATA_SINGLE_KEYS: frozenset[str] = frozenset({"type", "style"})
DOCUMENTED_SPEECH_METADATA_MULTI_KEYS: frozenset[str] = frozenset({"type", "style", "speaker"})
UNDOCUMENTED_TTS_WIRE_FIELDS: frozenset[str] = frozenset(
    {"delivery", "language", "language_code", "bit_rate"}
)

# Soft initial pacing guidelines reconciled in Phase 2.1 (NOT rigid formulas!)
TARGET_DURATION_MIN_S = 60.0
TARGET_DURATION_MAX_S = 80.0
MAX_DURATION_S = 90.0
GUIDELINE_PACE_WPS_MIN = 2.0
GUIDELINE_PACE_WPS_MAX = 2.5
GUIDELINE_WORDS_MIN = 120
GUIDELINE_WORDS_MAX = 200

# Momentary angle-bracket inline vocal tags documented for Gemini 3.8 TTS
KNOWN_INLINE_VOCAL_TAGS: tuple[str, ...] = (
    "short pause",
    "long pause",
    "pause",
    "sigh",
    "gasp",
    "breath",
    "deep breath",
    "inhale",
    "exhale",
    "laugh",
    "laughter",
    "chuckle",
    "giggle",
    "cough",
    "clear throat",
    "whisper",
    "yawn",
    "sniff",
    "groan",
    "scream",
    "cry",
    "sob",
)

INLINE_TAG_RE = re.compile(r"<([a-zA-Z][a-zA-Z0-9 _\-]{0,30})>")

DEFAULT_WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ENV_PATH = DEFAULT_WORKSPACE_ROOT / ".env"
DEFAULT_VOICE_CONFIG_PATH = DEFAULT_WORKSPACE_ROOT / "docs" / "narrator_voice_config.json"
DEFAULT_QUOTA_CONFIG_PATH = DEFAULT_WORKSPACE_ROOT / "docs" / "tts_quota_limits.json"
DEFAULT_CACHE_DIR = DEFAULT_WORKSPACE_ROOT / "production" / ".tts-cache"
DEFAULT_QUOTA_LEDGER_PATH = DEFAULT_CACHE_DIR / ".tts-quota-log.json"


@dataclass(frozen=True)
class EnvLoadStatus:
    """Safe, boolean-only summary of `.env` loading (never contains secret values)."""

    env_path: str
    env_file_exists: bool
    dotenv_loaded: bool
    api_key_env_var: str
    api_key_present: bool


def load_env_safely(
    env_path: str | Path | None = None,
    *,
    api_key_env_var: str = "GEMINI_API_KEY",
    override: bool = False,
) -> EnvLoadStatus:
    """Load `.env` into process environment and register key for log redaction."""
    path = Path(env_path) if env_path is not None else DEFAULT_ENV_PATH
    exists = path.is_file()
    loaded = False
    if exists:
        loaded = bool(load_dotenv(dotenv_path=path, override=override))
    val = (os.environ.get(api_key_env_var) or "").strip()
    if val:
        register_secret(val)
    return EnvLoadStatus(
        env_path=str(path),
        env_file_exists=exists,
        dotenv_loaded=loaded,
        api_key_env_var=api_key_env_var,
        api_key_present=bool(val),
    )


def get_api_key(
    *,
    api_key: str | None = None,
    api_key_env_var: str = "GEMINI_API_KEY",
    env_path: str | Path | None = None,
    required: bool = True,
) -> str | None:
    """Retrieve GEMINI_API_KEY safely without exposing it in logs or exceptions."""
    if api_key is not None:
        cleaned = api_key.strip()
        if cleaned:
            register_secret(cleaned)
            return cleaned
    load_env_safely(env_path=env_path, api_key_env_var=api_key_env_var, override=False)
    cleaned = (os.environ.get(api_key_env_var) or "").strip()
    if cleaned:
        register_secret(cleaned)
        return cleaned
    if required:
        raise TTSConfigError(
            f"Missing required environment variable '{api_key_env_var}'. "
            "Set it in the gitignored '.env' file (never in '.env.example' or source code)."
        )
    return None


def _parse_version_tuple(version_str: str) -> tuple[int, int, int]:
    parts = re.findall(r"\d+", version_str)
    nums = [int(p) for p in parts[:3]]
    while len(nums) < 3:
        nums.append(0)
    return (nums[0], nums[1], nums[2])


def check_google_genai_sdk() -> tuple[bool, str]:
    """Verify `google-genai >= 2.25.0` is installed in the current runtime."""
    try:
        import google.genai as genai  # type: ignore

        ver_str = str(getattr(genai, "__version__", "0.0.0"))
        ver_tuple = _parse_version_tuple(ver_str)
        ok = ver_tuple >= MIN_GOOGLE_GENAI_VERSION
        return ok, ver_str
    except Exception as exc:
        return False, f"unavailable ({type(exc).__name__})"


@dataclass(frozen=True)
class ModelQuotaLimit:
    """Actual dashboard quota limits for one model inside a project bucket."""

    model_id: str
    project_id: str | None = None
    enabled: bool = True
    role: str = "primary"
    verified_from_dashboard: bool = False
    verified_at: str | None = None
    rpm: int | None = None
    tpm: int | None = None
    rpd: int | None = None
    reserve_rpd_for_retakes: int = 0
    min_request_spacing_seconds: float | None = None
    notes: str = ""

    def validate_for_live(self) -> tuple[bool, str]:
        """Return (is_ready, reason). Fails closed if dashboard limits are unknown or invalid."""
        if not self.enabled:
            return False, (
                f"Model '{self.model_id}' is disabled in quota config. "
                "Enable it explicitly after verification/audition."
            )
        if self.verified_from_dashboard is not True:
            return False, (
                f"Quota configuration for '{self.model_id}' is not verified from the AI Studio "
                "dashboard ('verified_from_dashboard' is false). Enter actual limits from "
                "https://aistudio.google.com/rate-limit before enabling live API calls."
            )
        missing = [name for name in ("rpm", "rpd") if getattr(self, name) is None]
        if missing:
            return False, (
                f"Live quota limits missing for '{self.model_id}': {', '.join(missing)} is null. "
                "Configure actual AI Studio dashboard values before calling live API."
            )
        if isinstance(self.rpm, bool) or not isinstance(self.rpm, int) or self.rpm <= 0:
            return False, f"Invalid RPM limit for '{self.model_id}': must be a positive integer."
        if isinstance(self.rpd, bool) or not isinstance(self.rpd, int) or self.rpd <= 0:
            return False, f"Invalid RPD limit for '{self.model_id}': must be a positive integer."
        if self.tpm is not None and (isinstance(self.tpm, bool) or not isinstance(self.tpm, int) or self.tpm <= 0):
            return False, f"Invalid TPM limit for '{self.model_id}': must be a positive integer."
        if isinstance(self.reserve_rpd_for_retakes, bool) or not isinstance(self.reserve_rpd_for_retakes, int) or self.reserve_rpd_for_retakes < 0:
            return False, f"Invalid reserve_rpd_for_retakes for '{self.model_id}': must be an integer >= 0."
        if self.reserve_rpd_for_retakes >= self.rpd:
            return False, (
                f"Invalid reserve_rpd_for_retakes ({self.reserve_rpd_for_retakes}) for '{self.model_id}': "
                f"must be strictly less than RPD ({self.rpd}) so at least 1 normal request is usable."
            )
        if self.min_request_spacing_seconds is not None and (
            isinstance(self.min_request_spacing_seconds, bool) or self.min_request_spacing_seconds < 0
        ):
            return False, f"Invalid min_request_spacing_seconds for '{self.model_id}': must be >= 0."
        return True, "ok"

    def usable_rpd_without_reserve(self) -> int | None:
        """Maximum normal (non-retake) requests allowed per Pacific day."""
        if self.rpd is None:
            return None
        return max(0, self.rpd - max(0, self.reserve_rpd_for_retakes))

    def effective_spacing_seconds(self) -> float:
        """Compute conservative minimum spacing between requests."""
        if self.min_request_spacing_seconds is not None and self.min_request_spacing_seconds >= 0:
            return float(self.min_request_spacing_seconds)
        return 0.0


@dataclass
class QuotaConfig:
    """Non-secret per-project, per-model quota configuration."""

    project_id: str = "default_ai_studio_project"
    billing_tier: str = "free_tier_only"
    timezone: str = DEFAULT_TIMEZONE
    rpd_reset_rule: str = "midnight_pacific_time"
    ledger_path: Path = field(default_factory=lambda: DEFAULT_QUOTA_LEDGER_PATH)
    models: dict[str, ModelQuotaLimit] = field(default_factory=dict)

    @classmethod
    def unconfigured_default(
        cls,
        *,
        project_id: str = "default_ai_studio_project",
        ledger_path: Path | None = None,
    ) -> "QuotaConfig":
        """Fail-closed default with NO hardcoded RPM/TPM/RPD assumptions."""
        return cls(
            project_id=project_id,
            ledger_path=ledger_path or DEFAULT_QUOTA_LEDGER_PATH,
            models={
                PRIMARY_MODEL: ModelQuotaLimit(
                    model_id=PRIMARY_MODEL,
                    enabled=True,
                    role="primary",
                    verified_from_dashboard=False,
                    rpm=None,
                    tpm=None,
                    rpd=None,
                ),
                OPTIONAL_LITE_MODEL: ModelQuotaLimit(
                    model_id=OPTIONAL_LITE_MODEL,
                    enabled=False,
                    role="optional_explicit_only",
                    verified_from_dashboard=False,
                    rpm=None,
                    tpm=None,
                    rpd=None,
                ),
            },
        )

    @classmethod
    def from_json_file(
        cls,
        path: str | Path = DEFAULT_QUOTA_CONFIG_PATH,
        *,
        workspace_root: Path | None = None,
    ) -> "QuotaConfig":
        p = Path(path)
        if not p.is_file():
            raise TTSConfigError(f"Quota config file not found: {p}")
        try:
            raw = json.loads(p.read_text(encoding="utf-8"))
        except Exception as exc:
            raise TTSConfigError(f"Invalid JSON in quota config '{p}': {exc}") from exc

        root = workspace_root or DEFAULT_WORKSPACE_ROOT
        raw_ledger = raw.get("ledger_path", "production/.tts-cache/.tts-quota-log.json")
        ledger_p = Path(raw_ledger)
        if not ledger_p.is_absolute():
            ledger_p = root / ledger_p

        top_project_id = str(raw.get("project_id", "default_ai_studio_project"))
        models_out: dict[str, ModelQuotaLimit] = {}
        for mid, mdata in (raw.get("models") or {}).items():
            if not isinstance(mdata, dict):
                continue
            raw_reserve = mdata.get("reserve_rpd_for_retakes", 0)
            models_out[mid] = ModelQuotaLimit(
                model_id=mid,
                project_id=str(mdata.get("project_id") or top_project_id),
                enabled=bool(mdata.get("enabled", mid == PRIMARY_MODEL)),
                role=str(mdata.get("role", "primary" if mid == PRIMARY_MODEL else "optional")),
                verified_from_dashboard=bool(mdata.get("verified_from_dashboard", False)),
                verified_at=mdata.get("verified_at"),
                rpm=mdata.get("rpm"),
                tpm=mdata.get("tpm"),
                rpd=mdata.get("rpd"),
                reserve_rpd_for_retakes=raw_reserve if isinstance(raw_reserve, int) else 0,
                min_request_spacing_seconds=mdata.get("min_request_spacing_seconds"),
                notes=str(mdata.get("notes", "")),
            )

        return cls(
            project_id=top_project_id,
            billing_tier=str(raw.get("billing_tier", "free_tier_only")),
            timezone=str(raw.get("timezone", DEFAULT_TIMEZONE)),
            rpd_reset_rule=str(raw.get("rpd_reset_rule", "midnight_pacific_time")),
            ledger_path=ledger_p,
            models=models_out,
        )

    def get_model_limit(self, model_id: str) -> ModelQuotaLimit | None:
        return self.models.get(model_id)


@dataclass(frozen=True)
class NarratorProfileConfig:
    """Read-only parsed view of `docs/narrator_voice_config.json`."""

    narrator_id: str = DEFAULT_NARRATOR_ID
    narration_mode: str = "single_narrator"
    default_pov: str = "third_person"
    allow_multi_speaker: bool = False
    api_version: str = REQUIRED_API_VERSION
    api_key_env_var: str = "GEMINI_API_KEY"
    primary_model: str = PRIMARY_MODEL
    optional_lite_model: str = OPTIONAL_LITE_MODEL
    optional_lite_enabled: bool = False
    voice_id: str | None = None
    voice_id_status: str = "PENDING_AUDITION"
    language: str = DEFAULT_LANGUAGE
    sample_rate_hz: int = DEFAULT_SAMPLE_RATE
    mime_type: str = DEFAULT_MIME_TYPE
    max_retries: int = 2
    cache_dir: Path = DEFAULT_CACHE_DIR
    style_presets_by_niche: dict[str, dict[str, str]] = field(default_factory=dict)

    @classmethod
    def from_json_file(
        cls,
        path: str | Path = DEFAULT_VOICE_CONFIG_PATH,
        *,
        workspace_root: Path | None = None,
    ) -> "NarratorProfileConfig":
        p = Path(path)
        if not p.is_file():
            raise TTSConfigError(f"Narrator voice config not found: {p}")
        raw = json.loads(p.read_text(encoding="utf-8"))
        root = workspace_root or DEFAULT_WORKSPACE_ROOT
        prov = raw.get("provider") or {}
        models = raw.get("models") or {}
        primary = models.get("primary") or {}
        opt = models.get("optional_fallback") or {}
        vi = raw.get("voice_identity") or {}
        ao = raw.get("audio_output") or {}
        rs = raw.get("request_strategy") or {}
        cache_cfg = raw.get("cache") or {}

        cache_file_rel = cache_cfg.get("cache_file_gitignored", "production/.tts-cache/vo.cache.json")
        cache_dir = Path(cache_file_rel).parent
        if not cache_dir.is_absolute():
            cache_dir = root / cache_dir

        return cls(
            narrator_id=str(raw.get("narrator_id", DEFAULT_NARRATOR_ID)),
            narration_mode=str(raw.get("narration_mode", "single_narrator")),
            default_pov=str(raw.get("default_pov", "third_person")),
            allow_multi_speaker=bool(raw.get("allow_character_multi_speaker_voices", False)),
            api_version=str(prov.get("api_version", REQUIRED_API_VERSION)),
            api_key_env_var=str(prov.get("api_key_env_var", "GEMINI_API_KEY")),
            primary_model=str(primary.get("model_id", PRIMARY_MODEL)),
            optional_lite_model=str(opt.get("model_id", OPTIONAL_LITE_MODEL)),
            optional_lite_enabled=bool(opt.get("enabled", False)),
            voice_id=vi.get("voice_id"),
            voice_id_status=str(vi.get("voice_id_status", "PENDING_AUDITION")),
            language=str(vi.get("language", DEFAULT_LANGUAGE)),
            sample_rate_hz=int(ao.get("sample_rate_hz_native_api", DEFAULT_SAMPLE_RATE)),
            mime_type=str(ao.get("native_api_unary_mime_type", DEFAULT_MIME_TYPE)),
            max_retries=int(rs.get("max_retries", 2)),
            cache_dir=cache_dir,
            style_presets_by_niche=dict(raw.get("approved_style_presets_by_niche") or {}),
        )


def validate_model_choice(
    model_id: str,
    *,
    allow_flash_lite: bool = False,
) -> str:
    """Enforce explicit model allowlist and forbid accidental Flash-Lite usage."""
    if model_id not in SUPPORTED_MODELS:
        raise TTSModelSelectionError(
            f"Unsupported TTS model '{model_id}'. Supported models: {', '.join(SUPPORTED_MODELS)}."
        )
    if model_id == OPTIONAL_LITE_MODEL and not allow_flash_lite:
        raise TTSModelSelectionError(
            f"Model '{OPTIONAL_LITE_MODEL}' is optional and disabled by default. "
            "Do not auto-switch from Flash to Flash-Lite; pass allow_flash_lite=True "
            "or enable it explicitly in configuration after audition approval."
        )
    return model_id


def validate_api_version(api_version: str) -> str:
    """Enforce Gemini 3.8 TTS requirement for `v1beta`."""
    if api_version != REQUIRED_API_VERSION:
        raise TTSConfigError(
            f"Gemini 3.8 TTS requires api_version='{REQUIRED_API_VERSION}', got '{api_version}'."
        )
    return api_version


def extract_inline_vocal_tags(text: str) -> list[str]:
    """Return ordered list of angle-bracket inline vocal tags found in *text*."""
    return [f"<{m.group(1).strip().lower()}>" for m in INLINE_TAG_RE.finditer(text)]


def strip_inline_vocal_tags(text: str) -> str:
    """Return spoken words with angle-bracket vocal tags removed (for alignment)."""
    cleaned = INLINE_TAG_RE.sub(" ", text)
    return re.sub(r"\s+", " ", cleaned).strip()
