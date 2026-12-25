/**
 * End-to-end test of the inline request form on the blue whale page (EN + DE),
 * the hero link to the July expedition and the homepage teaser, in real
 * headless Chrome via the DevTools protocol (no extra dependencies).
 *
 *   1. serve the site:   .venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1
 *   2. run:              node tests/e2e/timor-request.e2e.mjs [screenshot-dir]
 *
 * Nothing is really sent: the test replaces window.rqPost (Web3Forms) and
 * window.rqOpenUrl (WhatsApp) to capture what would be sent.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8000';
const SHOTS = process.argv[2] || null;
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((p) => p && existsSync(p));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const port = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bts-'))}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) return { proc, port }; } catch (e) { /* not up yet */ }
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
    } else if (msg.method) listeners.forEach((l) => l(msg));
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  const page = {
    send, errors: [], failed: [],
    on: (fn) => listeners.push(fn),
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}\n${expr}`);
      return r.result.value;
    },
    async goto(url) {
      const loaded = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') r(); }; listeners.push(f); });
      await send('Page.navigate', { url });
      await loaded;
      await sleep(500);
    },
    async waitFor(expr, ms = 6000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (await page.eval(`!!(${expr})`)) return; await sleep(80); }
      throw new Error(`timeout waiting for ${expr}; console: ${page.errors.join(' | ')}`);
    },
    async viewport(width, height, mobile) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
      await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile });
    },
    async shot(name, full = false) {
      if (!SHOTS) return;
      let clip;
      if (full) {
        const h = await page.eval('Math.min(document.documentElement.scrollHeight, 16000)');
        const w = await page.eval('innerWidth');
        clip = { x: 0, y: 0, width: w, height: h, scale: 1 };
      }
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(clip ? { clip } : {}) });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
    },
    close: () => ws.close()
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  page.on((m) => {
    // script.js fetches the booking availability sheet from Google on every page; when that external
    // request fails it logs "Failed to fetch at loadAvailability". Not related to this page.
    if (m.method === 'Runtime.consoleAPICalled' && JSON.stringify(m.params.args).includes('loadAvailability')) return;
    if (m.method === 'Runtime.exceptionThrown') page.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') page.errors.push(m.params.args.map((a) => a.value || a.description).join(' '));
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && m.params.response.url.startsWith(BASE)) page.failed.push(`${m.params.response.status} ${m.params.response.url}`);
  });
  return page;
}


const L = {
  en: {
    url: '/timor-leste-blue-whale.html', alt: '/beyond-the-season-atauro.html', home: '/',
    pickDates: '5 October 2027 – 8 October 2027', price: 'US$5,000', open: 'Open Trip 27–31 October 2027',
    errDates: 'Please pick your start and end date', ok: 'your request has arrived', fail: "that didn't work",
    waOpened: 'only sent once you press send', terms: 'Terms & Conditions: read and accepted'
  },
  de: {
    url: '/de/timor-leste-blue-whale.html', alt: '/de/beyond-the-season-atauro.html', home: '/de/',
    pickDates: '5. Oktober 2027 – 8. Oktober 2027', price: 'US$5.000', open: 'Open Trip 27.–31. Oktober 2027',
    errDates: 'Bitte wähl oben im Kalender', ok: 'deine Anfrage ist bei uns angekommen', fail: 'nicht geklappt',
    waOpened: 'Abgeschickt ist sie erst', terms: 'Reisebedingungen: gelesen und akzeptiert'
  }
};

let passed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ok  ', name); }
  catch (e) { console.log('  FAIL', name); throw e; }
}
const q = (s) => JSON.stringify(s);

async function clickDay(page, n) {
  await page.eval(`[...document.querySelectorAll('#mainCalendar button.cell')].find(b => b.textContent.trim() === '${n}').click()`);
  await sleep(60);
}

async function testLang(page, lang) {
  const c = L[lang];
  console.log(`\n[${lang}] ${c.url}`);
  await page.viewport(1440, 900, false);
  await page.goto(BASE + c.url);
  await page.waitFor(`document.querySelector('#rqForm') && document.querySelector('#rq-pick').textContent.length > 10`);

  await step('hero links to the July expedition', async () => {
    assert.equal(await page.eval(`document.querySelector('.hero .hero-alt').getAttribute('href')`), c.alt);
    await page.shot(`${lang}-timor-hero`);
  });

  await step('drone band with whales from above plays', async () => {
    await page.eval(`document.querySelector('.whale-band').scrollIntoView()`);
    await page.waitFor(`document.querySelector('.whale-band video.drone-loop') && document.querySelector('.whale-band video.drone-loop').classList.contains('is-playing')`, 8000);
    await sleep(600);
    await page.shot(`${lang}-whale-band`);
    await page.eval(`scrollTo(0, 0)`);
  });

  await step('empty submit shows errors, nothing is posted', async () => {
    await page.eval(`window.__posted = 0; window.rqPost = () => { window.__posted++; return Promise.resolve({ success: true }); }`);
    await page.eval(`document.querySelector('#rq-send').click()`);
    assert.equal(await page.eval(`document.querySelector('#rq-summary').classList.contains('show')`), true);
    assert.ok((await page.eval(`document.querySelector('#rq-pick-err').textContent`)).includes(c.errDates));
    assert.ok(await page.eval(`document.querySelector('#rq-terms-err').textContent.length > 0`));
    assert.equal(await page.eval(`window.__posted`), 0);
  });

  await step('calendar selection and guests flow into the form', async () => {
    await clickDay(page, 5); await clickDay(page, 8);
    const pick = await page.eval(`document.querySelector('#rq-pick').textContent`);
    assert.ok(pick.includes(c.pickDates), pick);
    assert.ok(pick.includes(c.price), pick);
    await page.eval(`(() => { const s = document.querySelector('#rq-guests'); s.value = '3'; s.dispatchEvent(new Event('change')); })()`);
    assert.equal(await page.eval(`document.querySelector('#mainPersons').value`), '3');
  });

  await step('valid private request posts the right fields and shows success', async () => {
    await page.eval(`window.rqPost = (fd) => { window.__fd = Object.fromEntries(fd); return Promise.resolve({ success: true }); }`);
    await page.eval(`(() => {
      const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
      set('rq-name', 'Test Person'); set('rq-email', 'test@example.com'); set('rq-message', 'Hello');
      document.getElementById('rq-terms').click();
      document.getElementById('rq-send').click();
    })()`);
    await page.waitFor(`document.querySelector('#rq-ok').classList.contains('show')`);
    const fd = await page.eval(`window.__fd`);
    assert.equal(fd.tourStart, '05.10.2027');
    assert.equal(fd.tourEnd, '08.10.2027');
    assert.equal(fd.tourPersons, '3');
    assert.equal(fd.requestType, 'booking');
    assert.equal(fd.access_key, '3831585c-b896-4509-8b56-d697171762c8');
    assert.ok(fd.subject.includes('Expedition Request'));
    assert.ok(fd.message.includes('Test Person') && fd.message.includes(c.terms), fd.message);
    assert.ok((await page.eval(`document.querySelector('#rq-ok').textContent`)).includes(c.ok));
    await page.eval(`document.querySelector('#request').scrollIntoView()`); await sleep(200);
    await page.shot(`${lang}-timor-request-ok`);
  });

  await step('"Reserve a spot" selects the Open Trip and scrolls to the form', async () => {
    await page.eval(`scrollTo(0, 0)`);
    await page.eval(`document.querySelector('#open-trip [data-open-request]').click()`);
    await sleep(1200);
    assert.equal(await page.eval(`document.querySelector('input[name=rqType]:checked').value`), 'open');
    assert.ok((await page.eval(`document.querySelector('#rq-pick').textContent`)).includes(c.open));
    assert.equal(await page.eval(`document.body.classList.contains('booking-open')`), false, 'modal must not open');
    const top = await page.eval(`document.querySelector('#request').getBoundingClientRect().top`);
    assert.ok(Math.abs(top) < 200, 'scrolled to form, top=' + top);
  });

  await step('WhatsApp builds a prefilled message without email', async () => {
    await page.eval(`window.rqOpenUrl = (u) => { window.__wa = u; }`);
    await page.eval(`(() => { document.getElementById('rq-name').value = 'Wa Tester'; document.getElementById('rq-email').value = ''; document.getElementById('rq-terms').checked = true; document.getElementById('rq-wa-btn').click(); })()`);
    const url = await page.eval(`window.__wa || ''`);
    assert.ok(url.startsWith('https://wa.me/4915222454651?text='), url);
    const text = decodeURIComponent(url.split('text=')[1]);
    assert.ok(text.includes('Wa Tester') && text.includes('Open Trip'), text);
    assert.ok((await page.eval(`document.querySelector('#rq-status-msg').textContent`)).includes(c.waOpened));
  });

  await step('"Write to us" switches to a question without terms', async () => {
    await page.eval(`document.querySelector('[data-open-request][data-mode=contact]').click()`);
    await sleep(300);
    assert.equal(await page.eval(`document.querySelector('input[name=rqType]:checked').value`), 'question');
    assert.equal(await page.eval(`document.querySelector('#rq-terms-row').hidden`), true);
  });

  await step('failed sending shows the copy fallback, not a success', async () => {
    await page.eval(`window.rqPost = () => Promise.resolve({ success: false, message: 'x' })`);
    await page.eval(`(() => { document.getElementById('rq-email').value = 'a@b.de'; document.getElementById('rq-message').value = 'Frage'; document.querySelector('#rq-ok').classList.remove('show'); document.getElementById('rq-send').click(); })()`);
    await page.waitFor(`document.querySelector('#rq-status').classList.contains('show')`);
    assert.ok((await page.eval(`document.querySelector('#rq-status-msg').textContent`)).includes(c.fail));
    assert.equal(await page.eval(`document.querySelector('#rq-ok').classList.contains('show')`), false);
  });

  await step('mobile layout has no sideways scroll', async () => {
    await page.viewport(390, 844, true);
    await page.goto(BASE + c.url);
    assert.ok(await page.eval(`document.documentElement.scrollWidth <= innerWidth + 1`));
    await page.eval(`document.querySelector('#request').scrollIntoView()`); await sleep(300);
    await page.shot(`${lang}-timor-request-mobile`);
  });

  await step('homepage teaser renders full-bleed', async () => {
    await page.viewport(1440, 900, false);
    await page.goto(BASE + c.home);
    await page.eval(`document.querySelector('#beyond-the-season').scrollIntoView()`); await sleep(500);
    const r = await page.eval(`(() => { const m = document.querySelector('.bts-teaser-media').getBoundingClientRect(); return [m.left, m.height]; })()`);
    assert.ok(r[0] <= 1 && r[1] > 400, JSON.stringify(r));
    await page.shot(`${lang}-home-teaser`);
    await page.eval(`scrollBy(0, -500)`); await sleep(300);
    await page.shot(`${lang}-home-teaser-above`);
    await page.viewport(390, 844, true);
    await page.goto(BASE + c.home);
    await page.eval(`document.querySelector('#beyond-the-season').scrollIntoView()`); await sleep(400);
    await page.shot(`${lang}-home-teaser-mobile`);
  });

  assert.deepEqual(page.errors, [], 'console errors: ' + page.errors.join(' | '));
  assert.deepEqual(page.failed, [], 'failed requests: ' + page.failed.join(' | '));
}

const { proc, port } = await launch();
try {
  const page = await openPage(port);
  await testLang(page, 'en');
  await testLang(page, 'de');
  page.close();
  console.log(`\n${passed} checks passed`);
} finally {
  proc.kill();
}
