"""Pre-deploy checks from the SEO briefing (section 4, acceptance checklist).

    python tools/check_site.py

Checks every public HTML page (redirect stubs, partials and fragments excluded):
  - JSON-LD blocks parse as JSON
  - exactly one <h1>
  - canonical points to the page itself
  - hreflang en/de/x-default present and reciprocal
  - internal links and image paths resolve to a file in the repo
  - <img> has an alt attribute
  - title <= 60 and description <= 160 characters, no duplicates
  - page is listed in sitemap.xml (and nothing in the sitemap is missing)
Exit code 1 if an error was found. Warnings don't fail the run.
"""
import json
import re
import sys
from collections import defaultdict
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://twinexpeditions.com"
SKIP_DIRS = {".venv", "seo for claude", "tools", "docs", "_drafts", ".git", "node_modules", "assets"}
PARTIALS = {"navbar.html", "footer.html", "template.html", "agb.html", "agb2.html", "agb3.html", "agb-select.html"}

errors, warnings = [], []


def rel(p):
    return p.relative_to(ROOT).as_posix()


def url_path(p):
    r = "/" + rel(p)
    return r[: -len("index.html")] if r.endswith("/index.html") else r


def is_stub(html):
    return 'http-equiv="refresh"' in html


def resolve(href, base):
    href = href.split("#")[0].split("?")[0]
    if not href:
        return True
    if href.startswith(ORIGIN):
        href = href[len(ORIGIN):] or "/"
    if not href.startswith("/"):
        href = "/" + (Path(base).parent / href).as_posix().lstrip("./")
    target = ROOT / href.lstrip("/")
    if href.endswith("/"):
        target = target / "index.html"
    return target.exists()


def main():
    pages = []
    for p in sorted(ROOT.rglob("*.html")):
        if set(p.relative_to(ROOT).parts) & SKIP_DIRS or p.name in PARTIALS:
            continue
        if re.fullmatch(r"[0-9a-f-]{36}\.html", p.name):  # search console verification file
            continue
        pages.append(p)

    titles, descs, alts = defaultdict(list), defaultdict(list), {}
    public = []
    for p in pages:
        html = p.read_text(encoding="utf-8")
        name = rel(p)
        if is_stub(html):
            continue
        noindex = re.search(r'<meta name="robots" content="[^"]*noindex', html)
        if not noindex:
            public.append(url_path(p))
        for block in re.findall(r'(?s)<script type="application/ld\+json">(.*?)</script>', html):
            try:
                json.loads(block)
            except json.JSONDecodeError as e:
                errors.append(f"{name}: JSON-LD does not parse ({e})")
        h1 = len(re.findall(r"<h1[\s>]", html))
        if h1 != 1:
            errors.append(f"{name}: {h1} <h1> elements")
        canon = re.search(r'<link rel="canonical" href="([^"]+)"', html)
        if not canon:
            (warnings if noindex else errors).append(f"{name}: no canonical")
        elif canon.group(1) != ORIGIN + url_path(p):
            errors.append(f"{name}: canonical {canon.group(1)} is not the page itself")
        hl = dict(re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', html))
        if not noindex and set(hl) != {"en", "de", "x-default"}:
            warnings.append(f"{name}: hreflang set is {sorted(hl)}")
        alts[url_path(p)] = hl
        t = re.search(r"<title>(.*?)</title>", html, re.S)
        d = re.search(r'<meta name="description" content="([^"]*)"', html)
        if t and not noindex:
            tt = unescape(t.group(1).strip())
            titles[tt].append(name)
            if len(tt) > 60:
                warnings.append(f"{name}: title {len(tt)} chars: {tt}")
        if d and not noindex:
            dd = unescape(d.group(1))
            descs[dd].append(name)
            if len(dd) > 160:
                warnings.append(f"{name}: description {len(dd)} chars")
        elif not noindex:
            warnings.append(f"{name}: no meta description")
        for img in re.findall(r"<img\b[^>]*>", html):
            if " alt=" not in img:
                errors.append(f"{name}: <img> without alt: {img[:90]}")
        for attr, href in re.findall(r'\b(href|src)="([^"]+)"', html):
            if href.startswith(("http", "mailto:", "tel:", "#", "javascript:", "data:", "//")) and not href.startswith(ORIGIN):
                continue
            if "${" in href or href == "":
                continue
            if not resolve(href, rel(p)):
                errors.append(f"{name}: broken {attr} {href}")
        for srcset in re.findall(r'srcset="([^"]+)"', html):
            for part in srcset.split(","):
                src = part.strip().split(" ")[0]
                if src.startswith("/") and not resolve(src, rel(p)):
                    errors.append(f"{name}: broken srcset entry {src}")

    # hreflang reciprocity
    for path, hl in alts.items():
        for lang, href in hl.items():
            if lang == "x-default":
                continue
            target = href.replace(ORIGIN, "")
            back = alts.get(target)
            if back is None:
                errors.append(f"{path}: hreflang {lang} -> {target} (page missing or not checked)")
            elif back.get("en") != hl.get("en") or back.get("de") != hl.get("de"):
                errors.append(f"{path}: hreflang not reciprocal with {target}")

    for t, files in titles.items():
        if len(files) > 1:
            warnings.append(f"duplicate title '{t}': {files}")
    for d, files in descs.items():
        if len(files) > 1:
            warnings.append(f"duplicate description: {files}")

    sm = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    in_sitemap = {u.replace(ORIGIN, "") for u in re.findall(r"<loc>([^<]+)</loc>", sm)}
    for u in public:
        if u not in in_sitemap:
            errors.append(f"not in sitemap.xml: {u}")
    for u in in_sitemap:
        target = ROOT / (u.lstrip("/") + ("index.html" if u.endswith("/") else ""))
        if not target.exists():
            errors.append(f"sitemap.xml lists missing page {u}")
        elif is_stub(target.read_text(encoding="utf-8")):
            errors.append(f"sitemap.xml lists redirect stub {u}")

    for w in warnings:
        print("WARN ", w)
    for e in errors:
        print("ERROR", e)
    print(f"\n{len(public)} public pages checked: {len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
