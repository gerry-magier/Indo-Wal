# Beyond the Season – Atauro-Expedition (Juli 2027): offene Punkte

Interne Datei (liegt in `docs/`, wird nicht verlinkt). Stand: 24.12.2026.

## Wo was steht (zum späteren Anpassen)

| Was | Datei(en) |
|---|---|
| Expeditionsseite EN / DE | `beyond-the-season-atauro.html`, `de/beyond-the-season-atauro.html` |
| Styles der Seite | `atauro-expedition.css` |
| Formular-Logik, WhatsApp-Nummer, E-Mail, Termin-Texte in den Nachrichten | `atauro-expedition.js` (Objekt `CONFIG` ganz oben, Texte in `T`) |
| Teaser Startseite EN / DE | `index.html`, `de/index.html` (Block `bts-teaser`) |
| Cross-Promo Blauwal-Seite EN / DE | `timor-leste-blue-whale.html`, `de/timor-leste-blue-whale.html` (Block `bts-promo`, vor dem Closer) |
| Navigation | `navbar.html`, `de/navbar.html` (Timor-Leste-Dropdown + Mobilmenü) |
| Styles Teaser/Promo | `brand.css` (letzter Abschnitt) |
| FAQ-Strukturdaten | JSON-LD `FAQPage` im `<head>` beider Seiten, muss bei Textänderungen im FAQ mitgezogen werden |

Termine und Preise stehen an mehreren Stellen (Hero, Fakten-Leiste, Preisblock, FAQ, Formular, Closer, Teaser, Promo, JSON-LD, `llms.txt`). Bei einer Änderung im Editor nach `July 2027`, `Juli 2027`, `1,100` und `1.100` suchen.
In den Seiten sind die offenen Stellen mit `<!-- TODO OWNER ATAURO … -->` markiert.

## Geklärt (24.12.2026, eingearbeitet)

- 5 Tage / 4 Nächte
- Rücktransfer nach Dili ist inklusive
- Kein Mindestalter; man sollte sich im Wasser fit fühlen (FAQ)
- Genehmigungen liegen vor; werden auf der Website nicht thematisiert
- Zahlung/Storno wie Blauwal-Tour: 30 % Anzahlung oder Vollzahlung, PayPal/Überweisung, Storno ab 60 Tage vor Start 50 %, danach 100 %
- Gemeinsame Gruppe findet auch statt, wenn sie nicht voll ist
- Private Gruppe: pauschal US$5.500, auch bei weniger als fünf Personen
- Fotos sind von Atauro, Einverständnis liegt vor; „Fishing Women of Adara“ und die Späher dürfen so genannt werden; Datenschutzerklärung deckt WhatsApp/E-Mail ab

Annahme von mir, bitte kurz prüfen: Unter „Nicht inklusive“ stehen jetzt wie bei der Blauwal-Tour auch Trinkgeld und Reiseversicherung.

Standort: Basis ist Berau (Unterkunft, Essen, Dorfleben), Adara ist ein Ausflugsziel (Fishing Women of Adara).

Bitte bestätigen: In welchem Dorf sind atauro-spearfishers, atauro-fisherwoman, atauro-huts, carving-wooden-goggles, wooden-goggles-try-on und fisherman-with-spear entstanden? Im Abschnitt „Das Leben in Berau“ stehen jetzt nur atauro-huts und spearfisher-reef.

Noch zu tun: einmal eine echte Test-Bewerbung per WhatsApp und E-Mail an euch selbst schicken.
## Fehlende Medien

- Gästehaus in Berau (Basis): außen, ein Zimmer, Gemeinschaftsbereich (in der lokalen Vorschau als gestrichelter Platzhalter sichtbar, live ausgeblendet)
- Eine typische Mahlzeit im Dorf
- Blick von einem erhöhten Punkt auf Atauro aufs Meer (für den Späher-Abschnitt; aktuell eine Grafik)
- Berau selbst: Dorf, Strand, Boote. Drohnenvideos vom Dorf kommen von Gerret (angekündigt 24.12.2026), einbauen im Abschnitt „Das Leben in Berau“ und ggf. als Hero/Closer-Video (keine Adara-Fotos für Berau verwenden)
- Die Fishing Women of Adara (nur mit Einverständnis)
- Kurzes Video (10–20 s) vom Dorf oder vom Fischerboot, für den Hero geeignet (Querformat + Hochformat, ohne Ton)
- Langusten-Fang / Kokosnussernte / Grillen am Strand (optional)
- Nach der Expedition: echte Juli-Aufnahmen, die die Fotos aus Oktober/November ersetzen


## Blauwal-Seite: neues Anfrageformular (24.12.2026)
- Inline-Formular #request auf timor-leste-blue-whale.html (EN/DE), Logik in timor-request.js, Styles gemeinsam mit Atauro in request-form.css.
- Kalender bleibt; script.js meldet die Auswahl per Event twin:selection. Senden über Web3Forms (gleicher Key und gleiche Betreffzeilen wie das Popup), dazu WhatsApp mit fertiger Nachricht.
- Alle Anfrage-Buttons auf der Seite führen zum Formular, das alte Popup bleibt nur als Rückfall im HTML.
- Test: node tests/e2e/timor-request.e2e.mjs
- Vor dem Livegang einmal echte Anfrage über das Formular senden (lokal geht sie wirklich raus).


## Drohnenmaterial (25.12.2026)
- Quelle: Desktop\Video Timor\Drohne, DJI_0375–0405 (22.–25.11.2026).
- Eingebaut: Berau-Abschnitt = Loop aus DJI_0401 (assets/video/atauro/berau-village-720/1280.mp4, Poster berau-village-drone) + Standbild Bucht DJI_0404 (berau-bay-boats). Abschluss = Standbild Boot mit Flagge DJI_0402 (atauro-boat-flag).
- Annahme: DJI_0399–0405 zeigen Berau. Falls Adara: im Berau-Abschnitt austauschen.
- Noch ungenutzt, sehr stark: Wal-Drohnenclips DJI_0389, 0391, 0392, 0393, 0397 (Blas von oben, Fluke) – Kandidaten für die Blauwal-Seite.
- Kinder-Clips (DJI_0400, 0405) bewusst nicht verwendet.

- Update 25.12.: Berau-Loop ist jetzt eine Montage aus 7 ruhigen Szenen (Bucht DJI_0404@31.5, Dorf DJI_0402@10.5, Dächer DJI_0401@40.5, Kirche DJI_0402@25.5, Fußballplatz DJI_0401@66, Boot DJI_0399@136, DALLU DJI_0399@160.5), je 3,6 s mit Überblendung, ausgewählt per Bewegungsmessung. Standbild unten: atauro-dallu-cliffs. Bestätigt: alles Berau. Platzhalter für fehlende Fotos entfernt, mehr Material vom Dorf gibt es nicht.
