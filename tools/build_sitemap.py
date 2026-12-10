"""Build sitemap.xml from the public HTML pages.

    python tools/build_sitemap.py

- includes every page that is not a redirect stub, partial, fragment or noindex page
- <loc> is the page's canonical URL
- <lastmod> is the date of the last git commit that touched the file
  (today, if the file has uncommitted changes)
- adds xhtml:link hreflang alternates (en/de/x-default) taken from the page itself
Replaces generate-sitemap.ps1, which used file modification times and listed
redirect stubs.
"""
import datetime as dt
import os
import re
import shutil
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://twinexpeditions.com"
SKIP_DIRS = {".venv", "seo for claude", "tools", "docs", "_drafts", ".git", "node_modules", "assets"}
PARTIALS = {"navbar.html", "footer.html", "template.html", "agb.html", "agb2.html", "agb3.html", "agb-select.html", "404.html"}


def git_exe():
    found = shutil.which("git")
    if found:
        return found
    desktop = Path(os.environ.get("LOCALAPPDATA", "")) / "GitHubDesktop"
    for cand in sorted(desktop.glob("app-*/resources/app/git/cmd/git.exe"), reverse=True):
        return str(cand)
    return None


GIT = git_exe()
TODAY = dt.date.today().isoformat()


def lastmod(p):
    if not GIT:
        return TODAY
    r = p.relative_to(ROOT).as_posix()
    dirty = subprocess.run([GIT, "status", "--porcelain", "--", r], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if dirty:
        return TODAY
    out = subprocess.run([GIT, "log", "-1", "--format=%cs", "--", r], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    return out or TODAY


def main():
    entries = []
    for p in sorted(ROOT.rglob("*.html")):
        if set(p.relative_to(ROOT).parts) & SKIP_DIRS or p.name in PARTIALS:
            continue
        if re.fullmatch(r"[0-9a-f-]{36}\.html", p.name) or p.name.startswith("google"):
            continue
        html = p.read_text(encoding="utf-8")
        if 'http-equiv="refresh"' in html or re.search(r'<meta name="robots" content="[^"]*noindex', html):
            continue
        canon = re.search(r'<link rel="canonical" href="([^"]+)"', html)
        if not canon:
            print("skipped (no canonical):", p.relative_to(ROOT))
            continue
        alts = re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', html)
        entries.append((canon.group(1), lastmod(p), alts))

    entries.sort(key=lambda e: (e[0] != ORIGIN + "/", e[0]))
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for loc, mod, alts in entries:
        out.append("  <url>")
        out.append(f"    <loc>{escape(loc)}</loc>")
        out.append(f"    <lastmod>{mod}</lastmod>")
        for lang, href in alts:
            out.append(f'    <xhtml:link rel="alternate" hreflang="{lang}" href="{escape(href)}" />')
        out.append("  </url>")
    out.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"sitemap.xml: {len(entries)} URLs")


if __name__ == "__main__":
    main()
