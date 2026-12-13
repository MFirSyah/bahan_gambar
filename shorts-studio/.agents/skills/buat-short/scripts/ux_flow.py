"""Native `ask_question` UX state machine, 8-mode router & schema validator for `/buat-short`.

Consolidates the interactive batch launcher and the Antigravity 3D Shorts Studio workflow
runbook into a single self-contained entry point supporting 8 work modes:
  1. new_production
  2. existing_episode_revision
  3. full_visual_rebuild
  4. resume_production
  5. quality_audit
  6. re_render
  7. packaging
  8. production_reporting

Strictly follows the actual Antigravity `ask_question` tool schema:
  {
    "questions": [
      {
        "question": str,           # required, no "select all that apply"
        "options": list[str],      # required, >= 2 items, unnumbered, NO "Other"
        "is_multi_select": bool    # optional
      }
    ]
  }

Note on text/number inputs:
  `ask_question` does not expose a dedicated free-text or numeric widget parameter.
  Pure text/number inputs (own story idea, revision notes, Custom 1..9 integer)
  therefore return `kind="text_input"` with a single concise chat prompt (or accept
  inline text supplied via the UI's built-in "Other" field / initial `/buat-short` prompt).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Mapping, Sequence

_REPO_ROOT = Path(__file__).resolve().parents[4]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from tts.errors import TTSConfigError
from tts.geraikita import (
    GERAIKITA_COST_GP_PER_REQUEST,
    GERAIKITA_ENDPOINT,
    GERAIKITA_MANIFEST_PROVIDER,
    GERAIKITA_MODEL,
    VOICE_OPTIONS,
    build_manifest_tts_metadata,
    get_voice_option,
    validate_manifest_tts_metadata,
)

# Exact Antigravity `ask_question` tool parameter allowlists
ALLOWED_TOP_KEYS: frozenset[str] = frozenset({"questions"})
ALLOWED_QUESTION_KEYS: frozenset[str] = frozenset({"question", "options", "is_multi_select"})

_NUMBERED_PREFIX_RE = re.compile(r"^\s*\d+\s*[.)\-:]\s+")
_OTHER_OPTION_RE = re.compile(r"^(?:\(recommended\)\s*)?(?:other|lainnya)\b", re.IGNORECASE)
_SELECT_ALL_RE = re.compile(r"select all that apply|pilih semua yang sesuai", re.IGNORECASE)

# Canonical option labels (without `(Recommended)` prefix)
OPT_OWN_IDEA = "Saya punya ide cerita sendiri"
OPT_RECOMMEND = "Rekomendasikan ide cerita untuk saya"

NICHES: tuple[str, ...] = (
    "Forgotten History",
    "History Revisited",
)

LEGACY_NICHES: tuple[str, ...] = (
    "Horor & Misteri Psikologis",
    "Urban Legend & Folklore",
    "Kisah Nyata Misterius",
)

ALL_ACCEPTED_NICHES: tuple[str, ...] = NICHES + LEGACY_NICHES

OPT_APPROVE_STORY = "Setujui cerita"
OPT_REVISE_STORY = "Revisi cerita"
OPT_CHANGE_STORY = "Ganti cerita"

COUNT_OPTIONS: tuple[str, ...] = ("1 video", "3 video", "6 video", "9 video", "Custom")
OPT_MULTIPART = "Multipart Series"
OPT_STANDALONE = "Standalone Batch"

VOICE_QUESTION_TEXT = "Pilih voice-over untuk seluruh batch produksi ini."
OPT_VOICE_LAURA = "Laura — voice_id: laura (GeraiKita · elevenlabs-tts)"
OPT_VOICE_ARNOLD = "Arnold — voice_id: arnold (GeraiKita · elevenlabs-tts)"
VOICE_OPTION_LABELS: tuple[str, ...] = (OPT_VOICE_LAURA, OPT_VOICE_ARNOLD)

OPT_CONFIRM_PROD = "Saya sudah memeriksa saldo GP GeraiKita dan menyetujui produksi"
OPT_CANCEL_PROD = "Saya ingin membatalkan atau menunda"

GERAIKITA_DOCS_URL = "https://ai.geraikita.com/docs/suara"

# 8 Consolidated Work Modes supported by `/buat-short`
MODE_NEW_PRODUCTION = "new_production"
MODE_EXISTING_EPISODE_REVISION = "existing_episode_revision"
MODE_FULL_VISUAL_REBUILD = "full_visual_rebuild"
MODE_RESUME_PRODUCTION = "resume_production"
MODE_QUALITY_AUDIT = "quality_audit"
MODE_RE_RENDER = "re_render"
MODE_PACKAGING = "packaging"
MODE_PRODUCTION_REPORTING = "production_reporting"

WORK_MODES: tuple[str, ...] = (
    MODE_NEW_PRODUCTION,
    MODE_EXISTING_EPISODE_REVISION,
    MODE_FULL_VISUAL_REBUILD,
    MODE_RESUME_PRODUCTION,
    MODE_QUALITY_AUDIT,
    MODE_RE_RENDER,
    MODE_PACKAGING,
    MODE_PRODUCTION_REPORTING,
)

_BATCH_ID_RE = re.compile(r"\b(batch_[a-z0-9_]+)\b", re.IGNORECASE)
_EPISODE_ID_RE = re.compile(r"\b(ep\d{3}[a-z0-9_]*)\b", re.IGNORECASE)
_PART_NUM_RE = re.compile(r"\bpart[_\s-]?(\d{1,2})\b", re.IGNORECASE)

_REUSE_AUDIO_RE = re.compile(
    r"\b(?:gunakan ulang audio|pakai ulang audio|reuse audio|tanpa regenerasi tts|"
    r"jangan regenerasi tts|tanpa tts baru|0\s*gp|pertahankan audio|audio tetap|audio lama)\b",
    re.IGNORECASE,
)
_REGEN_TTS_RE = re.compile(
    r"\b(?:regenerasi tts|buat ulang tts|generate ulang suara|ganti narasi suara|rekam ulang tts)\b",
    re.IGNORECASE,
)
_NEW_STORY_INTENT_RE = re.compile(
    r"\b(?:buatkan|bikin(?:kan)?|rekomendasi(?:kan)?|sarankan|pilihkan|carikan ide|kasih ide|"
    r"cerita baru|batch baru|produksi baru|new production)\b",
    re.IGNORECASE,
)
_FULL_REBUILD_RE = re.compile(
    r"\b(?:full visual rebuild|visual rebuild|bangun ulang(?: seluruh)?(?: visual| video| scene)?|"
    r"rebuild(?: seluruh)?(?: visual| video| scene)|rombak(?: total| penuh) visual|"
    r"build ulang visual)\b",
    re.IGNORECASE,
)
_REVISION_RE = re.compile(
    r"\b(?:revisi(?:kan)?\s+(?:episode|visual|part|batch|scene|kamera|subtitle|timing|audio|ep\d+)|"
    r"perbaiki\s+(?:episode|visual|part|batch|scene|kamera|subtitle|timing|animasi|ep\d+)|"
    r"existing episode revision|fix\s+(?:episode|visual|scene|ep\d+)|"
    r"edit\s+(?:episode|scene|ep\d+)|benahi\s+(?:episode|visual|kamera|subtitle))\b",
    re.IGNORECASE,
)
_RESUME_RE = re.compile(
    r"\b(?:resume(?: production| batch| pipeline| render)?|lanjutkan\s+(?:produksi|batch|pipeline|render)|"
    r"melanjutkan\s+(?:produksi|batch|pipeline|proses)|reconcile-render|reconcile\s+render|"
    r"pulihkan\s+render|proses(?: yang)? terhenti|batch(?: yang)? terhenti)\b",
    re.IGNORECASE,
)
_PACKAGING_RE = re.compile(
    r"\b(?:packaging|siap_upload|siap upload|paket upload|kemas(?:kan)?\s+(?:batch|video|episode|upload)?|"
    r"package(?: batch|-batch)?|buat paket upload|judul-deskripsi\.txt)\b",
    re.IGNORECASE,
)
_REPORTING_RE = re.compile(
    r"\b(?:production report(?:ing)?|laporan produksi|laporan batch|laporan qa|"
    r"buat(?:kan)? laporan|generate report|status batch|cek status(?: batch)?|"
    r"ringkasan produksi|final_batch_report|batch_qa_report)\b",
    re.IGNORECASE,
)
_QUALITY_AUDIT_RE = re.compile(
    r"\b(?:quality audit|audit kualitas|audit qa|audit visual|audit audio|audit timeline|audit render|"
    r"jalankan qa|cek qa|cek kualitas|periksa kualitas|qa-episode|qa episode|qa batch|"
    r"validate-batch|validasi batch|verify-manifest|verify-package|look-check|stills:smoke|stills:subtitles)\b",
    re.IGNORECASE,
)
_RERENDER_RE = re.compile(
    r"\b(?:re-render|rerender|render ulang|render-queue|render:episode|render episode|"
    r"ekspor ulang mp4|export ulang)\b",
    re.IGNORECASE,
)


def detect_work_mode(
    prompt: str,
    *,
    existing_batch_dir: str | None = None,
    existing_episode_id: str | None = None,
) -> dict[str, Any]:
    """Deterministically route a `/buat-short` prompt into one of the 8 consolidated work modes.

    Guarantees:
      - Existing-episode revision, visual rebuild, resume, QA, re-render, packaging, and
        reporting NEVER trigger new batch intake (`skip_new_batch_intake=True`).
      - Audio reuse is enforced by default on visual revision, full visual rebuild, re-render,
        QA, packaging, and reporting, and whenever the user explicitly asks to reuse audio.
    """
    raw = re.sub(r"^\s*/buat-short\b[:\s,-]*", "", prompt or "", flags=re.IGNORECASE).strip()

    m_batch = _BATCH_ID_RE.search(raw)
    m_ep = _EPISODE_ID_RE.search(raw)
    m_part = _PART_NUM_RE.search(raw)

    target_batch_id = m_batch.group(1) if m_batch else (Path(existing_batch_dir).name if existing_batch_dir else None)
    target_episode_id = m_ep.group(1) if m_ep else existing_episode_id
    target_part_number = int(m_part.group(1)) if m_part else None

    explicit_reuse_audio = bool(_REUSE_AUDIO_RE.search(raw))
    explicit_regen_tts = bool(_REGEN_TTS_RE.search(raw)) and not explicit_reuse_audio
    has_existing_target = bool(target_batch_id or target_episode_id)

    # Determine primary mode with clear precedence
    m_rev = _REVISION_RE.search(raw)
    m_rerender = _RERENDER_RE.search(raw)
    rev_is_scope_only = bool(
        re.search(r"\b(?:sesuai|hasil|pasca|setelah|ruang lingkup)\s+revisi\b", raw, re.IGNORECASE)
    )
    rerender_leads = bool(
        m_rerender and (not m_rev or rev_is_scope_only or m_rerender.start() < m_rev.start())
    )

    if not raw:
        mode = MODE_NEW_PRODUCTION
        reason = "empty_prompt_defaults_to_new_production_launcher"
    elif _FULL_REBUILD_RE.search(raw):
        mode = MODE_FULL_VISUAL_REBUILD
        reason = "matched_full_visual_rebuild_intent"
    elif rerender_leads:
        mode = MODE_RE_RENDER
        reason = "matched_re_render_intent"
    elif m_rev or (
        has_existing_target
        and not rev_is_scope_only
        and re.search(r"\b(?:revisi|perbaiki|fix|ubah|edit|benahi)\b", raw, re.IGNORECASE)
    ):
        mode = MODE_EXISTING_EPISODE_REVISION
        reason = "matched_existing_episode_revision_intent"
    elif _RESUME_RE.search(raw):
        mode = MODE_RESUME_PRODUCTION
        reason = "matched_resume_production_intent"
    elif _PACKAGING_RE.search(raw) and not _NEW_STORY_INTENT_RE.search(raw):
        mode = MODE_PACKAGING
        reason = "matched_packaging_intent"
    elif _REPORTING_RE.search(raw) and not (
        _NEW_STORY_INTENT_RE.search(raw) and re.search(r"\btentang\b", raw, re.IGNORECASE)
    ):
        mode = MODE_PRODUCTION_REPORTING
        reason = "matched_production_reporting_intent"
    elif _QUALITY_AUDIT_RE.search(raw) and not (
        _NEW_STORY_INTENT_RE.search(raw) and re.search(r"\btentang\b", raw, re.IGNORECASE)
    ):
        mode = MODE_QUALITY_AUDIT
        reason = "matched_quality_audit_intent"
    elif m_rerender:
        mode = MODE_RE_RENDER
        reason = "matched_re_render_intent"
    else:
        mode = MODE_NEW_PRODUCTION
        reason = "matched_new_production_intent"

    # Guardrails derived from mode + explicit audio reuse flag
    skip_new_batch_intake = mode != MODE_NEW_PRODUCTION
    if mode in (MODE_QUALITY_AUDIT, MODE_PACKAGING, MODE_PRODUCTION_REPORTING):
        reuse_existing_audio = True
        allow_tts_regeneration = False
        allow_mp4_render = False
    elif mode in (MODE_FULL_VISUAL_REBUILD, MODE_RE_RENDER):
        reuse_existing_audio = not explicit_regen_tts
        allow_tts_regeneration = explicit_regen_tts
        allow_mp4_render = True
    elif mode == MODE_EXISTING_EPISODE_REVISION:
        reuse_existing_audio = not explicit_regen_tts
        allow_tts_regeneration = explicit_regen_tts
        allow_mp4_render = True
    elif mode == MODE_RESUME_PRODUCTION:
        reuse_existing_audio = True
        allow_tts_regeneration = False  # Resume uses skip_if_present / already-authorized batch manifest
        allow_mp4_render = True
    else:
        reuse_existing_audio = explicit_reuse_audio
        allow_tts_regeneration = not explicit_reuse_audio
        allow_mp4_render = True

    plan = build_mode_action_plan(
        mode,
        batch_dir=existing_batch_dir or (f"production/batches/{target_batch_id}" if target_batch_id else None),
        episode_id=target_episode_id,
        reuse_existing_audio=reuse_existing_audio,
    )
    return {
        "mode": mode,
        "reason": reason,
        "target_batch_id": target_batch_id,
        "target_episode_id": target_episode_id,
        "target_part_number": target_part_number,
        "skip_new_batch_intake": skip_new_batch_intake,
        "reuse_existing_audio": reuse_existing_audio,
        "allow_tts_regeneration": allow_tts_regeneration,
        "allow_mp4_render": allow_mp4_render,
        "requires_explicit_voice_selection": mode == MODE_NEW_PRODUCTION,
        "preserve_manifest_voice": mode in (
            MODE_EXISTING_EPISODE_REVISION,
            MODE_FULL_VISUAL_REBUILD,
            MODE_RESUME_PRODUCTION,
            MODE_RE_RENDER,
        ),
        "plan": plan,
    }


def build_mode_action_plan(
    mode: str,
    *,
    batch_dir: str | None = None,
    episode_id: str | None = None,
    episode_config: str | None = None,
    reuse_existing_audio: bool = True,
) -> dict[str, Any]:
    """Return offline-verifiable workflow steps, guardrails, and CLI commands for any of the 8 modes."""
    if mode not in WORK_MODES:
        raise ValueError(f"Mode kerja tidak dikenal: {mode!r}. Pilihan sah: {WORK_MODES}")

    bdir = batch_dir or "production/batches/<batch_id>"
    ep_id = episode_id or "<episode_id>"
    ep_cfg = episode_config or f"{bdir}/episodes/part_01/episode_config.json"
    py = r".\.venv-tts\Scripts\python.exe"

    if mode == MODE_NEW_PRODUCTION:
        return {
            "mode": mode,
            "entry": "LANGKAH_1_TO_4_INTERACTIVE_INTAKE",
            "steps": [
                "PRA-LANGKAH: Auto-load konteks studio, geraikita-check (0 GP), audio_library status, content_registry",
                "LANGKAH 1-2: Ide/rekomendasi cerita -> cek duplikasi registry -> persetujuan konsep & outline penuh",
                "LANGKAH 3A-3B: Pilih jumlah (1/3/6/9/Custom), jenis (Standalone/Multipart), & voice eksplisit (Laura/Arnold)",
                "LANGKAH 4: Ringkasan biaya GP & 1x konfirmasi produksi tingkat batch",
                "EKSEKUSI OTOMATIS: Phase A Build-All -> Phase B Validate-All -> Phase C Sequential Render Queue & Auto QA -> Phase D SIAP_UPLOAD -> Phase E Final Report",
            ],
            "commands": [
                f"{py} -m tts.cli geraikita-check",
                f"{py} -m audio_library status",
                f"{py} -m pipeline create-batch --spec <batch_spec.json> --voice <laura|arnold> --register-registry --approve-registry",
                f"{py} -m pipeline tts-preflight --batch-dir {bdir}",
                f"{py} -m pipeline authorize-tts --batch-dir {bdir} --max-live-requests <K>",
                f"{py} -m pipeline build-all --batch-dir {bdir} --tts-mode live",
                f"{py} -m pipeline validate-batch --batch-dir {bdir} --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json",
                f"{py} -m pipeline render-queue --batch-dir {bdir}",
                f"{py} -m pipeline report --batch-dir {bdir}",
            ],
            "guardrails": [
                "No batch creation before story approval, explicit voice selection, and Step 4 confirmation",
                "BUILD-ALL-FIRST, RENDER-AT-THE-END; max_parallel_renders=1",
                "No silent default voice; no category-to-voice auto mapping",
            ],
        }

    if mode == MODE_EXISTING_EPISODE_REVISION:
        return {
            "mode": mode,
            "entry": "DIRECT_EXISTING_EPISODE_REVISION",
            "steps": [
                "Backup pre-revisi ke production/backups/<batch_id>_pre_revision/",
                "Catat SHA-256 pra-revisi audio & alignment (narration_raw.wav, narration_master.wav, final_mix.wav, words.json)",
                "Terapkan revisi terisolasi pada episode target (tanpa menjalankan intake batch baru)",
                "Jalankan typecheck, test:unit, stills:episode (--scale 0.5), & inspeksi visual",
                "Jika memengaruhi MP4 final: re-render targeted -> qa-episode -> verify SHA-256 audio -> package SIAP_UPLOAD",
            ],
            "commands": [
                f"{py} -m pipeline status --batch-dir {bdir}",
                "npm.cmd --prefix cartoon-short-kit run typecheck",
                "npm.cmd --prefix cartoon-short-kit run test:unit",
                f"npm.cmd --prefix cartoon-short-kit run stills:episode -- --config {ep_cfg}",
                f"{py} -m pipeline qa-episode --config {ep_cfg}",
            ],
            "guardrails": [
                "SKIP new batch intake (LANGKAH 1-4)",
                "ZERO TTS calls / 0 GP when reuse_existing_audio=True" if reuse_existing_audio else "Explicit user authorization required before any TTS call",
                "Protected legacy Gemini episodes (ep001-ep011) must never regenerate TTS",
            ],
        }

    if mode == MODE_FULL_VISUAL_REBUILD:
        return {
            "mode": mode,
            "entry": "DIRECT_FULL_VISUAL_REBUILD",
            "steps": [
                "Backup pre-rebuild ke production/backups/<batch_id>_pre_visual_rebuild/",
                "Kunci & rekam SHA-256 aset audio + alignment + cache TTS (0 GP / byte-for-byte audio reuse)",
                "Bangun ulang seluruh karakter, tekstur, stage, layer NOINK, & <CameraSync> sebelum <EditorialPostStack>",
                "Verifikasi stills look-check + contact sheet + inspeksi visual + typecheck + test:unit",
                "Render ulang 100% frame PNG baru (folder PNG bersih, reused_serve_url=false, max_parallel_renders=1)",
                "Jalankan Auto QA + Motion/Cut-Lag QA + verifikasi SHA-256 audio identik + packaging SIAP_UPLOAD + laporan jujur",
            ],
            "commands": [
                f"{py} -m pipeline status --batch-dir {bdir}",
                "npm.cmd --prefix cartoon-short-kit run typecheck",
                "npm.cmd --prefix cartoon-short-kit run test:unit",
                f"npm.cmd --prefix cartoon-short-kit run stills:episode -- --config {ep_cfg}",
                f"npm.cmd --prefix cartoon-short-kit run render:episode -- --config {ep_cfg}",
                f"{py} -m pipeline qa-episode --config {ep_cfg}",
                f"{py} -m pipeline verify-package --batch-dir {bdir} --verify-ffprobe",
            ],
            "guardrails": [
                "SKIP new batch intake (LANGKAH 1-4)",
                "0% old PNG/chunk reuse; fresh webpack bundle (reused_serve_url=false)",
                "ZERO TTS calls / 0 GP when audio is reused byte-for-byte",
                "Distinguish TECHNICAL_AND_VISUAL_QA_PASSED from COMPLETED_VERIFIED honestly",
            ],
        }

    if mode == MODE_RESUME_PRODUCTION:
        return {
            "mode": mode,
            "entry": "DIRECT_RESUME_PRODUCTION",
            "steps": [
                "Inspeksi manifest & status batch saat ini (tanpa mengubah voice terkunci di manifest['tts'])",
                "Jalankan reconcile-render (dry-run dahulu, lalu --apply bila ada RENDERING basi dengan artefak lengkap)",
                "Lanjutkan build-all --tts-mode skip_if_present / validate-batch bila ada episode belum BUILT",
                "Jalankan pipeline resume untuk menyelesaikan render queue sequential + Auto QA + auto-packaging SIAP_UPLOAD",
            ],
            "commands": [
                f"{py} -m pipeline status --batch-dir {bdir}",
                f"{py} -m pipeline reconcile-render --batch-dir {bdir}",
                f"{py} -m pipeline validate-batch --batch-dir {bdir} --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json",
                f"{py} -m pipeline resume --batch-dir {bdir}",
            ],
            "guardrails": [
                "SKIP new batch intake (LANGKAH 1-4) and NEVER re-ask batch voice",
                "Preserve manifest['tts'] identically; reject voice changes on resumed batches",
                "Do not touch legacy Gemini batches without explicit metadata",
            ],
        }

    if mode == MODE_QUALITY_AUDIT:
        return {
            "mode": mode,
            "entry": "DIRECT_QUALITY_AUDIT",
            "steps": [
                "Validasi TypeScript, unit test engine/subtitle no-box, dan frontmatter skill",
                "Validasi audio_library integrity & kesiapan GeraiKita offline (0 GP)",
                "Jalankan validate-batch, qa-episode, verify-manifest, & verify-package --verify-ffprobe",
                "Bila diminta audit visual: render stills (--scale 0.5) + contact sheet & inspeksi visual langsung",
            ],
            "commands": [
                "npm.cmd --prefix cartoon-short-kit run typecheck",
                "npm.cmd --prefix cartoon-short-kit run test:unit",
                f"{py} scripts/validate-skills.py",
                f"{py} -m audio_library verify-integrity",
                f"{py} -m tts.cli geraikita-check",
                f"{py} -m pipeline validate-batch --batch-dir {bdir} --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json",
                f"{py} -m pipeline qa-episode --config {ep_cfg}",
                f"{py} -m pipeline verify-package --batch-dir {bdir} --verify-ffprobe",
            ],
            "guardrails": [
                "Read-only audit: 0 TTS calls, 0 GP, no final MP4 re-render",
                "Agent must visually inspect generated stills/contact sheets when auditing visuals",
            ],
        }

    if mode == MODE_RE_RENDER:
        return {
            "mode": mode,
            "entry": "DIRECT_TARGETED_RE_RENDER",
            "steps": [
                "Verifikasi typecheck & validate-batch sebelum render (0 TTS regeneration bila audio utuh)",
                "Jalankan render sequential (max_parallel_renders=1, staging .tmp.mp4 + ffprobe + atomic rename)",
                "Jalankan Auto QA (qa-episode) sebelum cleanup PNG sementara",
                "Perbarui paket SIAP_UPLOAD bila seluruh episode QA_PASSED",
            ],
            "commands": [
                "npm.cmd --prefix cartoon-short-kit run typecheck",
                f"{py} -m pipeline validate-batch --batch-dir {bdir} --comp-index cartoon-short-kit/src/videos/registeredEpisodes.index.json",
                f"npm.cmd --prefix cartoon-short-kit run render:episode -- --config {ep_cfg}",
                f"{py} -m pipeline qa-episode --config {ep_cfg}",
                f"{py} -m pipeline cleanup --batch-dir {bdir} --dry-run",
            ],
            "guardrails": [
                "max_parallel_renders=1; TEMP/TMP directed to cartoon-short-kit/.remotion-tmp on D:",
                "ZERO TTS calls / 0 GP when audio is unchanged",
                "Cleanup PNG intermediates ONLY after QA_PASSED and when no render is active",
            ],
        }

    if mode == MODE_PACKAGING:
        return {
            "mode": mode,
            "entry": "DIRECT_SIAP_UPLOAD_PACKAGING",
            "steps": [
                "Pastikan seluruh episode batch berstatus QA_PASSED",
                "Jalankan pipeline package (COPY ONLY, zero-padded [SEQUENCE]_[EPISODE TITLE].mp4, 1 folder datar, 1 judul-deskripsi.txt)",
                "Jalankan verify-package --verify-ffprobe untuk konfirmasi SHA-256 identik antara sumber & salinan",
            ],
            "commands": [
                f"{py} -m pipeline package --batch-dir {bdir} --verify-ffprobe",
                f"{py} -m pipeline verify-package --batch-dir {bdir} --verify-ffprobe",
            ],
            "guardrails": [
                "COPY ONLY + SHA-256 verification; never move/delete source MP4s or re-encode",
                "Exactly 1 flat folder per batch and 1 combined judul-deskripsi.txt",
                "0 TTS calls / 0 GP",
            ],
        }

    # MODE_PRODUCTION_REPORTING
    return {
        "mode": mode,
        "entry": "DIRECT_PRODUCTION_REPORTING",
        "steps": [
            "Baca batch_manifest.json melalui pipeline status",
            "Hasilkan reports/batch_qa_report.json & reports/FINAL_BATCH_REPORT.md melalui pipeline report",
            "Sajikan ringkasan jujur: status per part, link MP4 & SIAP_UPLOAD, SHA-256, durasi, GP/cache hit, & status manual sign-off",
        ],
        "commands": [
            f"{py} -m pipeline status --batch-dir {bdir}",
            f"{py} -m pipeline report --batch-dir {bdir}",
        ],
        "guardrails": [
            "Read-only reporting: 0 TTS calls, 0 GP, no MP4 render",
            "Never declare COMPLETED_VERIFIED / siap upload if any part failed QA or packaging is incomplete",
        ],
    }


def simulate_all_work_modes() -> dict[str, Any]:
    """Offline self-test simulating prompt routing & guardrails across all 8 work modes."""
    test_cases: list[tuple[str, str, dict[str, Any]]] = [
        (
            MODE_NEW_PRODUCTION,
            "/buat-short buatkan horor 6 part tentang stasiun kereta tua",
            {"skip_new_batch_intake": False, "requires_explicit_voice_selection": True},
        ),
        (
            MODE_EXISTING_EPISODE_REVISION,
            "/buat-short revisi visual ep012_pria_somerton_1948 gunakan ulang audio tanpa regenerasi TTS",
            {"skip_new_batch_intake": True, "reuse_existing_audio": True, "allow_tts_regeneration": False},
        ),
        (
            MODE_FULL_VISUAL_REBUILD,
            "/buat-short lakukan full visual rebuild batch_20261213_pria_somerton dari source terbaru gunakan ulang audio",
            {"skip_new_batch_intake": True, "reuse_existing_audio": True, "allow_tts_regeneration": False},
        ),
        (
            MODE_RESUME_PRODUCTION,
            "/buat-short resume produksi batch_20261213_roll_film yang terhenti",
            {"skip_new_batch_intake": True, "preserve_manifest_voice": True},
        ),
        (
            MODE_QUALITY_AUDIT,
            "/buat-short jalankan quality audit batch_20261213_pria_somerton",
            {"skip_new_batch_intake": True, "allow_tts_regeneration": False, "allow_mp4_render": False},
        ),
        (
            MODE_RE_RENDER,
            "/buat-short render ulang ep012_pria_somerton_1948 sesuai revisi visual",
            {"skip_new_batch_intake": True, "reuse_existing_audio": True, "allow_tts_regeneration": False},
        ),
        (
            MODE_PACKAGING,
            "/buat-short packaging batch_20261213_pria_somerton ke SIAP_UPLOAD",
            {"skip_new_batch_intake": True, "allow_tts_regeneration": False, "allow_mp4_render": False},
        ),
        (
            MODE_PRODUCTION_REPORTING,
            "/buat-short buat laporan produksi batch_20261213_pria_somerton",
            {"skip_new_batch_intake": True, "allow_tts_regeneration": False, "allow_mp4_render": False},
        ),
    ]
    results: dict[str, Any] = {}
    all_ok = True
    for expected_mode, prompt, expectations in test_cases:
        routed = detect_work_mode(prompt)
        mismatches: list[str] = []
        if routed["mode"] != expected_mode:
            mismatches.append(f"mode={routed['mode']!r} != {expected_mode!r}")
        for k, v in expectations.items():
            if routed.get(k) != v:
                mismatches.append(f"{k}={routed.get(k)!r} != {v!r}")
        ok = len(mismatches) == 0
        if not ok:
            all_ok = False
        results[expected_mode] = {
            "passed": ok,
            "prompt": prompt,
            "detected_mode": routed["mode"],
            "skip_new_batch_intake": routed["skip_new_batch_intake"],
            "reuse_existing_audio": routed["reuse_existing_audio"],
            "allow_tts_regeneration": routed["allow_tts_regeneration"],
            "allow_mp4_render": routed["allow_mp4_render"],
            "mismatches": mismatches,
        }
    return {"all_passed": all_ok, "modes_tested": len(test_cases), "results": results}


class AskQuestionSchemaError(ValueError):
    """Raised when a payload violates the actual Antigravity `ask_question` schema."""


def _strip_rec(label: str) -> str:
    return re.sub(r"^\s*\(Recommended\)\s*", "", label, flags=re.IGNORECASE).strip()


def _with_recommended_first(options: Sequence[str], recommended: str) -> list[str]:
    clean = [_strip_rec(o) for o in options]
    rec_clean = _strip_rec(recommended)
    if rec_clean not in clean:
        rec_clean = clean[0]
    ordered = [f"(Recommended) {rec_clean}"] + [o for o in clean if o != rec_clean]
    return ordered


def validate_ask_question_payload(payload: Mapping[str, Any]) -> list[str]:
    """Validate *payload* strictly against Antigravity's declared `ask_question` schema."""
    errors: list[str] = []
    if not isinstance(payload, Mapping):
        return ["Payload must be a JSON object"]

    extra_top = set(payload.keys()) - ALLOWED_TOP_KEYS
    if extra_top:
        errors.append(f"Unsupported top-level key(s): {sorted(extra_top)}")
    if "questions" not in payload:
        errors.append("Missing required top-level key 'questions'")
        return errors

    questions = payload["questions"]
    if not isinstance(questions, list) or len(questions) == 0:
        errors.append("'questions' must be a non-empty list")
        return errors

    for i, item in enumerate(questions):
        if not isinstance(item, Mapping):
            errors.append(f"questions[{i}] must be an object")
            continue
        extra_q = set(item.keys()) - ALLOWED_QUESTION_KEYS
        if extra_q:
            errors.append(f"questions[{i}] has invented/unsupported key(s): {sorted(extra_q)}")
        qtext = item.get("question")
        if not isinstance(qtext, str) or not qtext.strip():
            errors.append(f"questions[{i}].question must be a non-empty string")
        elif _SELECT_ALL_RE.search(qtext):
            errors.append(f"questions[{i}].question must not contain 'select all that apply' phrasing")
        if "is_multi_select" in item and not isinstance(item["is_multi_select"], bool):
            errors.append(f"questions[{i}].is_multi_select must be boolean")

        opts = item.get("options")
        if not isinstance(opts, list) or len(opts) < 2:
            errors.append(f"questions[{i}].options must be a list of at least 2 strings")
            continue
        seen_norm: set[str] = set()
        for j, opt in enumerate(opts):
            if not isinstance(opt, str) or not opt.strip():
                errors.append(f"questions[{i}].options[{j}] must be a non-empty string")
                continue
            if _NUMBERED_PREFIX_RE.match(opt):
                errors.append(f"questions[{i}].options[{j}] must be unnumbered (UI adds numbering): {opt!r}")
            if _OTHER_OPTION_RE.match(opt.strip()):
                errors.append(f"questions[{i}].options[{j}] must not include explicit 'Other' (UI adds it): {opt!r}")
            norm = _strip_rec(opt).casefold()
            if norm in seen_norm:
                errors.append(f"questions[{i}].options[{j}] duplicate option: {opt!r}")
            seen_norm.add(norm)
        # If any option has (Recommended), it must be the first option
        rec_indices = [j for j, o in enumerate(opts) if isinstance(o, str) and o.startswith("(Recommended) ")]
        if len(rec_indices) > 1 or (rec_indices and rec_indices[0] != 0):
            errors.append(f"questions[{i}].options: '(Recommended) ' prefix must only appear on options[0]")

    return errors


def _checked_payload(questions: list[dict[str, Any]]) -> dict[str, Any]:
    payload = {"questions": questions}
    errs = validate_ask_question_payload(payload)
    if errs:
        raise AskQuestionSchemaError("; ".join(errs))
    return payload


def parse_custom_count(raw: Any) -> int:
    """Validate Custom video count strictly as an integer in `[1, 9]`."""
    if isinstance(raw, bool):
        raise ValueError("Jumlah video harus berupa angka bulat 1 sampai 9 (bukan boolean).")
    if isinstance(raw, int):
        val = raw
    elif isinstance(raw, str):
        s = raw.strip()
        if not s or not re.fullmatch(r"[+-]?\d+", s):
            raise ValueError(f"Input '{raw}' tidak valid. Masukkan satu angka bulat antara 1 sampai 9.")
        val = int(s)
    else:
        raise ValueError(f"Input '{raw}' tidak valid. Masukkan satu angka bulat antara 1 sampai 9.")
    if not (1 <= val <= 9):
        raise ValueError(f"Jumlah video {val} di luar batas. Masukkan angka bulat antara 1 sampai 9.")
    return val


def parse_voice_selection(raw: Any) -> dict[str, str]:
    """Validate explicit user voice-over selection strictly against `VOICE_OPTIONS` (`laura` / `arnold`).

    Never selects a silent default or falls back to another voice.
    """
    if not isinstance(raw, str):
        raise ValueError("Pilihan voice-over tidak valid. Pilih 'Laura' (laura) atau 'Arnold' (arnold).")
    cleaned = _strip_rec(raw).strip()
    if not cleaned:
        raise ValueError("Pilihan voice-over wajib diisi. Pilih 'Laura' (laura) atau 'Arnold' (arnold).")

    low = cleaned.casefold()
    if low == OPT_VOICE_LAURA.casefold() or low.startswith("laura ") or low.startswith("laura—") or low.startswith("laura-"):
        return get_voice_option("laura")
    if low == OPT_VOICE_ARNOLD.casefold() or low.startswith("arnold ") or low.startswith("arnold—") or low.startswith("arnold-"):
        return get_voice_option("arnold")
    try:
        return get_voice_option(cleaned)
    except TTSConfigError as exc:
        raise ValueError(str(exc)) from exc


def format_voice_confirmation(video_count: int | None, voice_id: str) -> str:
    """Format explicit batch voice confirmation displayed before production starts."""
    opt = get_voice_option(voice_id)
    count_label = f"{int(video_count)} cerita" if video_count is not None else "cerita"
    return (
        "Konfirmasi:\n"
        f"Seluruh {count_label} dalam batch ini akan menggunakan {opt['name']}.\n"
        "Provider: GeraiKita\n"
        f"Model: {GERAIKITA_MODEL}\n"
        f"Voice ID: {opt['voice_id']}"
    )


def parse_initial_prompt(prompt: str) -> dict[str, Any]:
    """Extract already-supplied choices from a `/buat-short ...` message so nothing is re-asked.

    NOTE: `voice_id` is NEVER guessed from story text (e.g. a character named Laura/Arnold);
    every new batch explicitly prompts the user to pick Laura or Arnold once.
    """
    raw = re.sub(r"^\s*/buat-short\b[:\s,-]*", "", prompt or "", flags=re.IGNORECASE).strip()
    low = raw.casefold()
    out: dict[str, Any] = {
        "story_mode": None,
        "niche": None,
        "story_idea": None,
        "video_count": None,
        "batch_type": None,
        "voice_id": None,
    }
    if not raw:
        return out

    # Detect explicit multipart count like "6 part", "3 bagian", "4 episode"
    m_part = re.search(r"\b([1-9])\s*(?:part|bagian|episode|eps|bab)\b", low)
    m_vid = re.search(r"\b([1-9])\s*(?:video|short|shorts)\b", low)
    if m_part:
        n = int(m_part.group(1))
        out["video_count"] = n
        out["batch_type"] = "multipart" if n > 1 else "standalone"
    elif m_vid:
        n = int(m_vid.group(1))
        out["video_count"] = n
        if n == 1:
            out["batch_type"] = "standalone"

    # Detect explicit batch type keywords if not locked yet
    if out["batch_type"] is None:
        if re.search(r"\b(?:multipart|multi-part|serial|bersambung|seri)\b", low):
            out["batch_type"] = "multipart"
        elif re.search(r"\b(?:standalone|berdiri sendiri|terpisah|lepas)\b", low):
            out["batch_type"] = "standalone"

    # Detect niche keywords (active historical niches first, preserving legacy keyword support)
    if re.search(
        r"\b(?:history revisited|ditinjau kembali|temuan terbaru|penemuan terbaru|penemuan baru|"
        r"riset terbaru|pembaruan informasi|penelitian baru|temuan arkeologi(?:s)?|ekskavasi baru)\b",
        low,
    ):
        out["niche"] = "History Revisited"
    elif re.search(
        r"\b(?:forgotten history|sejarah terlupakan|sejarah tersembunyi|sejarah jarang|"
        r"kerajaan|peradaban|prasasti|artefak|kapal kuno|tokoh sejarah|sejarah)\b",
        low,
    ):
        out["niche"] = "Forgotten History"
    elif re.search(r"\b(?:folklore|urban legend|legenda|mitos|cerita rakyat)\b", low):
        out["niche"] = "Urban Legend & Folklore"
    elif re.search(r"\b(?:kisah nyata|true story|dokumenter|fakta)\b", low):
        out["niche"] = "Kisah Nyata Misterius"
    elif re.search(r"\b(?:horor|horror|misteri psikologis|psikologis|supernatural)\b", low):
        out["niche"] = "Horor & Misteri Psikologis"

    # Detect recommend vs own idea
    asks_rec = bool(re.search(r"\b(?:rekomendasi|rekomendasikan|sarankan|pilihkan|carikan ide|kasih ide)\b", low))
    has_topic_detail = bool(re.search(r"\b(?:tentang|soal|mengenai|judul|premis|kisah)\s+\w+", low))
    if asks_rec and not has_topic_detail:
        out["story_mode"] = "recommend"
    elif has_topic_detail or (len(raw.split()) >= 5 and not asks_rec):
        out["story_mode"] = "own_idea"
        out["story_idea"] = raw

    return out


# ---------------------------------------------------------------------------
# Canonical `ask_question` Payload Builders
# ---------------------------------------------------------------------------

def build_step1_story_source_question() -> dict[str, Any]:
    return _checked_payload(
        [
            {
                "question": "Bagaimana Anda ingin memulai cerita?",
                "options": _with_recommended_first([OPT_OWN_IDEA, OPT_RECOMMEND], OPT_OWN_IDEA),
                "is_multi_select": False,
            }
        ]
    )


def build_step1_niche_question(recommended_niche: str = NICHES[0]) -> dict[str, Any]:
    return _checked_payload(
        [
            {
                "question": "Pilih niche cerita yang ingin direkomendasikan:",
                "options": _with_recommended_first(NICHES, recommended_niche),
                "is_multi_select": False,
            }
        ]
    )


def build_step2_story_approval_question() -> dict[str, Any]:
    return _checked_payload(
        [
            {
                "question": "Keputusan untuk konsep dan perencanaan cerita ini?",
                "options": _with_recommended_first(
                    [OPT_APPROVE_STORY, OPT_REVISE_STORY, OPT_CHANGE_STORY],
                    OPT_APPROVE_STORY,
                ),
                "is_multi_select": False,
            }
        ]
    )


def build_step3_batch_question(
    *,
    need_count: bool = True,
    need_type: bool = True,
    recommended_format: str = "multipart",
    recommended_count_label: str | None = None,
) -> dict[str, Any]:
    questions: list[dict[str, Any]] = []
    if need_count:
        rec_c = recommended_count_label or ("6 video" if recommended_format == "multipart" else "3 video")
        questions.append(
            {
                "question": "Pilih jumlah video untuk batch ini:",
                "options": _with_recommended_first(COUNT_OPTIONS, rec_c),
                "is_multi_select": False,
            }
        )
    if need_type:
        rec_t = OPT_MULTIPART if recommended_format == "multipart" else OPT_STANDALONE
        questions.append(
            {
                "question": "Pilih jenis produksi batch:",
                "options": _with_recommended_first([OPT_MULTIPART, OPT_STANDALONE], rec_t),
                "is_multi_select": False,
            }
        )
    if not questions:
        raise ValueError("build_step3_batch_question called with both need_count=False and need_type=False")
    return _checked_payload(questions)


def build_step3_voice_question() -> dict[str, Any]:
    """Build native `ask_question` payload for explicit batch-level voice selection (Laura / Arnold).

    Intentionally omits `(Recommended)` so no silent default voice is implied.
    """
    return _checked_payload(
        [
            {
                "question": VOICE_QUESTION_TEXT,
                "options": list(VOICE_OPTION_LABELS),
                "is_multi_select": False,
            }
        ]
    )


def build_step4_confirmation_question() -> dict[str, Any]:
    return _checked_payload(
        [
            {
                "question": "Apakah Anda menyetujui pilihan voice-over, estimasi biaya GP GeraiKita, dan eksekusi batch otomatis ini?",
                "options": _with_recommended_first([OPT_CONFIRM_PROD, OPT_CANCEL_PROD], OPT_CONFIRM_PROD),
                "is_multi_select": False,
            }
        ]
    )


def build_production_summary_data(
    *,
    story_title: str,
    video_count: int,
    batch_type: str,
    voice_id: str,
    local_quota_snapshot: Mapping[str, Any] | None = None,
    cache_hits: int = 0,
    existing_wavs: int = 0,
    cache_total_entries: int = 0,
    estimated_total_chunks: int | None = None,
    series_id: str | None = None,
    target_duration_range_s: tuple[int, int] = (60, 80),
    max_duration_s: int = 90,
) -> dict[str, Any]:
    """Build structured Step 4 summary with confirmed batch voice and GP estimate vs actual separation."""
    tts_meta = build_manifest_tts_metadata(voice_id)
    total_units = int(estimated_total_chunks) if estimated_total_chunks is not None else int(video_count)
    live_needed = max(0, total_units - int(cache_hits) - int(existing_wavs))
    snap = local_quota_snapshot or {}
    est_gp = live_needed * GERAIKITA_COST_GP_PER_REQUEST
    return {
        "judul_cerita": story_title,
        "jumlah_video": int(video_count),
        "jenis_produksi": "Multipart Series" if batch_type == "multipart" else "Standalone Batch",
        "series_id": series_id if batch_type == "multipart" else None,
        "durasi_target": f"{target_duration_range_s[0]}–{target_duration_range_s[1]} detik/video (maks {max_duration_s} detik)",
        "tts": tts_meta,
        "konfirmasi_voice": format_voice_confirmation(video_count, tts_meta["voice_id"]),
        "kebutuhan_tts": {
            "provider": GERAIKITA_MANIFEST_PROVIDER,
            "provider_display": "GeraiKita",
            "endpoint": GERAIKITA_ENDPOINT,
            "model": GERAIKITA_MODEL,
            "voice_name": tts_meta["voice_name"],
            "voice_id": tts_meta["voice_id"],
            "voice_selection_mode": "explicit_batch_level",
            "automatic_category_mapping_enabled": False,
            "narration_mode": "single_narrator",
            "response_format": "mp3",
            "estimated_live_requests_needed": live_needed,
            "cache_hit_count": int(cache_hits),
            "existing_wav_count": int(existing_wavs),
            "documented_cost_gp_per_request": GERAIKITA_COST_GP_PER_REQUEST,
            "estimated_gp_uncached": est_gp,
            "actual_gp_charged": None,
        },
        "cache_dan_ledger_lokal": {
            "cache_subdir": "production/.tts-cache/geraikita",
            "cache_total_entries": int(cache_total_entries),
            "local_slots_reserved_today_pt": snap.get("rpd_used_today_pt", snap.get("local_slots_reserved_today_pt")),
            "requests_succeeded_today_pt": snap.get("requests_succeeded", snap.get("requests_succeeded_today_pt")),
            "requests_failed_today_pt": snap.get("requests_failed", snap.get("requests_failed_today_pt")),
            "local_rpd_remaining_usable_today_pt": snap.get("rpd_remaining_usable_today_pt"),
            "local_rpd_remaining_total_today_pt": snap.get("rpd_remaining_today_pt", snap.get("rpd_remaining_total_today_pt")),
            "reset_at_pt": snap.get("reset_at_pt"),
            "is_confirmed_provider_quota": False,
        },
        "pemeriksaan_kuota_pengguna": {
            "required_before_approval": True,
            "docs_url": GERAIKITA_DOCS_URL,
            "disclaimer": (
                "PERHATIAN: Estimasi biaya GP lokal BUKAN saldo provider GeraiKita yang terkonfirmasi. "
                "Biaya aktual dibaca dari header respons X-Geraikita-GP-Charged setelah request berhasil. "
                "Mohon pastikan saldo GP akun GeraiKita Anda mencukupi sebelum menyetujui."
            ),
        },
    }


@dataclass
class BuatShortUXSession:
    """Deterministic, zero-side-effect UX controller verifying all interactive steps incl. batch voice."""

    story_mode: str | None = None          # "own_idea" | "recommend"
    niche: str | None = None               # One of NICHES
    story_idea: str | None = None          # Free-text story idea
    draft_title: str | None = None
    draft_recommended_format: str = "multipart"
    draft_outline_parts: int = 1
    draft_version: int = 0
    revision_pending: bool = False
    revision_notes: list[str] = field(default_factory=list)
    rejected_titles: list[str] = field(default_factory=list)
    story_approved: bool = False
    video_count: int | None = None         # 1..9
    awaiting_custom_count: bool = False
    batch_type: str | None = None          # "standalone" | "multipart"
    voice_id: str | None = None            # "laura" | "arnold" (explicit user choice; NO silent default!)
    voice_name: str | None = None          # "Laura" | "Arnold"
    voice_confirmation_text: str | None = None
    voice_locked_by_manifest: bool = False
    production_confirmed: bool = False
    cancelled: bool = False
    batch_created: bool = False
    tts_authorized: bool = False
    question_history: list[str] = field(default_factory=list)

    @classmethod
    def from_initial_prompt(cls, prompt: str = "") -> "BuatShortUXSession":
        parsed = parse_initial_prompt(prompt)
        return cls(
            story_mode=parsed["story_mode"],
            niche=parsed["niche"],
            story_idea=parsed["story_idea"],
            video_count=parsed["video_count"],
            batch_type=parsed["batch_type"],
            voice_id=None,
            voice_name=None,
        )

    @classmethod
    def from_existing_manifest(cls, manifest: Mapping[str, Any]) -> "BuatShortUXSession":
        """Resume session from persisted `batch_manifest.json` without re-asking locked voice."""
        tts_block = manifest.get("tts")
        vid: str | None = None
        vname: str | None = None
        conf_text: str | None = None
        total = int(manifest.get("total_episodes") or len(manifest.get("episode_order") or []) or 1)
        if tts_block is not None:
            valid = validate_manifest_tts_metadata(tts_block)
            vid = valid["voice_id"]
            vname = valid["voice_name"]
            conf_text = format_voice_confirmation(total, vid)
        title = str(manifest.get("series_title") or manifest.get("batch_title") or manifest.get("batch_id") or "")
        return cls(
            story_mode="own_idea",
            niche=str(manifest.get("niche") or "") or None,
            story_idea=title or str(manifest.get("batch_id") or "resumed_batch"),
            draft_title=title,
            draft_recommended_format=str(manifest.get("batch_type") or "standalone"),
            draft_outline_parts=total,
            story_approved=True,
            video_count=total,
            batch_type=str(manifest.get("batch_type") or "standalone"),
            voice_id=vid,
            voice_name=vname,
            voice_confirmation_text=conf_text,
            voice_locked_by_manifest=True,
        )

    def can_create_batch(self) -> bool:
        """Hard guard: batch cannot be created before story approval, voice choice, AND confirmation."""
        return bool(
            self.story_approved
            and self.voice_id in VOICE_OPTIONS
            and self.production_confirmed
            and not self.cancelled
        )

    def can_dispatch_tts(self) -> bool:
        """Hard guard: live TTS cannot run before explicit voice choice AND single batch confirmation."""
        return bool(
            self.story_approved
            and self.voice_id in VOICE_OPTIONS
            and self.production_confirmed
            and self.tts_authorized
            and not self.cancelled
        )

    def set_story_draft(self, *, title: str, recommended_format: str = "multipart", outline_parts: int = 1) -> None:
        self.draft_title = title
        self.draft_recommended_format = recommended_format
        self.draft_outline_parts = max(1, int(outline_parts))
        self.draft_version += 1
        self.revision_pending = False
        self.story_approved = False

    def next_interaction(
        self,
        *,
        local_quota_snapshot: Mapping[str, Any] | None = None,
        cache_hits: int = 0,
        existing_wavs: int = 0,
        cache_total_entries: int = 0,
        series_id: str | None = None,
    ) -> dict[str, Any]:
        """Return the SINGLE next UX action without emitting multiple steps at once."""
        if self.cancelled:
            return {"step": "CANCELLED", "kind": "stop", "reason": "user_cancelled_or_deferred"}

        if self.production_confirmed:
            if self.voice_id not in VOICE_OPTIONS and not self.voice_locked_by_manifest:
                raise ValueError("Voice-over batch (Laura atau Arnold) wajib dipilih sebelum eksekusi produksi.")
            self.batch_created = True
            self.tts_authorized = True
            return {
                "step": "AUTO_EXECUTE",
                "kind": "auto_execute",
                "per_episode_approval_required": False,
                "per_episode_tts_auth_required": False,
                "per_episode_voice_selection_required": False,
                "phases": [
                    "BUILD_ALL_FIRST",
                    "VALIDATE_ALL",
                    "SEQUENTIAL_RENDER_QUEUE",
                    "AUTO_QA",
                    "FINAL_REPORT",
                ],
                "episode_count": self.video_count,
                "batch_type": self.batch_type,
                "tts": build_manifest_tts_metadata(self.voice_id) if self.voice_id in VOICE_OPTIONS else None,
                "max_parallel_renders": 1,
            }

        # LANGKAH 1A — Pilih sumber ide
        if self.story_mode is None:
            self.question_history.append("step1_story_source")
            return {
                "step": "LANGKAH_1A",
                "kind": "ask_question",
                "tool": "ask_question",
                "payload": build_step1_story_source_question(),
            }

        # LANGKAH 1B — Cabang ide sendiri vs rekomendasi niche
        if self.story_mode == "own_idea" and not self.story_idea:
            self.question_history.append("step1_own_idea_text")
            return {
                "step": "LANGKAH_1B_OWN_IDEA",
                "kind": "text_input",
                "prompt": "Tulis ide, topik, atau premis cerita Anda (boleh sekaligus tulis jumlah part, mis. '6 part'):",
            }
        if self.story_mode == "recommend" and not self.niche:
            self.question_history.append("step1_niche")
            return {
                "step": "LANGKAH_1B_NICHE",
                "kind": "ask_question",
                "tool": "ask_question",
                "payload": build_step1_niche_question(),
            }

        # Revision input pending
        if self.revision_pending:
            self.question_history.append("step2_revision_text")
            return {
                "step": "LANGKAH_2_REVISION_TEXT",
                "kind": "text_input",
                "prompt": "Tuliskan bagian cerita atau outline yang ingin direvisi:",
            }

        # Wait for agent to generate story draft
        if not self.draft_title:
            return {"step": "GENERATE_STORY_DRAFT", "kind": "agent_generate_story"}

        # LANGKAH 2 — Persetujuan cerita
        if not self.story_approved:
            self.question_history.append("step2_story_approval")
            return {
                "step": "LANGKAH_2",
                "kind": "ask_question",
                "tool": "ask_question",
                "payload": build_step2_story_approval_question(),
                "batch_created": False,
            }

        # LANGKAH 3 — Custom integer input if awaiting
        if self.awaiting_custom_count:
            self.question_history.append("step3_custom_count_text")
            return {
                "step": "LANGKAH_3_CUSTOM_COUNT",
                "kind": "text_input",
                "prompt": "Masukkan jumlah video (satu angka bulat 1–9):",
            }

        # LANGKAH 3 — Pilihan jumlah & jenis produksi (hanya yang belum terjawab!)
        need_count = self.video_count is None
        need_type = self.batch_type is None and self.video_count != 1
        if need_count or need_type:
            if need_count and need_type:
                self.question_history.append("step3_count_and_type")
            elif need_count:
                self.question_history.append("step3_count_only")
            else:
                self.question_history.append("step3_type_only")
            return {
                "step": "LANGKAH_3",
                "kind": "ask_question",
                "tool": "ask_question",
                "payload": build_step3_batch_question(
                    need_count=need_count,
                    need_type=need_type,
                    recommended_format=self.draft_recommended_format,
                ),
            }

        # Ensure 1 video is always standalone
        if self.video_count == 1 and self.batch_type is None:
            self.batch_type = "standalone"

        # LANGKAH 3B — Pilihan voice-over eksplisit untuk SELURUH batch (tepat setelah jumlah cerita!)
        # Tidak pernah dipilih otomatis / default diam-diam; dilewati saat resume batch yang sudah valid.
        if self.voice_id is None and not self.voice_locked_by_manifest:
            self.question_history.append("step3_voice_selection")
            return {
                "step": "LANGKAH_3_VOICE",
                "kind": "ask_question",
                "tool": "ask_question",
                "video_count": self.video_count,
                "payload": build_step3_voice_question(),
            }

        # If user chose multipart with N > 1 while approved outline only had 1 part -> expand outline once
        if self.batch_type == "multipart" and (self.video_count or 1) > 1 and self.draft_outline_parts != self.video_count:
            return {
                "step": "EXPAND_MULTIPART_OUTLINE",
                "kind": "agent_expand_outline",
                "target_parts": self.video_count,
            }

        # LANGKAH 4 — Ringkasan + Konfirmasi voice & produksi tunggal
        self.question_history.append("step4_production_confirmation")
        if self.voice_id is None and self.voice_locked_by_manifest:
            return {
                "step": "RESUME_LEGACY_BATCH",
                "kind": "resume_legacy",
                "needs_voice_selection": False,
                "tts": None,
                "episode_count": self.video_count,
                "batch_type": self.batch_type,
            }
        summary = build_production_summary_data(
            story_title=self.draft_title,
            video_count=int(self.video_count or 1),
            batch_type=str(self.batch_type or "standalone"),
            voice_id=str(self.voice_id),
            local_quota_snapshot=local_quota_snapshot or {},
            cache_hits=cache_hits,
            existing_wavs=existing_wavs,
            cache_total_entries=cache_total_entries,
            series_id=series_id,
        )
        return {
            "step": "LANGKAH_4",
            "kind": "ask_question",
            "tool": "ask_question",
            "voice_confirmation": summary["konfirmasi_voice"],
            "summary": summary,
            "payload": build_step4_confirmation_question(),
        }

    # --- Answer Handlers ---

    def answer_step1_source(self, selection: str) -> None:
        clean = _strip_rec(selection)
        if clean == OPT_OWN_IDEA:
            self.story_mode = "own_idea"
        elif clean == OPT_RECOMMEND:
            self.story_mode = "recommend"
        else:
            # User typed story idea directly into built-in "Other" box!
            self.story_mode = "own_idea"
            self.answer_own_idea_text(clean)

    def answer_own_idea_text(self, idea_text: str) -> None:
        txt = idea_text.strip()
        if not txt:
            raise ValueError("Ide cerita tidak boleh kosong.")
        self.story_mode = "own_idea"
        self.story_idea = txt
        # Opportunistically extract count/type/niche if mentioned inline in the idea text
        parsed = parse_initial_prompt(txt)
        if self.video_count is None and parsed["video_count"] is not None:
            self.video_count = parsed["video_count"]
        if self.batch_type is None and parsed["batch_type"] is not None:
            self.batch_type = parsed["batch_type"]
        if self.niche is None and parsed["niche"] is not None:
            self.niche = parsed["niche"]

    def answer_step1_niche(self, selection: str) -> None:
        clean = _strip_rec(selection)
        if clean not in ALL_ACCEPTED_NICHES:
            raise ValueError(
                f"Niche tidak dikenal: {clean!r}. Pilih salah satu dari {NICHES} "
                f"(atau niche legacy: {LEGACY_NICHES})."
            )
        self.niche = clean

    def answer_step2_approval(self, selection: str) -> None:
        clean = _strip_rec(selection)
        if clean == OPT_APPROVE_STORY:
            self.story_approved = True
            self.revision_pending = False
        elif clean == OPT_REVISE_STORY:
            self.story_approved = False
            self.revision_pending = True
        elif clean == OPT_CHANGE_STORY:
            if self.draft_title:
                self.rejected_titles.append(self.draft_title)
            self.draft_title = None
            self.story_approved = False
            self.revision_pending = False
        else:
            # Free-text revision typed directly in UI "Other" box!
            self.story_approved = False
            self.revision_notes.append(clean)
            self.draft_title = None
            self.revision_pending = False

    def answer_revision_text(self, notes: str) -> None:
        clean = notes.strip()
        if not clean:
            raise ValueError("Catatan revisi tidak boleh kosong.")
        self.revision_notes.append(clean)
        self.revision_pending = False
        self.draft_title = None

    def answer_step3_batch(
        self,
        *,
        count_selection: str | None = None,
        type_selection: str | None = None,
    ) -> None:
        if type_selection is not None:
            ct = _strip_rec(type_selection)
            if ct == OPT_MULTIPART:
                self.batch_type = "multipart"
            elif ct == OPT_STANDALONE:
                self.batch_type = "standalone"
            else:
                raise ValueError(f"Jenis produksi tidak dikenal: {ct!r}")

        if count_selection is not None:
            cc = _strip_rec(count_selection)
            if cc.casefold() == "custom":
                self.awaiting_custom_count = True
                return
            m = re.fullmatch(r"([1-9])\s*video", cc, flags=re.IGNORECASE)
            if m:
                self.video_count = int(m.group(1))
            else:
                # Support direct integer typed into UI "Other" box
                self.video_count = parse_custom_count(cc)
            self.awaiting_custom_count = False
            if self.video_count == 1:
                self.batch_type = "standalone"

    def answer_custom_count(self, raw_value: Any) -> int:
        val = parse_custom_count(raw_value)
        self.video_count = val
        self.awaiting_custom_count = False
        if val == 1:
            self.batch_type = "standalone"
        return val

    def answer_step3_voice(self, selection: Any) -> dict[str, Any]:
        """Record explicit batch-level voice selection (`Laura` / `Arnold`) and return confirmation."""
        opt = parse_voice_selection(selection)
        if self.voice_locked_by_manifest:
            if self.voice_id is None:
                raise ValueError(
                    "Batch lama tidak memiliki metadata voice GeraiKita dan tidak boleh ditimpa."
                )
            if opt["voice_id"] != self.voice_id:
                raise ValueError(
                    f"Voice batch sudah terkunci di manifest sebagai '{self.voice_name}' ({self.voice_id!r}); "
                    f"tidak boleh diganti menjadi '{opt['name']}' ({opt['voice_id']!r})."
                )
        self.voice_id = opt["voice_id"]
        self.voice_name = opt["name"]
        self.voice_confirmation_text = format_voice_confirmation(self.video_count, self.voice_id)
        return {
            "tts": build_manifest_tts_metadata(self.voice_id),
            "confirmation_text": self.voice_confirmation_text,
        }

    def answer_step4_confirmation(self, selection: str) -> None:
        clean = _strip_rec(selection)
        if clean == OPT_CONFIRM_PROD:
            if not self.story_approved:
                raise ValueError("Cerita harus disetujui sebelum konfirmasi produksi.")
            if self.voice_id not in VOICE_OPTIONS:
                raise ValueError(
                    "Voice-over batch wajib dipilih terlebih dahulu ('Laura' atau 'Arnold') sebelum konfirmasi produksi."
                )
            self.production_confirmed = True
            self.cancelled = False
        elif clean == OPT_CANCEL_PROD:
            self.production_confirmed = False
            self.cancelled = True
        else:
            raise ValueError(f"Pilihan konfirmasi tidak dikenal: {clean!r}")


def validate_all_canonical_payloads() -> dict[str, Any]:
    """Validate every canonical `ask_question` payload produced by this module."""
    samples = {
        "step1_story_source": build_step1_story_source_question(),
        "step1_niche": build_step1_niche_question(),
        "step2_story_approval": build_step2_story_approval_question(),
        "step3_both_multipart": build_step3_batch_question(need_count=True, need_type=True, recommended_format="multipart"),
        "step3_both_standalone": build_step3_batch_question(need_count=True, need_type=True, recommended_format="standalone"),
        "step3_count_only": build_step3_batch_question(need_count=True, need_type=False),
        "step3_type_only": build_step3_batch_question(need_count=False, need_type=True),
        "step3_voice_selection": build_step3_voice_question(),
        "step4_confirmation": build_step4_confirmation_question(),
    }
    report: dict[str, Any] = {}
    all_ok = True
    for name, payload in samples.items():
        errs = validate_ask_question_payload(payload)
        report[name] = {"valid": len(errs) == 0, "question_count": len(payload["questions"]), "errors": errs}
        if errs:
            all_ok = False
    return {"all_valid": all_ok, "checked_count": len(samples), "payloads": report}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate `/buat-short` native `ask_question` UX schemas and 8-mode router.")
    parser.add_argument("--validate-schemas", action="store_true", help="Validate all canonical ask_question payloads.")
    parser.add_argument("--simulate-all-modes", action="store_true", help="Run offline simulation across all 8 work modes.")
    parser.add_argument("--route", default=None, help="Simulate routing a `/buat-short ...` prompt offline.")
    args = parser.parse_args(argv)
    if args.validate_schemas:
        res = validate_all_canonical_payloads()
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0 if res["all_valid"] else 1
    if args.simulate_all_modes:
        res = simulate_all_work_modes()
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0 if res["all_passed"] else 1
    if args.route is not None:
        res = detect_work_mode(args.route)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0
    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
