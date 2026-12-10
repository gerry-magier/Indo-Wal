# OWNER-TODO: was nur ihr liefern oder entscheiden könnt

Stand: 10.12.2026. Interne Datei, wird über `_config.yml` nicht veröffentlicht.
Alle offenen Stellen sind im HTML als `<!-- TODO OWNER … -->` markiert (für Besucher unsichtbar). Finden: im Editor nach `TODO OWNER` suchen.

Priorität: **A** = vor dem nächsten Deploy bzw. vor Buchungsstart 2027 · **B** = in den nächsten Wochen · **C** = wenn Zeit ist

---

## A: Rechtliches und Fakten, die auf der Seite stehen

### A1. Gruppengröße und Richtlinien 2026 (P0.1)
Auf der Seite steht weiter „höchstens fünf Gäste“ und „wir beide sind mit euch im Wasser“. Das habe ich **nicht geändert**, weil die Richtlinien 2026 die Zahl der Schwimmer und Guides im Wasser regeln könnten. Bitte klären und mir die Werte geben:
- Gäste an Bord (max.)
- Schwimmer gleichzeitig im Wasser (max.), ggf. pro Guide
- Guides im Wasser
- Annäherungsabstand Boot und Schwimmer, maximale Begegnungsdauer
- **Bitte das Originaldokument der Richtlinien schicken** (PDF oder Link). Dann trage ich die Werte als Tabelle in `/whale-watching-guidelines-timor-leste.html` ein.

Betroffene Stellen (alle mit TODO markiert oder unten aufgelistet): Buchungsseite EN/DE (Meta-Description, JSON-LD `eligibleQuantity maxValue 5`, Hero, Facts-Bar, Preis, FAQ, „Small groups“), Schwimm-Guide EN/DE, Startseite EN/DE („höchstens fünf Gäste“, Ticks), FAQ EN/DE, Hub, Richtlinien-Seite, Über uns, `script.js` (Texte im Buchungsformular, Zeilen um 574 und 839), `llms.txt`, Blog „Blue whales and culture“, Gäste-Dropdowns im Formular.

### A2. Impressum, AGB, Datenschutz (keine Rechtsberatung; bitte prüfen lassen)
- ~~Adresse uneinheitlich~~ **Erledigt:** überall „Immenstraße 13, 14542 Werder (Havel)“ (Impressum, Datenschutz, Footer-Popups, EN/DE).
- **AGB:** Preise in Euro, auf der Seite aber primär US-Dollar; Rechtswahl Timor-Leste. **Erledigt:** Die Blauwal-AGB nennen jetzt 30 % Anzahlung (sichert die Termine) oder sofortige Vollzahlung (Papua/Flores hatten das schon). Offen siehe B3. Die verbindlichen AGB stehen jetzt als eigene Seite unter `/terms.html` und `/de/reisebedingungen.html` (gebaut aus `agb*.html`). Die alte Kopie im Footer-Popup ist veraltet.
- **EU-OS-Plattform-Link** (Online-Streitbeilegung) im Footer-Impressum: Die Plattform wurde 2025 eingestellt, also Link entfernen oder ersetzen.
- **Datenschutzerklärung, erledigt:** Abschnitt 2 heißt jetzt „Hosting“; Cloudflare ist raus, GitHub Pages drin, Strato steht nur noch für Domain/DNS (Seiten EN/DE und Footer-Popups). Bitte den Abschnitt einmal rechtlich gegenlesen lassen. **Noch nicht erwähnt** sind **Web3Forms** (Anfrageformular, die wichtigste Datenerhebung) und **PayPal** (Zahlungsart). Beides sollte rein.
- USt-IdNr. im Impressum, falls vorhanden bzw. nötig.

### A3. Saisonbericht 2026
- Anzahl der Ausfahrtstage: Im Briefing steht 18, die Logbuch-Prozente passen zu **17**. Bitte bestätigen. (Auf der Seite stehen nur Prozente, wie gewünscht.)
- Tage mit Abbruch oder Verkürzung wegen Wetter (Zahl).
- Die 2–3 besten Tage (Datum und was passiert ist).
- Tageslogbuch (Datum, Arten, im Wasser ja/nein, Wetter) für eine Wochentabelle auf der Saison-Seite.

### A4. Fotos mit Personen
- `wircrew.jpg` (Über uns): Namen der beiden Männer und ihr Einverständnis, sonst Foto tauschen.
- Crew-Fotos (crew-1, crew-2): Einverständnis der Crew; Namen und kurze Vorstellung nur mit Zustimmung.

---

## B: Inhalte, die die Seiten deutlich stärker machen

### B1. Über uns (`/about.html`, `/de/ueber-uns.html`)
- Je 1–2 persönliche Sätze (Hintergrund, was ihr vorher gemacht habt) und ein gutes Foto von euch beiden.
- Zertifikate: Freediving-Level, Erste Hilfe, Rettungsschwimmer usw. (nur echte, mit Organisation).
- Formulierung „Crew wird fair bezahlt“ bestätigen oder streichen.

### B2. Boot und Sicherheit (von euch für Januar 2027 angekündigt)
Boot (Typ, Länge, Motor), Sicherheitsausrüstung (Westen, Erste Hilfe, Funk, Sauerstoff?), Schatten/Dach, Toilette. Kommt auf Hub, Buchungsseite und in die Packliste.

### B3. Buchung und Zahlung (P3.7)
- **Erledigt:** 30 % Anzahlung sichert die Termine, alternativ sofortige Vollzahlung (Blauwal-AGB EN/DE, Footer-Popup, neue FAQ „Wie bezahle ich?“ auf der Buchungsseite EN/DE).
- Offen: ein festes Datum für die Restzahlung (z. B. wie bei Papua/Flores „60 Tage vor Beginn“). Derzeit steht „spätestens vor Tourbeginn“. Beachten: Die Stornogebühr bis 60 Tage vorher beträgt 50 %, also mehr als die Anzahlung.
- Zahlungswege (Überweisung, Wise, PayPal, bar?).
- Wetterregel: Was passiert bei Absage wegen Wetter: Ersatztag, Gutschrift, Erstattung?
- Regel für Tage ohne Wale (es gibt keine Garantie; das sollte klar dastehen).
Danach ergänze ich auf der Buchungsseite einen Block „Buchung und Zahlung“ inklusive FAQ.

### B4. Anreise Dili (`/getting-to-dili.html`, `/de/anreise-dili.html`)
Aktuelle Visaregel mit offizieller Quelle, SIM-Anbieter und Preis, Geldautomaten/Kartenzahlung, 2–3 Hotelempfehlungen, Bestätigung „keine Druckkammer in Timor-Leste“. Flugverbindungen vor jeder Saison prüfen.

### B5. Vergleichsseite „Wo mit Blauwalen schwimmen“
Saison und Rechtslage je Land (Sri Lanka, Azoren, Mexiko, Chile, Australien, Malediven) prüfen und Quellen verlinken. Bis dahin ist der Text bewusst vorsichtig formuliert.

### B6. Pottwal-Seite
Was sagen die Richtlinien 2026 konkret zum Schwimmen mit Pottwalen?

### B7. Walsaison-Seite
Jede Zeile der Monatstabelle bestätigen; Zeitraum der Nordwanderung (Juni–August?) aus eigener Erfahrung oder Quelle; die stärksten Wochen 2026.

---

## C: Konten, Tracking, Off-Page

### C1. Weiterleitungen (bestätigt: nur Strato + GitHub Pages, kein Cloudflare)
GitHub Pages kann keine echten 301. Die HTML-Weiterleitungsseiten (sofortiger Meta-Refresh, Canonical aufs Ziel, noindex) sind deshalb die **dauerhafte** Lösung; Google behandelt sie in der Praxis wie eine Weiterleitung. **Die Stub-Dateien nicht löschen.** `_redirects` und `tools/cloudflare-redirects.csv` liegen nur für einen eventuellen späteren Hosterwechsel bereit.

### C2. Google Analytics 4: Key Events markieren
Neue Events (werden nur nach Cookie-Einwilligung gesendet):

| Event | Wann |
|---|---|
| `generate_lead` | Formular erfolgreich gesendet (Parameter `request_mode`: contact / booking / shared) |
| `open_request_form` | Klick auf einen Anfrage-Button |
| `select_dates` | Zeitraum im Kalender gewählt (`days`, `start_month`) |
| `contact_whatsapp` | Klick auf einen WhatsApp-Link (`link_location`) |
| `contact_email` | Klick auf eine E-Mail-Adresse |

In GA4: *Verwaltung → Datenanzeige → Ereignisse*. Sobald `generate_lead`, `contact_whatsapp` und `contact_email` dort einmal auftauchen (bis zu 24 h nach dem ersten Auslösen), den Schalter **„Als Schlüsselereignis markieren“** setzen. Optional `request_mode` und `link_location` unter *Benutzerdefinierte Definitionen* als Dimension anlegen.

### C3. Search Console (nach dem Deploy)
- Sitemap `https://twinexpeditions.com/sitemap.xml` neu einreichen.
- URL-Prüfung → „Indexierung beantragen“ für die neuen Seiten (Liste in `SEO-CHANGELOG.md`).
- Startseiten-Titel wurde getestet geändert (siehe Changelog): nach 4–6 Wochen die CTR der Startseite vergleichen.

### C4. Bewertungen und Profile
- Kurzlink für Bewertungen: `https://twinexpeditions.com/review/` führt zu Google Maps. Nach jeder Tour per WhatsApp schicken.
- TripAdvisor: Profil anlegen? Dann Link schicken: Ich aktiviere `/tripadvisor/` und ergänze `sameAs`.
- Instagram oder andere Profile: Links schicken, kommen in Footer und `sameAs`.
- Eine Domain-E-Mail (z. B. hello@twinexpeditions.com) wirkt seriöser als Gmail, vor allem für die Presse.

### C5. Warteliste Open Trips
Existiert bereits: Button „Join the waitlist“ → Formular-Modus `shared` → E-Mail über Web3Forms mit Betreff „Shared Trip Interest / Waitlist“. Sobald die Open-Trip-Termine 2027 feststehen, alle Anfragen dieses Betreffs anschreiben.

### C6. YouTube
Video-ID eines guten Blauwal-Videos schicken. Dann bette ich es im Saisonbericht und auf dem Hub ein (mit VideoObject-Schema, Laden erst nach Klick).

### C7. Entwürfe
`_drafts/` enthält drei Artikel (EN+DE) und einen Pressetext. Die TODOs darin beantworten, dann baue ich sie als Seiten. Themenplan: `content-plan.md`.

### C8. Interne Dateien im Repo
Die CSV-Exporte aus der Search Console (`seo for claude/`) und `docs/` werden nicht mehr veröffentlicht, liegen aber weiter im Git-Repo. **Wenn das Repo öffentlich ist**, sind sie auf GitHub sichtbar. Dann besser aus dem Repo entfernen oder das Repo privat schalten (GitHub Pages geht mit privaten Repos nur mit einem bezahlten Plan).
