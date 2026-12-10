"""Serve WebP where it exists: wrap local JPG/PNG <img> tags in <picture> with a WebP <source>.

    python tools/wrap_webp.py          # rewrite pages
    python tools/wrap_webp.py --dry    # only report

- only images whose src AND every srcset entry have a .webp sibling (made by tools/make_webp.py)
- images already inside <picture> are left alone
- the <img> keeps its JPG src/srcset as fallback, its attributes and its lightbox behaviour
  (style.css has picture{display:contents}, so layout does not change)
- the first image with fetchpriority="high" must not be lazy; any loading="lazy" on it is removed
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".venv", "seo for claude", "tools", "docs", "_drafts", ".git", "node_modules", "assets"}
PARTIALS = {"template.html", "agb.html", "agb2.html", "agb3.html", "agb-select.html"}
IMG = re.compile(r"<img\b[^>]*>", re.S)


def attr(tag, name):
    m = re.search(rf'\s{name}="([^"]*)"', tag)
    return m.group(1) if m else None


def webp_of(url):
    if not url.startswith("/") or not re.search(r"\.(jpe?g|png)$", url, re.I):
        return None
    w = re.sub(r"\.(jpe?g|png)$", ".webp", url, flags=re.I)
    return w if (ROOT / w.lstrip("/")).exists() else None


def convert(html):
    out, pos, n = [], 0, 0
    for m in IMG.finditer(html):
        tag = m.group(0)
        before = html[: m.start()]
        if before.rfind("<picture") > before.rfind("</picture>"):
            continue  # already inside a picture
        src = attr(tag, "src")
        if not src:
            continue
        srcset = attr(tag, "srcset")
        if srcset:
            parts = [p.strip() for p in srcset.split(",") if p.strip()]
            conv = []
            for p in parts:
                url, *desc = p.split()
                w = webp_of(url)
                if not w:
                    conv = None
                    break
                conv.append(" ".join([w] + desc))
            if not conv or not webp_of(src):
                continue
            webp_set = ", ".join(conv)
        else:
            w = webp_of(src)
            if not w:
                continue
            webp_set = w
        sizes = attr(tag, "sizes")
        new_tag = tag
        if 'fetchpriority="high"' in tag:
            new_tag = re.sub(r'\sloading="lazy"', "", new_tag)
        source = f'<source type="image/webp" srcset="{webp_set}"' + (f' sizes="{sizes}"' if sizes else "") + " />"
        out.append(html[pos: m.start()])
        out.append(f"<picture>{source}{new_tag}</picture>")
        pos = m.end()
        n += 1
    out.append(html[pos:])
    return "".join(out), n


def main():
    dry = "--dry" in sys.argv
    total = 0
    for p in sorted(ROOT.rglob("*.html")):
        if set(p.relative_to(ROOT).parts) & SKIP_DIRS or p.name in PARTIALS:
            continue
        html = p.read_text(encoding="utf-8")
        if 'http-equiv="refresh"' in html:
            continue
        new, n = convert(html)
        if n:
            total += n
            print(f"{n:3}  {p.relative_to(ROOT).as_posix()}")
            if not dry:
                p.write_text(new, encoding="utf-8", newline="")
    print("images wrapped:", total)


if __name__ == "__main__":
    main()
