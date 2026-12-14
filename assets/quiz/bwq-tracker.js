/**
 * Blue Whale Challenge – optional server persistence.
 *
 * - Sends nothing unless the backend is configured AND (if required) the
 *   visitor has granted analytics consent in the existing cookie banner.
 * - Calls are queued in sessionStorage and sent strictly in order, so a reload
 *   or a dropped connection does not lose or reorder answers.
 * - Every call is idempotent on the server (session id / question id are
 *   unique), so retries never create duplicates.
 */
import { CONFIG } from './bwq-config.js';

const QUEUE_KEY = 'twin_bwq_queue_v1';
const CONSENT_KEY = 'twin_cookie_consent';
const MAX_TRIES = 8;

let queue = load();
let busy = false;
let timer = null;

function load() {
  try {
    const q = JSON.parse(sessionStorage.getItem(QUEUE_KEY) || '[]');
    return Array.isArray(q) ? q : [];
  } catch (e) {
    return [];
  }
}

function save() {
  try {
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (e) { /* storage full or blocked: keep in memory */ }
}

export function backendConfigured() {
  return !!(CONFIG.supabaseUrl && CONFIG.anonKey);
}

/** Same rules as analytics.js / cookies.js. */
export function analyticsConsent() {
  let stored = null;
  try {
    stored = localStorage.getItem(CONSENT_KEY);
  } catch (e) {
    return false;
  }
  if (stored === 'granted') return true;
  if (!stored || stored === 'denied') return false;
  try {
    const parsed = JSON.parse(stored);
    return !!(parsed && parsed.analytics);
  } catch (e) {
    return false;
  }
}

export function trackingAllowed() {
  return backendConfigured() && (!CONFIG.requireConsent || analyticsConsent());
}

export function enqueue(fn, args, opts) {
  queue.push({ fn, args, tries: 0 });
  save();
  flush(opts && opts.keepalive);
}

export function clearQueue() {
  queue = [];
  save();
}

async function call(fn, args, keepalive) {
  const res = await fetch(`${CONFIG.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    keepalive: !!keepalive,
    headers: {
      apikey: CONFIG.anonKey,
      Authorization: `Bearer ${CONFIG.anonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify(args)
  });
  return res;
}

export async function flush(keepalive) {
  if (busy || !queue.length) return;
  // consent withdrawn mid-game: stop sending and drop what is pending
  if (!trackingAllowed()) {
    clearQueue();
    return;
  }
  busy = true;
  clearTimeout(timer);
  try {
    while (queue.length) {
      const item = queue[0];
      let res;
      try {
        res = await call(item.fn, item.args, keepalive);
      } catch (e) {
        res = null; // offline / network error
      }
      if (res && res.ok) {
        queue.shift();
        save();
        continue;
      }
      const retryable = !res || res.status === 429 || res.status >= 500 || res.status === 408;
      item.tries += 1;
      if (!retryable || item.tries >= MAX_TRIES) {
        // 4xx = rejected by validation; retrying cannot help
        queue.shift();
        save();
        continue;
      }
      save();
      const delay = Math.min(30000, 1000 * Math.pow(2, item.tries - 1));
      timer = setTimeout(() => flush(), delay);
      break;
    }
  } finally {
    busy = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush(true);
  });
}
