/**
 * Blue Whale Challenge – pure logic (no DOM). Used by the browser UI and by
 * the Node tests. The database computes the same score in SQL (bwq_score);
 * tests/quiz/backend.test.mjs checks that both agree.
 */

export const MAX_GUESS = 1e9;

/**
 * Symmetric multiplicative score, 0–100 (whole number).
 * Guessing half or double the reference both give 50.
 */
export function scoreGuess(guess, reference) {
  if (!(reference > 0)) throw new Error('reference must be > 0');
  if (!Number.isFinite(guess) || guess <= 0) return 0;
  const ratio = Math.min(guess / reference, reference / guess);
  // toFixed(9) removes binary noise (0.745 -> 74.49999…) so the result matches
  // PostgreSQL's numeric round() on exact .5 boundaries.
  return Math.round(Number((100 * ratio).toFixed(9)));
}

/** Signed deviation in percent: negative = below, positive = above. */
export function deviationPercent(guess, reference) {
  return ((guess - reference) / reference) * 100;
}

/** How a deviation is described: 'exact' | 'below' | 'above' | 'times'. */
export function describeDeviation(guess, reference) {
  const dev = deviationPercent(guess, reference);
  if (Math.abs(dev) < 0.5) return { kind: 'exact', value: 0 };
  if (guess >= reference * 3) return { kind: 'times', value: guess / reference };
  return { kind: dev < 0 ? 'below' : 'above', value: Math.abs(dev) };
}

/**
 * Feedback key that matches accuracy and direction.
 * Keys are translated in bwq-i18n.js.
 */
export function feedbackKey(points, guess, reference, underIsBigger) {
  if (points >= 95) return 'precise';
  if (points >= 85) return 'almost';
  if (points >= 70) return 'solid';
  if (guess < reference) {
    if (points >= 40) return 'underMid';
    return underIsBigger ? 'bigger' : 'underFar';
  }
  return points >= 40 ? 'overMid' : 'overFar';
}

/**
 * Locale-aware number parsing for free-text input.
 * Accepts "6.8", "6,8", "2,600", "2.600", "60 000", "60'000", "1.234,5".
 * A single separator followed by exactly three digits is read as a thousands
 * separator only if it is the locale's grouping character
 * (de: "2.600" -> 2600, en: "2,600" -> 2600); otherwise it is a decimal mark,
 * so a German visitor typing "6.8" still gets 6.8.
 * Returns { ok: true, value } or { ok: false, reason: 'empty'|'invalid'|'negative'|'tooLarge' }.
 */
export function parseNumber(input, lang) {
  let s = String(input == null ? '' : input).trim();
  if (!s) return { ok: false, reason: 'empty' };
  s = s.replace(/[\s  '’_]/g, '');
  if (/^[-−–]/.test(s)) {
    const rest = parseNumber(s.slice(1), lang);
    if (!rest.ok) return rest;
    return rest.value === 0 ? rest : { ok: false, reason: 'negative' };
  }
  if (s.startsWith('+')) s = s.slice(1);
  if (!/^[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) return { ok: false, reason: 'invalid' };

  const group = lang === 'de' ? '.' : ',';
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let normalized;

  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    const [intPart, fracPart, ...extra] = s.split(decimal);
    if (extra.length || fracPart === undefined || fracPart.includes(thousands)) return { ok: false, reason: 'invalid' };
    if (!validGrouping(intPart, thousands)) return { ok: false, reason: 'invalid' };
    normalized = intPart.split(thousands).join('') + '.' + fracPart;
  } else if (lastDot !== -1 || lastComma !== -1) {
    const sep = lastDot !== -1 ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) {
      if (!validGrouping(s, sep)) return { ok: false, reason: 'invalid' };
      normalized = parts.join('');
    } else {
      const [a, b] = parts;
      if (sep === group && b.length === 3 && a.length >= 1 && a.length <= 3 && a !== '0') {
        normalized = a + b;
      } else {
        normalized = (a || '0') + '.' + b;
      }
    }
  } else {
    normalized = s;
  }

  if (!/^\d+(\.\d+)?$/.test(normalized) && !/^\d+\.$/.test(normalized)) return { ok: false, reason: 'invalid' };
  const value = Number(normalized);
  if (!Number.isFinite(value)) return { ok: false, reason: 'invalid' };
  if (value > MAX_GUESS) return { ok: false, reason: 'tooLarge' };
  return { ok: true, value };
}

function validGrouping(intPart, sep) {
  const groups = intPart.split(sep);
  if (groups.length === 1) return /^\d+$/.test(intPart);
  if (!/^\d{1,3}$/.test(groups[0])) return false;
  return groups.slice(1).every((g) => /^\d{3}$/.test(g));
}

/** Format a number for display in the visitor's language. */
export function formatNumber(value, lang, maxDecimals) {
  const max = maxDecimals == null ? autoDecimals(value) : maxDecimals;
  return new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', {
    maximumFractionDigits: max,
    minimumFractionDigits: 0
  }).format(value);
}

function autoDecimals(value) {
  const abs = Math.abs(value);
  if (abs === 0 || abs >= 100) return 0;
  if (abs >= 10) return 1;
  if (abs >= 1) return 2;
  return 3;
}

/** Title band for a total score. */
export function titleFor(totalScore, titles) {
  return titles.find((t) => totalScore >= t.min && totalScore <= t.max) || titles[0];
}

/**
 * Summary of a finished (or partial) game.
 * answers: [{ questionId, guess, points, reference }]
 */
export function summarize(answers, maxScore) {
  const totalScore = answers.reduce((s, a) => s + a.points, 0);
  const overallAccuracy = maxScore ? (totalScore / maxScore) * 100 : 0;
  let best = null;
  let surprise = null;
  for (const a of answers) {
    if (!best || a.points > best.points) best = a;
    // largest proportional error = largest |log(guess / reference)|;
    // a zero guess counts as infinitely far off
    const err = a.guess > 0 ? Math.abs(Math.log(a.guess / a.reference)) : Infinity;
    if (!surprise || err > surprise.err) surprise = { ...a, err };
  }
  return { totalScore, overallAccuracy, best, surprise };
}

/** Coarse device class from the viewport only (no fingerprinting). */
export function deviceCategory(width) {
  if (width < 768) return 'mobile';
  if (width < 1100) return 'tablet';
  return 'desktop';
}

/** RFC 4122 v4 UUID check. */
export function isUuid(s) {
  return typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
}

export function newUuid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
