import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTIONS, QUIZ_VERSION, MAX_SCORE, TITLES } from '../../assets/quiz/bwq-questions.js';
import { STRINGS, UNITS } from '../../assets/quiz/bwq-i18n.js';
import { renderGraphic } from '../../assets/quiz/bwq-graphics.js';

const SQL = readFileSync(new URL('../../supabase/migrations/20261214120000_blue_whale_challenge.sql', import.meta.url), 'utf8');

test('nine questions in order, unique ids, max score 900', () => {
  assert.equal(QUESTIONS.length, 9);
  assert.equal(MAX_SCORE, 900);
  assert.deepEqual(QUESTIONS.map((q) => q.position), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 9);
});

test('every question is complete in both languages', () => {
  for (const q of QUESTIONS) {
    for (const lang of ['en', 'de']) {
      const t = q[lang];
      for (const k of ['category', 'question', 'displayAnswer', 'explanation']) {
        assert.ok(t && typeof t[k] === 'string' && t[k].length > 2, `${q.id}.${lang}.${k}`);
      }
      assert.ok(UNITS[lang][q.unit], `unit ${q.unit} (${lang})`);
      if (q.en.calculation) assert.ok(t.calculation, `${q.id}.${lang}.calculation`);
      const keys = q.graphic ? graphicKeys(q.graphic) : [];
      for (const k of keys) assert.ok(t.graphicLabels && t.graphicLabels[k], `${q.id}.${lang}.graphicLabels.${k}`);
    }
    assert.ok(q.answer > 0, q.id);
    assert.ok(q.sources.length >= 1 && q.sources.every((s) => /^https:\/\//.test(s.url) && s.title), q.id);
    assert.ok(STRINGS.en.evidence[q.evidence] && STRINGS.de.evidence[q.evidence], q.id);
    assert.ok(['verified', 'pending'].includes(q.verification), q.id);
  }
});

function graphicKeys(g) {
  if (g.type === 'grid') return [g.unitKey];
  if (g.type === 'timeline') return ['range'];
  return g.items.map((i) => i.key);
}

test('ranges: the scoring reference is the midpoint', () => {
  for (const q of QUESTIONS.filter((x) => x.range)) {
    assert.equal(q.answer, (q.range[0] + q.range[1]) / 2, q.id);
  }
});

test('German display answers use German number formats', () => {
  const de = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.de.displayAnswer]));
  assert.match(de['bwq-giant'], /24,4/);
  assert.match(de['bwq-tongue'], /2\.600/);
  assert.match(de['bwq-gulp'], /60\.000/);
  assert.match(de['bwq-brain'], /6,8/);
  const en = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.en.displayAnswer]));
  assert.match(en['bwq-tongue'], /2,600/);
  assert.match(en['bwq-gulp'], /60,000/);
});

test('question 9 calculation is arithmetically consistent', () => {
  const krill = 60 * 4.5;                // m3 * kg/m3
  const kj = krill * 3864;               // kJ per kg used by the model
  const kcal = kj / 4.184;
  assert.equal(krill, 270);
  assert.equal(kj, 1043280);
  assert.equal(Math.round(kcal / 10) * 10, 249350);
  assert.equal(Math.round(kcal / 2000), 125);
  // matches Goldbogen et al. 2011 published lunge energy at the lowest density for a 22 m whale
  assert.equal(60 * 0.15 * 3864, 34776);
});

test('UI strings: same keys in both languages', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, p + k + '.') : [p + k])).sort();
  assert.deepEqual(keys(STRINGS.de), keys(STRINGS.en));
});

test('titles exist in both languages', () => {
  for (const t of TITLES) assert.ok(t.en && t.de);
});

test('SQL seed matches the question config', () => {
  assert.ok(SQL.includes(`('${QUIZ_VERSION}', 9, 900)`), 'quiz_versions seed');
  for (const q of QUESTIONS) {
    const re = new RegExp(`\\('${QUIZ_VERSION}',\\s*${q.position},\\s*'${q.id}',\\s*${q.version},\\s*([0-9.]+),\\s*(null|[0-9.]+),\\s*(null|[0-9.]+),\\s*'${q.unit}',\\s*'${q.evidence}'\\)`);
    const m = SQL.match(re);
    assert.ok(m, `seed row for ${q.id}`);
    assert.equal(Number(m[1]), q.answer, `${q.id} reference`);
    if (q.range) {
      assert.equal(Number(m[2]), q.range[0]);
      assert.equal(Number(m[3]), q.range[1]);
    } else {
      assert.equal(m[2], 'null');
    }
  }
});

test('graphics render for every question at phone and desktop widths', () => {
  for (const q of QUESTIONS) {
    for (const width of [280, 640]) {
      const svg = renderGraphic(q.graphic, {
        lang: 'de', labels: q.de.graphicLabels, guess: q.answer * 0.5,
        unitShort: 'm', guessLabel: 'Deine Schätzung', ariaLabel: q.de.displayAnswer, width
      });
      assert.match(svg, /^<figure class="bwq-graphic/, q.id);
      assert.ok(!/NaN|undefined|Infinity/.test(svg), `${q.id} @${width}: ${svg.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/)?.[0]}`);
    }
  }
});

test('graphics are proportional: bar lengths scale with the value', () => {
  const q = QUESTIONS.find((x) => x.id === 'bwq-giant');
  const svg = renderGraphic({ ...q.graphic, showGuess: false }, { lang: 'en', labels: q.en.graphicLabels, width: 608, unitShort: 'm' });
  // two buses of 12 m each, 3 px gap: total 24 m -> 24/25 of the 600 px axis (scale rounds up to 25 m)
  const widths = [...svg.matchAll(/<rect class="bwq-g-mute" x="[^"]+" y="[^"]+" width="([0-9.]+)"/g)].map((m) => Number(m[1]));
  assert.equal(widths.length, 2);
  assert.ok(Math.abs(widths[0] + widths[1] + 3 - 600 * 24 / 25) < 0.5, String(widths));
});
