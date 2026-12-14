# Blue Whale Challenge

An estimation quiz with nine questions about the pygmy blue whale. It sits on the swimming pages, between the preparation section and the offers:

- EN: `/blue-whale-swimming-timor-leste.html#blue-whale-challenge`
- DE: `/de/blauwale-schwimmen-timor-leste.html#blue-whale-challenge`

The quiz needs no backend. Without one, or without analytics consent, it runs in **local mode**: everything stays in the browser's sessionStorage and nothing is sent. Answers are only saved to the database once a Supabase project is configured (see *Setup*) **and** the visitor has accepted analytics cookies.

---

## 1. Files

| File | Purpose |
|---|---|
| `assets/quiz/bwq-questions.js` | **Content.** Quiz version, the 9 questions (reference value, range, unit, evidence type, sources, EN/DE texts, graphic spec), title bands. |
| `assets/quiz/bwq-i18n.js` | UI strings EN/DE, unit names. |
| `assets/quiz/bwq-core.js` | **Pure logic.** Scoring, deviation, feedback choice, locale number parsing and formatting, summary. No DOM. |
| `assets/quiz/bwq-graphics.js` | Proportional SVG comparison graphics (bars, grid, timeline, circles). |
| `assets/quiz/bwq-tracker.js` | Consent check and an offline-safe send queue (sessionStorage, retry with backoff, idempotent). |
| `assets/quiz/bwq-config.js` | Backend config: `supabaseUrl`, `anonKey`, `requireConsent`. Empty means local mode. |
| `assets/quiz/bwq-app.js` | UI controller: views, resume, language switch, sharing, finale. |
| `assets/quiz/bwq.css` | Section styles (scoped to `.tx .bwq`). |
| `admin/quiz/index.html`, `assets/quiz/admin/*` | Admin dashboard (`/admin/quiz/`, noindex). |
| `supabase/migrations/20261214120000_blue_whale_challenge.sql` | Complete DB schema, functions, grants, seed. |
| `tests/quiz/*.test.mjs` | Unit tests plus backend tests (real Postgres via PGlite). |
| `tests/e2e/quiz.e2e.mjs` | Browser tests (headless Chrome, DevTools protocol). |

Changed existing files: the two swimming pages (section plus 2 head tags), `cookies.js` (one sentence in the analytics description), `_config.yml` (excludes), `.gitignore` (node_modules).

The public page loads about 60 KB of uncompressed JS/CSS as ES modules. There are no libraries and no external requests unless a backend is configured.

### Changing content

- Texts, sources, graphics: edit `bwq-questions.js`.
- **Reference value, range, unit or order changed:** raise the question's `version`, or set a new `QUIZ_VERSION`. Add matching rows to `quiz_questions` (and `quiz_versions`) in a new migration. The server scores against its own copy, not the browser's, so both copies must match. `tests/quiz/backend.test.mjs` checks that they agree.

---

## 2. Scoring

```
points    = round(100 × min(guess/ref, ref/guess))   guess 0 -> 0 points
deviation = (guess − ref) / ref × 100                (signed, %)
total     = Σ points (max. 900); estimation score = total / 900
```

- For ranges, the midpoint is scored and the range is shown.
- Titles: 0–449 Ocean Explorer · 450–629 Ocean Adventurer · 630–809 Blue Whale Enthusiast · 810–900 Ocean Giant Expert.
- German titles: Auf Entdeckungstour · Hochseetauglich · Blauwal-Fan · Profi für Meeresriesen.

---

## 3. Database (Supabase / PostgreSQL)

All tables have RLS enabled and **no policies**, so browsers cannot read or write them directly. Visitors can only call four `SECURITY DEFINER` functions. These validate the input, calculate the score on the server and are idempotent.

| Table | Content |
|---|---|
| `quiz_versions`, `quiz_questions` | Versioned question set (server-side reference values). |
| `quiz_sessions` | One row per game: random UUID, version, status `started/completed`, score, accuracy, duration, device category, language `en/de`, server timestamps. |
| `quiz_answers` | One row per answer, saved on submit: guess, reference snapshot, unit, points, signed deviation, time to answer, language. `unique(session_id, question_id)` and `unique(session_id, question_position)`. |
| `quiz_events` | `quiz_started`, `answer_submitted`, `quiz_completed`, `quiz_restarted`, `results_shared`, `expedition_cta_clicked` (metadata ≤ 400 characters). |
| `quiz_admins` | Allowlist of Supabase Auth users who may open the dashboard. |
| `quiz_settings` | `retention_months` = 12, `abandon_minutes` = 30. |
| `bwq_private.rate_limits`, `.salts` | Rate limiting via a salted hash that rotates daily. Deleted after 2 days. No IPs stored. |

**Public RPCs (role `anon`):**

- `bwq_start_session`: rate limit 30 starts per hour per client hash, answers HTTP 429.
- `bwq_submit_answer`:
  - Enforces the order (otherwise HTTP 409 `out_of_order`).
  - Rejects answers after completion (HTTP 409).
  - Range 0 to 1e9.
  - A repeated submit returns the stored result unchanged, so retries never create duplicates.
- `bwq_complete_session`: only after 9 answers.
- `bwq_log_event`: client event types only, idempotent via `p_event_id`, at most 30 per session.

**Admin RPCs (role `authenticated` plus entry in `quiz_admins`):** `bwq_admin_dashboard`, `bwq_admin_sessions`, `bwq_admin_session_detail`, `bwq_admin_export_answers`, `bwq_admin_is_admin`.

**Status definitions:**

- *completed*: all 9 answers submitted.
- *active*: started, last activity under 30 minutes ago.
- *abandoned*: started, no activity for 30 minutes or more. The threshold is set in `quiz_settings.abandon_minutes`.

**Sessions vs. people:** a session is one game. There is no visitor ID: no cookie, no fingerprint, no stored IP. The numbers therefore count games, not people. Someone who plays twice is counted twice, and this is intentional for privacy. The dashboard says so explicitly.

---

## 4. Setup (still to do: needs an account and your approval)

Nothing here has been created or tested against a live Supabase project yet. The migration was tested in a real Postgres (PGlite) with stubbed Supabase roles.

1. **Create a Supabase project.** The free tier is enough; region EU (Frankfurt). This needs your account and approval.
2. **Run the migration:** in the SQL editor, paste and run the contents of `supabase/migrations/20261214120000_blue_whale_challenge.sql`, or use `supabase db push`.
3. **Turn off sign-ups:** Authentication → Sign In / Providers → Email → disable "Allow new users to sign up". Only manually created users can then log in.
4. **Create the admin:**
   - Authentication → Users → *Add user* (email and a strong password, *Auto confirm*).
   - Then in the SQL editor:
     ```sql
     insert into public.quiz_admins (user_id, note)
     select id, 'Gerret' from auth.users where email = '<admin-email>';
     ```
5. **Enable automatic deletion** (Database → Extensions → `pg_cron`):
   ```sql
   select cron.schedule('bwq-purge', '17 3 * * *', $$select bwq_private.purge_expired()$$);
   ```
6. **Fill in the config** in `assets/quiz/bwq-config.js` (Project Settings → API):
   ```js
   supabaseUrl: 'https://<project-ref>.supabase.co',
   anonKey: '<anon / publishable key>',
   requireConsent: true,
   ```
   - **Only** the anon/publishable key belongs here. It is public by design.
   - The `service_role` key must **never** go into the repository or the browser. The site does not need it.
7. **Check it:**
   - Accept cookies, play one game, and confirm in Table Editor → `quiz_sessions` / `quiz_answers` that the rows exist.
   - Log in at `/admin/quiz/`.
   - Reject cookies, play again, and confirm that no new row appears.
8. **Update the privacy policy** (section 6) and **deploy** (commit plus push to GitHub Pages).

There are no environment variables. GitHub Pages is static, and the only config is `bwq-config.js`.

---

## 5. Admin dashboard

`/admin/quiz/` is noindex and not linked anywhere. Login uses Supabase Auth (email/password). The token is kept in sessionStorage and refreshed automatically. Every data function checks server-side that the user is in `quiz_admins`. Without that entry the dashboard shows nothing, even with a valid login.

The dashboard offers:

- **Filters:**
  - Period: Today, 7, 30 or 90 days, all, or custom.
  - Time zone: Europe/Berlin by default; UTC and others available.
  - Language: all, EN, DE.
- **KPIs:** started, completed, completion rate, average score and duration.
- A daily chart of starts and completions, with a tooltip and a table view.
- **Funnel:** how many reached each question.
- A breakdown by language and device.
- **Per question:** average, median, a histogram of points, and typical deviation.
- A sessions list filtered by status, plus a detail view of a session.
- CSV export of sessions and answers. It respects the active filters and is protected against formula injection.

---

## 6. Privacy (GDPR / TDDDG): assessment and draft texts

*This is not legal advice. Have it checked before going live.*

- **What is stored:**
  - A random session UUID, the estimates, points, time to answer, language, a rough device category (mobile/tablet/desktop) and server timestamps.
  - **Not stored:** name, email, IP address, user agent, fingerprint or cookie ID.
- **Personal data?** It is very likely anonymous or at least strongly pseudonymous. Even so, reading and writing data on the device (sessionStorage) and sending usage data falls under § 25 TDDDG.
- **Implemented (conservative):**
  - Sending only happens with **analytics consent** through the existing cookie banner (`requireConsent: true`).
  - Withdrawing consent stops sending immediately and empties the queue.
  - The local game state in sessionStorage counts as strictly necessary for the service the user requested (§ 25(2) no. 2 TDDDG) and is deleted when the tab is closed.
- **Alternative** (`requireConsent: false`): sending without consent on the basis of legitimate interest (Art. 6(1)(f) GDPR). This is legally more debatable because of § 25 TDDDG, so it is *not* recommended.
- **Rate limiting:**
  - The IP address is only processed in transit, as a salted SHA-256 hash.
  - The salt rotates daily and is deleted after 2 days, together with the counters.
- **Retention (proposal, needs your approval):** individual sessions, answers and events are deleted automatically after **12 months** (`quiz_settings.retention_months`).
- **Processor:** Supabase Inc. A DPA is available in the dashboard; choose an EU region. Mention Supabase as a recipient in the privacy policy.

**Draft privacy-policy section EN** (for `privacy.html`):

> **Blue Whale Challenge.** On our blue whale pages you can play an estimation quiz. If you have consented to analytics cookies, we store your estimates, points, the time taken per question, the language, a rough device category (mobile, tablet or desktop) and the time of play under a random game ID. We do not store your name, contact details or IP address and cannot link the data to you. We use it to understand which questions work and to improve the quiz. Legal basis: your consent (Art. 6(1)(a) GDPR, § 25(1) TDDDG), which you can withdraw at any time via “Cookie settings”. Data is processed by Supabase Inc. (servers in the EU) on our behalf and deleted after 12 months. Without consent the quiz runs entirely in your browser and nothing is sent to us.

**Draft privacy-policy section DE** (for a German privacy page; the site currently only has `privacy.html`):

> **Blue Whale Challenge.** Auf unseren Blauwal-Seiten kannst du ein Schätzquiz spielen. Wenn du Analyse-Cookies zugestimmt hast, speichern wir deine Schätzungen, Punkte, die Zeit pro Frage, die Sprache, eine grobe Geräteart (Smartphone, Tablet oder Computer) und den Zeitpunkt des Spiels unter einer zufälligen Spiel-ID. Name, Kontaktdaten oder IP-Adresse speichern wir nicht. Wir können die Daten dir nicht zuordnen. Wir nutzen sie, um zu sehen, welche Fragen gut funktionieren, und um das Quiz zu verbessern. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Du kannst sie jederzeit über „Cookie-Einstellungen“ widerrufen. Die Daten verarbeitet Supabase Inc. (Server in der EU) in unserem Auftrag. Nach 12 Monaten werden sie gelöscht. Ohne Einwilligung läuft das Quiz komplett in deinem Browser und es wird nichts an uns übertragen.

---

## 7. Scientific basis

| # | Question (value) | Status | Source / note |
|---|---|---|---|
| 1 | Longest pygmy blue whale: **24.4 m** | ✅ verified (exact wording) | Australian Government, *Conservation Management Plan for the Blue Whale* (2015) |
| 2 | Length at birth: **≈ 6–6.5 m** | ⚠️ value not checked against the primary source | The cited 2026 study (MMS) is paywalled. CMP 2015 and NAMMCO give 6–7 m for blue whales in general. |
| 3 | Milk per day: **up to 200 l** | ✅ verified (exact wording, NAMMCO) | The fat-content claim from the brief was **removed** (no source). |
| 4 | Lifespan **80–90 years** | ✅ NOAA; age from earplug layers (NOAA, NAMMCO) | |
| 5 | Brain **≈ 6.8 kg** | ⚠️ not checked against the primary source (Ridgway, paywalled) | The explanation was corrected: the often-quoted 0.007 % body-mass ratio (Steinhausen et al. 2016) is based on a dehydrated brain of about 3.6 kg (Jansen 1953). |
| 6 | Tongue **≈ 2,600 kg** | ⚠️ not checked (Omura: only a scanned PDF, unreadable) | |
| 7 | One gulp **≈ 60,000 l** (22 m whale) | ✅ model value, recalculated | Goldbogen et al. 2011: the published energy values only fit with 60 m³ (22 m) and 110 m³ (27 m). Labelled as a model value. |
| 8 | **Replaced.** Originally: oesophagus ~25 cm | ❌ evidence too thin | Gil et al. 2024 call it only "anecdotal" ("unable to stretch more than 10 inches", Scales & Smith 2010). **New question: weaning at ~7 months** (CMP 2015: "weaned at 7 months, by which time they are approximately 16m long"; NOAA 6–7, NAMMCO 6–8 months). |
| 9 | One gulp ≈ **125 days** of human calories | ✅ recalculated | 60 m³ × 4.5 kg/m³ = 270 kg krill × 3,864 kJ/kg ≈ 1.04 million kJ ≈ 249,000 kcal ÷ 2,000 ≈ 125. 3,864 kJ/kg is the energy value the model credits (a later correction gives 4,600 kJ/kg gross), so the wording is "the energy the model credits". |

Before going live, **Q2, Q5 and Q6** should be checked against the full texts (library or open access copy). If the values differ, change them in `bwq-questions.js` **and** the migration (new question version), and set `verification` to `'verified'`.

---

## 8. Tests

```powershell
npm install                  # once (only dev dependency: @electric-sql/pglite)
npm test                     # 33 unit + backend tests
# browser tests: start a local server first, then
.venv\Scripts\python.exe -m http.server 8765 --bind 127.0.0.1
npm run test:e2e -- <screenshot folder (optional)>
```

The E2E tests run Chrome or Edge headless and simulate the backend. They cover:

- **EN desktop, full game:** validation, locked answers, results, finale.
- **DE mobile at 320 px:** German number formats, decimal comma, no horizontal scrolling, reload keeps progress.
- **Language switch mid-game:** progress is kept.
- **Consent given:** answers are stored, a 503 is retried without duplicates, the CTA is tracked.
- **Consent refused:** nothing is sent.
- **Reduced motion.**
- **Admin page without config.**

## 9. Known limitations

- **Supabase not set up:** the backend has not been tested live. The SQL logic was tested in PGlite; the Supabase-specific parts (Auth tokens, PostgREST error codes, `request.headers`) follow the documented behaviour but have not been verified live.
- **Reference values are in the browser JS:** this is intentional, so local mode works. Points are still always recalculated on the server, so manipulated client scores do not end up in the database.
- **Rate limiting** only covers session starts (30 per hour per client). Answers and events are naturally capped per session (9 answers, 30 events).
- **The dashboard reads directly from the tables:** at very high traffic (hundreds of thousands of sessions) the aggregates would need materialising.
