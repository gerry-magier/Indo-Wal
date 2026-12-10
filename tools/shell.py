"""Shared page shell for pages created with the tools in this folder.

Produces the same <head>, navigation placeholder, footer placeholder and
scripts as the hand-made Timor-Leste pages (brand.css "tx" design), plus
visible breadcrumbs that match the BreadcrumbList schema.
"""
import json
from html import escape
from pathlib import Path

ORIGIN = "https://twinexpeditions.com"
ROOT = Path(__file__).resolve().parent.parent

WA_SVG = ('<svg class="wa-ic" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19.11 17.23c-.27-.14-1.59-.78-1.84-.87-.25-.09-.43-.14-.61.14-.18.27-.7.87-.86 1.05-.16.18-.31.2-.58.07-.27-.14-1.13-.41-2.16-1.31-.8-.71-1.34-1.58-1.5-1.85-.16-.27-.02-.42.12-.56.12-.12.27-.31.41-.47.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.47-.07-.14-.61-1.48-.84-2.03-.22-.53-.45-.46-.61-.47h-.52c-.18 0-.47.07-.72.34s-.95.93-.95 2.27.97 2.63 1.11 2.82c.14.18 1.91 2.92 4.63 4.1.65.28 1.16.45 1.56.58.65.21 1.24.18 1.71.11.52-.08 1.59-.65 1.81-1.28.22-.63.22-1.17.16-1.28-.07-.11-.25-.18-.52-.32z"/>'
          '<path fill="currentColor" d="M16.02 3.2c-7.08 0-12.8 5.72-12.8 12.77 0 2.25.59 4.45 1.7 6.38L3 29l6.86-1.8a12.86 12.86 0 0 0 6.16 1.57h.01c7.06 0 12.78-5.72 12.78-12.77 0-3.41-1.33-6.62-3.74-9.03A12.72 12.72 0 0 0 16.02 3.2zm0 23.41h-.01a10.7 10.7 0 0 1-5.45-1.49l-.39-.23-4.07 1.07 1.09-3.96-.25-.41a10.6 10.6 0 0 1-1.64-5.61c0-5.89 4.81-10.68 10.73-10.68 2.86 0 5.54 1.11 7.56 3.12a10.58 10.58 0 0 1 3.13 7.55c0 5.89-4.82 10.68-10.7 10.68z"/></svg>')
WA_URL = "https://wa.me/message/OQN3BLTZ47FPE1"

ORG_ID = ORIGIN + "/#organization"
GERRET_ID = ORIGIN + "/about.html#gerret"
BENNET_ID = ORIGIN + "/about.html#bennet"

NOSCRIPT_NAV = {
    "en": '<a href="/">Home</a><a href="/timor-leste-blue-whale.html">Blue whale tours</a><a href="/whale-watching-timor-leste.html">Whale watching guide</a><a href="/timor-leste-whale-season.html">Whale season</a><a href="/blue-whale-swimming-timor-leste.html">Swimming guide</a><a href="/papua.html">Papua</a><a href="/flores.html">Flores</a><a href="/blog/">Journal</a><a href="/about.html">About us</a><a href="/contact.html">Contact</a>',
    "de": '<a href="/de/">Startseite</a><a href="/de/timor-leste-blue-whale.html">Blauwal-Touren</a><a href="/de/wale-beobachten-timor-leste.html">Whale-Watching-Guide</a><a href="/de/timor-leste-walsaison.html">Walsaison</a><a href="/de/blauwale-schwimmen-timor-leste.html">Schwimm-Guide</a><a href="/de/papua.html">Papua</a><a href="/de/flores.html">Flores</a><a href="/de/blog/">Journal</a><a href="/de/ueber-uns.html">Über uns</a><a href="/de/contact.html">Kontakt</a>',
}
NOSCRIPT_FOOTER = {
    "en": '<a href="/timor-leste-blue-whale.html">Blue whale tours Timor-Leste</a><a href="/whale-watching-timor-leste.html">Whale watching in Timor-Leste</a><a href="/about.html">About us</a><a href="/contact.html">Contact</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy Policy</a><a href="/impressum.html">Site Notice</a>',
    "de": '<a href="/de/timor-leste-blue-whale.html">Blauwal-Touren Timor-Leste</a><a href="/de/wale-beobachten-timor-leste.html">Whale Watching in Timor-Leste</a><a href="/de/ueber-uns.html">Über uns</a><a href="/de/contact.html">Kontakt</a><a href="/de/reisebedingungen.html">AGB</a><a href="/de/privacy.html">Datenschutz</a><a href="/de/impressum.html">Impressum</a>',
}


def webp(src: str) -> str:
    return src[:-4] + ".webp"


def has_variants(src: str) -> bool:
    p = ROOT / src.lstrip("/")
    return (p.parent / (p.stem + "-800.jpg")).exists() and (p.parent / (p.stem + "-2400.jpg")).exists()


def picture(src, alt, width, height, sizes="(max-width:900px) 100vw, 760px", lazy=True,
            lightbox=True, priority=False, style=""):
    """<picture> with WebP + JPG fallback, srcset where -800/-2400 variants exist."""
    jpg_set = webp_set = None
    if has_variants(src):
        base = src[:-4]
        w = int(width)
        jpg_set = f"{base}-800.jpg 800w, {src} {w}w, {base}-2400.jpg {int(w * 1.5)}w"
        webp_set = f"{base}-800.webp 800w, {webp(src)} {w}w, {base}-2400.webp {int(w * 1.5)}w"
    attrs = [f'src="{src}"']
    if jpg_set:
        attrs.append(f'srcset="{jpg_set}" sizes="{sizes}"')
    attrs.append(f'width="{width}" height="{height}" alt="{escape(alt)}"')
    if priority:
        attrs.append('fetchpriority="high"')
    elif lazy:
        attrs.append('loading="lazy" decoding="async"')
    if lightbox:
        attrs.append("data-lightbox")
    if style:
        attrs.append(f'style="{style}"')
    source = f'<source type="image/webp" srcset="{webp_set}" sizes="{sizes}" />' if webp_set else f'<source type="image/webp" srcset="{webp(src)}" />'
    return f'<picture>{source}<img {" ".join(attrs)} /></picture>'


def breadcrumb_schema(url, crumbs):
    return {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumb",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": name, "item": ORIGIN + href}
            for i, (name, href) in enumerate(crumbs)
        ],
    }


def crumbs_html(crumbs, lang):
    label = "Brotkrumen" if lang == "de" else "Breadcrumb"
    items = []
    for i, (name, href) in enumerate(crumbs):
        if i == len(crumbs) - 1:
            items.append(f'<li aria-current="page">{escape(name)}</li>')
        else:
            items.append(f'<li><a href="{href}">{escape(name)}</a></li>')
    return f'<nav class="crumbs" aria-label="{label}"><ol>{"".join(items)}</ol></nav>'


def page(*, lang, path, alt_path, title, description, og_title=None, og_description=None,
         og_image, og_type="article", crumbs, graph, main_html, body_class="tx guide-page",
         robots="index, follow, max-image-preview:large, max-snippet:-1", preload_image=None):
    url = ORIGIN + path
    en_path, de_path = (path, alt_path) if lang == "en" else (alt_path, path)
    graph = [breadcrumb_schema(url, crumbs)] + list(graph)
    ld = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=2)
    ld = "\n".join("  " + line for line in ld.splitlines())
    locale, alt_locale = ("de_DE", "en_US") if lang == "de" else ("en_US", "de_DE")
    skip = "Zum Inhalt springen" if lang == "de" else "Skip to content"
    top = "Nach oben" if lang == "de" else "Back to top"
    close = "Schließen" if lang == "de" else "Close"
    wa_label = "Schreib uns auf WhatsApp" if lang == "de" else "Chat with us on WhatsApp"
    preload = ""
    if preload_image:
        preload = (f'\n  <link rel="preload" as="image" type="image/webp" href="{webp(preload_image)}" fetchpriority="high" />')
    return f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
  <script data-cfasync="false" src="/analytics.js"></script>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(description)}" />
  <meta name="robots" content="{robots}" />
  <meta name="theme-color" content="#0b2735" />
  <link rel="canonical" href="{url}" />
  <link rel="alternate" hreflang="en" href="{ORIGIN + en_path}" />
  <link rel="alternate" hreflang="de" href="{ORIGIN + de_path}" />
  <link rel="alternate" hreflang="x-default" href="{ORIGIN + en_path}" />
  <meta property="og:site_name" content="Twin Expeditions" />
  <meta property="og:type" content="{og_type}" />
  <meta property="og:locale" content="{locale}" />
  <meta property="og:locale:alternate" content="{alt_locale}" />
  <meta property="og:url" content="{url}" />
  <meta property="og:title" content="{escape(og_title or title)}" />
  <meta property="og:description" content="{escape(og_description or description)}" />
  <meta property="og:image" content="{ORIGIN + og_image}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" type="image/png" href="/assets/favicon.png" />{preload}
  <link rel="preload" href="/assets/fonts/newsreader-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/instrument-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/style.css" />
  <link rel="stylesheet" href="/brand.css" />
  <script type="application/ld+json">
{ld}
  </script>
</head>
<body class="{body_class}">
  <a class="skip" href="#main">{skip}</a>
  <div id="navbar-placeholder">
    <noscript><nav class="fallback-nav" aria-label="Site links">{NOSCRIPT_NAV[lang]}</nav></noscript>
  </div>

  <main id="main">
{main_html}
  </main>

  <div id="footer-placeholder">
    <noscript><footer class="fallback-footer" aria-label="Footer links">{NOSCRIPT_FOOTER[lang]}</footer></noscript>
  </div>
  <button class="to-top" id="toTop" type="button" aria-label="{top}">&uarr;</button>

  <div class="lightbox" id="lightbox" aria-hidden="true" role="dialog" aria-modal="true">
    <div class="lightbox-inner">
      <button class="icon-btn lightbox-close" id="closeLightbox" type="button" aria-label="{close}">&times;</button>
      <img id="lightboxImg" src="" alt="" />
      <div class="lightbox-cap" id="lightboxCap"></div>
    </div>
  </div>

  <script src="/loader.js"></script>
  <script src="/script.js" data-cfasync="false"></script>
  <script src="/language-switcher.js"></script>
  <script src="/cookies.js"></script>
  <a class="wa-float" href="{WA_URL}" target="_blank" rel="noopener" aria-label="{wa_label}">{WA_SVG}</a>
</body>
</html>
"""


def write(path: str, html: str) -> None:
    out = ROOT / path.lstrip("/")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8", newline="\n")
    print("wrote", path)
