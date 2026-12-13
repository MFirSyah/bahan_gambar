"""Assemble crisp PNG contact sheets from Phase 1 smoke-test stills."""
import pathlib
import sys
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent / "out" / "smoke"


def make_grid(files: list[tuple[str, str]], cols: int, out_name: str, tile_w: int = 360) -> None:
    imgs = []
    for fname, label in files:
        p = ROOT / fname
        if not p.exists():
            print(f"[WARN] Missing {p}, skipping")
            continue
        im = Image.open(p).convert("RGB")
        ratio = tile_w / im.width
        tile_h = int(round(im.height * ratio))
        im = im.resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        imgs.append((im, label))

    if not imgs:
        print(f"[SKIP] No images for {out_name}")
        return

    rows = (len(imgs) + cols - 1) // cols
    pad = 16
    cap_h = 34
    tile_h = imgs[0][0].height
    sheet_w = cols * tile_w + (cols + 1) * pad
    sheet_h = rows * (tile_h + cap_h) + (rows + 1) * pad

    sheet = Image.new("RGB", (sheet_w, sheet_h), (16, 19, 27))
    draw = ImageDraw.Draw(sheet)

    for idx, (im, label) in enumerate(imgs):
        r = idx // cols
        c = idx % cols
        x = pad + c * (tile_w + pad)
        y = pad + r * (tile_h + cap_h + pad)
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + tile_h + 8), label, fill=(235, 240, 248))

    out_path = ROOT / out_name
    sheet.save(out_path, format="PNG")
    print(f"[OK] Saved contact sheet: {out_path} ({sheet.width}x{sheet.height}, {out_path.stat().st_size / 1024:.1f} KB)")


def main() -> int:
    preset_files = [
        ("subtitle_preset_a_f64.png", "A: Kinetic Minimal (emph #FFF08A)"),
        ("subtitle_preset_b_f64.png", "B: Horror Cinematic (emph #FF4D5A)"),
        ("subtitle_preset_c_f64.png", "C: Mystery/Thriller (emph #F59E0B)"),
        ("subtitle_preset_d_f64.png", "D: Documentary (emph #FDE047)"),
        ("subtitle_preset_e_f64.png", "E: Emotional/Dramatic (emph #F3C167)"),
        ("subtitle_preset_f_f64.png", "F: Action/High Energy (emph #2EA8FF)"),
    ]
    make_grid(preset_files, cols=3, out_name="contact_sheet_presets_A_to_F.png", tile_w=420)

    timeline_files = [
        ("timeline_01_poster_f0.png", "f=0 Poster (clean open)"),
        ("timeline_02_number_0317_f24.png", "f=24 Number+Emphasis '03.17'"),
        ("timeline_03_pause_clear_f112.png", "f=112 Pause (subtitle cleared)"),
        ("timeline_04_whisper_blackout_f178.png", "f=178 Whisper + Supernatural override"),
        ("timeline_05_doc_1987_daylight_f236.png", "f=236 Daylight + Doc '1987'"),
        ("timeline_06_emphatic_footage_f326.png", "f=326 Emphatic foreign 'footage'"),
        ("timeline_07_subtitles_off_f64.png", "f=64 Subtitles OFF toggle"),
        ("bridge_template_f100.png", "BridgeShort upstream f=100"),
    ]
    make_grid(timeline_files, cols=4, out_name="contact_sheet_timeline.png", tile_w=340)
    return 0


if __name__ == "__main__":
    sys.exit(main())
