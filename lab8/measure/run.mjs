// Lab 8 measurement: 20 requests without and with protection, 5 seeds each, then an offline test.
// Needs the server running: node server/server.mjs
// Usage: node measure/run.mjs [--runs=5] [--base=http://localhost:4310]
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] ?? d;
const BASE = arg('base', 'http://localhost:4310'), RUNS = +arg('runs', 5), N = 20;
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const rows = [];
async function batch(mode, seed, { offline = false } = {}) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(BASE);
  if (offline) { // warm-up: one good answer while online, so the fallback has something to show
    await fetch(`${BASE}/api/seed?seed=999`);
    await page.evaluate(async () => { for (let i = 0; i < 10; i++) { const r = await (await import('./resilient-fetch.js')).resilientFetch('/api/products'); if (r.source === 'network') return; } });
    await ctx.setOffline(true);
  }
  await fetch(`${BASE}/api/seed?seed=${seed}`);
  const r = await page.evaluate(([m, n]) => window.runBatch(m, n), [mode, N]);
  const log = offline ? [] : await (await fetch(`${BASE}/api/log`)).json();
  await ctx.close();
  const count = (s) => r.results.filter((x) => x.source === s).length;
  const lat = r.results.map((x) => x.ms).sort((a, b) => a - b);
  const row = { mode, seed, offline, fresh: count('network'), fallback: count('fallback'), failed: count('none'),
    shown: r.results.filter((x) => x.ok).length, attempts: r.results.reduce((a, x) => a + x.attempts, 0),
    serverRequests: log.length, serverErrors: log.filter((l) => l.kind === 'error').length, serverSlow: log.filter((l) => l.kind === 'slow').length,
    over2500ms: r.results.filter((x) => x.ms > 2500).length, p50: Math.round(lat[9]), p95: Math.round(lat[18]), max: Math.round(lat[19]), totalS: +(r.totalMs / 1000).toFixed(1) };
  rows.push(row); console.log(JSON.stringify(row));
}
for (let s = 1; s <= RUNS; s++) { await batch('naive', s); await batch('protected', s); }
for (const m of ['naive', 'protected-v1', 'protected']) await batch(m, 1, { offline: true });
await browser.close();
mkdirSync('results', { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync('results/lab8.csv', [keys.join(','), ...rows.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n');
console.log('wrote results/lab8.csv');
