/**
 * Blue Whale Challenge – browser UI.
 * Markup shell: section#blue-whale-challenge on the swimming guide pages
 * (EN + DE). Content: bwq-questions.js. Texts: bwq-i18n.js. Logic: bwq-core.js.
 */
import { QUIZ_VERSION, QUESTIONS, MAX_SCORE, TITLES } from './bwq-questions.js';
import {
  scoreGuess, deviationPercent, describeDeviation, feedbackKey, parseNumber,
  formatNumber, titleFor, summarize, deviceCategory, newUuid
} from './bwq-core.js';
import { STRINGS, UNITS, fill } from './bwq-i18n.js';
import { renderGraphic } from './bwq-graphics.js';
import { enqueue, flush, trackingAllowed, backendConfigured, clearQueue } from './bwq-tracker.js';

const STATE_KEY = 'twin_bwq_state_v1';
const STATE_MAX_AGE = 12 * 60 * 60 * 1000;
const TOTAL = QUESTIONS.length;

function init(section) {
  const lang = (document.documentElement.lang || 'en').toLowerCase().startsWith('de') ? 'de' : 'en';
  const T = STRINGS[lang];
  const U = UNITS[lang];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const el = {
    intro: section.querySelector('[data-bwq-intro]'),
    start: section.querySelector('[data-bwq-start]'),
    app: section.querySelector('[data-bwq-app]'),
    stage: section.querySelector('[data-bwq-stage]'),
    finale: section.querySelector('[data-bwq-finale]'),
    sources: section.querySelector('[data-bwq-sources]'),
    privacy: section.querySelector('[data-bwq-privacy]'),
    live: section.querySelector('[data-bwq-live]')
  };

  let state = loadState();
  let resizeTimer = null;

  renderSources();
  renderPrivacy();
  el.start.hidden = false;
  el.start.addEventListener('click', () => startGame(false));
  section.querySelectorAll('[data-bwq-again]').forEach((b) => b.addEventListener('click', () => startGame(true)));
  section.querySelectorAll('[data-bwq-cta]').forEach((a) => a.addEventListener('click', () => {
    track('bwq_log_event', { p_event_type: 'expedition_cta_clicked', p_metadata: { lang } }, true);
  }));
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawGraphic, 180);
  });
  window.addEventListener('focus', renderPrivacy);

  if (state) {
    resume();
  }

  /* ---------------- state ---------------- */

  function loadState() {
    try {
      const s = JSON.parse(sessionStorage.getItem(STATE_KEY) || 'null');
      if (!s || s.v !== 1 || s.quizVersion !== QUIZ_VERSION) return null;
      if (Date.now() - s.startedAt > STATE_MAX_AGE) return null;
      if (!Array.isArray(s.answers) || s.index < 0 || s.index >= TOTAL) return null;
      return s;
    } catch (e) {
      return null;
    }
  }

  function saveState() {
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) { /* private mode: progress lives in memory only */ }
  }

  function track(fn, args, keepalive) {
    if (!state || !state.tracked) return;
    // client events get an id so a retried request cannot be counted twice
    const extra = fn === 'bwq_log_event' ? { p_event_id: newUuid() } : {};
    enqueue(fn, { p_session_id: state.sessionId, ...args, ...extra }, { keepalive });
  }

  /* ---------------- flow ---------------- */

  function startGame(isRestart) {
    const previous = state;
    clearQueue();
    state = {
      v: 1,
      quizVersion: QUIZ_VERSION,
      sessionId: newUuid(),
      lang,
      startedAt: Date.now(),
      index: 0,
      revealed: false,
      finished: false,
      shownAt: Date.now(),
      answers: [],
      tracked: trackingAllowed()
    };
    saveState();
    track('bwq_start_session', {
      p_quiz_version: QUIZ_VERSION,
      p_language: lang,
      p_device_category: deviceCategory(window.innerWidth)
    });
    if (isRestart) {
      track('bwq_log_event', {
        p_event_type: 'quiz_restarted',
        p_metadata: { previous: previous && previous.finished ? 'completed' : 'incomplete' }
      });
    }
    el.finale.hidden = true;
    el.finale.classList.remove('is-in');
    showApp();
    renderQuestion(true);
    renderPrivacy();
  }

  function resume() {
    showApp();
    if (state.finished) {
      renderResults(false);
    } else {
      renderQuestion(false);
      if (state.revealed) renderReveal(false);
      notice(T.resumed);
    }
    flush();
    // came here through the language switch: jump back to the quiz
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === location.origin && ref.pathname !== location.pathname &&
          /blue-whale-swimming|blauwale-schwimmen/.test(ref.pathname)) {
        section.scrollIntoView({ block: 'start' });
      }
    } catch (e) { /* ignore */ }
  }

  function showApp() {
    section.classList.add('is-playing');
    el.intro.hidden = true;
    el.app.hidden = false;
  }

  function q() {
    return QUESTIONS[state.index];
  }

  function txt(question) {
    return question[lang];
  }

  function unitWord(unit, value) {
    const u = U[unit];
    const plural = new Intl.PluralRules(lang === 'de' ? 'de-DE' : 'en-GB').select(value);
    return plural === 'one' ? u.one : u.other;
  }

  function fmt(value, question) {
    return formatNumber(value, lang, Math.max(question.decimals, decimalsOf(value)));
  }

  function decimalsOf(v) {
    const s = String(v);
    return s.includes('.') ? Math.min(3, s.split('.')[1].length) : 0;
  }

  /* ---------------- question ---------------- */

  function renderQuestion(focusInput) {
    const question = q();
    const t = txt(question);
    const n = state.index + 1;
    const total = currentTotal();
    const segs = QUESTIONS.map((_, i) => `<span class="${i < state.index ? 'is-done' : i === state.index ? 'is-now' : ''}"></span>`).join('');
    const unitLabel = U[question.unit].spoken || U[question.unit].other;
    el.app.innerHTML = `
      <div class="bwq-play w">
        <div class="bwq-top">
          <span class="bwq-count">${fill(T.questionOf, { n: pad(n), total: pad(TOTAL) })}</span>
          <span class="bwq-score" aria-label="${esc(fill(T.totalSoFar, { score: total, total: MAX_SCORE }))}">${esc(T.scoreLabel)} <b>${total}</b></span>
        </div>
        <div class="bwq-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${n}" aria-label="${esc(fill(T.progressLabel, { n, total: TOTAL }))}">${segs}</div>
        <div class="bwq-qblock">
          <p class="bwq-cat">${esc(t.category)}</p>
          <h3 class="bwq-question" id="bwq-question" tabindex="-1">${esc(t.question)}</h3>
          <form class="bwq-form" novalidate>
            <label class="bwq-sr" for="bwq-input">${esc(fill(T.inputLabel, { unit: unitLabel }))}</label>
            <div class="bwq-field">
              <input id="bwq-input" class="bwq-input" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" maxlength="16" placeholder="${esc(T.inputPlaceholder)}" aria-describedby="bwq-err" />
              <span class="bwq-unit" aria-hidden="true">${esc(U[question.unit].other)}</span>
            </div>
            <p class="bwq-err" id="bwq-err" aria-live="polite"></p>
            <button class="btn btn-primary bwq-submit" type="submit">${esc(T.reveal)}</button>
          </form>
        </div>
        <div class="bwq-reveal" data-bwq-reveal tabindex="-1" hidden></div>
        <p class="bwq-notice" data-bwq-notice hidden></p>
        <button class="bwq-restart" type="button" data-bwq-restart>${esc(T.restartConfirm)}</button>
      </div>`;
    const form = el.app.querySelector('.bwq-form');
    const input = el.app.querySelector('#bwq-input');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submit(input.value);
    });
    input.addEventListener('input', () => setError(''));
    el.app.querySelector('[data-bwq-restart]').addEventListener('click', () => startGame(true));

    if (state.revealed) {
      const a = state.answers[state.index];
      if (a) lockForm(a.guess, question);
    }
    if (focusInput) {
      section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      announce(fill(T.sr.question, { n, total: TOTAL, question: t.question }));
      // focusing during the click gesture opens the mobile keyboard
      input.focus({ preventScroll: true });
    }
  }

  function setError(msg) {
    const p = el.app.querySelector('#bwq-err');
    if (p) p.textContent = msg;
    const input = el.app.querySelector('#bwq-input');
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function lockForm(guess, question) {
    const input = el.app.querySelector('#bwq-input');
    const btn = el.app.querySelector('.bwq-submit');
    if (input) {
      input.value = fmt(guess, question);
      input.readOnly = true;
      input.setAttribute('aria-readonly', 'true');
      input.blur();
    }
    if (btn) btn.hidden = true;
    el.app.querySelector('.bwq-form').classList.add('is-locked');
  }

  function submit(raw) {
    if (!state || state.finished || state.revealed) return; // duplicate submit guard
    const question = q();
    const parsed = parseNumber(raw, lang);
    if (!parsed.ok) {
      const example = lang === 'de' ? '6,5' : '6.5';
      setError(fill(T.errors[parsed.reason], { example }));
      el.app.querySelector('#bwq-input').focus();
      return;
    }
    const guess = parsed.value;
    const points = scoreGuess(guess, question.answer);
    const tta = Math.min(3600, Math.max(0, Math.round((Date.now() - (state.shownAt || Date.now())) / 1000)));
    state.answers[state.index] = {
      questionId: question.id,
      version: question.version,
      position: question.position,
      guess,
      reference: question.answer,
      points,
      deviation: deviationPercent(guess, question.answer),
      tta
    };
    state.revealed = true;
    saveState();
    track('bwq_submit_answer', {
      p_question_id: question.id,
      p_question_version: question.version,
      p_position: question.position,
      p_guess: guess,
      p_time_to_answer_seconds: tta,
      p_language: lang
    });
    lockForm(guess, question);
    renderReveal(true);
  }

  /* ---------------- reveal ---------------- */

  function renderReveal(animate) {
    const question = q();
    const t = txt(question);
    const a = state.answers[state.index];
    const box = el.app.querySelector('[data-bwq-reveal]');
    const dev = describeDeviation(a.guess, question.answer);
    const devText = dev.kind === 'exact' ? T.exact
      : dev.kind === 'times' ? fill(T.times, { x: formatNumber(dev.value, lang, dev.value >= 10 ? 0 : 1) })
      : fill(T[dev.kind], { p: formatNumber(dev.value, lang, dev.value < 10 ? 1 : 0) });
    const fb = T.feedback[feedbackKey(a.points, a.guess, question.answer, question.underIsBigger)];
    const isLast = state.index === TOTAL - 1;
    const refBig = question.range
      ? `${fmt(question.range[0], question)}–${fmt(question.range[1], question)}`
      : fmt(question.answer, question);
    const rangeNote = question.range
      ? `<p class="bwq-note">${esc(fill(T.rangeNote, {
        range: `${fmt(question.range[0], question)}–${fmt(question.range[1], question)} ${U[question.unit].short}`,
        mid: `${fmt(question.answer, question)} ${U[question.unit].short}`
      }))}</p>` : '';
    const calc = t.calculation
      ? `<details class="bwq-calc"><summary>${esc(T.calculation)}</summary><p>${esc(t.calculation)}</p></details>` : '';
    const plainRef = `${fmt(question.answer, question)} ${unitWord(question.unit, question.answer)}`;
    // the wording only adds something when it says 'about', 'up to', a range …
    const displayLine = t.displayAnswer.trim() === plainRef ? '' : `<span class="bwq-display">${esc(t.displayAnswer)}</span>`;
    const sourceLinks = question.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('<br />');
    const pending = question.verification === 'pending' ? `<p class="bwq-note bwq-note--pending">${esc(T.pending)}</p>` : '';

    box.innerHTML = `
      <div class="bwq-compare">
        <div class="bwq-cmp">
          <span class="bwq-k">${esc(T.yourEstimate)}</span>
          <span class="bwq-v bwq-v--guess">${esc(fmt(a.guess, question))}<small> ${esc(unitWord(question.unit, a.guess))}</small></span>
        </div>
        <div class="bwq-cmp is-ref">
          <span class="bwq-k">${esc(T.reference)}</span>
          <span class="bwq-v bwq-v--ref"><span data-bwq-count>${esc(refBig)}</span><small> ${esc(question.range ? U[question.unit].other : unitWord(question.unit, question.answer))}</small></span>
          ${displayLine}
        </div>
      </div>
      <div class="bwq-verdict">
        <p class="bwq-dev"><span class="bwq-k">${esc(T.estimateWas)}</span> ${esc(devText)}</p>
        <p class="bwq-points">${esc(fill(T.points, { n: a.points }))}</p>
      </div>
      <p class="bwq-feedback">${esc(fb)}</p>
      ${rangeNote}
      <div class="bwq-graphic-slot" data-bwq-graphic></div>
      <p class="bwq-expl">${esc(t.explanation)}</p>
      ${calc}
      <p class="bwq-source"><span class="bwq-badge">${esc(T.evidence[question.evidence])}</span><span class="bwq-src">${esc(question.sources.length > 1 ? T.sources : T.source)}: ${sourceLinks}</span></p>
      ${pending}
      <div class="bwq-next-row"><button class="btn btn-light bwq-next" type="button">${esc(isLast ? T.toResults : T.next)}</button></div>`;
    box.hidden = false;
    drawGraphic(box.querySelector('[data-bwq-graphic]'), question, a.guess, t);
    updateScore();
    box.querySelector('.bwq-next').addEventListener('click', next);

    if (animate) {
      box.classList.add('is-entering');
      requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('is-entering')));
      if (!reduceMotion && !question.range) countUp(box.querySelector('[data-bwq-count]'), question);
      box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      box.focus({ preventScroll: true });
    } else {
      box.classList.add('is-static');
    }
    announce(fill(T.sr.revealed, {
      answer: t.displayAnswer,
      deviation: devText,
      points: fill(T.pointsSr, { n: a.points }),
      total: fill(T.totalSoFar, { score: currentTotal(), total: MAX_SCORE })
    }));
  }

  function drawGraphic(slot, question, guess, t) {
    if (!slot) return;
    slot.innerHTML = renderGraphic(question.graphic, {
      lang,
      labels: t.graphicLabels || {},
      guess,
      unitShort: U[question.graphic && question.graphic.unit ? question.graphic.unit : question.unit].short,
      guessLabel: T.yourEstimate,
      ariaLabel: t.displayAnswer,
      width: slot.clientWidth || 640
    });
  }

  function redrawGraphic() {
    if (!state || !state.revealed || state.finished) return;
    const slot = el.app.querySelector('[data-bwq-graphic]');
    const a = state.answers[state.index];
    if (slot && a) {
      drawGraphic(slot, q(), a.guess, txt(q()));
      slot.closest('.bwq-reveal').classList.add('is-static');
    }
  }

  function countUp(node, question) {
    const target = question.answer;
    const dur = 1100;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      node.textContent = formatNumber(target * e, lang, question.decimals);
      if (p < 1) requestAnimationFrame(step);
      else node.textContent = fmt(target, question);
    };
    requestAnimationFrame(step);
  }

  function updateScore() {
    const b = el.app.querySelector('.bwq-score b');
    if (b) b.textContent = currentTotal();
    const s = el.app.querySelector('.bwq-score');
    if (s) s.setAttribute('aria-label', fill(T.totalSoFar, { score: currentTotal(), total: MAX_SCORE }));
  }

  function currentTotal() {
    return state.answers.reduce((sum, a) => sum + (a ? a.points : 0), 0);
  }

  function next() {
    if (!state.revealed) return;
    if (state.index === TOTAL - 1) {
      finish();
      return;
    }
    state.index += 1;
    state.revealed = false;
    state.shownAt = Date.now();
    saveState();
    renderQuestion(true);
  }

  /* ---------------- results ---------------- */

  function finish() {
    state.finished = true;
    state.completedAt = Date.now();
    saveState();
    track('bwq_complete_session', {});
    renderResults(true);
  }

  function renderResults(animate) {
    const answers = state.answers.filter(Boolean);
    const sum = summarize(answers, MAX_SCORE);
    const title = titleFor(sum.totalScore, TITLES);
    const acc = Math.round(sum.overallAccuracy);
    const qById = (id) => QUESTIONS.find((x) => x.id === id);
    const line = (a) => {
      const question = qById(a.questionId);
      return `${esc(txt(question).category)} · ${esc(fmt(a.guess, question))} ${esc(U[question.unit].short)} → ${esc(txt(question).displayAnswer)}`;
    };
    const rows = answers.map((a, i) => {
      const question = qById(a.questionId);
      return `<li>
        <span class="bwq-r-n">${pad(i + 1)}</span>
        <span class="bwq-r-cat">${esc(txt(question).category)}</span>
        <span class="bwq-r-est"><span class="bwq-sr">${esc(T.results.colEstimate)}: </span>${esc(fmt(a.guess, question))} ${esc(U[question.unit].short)}</span>
        <span class="bwq-r-ref"><span class="bwq-sr">${esc(T.results.colReference)}: </span>${esc(txt(question).displayAnswer)}</span>
        <span class="bwq-r-pts"><span class="bwq-r-bar" aria-hidden="true"><i style="width:${a.points}%"></i></span>${a.points}<span class="bwq-sr"> ${esc(T.results.colPoints)}</span></span>
      </li>`;
    }).join('');
    const C = 2 * Math.PI * 54;

    el.app.innerHTML = `
      <div class="bwq-results w${animate ? ' is-entering' : ''}" tabindex="-1">
        <div class="bwq-res-head">
          <div class="bwq-ring" aria-hidden="true">
            <svg viewBox="0 0 120 120"><circle class="bwq-ring-bg" cx="60" cy="60" r="54"/><circle class="bwq-ring-fg" cx="60" cy="60" r="54" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${animate && !reduceMotion ? C.toFixed(1) : (C * (1 - acc / 100)).toFixed(1)}" data-target="${(C * (1 - acc / 100)).toFixed(1)}"/></svg>
            <span class="bwq-ring-n">${acc}<small>%</small></span>
          </div>
          <div>
            <p class="bwq-cat">${esc(T.results.eyebrow)}</p>
            <h3 class="bwq-award">${esc(title[lang])}</h3>
            <p class="bwq-total"><b>${sum.totalScore}</b> ${esc(fill(T.results.of, { total: MAX_SCORE }))} · ${esc(T.results.accuracy)} ${acc}%</p>
          </div>
        </div>
        <dl class="bwq-highlights">
          <div><dt>${esc(T.results.best)}</dt><dd>${sum.best ? line(sum.best) : ''}<span>${sum.best ? esc(fill(T.points, { n: sum.best.points })) : ''}</span></dd></div>
          <div><dt>${esc(T.results.surprise)}</dt><dd>${sum.surprise ? line(sum.surprise) : ''}<span>${sum.surprise ? esc(fill(T.points, { n: sum.surprise.points })) : ''}</span></dd></div>
        </dl>
        <h4 class="bwq-r-title">${esc(T.results.overview)}</h4>
        <div class="bwq-r-head" aria-hidden="true"><span></span><span>${esc(T.results.colQuestion)}</span><span>${esc(T.results.colEstimate)}</span><span>${esc(T.results.colReference)}</span><span>${esc(T.results.colPoints)}</span></div>
        <ol class="bwq-r-list">${rows}</ol>
        <div class="btn-row bwq-res-actions">
          <button class="btn btn-primary" type="button" data-bwq-share>${esc(T.results.share)}</button>
          <button class="btn btn-ghost-light" type="button" data-bwq-again-inline>${esc(T.results.playAgain)}</button>
        </div>
        <p class="bwq-share-msg" data-bwq-share-msg aria-live="polite"></p>
      </div>`;
    el.app.querySelector('[data-bwq-share]').addEventListener('click', () => share(sum.totalScore));
    el.app.querySelector('[data-bwq-again-inline]').addEventListener('click', () => startGame(true));

    const box = el.app.querySelector('.bwq-results');
    el.finale.hidden = false;
    observeFinale();
    if (animate) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        box.classList.remove('is-entering');
        const ring = box.querySelector('.bwq-ring-fg');
        ring.style.strokeDashoffset = ring.getAttribute('data-target');
      }));
      box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      box.focus({ preventScroll: true });
    }
    announce(`${title[lang]}. ${sum.totalScore} ${fill(T.results.of, { total: MAX_SCORE })}. ${T.results.accuracy} ${acc}%.`);
  }

  function observeFinale() {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      el.finale.classList.add('is-in');
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        el.finale.classList.add('is-in');
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(el.finale);
  }

  async function share(score) {
    const msg = el.app.querySelector('[data-bwq-share-msg]');
    const canonical = document.querySelector('link[rel="canonical"]');
    const url = (canonical ? canonical.href : location.origin + location.pathname) + '#blue-whale-challenge';
    const text = fill(T.shareText, { score });
    if (navigator.share) {
      try {
        await navigator.share({ title: T.shareTitle, text, url });
        track('bwq_log_event', { p_event_type: 'results_shared', p_metadata: { method: 'native' } });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return; // visitor closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      msg.textContent = T.results.copied;
      track('bwq_log_event', { p_event_type: 'results_shared', p_metadata: { method: 'clipboard' } });
    } catch (e) {
      msg.textContent = fill(T.results.shareFailed, { url });
    }
  }

  /* ---------------- sources / privacy ---------------- */

  function renderSources() {
    if (!el.sources) return;
    const M = METHOD[lang];
    const items = QUESTIONS.map((question, i) => {
      const links = question.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('<br />');
      return `<li><div><strong>${esc(M.question)} ${i + 1}</strong><p>${links}</p></div></li>`;
    }).join('');
    el.sources.innerHTML = `
      <summary>${esc(M.summary)}</summary>
      <div class="bwq-s-body">
        ${M.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
        <p class="bwq-s-note">${esc(M.answersHidden)}</p>
        <ol class="bwq-s-list">${items}</ol>
      </div>`;
  }

  function renderPrivacy() {
    if (!el.privacy) return;
    const tracked = state ? state.tracked && trackingAllowed() : trackingAllowed();
    const text = tracked ? T.privacyTracked : T.privacyLocal;
    const canChange = backendConfigured() && typeof window.openCookieSettings === 'function';
    el.privacy.innerHTML = `<span>${esc(text)}</span>${canChange ? ` <button type="button" class="bwq-linkbtn">${esc(T.privacySettings)}</button>` : ''}`;
    const b = el.privacy.querySelector('button');
    if (b) b.addEventListener('click', () => window.openCookieSettings());
  }

  function notice(msg) {
    const n = el.app.querySelector('[data-bwq-notice]');
    if (!n) return;
    n.textContent = msg;
    n.hidden = false;
  }

  function announce(msg) {
    if (!el.live) return;
    el.live.textContent = '';
    setTimeout(() => { el.live.textContent = msg; }, 60);
  }
}

const METHOD = {
  en: {
    summary: 'Scientific sources & method',
    question: 'Question',
    paragraphs: [
      'Not every physiological measurement is available separately for the pygmy blue whale subspecies. Where it is not, we use data for blue whales in general or a published scientific model, and every answer is labelled accordingly.',
      'Where a source gives a range, the score uses its midpoint and the full range is shown with the answer. Figures marked as estimates or models are approximate, not averages.',
      'Scoring: every question is worth up to 100 points. Guessing half or double the reference costs the same: 50 points. Ten times off gives 10 points.'
    ],
    answersHidden: 'The source for each question is listed below. Expand it only if you don’t mind a few hints.'
  },
  de: {
    summary: 'Quellen & Methode',
    question: 'Frage',
    paragraphs: [
      'Nicht jeder Messwert liegt eigens für den Pygmäen-Blauwal vor. Wo er fehlt, verwenden wir Daten für Blauwale allgemein oder ein veröffentlichtes wissenschaftliches Modell. Bei jeder Antwort steht dabei, worauf sie beruht.',
      'Nennt eine Quelle eine Spanne, zählt für die Punkte die Mitte. Die ganze Spanne zeigen wir bei der Auflösung. Schätzungen und Modellwerte sind Näherungen, keine Durchschnittswerte.',
      'Punkte: Jede Frage bringt bis zu 100 Punkte. Halb so viel oder doppelt so viel zu schätzen kostet gleich viel, du bekommst dann 50 Punkte. Liegst du um das Zehnfache daneben, gibt es 10 Punkte.'
    ],
    answersHidden: 'Unten findest du die Quellen zu jeder Frage. Wenn du keine Hinweise vorab willst, schau erst nach dem Quiz rein.'
  }
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// last, so every module-level constant above is initialised
const root = document.getElementById('blue-whale-challenge');
if (root) init(root);
