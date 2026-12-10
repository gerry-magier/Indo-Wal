# SEO-Changelog: Umsetzung Briefing vom 10.12.2026

Interne Datei (nicht veröffentlicht). Alle Änderungen sind lokal committet, je Arbeitspaket ein Commit (`git log`). **Noch nicht gepusht.**

## 1. Neue Seiten (EN / DE, jeweils mit hreflang en/de/x-default in beide Richtungen)

| Paket | EN | DE | Schema |
|---|---|---|---|
| P1.1 Hub | `/whale-watching-timor-leste.html` | `/de/wale-beobachten-timor-leste.html` | Article, FAQPage, BreadcrumbList |
| P1.3 Saisonbericht | `/timor-leste-whale-season-2026-report.html` | `/de/timor-leste-walsaison-2026-bericht.html` | Article, Dataset |
| P1.5 Pottwale | `/sperm-whales-timor-leste.html` | `/de/pottwale-timor-leste.html` | Article, FAQPage |
| P1.6 Richtlinien | `/whale-watching-guidelines-timor-leste.html` | `/de/whale-watching-richtlinien-timor-leste.html` | Article, FAQPage |
| P1.4 Vergleich | `/where-to-swim-with-blue-whales.html` | `/de/wo-mit-blauwalen-schwimmen.html` | Article, FAQPage |
| P1.7 Anreise | `/getting-to-dili.html` | `/de/anreise-dili.html` | Article, FAQPage |
| P1.8 Über uns | `/about.html` | `/de/ueber-uns.html` | AboutPage, Person ×2 (`#gerret`, `#bennet`) |
| P0.2 AGB | `/terms.html` | `/de/reisebedingungen.html` | WebPage |
| P2 | `/404.html` (zweisprachig, noindex) | | |

Neu gebaut unter **gleicher URL**: `/timor-leste-whale-season.html` und `/de/timor-leste-walsaison.html` (P1.2). Monatstabelle, Migration, Logbuch-Grafik und FAQ; `datePublished` bleibt erhalten.

## 2. Weiterleitungen (P0.3)

GitHub Pages kann keine Server-301. Übergangslösung: HTML-Stub mit `<meta http-equiv="refresh" content="0">`, Canonical aufs Ziel und `noindex`. Echte 301-Regeln liegen bereit in `_redirects` (Netlify/Cloudflare Pages) und `tools/cloudflare-redirects.csv` (Cloudflare Bulk Redirects). Quelle für alle drei: `tools/build_redirects.py`.

| Alt | Neu |
|---|---|
| `/timor-leste-blue-whale-2027.html` | `/timor-leste-blue-whale.html` |
| `/de/timor-leste-blue-whale-2027.html` | `/de/timor-leste-blue-whale.html` |
| `/timor-leste.html` | `/timor-leste-blue-whale.html` |
| `/blog/blog1.html` … `blog8.html` | jeweiliger Artikel bzw. `/blog/` |
| `/blog/malaira-dengue-papua.html` (Tippfehler) | `/blog/malaria-dengue-papua.html` |
| `/de/blog/malaira-dengue-papua.html` | `/de/blog/malaria-dengue-papua.html` |
| `/review/` | Google-Bewertungsseite (302, Kurzlink) |

Alle internen Links zeigen direkt auf die neuen URLs.

## 3. Änderungen an bestehenden Seiten

**Seitenweit**
- Navigation EN/DE: Dropdown „Timor-Leste“ (Touren, Whale Watching, Saison, Schwimm-Guide, Saisonbericht, Anreise); Blog-Link auf `/blog/`; „Über uns“ im mobilen Menü.
- Footer EN/DE: Whale Watching, Über uns, YouTube, AGB als echter Link statt Popup.
- `analytics.js`: GA4 lädt **erst nach Einwilligung** (vorher wurde gtag.js schon vor dem Opt-in geladen). Neue Events, siehe OWNER-TODO C2.
- `language-switcher.js`: nutzt die hreflang-Links der Seite, Fallback auf die bisherige Tabelle.
- WebP: 306 WebP-Dateien erzeugt (27,8 MB kleiner); 280 Bilder auf 32 Seiten als `<picture>` mit WebP und JPG-Fallback. Hero-Bilder nie `lazy`.
- Meta-Descriptions ≤ 155 Zeichen auf 22 Seiten (Startseiten, Timor-Seiten, alle Blogartikel).
- `twitter:card` auf 12 Seiten ergänzt, auf denen es fehlte.
- `_config.yml`: interne Dateien (Search-Console-CSVs, docs, tools, Markdown-Dateien, Skripte) werden nicht mehr veröffentlicht.
- `llms.txt` neu: aktuelle Preise 2027 (die alten 2026-Preise waren falsch), alle neuen Seiten, Logbuchzahlen, kein Keyword-Stuffing mehr.
- `sitemap.xml`: neu über `tools/build_sitemap.py` (lastmod aus Git, hreflang-Alternates, keine Stubs/noindex). `generate-sitemap.ps1` entfernt.

**Einzelne Seiten**
- `/` und `/de/`: Organization-Schema erweitert (Logo als ImageObject, Gründer, Sprachen, areaServed Timor-Leste/Indonesien, `sameAs` YouTube). **Titeltest:** „Blue Whales in Timor-Leste & Expeditions in Indonesia“ / „Blauwale in Timor-Leste & Expeditionen in Indonesien“ (vorher „Private Expeditions in Timor Leste & Indonesia“). Der im Briefing vorgeschlagene Titel hätte 82 Zeichen gehabt. Kontextlinks auf Hub und Über uns.
- `/timor-leste-blue-whale.html` (EN/DE): Richtlinien-Block (#guidelines / #richtlinien), Angebote mit `validFrom`/`validThrough` (2026-12-01 bis 2027-11-30), **kein** `aggregateRating` (Google-Bewertungen dürfen nicht selbst ausgezeichnet werden), Related-Kachel zum Hub, FAQ-Link zum Hub. **Titel unverändert** (rankende Seite).
- `/blue-whale-swimming-timor-leste.html` (EN/DE): neuer Abschnitt „Richtlinien 2026“ samt Inhaltsverzeichnis-Eintrag, Related-Kachel zum Hub. **Titel und Inhalt sonst unverändert** (stärkste Seite: 469 Klicks / 6 Monate).
- Impressum, Datenschutz (EN/DE): Canonical, hreflang, aussagekräftige Titel und Descriptions.
- FAQ, Papua, Flores, Blog „Blue whales and culture“, Blog „Arrival“ (EN/DE): je ein Kontextlink zum Hub bzw. zur Anreise-Seite.
- Malaria-Artikel: Dateiname korrigiert (siehe Weiterleitungen).

**Bewusst nicht geändert**
- Titel der rankenden Seiten (Buchungsseite DE mit 63 Zeichen, Blog „culture“ EN mit 65 Zeichen, Nabire DE mit 63 Zeichen). Google kürzt nach Pixelbreite; das Risiko eines Rankingverlusts ist größer als der Nutzen.
- Gruppengröße „5 Gäste“: wartet auf eure Bestätigung (OWNER-TODO A1).
- CSS-Hintergrund-Heros auf Papua/Flores/Asmat/Korowai: ohne WebP, weil `image-set()` in älteren Browsern das Bild ganz ausblenden würde.

## 4. Abnahme-Checkliste (Briefing Abschnitt 4)

Geprüft mit `python tools/check_site.py` (64 öffentliche Seiten): **0 Fehler**, 5 Warnungen (die vier bewusst belassenen Titel und die 404-Seite ohne Canonical, was korrekt ist).

| Punkt | Status |
|---|---|
| Jede Seite genau ein `<h1>` | ✔ |
| Canonical zeigt auf die Seite selbst | ✔ (alle indexierbaren Seiten) |
| hreflang en/de/x-default vorhanden und gegenseitig | ✔ |
| JSON-LD valide (parst) | ✔. Zusätzlich bitte stichprobenartig im [Rich Results Test](https://search.google.com/test/rich-results) prüfen (Hub, Buchungsseite, Saisonbericht). |
| Keine kaputten internen Links und Bildpfade | ✔ |
| Alle `<img>` mit `alt` | ✔ |
| Title ≤ 60 / Description ≤ 155 | ✔ außer den vier bewusst belassenen Titeln |
| Keine doppelten Titles/Descriptions | ✔ |
| Sitemap = alle indexierbaren Seiten, keine Stubs | ✔ (64 URLs) |
| Alte URLs leiten weiter | ✔ per Stub (dauerhafte Lösung, da nur GitHub Pages; OWNER-TODO C1) |
| Analytics erst nach Einwilligung | ✔ |
| Keine erfundenen Fakten | ✔. Unbestätigtes steht nur als `TODO OWNER` im HTML-Kommentar. |
| Lighthouse / Core Web Vitals | **Hier nicht ausführbar** (kein Browser in dieser Umgebung). Nach dem Deploy: PageSpeed Insights für `/`, `/timor-leste-blue-whale.html` und `/whale-watching-timor-leste.html`. Erwartung: besseres LCP durch WebP und Preload der Hero-Bilder. |

## 5. Nach dem Deploy in der Search Console einreichen

1. Sitemap neu einreichen: `https://twinexpeditions.com/sitemap.xml`
2. URL-Prüfung → „Indexierung beantragen“ (in dieser Reihenfolge):
   - https://twinexpeditions.com/whale-watching-timor-leste.html
   - https://twinexpeditions.com/de/wale-beobachten-timor-leste.html
   - https://twinexpeditions.com/timor-leste-whale-season.html
   - https://twinexpeditions.com/de/timor-leste-walsaison.html
   - https://twinexpeditions.com/timor-leste-whale-season-2026-report.html
   - https://twinexpeditions.com/de/timor-leste-walsaison-2026-bericht.html
   - https://twinexpeditions.com/sperm-whales-timor-leste.html
   - https://twinexpeditions.com/de/pottwale-timor-leste.html
   - https://twinexpeditions.com/whale-watching-guidelines-timor-leste.html
   - https://twinexpeditions.com/de/whale-watching-richtlinien-timor-leste.html
   - https://twinexpeditions.com/where-to-swim-with-blue-whales.html
   - https://twinexpeditions.com/de/wo-mit-blauwalen-schwimmen.html
   - https://twinexpeditions.com/getting-to-dili.html
   - https://twinexpeditions.com/de/anreise-dili.html
   - https://twinexpeditions.com/about.html
   - https://twinexpeditions.com/de/ueber-uns.html
   - https://twinexpeditions.com/timor-leste-blue-whale.html (geändert)
   - https://twinexpeditions.com/blue-whale-swimming-timor-leste.html (geändert)
   - https://twinexpeditions.com/blog/malaria-dengue-papua.html (neue URL)
3. Nach 2–4 Wochen unter „Seiten“ prüfen: Die alten URLs sollten als „Seite mit Weiterleitung“ bzw. „Alternative Seite mit richtigem kanonischen Tag“ erscheinen.
4. Nach 4–6 Wochen: CTR der Startseite vor/nach dem Titeltest vergleichen (Leistung → Seiten → `/` → Datumsvergleich).

## 6. Werkzeuge für die Zukunft

| Skript | Zweck |
|---|---|
| `tools/check_site.py` | Abnahmeprüfung vor jedem Deploy |
| `tools/build_sitemap.py` | Sitemap neu bauen |
| `tools/build_redirects.py` | Weiterleitungstabelle → Stubs, `_redirects`, Cloudflare-CSV |
| `tools/make_webp.py` / `tools/wrap_webp.py` | WebP erzeugen / in `<picture>` einbinden (beides idempotent) |
| `tools/shell.py` | Gemeinsames Seitengerüst (Head, hreflang, Schema, Navigation) für neue Seiten |
| `tools/build_legal_pages.py` | AGB-Seiten aus `agb*.html` |

## 7. Nachtrag 10.12.2026 (nach Rückmeldung)

- Genauer Zeitraum der Saison 2026 auf allen Seiten entfernt (Fließtext, FAQ, Meta-Descriptions, Diagrammunterschriften, Zitierhinweis, Dataset `temporalCoverage` jetzt „2026“). Die Stat-Kachel im Saisonbericht zeigt stattdessen „18 % der Tage mit Pottwalen“. Die Prozente bleiben; eine Tagesanzahl steht weder auf der Seite noch im Quelltext.
- Adresse überall „Immenstraße 13, 14542 Werder (Havel)“.
- Kein Cloudflare: Die Weiterleitungs-Stubs bleiben dauerhaft.
- Blauwal-AGB (EN/DE, Footer-Popup, `/terms.html`, `/de/reisebedingungen.html`): 30 % Anzahlung reserviert die Termine, alternativ Vollzahlung. Buchungsseite EN/DE: neue FAQ „How do I pay?“ / „Wie bezahle ich?“, auch im FAQPage-Schema.
- Datenschutzerklärung (EN/DE, Footer-Popups): Abschnitt 2 „Hosting“ mit GitHub Pages statt Cloudflare/Strato-Hosting; Strato nur Domain/DNS.

## 8. Offene Punkte

Siehe `OWNER-TODO.md`, vor allem **A1 (Gruppengröße/Richtlinien)** und **A2 (AGB-Zahlungswege, Datenschutz: Cloudflare raus, GitHub Pages rein)**.
