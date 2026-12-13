"""Project Attribution Generator (Phase 3E — Phase J).

Generates credits strictly from a project's ACTUAL `audio_usage_manifest.json`
(never dumps unused library assets!):
- `audio_credits.md`
- `youtube_description_audio_credits.txt`
- `audio_usage_manifest.json` (verified & enriched snapshot)

Source attribution rules:
- Sonniss GDC: not required if applicable download-date license version does not require it.
- BigSoundBank CC0: not required; optional voluntary credit toggle.
- ZapSplat Basic: MANDATORY ZapSplat credit (cannot be omitted!).
- ZapSplat Premium: omits mandatory credit ONLY when valid saved Premium proof exists on disk
  AND `premium_attribution_free_confirmed` is True; otherwise safely retains mandatory credit.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .models import (
    AUDIO_DIRECTION_NAME,
    DEFAULT_NARRATOR_VOICE,
    ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT,
    AssetNotApprovedError,
    AudioLibraryError,
    atomic_write_json,
    is_valid_iso_date,
    read_json,
    utc_now_iso,
)
from .registry import AudioLibraryManager


class AttributionError(AudioLibraryError):
    """Raised when attribution verification fails or mandatory credits would be lost."""


@dataclass(frozen=True)
class AttributionResult:
    project_id: str
    credits_md_path: Path
    youtube_txt_path: Path
    usage_manifest_path: Path
    used_asset_ids: list[str]
    mandatory_credit_lines: list[str]
    voluntary_credit_lines: list[str]


def _has_verified_zapsplat_premium_proof(asset: dict[str, Any], manager: AudioLibraryManager) -> bool:
    spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
    if str(spec.get("license_tier") or "basic").strip().lower() != "premium":
        return False
    if spec.get("premium_attribution_free_confirmed") is not True:
        return False
    dl = asset.get("download_date")
    p_start = spec.get("premium_period_start")
    p_end = spec.get("premium_period_end")
    if not is_valid_iso_date(dl) or not is_valid_iso_date(p_start):
        return False
    if str(dl).strip() < str(p_start).strip():
        return False
    if p_end is not None and str(p_end).strip():
        if not is_valid_iso_date(p_end) or str(dl).strip() > str(p_end).strip():
            return False
    proofs = spec.get("premium_subscription_evidence_paths") or []
    if not proofs:
        return False
    for raw in proofs:
        p = manager._resolve_stored_path(str(raw))
        if p.is_file() and p.stat().st_size > 0:
            return True
    return False


def _has_verified_zapsplat_cc0_proof(asset: dict[str, Any], manager: AudioLibraryManager) -> bool:
    spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}
    if str(spec.get("license_tier") or "basic").strip().lower() != "cc0":
        return False
    if spec.get("zapsplat_cc0_verified") is not True:
        return False
    if "cc0" not in str(asset.get("license_name") or "").lower():
        return False
    evs = asset.get("license_evidence_paths") or []
    return any(
        (manager._resolve_stored_path(str(raw)).is_file() and manager._resolve_stored_path(str(raw)).stat().st_size > 0)
        for raw in evs
    )


def _resolve_asset_credit(
    asset: dict[str, Any],
    manager: AudioLibraryManager,
) -> tuple[bool, str, str]:
    """Return `(is_mandatory, credit_line, basis_note)` for one approved asset."""
    src = str(asset.get("source_platform") or "")
    spec = asset.get("source_specific") if isinstance(asset.get("source_specific"), dict) else {}

    if src == "ZapSplat":
        tier = str(spec.get("license_tier") or "basic").strip().lower()
        if tier == "cc0" and asset.get("attribution_required") is False:
            if _has_verified_zapsplat_cc0_proof(asset, manager):
                return (
                    False,
                    "",
                    "ZapSplat specific CC0 1.0 Universal asset (verified per-asset proof; attribution not mandatory).",
                )
            fallback = asset.get("attribution_text") or ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT
            return (
                True,
                fallback,
                "ZapSplat (CC0 proof incomplete -> fail-safe Standard Basic mandatory attribution retained).",
            )
        if tier == "premium" and asset.get("attribution_required") is False:
            if _has_verified_zapsplat_premium_proof(asset, manager):
                return (
                    False,
                    "",
                    "ZapSplat Premium (verified active subscription covering download_date; perpetual attribution-free right).",
                )
            fallback = asset.get("attribution_text") or ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT
            return (
                True,
                fallback,
                "ZapSplat (Premium proof/date coverage missing or unverified -> fail-safe mandatory attribution retained).",
            )
        line = str(asset.get("attribution_text") or "").strip()
        if not line or "zapsplat" not in line.lower():
            line = ZAPSPLAT_DEFAULT_ATTRIBUTION_TEXT
        return (
            True,
            line,
            "ZapSplat Basic / Standard License (attribution MANDATORY).",
        )

    if src == "BigSoundBank":
        creator = str(asset.get("creator") or "BigSoundBank").strip()
        vol = str(asset.get("attribution_text") or "").strip()
        if not vol:
            if creator and creator.lower() != "unknown":
                vol = f"Additional sounds: {creator} - BigSoundBank.com (https://bigsoundbank.com/)"
            else:
                vol = "Additional sounds from BigSoundBank.com (https://bigsoundbank.com/)"
        if asset.get("attribution_required") is True:
            return True, vol, "BigSoundBank (explicit attribution_required=true)."
        return False, vol, "BigSoundBank CC0 1.0 ('Free and Royalty Free' — attribution not mandatory; voluntary credit optional)."

    if src == "Sonniss":
        ver = asset.get("license_version") or "unspecified"
        dl = asset.get("download_date") or "unspecified"
        if asset.get("attribution_required") is True:
            line = str(asset.get("attribution_text") or "").strip() or f"Sound effects from Sonniss GDC Game Audio Bundle ({ver})"
            return True, line, f"Sonniss GDC Bundle license {ver} (download {dl}; attribution marked required)."
        return (
            False,
            "",
            f"Sonniss GDC Bundle license {ver} (download {dl}; attribution not required per recorded license version; AI training prohibited).",
        )

    raise AttributionError(f"Unsupported source_platform {src!r} on asset {asset.get('asset_id')}.")


def generate_project_attribution(
    manager: AudioLibraryManager,
    *,
    usage_manifest_path: Path | str,
    output_dir: Path | str | None = None,
    include_voluntary_cc0: bool = False,
) -> AttributionResult:
    """Build `audio_credits.md`, `youtube_description_audio_credits.txt`, and verified `audio_usage_manifest.json`."""
    in_path = Path(usage_manifest_path).resolve()
    if not in_path.exists():
        raise AttributionError(f"Project usage manifest not found: {in_path}")

    manifest = read_json(in_path)
    project_id = str(manifest.get("project_id") or "").strip()
    if not project_id:
        raise AttributionError(f"Missing `project_id` in {in_path}")

    usages = manifest.get("usages")
    if not isinstance(usages, list):
        raise AttributionError(f"`usages` must be a list in {in_path}")

    out_root = Path(output_dir).resolve() if output_dir is not None else in_path.parent
    out_root.mkdir(parents=True, exist_ok=True)

    # Group ACTUAL usages by unique asset_id (preserve order of first use)
    grouped: dict[str, list[dict[str, Any]]] = {}
    for u in usages:
        aid = str(u.get("asset_id") or "").strip()
        if not aid or aid == "NARRATION_SOURCE":
            continue
        grouped.setdefault(aid, []).append(u)

    verified_assets: list[dict[str, Any]] = []
    mandatory_lines: list[str] = []
    voluntary_lines: list[str] = []
    mandatory_asset_ids: list[str] = []
    credits_rows: list[dict[str, Any]] = []

    for aid, asset_usages in grouped.items():
        # Hard check: asset MUST exist AND be APPROVED!
        asset = manager.get_approved_asset(aid)
        if asset.get("status") != "approved":
            raise AssetNotApprovedError(f"Cannot generate attribution for unapproved asset {aid}.")
        verified_assets.append(asset)

        is_mandatory, credit_line, basis_note = _resolve_asset_credit(asset, manager)
        if is_mandatory:
            mandatory_asset_ids.append(aid)
            if credit_line not in mandatory_lines:
                mandatory_lines.append(credit_line)
        elif credit_line:
            if credit_line not in voluntary_lines:
                voluntary_lines.append(credit_line)

        credits_rows.append({
            "asset_id": aid,
            "title": asset.get("title"),
            "asset_type": asset.get("asset_type"),
            "source_platform": asset.get("source_platform"),
            "source_url": asset.get("source_url"),
            "license_name": asset.get("license_name"),
            "license_version": asset.get("license_version"),
            "license_url": asset.get("license_url"),
            "download_date": asset.get("download_date"),
            "sha256": asset.get("sha256"),
            "attribution_mandatory": is_mandatory,
            "credit_line": credit_line,
            "basis_note": basis_note,
            "scenes_used": sorted({str(x.get("scene_id") or "-") for x in asset_usages}),
            "usage_count": len(asset_usages),
        })

    # 1. Write `youtube_description_audio_credits.txt` (ONLY actual used sources; mandatory lines strictly protected!)
    yt_lines: list[str] = []
    if mandatory_lines:
        yt_lines.append("Audio Credits:")
        for line in mandatory_lines:
            yt_lines.append(f"- {line}")
    if include_voluntary_cc0 and voluntary_lines:
        if not yt_lines:
            yt_lines.append("Audio Credits (Voluntary):")
        else:
            yt_lines.append("")
            yt_lines.append("Additional Voluntary Audio Credits (CC0):")
        for line in voluntary_lines:
            yt_lines.append(f"- {line}")

    if not yt_lines:
        yt_content = "No mandatory third-party audio attribution required for the assets actually used in this video.\n"
    else:
        yt_content = "\n".join(yt_lines) + "\n"

    # Guardrail assertion: ensure NO mandatory attribution line was dropped
    for req_line in mandatory_lines:
        if req_line not in yt_content:
            raise AttributionError(f"Mandatory attribution line missing from YouTube credits output: {req_line!r}")

    yt_path = out_root / "youtube_description_audio_credits.txt"
    yt_path.write_text(yt_content, encoding="utf-8")

    # 2. Write `audio_credits.md`
    now_utc = utc_now_iso()
    md_lines = [
        f"# Audio Credits & Provenance — `{project_id}`",
        "",
        f"- **Generated At (UTC):** `{now_utc}`",
        f"- **Audio Direction:** {AUDIO_DIRECTION_NAME}",
        f"- **Narrator Voice:** `{DEFAULT_NARRATOR_VOICE}` *(internal TTS — excluded from third-party credits)*",
        f"- **Unique Approved Library Assets Used:** `{len(credits_rows)}`",
        f"- **Mandatory Attribution Assets:** `{len(mandatory_asset_ids)}`",
        "",
        "> Daftar ini dibangkitkan **hanya dari aset yang benar-benar dipakai** di `audio_usage_manifest.json` proyek ini, bukan seluruh isi library.",
        "",
        "## 1. Mandatory Public Attributions (Wajib di Deskripsi YouTube)",
        "",
    ]
    if mandatory_lines:
        for line in mandatory_lines:
            md_lines.append(f"- {line}")
    else:
        md_lines.append("- *Tidak ada atribusi pihak ketiga yang wajib untuk aset yang dipakai pada proyek ini.*")

    md_lines.extend([
        "",
        "## 2. Voluntary Credits (Opsional — CC0)",
        "",
    ])
    if voluntary_lines:
        for line in voluntary_lines:
            md_lines.append(f"- {line}")
        md_lines.append(f"\n*(Disertakan di `youtube_description_audio_credits.txt`: **{'Ya' if include_voluntary_cc0 else 'Tidak'}**)*")
    else:
        md_lines.append("- *Tidak ada kredit sukarela CC0 untuk proyek ini.*")

    md_lines.extend([
        "",
        "## 3. Rincian Aset yang Digunakan dalam Proyek",
        "",
    ])
    if credits_rows:
        md_lines.extend([
            "| Asset ID | Judul | Jenis | Sumber | Scene | Jumlah Pakai | Lisensi / Versi | Atribusi Wajib? | Catatan Dasar |",
            "|---|---|---|---|---|---:|---|:---:|---|",
        ])
        for r in credits_rows:
            lic = f"{r['license_name']}" + (f" (`{r['license_version']}`)" if r["license_version"] else "")
            scenes_s = ", ".join(f"`{s}`" for s in r["scenes_used"])
            md_lines.append(
                f"| `{r['asset_id']}` | {r['title']} | `{r['asset_type']}` | {r['source_platform']} | "
                f"{scenes_s} | {r['usage_count']} | {lic} | **{'YA' if r['attribution_mandatory'] else 'Tidak'}** | {r['basis_note']} |"
            )
    else:
        md_lines.append("*Tidak ada aset library eksternal yang dipakai pada proyek ini (mis. narasi & keheningan saja).*")

    md_lines.extend([
        "",
        "## 4. Teks Siap-Salin Deskripsi YouTube (`youtube_description_audio_credits.txt`)",
        "",
        "```text",
        yt_content.rstrip("\n"),
        "```",
        "",
        "---",
        "*Catatan: Kepatuhan lisensi & atribusi tidak merupakan jaminan mutlak bebas dari false claim Content ID otomatis. Simpan selalu folder bukti lisensi lokal untuk kebutuhan sengketa bila diperlukan.*",
        "",
    ])
    md_path = out_root / "audio_credits.md"
    md_path.write_text("\n".join(md_lines), encoding="utf-8")

    # 3. Write verified/enriched `audio_usage_manifest.json`
    enriched = dict(manifest)
    enriched["updated_at_utc"] = now_utc
    enriched["verified_all_assets_approved"] = True
    enriched["unique_asset_ids_used"] = list(grouped.keys())
    enriched["attribution_summary"] = {
        "generated_at_utc": now_utc,
        "include_voluntary_cc0": include_voluntary_cc0,
        "mandatory_asset_ids": mandatory_asset_ids,
        "mandatory_credit_lines": mandatory_lines,
        "voluntary_credit_lines": voluntary_lines,
        "credits_md": md_path.name,
        "youtube_description_txt": yt_path.name,
    }
    out_manifest_path = out_root / "audio_usage_manifest.json"
    atomic_write_json(out_manifest_path, enriched)

    return AttributionResult(
        project_id=project_id,
        credits_md_path=md_path,
        youtube_txt_path=yt_path,
        usage_manifest_path=out_manifest_path,
        used_asset_ids=list(grouped.keys()),
        mandatory_credit_lines=mandatory_lines,
        voluntary_credit_lines=voluntary_lines,
    )
