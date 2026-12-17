// Lab 8: a fetch that (1) gives up after a timeout, (2) retries, (3) falls back to the last good answer.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Plain fetch, no protection: the baseline. */
export async function naiveFetch(url) {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, source: 'network', data: await res.json(), attempts: 1, ms: performance.now() - t0 };
  } catch (e) {
    return { ok: false, source: 'none', error: String(e.message || e), attempts: 1, ms: performance.now() - t0 };
  }
}

/**
 * timeoutMs: abort one attempt after this long (AbortController).
 * retries:   extra attempts after the first one (3 → up to 4 attempts).
 * offlineShortcut: skip the retries when navigator.onLine is false (added after the first offline test).
 * backoffMs: wait before retry n = backoffMs * 2^n, plus jitter, so retries do not hit a struggling server all at once.
 */
export async function resilientFetch(url, { timeoutMs = 2000, retries = 3, backoffMs = 200, cacheKey = 'lab8:last:' + url, offlineShortcut = true, onAttempt } = {}) {
  const t0 = performance.now();
  let lastError = 'unknown';
  // (4) If the browser already knows there is no network, retrying cannot help: go straight to the fallback.
  if (offlineShortcut && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return fallback(cacheKey, 'offline (navigator.onLine = false)', 0, t0);
  }
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      try { localStorage.setItem(cacheKey, JSON.stringify({ data, at: Date.now() })); } catch {}
      onAttempt?.({ attempt, outcome: 'ok' });
      return { ok: true, source: 'network', data, attempts: attempt + 1, ms: performance.now() - t0 };
    } catch (e) {
      lastError = ctrl.signal.aborted ? `timeout ${timeoutMs} ms` : String(e.message || e);
      onAttempt?.({ attempt, outcome: lastError });
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await sleep(backoffMs * 2 ** attempt + Math.random() * 100);
  }
  return fallback(cacheKey, lastError, retries + 1, t0);
}

/** (3) Fallback: the last successful answer, marked as old, or a failure if there is none. */
function fallback(cacheKey, error, attempts, t0) {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey) || 'null'); } catch {}
  if (cached) return { ok: true, source: 'fallback', data: cached.data, cachedAt: cached.at, attempts, error, ms: performance.now() - t0 };
  return { ok: false, source: 'none', error, attempts, ms: performance.now() - t0 };
}
