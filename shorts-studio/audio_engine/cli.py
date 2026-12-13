"""Offline CLI for `audio_engine` (list-presets / synth / validate-cue-sheet / mix)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .dsp import DEFAULT_SR, list_presets, synthesize_asset
from .mixer import (
    DEFAULT_AUDIO_LIBRARY_ROOT,
    DEFAULT_MIXING_CONFIG,
    mix_episode_audio,
    validate_audio_cue_sheet,
)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m audio_engine",
        description="Reusable offline procedural audio synthesizer & License-Gated Voice B mixer.",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("list-presets", help="List all original local procedural DSP presets.")

    sp = sub.add_parser("synth", help="Synthesize a single procedural WAV preset offline.")
    sp.add_argument("--preset", required=True)
    sp.add_argument("--out", required=True)
    sp.add_argument("--sr", type=int, default=DEFAULT_SR)
    sp.add_argument("--params", default="{}", help="JSON object of preset kwargs (e.g. '{\"duration_s\": 12, \"seed\": 42}').")

    vp = sub.add_parser("validate-cue-sheet", help="Validate an episode audio_cue_sheet.json.")
    vp.add_argument("--cue-sheet", required=True)
    vp.add_argument("--max-duration", type=float, default=90.0)

    mp = sub.add_parser("mix", help="Mix narration + beds + foley + SFX from audio_cue_sheet.json + audio_mixing_config.json.")
    mp.add_argument("--episode-dir", required=True)
    mp.add_argument("--cue-sheet", required=True)
    mp.add_argument("--narration-raw", required=True)
    mp.add_argument("--out", required=True)
    mp.add_argument("--narration-master", default=None)
    mp.add_argument("--bed-out", default=None)
    mp.add_argument("--public-copy", default=None)
    mp.add_argument("--mixing-config", default=str(DEFAULT_MIXING_CONFIG))
    mp.add_argument("--audio-library", default=str(DEFAULT_AUDIO_LIBRARY_ROOT))
    mp.add_argument("--report", default=None)
    mp.add_argument("--no-ffmpeg", action="store_true", help="Use pure-numpy resample/limiter fallback (for fast unit tests).")

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.cmd == "list-presets":
            print(json.dumps(list_presets(), indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "synth":
            params = json.loads(args.params)
            stats = synthesize_asset(args.preset, args.out, sr=args.sr, **params)
            print(json.dumps(stats, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "validate-cue-sheet":
            cs = json.loads(Path(args.cue_sheet).read_text(encoding="utf-8"))
            errs = validate_audio_cue_sheet(cs, max_duration_s=args.max_duration)
            print(json.dumps({"valid": len(errs) == 0, "errors": errs}, indent=2, ensure_ascii=False))
            return 0 if not errs else 2

        if args.cmd == "mix":
            report = mix_episode_audio(
                episode_dir=args.episode_dir,
                cue_sheet_path=args.cue_sheet,
                narration_raw_path=args.narration_raw,
                output_mix_path=args.out,
                narration_master_path=args.narration_master,
                bed_output_path=args.bed_out,
                public_copy_path=args.public_copy,
                mixing_config_path=args.mixing_config,
                audio_library_root=args.audio_library,
                report_output_path=args.report,
                use_ffmpeg=not args.no_ffmpeg,
            )
            print(json.dumps(report["mix_summary"], indent=2, ensure_ascii=False))
            return 0
    except Exception as exc:
        print(f"ERROR ({type(exc).__name__}): {exc}", file=sys.stderr)
        return 2
    return 1
