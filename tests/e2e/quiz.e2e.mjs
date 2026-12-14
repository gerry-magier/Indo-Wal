/**
 * End-to-end test of the Blue Whale Challenge in real headless Chrome,
 * driven through the DevTools protocol (no extra dependencies).
 *
 *   1. serve the site:   .venv\Scripts\python.exe -m http.server 8765 --bind 127.0.0.1
 *   2. run:              node tests/e2e/quiz.e2e.mjs [screenshot-dir]
 *
 * The Supabase backend is faked by intercepting requests, so tracking,
 * consent, retries and duplicate protection are tested without an account.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const SHOTS = process.argv[2] || null;
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((p) => p && existsSync(p));
const EN = `${BASE}/blue-whale-swimming-timor-leste.html`;
const DE = `${BASE}/de/blauwale-schwimmen-timor-leste.html`;
const FAKE = 'https://fake-project.supabase.co';

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- minimal CDP client ---------------- */

async function launch() {
  const port = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bwq-'))}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return { proc, port };
    } catch (e) { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

async function openPage(port) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method) {
      listeners.forEach((l) => l(msg));
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const page = {
    send,
    on: (fn) => listeners.push(fn),
    errors: [],
    async eval(expr) {
      if (process.env.DEBUG) console.log('eval', expr.slice(0, 90));
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}\n${expr}`);
      return r.result.value;
    },
    async goto(url) {
      if (process.env.DEBUG) console.log('goto', url);
      const loaded = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') r(); }; listeners.push(f); });
      // a unique query forces a real load even if only the hash differs
      const [path, hash] = url.split('#');
      await send('Page.navigate', { url: path + (path.includes('?') ? '&' : '?') + 'e2e=' + Date.now() + (hash ? '#' + hash : '') });
      await loaded;
      await sleep(400);
    },
    async waitFor(expr, ms = 5000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if (await page.eval(`!!(${expr})`)) return;
        await sleep(80);
      }
      throw new Error(`timeout waiting for ${expr}; console: ${page.errors.join(' | ')}`);
    },
    async viewport(width, height, mobile) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
      if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    },
    async shot(name) {
      if (!SHOTS) return;
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
    },
    async shotSection(name) {
      if (!SHOTS) return;
      const box = await page.eval(`(() => { const r = document.getElementById('blue-whale-challenge').getBoundingClientRect(); return { x: 0, y: r.top + scrollY, w: innerWidth, h: Math.min(r.height, 6000) }; })()`);
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 } });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
    },
    close: () => ws.close()
  };
  await send('Page.enable');
  await send('Runtime.enable');
  page.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') page.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') page.errors.push(m.params.args.map((a) => a.value || a.description).join(' '));
  });
  return page;
}

/** Fake Supabase: replaces bwq-config.js and answers RPC calls. */
async function fakeBackend(page, { failFirstAnswer = false } = {}) {
  const calls = [];
  let failed = false;
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*bwq-config.js*' }, { urlPattern: `${FAKE}/*` }] });
  page.on(async (m) => {
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params;
    if (request.url.includes('bwq-config.js')) {
      const body = `export const CONFIG = { supabaseUrl: '${FAKE}', anonKey: 'test-anon-key', requireConsent: true };`;
      return page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body: Buffer.from(body).toString('base64') });
    }
    const cors = [
      { name: 'Access-Control-Allow-Origin', value: '*' },
      { name: 'Access-Control-Allow-Headers', value: '*' },
      { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
      { name: 'Content-Type', value: 'application/json' }
    ];
    if (request.method === 'OPTIONS') return page.send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: cors });
    const fn = request.url.split('/rpc/')[1];
    const args = JSON.parse(request.postData || '{}');
    if (failFirstAnswer && fn === 'bwq_submit_answer' && !failed) {
      failed = true;
      calls.push({ fn, args, status: 503 });
      return page.send('Fetch.fulfillRequest', { requestId, responseCode: 503, responseHeaders: cors, body: Buffer.from('{}').toString('base64') });
    }
    calls.push({ fn, args, status: 200 });
    return page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: cors, body: Buffer.from('{"ok":true}').toString('base64') });
  });
  return calls;
}

/* ---------------- helpers ---------------- */

const q = (sel) => `document.querySelector(${JSON.stringify(sel)})`;

async function answer(page, text) {
  await page.eval(`(() => { const i = ${q('#bwq-input')}; i.focus(); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); ${q('.bwq-form')}.requestSubmit(); })()`);
}
async function next(page) {
  await page.eval(`${q('.bwq-next')}.click()`);
}
async function noHorizontalScroll(page, label) {
  const r = await page.eval('({ sw: document.documentElement.scrollWidth, w: innerWidth })');
  assert.ok(r.sw <= r.w, `${label}: horizontal overflow ${r.sw} > ${r.w}`);
}
async function setConsent(page, granted) {
  await page.eval(`localStorage.setItem('twin_cookie_consent', JSON.stringify({ necessary: true, analytics: ${granted} }))`);
}
async function freshStorage(page) {
  await page.eval('sessionStorage.clear(); localStorage.clear();');
}

/* ---------------- scenarios ---------------- */

const results = [];

async function scenario(name, fn) {
  const { proc, port } = await launch();
  const page = await openPage(port);
  try {
    await fn(page);
    assert.deepEqual(page.errors, [], `${name}: console errors`);
    results.push(['PASS', name]);
  } catch (e) {
    results.push(['FAIL', name, e.message]);
  } finally {
    page.close();
    proc.kill();
    await sleep(300);
  }
}

await scenario('EN desktop: full game, validation, locked answers, results, finale (local mode)', async (page) => {
  await page.viewport(1366, 900);
  await page.goto(EN);
  await freshStorage(page);
  await page.goto(EN + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  await page.shot('01-en-intro');
  assert.match(await page.eval(`${q('[data-bwq-privacy]')}.textContent`), /Local mode/);
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  assert.equal(await page.eval(`${q('.bwq-count')}.textContent`), 'Question 01 / 09');
  assert.equal(await page.eval(`getComputedStyle(${q('[data-bwq-intro]')}).display`), 'none', 'intro hidden while playing');
  // empty and invalid input
  await answer(page, '');
  assert.match(await page.eval(`${q('#bwq-err')}.textContent`), /Type a number/);
  await answer(page, 'abc');
  assert.match(await page.eval(`${q('#bwq-err')}.textContent`), /doesn't look like a number/);
  await answer(page, '-3');
  assert.match(await page.eval(`${q('#bwq-err')}.textContent`), /positive/);
  await page.shot('02-en-question');
  // real answer
  await answer(page, '18');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  await sleep(1600);
  const rv = await page.eval(`({ ref: ${q('[data-bwq-count]')}.textContent, pts: ${q('.bwq-points')}.textContent, dev: ${q('.bwq-dev')}.textContent, fb: ${q('.bwq-feedback')}.textContent, score: ${q('.bwq-score b')}.textContent, ro: ${q('#bwq-input')}.readOnly, graphic: !!${q('.bwq-graphic svg')} })`);
  assert.equal(rv.ref, '24.4');
  assert.equal(rv.pts, '+74 points');
  assert.match(rv.dev, /26% below the reference/);
  assert.equal(rv.fb, "That's a solid estimate.");
  assert.equal(rv.score, '74');
  assert.equal(rv.ro, true);
  assert.equal(rv.graphic, true);
  await page.shot('03-en-reveal');
  await page.shotSection('03b-en-reveal-full');
  // duplicate submit is ignored, answer stays locked
  await page.eval(`${q('#bwq-input')}.value = '24.4'; ${q('.bwq-form')}.requestSubmit();`);
  assert.equal(await page.eval(`${q('.bwq-points')}.textContent`), '+74 points');
  assert.equal(await page.eval(`JSON.parse(sessionStorage.getItem('twin_bwq_state_v1')).answers.length`), 1);
  // no auto-advance
  await sleep(1500);
  assert.equal(await page.eval(`${q('.bwq-count')}.textContent`), 'Question 01 / 09');
  const guesses = ['6.25', '400', '85', '0', '2,600', '6000000', '7', '125'];
  for (const g of guesses) {
    await next(page);
    await page.waitFor(`${q('#bwq-input')} && !${q('#bwq-input')}.readOnly`);
    await answer(page, g);
    await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  }
  await sleep(1300);
  await page.shotSection('04-en-last-reveal');
  assert.equal(await page.eval(`${q('.bwq-next')}.textContent`), 'See your result');
  await next(page);
  await page.waitFor(q('.bwq-results'));
  await sleep(2200);
  const res = await page.eval(`({ total: ${q('.bwq-total b')}.textContent, award: ${q('.bwq-award')}.textContent, rows: document.querySelectorAll('.bwq-r-list li').length, finale: !${q('[data-bwq-finale]')}.hidden, cta: ${q('[data-bwq-cta]')}.getAttribute('href') })`);
  // 74 + 100 + 50 + 100 + 0 + 100 + 1 + 100 + 100
  assert.equal(res.total, '625');
  assert.equal(res.award, 'Ocean Adventurer');
  assert.equal(res.rows, 9);
  assert.equal(res.finale, true);
  assert.equal(res.cta, '/timor-leste-blue-whale.html');
  const surprise = await page.eval(`document.querySelectorAll('.bwq-highlights dd')[1].textContent`);
  assert.match(surprise, /An extraordinary brain/); // guess 0 = biggest error
  await page.shot('05-en-results');
  await page.shotSection('06-en-results-full');
  await page.eval(`${q('[data-bwq-finale]')}.scrollIntoView()`);
  await sleep(2800);
  await page.shot('07-en-finale');
  await noHorizontalScroll(page, 'EN desktop');
  // play again resets
  await page.eval(`${q('[data-bwq-again]')}.click()`);
  await page.waitFor(`${q('.bwq-count')} && ${q('.bwq-count')}.textContent === 'Question 01 / 09'`);
  assert.equal(await page.eval(`${q('[data-bwq-finale]')}.hidden`), true);
});

await scenario('DE mobile 320 px: German formats, decimal comma, no horizontal scroll, reload keeps progress', async (page) => {
  await page.viewport(320, 640, true);
  await page.goto(DE);
  await freshStorage(page);
  await page.goto(DE + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  await noHorizontalScroll(page, 'DE intro');
  await page.shot('10-de-mobile-intro');
  assert.equal(await page.eval(`${q('[data-bwq-start]')}.textContent`), 'Challenge starten');
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  const fs = await page.eval(`parseFloat(getComputedStyle(${q('#bwq-input')}).fontSize)`);
  assert.ok(fs >= 16, `input font-size ${fs}px would make iOS zoom`);
  assert.equal(await page.eval(`${q('#bwq-input')}.getAttribute('inputmode')`), 'decimal');
  await page.shot('11-de-mobile-question');
  await answer(page, '24,4');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  await sleep(1600);
  assert.equal(await page.eval(`${q('[data-bwq-count]')}.textContent`), '24,4');
  assert.equal(await page.eval(`${q('.bwq-points')}.textContent`), '+100 Punkte');
  assert.equal(await page.eval(`${q('.bwq-feedback')}.textContent`), 'Unglaublich präzise.');
  await noHorizontalScroll(page, 'DE reveal');
  await page.shot('12-de-mobile-reveal');
  await page.shotSection('12b-de-mobile-reveal-full');
  for (const g of ['6,5', '150', '80']) {
    await next(page);
    await page.waitFor(`${q('#bwq-input')} && !${q('#bwq-input')}.readOnly`);
    await answer(page, g);
    await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  }
  await next(page);
  await answer(page, '6.8'); // dot from a German keyboard still means 6.8
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  assert.equal(await page.eval(`${q('.bwq-points')}.textContent`), '+100 Punkte');
  await next(page);
  await answer(page, '2.600');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  await sleep(1300);
  assert.equal(await page.eval(`${q('[data-bwq-count]')}.textContent`), '2.600');
  assert.equal(await page.eval(`${q('.bwq-points')}.textContent`), '+100 Punkte');
  await page.shotSection('13-de-mobile-tongue');
  // reload during the game
  const before = await page.eval(`${q('.bwq-score b')}.textContent`);
  await page.goto(DE + '#blue-whale-challenge');
  await page.waitFor(q('.bwq-count'));
  assert.equal(await page.eval(`${q('.bwq-count')}.textContent`), 'Frage 06 / 09');
  assert.equal(await page.eval(`!${q('[data-bwq-reveal]')}.hidden`), true);
  assert.equal(await page.eval(`${q('.bwq-score b')}.textContent`), before);
  assert.match(await page.eval(`${q('[data-bwq-notice]')}.textContent`), /Spielstand/);
  for (const g of ['60.000', '7', '125']) {
    await next(page);
    await page.waitFor(`${q('#bwq-input')} && !${q('#bwq-input')}.readOnly`);
    await answer(page, g);
    await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  }
  await sleep(1300);
  await page.shotSection('14-de-mobile-energy');
  await next(page);
  await page.waitFor(q('.bwq-results'));
  await sleep(2200);
  await noHorizontalScroll(page, 'DE results');
  await page.shotSection('15-de-mobile-results');
  assert.equal(await page.eval(`${q('[data-bwq-cta]')}.getAttribute('href')`), '/de/timor-leste-blue-whale.html');
  await page.eval(`${q('[data-bwq-finale]')}.scrollIntoView()`);
  await sleep(2600);
  await page.shot('16-de-mobile-finale');
});

await scenario('Language switch mid-game keeps progress (EN -> DE)', async (page) => {
  await page.viewport(390, 844, true);
  await page.goto(EN);
  await freshStorage(page);
  await page.goto(EN + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  await answer(page, '20');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  await next(page);
  await page.waitFor(`${q('#bwq-input')} && !${q('#bwq-input')}.readOnly`);
  // the language switcher is a normal same-tab link
  await page.eval(`(() => { const a = document.createElement('a'); a.href = '/de/blauwale-schwimmen-timor-leste.html'; document.body.appendChild(a); a.click(); })()`);
  await sleep(1500);
  await page.waitFor(q('.bwq-count'));
  assert.equal(await page.eval(`${q('.bwq-count')}.textContent`), 'Frage 02 / 09');
  assert.match(await page.eval(`${q('.bwq-question')}.textContent`), /Kalb/);
  assert.equal(await page.eval(`${q('.bwq-score b')}.textContent`), '82');
  await page.shot('20-switch-de');
});

await scenario('Consent granted: answers stored, failed request retried without duplicates, CTA tracked', async (page) => {
  await page.viewport(1280, 900);
  const calls = await fakeBackend(page, { failFirstAnswer: true });
  await page.goto(EN);
  await freshStorage(page);
  await setConsent(page, true);
  await page.goto(EN + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  assert.match(await page.eval(`${q('[data-bwq-privacy]')}.textContent`), /without your name/);
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  const guesses = ['20', '6', '200', '85', '6.8', '2600', '60000', '7', '125'];
  for (let i = 0; i < guesses.length; i++) {
    if (i) {
      await next(page);
      await page.waitFor(`${q('#bwq-input')} && !${q('#bwq-input')}.readOnly`);
    }
    await answer(page, guesses[i]);
    await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  }
  await next(page);
  await page.waitFor(q('.bwq-results'));
  // the 503 on the first answer is retried after ~1 s
  await page.waitFor(`JSON.parse(sessionStorage.getItem('twin_bwq_queue_v1') || '[]').length === 0`, 15000);
  await page.eval(`${q('[data-bwq-cta]')}.addEventListener('click', (e) => e.preventDefault()); ${q('[data-bwq-cta]')}.click()`);
  await sleep(800);
  const ok = calls.filter((c) => c.status === 200);
  const fns = ok.map((c) => c.fn);
  assert.equal(fns[0], 'bwq_start_session');
  assert.equal(fns.filter((f) => f === 'bwq_submit_answer').length, 9);
  const positions = ok.filter((c) => c.fn === 'bwq_submit_answer').map((c) => c.args.p_position);
  assert.deepEqual(positions, [1, 2, 3, 4, 5, 6, 7, 8, 9], 'answers sent in order');
  assert.equal(calls.filter((c) => c.status === 503).length, 1);
  assert.ok(fns.includes('bwq_complete_session'));
  const cta = ok.find((c) => c.fn === 'bwq_log_event' && c.args.p_event_type === 'expedition_cta_clicked');
  assert.ok(cta && cta.args.p_event_id, 'CTA event with idempotency id');
  const sid = ok[0].args.p_session_id;
  assert.ok(ok.every((c) => c.args.p_session_id === sid));
  assert.equal(ok[0].args.p_language, 'en');
  assert.ok(!JSON.stringify(calls).match(/@|name|email/i), 'no personal data in requests');
});

await scenario('Consent declined: quiz works, nothing is sent', async (page) => {
  await page.viewport(1280, 900);
  const calls = await fakeBackend(page);
  await page.goto(EN);
  await freshStorage(page);
  await setConsent(page, false);
  await page.goto(EN + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  assert.match(await page.eval(`${q('[data-bwq-privacy]')}.textContent`), /Local mode/);
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  await answer(page, '24');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  await sleep(500);
  assert.equal(calls.length, 0);
});

await scenario('Reduced motion: reveal is immediate', async (page) => {
  await page.viewport(1280, 900);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.goto(EN);
  await freshStorage(page);
  await page.goto(EN + '#blue-whale-challenge');
  await page.waitFor(`!${q('[data-bwq-start]')}.hidden`);
  await page.eval(`${q('[data-bwq-start]')}.click()`);
  await page.waitFor(q('#bwq-input'));
  await answer(page, '24.4');
  await page.waitFor(`!${q('[data-bwq-reveal]')}.hidden`);
  assert.equal(await page.eval(`${q('[data-bwq-count]')}.textContent`), '24.4');
  const live = await page.eval(`${q('[data-bwq-live]')}.textContent || ''`);
  await sleep(150);
  assert.match(await page.eval(`${q('[data-bwq-live]')}.textContent`), /Reference answer: 24.4 metres/);
  void live;
});

await scenario('Admin page without backend config shows setup hint, no errors', async (page) => {
  await page.viewport(1280, 900);
  await page.goto(`${BASE}/admin/quiz/`);
  await page.waitFor(`!${q('[data-notconfigured]')}.hidden`);
  assert.equal(await page.eval(`${q('[data-app]')}.hidden`), true);
  assert.match(await page.eval(`document.querySelector('meta[name=robots]').content`), /noindex/);
});

for (const r of results) console.log(r.join('  '));
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
