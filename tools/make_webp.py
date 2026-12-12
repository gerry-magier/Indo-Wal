"""Create a .webp next to every web-optimised .jpg (same name, same size).

Pages use them through <picture><source type="image/webp" ...><img src="....jpg"></picture>,
so browsers without WebP support still get the JPG.

Run from the repository root:  python tools/make_webp.py
Only missing or outdated .webp files are (re)built.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FOLDERS = ["assets/optimized", "assets/optimized/timor-2026", "blog/assets/optimized", "assets/video/hero"]
QUALITY = 78


def main() -> None:
    made = skipped = 0
    saved = 0
    for folder in FOLDERS:
        for jpg in sorted((ROOT / folder).glob("*.jpg")):
            webp = jpg.with_suffix(".webp")
            if webp.exists() and webp.stat().st_mtime >= jpg.stat().st_mtime:
                skipped += 1
                continue
            with Image.open(jpg) as im:
                im = im.convert("RGB")
                im.save(webp, "WEBP", quality=QUALITY, method=6)
            saved += jpg.stat().st_size - webp.stat().st_size
            made += 1
    print(f"{made} webp created, {skipped} up to date, {saved / 1e6:.1f} MB smaller than the JPGs")


if __name__ == "__main__":
    main()
