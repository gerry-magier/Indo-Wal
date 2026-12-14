import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreGuess, deviationPercent, describeDeviation, feedbackKey, parseNumber,
  formatNumber, titleFor, summarize, deviceCategory, isUuid, newUuid
} from '../../assets/quiz/bwq-core.js';
import { TITLES, MAX_SCORE } from '../../assets/quiz/bwq-questions.js';

test('score: examples from the brief (reference 100)', () => {
  assert.equal(scoreGuess(100, 100), 100);
  assert.equal(scoreGuess(90, 100), 90);
  assert.equal(scoreGuess(50, 100), 50);
  assert.equal(scoreGuess(200, 100), 50);
  assert.equal(scoreGuess(1000, 100), 10);
});

test('score: symmetric for proportional over- and underestimation', () => {
  for (const r of [24.4, 6.25, 200, 85, 6.8, 2600, 60000, 7, 125]) {
    for (const f of [1.1, 1.5, 2, 3, 7, 40]) {
      assert.equal(scoreGuess(r * f, r), scoreGuess(r / f, r), `ref ${r} factor ${f}`);
    }
  }
});

test('score: zero, negative, NaN and Infinity give 0', () => {
  assert.equal(scoreGuess(0, 24.4), 0);
  assert.equal(scoreGuess(-5, 24.4), 0);
  assert.equal(scoreGuess(NaN, 24.4), 0);
  assert.equal(scoreGuess(Infinity, 24.4), 0);
  assert.throws(() => scoreGuess(1, 0));
});

test('score: rounding is stable at .5 boundaries', () => {
  // 74.5 exactly -> 75 (half away from zero, same as PostgreSQL numeric round)
  assert.equal(scoreGuess(74.5, 100), 75);
  assert.equal(scoreGuess(18, 24.4), 74); // 73.77…
  assert.equal(scoreGuess(0.745, 1), 75);
});

test('deviation and its description', () => {
  assert.equal(Math.round(deviationPercent(18, 24.4)), -26);
  assert.equal(deviationPercent(200, 100), 100);
  assert.deepEqual(describeDeviation(24.4, 24.4), { kind: 'exact', value: 0 });
  assert.equal(describeDeviation(18, 24.4).kind, 'below');
  assert.equal(describeDeviation(150, 100).kind, 'above');
  assert.equal(describeDeviation(500, 100).kind, 'times');
  assert.equal(describeDeviation(500, 100).value, 5);
  assert.equal(describeDeviation(0, 100).kind, 'below');
  assert.equal(describeDeviation(0, 100).value, 100);
});

test('feedback matches accuracy and direction', () => {
  assert.equal(feedbackKey(100, 24.4, 24.4, true), 'precise');
  assert.equal(feedbackKey(88, 22, 24.4, true), 'almost');
  assert.equal(feedbackKey(74, 18, 24.4, true), 'solid');
  assert.equal(feedbackKey(50, 12.2, 24.4, true), 'underMid');
  assert.equal(feedbackKey(20, 5, 24.4, true), 'bigger');
  assert.equal(feedbackKey(20, 1, 7, false), 'underFar');
  assert.equal(feedbackKey(50, 48.8, 24.4, true), 'overMid');
  assert.equal(feedbackKey(10, 244, 24.4, true), 'overFar');
});

test('parse: English input', () => {
  const ok = (s, v) => assert.deepEqual(parseNumber(s, 'en'), { ok: true, value: v }, s);
  ok('24.4', 24.4);
  ok(' 18 ', 18);
  ok('6,8', 6.8);          // comma decimal still understood
  ok('2,600', 2600);       // grouping
  ok('60,000', 60000);
  ok('1,234,567', 1234567);
  ok('1,234.5', 1234.5);
  ok('60 000', 60000);
  ok('.5', 0.5);
  ok('0', 0);
  ok('+7', 7);
  ok('1.500', 1.5);        // dot is the decimal mark in English
});

test('parse: German input', () => {
  const ok = (s, v) => assert.deepEqual(parseNumber(s, 'de'), { ok: true, value: v }, s);
  ok('24,4', 24.4);
  ok('6.8', 6.8);          // dot with 1 digit = decimal
  ok('2.600', 2600);       // grouping
  ok('60.000', 60000);
  ok('1.234,5', 1234.5);
  ok('1,500', 1.5);        // comma is the decimal mark in German
  ok('0,25', 0.25);
  ok('6,25', 6.25);
});

test('parse: invalid, empty, negative, too large', () => {
  assert.deepEqual(parseNumber('', 'en'), { ok: false, reason: 'empty' });
  assert.deepEqual(parseNumber('   ', 'de'), { ok: false, reason: 'empty' });
  assert.deepEqual(parseNumber('abc', 'en'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber('12m', 'en'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber('1e5', 'en'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber('1.2.3', 'en'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber('1,2,3', 'de'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber(',', 'de'), { ok: false, reason: 'invalid' });
  assert.deepEqual(parseNumber('-5', 'en'), { ok: false, reason: 'negative' });
  assert.deepEqual(parseNumber('−2,5', 'de'), { ok: false, reason: 'negative' });
  assert.deepEqual(parseNumber('99999999999', 'en'), { ok: false, reason: 'tooLarge' });
});

test('format: locale-specific separators', () => {
  assert.equal(formatNumber(2600, 'en'), '2,600');
  assert.equal(formatNumber(2600, 'de'), '2.600');
  assert.equal(formatNumber(6.8, 'en', 1), '6.8');
  assert.equal(formatNumber(6.8, 'de', 1), '6,8');
  assert.equal(formatNumber(60000, 'de'), '60.000');
  assert.equal(formatNumber(6.25, 'de', 2), '6,25');
});

test('titles: band boundaries', () => {
  const t = (s) => titleFor(s, TITLES).key;
  assert.equal(t(0), 'explorer');
  assert.equal(t(449), 'explorer');
  assert.equal(t(450), 'adventurer');
  assert.equal(t(629), 'adventurer');
  assert.equal(t(630), 'enthusiast');
  assert.equal(t(809), 'enthusiast');
  assert.equal(t(810), 'expert');
  assert.equal(t(900), 'expert');
  // every score 0..900 maps to exactly one band
  for (let s = 0; s <= MAX_SCORE; s++) assert.equal(TITLES.filter((x) => s >= x.min && s <= x.max).length, 1);
});

test('summary: total, accuracy, best estimate, biggest surprise', () => {
  const answers = [
    { questionId: 'a', guess: 24.4, reference: 24.4, points: 100 },
    { questionId: 'b', guess: 600, reference: 6000, points: 10 },   // 10x under
    { questionId: 'c', guess: 400, reference: 200, points: 50 }
  ];
  const s = summarize(answers, 300);
  assert.equal(s.totalScore, 160);
  assert.equal(Math.round(s.overallAccuracy * 100) / 100, 53.33);
  assert.equal(s.best.questionId, 'a');
  assert.equal(s.surprise.questionId, 'b');
  const z = summarize([{ questionId: 'x', guess: 0, reference: 5, points: 0 }, answers[1]], 200);
  assert.equal(z.surprise.questionId, 'x'); // zero guess = largest error
});

test('device category and uuid helpers', () => {
  assert.equal(deviceCategory(320), 'mobile');
  assert.equal(deviceCategory(800), 'tablet');
  assert.equal(deviceCategory(1440), 'desktop');
  const id = newUuid();
  assert.ok(isUuid(id));
  assert.ok(!isUuid('not-a-uuid'));
});
