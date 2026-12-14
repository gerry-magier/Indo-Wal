/**
 * Blue Whale Challenge – admin dashboard (/admin/quiz/).
 * Auth: Supabase Auth (email + password) via its REST API, no SDK.
 * Authorization happens in the database: every bwq_admin_* function checks
 * that the signed-in user is listed in public.quiz_admins.
 */
import { CONFIG } from '../bwq-config.js';
import { QUESTIONS } from '../bwq-questions.js';
import { toCsv } from './bwq-csv.js';

const TOKEN_KEY = 'twin_bwq_admin_auth';
const PAGE = 50;
const BINS = ['< ⅛×', '⅛–¼×', '¼–½×', '½–0.8×', '0.8–1.25×', '1.25–2×', '2–4×', '4–8×', '> 8×'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ui = {
  login: $('[data-login]'), loginForm: $('[data-login-form]'), loginError: $('[data-login-error]'),
  app: $('[data-app]'), user: $('[data-user]'), userEmail: $('[data-user-email]'),
  filters: $('[data-filters]'), status: $('[data-status]'), tip: $('[data-tip]')
};
let auth = loadAuth();
let filters = null;
let dash = null;
let sessionPage = 0;

if (!CONFIG.supabaseUrl || !CONFIG.anonKey) {
  $('[data-notconfigured]').hidden = false;
} else {
  boot();
}

/* ---------------- auth ---------------- */

function loadAuth() {
  try { return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); } catch (e) { return null; }
}
function saveAuth(a) {
  auth = a;
  if (a) sessionStorage.setItem(TOKEN_KEY, JSON.stringify(a)); else sessionStorage.removeItem(TOKEN_KEY);
}
const base = () => CONFIG.supabaseUrl.replace(/\/$/, '');

async function authRequest(grant, body) {
  const res = await fetch(`${base()}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: CONFIG.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.error || `HTTP ${res.status}`);
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    email: data.user && data.user.email
  };
}

async function token() {
  if (!auth) throw new Error('signed_out');
  if (Date.now() > auth.expires_at - 60000) {
    try {
      saveAuth(await authRequest('refresh_token', { refresh_token: auth.refresh_token }));
    } catch (e) {
      saveAuth(null);
      showLogin('Your session expired. Please sign in again.');
      throw e;
    }
  }
  return auth.access_token;
}

async function rpc(fn, args = {}) {
  const res = await fetch(`${base()}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: CONFIG.anonKey,
      Authorization: `Bearer ${await token()}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401) {
    saveAuth(null);
    showLogin('Please sign in again.');
    throw new Error('unauthorized');
  }
  if (!res.ok) throw new Error((data && data.message) || `HTTP ${res.status}`);
  return data;
}

function showLogin(msg) {
  ui.app.hidden = true;
  ui.user.hidden = true;
  ui.login.hidden = false;
  ui.loginError.textContent = msg || '';
}

async function boot() {
  ui.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(ui.loginForm);
    ui.loginError.textContent = 'Signing in…';
    try {
      saveAuth(await authRequest('password', { email: f.get('email'), password: f.get('password') }));
      ui.loginForm.reset();
      await enter();
    } catch (err) {
      ui.loginError.textContent = err.message === 'not_admin'
        ? 'This account is not a quiz admin.'
        : `Sign-in failed: ${err.message}`;
    }
  });
  $('[data-logout]').addEventListener('click', async () => {
    try {
      await fetch(`${base()}/auth/v1/logout`, { method: 'POST', headers: { apikey: CONFIG.anonKey, Authorization: `Bearer ${auth.access_token}` } });
    } catch (e) { /* ignore */ }
    saveAuth(null);
    showLogin('Signed out.');
  });
  setupFilters();
  if (auth) {
    try { await enter(); } catch (e) { showLogin(); }
  } else {
    showLogin();
  }
}

async function enter() {
  const ok = await rpc('bwq_admin_is_admin');
  if (ok !== true) {
    saveAuth(null);
    throw new Error('not_admin');
  }
  ui.login.hidden = true;
  ui.app.hidden = false;
  ui.user.hidden = false;
  ui.userEmail.textContent = auth.email || '';
  await refresh();
}

/* ---------------- filters ---------------- */

function setupFilters() {
  const tzSel = $('[data-tz]');
  const zones = ['Europe/Berlin', 'UTC', 'Asia/Dili', 'Australia/Perth', 'Australia/Sydney', 'Asia/Singapore', 'America/New_York', 'America/Los_Angeles', 'Europe/London'];
  let all = [];
  try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { /* old browser */ }
  const list = [...zones, ...all.filter((z) => !zones.includes(z))];
  tzSel.innerHTML = list.map((z) => `<option>${z}</option>`).join('');
  tzSel.value = 'Europe/Berlin';
  const preset = ui.filters.elements.preset;
  preset.addEventListener('change', () => {
    $$('[data-custom]').forEach((l) => { l.hidden = preset.value !== 'custom'; });
  });
  ui.filters.addEventListener('submit', (e) => {
    e.preventDefault();
    sessionPage = 0;
    refresh();
  });
  $('[data-session-status]').addEventListener('change', () => { sessionPage = 0; loadSessions(); });
  $('[data-prev]').addEventListener('click', () => { if (sessionPage > 0) { sessionPage--; loadSessions(); } });
  $('[data-next]').addEventListener('click', () => { sessionPage++; loadSessions(); });
  $$('[data-export]').forEach((b) => b.addEventListener('click', () => exportCsv(b.getAttribute('data-export'))));
}

function todayIn(tz) {
  // yyyy-mm-dd of "now" in the selected zone
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function readFilters() {
  const f = ui.filters.elements;
  const tz = f.tz.value || 'Europe/Berlin';
  const today = todayIn(tz);
  let from = null;
  let to = null;
  if (f.preset.value === 'today') { from = today; to = today; }
  else if (['7', '30', '90'].includes(f.preset.value)) { from = addDays(today, -(Number(f.preset.value) - 1)); to = today; }
  else if (f.preset.value === 'custom') { from = f.from.value || null; to = f.to.value || null; }
  return { p_from: from, p_to: to, p_tz: tz, p_language: f.language.value || null };
}

/* ---------------- load ---------------- */

async function refresh() {
  filters = readFilters();
  ui.status.textContent = 'Loading…';
  try {
    dash = await rpc('bwq_admin_dashboard', filters);
    renderKpis(dash);
    renderDaily(dash.daily);
    renderFunnel(dash.funnel);
    renderBreakdown(dash.kpi);
    renderQuestions(dash.questions);
    $('[data-abandon]').textContent = dash.abandon_minutes;
    await loadSessions();
    ui.status.textContent = `Updated ${new Date().toLocaleTimeString()}`;
  } catch (e) {
    ui.status.textContent = `Error: ${e.message}`;
  }
}

/* ---------------- render: KPIs ---------------- */

const nf = (v, d = 0) => (v == null ? '–' : Number(v).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
const dur = (s) => (s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} min`);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderKpis(d) {
  const k = d.kpi;
  const ctr = k.completed ? (100 * k.cta_sessions_completed / k.completed) : null;
  const tiles = [
    ['Starts today', nf(k.starts_today), 'Ignores the period filter'],
    ['Completed today', nf(k.completed_today), 'Ignores the period filter'],
    ['Starts, last 7 days', nf(k.starts_7d), 'Rolling 7×24 h'],
    ['Starts, last 30 days', nf(k.starts_30d), 'Rolling 30×24 h'],
    ['Sessions in period', nf(k.sessions), 'Sessions, not people'],
    ['Completion rate', k.completion_rate == null ? '–' : `${nf(k.completion_rate, 1)}%`, `${nf(k.completed)} completed`],
    ['Average estimation score', k.avg_accuracy == null ? '–' : `${nf(k.avg_accuracy, 1)}%`, `Avg. ${nf(k.avg_score)} / 900 points`],
    ['Median estimation score', k.median_accuracy == null ? '–' : `${nf(k.median_accuracy, 1)}%`, 'Completed sessions'],
    ['Average completion time', dur(k.avg_duration_seconds), `Median ${dur(k.median_duration_seconds)}`],
    ['Expedition CTA clicks', nf(k.cta_clicks), `${nf(k.shares)} shares · ${nf(k.restarts)} restarts`],
    ['CTA click-through', ctr == null ? '–' : `${nf(ctr, 1)}%`, 'Completed sessions with ≥ 1 click']
  ];
  $('[data-kpis]').innerHTML = tiles.map(([label, value, sub]) =>
    `<div class="adm-kpi"><span class="l">${esc(label)}</span><span class="v">${esc(value)}</span><span class="s">${esc(sub)}</span></div>`).join('');
}

/* ---------------- render: daily line chart ---------------- */

function renderDaily(days) {
  const host = $('[data-daily]');
  const W = Math.max(320, host.clientWidth || 800);
  const H = 240;
  const m = { l: 40, r: 16, t: 14, b: 28 };
  const n = days.length;
  const max = Math.max(1, ...days.map((d) => Math.max(d.starts, d.completions)));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const x = (i) => m.l + (n <= 1 ? (W - m.l - m.r) / 2 : (i / (n - 1)) * (W - m.l - m.r));
  const y = (v) => m.t + (1 - v / top) * (H - m.t - m.b);
  let svg = '';
  for (let v = 0; v <= top; v += step) {
    svg += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  const labelEvery = Math.max(1, Math.ceil(n / 8));
  days.forEach((d, i) => {
    if (i % labelEvery === 0 || i === n - 1) svg += `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="middle">${shortDate(d.day)}</text>`;
  });
  const line = (key, cls) => {
    const pts = days.map((d, i) => `${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
    let out = n > 1 ? `<polyline class="${cls}" points="${pts}"/>` : '';
    if (n <= 45) out += days.map((d, i) => `<circle class="${cls}-dot" cx="${x(i)}" cy="${y(d[key])}" r="4"/>`).join('');
    return out;
  };
  svg += line('starts', 's1') + line('completions', 's2');
  if (n) {
    const last = days[n - 1];
    svg += `<text class="dl" x="${x(n - 1) - 6}" y="${y(last.starts) - 9}" text-anchor="end">Starts ${last.starts}</text>`;
  }
  svg += `<line class="cross" data-cross x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>`;
  svg += `<rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/>`;
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Starts and completions per day, see table below">${svg}</svg>`;
  const hit = $('.hit', host);
  const cross = $('[data-cross]', host);
  hit.addEventListener('pointermove', (e) => {
    const r = hit.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * (W - m.l - m.r);
    const i = n <= 1 ? 0 : Math.round((px / (W - m.l - m.r)) * (n - 1));
    const d = days[Math.max(0, Math.min(n - 1, i))];
    if (!d) return;
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    tip(e, `<strong>${esc(longDate(d.day))}</strong><br><span class="k k-1"></span>Starts ${d.starts}<br><span class="k k-2"></span>Completions ${d.completions}<br>CTA clicks ${d.cta_clicks}`);
  });
  hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
  $('[data-daily-table]').innerHTML = table(['Day', 'Starts', 'Completions', 'CTA clicks'],
    days.map((d) => [d.day, d.starts, d.completions, d.cta_clicks]));
}

function niceStep(max) {
  const raw = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const s = raw / p;
  return Math.max(1, (s <= 1 ? 1 : s <= 2 ? 2 : s <= 5 ? 5 : 10) * p);
}
const shortDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/* ---------------- render: funnel + breakdown ---------------- */

function hbars(rows, total) {
  return `<ol class="adm-hbars">${rows.map(([label, v]) => {
    const pct = total ? (100 * v) / total : 0;
    return `<li><span class="l">${esc(label)}</span><span class="b"><i style="width:${pct.toFixed(1)}%"></i></span><span class="v">${nf(v)} <small>${nf(pct, 0)}%</small></span></li>`;
  }).join('')}</ol>`;
}

function renderFunnel(f) {
  const rows = [['Started', f.started], ...f.answered.map((v, i) => [`Answered Q${i + 1}`, v]), ['Completed', f.completed]];
  $('[data-funnel]').innerHTML = hbars(rows, f.started);
}

function renderBreakdown(k) {
  const total = k.sessions;
  const lang = Object.entries(k.by_language || {}).map(([key, v]) => [key === 'de' ? 'German' : key === 'en' ? 'English' : key, v]);
  const dev = Object.entries(k.by_device || {}).map(([key, v]) => [key[0].toUpperCase() + key.slice(1), v]);
  $('[data-breakdown]').innerHTML =
    `<h3 class="adm-h3">Status</h3>${hbars([['Completed', k.completed], ['Active', k.active], ['Abandoned', k.abandoned]], total)}` +
    `<h3 class="adm-h3">Language</h3>${hbars(lang, total)}` +
    `<h3 class="adm-h3">Device (viewport width)</h3>${hbars(dev, total)}`;
}

/* ---------------- render: questions ---------------- */

function renderQuestions(list) {
  const host = $('[data-questions]');
  if (!list.length) {
    host.innerHTML = '<p class="adm-muted">No answers in this period.</p>';
    return;
  }
  host.innerHTML = list.map((q) => {
    const meta = QUESTIONS.find((x) => x.id === q.question_id);
    const title = meta ? `${String(meta.position).padStart(2, '0')} · ${meta.en.category}` : q.question_id;
    const max = Math.max(1, ...q.histogram);
    const bars = q.histogram.map((c, i) => {
      const h = (c / max) * 100;
      return `<div class="bin${i === 4 ? ' is-ref' : ''}" data-tip-html="${esc(`<strong>${BINS[i]} the reference</strong><br>${c} estimate${c === 1 ? '' : 's'} (${q.n ? Math.round(100 * c / q.n) : 0}%)`)}"><i style="height:${h.toFixed(1)}%"></i><span>${BINS[i]}</span></div>`;
    }).join('');
    const u = q.unit;
    const dirWord = Number(q.median_signed_deviation_pct) < 0 ? 'under' : 'over';
    return `<article class="adm-card adm-q">
      <header><h3>${esc(title)}</h3><p class="adm-muted">${esc(meta ? meta.en.question : '')}${q.question_version > 1 ? ` (v${q.question_version})` : ''}</p></header>
      <dl class="adm-qstats">
        <div><dt>Estimates</dt><dd>${nf(q.n)}</dd></div>
        <div><dt>Reference</dt><dd>${nf(q.reference_value, 2)} ${esc(u)}</dd></div>
        <div><dt>Median estimate</dt><dd>${nf(q.median_guess, 2)} ${esc(u)}</dd></div>
        <div><dt>Average estimate</dt><dd>${nf(q.avg_guess, 2)} ${esc(u)}</dd></div>
        <div><dt>Lowest / highest</dt><dd>${nf(q.min_guess, 2)} / ${nf(q.max_guess, 2)}</dd></div>
        <div><dt>Average points</dt><dd>${nf(q.avg_points, 1)}</dd></div>
        <div><dt>Median error</dt><dd>${nf(q.median_abs_error_pct, 0)}%</dd></div>
        <div><dt>Median deviation</dt><dd>${nf(q.median_signed_deviation_pct, 0)}% <small>(${dirWord})</small></dd></div>
        <div><dt>Above / below</dt><dd>${nf(q.pct_above, 0)}% / ${nf(q.pct_below, 0)}%</dd></div>
        <div><dt>Avg. time to answer</dt><dd>${q.avg_time_to_answer_seconds == null ? '–' : nf(q.avg_time_to_answer_seconds, 0) + ' s'}</dd></div>
      </dl>
      <div class="adm-hist" role="img" aria-label="Distribution of estimates: ${q.histogram.map((c, i) => `${BINS[i]}: ${c}`).join(', ')}">${bars}</div>
    </article>`;
  }).join('');
  $$('[data-tip-html]', host).forEach((el) => {
    el.addEventListener('pointermove', (e) => tip(e, el.getAttribute('data-tip-html')));
    el.addEventListener('pointerleave', hideTip);
  });
}

/* ---------------- sessions ---------------- */

async function loadSessions() {
  const status = $('[data-session-status]').value || null;
  const res = await rpc('bwq_admin_sessions', { ...filters, p_status: status, p_limit: PAGE, p_offset: sessionPage * PAGE });
  const rows = res.rows.map((s) => [
    `<button type="button" class="adm-link" data-session="${esc(s.id)}">${esc(s.id.slice(0, 8))}</button>`,
    esc(fmtTime(s.started_at)), esc(s.status), esc(s.language), esc(s.device_category || '–'),
    `${s.answered_questions}/9`, s.total_score, s.overall_accuracy == null ? '–' : `${nf(s.overall_accuracy, 1)}%`, dur(s.duration_seconds)
  ]);
  $('[data-sessions]').innerHTML = table(['Session', `Started (${filters.p_tz})`, 'Status', 'Lang.', 'Device', 'Answered', 'Points', 'Score', 'Time'], rows, true);
  const pages = Math.max(1, Math.ceil(res.total / PAGE));
  $('[data-page]').textContent = `${res.total} sessions · page ${sessionPage + 1} of ${pages}`;
  $('[data-prev]').disabled = sessionPage === 0;
  $('[data-next]').disabled = sessionPage + 1 >= pages;
  $$('[data-session]').forEach((b) => b.addEventListener('click', () => showDetail(b.getAttribute('data-session'))));
}

function fmtTime(ts) {
  if (!ts) return '–';
  return new Intl.DateTimeFormat('en-GB', { timeZone: filters.p_tz, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts));
}

async function showDetail(id) {
  const box = $('[data-detail]');
  box.hidden = false;
  box.innerHTML = '<p class="adm-muted">Loading…</p>';
  const d = await rpc('bwq_admin_session_detail', { p_session_id: id });
  const s = d.session;
  box.innerHTML = `<div class="adm-card-head"><h3 class="adm-h3">Session ${esc(id)}</h3><button type="button" class="adm-btn adm-btn-ghost" data-close>Close</button></div>
    <p class="adm-muted">${esc(s.language)} · ${esc(s.device_category || 'unknown device')} · ${esc(s.status)} · started ${esc(fmtTime(s.started_at))} · ${esc(s.quiz_version)}</p>
    ${table(['#', 'Question', 'Estimate', 'Reference', 'Deviation', 'Points', 'Time to answer'], d.answers.map((a) => [
      a.question_position, esc(a.question_id), `${nf(a.guess, 3)} ${esc(a.unit)}`, `${nf(a.reference_value, 3)} ${esc(a.unit)}`,
      `${Number(a.signed_percentage_deviation) > 0 ? '+' : ''}${nf(a.signed_percentage_deviation, 1)}%`, a.points,
      a.time_to_answer_seconds == null ? '–' : `${a.time_to_answer_seconds} s`]), true)}
    <h3 class="adm-h3">Events</h3>
    ${table(['Time', 'Event', 'Details'], d.events.map((e) => [esc(fmtTime(e.created_at)), esc(e.event_type), esc(JSON.stringify(e.metadata))]), true)}`;
  $('[data-close]', box).addEventListener('click', () => { box.hidden = true; });
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------------- export ---------------- */

async function exportCsv(kind) {
  ui.status.textContent = 'Preparing export…';
  try {
    let rows;
    if (kind === 'sessions') rows = (await rpc('bwq_admin_sessions', { ...filters, p_status: null, p_limit: 50000, p_offset: 0 })).rows;
    else if (kind === 'answers') rows = await rpc('bwq_admin_export_answers', filters);
    else if (kind === 'daily') rows = dash.daily;
    else rows = dash.questions.map((q) => {
      const r = { ...q };
      BINS.forEach((b, i) => { r[`hist_${i + 1}_${b.replace(/[^0-9a-z.–<>]/gi, '')}`] = q.histogram[i]; });
      delete r.histogram;
      return r;
    });
    const range = `${filters.p_from || 'start'}_${filters.p_to || 'today'}${filters.p_language ? '_' + filters.p_language : ''}`;
    download(`blue-whale-challenge_${kind}_${range}.csv`, toCsv(rows));
    ui.status.textContent = `Exported ${rows.length} rows.`;
  } catch (e) {
    ui.status.textContent = `Export failed: ${e.message}`;
  }
}

function download(name, text) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------------- helpers ---------------- */

function table(head, rows, raw) {
  if (!rows.length) return '<p class="adm-muted">No data.</p>';
  return `<table class="adm-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>` +
    `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${raw ? c : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function tip(e, html) {
  ui.tip.innerHTML = html;
  ui.tip.hidden = false;
  const pad = 14;
  const w = ui.tip.offsetWidth;
  const left = e.clientX + pad + w > window.innerWidth ? e.clientX - pad - w : e.clientX + pad;
  ui.tip.style.left = `${Math.max(4, left)}px`;
  ui.tip.style.top = `${e.clientY + pad}px`;
}
function hideTip() { ui.tip.hidden = true; }

window.addEventListener('resize', () => { if (dash) renderDaily(dash.daily); });
