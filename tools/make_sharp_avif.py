"""Build large, sharp AVIF versions of photos whose .webp/.jpg is too small for big screens.

The older web photos were limited to 1300 px on the long side. The AVIFs made here come
from the camera originals and are used as an extra first <source> in <picture>; browsers
without AVIF keep the .webp/.jpg. The quality is lowered step by step until the file fits
its size budget, so sharper photos don't make the pages slower.

Run from the repository root:  python tools/make_sharp_avif.py [name ...]
"""
import io
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/optimized/sharp"
QUALITIES = (64, 60, 56, 52, 48, 44)

# name: (original, width in px, size budget in KB)
PHOTOS = {
    "asmat": ("assets/asmat.jpg", 1480, 272),
    "asmat2": ("assets/asmat2.jpg", 1900, 197),
    "dekai": ("blog/assets/dekai.jpg", 1480, 180),
    "handschlag": ("assets/handschlag.jpg", 1480, 180),
    "locallegend": ("assets/locallegend.jpg", 1480, 140),
    "malaria": ("blog/assets/malaria.jpg", 1200, 84),
    "walschaedel": ("assets/walschädel.jpg", 1200, 200),
    "dorfasmat": ("assets/dorfasmat.jpg", 1200, 189),
    "spinne": ("assets/spinne.jpg", 1200, 139),
    "landschaft2": ("assets/landschaft2.jpg", 1200, 188),
    "wasserfall": ("assets/wasserfall.jpg", 1200, 264),
    "rollerbemo": ("assets/rollerbemo.jpg", 1400, 194),
    "berg2": ("assets/berg2.jpg", 2560, 60),
    "drohne": ("assets/drohne.jpg", 2121, 110),
    "tauchen-quiz": ("assets/optimized/tauchen-quiz-2121.jpg", 2121, 50),
    "freediver-above-blue-whale": ("assets/Fotos season 2026/IMG_0413.JPG", 2880, 110),
}


def load(path: Path) -> Image.Image:
    """Open upright and in sRGB (iPhone photos are Display P3)."""
    im = ImageOps.exif_transpose(Image.open(path))
    icc = im.info.get("icc_profile")
    if icc:
        im = ImageCms.profileToProfile(
            im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"), outputMode="RGB"
        )
    im = im.convert("RGB")
    im.info.clear()  # no GPS or camera data on the website
    return im


def build(name: str) -> str:
    src, width, budget = PHOTOS[name]
    im = load(ROOT / src)
    width = min(width, im.width)
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    for q in QUALITIES:
        buf = io.BytesIO()
        im.save(buf, "AVIF", quality=q, speed=5, max_threads=2)
        if buf.tell() <= budget * 1024:
            break
    (OUT / f"{name}.avif").write_bytes(buf.getvalue())
    over = "  OVER BUDGET" if buf.tell() > budget * 1024 else ""
    return f"{name}: {im.width}x{im.height} q{q} {buf.tell() // 1024} KB (budget {budget}){over}"


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(build, sys.argv[1:] or PHOTOS):
            print(line, flush=True)
