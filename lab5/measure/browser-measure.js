// Lab 5 measurement, run in the browser console on https://lab5-cart-api.<account>.workers.dev/ping
// (same origin, so every header is readable). Results land in window.__lab5.
// 1) 30 sequential requests to /ping (no database) and /cart (D1 query)
// 2) concurrency 1, 10, 25, 50 parallel requests, 3 rounds each
// Every response carries x-cold (first request of a new isolate) and x-isolate (which isolate answered).
const iso = new Map(); const isoIdx = (k) => { if (!iso.has(k)) iso.set(k, iso.size + 1); return iso.get(k); };
const one = async (path, phase, level, round) => {
  const t = performance.now();
  const r = await fetch(path + '?r=' + Math.random(), { cache: 'no-store' });
  await r.text();
  return { phase, path, level, round, ms: Math.round(performance.now() - t), cold: r.headers.get('x-cold') === 'true', iso: isoIdx(r.headers.get('x-isolate')), status: r.status };
};
const rows = [];
for (const p of ['/ping', '/cart']) for (let i = 0; i < 30; i++) rows.push(await one(p, 'sequential', 1, i));
for (const level of [1, 10, 25, 50]) for (let round = 0; round < 3; round++) for (const p of ['/ping', '/cart']) {
  rows.push(...(await Promise.all(Array.from({ length: level }, () => one(p, 'concurrent', level, round)))));
  await new Promise((r) => setTimeout(r, 500));
}
window.__lab5 = rows;

// 3) idle test: wait 30 s, 1, 2, 5, 10 min, then one request (cold?) and 4 more (warm)
window.__idle = [];
for (const waitS of [30, 60, 120, 300, 600]) {
  await new Promise((r) => setTimeout(r, waitS * 1000));
  const first = await one('/ping', 'idle', waitS, 0);
  const warm = []; for (let i = 0; i < 4; i++) warm.push(await one('/ping', 'idle-warm', waitS, i + 1));
  window.__idle.push({ waitS, first, warm });
}
