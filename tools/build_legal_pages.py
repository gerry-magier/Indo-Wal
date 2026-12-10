"""Build /terms.html and /de/reisebedingungen.html from the terms fragments.

The binding texts live in agb.html (Timor-Leste), agb2.html (Papua) and
agb3.html (Flores), plus the /de/ versions. script.js loads those fragments into
the booking modal. This script puts the same texts on a normal, linkable page,
so there is exactly one source per text: edit the fragment, then run

    python tools/build_legal_pages.py
"""
import re
from shell import ROOT, page, write

SOURCES = {
    "en": [("timor", "agb.html"), ("papua", "agb2.html"), ("flores", "agb3.html")],
    "de": [("timor", "de/agb.html"), ("papua", "de/agb2.html"), ("flores", "de/agb3.html")],
}
TEXT = {
    "en": {
        "path": "/terms.html", "alt": "/de/reisebedingungen.html",
        "title": "Terms and Conditions | Twin Expeditions",
        "description": "Terms and conditions of Twin Adventures GbR for blue whale tours in Timor-Leste, Papua expeditions and the Flores expedition.",
        "h1": "Terms and conditions",
        "lead": "These are the terms that apply when you book with us. Each trip has its own terms; pick the one that matches your booking.",
        "toc": {"timor": "Blue whale tours, Timor-Leste", "papua": "Papua expeditions", "flores": "Flores expedition"},
        "crumbs": [("Home", "/"), ("Terms and conditions", "/terms.html")],
    },
    "de": {
        "path": "/de/reisebedingungen.html", "alt": "/terms.html",
        "title": "AGB und Reisebedingungen | Twin Expeditions",
        "description": "Allgemeine Geschäfts- und Reisebedingungen der Twin Adventures GbR für Blauwal-Touren in Timor-Leste, Papua-Expeditionen und die Flores-Expedition.",
        "h1": "AGB und Reisebedingungen",
        "lead": "Diese Bedingungen gelten für Buchungen bei uns. Jede Reise hat eigene Bedingungen; maßgeblich ist die, die zu deiner Buchung passt.",
        "toc": {"timor": "Blauwal-Touren, Timor-Leste", "papua": "Papua-Expeditionen", "flores": "Flores-Expedition"},
        "crumbs": [("Startseite", "/de/"), ("AGB und Reisebedingungen", "/de/reisebedingungen.html")],
    },
}


def fragment(path):
    s = (ROOT / path).read_text(encoding="utf-8")
    title = re.search(r"<h2>(.*?)</h2>", s).group(1)
    body = re.search(r'(?s)<div class="privacy-body">(.*)</div>\s*</div>\s*</section>', s).group(1)
    # headings inside the fragment start at h3; on the page they sit under a section h2
    return title, body.strip()


def build(lang):
    t = TEXT[lang]
    sections, toc = [], []
    for key, src in SOURCES[lang]:
        title, body = fragment(src)
        toc.append(f'<li><a href="#{key}">{t["toc"][key]}</a></li>')
        sections.append(f'<section id="{key}" class="legal-block">\n<h2>{title}</h2>\n{body}\n</section>')
    main = f"""    <header class="page-head page-head-plain">
      <div class="w">
        {__import__('shell').crumbs_html(t["crumbs"], lang)}
        <h1>{t["h1"]}</h1>
        <p class="lead">{t["lead"]}</p>
      </div>
    </header>
    <section class="sec">
      <div class="w with-toc">
        <aside><nav class="toc" aria-label="{'Inhalt' if lang == 'de' else 'Contents'}"><ol>{''.join(toc)}</ol></nav></aside>
        <article class="article legal-article">
{chr(10).join(sections)}
        </article>
      </div>
    </section>"""
    html = page(lang=lang, path=t["path"], alt_path=t["alt"], title=t["title"], description=t["description"],
                og_image="/assets/optimized/hero.jpg", og_type="website", crumbs=t["crumbs"],
                graph=[{"@type": "WebPage", "@id": "https://twinexpeditions.com" + t["path"],
                        "name": t["h1"], "inLanguage": lang,
                        "publisher": {"@id": "https://twinexpeditions.com/#organization"}}],
                main_html=main, body_class="tx guide-page legal-page-tx")
    write(t["path"], html)


if __name__ == "__main__":
    build("en")
    build("de")
