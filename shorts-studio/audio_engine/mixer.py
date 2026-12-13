"""Generic Voice B Audio Mixer reading `audio_cue_sheet.json` + `audio_mixing_config.json`.

Supports TWO clean provenance paths:
  A. `procedural_local` — 100% original offline numpy synthesis (`audio_engine.dsp`).
     Works cleanly even when external `production/audio-library/` has `0` approved assets!
  B. `audio_library` — External audio asset strictly verified via License Gate
     (`status == "approved"` in `production/audio-library/manifests/asset_registry.json`,
     and NOT matching any blocked/legacy/quarantined SHA-256 hash).

Strictly FORBIDS:
- Any `pending_review`, `rejected`, `quarantined`, or `legacy_review` asset.
- Any file located inside `legacy-quarantine/` or legacy `public/audio-library/`.
- Any automated external download.
- Any modification, time-stretch, or pitch-shift of `narration_raw.wav`.
"""

from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path
from typing import Any, Mapping

import numpy as np

from .dsp import (
    DEFAULT_SR,
    PROCEDURAL_PRESETS,
    PROVENANCE_PROCEDURAL,
    analyze_spectral_bands,
    apply_fade_in_out,
    apply_micro_fade,
    apply_peaking_eq_fft,
    apply_silence_drop,
    apply_volume_automation,
    compute_k_weighted_lufs_numpy,
    compute_sidechain_duck,
    estimate_lufs_numpy,
    fft_bandpass,
    measure_lufs,
    mix_at,
    read_stereo_wav,
    resample_narration_immutable,
    select_bgm_preset_for_story,
    sha256_file,
    synthesize_asset,
    write_stereo_wav,
)

CONTINUOUS_BED_PRESETS: frozenset[str] = frozenset(
    {
        "night_room_tone",
        "ambient_drone",
        "score_documentary_tension",
        "score_dark_suspense",
        "score_folklore_mystic",
        "rain_ambience",
        "wind_corridor",
    }
)

BGM_DIAGNOSIS_CODES: tuple[str, ...] = (
    "BGM_MISSING",
    "BGM_NOT_ROUTED",
    "BGM_MUTED",
    "BGM_TOO_QUIET",
    "BGM_MASKED_BY_VO",
    "BGM_TRUNCATED",
    "BGM_OK",
)

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MIXING_CONFIG = WORKSPACE_ROOT / "docs" / "audio_mixing_config.json"
DEFAULT_AUDIO_LIBRARY_ROOT = WORKSPACE_ROOT / "production" / "audio-library"


class AudioMixError(ValueError):
    """Raised when cue sheet or mixing configuration is invalid."""


class AudioProvenanceError(PermissionError):
    """Raised when a blocked, unapproved, pending, or quarantined audio asset is referenced."""


def load_mixing_config(path: str | Path = DEFAULT_MIXING_CONFIG) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _load_blocked_hashes(audio_library_root: Path) -> set[str]:
    blocked: set[str] = set()
    reg_p = audio_library_root / "manifests" / "asset_registry.json"
    if reg_p.is_file():
        reg = json.loads(reg_p.read_text(encoding="utf-8"))
        for la in reg.get("legacy_assets") or []:
            h = la.get("sha256")
            if h:
                blocked.add(str(h).lower())
        for a in reg.get("assets") or []:
            if a.get("status") != "approved" and a.get("sha256"):
                blocked.add(str(a["sha256"]).lower())
    iso_p = audio_library_root / "manifests" / "internal_isolated_hashes.json"
    if iso_p.is_file():
        iso = json.loads(iso_p.read_text(encoding="utf-8"))
        if isinstance(iso, dict):
            for key in ("hashes", "blocked_hashes", "isolated_hashes"):
                vals = iso.get(key)
                if isinstance(vals, list):
                    for item in vals:
                        if isinstance(item, str):
                            blocked.add(item.lower())
                        elif isinstance(item, dict) and item.get("sha256"):
                            blocked.add(str(item["sha256"]).lower())
            for k, v in iso.items():
                if isinstance(k, str) and len(k) == 64 and all(c in "0123456789abcdefABCDEF" for c in k):
                    blocked.add(k.lower())
                elif isinstance(v, list):
                    for item in v:
                        if isinstance(item, dict) and item.get("sha256"):
                            blocked.add(str(item["sha256"]).lower())
    return blocked


def _resolve_approved_library_asset(asset_id: str, audio_library_root: Path) -> tuple[Path, dict[str, Any]]:
    """Verify `asset_id` is explicitly `approved` in `asset_registry.json`."""
    reg_p = audio_library_root / "manifests" / "asset_registry.json"
    if not reg_p.is_file():
        raise AudioProvenanceError(
            f"External audio library registry missing: {reg_p}. "
            "Use procedural local synthesis or initialize approved audio library."
        )
    reg = json.loads(reg_p.read_text(encoding="utf-8"))
    for la in reg.get("legacy_assets") or []:
        if la.get("asset_id") == asset_id:
            raise AudioProvenanceError(
                f"BLOCKED_LEGACY_ASSET: '{asset_id}' is in legacy blocked registry "
                f"(status={la.get('status')!r}, source={la.get('source')!r})."
            )
    found = next((a for a in (reg.get("assets") or []) if a.get("asset_id") == asset_id), None)
    if found is None:
        raise AudioProvenanceError(
            f"UNKNOWN_LIBRARY_ASSET: '{asset_id}' not found in {reg_p}."
        )
    status = str(found.get("status") or "")
    if status != "approved":
        raise AudioProvenanceError(
            f"LICENSE_GATE_REJECTED: External asset '{asset_id}' has status='{status}' "
            "(ONLY 'approved' assets may be used in production mixes)."
        )
    rel = found.get("approved_path") or found.get("storage_path") or found.get("file_path")
    if not rel:
        raise AudioProvenanceError(f"Approved asset '{asset_id}' missing file path in registry.")
    fp = Path(rel)
    if not fp.is_absolute():
        fp = (audio_library_root / fp).resolve()
    if not fp.is_file():
        raise AudioProvenanceError(f"Approved asset file missing on disk: {fp}")
    expected_sha = str(found.get("sha256") or "").lower()
    actual_sha = sha256_file(fp).lower()
    if expected_sha and actual_sha != expected_sha:
        raise AudioProvenanceError(
            f"SHA-256 mismatch for approved asset '{asset_id}': expected {expected_sha[:12]}, got {actual_sha[:12]}"
        )
    return fp, found


def _guard_file_path_not_legacy(file_path: Path, blocked_hashes: set[str]) -> None:
    norm = str(file_path.resolve()).replace("\\", "/").lower()
    forbidden_segments = (
        "/legacy-quarantine/",
        "/pending-review/",
        "/rejected/",
        "/inbox/",
        "/public/audio-library/",
    )
    for seg in forbidden_segments:
        if seg in norm:
            raise AudioProvenanceError(
                f"FORBIDDEN_AUDIO_PATH: Refusing to mix file from restricted directory '{seg}': {file_path}"
            )
    if file_path.is_file():
        h = sha256_file(file_path).lower()
        if h in blocked_hashes:
            raise AudioProvenanceError(
                f"BLOCKED_AUDIO_HASH: File '{file_path}' matches a blocked/quarantined/legacy SHA-256 hash ({h[:12]}...)."
            )


def validate_audio_cue_sheet(
    cue_sheet: Mapping[str, Any],
    *,
    max_duration_s: float = 90.0,
) -> list[str]:
    """Validate structure, timestamps, presets, and provenance fields of `audio_cue_sheet.json`."""
    errors: list[str] = []
    if not isinstance(cue_sheet, Mapping):
        return ["audio_cue_sheet must be a JSON object"]

    dur = cue_sheet.get("duration_seconds")
    if not isinstance(dur, (int, float)) or dur <= 0:
        errors.append(f"duration_seconds must be positive number, got {dur!r}")
    elif float(dur) > max_duration_s:
        errors.append(f"duration_seconds ({dur}) exceeds {max_duration_s}s maximum")

    dur_f = float(dur) if isinstance(dur, (int, float)) and dur > 0 else max_duration_s

    for section in ("continuous_beds", "bgm_cues", "ambience_cues"):
        items = cue_sheet.get(section) or []
        if not isinstance(items, list):
            errors.append(f"'{section}' must be a list")
            continue
        for idx, bed in enumerate(items):
            if not isinstance(bed, Mapping):
                errors.append(f"{section}[{idx}] must be an object")
                continue
            preset = bed.get("preset")
            if preset and str(preset) not in PROCEDURAL_PRESETS:
                errors.append(f"{section}[{idx}] unknown procedural preset '{preset}'")
            if not (bed.get("file") or bed.get("asset_id") or preset):
                errors.append(f"{section}[{idx}] requires at least one of 'file', 'asset_id', or 'preset'")
            rel_db = bed.get("relative_under_voice_db")
            if rel_db is not None and (not isinstance(rel_db, (int, float)) or rel_db > -6.0):
                errors.append(
                    f"{section}[{idx}] relative_under_voice_db={rel_db} is dangerously loud "
                    "(studio Voice B rule: BGM targets -18 to -12 dB under voice; never +3 dB or > -6 dB)"
                )

    for section in ("sfx_cues", "foley_cues"):
        items = cue_sheet.get(section) or []
        if not isinstance(items, list):
            errors.append(f"'{section}' must be a list")
            continue
        for idx, c in enumerate(items):
            if not isinstance(c, Mapping):
                errors.append(f"{section}[{idx}] must be an object")
                continue
            t_sec = c.get("t_sec")
            if not isinstance(t_sec, (int, float)) or t_sec < 0 or float(t_sec) > dur_f:
                errors.append(f"{section}[{idx}] t_sec={t_sec!r} out of range [0, {dur_f}]")
            gain = c.get("gain", 1.0)
            if not isinstance(gain, (int, float)) or gain < 0 or gain > 2.0:
                errors.append(f"{section}[{idx}] invalid gain={gain!r} (expected 0..2.0)")
            preset = c.get("preset")
            if preset and str(preset) not in PROCEDURAL_PRESETS:
                errors.append(f"{section}[{idx}] unknown procedural preset '{preset}'")
            if not (c.get("file") or c.get("asset") or c.get("asset_id") or preset):
                errors.append(f"{section}[{idx}] requires 'file', 'asset', 'asset_id', or 'preset'")

    drops = list(cue_sheet.get("silence_drops") or [])
    legacy_drop = (cue_sheet.get("mix_summary") or {}).get("intentional_silence_drop")
    if isinstance(legacy_drop, Mapping):
        drops.append(legacy_drop)
    for idx, dr in enumerate(drops):
        s0, s1 = dr.get("start_s"), dr.get("end_s")
        if not isinstance(s0, (int, float)) or not isinstance(s1, (int, float)) or s1 <= s0:
            errors.append(f"silence_drops[{idx}] invalid range [{s0}, {s1}]")

    return errors


def _resolve_or_synth_item(
    item: Mapping[str, Any],
    *,
    episode_dir: Path,
    sfx_dir: Path,
    audio_library_root: Path,
    blocked_hashes: set[str],
    default_duration_s: float | None,
    sr: int,
    generated_log: dict[str, Any],
    external_used: list[dict[str, Any]],
) -> tuple[np.ndarray, str, str]:
    """Return `(stereo_buffer, origin_label, resolved_path_str)` for a bed/cue entry."""
    source_mode = str(item.get("source_mode") or "").strip().lower()
    asset_id = item.get("asset_id")

    # Path B: external audio_library asset (strict License Gate)
    if source_mode == "audio_library" or asset_id:
        if not asset_id:
            raise AudioProvenanceError("Cue specified source_mode='audio_library' without 'asset_id'.")
        fp, reg_meta = _resolve_approved_library_asset(str(asset_id), audio_library_root)
        _guard_file_path_not_legacy(fp, blocked_hashes)
        external_used.append(
            {
                "asset_id": str(asset_id),
                "source": reg_meta.get("source"),
                "license_tier": reg_meta.get("license_tier"),
                "sha256": reg_meta.get("sha256"),
                "file": str(fp),
            }
        )
        return read_stereo_wav(fp, target_sr=sr), f"audio_library:{reg_meta.get('source', 'approved')}", str(fp)

    # Path A: local procedural synthesis (existing file or generated on demand)
    rel_file = item.get("file") or (f"audio/sfx_ambience/{item['asset']}" if item.get("asset") else None)
    preset = item.get("preset")
    params = dict(item.get("params") or {})

    if rel_file:
        fp = Path(rel_file)
        if not fp.is_absolute():
            fp = (episode_dir / fp).resolve()
        if fp.is_file():
            _guard_file_path_not_legacy(fp, blocked_hashes)
            return read_stereo_wav(fp, target_sr=sr), str(item.get("origin") or PROVENANCE_PROCEDURAL), str(fp)
        if not preset:
            raise AudioMixError(f"Audio cue file not found and no procedural 'preset' provided: {fp}")
        if default_duration_s is not None and "duration_s" not in params and preset in CONTINUOUS_BED_PRESETS:
            params["duration_s"] = default_duration_s
        stats = synthesize_asset(str(preset), fp, sr=sr, **params)
        generated_log[fp.stem] = stats
        return read_stereo_wav(fp, target_sr=sr), PROVENANCE_PROCEDURAL, str(fp)

    if preset:
        name = str(item.get("id") or item.get("cue_id") or preset).lower().replace("-", "_")
        fp = sfx_dir / f"{name}.wav"
        if default_duration_s is not None and "duration_s" not in params and preset in CONTINUOUS_BED_PRESETS:
            params["duration_s"] = default_duration_s
        stats = synthesize_asset(str(preset), fp, sr=sr, **params)
        generated_log[fp.stem] = stats
        return read_stereo_wav(fp, target_sr=sr), PROVENANCE_PROCEDURAL, str(fp)

    raise AudioMixError("Audio entry must define 'asset_id', 'file'/'asset', or 'preset'.")


def diagnose_bgm_mix(
    *,
    voice_bus: np.ndarray,
    bgm_bus: np.ndarray,
    bgm_pre_duck_bus: np.ndarray | None = None,
    bgm_declared_count: int = 1,
    bgm_routed_count: int = 1,
    duration_s: float = 0.0,
    sr: int = DEFAULT_SR,
    silence_drops: list[Mapping[str, Any]] | None = None,
    quality_gate_cfg: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Diagnose BGM presence, routing, coverage, spectral audibility, and VO-relative level.

    Returns canonical status in:
      `BGM_MISSING`, `BGM_NOT_ROUTED`, `BGM_MUTED`, `BGM_TRUNCATED`,
      `BGM_TOO_QUIET`, `BGM_MASKED_BY_VO`, `BGM_OK`.
    """
    qcfg = quality_gate_cfg or {}
    min_rel_speech_db = float(qcfg.get("min_relative_under_vo_during_speech_db", -19.0))
    max_rel_speech_db = float(qcfg.get("max_relative_under_vo_during_speech_db", -10.0))
    min_mid_pct = float(qcfg.get("min_audible_mid_band_250_4000hz_pct", 10.0))
    min_cov = float(qcfg.get("min_coverage_ratio", 0.85))

    n = len(bgm_bus)
    dur = float(duration_s) if duration_s > 0 else (n / float(sr) if n else 0.0)
    vo_kw = compute_k_weighted_lufs_numpy(voice_bus, sr=sr)
    bgm_kw = compute_k_weighted_lufs_numpy(bgm_bus, sr=sr)
    pre_kw = compute_k_weighted_lufs_numpy(bgm_pre_duck_bus, sr=sr) if bgm_pre_duck_bus is not None else bgm_kw
    spectral = analyze_spectral_bands(bgm_bus, sr=sr)

    bgm_peak = float(np.max(np.abs(bgm_bus))) if n else 0.0
    pre_peak = float(np.max(np.abs(bgm_pre_duck_bus))) if (bgm_pre_duck_bus is not None and len(bgm_pre_duck_bus)) else bgm_peak

    # 100 ms window RMS analysis for speech vs pause & coverage
    win = max(1, int(round(0.1 * sr)))
    n_win = max(1, n // win)
    trim = n_win * win
    vo_mono = 0.5 * (voice_bus[:trim, 0] + voice_bus[:trim, 1]) if trim else np.zeros(1, dtype=np.float32)
    bgm_mono = 0.5 * (bgm_bus[:trim, 0] + bgm_bus[:trim, 1]) if trim else np.zeros(1, dtype=np.float32)
    vo_rms_w = np.sqrt(np.mean(vo_mono.reshape(n_win, win) ** 2, axis=1)) if trim else np.zeros(1, dtype=np.float32)
    bgm_rms_w = np.sqrt(np.mean(bgm_mono.reshape(n_win, win) ** 2, axis=1)) if trim else np.zeros(1, dtype=np.float32)

    speech_mask = vo_rms_w > 0.02
    pause_mask = ~speech_mask
    # Active BGM window relative to track's own 90th-percentile RMS (so uniformly quiet tracks
    # are diagnosed as BGM_TOO_QUIET, while tracks that cut off early are BGM_TRUNCATED!)
    p90_rms = float(np.percentile(bgm_rms_w, 90)) if len(bgm_rms_w) else 0.0
    rel_active_thr = max(1e-6, p90_rms * (10.0 ** (-22.0 / 20.0)))
    bgm_active_mask = bgm_rms_w > rel_active_thr
    # Exclude intentional silence drops from coverage penalty
    drop_mask = np.zeros(n_win, dtype=bool)
    for dr in silence_drops or []:
        i0 = max(0, int(math.floor(float(dr.get("start_s", 0.0)) / 0.1)))
        i1 = min(n_win, int(math.ceil(float(dr.get("end_s", 0.0)) / 0.1)))
        drop_mask[i0:i1] = True
    eval_mask = ~drop_mask
    coverage_ratio = (
        float(np.mean(bgm_active_mask[eval_mask])) if np.any(eval_mask) else float(np.mean(bgm_active_mask))
    )
    active_indices = np.where(bgm_active_mask)[0]
    active_end_s = round(float((active_indices[-1] + 1) * 0.1), 2) if len(active_indices) else 0.0

    speech_vo_db = (
        round(20.0 * math.log10(max(float(np.sqrt(np.mean(vo_rms_w[speech_mask] ** 2))), 1e-9)), 2)
        if np.any(speech_mask)
        else -70.0
    )
    speech_bgm_db = (
        round(20.0 * math.log10(max(float(np.sqrt(np.mean(bgm_rms_w[speech_mask] ** 2))), 1e-9)), 2)
        if np.any(speech_mask)
        else -70.0
    )
    pause_bgm_db = (
        round(20.0 * math.log10(max(float(np.sqrt(np.mean(bgm_rms_w[pause_mask] ** 2))), 1e-9)), 2)
        if np.any(pause_mask)
        else speech_bgm_db
    )
    rel_lufs_db = round(float(bgm_kw["integrated_lufs"]) - float(vo_kw["integrated_lufs"]), 2)
    rel_speech_db = round(speech_bgm_db - speech_vo_db, 2) if np.any(speech_mask) else rel_lufs_db
    rel_pause_db = round(pause_bgm_db - speech_vo_db, 2) if np.any(speech_mask) else rel_lufs_db

    issues: list[str] = []
    if bgm_declared_count <= 0:
        status = "BGM_MISSING"
        issues.append("No BGM bed or music cue declared in audio_cue_sheet.json.")
    elif bgm_routed_count <= 0:
        status = "BGM_NOT_ROUTED"
        issues.append("BGM declared in cue sheet but zero BGM buffers were routed into bgm_bus.")
    elif bgm_peak < 1e-6 or float(bgm_kw["integrated_lufs"]) <= -65.0:
        status = "BGM_MUTED" if pre_peak >= 1e-6 else "BGM_MISSING"
        issues.append(
            f"BGM output is silent (peak={bgm_peak:.6f}, lufs={bgm_kw['integrated_lufs']})."
        )
    elif dur > 3.0 and (coverage_ratio < min_cov or active_end_s < dur - max(2.2, dur * 0.08)):
        status = "BGM_TRUNCATED"
        issues.append(
            f"BGM truncated before end of video (active_end={active_end_s}s / {dur:.2f}s, coverage={coverage_ratio:.2f})."
        )
    else:
        # Check loudness & speech masking & phone-speaker mid-band presence
        too_quiet_overall = rel_lufs_db < min_rel_speech_db
        too_quiet_speech = rel_speech_db < min_rel_speech_db
        masked_only_in_speech = (not too_quiet_overall) and too_quiet_speech and (rel_pause_db >= min_rel_speech_db)
        sub_bass_only = float(spectral["audible_mid_250_4000_pct"]) < min_mid_pct
        too_loud_speech = rel_speech_db > max_rel_speech_db

        if masked_only_in_speech:
            status = "BGM_MASKED_BY_VO"
            issues.append(
                f"BGM masked during speech ({rel_speech_db} dB under VO vs pause {rel_pause_db} dB)."
            )
        elif too_quiet_overall or too_quiet_speech or sub_bass_only:
            status = "BGM_TOO_QUIET"
            if too_quiet_overall or too_quiet_speech:
                issues.append(
                    f"BGM too quiet (rel_lufs={rel_lufs_db} dB, rel_speech={rel_speech_db} dB; target -18 to -12 dB under VO)."
                )
            if sub_bass_only:
                issues.append(
                    f"BGM lacks phone-audible mid-range presence (250–4000 Hz share={spectral['audible_mid_250_4000_pct']}% < {min_mid_pct}%)."
                )
        else:
            status = "BGM_OK"
            if too_loud_speech:
                issues.append(
                    f"Warning: BGM during speech ({rel_speech_db} dB under VO) exceeds recommended ceiling ({max_rel_speech_db} dB)."
                )

    return {
        "status": status,
        "passed": status == "BGM_OK" and not any("exceeds recommended ceiling" in i for i in issues),
        "bgm_declared_count": int(bgm_declared_count),
        "bgm_routed_count": int(bgm_routed_count),
        "vo_k_weighted_lufs": vo_kw["integrated_lufs"],
        "bgm_k_weighted_lufs": bgm_kw["integrated_lufs"],
        "bgm_pre_duck_lufs": pre_kw["integrated_lufs"],
        "bgm_relative_under_vo_lufs_db": rel_lufs_db,
        "speech_vo_rms_dbfs": speech_vo_db,
        "speech_bgm_rms_dbfs": speech_bgm_db,
        "bgm_relative_during_speech_db": rel_speech_db,
        "pause_bgm_rms_dbfs": pause_bgm_db,
        "bgm_relative_during_pause_db": rel_pause_db,
        "bgm_coverage_ratio": round(coverage_ratio, 3),
        "bgm_active_end_s": active_end_s,
        "spectral_bands": spectral,
        "issues": issues,
        "manual_audio_review_required": True,
    }


def mix_episode_audio(
    *,
    episode_dir: str | Path,
    cue_sheet_path: str | Path,
    narration_raw_path: str | Path,
    output_mix_path: str | Path,
    narration_master_path: str | Path | None = None,
    bed_output_path: str | Path | None = None,
    public_copy_path: str | Path | None = None,
    export_stems_dir: str | Path | None = None,
    mixing_config_path: str | Path = DEFAULT_MIXING_CONFIG,
    audio_library_root: str | Path = DEFAULT_AUDIO_LIBRARY_ROOT,
    report_output_path: str | Path | None = None,
    use_ffmpeg: bool = True,
) -> dict[str, Any]:
    """Mix an episode's narration + beds + foley + SFX according to cue sheet & mixing config."""
    ep_dir = Path(episode_dir).resolve()
    raw_p = Path(narration_raw_path).resolve()
    out_mix = Path(output_mix_path).resolve()
    cs_p = Path(cue_sheet_path).resolve()
    lib_root = Path(audio_library_root).resolve()

    if not raw_p.is_file():
        raise AudioMixError(f"Missing immutable narration_raw.wav: {raw_p}")
    if not cs_p.is_file():
        raise AudioMixError(f"Missing audio_cue_sheet.json: {cs_p}")

    cue_sheet = json.loads(cs_p.read_text(encoding="utf-8"))
    errs = validate_audio_cue_sheet(cue_sheet)
    if errs:
        raise AudioMixError(f"Invalid audio_cue_sheet.json: {'; '.join(errs[:4])}")

    mcfg = load_mixing_config(mixing_config_path)
    sr = int((mcfg.get("output_format") or {}).get("sample_rate_hz") or DEFAULT_SR)
    layers = mcfg.get("layer_defaults") or {}
    voice_cfg = layers.get("voice") or {}
    bgm_cfg = layers.get("bgm") or {}
    amb_cfg = layers.get("ambience") or {}
    sfx_cfg = layers.get("sfx") or {}
    sil_cfg = layers.get("silence") or {}
    limiter_cfg = mcfg.get("limiter") or {}

    dur_s = float(cue_sheet["duration_seconds"])
    n_total = max(1, int(round(dur_s * sr)))
    sfx_dir = ep_dir / "audio" / "sfx_ambience"
    sfx_dir.mkdir(parents=True, exist_ok=True)
    master_p = Path(narration_master_path).resolve() if narration_master_path else (ep_dir / "audio" / "narration_master.wav")
    bed_p = Path(bed_output_path).resolve() if bed_output_path else (sfx_dir / "audio_bed.wav")

    blocked_hashes = _load_blocked_hashes(lib_root)

    # 1. Measure raw narration LUFS separately from master (fixes EP001 label audit P2-4!)
    raw_lufs_stats = measure_lufs(raw_p, use_ffmpeg=use_ffmpeg)

    # 2. Non-destructive resample -> 48 kHz stereo + gentle HPF (ZERO time-stretch/pitch-shift!)
    voice_hpf = float(voice_cfg.get("highpass_hz") or 65.0)
    raw_sha_verified, master_sha = resample_narration_immutable(
        raw_p,
        master_p,
        sample_rate_hz=sr,
        highpass_hz=voice_hpf,
        use_ffmpeg=use_ffmpeg,
    )
    narr_buf = read_stereo_wav(master_p, target_sr=sr)
    if len(narr_buf) > n_total:
        # Never truncate spoken narration; extend buffer if still <= 90 s
        actual_dur_s = round(len(narr_buf) / float(sr), 3)
        if actual_dur_s > 90.0:
            raise AudioMixError(
                f"Narration duration ({actual_dur_s}s) exceeds 90.0s Shorts maximum; revise script (never time-stretch)."
            )
        dur_s = actual_dur_s
        n_total = len(narr_buf)

    voice = np.zeros((n_total, 2), dtype=np.float32)
    voice[: len(narr_buf)] = narr_buf

    master_lufs_stats = measure_lufs(master_p, use_ffmpeg=use_ffmpeg)
    loud_cfg = mcfg.get("loudness_guidance") or {}
    ref_range = loud_cfg.get("style_blueprint_reference_range_lufs") or [-16.0, -14.0]
    cfg_vo_target = float(loud_cfg.get("narration_target_lufs") or ref_range[0])
    default_target_voice = float((cue_sheet.get("mix_summary") or {}).get("narration_target_lufs") or cfg_vo_target)
    voice_gain_db = min(6.0, max(-6.0, default_target_voice - float(master_lufs_stats["integrated_lufs"])))
    voice_scaled = voice * float(10.0 ** (voice_gain_db / 20.0))

    # 3. Compute speech-follower sidechain ducking envelope from audio_mixing_config.json
    duck_cfg = bgm_cfg.get("sidechain_ducking") or {}
    duck_enabled = bool(duck_cfg.get("enabled", True))
    ratio = float(duck_cfg.get("ratio") or 2.2)
    default_max_dip = float(duck_cfg.get("max_dip_db", -min(4.5, max(2.0, ratio * 1.25))))
    default_pause_lift = float(duck_cfg.get("pause_lift_db", 0.0))
    custom_duck = (cue_sheet.get("mix_summary") or {}).get("drone_sidechain_ducking") or {}
    duck_env = (
        compute_sidechain_duck(
            voice_scaled,
            attack_ms=float(custom_duck.get("attack_ms", duck_cfg.get("attack_ms", 45.0))),
            release_ms=float(custom_duck.get("release_ms", duck_cfg.get("release_ms", 420.0))),
            threshold_linear=float(duck_cfg.get("threshold_linear", 0.032)),
            max_dip_db=float(custom_duck.get("max_dip_db", default_max_dip)),
            pause_lift_db=float(custom_duck.get("pause_lift_db", default_pause_lift)),
            sr=sr,
        )[:, None]
        if duck_enabled
        else np.ones((n_total, 1), dtype=np.float32)
    )

    # 4. Collect intentional silence drops (smooth ramps >= min_ramp_ms; never mutes active voice!)
    min_ramp_ms = float(sil_cfg.get("min_ramp_ms", 50.0))
    silence_drops = list(cue_sheet.get("silence_drops") or [])
    legacy_drop = (cue_sheet.get("mix_summary") or {}).get("intentional_silence_drop")
    if isinstance(legacy_drop, Mapping) and not silence_drops:
        silence_drops.append(legacy_drop)

    bgm_drop_env = np.ones(n_total, dtype=np.float32)
    amb_drop_env = np.ones(n_total, dtype=np.float32)
    for dr in silence_drops:
        env = apply_silence_drop(
            n_total,
            float(dr["start_s"]),
            float(dr["end_s"]),
            ramp_out_ms=float(dr.get("ramp_out_ms", sil_cfg.get("recommended_ramp_out_ms", 120.0))),
            ramp_in_ms=float(dr.get("ramp_in_ms", sil_cfg.get("recommended_ramp_in_ms", 180.0))),
            depth=float(dr.get("depth", 0.96)),
            min_ramp_ms=min_ramp_ms,
            sr=sr,
        )
        bgm_drop_env *= env
        amb_drop_env *= apply_silence_drop(
            n_total,
            float(dr["start_s"]),
            float(dr["end_s"]),
            ramp_out_ms=float(dr.get("ramp_out_ms", 120.0)),
            ramp_in_ms=float(dr.get("ramp_in_ms", 180.0)),
            depth=float(dr.get("ambience_depth", 0.85)),
            min_ramp_ms=min_ramp_ms,
            sr=sr,
        )

    # 5. Synthesize/load & process continuous beds (BGM & ambience)
    generated_log: dict[str, Any] = {}
    external_used: list[dict[str, Any]] = []
    warnings: list[str] = []

    bgm_bus = np.zeros((n_total, 2), dtype=np.float32)
    amb_bus = np.zeros((n_total, 2), dtype=np.float32)
    bgm_rel_range = bgm_cfg.get("starting_relative_range_under_voice_db") or [-18.0, -12.0]
    default_bgm_rel_db = float(
        bgm_cfg.get("default_relative_under_voice_db", 0.5 * (float(bgm_rel_range[0]) + float(bgm_rel_range[1])))
    )
    default_amb_rel_db = float(amb_cfg.get("default_relative_under_voice_db", -24.5))
    bgm_def_fi = float(bgm_cfg.get("default_fade_in_s", 0.45))
    bgm_def_fo = float(bgm_cfg.get("default_fade_out_s", 1.2))
    cal_method = str(bgm_cfg.get("calibration_method") or "k_weighted_lufs").lower()

    pocket = bgm_cfg.get("vocal_pocket_eq") or {}

    all_beds: list[tuple[str, Mapping[str, Any]]] = []
    for b in cue_sheet.get("continuous_beds") or []:
        role = str(b.get("role") or "ambience").lower()
        is_bgm_role = any(tok in role for tok in ("bgm", "drone", "music", "score", "underscore"))
        all_beds.append(("bgm" if is_bgm_role else "ambience", b))
    for b in cue_sheet.get("bgm_cues") or []:
        all_beds.append(("bgm", b))
    for b in cue_sheet.get("ambience_cues") or []:
        all_beds.append(("ambience", b))

    bgm_declared_count = sum(1 for kind, _ in all_beds if kind == "bgm")
    bgm_routed_count = 0

    for kind, bed in all_beds:
        buf, _origin, _rpath = _resolve_or_synth_item(
            bed,
            episode_dir=ep_dir,
            sfx_dir=sfx_dir,
            audio_library_root=lib_root,
            blocked_hashes=blocked_hashes,
            default_duration_s=dur_s,
            sr=sr,
            generated_log=generated_log,
            external_used=external_used,
        )
        # Fit/loop bed across requested window [start_s, end_s] (default [0, dur_s])
        start_s = float(bed.get("start_s", 0.0))
        end_s = float(bed.get("end_s", dur_s))
        span_n = max(1, min(n_total, int(round((end_s - start_s) * sr))))
        if len(buf) < span_n and bed.get("loop", True):
            reps = int(math.ceil(span_n / float(max(1, len(buf)))))
            buf = np.tile(buf, (reps, 1))[:span_n]
        else:
            buf = buf[:span_n]

        # Apply EQ/filters from audio_mixing_config.json
        if kind == "bgm":
            buf = fft_bandpass(buf, bgm_cfg.get("highpass_hz", 50.0), bgm_cfg.get("lowpass_hz", 11000.0), sr=sr, order=1.6)
            if pocket.get("enabled", True):
                buf = apply_peaking_eq_fft(
                    buf,
                    float(pocket.get("low_mid_cut_hz", 260.0)),
                    float(pocket.get("low_mid_q", 1.3)),
                    float(pocket.get("low_mid_gain_db", -1.5)),
                    sr=sr,
                )
                buf = apply_peaking_eq_fft(
                    buf,
                    float(pocket.get("presence_cut_hz", 2600.0)),
                    float(pocket.get("presence_q", 1.5)),
                    float(pocket.get("presence_gain_db", -1.5)),
                    sr=sr,
                )
        else:
            buf = fft_bandpass(buf, amb_cfg.get("highpass_hz", 90.0), amb_cfg.get("lowpass_hz", 7500.0), sr=sr, order=1.5)

        # Level calibration relative to narration target LUFS (using ITU-R BS.1770 K-weighted LUFS!)
        if cal_method == "k_weighted_lufs":
            buf_lufs = float(compute_k_weighted_lufs_numpy(buf, sr=sr)["integrated_lufs"])
        else:
            buf_lufs = float(estimate_lufs_numpy(buf)["integrated_lufs"])
        rel_db = float(bed.get("relative_under_voice_db", default_bgm_rel_db if kind == "bgm" else default_amb_rel_db))
        gain_lin = 10.0 ** (((default_target_voice + rel_db) - buf_lufs) / 20.0)
        gain_lin = min(8.0, max(0.0, gain_lin))
        buf = buf * float(gain_lin)

        # Optional per-bed volume automation & natural fade in/out
        if bed.get("volume_automation"):
            buf *= apply_volume_automation(len(buf), bed["volume_automation"], sr=sr)[:, None]
        fi = float(bed.get("fade_in_s", bgm_def_fi if kind == "bgm" else 0.0))
        fo = float(bed.get("fade_out_s", bgm_def_fo if kind == "bgm" else 0.0))
        if fi > 0 or fo > 0:
            buf = apply_fade_in_out(buf, min(fi, (len(buf) / float(sr)) * 0.2), min(fo, (len(buf) / float(sr)) * 0.25), sr=sr)

        if kind == "bgm":
            bgm_routed_count += 1
        target_bus = bgm_bus if kind == "bgm" else amb_bus
        mix_at(target_bus, buf, start_s, gain=1.0, pan=float(bed.get("pan", 0.0)), sr=sr)

    # Apply top-level bus volume automation, sidechain ducking & silence drops
    for auto in cue_sheet.get("volume_automation") or []:
        bus_name = str(auto.get("bus") or "bgm").lower()
        pts = auto.get("points") or []
        env = apply_volume_automation(n_total, pts, sr=sr)[:, None]
        if bus_name == "bgm":
            bgm_bus *= env
        elif bus_name == "ambience":
            amb_bus *= env

    bgm_pre_duck = bgm_bus.copy()
    bgm_bus *= duck_env * bgm_drop_env[:, None]
    amb_bus *= amb_drop_env[:, None]

    # 6. Place spot SFX & foley cues with micro-fade & simultaneous-cue audit
    sfx_bus = np.zeros((n_total, 2), dtype=np.float32)
    default_micro_fade_ms = float(sfx_cfg.get("default_micro_fade_ms", 40.0))
    max_simul = int(sfx_cfg.get("max_simultaneous_spot_sfx", 2))
    spot_events: list[tuple[float, int]] = []
    resolved_cues: list[dict[str, Any]] = []

    for section in ("sfx_cues", "foley_cues"):
        for c in cue_sheet.get(section) or []:
            buf, origin, rpath = _resolve_or_synth_item(
                c,
                episode_dir=ep_dir,
                sfx_dir=sfx_dir,
                audio_library_root=lib_root,
                blocked_hashes=blocked_hashes,
                default_duration_s=None,
                sr=sr,
                generated_log=generated_log,
                external_used=external_used,
            )
            mf_ms = float(c.get("micro_fade_ms", default_micro_fade_ms))
            if mf_ms > 0:
                buf = apply_micro_fade(buf, fade_ms=mf_ms, sr=sr)
            t_sec = float(c["t_sec"])
            gain = float(c.get("gain", 0.22))
            pan = float(c.get("pan", 0.0))
            mix_at(sfx_bus, buf, t_sec, gain=gain, pan=pan, sr=sr)
            spot_len = len(buf) / float(sr)
            spot_events.append((t_sec, 1))
            spot_events.append((t_sec + min(spot_len, 1.5), -1))
            resolved_cues.append(
                {
                    "cue_id": c.get("cue_id") or c.get("id") or "SFX",
                    "section": section,
                    "t_sec": t_sec,
                    "frame_at_30fps": int(math.floor(t_sec * 30.0 + 0.5)),
                    "gain": gain,
                    "pan": pan,
                    "origin": origin,
                    "resolved_file": rpath.replace("\\", "/"),
                }
            )

    spot_events.sort()
    cur_sim = 0
    peak_sim = 0
    for _t, delta in spot_events:
        cur_sim += delta
        peak_sim = max(peak_sim, cur_sim)
    if peak_sim > max_simul:
        warnings.append(
            f"Peak simultaneous spot SFX/foley ({peak_sim}) exceeds audio_mixing_config limit ({max_simul})."
        )

    bed_total = bgm_bus + amb_bus + sfx_bus
    bed_total = apply_fade_in_out(
        bed_total,
        float(cue_sheet.get("fade_in_s", 0.05)),
        float(cue_sheet.get("fade_out_s", 0.25)),
        sr=sr,
    )
    write_stereo_wav(bed_p, bed_total, sr=sr)

    # 7. Sum voice + bed and apply true-peak ceiling limiter
    raw_sum = voice_scaled + bed_total
    ceiling_dbtp = float(
        (cue_sheet.get("mix_summary") or {}).get("limiter_ceiling_dbtp")
        or (float(limiter_cfg.get("true_peak_ceiling_dbtp", -1.0)) - 0.3)
    )
    limit_lin = 10.0 ** (ceiling_dbtp / 20.0)
    out_mix.parent.mkdir(parents=True, exist_ok=True)

    if use_ffmpeg:
        tmp_sum = out_mix.with_name(f"._tmp_{out_mix.stem}_sum.wav")
        pre_peak = float(np.max(np.abs(raw_sum))) if len(raw_sum) else 0.0
        headroom_scale = 0.92 / pre_peak if pre_peak > 0.92 else 1.0
        write_stereo_wav(tmp_sum, raw_sum * headroom_scale, sr=sr)
        makeup_db = -20.0 * math.log10(headroom_scale) if headroom_scale < 1.0 else 0.0
        try:
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(tmp_sum),
                    "-af",
                    f"volume={makeup_db:.3f}dB,alimiter=limit={limit_lin:.5f}:attack=5:release=60:level=false",
                    "-c:a",
                    "pcm_s16le",
                    str(out_mix),
                ],
                check=True,
            )
        finally:
            tmp_sum.unlink(missing_ok=True)
    else:
        pk = float(np.max(np.abs(raw_sum))) if len(raw_sum) else 0.0
        limited = raw_sum * (limit_lin / pk) if pk > limit_lin else raw_sum
        write_stereo_wav(out_mix, limited, sr=sr)

    if public_copy_path is not None:
        pub_p = Path(public_copy_path).resolve()
        pub_p.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(out_mix, pub_p)

    # 8. Measure final mix & separate stems + verify true peak, clipping & BGM diagnosis
    exported_stems: dict[str, str] = {}
    if export_stems_dir is not None:
        sdir = Path(export_stems_dir).resolve()
        sdir.mkdir(parents=True, exist_ok=True)
        for sname, sbuf in (
            ("vo_stem", voice_scaled),
            ("bgm_stem", bgm_bus),
            ("ambience_stem", amb_bus),
            ("sfx_stem", sfx_bus),
        ):
            sp = sdir / f"{sname}.wav"
            write_stereo_wav(sp, sbuf, sr=sr)
            exported_stems[sname] = str(sp).replace("\\", "/")

    vo_stem_stats = (
        measure_lufs(exported_stems["vo_stem"], use_ffmpeg=use_ffmpeg)
        if "vo_stem" in exported_stems
        else compute_k_weighted_lufs_numpy(voice_scaled, sr=sr)
    )
    bgm_stem_stats = (
        measure_lufs(exported_stems["bgm_stem"], use_ffmpeg=use_ffmpeg)
        if "bgm_stem" in exported_stems
        else compute_k_weighted_lufs_numpy(bgm_bus, sr=sr)
    )
    amb_stem_stats = (
        measure_lufs(exported_stems["ambience_stem"], use_ffmpeg=use_ffmpeg)
        if "ambience_stem" in exported_stems
        else compute_k_weighted_lufs_numpy(amb_bus, sr=sr)
    )
    sfx_stem_stats = (
        measure_lufs(exported_stems["sfx_stem"], use_ffmpeg=use_ffmpeg)
        if "sfx_stem" in exported_stems
        else compute_k_weighted_lufs_numpy(sfx_bus, sr=sr)
    )
    bgm_diag = diagnose_bgm_mix(
        voice_bus=voice_scaled,
        bgm_bus=bgm_bus,
        bgm_pre_duck_bus=bgm_pre_duck,
        bgm_declared_count=bgm_declared_count,
        bgm_routed_count=bgm_routed_count,
        duration_s=dur_s,
        sr=sr,
        silence_drops=silence_drops,
        quality_gate_cfg=bgm_cfg.get("quality_gate") or {},
    )
    if bgm_diag["status"] != "BGM_OK":
        warnings.append(f"BGM diagnosis {bgm_diag['status']}: {'; '.join(bgm_diag['issues'])}")

    bed_stats = measure_lufs(bed_p, use_ffmpeg=use_ffmpeg)
    final_stats = measure_lufs(out_mix, use_ffmpeg=use_ffmpeg)
    ceiling_hard = float(limiter_cfg.get("true_peak_ceiling_dbtp", -1.0))
    peak_ok = float(final_stats["true_peak_dbtp"]) <= ceiling_hard + 0.15
    if not peak_ok:
        warnings.append(
            f"Final true peak {final_stats['true_peak_dbtp']} dBTP exceeds ceiling {ceiling_hard} dBTP."
        )

    report: dict[str, Any] = {
        "schema_version": "2.1.0",
        "content_id": str(cue_sheet.get("content_id") or ep_dir.name),
        "duration_seconds": round(dur_s, 3),
        "sample_rate_hz": sr,
        "channels": 2,
        "mixing_config_used": str(Path(mixing_config_path).resolve()).replace("\\", "/"),
        "narration_raw_immutable_path": str(raw_p).replace("\\", "/"),
        "narration_raw_sha256": raw_sha_verified,
        "narration_master_path": str(master_p).replace("\\", "/"),
        "narration_master_sha256": master_sha,
        "narration_speed_or_pitch_modified": False,
        "bed_wav_path": str(bed_p).replace("\\", "/"),
        "final_mix_path": str(out_mix).replace("\\", "/"),
        "final_mix_sha256": sha256_file(out_mix),
        "public_copy_path": str(Path(public_copy_path).resolve()).replace("\\", "/") if public_copy_path else None,
        "exported_stems": exported_stems,
        "mix_summary": {
            # Explicitly separated (fixes audit P2-4!)
            "narration_raw_lufs": raw_lufs_stats["integrated_lufs"],
            "narration_master_lufs": master_lufs_stats["integrated_lufs"],
            "narration_gain_applied_db": round(voice_gain_db, 2),
            "narration_target_lufs": default_target_voice,
            "vo_stem_lufs": vo_stem_stats["integrated_lufs"],
            "bgm_stem_lufs": bgm_stem_stats["integrated_lufs"],
            "ambience_stem_lufs": amb_stem_stats["integrated_lufs"],
            "sfx_stem_lufs": sfx_stem_stats["integrated_lufs"],
            "combined_bed_lufs": bed_stats["integrated_lufs"],
            "final_mix_lufs": final_stats["integrated_lufs"],
            "final_mix_lra_lu": final_stats.get("lra_lu", 0.0),
            "final_mix_true_peak_dbtp": final_stats["true_peak_dbtp"],
            "limiter_ceiling_dbtp": ceiling_dbtp,
            "true_peak_within_ceiling": peak_ok,
            "measurement_method": final_stats.get("method"),
            "sidechain_ducking_enabled": duck_enabled,
            "peak_simultaneous_spot_sfx": peak_sim,
            "silence_drop_count": len(silence_drops),
            "bgm_diagnosis_status": bgm_diag["status"],
            "bgm_relative_during_speech_db": bgm_diag["bgm_relative_during_speech_db"],
            "bgm_relative_during_pause_db": bgm_diag["bgm_relative_during_pause_db"],
        },
        "stem_measurements": {
            "vo": vo_stem_stats,
            "bgm": bgm_stem_stats,
            "ambience": amb_stem_stats,
            "sfx": sfx_stem_stats,
            "combined_bed": bed_stats,
            "final_mix": final_stats,
        },
        "bgm_diagnosis": bgm_diag,
        "provenance": {
            "procedural_local_assets_generated": len(generated_log),
            "external_approved_assets_used": len(external_used),
            "external_assets": external_used,
            "legacy_quarantine_used": False,
            "requires_third_party_attribution": any(
                str(e.get("source", "")).lower() == "zapsplat" and str(e.get("license_tier", "")).lower() == "basic"
                for e in external_used
            ),
        },
        "resolved_cues": resolved_cues,
        "generated_assets": generated_log,
        "warnings": warnings,
    }

    if report_output_path is not None:
        rp = Path(report_output_path)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return report
