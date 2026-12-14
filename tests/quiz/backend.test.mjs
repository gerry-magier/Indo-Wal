/**
 * Runs the Supabase migration in PGlite (real PostgreSQL in WASM) with stub
 * versions of Supabase's anon/authenticated roles and auth.uid(), then
 * exercises the RPC functions exactly as PostgREST would call them.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { scoreGuess, newUuid } from '../../assets/quiz/bwq-core.js';
import { QUESTIONS, QUIZ_VERSION } from '../../assets/quiz/bwq-questions.js';

const SQL = readFileSync(new URL('../../supabase/migrations/20261214120000_blue_whale_challenge.sql', import.meta.url), 'utf8');
const ADMIN = '11111111-1111-4111-8111-111111111111';
const NOT_ADMIN = '22222222-2222-4222-8222-222222222222';
let db;

before(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  await db.exec(SQL);
  await db.exec(`insert into auth.users values ('${ADMIN}'), ('${NOT_ADMIN}');
                 insert into public.quiz_admins (user_id) values ('${ADMIN}');`);
});

/** Run one statement as a given API role, like PostgREST does. */
async function as(role, sql, params = [], { ip = '203.0.113.7', sub = '' } = {}) {
  await db.query(`select set_config('request.headers', $1, false), set_config('request.jwt.claim.sub', $2, false)`,
    [JSON.stringify({ 'x-forwarded-for': `${ip}, 10.0.0.1` }), sub]);
  await db.exec(`set role ${role}`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}
const anon = (sql, params, opts) => as('anon', sql, params, opts);
const val = (res) => Object.values(res.rows[0])[0];

async function expectError(promise, code, message) {
  await assert.rejects(promise, (e) => {
    assert.equal(e.code, code, `expected ${code}, got ${e.code}: ${e.message}`);
    if (message) assert.match(e.message, message);
    return true;
  });
}

async function start(id, lang = 'en', opts) {
  return val(await anon('select public.bwq_start_session($1, $2, $3, $4)', [id, QUIZ_VERSION, lang, 'mobile'], opts));
}
async function answer(id, q, guess, opts) {
  return val(await anon('select public.bwq_submit_answer($1, $2, $3, $4, $5, $6, $7)',
    [id, q.id, q.version, q.position, guess, 12, 'en'], opts));
}

test('visitors cannot read or write tables directly', async () => {
  for (const t of ['quiz_sessions', 'quiz_answers', 'quiz_events', 'quiz_admins', 'quiz_questions']) {
    await expectError(anon(`select * from public.${t}`), '42501');
  }
  await expectError(anon(`insert into public.quiz_sessions (id, quiz_version, language) values ($1, $2, 'en')`, [newUuid(), QUIZ_VERSION]), '42501');
  await expectError(anon('select * from bwq_private.rate_limits'), '42501');
  await expectError(anon('select bwq_private.purge_expired()'), '42501');
});

test('full game: server scores match the browser, session is completed', async () => {
  const id = newUuid();
  const r = await start(id);
  assert.equal(r.ok, true);
  assert.equal(r.duplicate, false);
  const guesses = [18, 5, 150, 70, 4.5, 1000, 74.5 * 600, 12, 30];
  let total = 0;
  for (const [i, q] of QUESTIONS.entries()) {
    const res = await answer(id, q, guesses[i]);
    const expected = scoreGuess(guesses[i], q.answer);
    assert.equal(res.points, expected, `${q.id}: server ${res.points} vs browser ${expected}`);
    total += expected;
    assert.equal(res.total_score, total);
  }
  const done = val(await anon('select public.bwq_complete_session($1)', [id]));
  assert.equal(done.ok, true);
  const row = (await db.query('select * from public.quiz_sessions where id = $1', [id])).rows[0];
  assert.equal(row.status, 'completed');
  assert.equal(row.total_score, total);
  assert.equal(row.answered_questions, 9);
  assert.equal(Number(row.overall_accuracy), Math.round(total / 900 * 10000) / 100);
  assert.ok(row.completed_at instanceof Date);
  const events = (await db.query('select event_type, count(*)::int n from public.quiz_events where session_id = $1 group by 1 order by 1', [id])).rows;
  assert.deepEqual(events, [
    { event_type: 'answer_submitted', n: 9 },
    { event_type: 'quiz_completed', n: 1 },
    { event_type: 'quiz_started', n: 1 }
  ]);
  const a = (await db.query(`select * from public.quiz_answers where session_id = $1 and question_id = 'bwq-giant'`, [id])).rows[0];
  assert.equal(Number(a.reference_value), 24.4);
  assert.equal(a.unit, 'm');
  assert.equal(Number(a.signed_percentage_deviation), Math.round((18 - 24.4) / 24.4 * 100 * 10000) / 10000);
});

test('retries are idempotent: no duplicate sessions, answers or events', async () => {
  const id = newUuid();
  await start(id);
  const again = await start(id);
  assert.equal(again.duplicate, true);
  const first = await answer(id, QUESTIONS[0], 20);
  const second = await answer(id, QUESTIONS[0], 999); // retry with a different value is ignored
  assert.equal(second.duplicate, true);
  assert.equal(second.points, first.points);
  const n = (await db.query('select count(*)::int n from public.quiz_answers where session_id = $1', [id])).rows[0].n;
  assert.equal(n, 1);
  const s = (await db.query('select total_score, answered_questions from public.quiz_sessions where id = $1', [id])).rows[0];
  assert.deepEqual(s, { total_score: first.points, answered_questions: 1 });

  const evId = newUuid();
  await anon('select public.bwq_log_event($1, $2, $3, $4)', [id, 'results_shared', { method: 'native' }, evId]);
  const dup = val(await anon('select public.bwq_log_event($1, $2, $3, $4)', [id, 'results_shared', { method: 'native' }, evId]));
  assert.equal(dup.duplicate, true);
  const shared = (await db.query(`select count(*)::int n from public.quiz_events where session_id = $1 and event_type = 'results_shared'`, [id])).rows[0].n;
  assert.equal(shared, 1);
});

test('validation: order, question, guess, completion', async () => {
  const id = newUuid();
  await start(id, 'de');
  await expectError(answer(id, QUESTIONS[2], 10), 'PT409', /out_of_order/);
  await expectError(anon('select public.bwq_submit_answer($1, $2, $3, $4, $5)', [id, 'bwq-giant', 1, 2, 10]), '22023', /question_mismatch/);
  await expectError(anon('select public.bwq_submit_answer($1, $2, $3, $4, $5)', [id, 'bwq-giant', 2, 1, 10]), '22023', /question_mismatch/);
  await expectError(anon('select public.bwq_submit_answer($1, $2, $3, $4, $5)', [id, 'nope', 1, 1, 10]), '22023', /unknown_question/);
  await expectError(answer(id, QUESTIONS[0], -1), '22023', /invalid_guess/);
  await expectError(answer(id, QUESTIONS[0], 2e9), '22023', /invalid_guess/);
  await expectError(answer(newUuid(), QUESTIONS[0], 10), '22023', /unknown_session/);
  await expectError(anon('select public.bwq_complete_session($1)', [id]), 'PT409', /session_incomplete/);
  const zero = await answer(id, QUESTIONS[0], 0);
  assert.equal(zero.points, 0);
  await expectError(anon('select public.bwq_start_session($1, $2, $3)', [newUuid(), QUIZ_VERSION, 'fr']), '22023', /invalid_language/);
  await expectError(anon('select public.bwq_start_session($1, $2, $3)', [newUuid(), 'v0', 'en']), '22023', /unknown_quiz_version/);
  await expectError(anon('select public.bwq_log_event($1, $2)', [id, 'quiz_completed']), '22023', /event_not_allowed/);
  await expectError(anon('select public.bwq_log_event($1, $2, $3)', [id, 'results_shared', { x: 'y'.repeat(500) }]), '22023', /invalid_metadata/);
});

test('no answers after completion', async () => {
  const id = newUuid();
  await start(id);
  for (const q of QUESTIONS) await answer(id, q, q.answer);
  await anon('select public.bwq_complete_session($1)', [id]);
  const again = val(await anon('select public.bwq_complete_session($1)', [id]));
  assert.equal(again.duplicate, true);
  const row = (await db.query('select total_score from public.quiz_sessions where id = $1', [id])).rows[0];
  assert.equal(row.total_score, 900);
});

test('rate limit: 30 new sessions per hour per address', async () => {
  const ip = '198.51.100.42';
  for (let i = 0; i < 30; i++) await start(newUuid(), 'en', { ip });
  await expectError(start(newUuid(), 'en', { ip }), 'PT429', /rate_limited/);
  const ok = await start(newUuid(), 'en', { ip: '198.51.100.43' });
  assert.equal(ok.ok, true);
  // no raw IP anywhere
  const buckets = (await db.query('select bucket from bwq_private.rate_limits')).rows.map((r) => r.bucket).join(' ');
  assert.ok(!buckets.includes('198.51.100'), 'IP must not be stored');
});

test('admin functions: anon denied, non-admin denied, admin allowed', async () => {
  await expectError(anon('select public.bwq_admin_dashboard()'), '42501');
  await expectError(as('authenticated', 'select public.bwq_admin_dashboard()', [], { sub: NOT_ADMIN }), '42501', /not_authorized/);
  await expectError(as('authenticated', 'select public.bwq_admin_sessions()', [], { sub: NOT_ADMIN }), '42501', /not_authorized/);
  await expectError(as('authenticated', 'select public.bwq_admin_export_answers()', [], { sub: NOT_ADMIN }), '42501', /not_authorized/);
  assert.equal(val(await as('authenticated', 'select public.bwq_admin_is_admin()', [], { sub: NOT_ADMIN })), false);
  assert.equal(val(await as('authenticated', 'select public.bwq_admin_is_admin()', [], { sub: ADMIN })), true);
});

test('dashboard aggregation is correct', async () => {
  await db.exec('delete from public.quiz_sessions; delete from bwq_private.rate_limits;');
  // 3 completed EN sessions with known guesses for question 1, 1 DE session stopped after 2 answers,
  // 1 abandoned EN session with 0 answers (moved into the past)
  const q1Guesses = [12.2, 24.4, 48.8];
  const ids = [];
  for (const g of q1Guesses) {
    const id = newUuid();
    ids.push(id);
    await start(id, 'en', { ip: '192.0.2.1' });
    for (const q of QUESTIONS) await answer(id, q, q.position === 1 ? g : q.answer, { ip: '192.0.2.1' });
    await anon('select public.bwq_complete_session($1)', [id]);
  }
  await anon('select public.bwq_log_event($1, $2)', [ids[0], 'expedition_cta_clicked']);
  await anon('select public.bwq_log_event($1, $2)', [ids[0], 'expedition_cta_clicked']);
  const de = newUuid();
  await start(de, 'de', { ip: '192.0.2.2' });
  await answer(de, QUESTIONS[0], 30);
  await answer(de, QUESTIONS[1], 3);
  const old = newUuid();
  await start(old, 'en', { ip: '192.0.2.3' });
  await db.query(`update public.quiz_sessions set last_activity_at = now() - interval '2 hours' where id = $1`, [old]);

  const d = val(await as('authenticated', 'select public.bwq_admin_dashboard(null, null, $1, null)', ['Europe/Berlin'], { sub: ADMIN }));
  assert.equal(d.kpi.sessions, 5);
  assert.equal(d.kpi.completed, 3);
  assert.equal(d.kpi.active, 1);
  assert.equal(d.kpi.abandoned, 1);
  assert.equal(Number(d.kpi.completion_rate), 60);
  assert.equal(d.kpi.starts_today, 5);
  assert.equal(d.kpi.cta_clicks, 2);
  assert.equal(d.kpi.cta_sessions_completed, 1);
  assert.deepEqual(d.kpi.by_language, { en: 4, de: 1 });
  assert.deepEqual(d.funnel.answered.slice(0, 3), [4, 4, 3]);
  assert.equal(d.funnel.started, 5);
  assert.equal(d.funnel.completed, 3);
  const q1 = d.questions.find((q) => q.question_id === 'bwq-giant');
  assert.equal(q1.n, 4);                       // 3 EN + 1 DE
  assert.equal(Number(q1.min_guess), 12.2);
  assert.equal(Number(q1.max_guess), 48.8);
  assert.equal(Number(q1.median_guess), 27.2); // (24.4 + 30) / 2
  assert.equal(Number(q1.pct_above), 50);
  assert.equal(Number(q1.pct_below), 25);
  assert.equal(q1.histogram.reduce((a, b) => a + b, 0), 4);
  assert.equal(q1.histogram[4], 2);            // 24.4 and 30 are within 0.8–1.25×
  const today = d.daily[d.daily.length - 1];
  assert.equal(today.starts, 5);
  assert.equal(today.completions, 3);
  // completed sessions all have 100 on q2..q9; accuracy = (score q1 + 800) / 900
  const accs = q1Guesses.map((g) => (scoreGuess(g, 24.4) + 800) / 9);
  assert.equal(Number(d.kpi.avg_accuracy), Math.round(accs.reduce((a, b) => a + b) / 3 * 10) / 10);

  const onlyDe = val(await as('authenticated', 'select public.bwq_admin_dashboard(null, null, $1, $2)', ['UTC', 'de'], { sub: ADMIN }));
  assert.equal(onlyDe.kpi.sessions, 1);
  assert.equal(onlyDe.kpi.completed, 0);
  assert.equal(onlyDe.questions.length, 2);

  const future = val(await as('authenticated', `select public.bwq_admin_dashboard(current_date + 10, current_date + 12, 'Europe/Berlin', null)`, [], { sub: ADMIN }));
  assert.equal(future.kpi.sessions, 0);
  assert.equal(future.daily.length, 3);

  const list = val(await as('authenticated', `select public.bwq_admin_sessions(null, null, 'Europe/Berlin', null, 'abandoned')`, [], { sub: ADMIN }));
  assert.equal(list.total, 1);
  assert.equal(list.rows[0].id, old);
  const detail = val(await as('authenticated', 'select public.bwq_admin_session_detail($1)', [de], { sub: ADMIN }));
  assert.equal(detail.answers.length, 2);
  assert.equal(detail.session.language, 'de');
  const exp = val(await as('authenticated', `select public.bwq_admin_export_answers(null, null, 'Europe/Berlin', 'en')`, [], { sub: ADMIN }));
  assert.equal(exp.length, 27);
  await expectError(as('authenticated', `select public.bwq_admin_dashboard(null, null, 'Mars/Base', null)`, [], { sub: ADMIN }), '22023', /invalid_timezone/);
});

test('retention: sessions older than the configured months are deleted with their answers', async () => {
  const id = newUuid();
  await start(id, 'en', { ip: '192.0.2.9' });
  await answer(id, QUESTIONS[0], 20, { ip: '192.0.2.9' });
  await db.query(`update public.quiz_sessions set started_at = now() - interval '13 months' where id = $1`, [id]);
  const deleted = val(await db.query('select bwq_private.purge_expired()'));
  assert.ok(deleted >= 1);
  const left = (await db.query('select count(*)::int n from public.quiz_answers where session_id = $1', [id])).rows[0].n;
  assert.equal(left, 0);
});

test('SQL score equals browser score across many values', async () => {
  const pairs = [];
  for (let i = 1; i <= 400; i++) {
    const ref = [24.4, 6.25, 200, 85, 6.8, 2600, 60000, 7, 125][i % 9];
    const guess = Math.round(ref * (0.01 + (i * 7.3 % 50) / 10) * 1000) / 1000;
    pairs.push([guess, ref]);
  }
  pairs.push([74.5, 100], [0.745, 1], [1, 3], [3, 1], [0, 5], [1e9, 0.5]);
  const res = await db.query(
    `select bwq_private.score(g::numeric, r::numeric) s from unnest($1::float8[], $2::float8[]) as t(g, r)`,
    [pairs.map((p) => p[0]), pairs.map((p) => p[1])]);
  res.rows.forEach((row, i) => assert.equal(row.s, scoreGuess(pairs[i][0], pairs[i][1]), `pair ${pairs[i]}`));
});
