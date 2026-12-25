/**
 * End-to-end test of "Beyond the Season – The Atauro Expedition" (EN + DE)
 * in real headless Chrome via the DevTools protocol (no extra dependencies).
 *
 *   1. serve the site:   .venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1
 *   2. run:              node tests/e2e/atauro.e2e.mjs [screenshot-dir]
 *      (BASE_URL=http://127.0.0.1:8000 is the default here)
 *
 * WhatsApp/email are never really opened: the test sets window.btsOpenUrl
 * to capture the generated links and checks their content.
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
    url: '/beyond-the-season-atauro.html', other: '/de/beyond-the-season-atauro.html',
    friends: 'Travelling with friends (3 people)', date: 'Expedition 02 · 16–20 July 2027',
    ack: 'Confirmed: I understand that this is a pilot expedition', subject: 'Application: Beyond the Season',
    status: 'only sent once you press send', errName: 'Please enter your full name.', errEmail: 'valid email address',
    nav: 'Beyond the Season · July 2027', home: '/', homeCta: 'Discover the expedition', whale: '/timor-leste-blue-whale.html'
  },
  de: {
    url: '/de/beyond-the-season-atauro.html', other: '/beyond-the-season-atauro.html',
    friends: 'Mit Freunden (3 Personen)', date: 'Expedition 02 · 16.–20. Juli 2027',
    ack: 'Bestätigt: Ich verstehe, dass es sich um eine Pilotexpedition handelt', subject: 'Bewerbung: Beyond the Season',
    status: 'Abgeschickt ist sie erst', errName: 'Bitte gib deinen vollständigen Namen ein.', errEmail: 'gültige E-Mail-Adresse',
    nav: 'Beyond the Season · Juli 2027', home: '/de/', homeCta: 'Expedition entdecken', whale: '/de/timor-leste-blue-whale.html'
  }
};

let passed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ok  ', name); }
  catch (e) { console.log('  FAIL', name); throw e; }
}

async function scrollThrough(page) {
  await page.eval(`(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); })()`);
  await sleep(800);
}

async function testLang(page, lang) {
  const c = L[lang];
  console.log(`\n[${lang}] ${c.url}`);
  await page.viewport(1366, 900, false);
  await page.goto(BASE + c.url);
  await page.waitFor(`document.querySelector('.header .nav')`);

  await step('page renders, one h1, no console errors', async () => {
    assert.equal(await page.eval(`document.querySelectorAll('h1').length`), 1);
    assert.equal(await page.eval(`document.querySelector('h1').textContent.trim()`), 'Beyond the Season');
    assert.deepEqual(page.errors, []);
  });

  await step('navigation contains the expedition (desktop + mobile)', async () => {
    const links = await page.eval(`[...document.querySelectorAll('.header a')].filter(a => a.getAttribute('href') === '${c.url}').map(a => a.textContent.trim())`);
    assert.ok(links.length >= 2, 'expected desktop + mobile link');
    assert.ok(links.every((t) => t === c.nav), JSON.stringify(links));
  });

  await step('language switcher points to the translated page', async () => {
    await page.waitFor(`document.getElementById('langSwitcher').getAttribute('href') !== '#'`);
    assert.equal(await page.eval(`document.getElementById('langSwitcher').getAttribute('href')`), c.other);
    assert.equal(await page.eval(`document.getElementById('langSwitcherMobile').getAttribute('href')`), c.other);
  });

  await step('dates and prices are shown consistently', async () => {
    const txt = await page.eval(`document.querySelector('main').innerText`);
    const d1 = lang === 'en' ? '10–14 July 2027' : '10.–14. Juli 2027';
    const d2 = lang === 'en' ? '16–20 July 2027' : '16.–20. Juli 2027';
    for (const s of [d1, d2, lang === 'en' ? 'US$1,100' : 'US$1.100', lang === 'en' ? 'US$5,500' : 'US$5.500', 'US$220']) assert.ok(txt.includes(s), 'missing ' + s);
    assert.ok(!/to be confirmed|tbc|noch offen/i.test(txt), 'no "to be confirmed" wording');
    const ld = await page.eval(`[...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent))`);
    const faq = ld.find((x) => x['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, 16);
  });

  await step('FAQ accordion opens and closes', async () => {
    await page.eval(`document.getElementById('fq1').click()`);
    assert.equal(await page.eval(`document.getElementById('fq1').getAttribute('aria-expanded')`), 'true');
    assert.equal(await page.eval(`document.getElementById('fa1').hidden`), false);
    await page.eval(`document.getElementById('fq1').click()`);
    assert.equal(await page.eval(`document.getElementById('fa1').hidden`), true);
  });

  await step('header "Request expedition" leads to the application form', async () => {
    await page.eval(`document.querySelector('.header-actions [data-mode="booking"]').click()`);
    await page.waitFor(`Math.abs(document.getElementById('apply').getBoundingClientRect().top) < 200`, 4000);
    assert.equal(await page.eval(`document.body.classList.contains('booking-open')`), false);
    await page.waitFor(`document.activeElement && document.activeElement.id === 'bts-name'`, 2000);
    // "Ask a question" still opens the general modal
    await page.eval(`document.querySelector('.header-actions [data-mode="contact"]').click()`);
    await page.waitFor(`document.body.classList.contains('booking-open')`);
    await page.eval(`document.getElementById('closeBooking').click()`);
  });

  await page.eval(`window.__opened = []; window.btsOpenUrl = (u, tab) => window.__opened.push([u, tab]);`);

  await step('empty submit shows errors and opens nothing', async () => {
    await page.eval(`document.querySelector('[data-bts-send="wa"]').click()`);
    assert.equal(await page.eval(`window.__opened.length`), 0);
    assert.equal(await page.eval(`document.getElementById('bts-summary').classList.contains('show')`), true);
    assert.equal(await page.eval(`document.getElementById('bts-name-err').textContent`), c.errName);
    assert.equal(await page.eval(`document.activeElement.id`), 'bts-name');
    for (const id of ['bts-email-err', 'bts-arr-err', 'bts-date-err', 'bts-ack-err']) assert.ok((await page.eval(`document.getElementById('${id}').textContent`)).length > 5, id);
    assert.equal(await page.eval(`document.getElementById('bts-status').classList.contains('show')`), false);
  });

  await step('invalid email and missing friend count are caught', async () => {
    await page.eval(`(() => {
      const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
      set('bts-name', 'Anna Müller'); set('bts-email', 'anna@example');
      document.querySelector('input[name=arrangement][value=friends]').click();
      document.querySelector('input[name=date][value=d2]').click();
      document.getElementById('bts-ack').click();
    })()`);
    assert.equal(await page.eval(`document.getElementById('bts-friends-wrap').hidden`), false);
    await page.eval(`document.querySelector('[data-bts-send="mail"]').click()`);
    assert.equal(await page.eval(`window.__opened.length`), 0);
    assert.ok((await page.eval(`document.getElementById('bts-email-err').textContent`)).includes(c.errEmail));
    assert.ok((await page.eval(`document.getElementById('bts-friends-err').textContent`)).length > 5);
    assert.equal(await page.eval(`document.getElementById('bts-email').getAttribute('aria-invalid')`), 'true');
  });

  await step('WhatsApp link is correctly encoded and complete', async () => {
    await page.eval(`(() => {
      const e = document.getElementById('bts-email'); e.value = 'anna@example.com'; e.dispatchEvent(new Event('input', { bubbles: true }));
      const f = document.getElementById('bts-friends'); f.value = '3'; f.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('bts-why').value = 'Ocean & villages: "why not?" – 100% curious 🐋\\nSecond line';
    })()`);
    await page.eval(`document.querySelector('[data-bts-send="wa"]').click()`);
    const [[url, tab]] = await page.eval(`window.__opened`);
    assert.equal(tab, true);
    assert.ok(url.startsWith('https://wa.me/4915222454651?text='), url.slice(0, 60));
    const raw = url.split('?text=')[1];
    assert.ok(!/[\s&#]/.test(raw), 'text param must be fully encoded');
    const text = decodeURIComponent(raw);
    for (const s of ['Anna Müller', 'anna@example.com', c.friends, c.date, c.ack, 'Ocean & villages: "why not?" – 100% curious 🐋\nSecond line']) assert.ok(text.includes(s), 'missing in WA text: ' + s);
    assert.equal(await page.eval(`document.getElementById('bts-status').classList.contains('show')`), true);
    assert.ok((await page.eval(`document.getElementById('bts-status-msg').textContent`)).includes(c.status));
    assert.equal(await page.eval(`document.getElementById('bts-status-text').value`), text);
    assert.equal(await page.eval(`document.getElementById('bts-summary').classList.contains('show')`), false);
    if (SHOTS) { await page.eval(`document.getElementById('apply').scrollIntoView()`); await sleep(400); await page.shot(`${lang}-form-after-whatsapp`); }
  });

  await step('email link has subject and CRLF body', async () => {
    await page.eval(`document.querySelector('input[name=arrangement][value=private]').click(); document.querySelector('input[name=date][value=either]').click();`);
    assert.equal(await page.eval(`document.getElementById('bts-friends-wrap').hidden`), true);
    await page.eval(`document.querySelector('[data-bts-send="mail"]').click()`);
    const [url, tab] = (await page.eval(`window.__opened`))[1];
    assert.equal(tab, false);
    assert.ok(url.startsWith('mailto:requesttwinexpeditions@gmail.com?subject='));
    const q = new URLSearchParams(url.split('?')[1].replace(/\+/g, '%2B'));
    assert.ok(q.get('subject').startsWith(c.subject));
    const body = q.get('body');
    assert.ok(body.includes('\r\n'), 'CRLF line breaks');
    assert.ok(body.includes(lang === 'en' ? 'Private group of five (5 people)' : 'Private Gruppe mit fünf Personen (5 Personen)'));
    assert.ok(body.includes(lang === 'en' ? 'Either date works for me' : 'Beide Termine passen mir'));
  });

  await step('all images load (after scrolling through the page)', async () => {
    await scrollThrough(page);
    const broken = await page.eval(`[...document.images].filter(i => i.closest('main') && (!i.complete || i.naturalWidth === 0)).map(i => i.currentSrc || i.src)`);
    assert.deepEqual(broken, []);
    assert.deepEqual(page.failed, []);
  });

  await step('no media placeholder, Berau drone loop plays', async () => {
    assert.equal(await page.eval(`document.querySelectorAll('.bts-todo').length`), 0);
    await page.eval(`document.querySelector('#berau').scrollIntoView()`);
    await page.waitFor(`document.querySelector('video.drone-loop') && document.querySelector('video.drone-loop').classList.contains('is-playing')`, 8000);
  });

  if (SHOTS) { await page.goto(BASE + c.url); await scrollThrough(page); await page.shot(`${lang}-desktop-full`, true); }

  await step('mobile 390px: no horizontal overflow, burger menu has the link', async () => {
    await page.viewport(390, 844, true);
    await page.goto(BASE + c.url);
    await page.waitFor(`document.getElementById('burger')`);
    assert.ok(await page.eval(`document.documentElement.scrollWidth <= innerWidth + 1`), 'overflow: ' + await page.eval('document.documentElement.scrollWidth'));
    await page.eval(`document.getElementById('burger').click()`);
    assert.equal(await page.eval(`document.getElementById('mobileMenu').hidden`), false);
    assert.ok(await page.eval(`!!document.querySelector('#mobileMenu a[href="${c.url}"]')`));
    await page.eval(`document.querySelector('#mobileMenu [data-mode="booking"]').click()`);
    await page.waitFor(`Math.abs(document.getElementById('apply').getBoundingClientRect().top) < 200`, 4000);
    assert.equal(await page.eval(`document.getElementById('mobileMenu').hidden`), true);
    assert.equal(await page.eval(`document.body.classList.contains('booking-open')`), false);
    if (SHOTS) { await page.eval('scrollTo(0,0)'); await sleep(300); await page.shot(`${lang}-mobile-hero`); await scrollThrough(page); await page.shot(`${lang}-mobile-full`, true); }
  });

  await step('tablet 820px: no horizontal overflow', async () => {
    await page.viewport(820, 1180, true);
    await page.goto(BASE + c.url);
    assert.ok(await page.eval(`document.documentElement.scrollWidth <= innerWidth + 1`));
  });

  await step('reduced motion: content is visible without animation', async () => {
    await page.viewport(1366, 900, false);
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.goto(BASE + c.url);
    const hidden = await page.eval(`[...document.querySelectorAll('.bts-rv')].filter(e => getComputedStyle(e).opacity !== '1').length`);
    assert.equal(hidden, 0);
    await page.send('Emulation.setEmulatedMedia', { features: [] });
  });

  await step('homepage teaser and blue whale cross-promo link here', async () => {
    for (const p of [c.home, c.whale]) {
      await page.goto(BASE + p);
      const href = await page.eval(`(document.querySelector('.bts-teaser .btn, .bts-promo .btn') || {}).getAttribute?.('href')`);
      assert.equal(href, c.url, p);
      if (p === c.home) assert.equal(await page.eval(`document.querySelector('.bts-teaser .btn').textContent.trim()`), c.homeCta);
      assert.deepEqual(page.errors, [], p);
      if (SHOTS) { await page.eval(`document.querySelector('.bts-teaser, .bts-promo').scrollIntoView()`); await sleep(500); await page.shot(`${lang}-${p === c.home ? 'home-teaser' : 'whale-promo'}`); }
    }
  });
}

const { proc, port } = await launch();
let code = 0;
try {
  const page = await openPage(port);
  for (const lang of ['en', 'de']) { page.errors.length = 0; page.failed.length = 0; await testLang(page, lang); }
  page.close();
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  proc.kill();
}
process.exit(code);
