"""Workspace convenience wrapper for `python -m audio_library` (mirrors scripts/content_registry.py)."""
from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from audio_library.cli import main  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(main())
