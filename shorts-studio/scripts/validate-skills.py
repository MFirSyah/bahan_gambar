"""Validate all workspace skills in .agents/skills/ for Antigravity discovery compliance."""
import pathlib
import sys
import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILLS_DIR = ROOT / ".agents" / "skills"


def main() -> int:
    if not SKILLS_DIR.is_dir():
        print(f"[FAIL] Missing skills directory: {SKILLS_DIR}")
        return 1

    seen: dict[str, str] = {}
    errors = 0
    dirs = sorted(p for p in SKILLS_DIR.iterdir() if p.is_dir())
    print(f"Scanning {len(dirs)} skill directories in {SKILLS_DIR}...\n")

    for d in dirs:
        sf = d / "SKILL.md"
        if not sf.exists():
            print(f"  [FAIL] {d.name}: missing SKILL.md")
            errors += 1
            continue
        text = sf.read_text(encoding="utf-8")
        if not text.startswith("---"):
            print(f"  [FAIL] {d.name}: missing YAML frontmatter delimiter '---'")
            errors += 1
            continue
        try:
            end = text.index("---", 3)
            meta = yaml.safe_load(text[3:end])
        except Exception as exc:
            print(f"  [FAIL] {d.name}: invalid YAML frontmatter ({exc})")
            errors += 1
            continue

        if not isinstance(meta, dict):
            print(f"  [FAIL] {d.name}: frontmatter is not a YAML mapping")
            errors += 1
            continue

        name = meta.get("name")
        desc = meta.get("description")
        if not isinstance(name, str) or not name.strip():
            print(f"  [FAIL] {d.name}: missing required frontmatter field 'name'")
            errors += 1
            continue
        if not isinstance(desc, str) or not desc.strip():
            print(f"  [FAIL] {d.name}: missing required frontmatter field 'description'")
            errors += 1
            continue
        if name != name.lower() or " " in name:
            print(f"  [WARN] {d.name}: name '{name}' is not lowercase-hyphenated")
        if name in seen:
            print(f"  [FAIL] {d.name}: duplicate skill name '{name}' (already in {seen[name]})")
            errors += 1
            continue
        seen[name] = d.name
        dir_match = "ok" if name == d.name else f"dir!=name({d.name}!={name})"
        print(f"  [OK]   {d.name:<28} name={name:<28} desc={len(desc):>4}c  {dir_match}")

    print(f"\nTotal valid skills: {len(seen)} | Errors: {errors}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
