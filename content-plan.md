# Content plan: Twin Expeditions (as of 10 Dec 2026)

Internal working document; excluded from the site build via `_config.yml`.

Principles: answer one real question per article; only our own observations and checkable sources; publish EN and DE together, with hreflang; link every new article to the hub [/whale-watching-timor-leste.html](whale-watching-timor-leste.html) and to the booking page; no keyword stuffing.

The first three ideas are written as drafts in [`_drafts/`](_drafts/). Jekyll never publishes folders that start with an underscore, so the drafts stay offline until they are moved over and built as HTML pages.

| # | Working title (EN / DE) | Search intent / main query | Angle | Owner input needed | Status |
|---|---|---|---|---|---|
| 1 | How many days should you book for blue whales? / Wie viele Tage für Blauwale buchen? | "how many days blue whale timor", planning before booking | Our 2026 logbook: 53% of days with blue whales, about a third of days with neither blue nor sperm whale; why we recommend 3+ days; honest about the limits of the figures | Confirm recommendation, any day-by-day patterns | **Draft:** `_drafts/how-many-days-blue-whales.en.md` / `.de.md` |
| 2 | What to pack for a whale day in Timor-Leste / Packliste für einen Waltag in Timor-Leste | "what to bring whale watching / snorkelling trip" | Practical list based on what is and isn't included | Water temperature, wetsuit recommendation, toilet on board, shade | **Draft:** `_drafts/packing-list-whale-day.en.md` / `.de.md` |
| 3 | Pilot whales and dolphins off Dili / Grindwale und Delfine vor Dili | "pilot whales timor leste", "dolphins dili" | The other half of the logbook: pilot whales 53%, dolphins 59% of days | Which species exactly (pilot whale species, dolphin species), own photos/videos, memorable moments | **Draft:** `_drafts/pilot-whales-dolphins-dili.en.md` / `.de.md` |
| 4 | Snorkelling or freediving with blue whales: what level do you need? / Schnorcheln oder Freitauchen mit Blauwalen: welches Level brauchst du? | "do I need to freedive to swim with whales" | Honest fitness check, how a drop works, what the whale does | Your own freediving level/certification, guest examples | Idea |
| 5 | Atauro Island: where our crew comes from / Atauro: die Insel unserer Crew | "atauro island", "atauro timor leste" | Village life, getting there from Dili, combining with whale days | Crew consent, photos, how to get there (ferry/boat), accommodation | Idea |
| 6 | Seasickness on a whale boat: what helps / Seekrankheit auf dem Walboot | "seasickness whale watching" | Practical tips, sea conditions in Oct/Nov (link to season page) | How rough the strait usually is, what guests did | Idea |
| 7 | Filming blue whales with a GoPro / Blauwale mit der GoPro filmen | "gopro settings underwater whales" | Settings, light, distance, why no flash/drone near whales (guidelines) | Your settings, before/after clips, drone rules confirmed | Idea |
| 8 | Season report 2027 (published during and after the season) / Saisonbericht 2027 | "timor leste whale season 2027" | Same method as 2026, so the figures can be compared | Logbook 2027 | Planned for Oct–Nov 2027 |
| 9 | From Flores to Timor-Leste overland / Über Land von Flores nach Timor-Leste | "kupang to dili bus", "flores to timor" | Our own route Kupang → Dili, combinable with the Flores expedition | Current bus operator, border procedure, prices | Idea |
| 10 | Why we don't chase whales: our rules on the water / Warum wir Walen nicht hinterherfahren | "ethical whale swimming" | Explains the 2026 guidelines in practice, with examples of days we stayed on board | Your own examples; check against the final guidelines | Idea |
| 11 | Dili in two days: before or after your whale trip / Dili in zwei Tagen | "things to do in dili" | Cristo Rei, markets, food, bemos; links to getting-to-dili | Your recommendations (restaurants, viewpoints) | Idea |
| 12 | Sperm whales vs blue whales: how to tell them apart from the boat / Pottwal oder Blauwal? | "sperm whale vs blue whale blow" | Blow shape, dive behaviour, what we saw in 2026 (18% sperm whale days) | Own photos of both blows | Idea |

## Publishing order (suggestion)

1. #1 and #2 before bookings open for 2027 (they support booking decisions).
2. #3 and #12 in Q1 2027 (species content strengthens the hub).
3. #4 and #10 before the season.
4. #8 live during the 2027 season (weekly updates, final report afterwards).

## Technical checklist for every new article

- Build with the same template (tools/shell.py): canonical, hreflang en/de/x-default in both directions, Article schema with the author IDs `…/about.html#gerret` and `#bennet`, BreadcrumbList.
- Title ≤ 60 characters, description ≤ 155 characters, write "Timor-Leste" with a hyphen.
- One link from the hub or a related page to the new article, and from the article to the booking page.
- Update `sitemap.xml` (`tools/build_sitemap.py`), then run `tools/check_site.py`.
