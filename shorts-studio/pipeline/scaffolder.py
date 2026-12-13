"""Generic Batch & Episode Workspace Scaffolder (no overwriting existing files!)."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Mapping

from audio_engine.dsp import select_bgm_preset_for_story
from tts.aligner import frame_at
from tts.config import DEFAULT_LANGUAGE, DEFAULT_NARRATOR_ID, PRIMARY_MODEL, PRIMARY_VOICE_CANDIDATE
from tts.voice_direction import CANONICAL_SCHEMA_VERSION, DEFAULT_VOICE_B_STYLE

from .config import (
    CARTOON_KIT_ROOT,
    DEFAULT_REMOTION_TMP_ROOT,
    DEFAULT_VIDEO_CONFIG_PATH,
    EpisodeConfig,
    default_render_configuration,
    load_video_render_config,
    make_composition_id,
    slugify_id,
)

NICHE_DEFAULTS: dict[str, tuple[str, str, str]] = {
    "Forgotten History": ("PRESET_D", "documentary", "golden_heritage"),
    "History Revisited": ("PRESET_D", "documentary", "archive_excavation"),
    "Horor & Misteri Psikologis": ("PRESET_B", "horror", "dark_minor"),
    "Urban Legend & Folklore": ("PRESET_B", "supernatural", "folklore_mist"),
    "Kisah Nyata Misterius": ("PRESET_D", "documentary", "documentary_pulse"),
}


def _write_if_missing(path: Path, content: str, *, overwrite: bool = False) -> bool:
    if path.exists() and not overwrite:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return True


def _component_export_name(episode_id: str, part_number: int) -> str:
    parts = [p.capitalize() for p in re.split(r"[^A-Za-z0-9]+", episode_id) if p]
    name = "".join(parts) or f"EpisodePart{part_number:02d}"
    if name[0].isdigit():
        name = f"Ep{name}"
    return f"{name}Scene"


def scaffold_batch_planning_docs(
    batch_dir: Path,
    *,
    batch_id: str,
    batch_type: str,
    niche: str,
    story_type: str,
    series_id: str | None,
    series_title: str,
    episodes_spec: list[Mapping[str, Any]],
    tts_metadata: Mapping[str, str] | None = None,
    overwrite: bool = False,
) -> list[str]:
    """Create `planning/{STORY_BIBLE,CHARACTER_BIBLE,CONTINUITY,EPISODE_OUTLINE}.md`."""
    plan_dir = batch_dir / "planning"
    plan_dir.mkdir(parents=True, exist_ok=True)
    (batch_dir / "shared").mkdir(parents=True, exist_ok=True)
    (batch_dir / "reports").mkdir(parents=True, exist_ok=True)
    created: list[str] = []

    if tts_metadata:
        narrator_label = (
            f"Single Narrator (`narrator_main`, `{tts_metadata['voice_name']}` / "
            f"`{tts_metadata['voice_id']}`, GeraiKita `{tts_metadata['model']}`, POV orang ketiga, Bahasa Indonesia)"
        )
    else:
        narrator_label = "Single Narrator (`narrator_main`, `Charon`, POV orang ketiga, Bahasa Indonesia)"

    story_bible = (
        f"# STORY BIBLE — {series_title or batch_id}\n\n"
        f"- **batch_id:** `{batch_id}`\n"
        f"- **batch_type:** `{batch_type}`\n"
        f"- **series_id:** `{series_id or 'standalone'}`\n"
        f"- **niche:** `{niche}` (`{story_type}`)\n"
        f"- **total_episodes:** `{len(episodes_spec)}`\n"
        f"- **visual_baseline:** Living History — Animated Worlds (`1080×1920 @ 30 FPS`, no-box karaoke subtitles, organic 3D environments & expressive stylized characters)\n"
        f"- **narrator:** {narrator_label}\n\n"
        "## Premis Payung & Dunia Cerita\n\n"
        "*(Diisi & disetujui pada STEP 2–3 `/buat-short` sebelum eksekusi batch otomatis.)*\n"
    )
    if _write_if_missing(plan_dir / "STORY_BIBLE.md", story_bible, overwrite=overwrite):
        created.append("planning/STORY_BIBLE.md")

    char_bible = (
        f"# SHARED CHARACTER BIBLE — {series_title or batch_id}\n\n"
        f"- **Aturan Suara:** {narrator_label}. Tanpa multi-speaker.\n"
        "- **Proporsi Visual:** Living History — Animated Worlds (karakter stylized 3D/2.5D ekspresif ~5.0–6.0 tinggi kepala, kostum periodik akurat, layer `NOINK`, gerak mikro alami).\n"
        "- **Shared Assets:** Simpan modul karakter/properti bersama di `shared/` atau folder shared Remotion.\n\n"
        "## Daftar Karakter\n\n"
        "*(Lengkapi deskripsi visual deterministik agar konsisten lintas part.)*\n"
    )
    if _write_if_missing(plan_dir / "CHARACTER_BIBLE.md", char_bible, overwrite=overwrite):
        created.append("planning/CHARACTER_BIBLE.md")

    cont_lines = [
        f"# CONTINUITY TRACKER — {series_title or batch_id}",
        "",
        "| Part | Episode ID | Judul | Previous | Next | Cliffhanger / Payoff | Status |",
        "| :---: | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for i, ep in enumerate(episodes_spec, start=1):
        eid = ep["episode_id"]
        prev_id = episodes_spec[i - 2]["episode_id"] if (batch_type == "multipart" and i > 1) else "-"
        next_id = episodes_spec[i]["episode_id"] if (batch_type == "multipart" and i < len(episodes_spec)) else "-"
        cont_lines.append(
            f"| {i} | `{eid}` | {ep.get('title', eid)} | `{prev_id}` | `{next_id}` | "
            f"{ep.get('cliffhanger_hook') or ep.get('twist_or_payoff') or '-'} | `PLANNED` |"
        )
    if _write_if_missing(plan_dir / "CONTINUITY.md", "\n".join(cont_lines) + "\n", overwrite=overwrite):
        created.append("planning/CONTINUITY.md")

    outline_lines = [f"# EPISODE OUTLINE — {series_title or batch_id}", ""]
    for i, ep in enumerate(episodes_spec, start=1):
        outline_lines.extend(
            [
                f"## Part {i} / {len(episodes_spec)} — {ep.get('title', ep['episode_id'])}",
                f"- **episode_id:** `{ep['episode_id']}`",
                f"- **Hook:** {ep.get('hook', '(TBD)')}",
                f"- **Premis:** {ep.get('premise', '(TBD)')}",
                f"- **Konflik:** {ep.get('conflict_or_question', '(TBD)')}",
                f"- **Twist / Cliffhanger:** {ep.get('cliffhanger_hook') or ep.get('twist_or_payoff') or '(TBD)'}",
                f"- **Target Durasi:** `{ep.get('target_duration_s', 70)} s` (maks `90 s`)",
                "",
            ]
        )
    if _write_if_missing(plan_dir / "EPISODE_OUTLINE.md", "\n".join(outline_lines), overwrite=overwrite):
        created.append("planning/EPISODE_OUTLINE.md")

    return created


def scaffold_episode_workspace(
    *,
    batch_dir: Path,
    batch_id: str,
    batch_type: str,
    series_id: str | None,
    part_number: int,
    total_parts: int,
    spec: Mapping[str, Any],
    niche: str,
    story_type: str,
    kit_root: Path = CARTOON_KIT_ROOT,
    temp_root: Path = DEFAULT_REMOTION_TMP_ROOT,
    video_config_path: Path = DEFAULT_VIDEO_CONFIG_PATH,
    tts_metadata: Mapping[str, str] | None = None,
    create_scene_stub: bool = False,
    overwrite: bool = False,
) -> tuple[EpisodeConfig, list[str]]:
    """Create an isolated episode folder `production/batches/{batch_id}/episodes/part_{NN}/`."""
    ep_id = slugify_id(str(spec.get("episode_id") or spec.get("content_id") or f"{batch_id}_part_{part_number:02d}"))
    title = str(spec.get("title") or f"{batch_id} - Part {part_number}")
    ep_niche = str(spec.get("niche") or niche)
    ep_story_type = str(spec.get("story_type") or story_type)
    comp_id = str(spec.get("composition_id") or make_composition_id(batch_id, part_number, ep_id))

    folder_name = f"part_{part_number:02d}"
    ep_dir = (batch_dir / "episodes" / folder_name).resolve()
    for sub in ("audio", "audio/sfx_ambience", "subtitles", "work", "preview", "preview/stills", "preview/qa_final", "out"):
        (ep_dir / sub).mkdir(parents=True, exist_ok=True)

    def_preset, def_genre, def_mood = NICHE_DEFAULTS.get(ep_niche, ("PRESET_D", "documentary", "golden_heritage"))
    preset = str(spec.get("subtitle_preset") or def_preset)
    genre = str(spec.get("theme_genre") or def_genre)
    target_dur = float(spec.get("target_duration_s") or 70.0)
    target_dur = min(90.0, max(10.0, target_dur))

    vcfg = load_video_render_config(video_config_path)
    rcfg = default_render_configuration(vcfg)
    fps = int(rcfg["fps"])

    scene_dir = (kit_root / "src" / "videos" / batch_id / folder_name).resolve()
    export_name = _component_export_name(ep_id, part_number)
    scene_mod = scene_dir / f"{export_name}.tsx"
    words_ts = scene_dir / "words.ts"
    timeline_ts = scene_dir / "timeline.ts"
    pub_audio_rel = f"batches/{batch_id}/{folder_name}/final_mix.wav"
    frames_tmp = (temp_root.resolve() / "batches" / batch_id / ep_id / "frames_png").resolve()

    ep_cfg = EpisodeConfig(
        schema_version="1.0.0",
        episode_id=ep_id,
        batch_id=batch_id,
        batch_type=batch_type,
        series_id=series_id,
        part_number=part_number,
        total_parts=total_parts,
        title=title,
        niche=ep_niche,
        story_type=ep_story_type,
        composition_id=comp_id,
        episode_directory=str(ep_dir).replace("\\", "/"),
        script_path=str(ep_dir / "SCRIPT.md").replace("\\", "/"),
        character_bible_path=str(ep_dir / "CHARACTER_BIBLE.md").replace("\\", "/"),
        voice_direction_path=str(ep_dir / "voice_direction.json").replace("\\", "/"),
        sync_beat_sheet_path=str(ep_dir / "work" / "SYNC_BEAT_SHEET.md").replace("\\", "/"),
        audio_raw_path=str(ep_dir / "audio" / "narration_raw.wav").replace("\\", "/"),
        audio_master_path=str(ep_dir / "audio" / "narration_master.wav").replace("\\", "/"),
        audio_meta_path=str(ep_dir / "audio" / "narration_meta.json").replace("\\", "/"),
        audio_cue_sheet_path=str(ep_dir / "audio" / "audio_cue_sheet.json").replace("\\", "/"),
        audio_mix_path=str(ep_dir / "audio" / "final_mix.wav").replace("\\", "/"),
        audio_mix_report_path=str(ep_dir / "audio" / "audio_mix_report.json").replace("\\", "/"),
        public_audio_rel=pub_audio_rel,
        shots_path=str(ep_dir / "shots.json").replace("\\", "/"),
        words_path=str(ep_dir / "subtitles" / "words.json").replace("\\", "/"),
        words_ts_path=str(words_ts).replace("\\", "/"),
        timeline_path=str(ep_dir / "timeline.json").replace("\\", "/"),
        timeline_ts_path=str(timeline_ts).replace("\\", "/"),
        subtitles_dir=str(ep_dir / "subtitles").replace("\\", "/"),
        subtitle_audit_path=str(ep_dir / "subtitles" / "subtitle_audit.json").replace("\\", "/"),
        subtitle_preset=preset,
        theme_genre=genre,
        scene_module_path=str(scene_mod).replace("\\", "/"),
        scene_export_name=export_name,
        output_directory=str(ep_dir / "out").replace("\\", "/"),
        output_mp4_path=str(ep_dir / "out" / "FINAL.mp4").replace("\\", "/"),
        preview_directory=str(ep_dir / "preview").replace("\\", "/"),
        qa_directory=str(ep_dir / "preview" / "qa_final").replace("\\", "/"),
        qa_report_path=str(ep_dir / "preview" / "qa_final" / "qa_report.json").replace("\\", "/"),
        asset_manifest_path=str(ep_dir / "ASSET_MANIFEST.json").replace("\\", "/"),
        benchmark_path=str(ep_dir / "preview" / "qa_final" / "render_benchmark.json").replace("\\", "/"),
        temp_frames_dir=str(frames_tmp).replace("\\", "/"),
        shared_assets_dir=str((batch_dir / "shared").resolve()).replace("\\", "/"),
        render_configuration=rcfg,
        extensions=dict(spec.get("extensions") or {}),
    )

    created: list[str] = []
    cfg_path = ep_dir / "episode_config.json"
    if not cfg_path.exists() or overwrite:
        ep_cfg.save(cfg_path)
        created.append(f"episodes/{folder_name}/episode_config.json")

    transcript = str(spec.get("tts_transcript") or "").strip()
    hook = str(spec.get("hook") or "")
    premise = str(spec.get("premise") or "")

    if tts_metadata:
        ep_voice_id = tts_metadata["voice_id"]
        ep_voice_name = tts_metadata["voice_name"]
        ep_provider = tts_metadata["provider"]
        ep_model = tts_metadata["model"]
        ep_api_ver = "v1"
        ep_voice_profile = f"{ep_voice_name} (GeraiKita {ep_model})"
        ep_narrator_line = (
            f"Single Narrator (`{DEFAULT_NARRATOR_ID}`, `{ep_voice_name}` / `{ep_voice_id}`, "
            f"GeraiKita `{ep_model}`, POV orang ketiga, `{DEFAULT_LANGUAGE}`)"
        )
    else:
        ep_voice_id = PRIMARY_VOICE_CANDIDATE
        ep_voice_name = None
        ep_provider = "google_gemini_developer_api"
        ep_model = PRIMARY_MODEL
        ep_api_ver = "v1beta"
        ep_voice_profile = "Voice B — Cinematic Mystery Narrator"
        ep_narrator_line = (
            f"Single Narrator (`{DEFAULT_NARRATOR_ID}`, `{PRIMARY_VOICE_CANDIDATE}`, "
            f"POV orang ketiga, `{DEFAULT_LANGUAGE}`)"
        )

    script_md = (
        f"# {title}\n\n"
        f"- **episode_id:** `{ep_id}`\n"
        f"- **batch_id:** `{batch_id}` (`Part {part_number} / {total_parts}`)\n"
        f"- **composition_id:** `{comp_id}`\n"
        f"- **niche:** `{ep_niche}` (`{ep_story_type}`)\n"
        f"- **narrator:** {ep_narrator_line}\n"
        f"- **subtitle_preset:** `{preset}` (no-box)\n\n"
        "## Hook\n\n"
        f"{hook or '*(TBD)*'}\n\n"
        "## Premis\n\n"
        f"{premise or '*(TBD)*'}\n\n"
        "## Teks Narasi Lisan (Verbatim)\n\n"
        f"{transcript or '*(Tulis narasi final Bahasa Indonesia tanpa stage direction kurung siku/biasa.)*'}\n"
    )
    if _write_if_missing(Path(ep_cfg.script_path), script_md, overwrite=overwrite):
        created.append(f"episodes/{folder_name}/SCRIPT.md")

    cb_md = (
        f"# CHARACTER REFERENCE — {title}\n\n"
        f"- Merujuk ke `../../planning/CHARACTER_BIBLE.md` untuk kontinuitas serial.\n"
        f"- Aset visual bersama tersedia di `../../shared/`.\n"
    )
    if _write_if_missing(Path(ep_cfg.character_bible_path), cb_md, overwrite=overwrite):
        created.append(f"episodes/{folder_name}/CHARACTER_BIBLE.md")

    vdir_doc = {
        "schema_version": CANONICAL_SCHEMA_VERSION,
        "content_id": ep_id,
        "title": title,
        "niche": ep_niche,
        "story_type": ep_story_type,
        "language": DEFAULT_LANGUAGE,
        "narrator_id": DEFAULT_NARRATOR_ID,
        "narration_mode": "single_narrator",
        "default_pov": "third_person",
        "allow_character_multi_speaker_voices": False,
        "provider": ep_provider,
        "api_version": ep_api_ver,
        "model_id": ep_model,
        "voice_id": ep_voice_id,
        **({"voice_name": ep_voice_name} if ep_voice_name else {}),
        "voice_profile": ep_voice_profile,
        "sample_rate_hz": 24000,
        "wire_dispatch_mode": "single_block_single_request",
        "multi_block_live_verified": False,
        "speech_metadata_style": str(spec.get("speech_metadata_style") or DEFAULT_VOICE_B_STYLE),
        "tts_transcript": transcript,
        "reference_transcript_clean": re.sub(r"<[^>]+>", "", transcript).strip(),
        "inline_vocal_tags_used": re.findall(r"<[^>]+>", transcript),
        "status": "draft",
        "notes": "Canonical v2.0.0 scaffold. multi_block_single_request is NOT live-verified.",
        "segments": list(spec.get("segments") or [
            {
                "segment_id": "SEG-01",
                "story_beat": "hook",
                "label": "Hook",
                "spoken_text": transcript or hook,
                "text_start": 0,
                "text_end": len(transcript or hook),
                "emotional_intent": "Intriguing controlled nocturnal opening",
                "vocal_intensity": 3,
                "pace": "steady",
                "subtitle_delivery": "emphatic",
                "emphasis_words": [],
                "pause_before_ms": 0,
                "pause_after_ms": 450,
                "delivery_instruction": "Tegas, jelas, membangun rasa ingin tahu.",
                "suggested_tts_style": "intriguing, assertive, clear third-person Indonesian storyteller",
                "confidence": 1.0,
                "manual_review_required": False,
            }
        ]),
    }
    if _write_if_missing(
        Path(ep_cfg.voice_direction_path),
        json.dumps(vdir_doc, indent=2, ensure_ascii=False) + "\n",
        overwrite=overwrite,
    ):
        created.append(f"episodes/{folder_name}/voice_direction.json")

    is_living_history = (
        ep_story_type in ("forgotten_history", "history_revisited")
        or ep_niche in ("Forgotten History", "History Revisited")
    )
    default_shots = {
        "schema_version": "1.0.0",
        "content_id": ep_id,
        "fps": fps,
        "rounding_policy": "Math.round(seconds * fps)",
        "width": int(rcfg["width"]),
        "height": int(rcfg["height"]),
        "duration_seconds": target_dur,
        "duration_frames": frame_at(target_dur, fps),
        "shots": [
            {
                "shot_id": "S01",
                "label": "Opening Poster & Hook",
                "start_time": 0.0,
                "end_time": target_dur,
                "start_frame": 0,
                "end_frame": frame_at(target_dur, fps),
                "visual_offset_frames": 0,
                "transition_in": "poster_frame_0",
                "lighting_preset": "golden_heritage" if is_living_history else "corridor_amber_slate",
                "dof_enabled": False,
                "camera_move": "slow_push_in",
                **(
                    {
                        "visual_plate_path": f"batches/{batch_id}/{folder_name}/plates/shot01_plate.png",
                        "depth_plate_path": f"batches/{batch_id}/{folder_name}/plates/shot01_depth.png",
                        "depth_relief": 0.68,
                    }
                    if is_living_history
                    else {}
                ),
                "subtitle_position_override": None,
                "notes": "Placeholder scaffold shot — update from final narration duration & SYNC_BEAT_SHEET.md.",
            }
        ],
    }
    if _write_if_missing(
        Path(ep_cfg.shots_path),
        json.dumps(default_shots, indent=2, ensure_ascii=False) + "\n",
        overwrite=overwrite,
    ):
        created.append(f"episodes/{folder_name}/shots.json")

    bgm_pick = select_bgm_preset_for_story(ep_story_type, episode_seed=part_number)
    bgm_preset = str(bgm_pick["preset"])
    default_cue = {
        "schema_version": "2.1.0",
        "content_id": ep_id,
        "story_type": ep_story_type,
        "voice_profile": ep_voice_profile,
        "provenance_declaration": "Original local procedural synthesis by default; external assets require status='approved' in production/audio-library.",
        "duration_seconds": target_dur,
        "sample_rate_hz": int(rcfg["audio_sample_rate_hz"]),
        "channels": int(rcfg["audio_channels"]),
        "continuous_beds": [
            {
                "id": "BED-01",
                "role": bgm_pick["role"],
                "source_mode": "procedural_local",
                "preset": bgm_preset,
                "file": f"audio/sfx_ambience/{bgm_preset}.wav",
                "relative_under_voice_db": bgm_pick["relative_under_voice_db"],
                "fade_in_s": 0.45,
                "fade_out_s": 1.2,
                "music_direction": bgm_pick["music_direction"],
                "params": dict(bgm_pick["params"]),
            },
            {
                "id": "BED-02",
                "role": "ambience",
                "source_mode": "procedural_local",
                "preset": "night_room_tone",
                "file": "audio/sfx_ambience/night_room_tone.wav",
                "relative_under_voice_db": -26.0,
                "params": {"seed": 100 + part_number},
            },
        ],
        "sfx_cues": [],
        "foley_cues": [],
        "silence_drops": [],
    }
    if _write_if_missing(
        Path(ep_cfg.audio_cue_sheet_path),
        json.dumps(default_cue, indent=2, ensure_ascii=False) + "\n",
        overwrite=overwrite,
    ):
        created.append(f"episodes/{folder_name}/audio/audio_cue_sheet.json")

    beat_md = (
        f"# MASTER SYNC BEAT SHEET — {title} (`{ep_id}`)\n\n"
        "| Beat | Waktu (s) | Frame (30fps) | Audio / Narasi | Transisi | Visual / Bukti | Kamera | Acting | Teks Layar |\n"
        "| :---: | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- |\n"
        "| B01 | `0.00–5.00` | `0–150` | Hook | `poster_frame_0` | TBD | `slow_push_in` | TBD | Subtitle karaoke |\n"
    )
    if _write_if_missing(Path(ep_cfg.sync_beat_sheet_path), beat_md, overwrite=overwrite):
        created.append(f"episodes/{folder_name}/work/SYNC_BEAT_SHEET.md")

    if create_scene_stub:
        if scaffold_remotion_scene_stub(ep_cfg, overwrite=overwrite):
            created.append(f"remotion:{scene_mod.name}")

    return ep_cfg, created


def scaffold_remotion_scene_stub(ep: EpisodeConfig, *, overwrite: bool = False) -> bool:
    """Write a starter Remotion TSX composition wired to SSOT timeline & words.

    - For active Living History niches (`forgotten_history`, `history_revisited`):
      generates a production composition using `LivingHistoryShell` + `LivingHistoryTimelineStage`
      (which renders `LivingHistoryDepthStage` with 3D depth-parallax, smoothGlide camera,
      live WebGL atmosphere, and no-box subtitles — NO primitive boxGeometry or InkPass).
    - For legacy niches (`fiction`, `folklore`, `true_story`):
      preserves the `MoodyEpisodeShell` + `EditorialPostStack` foundation untouched.
    """
    scene_p = Path(ep.scene_module_path)
    prefix = re.sub(r"[^A-Za-z0-9_]", "_", ep.episode_id).upper()
    if prefix[0].isdigit():
        prefix = f"EP_{prefix}"
    is_living_history = (
        ep.story_type in ("forgotten_history", "history_revisited")
        or ep.niche in ("Forgotten History", "History Revisited")
    )
    if is_living_history:
        src = f"""import React from "react";
import type {{ StandardEpisodeProps }} from "../../../lib/editorial25d";
import {{
  LivingHistoryShell,
  LivingHistoryTimelineStage,
}} from "../../../lib/livingHistoryWorld";
import {{ {prefix}_TIMELINE }} from "./timeline";
import {{ {prefix}_WORDS }} from "./words";

export const {ep.scene_export_name}: React.FC<StandardEpisodeProps> = (props) => (
  <LivingHistoryShell
    words={{{prefix}_WORDS}}
    timeline={{{prefix}_TIMELINE}}
    subtitlePreset={{props.subtitlePreset ?? "{ep.subtitle_preset}"}}
    themeGenre={{props.themeGenre ?? "{ep.theme_genre}"}}
    cleanReferenceMode={{false}}
    {{...props}}
  >
    <LivingHistoryTimelineStage timeline={{{prefix}_TIMELINE}} />
  </LivingHistoryShell>
);
"""
        return _write_if_missing(scene_p, src, overwrite=overwrite)

    src = f"""import React from "react";
import {{ useCurrentFrame, useVideoConfig }} from "remotion";
import {{
  EditorialCameraSync,
  EditorialPostStack,
  MoodyEpisodeShell,
  computeCameraRigTransform,
  resolveEditorialTheme,
  smoothGlide,
  type StandardEpisodeProps,
}} from "../../../lib/editorial25d";
import {{ getActiveShot, getShotProgress }} from "../../../lib/timeline";
import {{ {prefix}_TIMELINE }} from "./timeline";
import {{ {prefix}_WORDS }} from "./words";

const StageContent: React.FC = () => {{
  const frame = useCurrentFrame();
  const {{ fps }} = useVideoConfig();
  const sec = frame / fps;
  const shot = getActiveShot({prefix}_TIMELINE, frame);
  const u = shot ? smoothGlide(getShotProgress(shot, frame)) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "dim_slate");
  const pose = computeCameraRigTransform(shot?.camera_move ?? "slow_push_in", u, sec);

  return (
    <>
      <EditorialCameraSync pose={{pose}} bgHex={{theme.bg}} fogHex={{theme.fog}} fogDensity={{0.032}} />
      <ambientLight color={{theme.ambient}} intensity={{theme.ambientIntensity}} />
      <directionalLight position={{[4, 7, 5]}} color={{theme.keyColor}} intensity={{theme.keyIntensity}} />
      <directionalLight position={{[-4, 3, -3]}} color={{theme.rimColor}} intensity={{theme.rimIntensity}} />
      {{/* Legacy Moody Editorial 2D-on-3D stage placeholder */}}
      <mesh position={{[0, 0, 0]}} rotation={{[-Math.PI / 2, 0, 0]}}>
        <planeGeometry args={{[24, 30]}} />
        <meshLambertMaterial color="#1B2433" />
      </mesh>
      <mesh position={{[0, 1.5, -3.0]}}>
        <boxGeometry args={{[1.8, 3.0, 0.35]}} />
        <meshLambertMaterial color="#2D2B2A" />
      </mesh>
      <EditorialPostStack inkColor={{theme.ink}} inkStrength={{0.48}} />
    </>
  );
}};

export const {ep.scene_export_name}: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={{{prefix}_WORDS}}
    timeline={{{prefix}_TIMELINE}}
    subtitlePreset={{props.subtitlePreset ?? "{ep.subtitle_preset}"}}
    themeGenre={{props.themeGenre ?? "{ep.theme_genre}"}}
    {{...props}}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
"""
    return _write_if_missing(scene_p, src, overwrite=overwrite)
