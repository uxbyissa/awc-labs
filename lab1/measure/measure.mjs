// Lab 1: one network block of cold page loads, appended to a CSV.
//
//   node lab1/measure/measure.mjs --network <name> --runs 20 --csv lab1/results/lab1.csv
//
// The network itself (tc netem on lo) is set by run-matrix.sh. This script only loads pages.
// Per run i (1..runs): for site in mfe, mono: h2 then h3 (odd i) or h3 then h2 (even i).
// Every load is cold: a new Chromium process, a new context, an empty cache and no open connections.
//
// Per load we record:
// - Protocol: nextHopProtocol of the navigation and of every resource. If any of them is not
//   the requested mode, the load is "discard".
// - Times in ms, all from navigation start (Navigation Timing):
//   - ttfb = responseStart
//   - conn = connectEnd - connectStart (TCP+TLS for h2, QUIC handshake for h3)
//   - dcl = domContentLoadedEventEnd
//   - load = loadEventEnd
//   - products = first animation frame where 6 lab-card elements have a non-zero box
// - requests = navigation + resource entries
// - bytes = sum of transferSize (navigation + resources)
// Limits:
// - The whole load has 60 s (launch, goto, cards, load event, network idle). After that it is
//   recorded as "fail" with the error. Failures are never dropped.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const NETWORK = arg('network');
const RUNS = Number(arg('runs', '20'));
const CSV = arg('csv', 'lab1/results/lab1.csv');
const TIMEOUT_MS = 60_000;
if (!NETWORK) { console.error('--network is required'); process.exit(2); }

const SITES = { mfe: 'https://localhost:8443/products', mono: 'https://localhost:8444/products' };
const CARDS = 6;
const COLS = ['network', 'run', 'site', 'mode', 'status', 'nav_protocol', 'res_h2', 'res_h3', 'res_other',
  'ttfb_ms', 'conn_ms', 'dcl_ms', 'load_ms', 'products_ms', 'requests', 'transfer_bytes', 'wall_ms', 'error', 'time'];

/** base64 SHA-256 SPKI of every certificate Caddy sends on a port (leaf + intermediate). */
function spkiHashes(port) {
  const chain = execSync(`openssl s_client -connect localhost:${port} -servername localhost -showcerts </dev/null 2>/dev/null`,
    { encoding: 'utf8', shell: '/bin/bash', timeout: 30_000 });
  const pems = chain.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? [];
  return pems.map((pem) => execSync(
    'openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64',
    { input: pem, encoding: 'utf8', shell: '/bin/bash' }).trim());
}

function launchArgs(mode, hashes) {
  const trust = `--ignore-certificate-errors-spki-list=${[...new Set(hashes)].join(',')}`;
  return mode === 'h3'
    ? ['--enable-quic', '--origin-to-force-quic-on=localhost:8443,localhost:8444', trust]
    : ['--disable-quic', trust];
}

// Runs in the page from document start: note the frame where all product cards have a box.
const CARDS_SCRIPT = `(() => {
  const tick = () => {
    let n = 0;
    for (const c of document.querySelectorAll('lab-card')) { const r = c.getBoundingClientRect(); if (r.width > 0 && r.height > 0) n++; }
    if (n >= ${CARDS}) { window.__cardsAt = performance.now(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();`;

function collect() {
  const n = performance.getEntriesByType('navigation')[0];
  const res = performance.getEntriesByType('resource');
  return {
    nav_protocol: n.nextHopProtocol,
    protocols: res.map((r) => r.nextHopProtocol),
    ttfb_ms: n.responseStart,
    conn_ms: n.connectEnd - n.connectStart,
    dcl_ms: n.domContentLoadedEventEnd,
    load_ms: n.loadEventEnd,
    products_ms: window.__cardsAt,
    requests: res.length + 1,
    transfer_bytes: n.transferSize + res.reduce((s, r) => s + r.transferSize, 0),
  };
}

async function oneLoad(site, mode, args) {
  const row = { network: NETWORK, site, mode, time: new Date().toISOString() };
  const t0 = Date.now();
  let launching;
  let timer;
  const work = (async () => {
    launching = chromium.launch({ args });
    const browser = await launching;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(CARDS_SCRIPT);
    const page = await ctx.newPage();
    await page.goto(SITES[site], { waitUntil: 'load', timeout: 0 });
    await page.waitForFunction(() => window.__cardsAt !== undefined, null, { timeout: 0, polling: 50 });
    await page.waitForLoadState('networkidle', { timeout: 0 });
    return page.evaluate(collect);
  })();
  work.catch(() => {}); // a late rejection after a timeout is expected
  try {
    const m = await Promise.race([work, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout 60s')), TIMEOUT_MS); })]);
    const { protocols, ...rest } = m;
    Object.assign(row, rest);
    row.res_h2 = protocols.filter((p) => p === 'h2').length;
    row.res_h3 = protocols.filter((p) => p === 'h3').length;
    row.res_other = protocols.length - row.res_h2 - row.res_h3;
    const match = m.nav_protocol === mode && protocols.every((p) => p === mode);
    row.status = match ? 'ok' : 'discard';
    if (!match) row.error = `protocol mismatch: nav=${m.nav_protocol} res=${[...new Set(protocols)].join('/')}`;
  } catch (e) {
    row.status = 'fail';
    row.error = String(e.message).split('\n')[0];
  } finally {
    clearTimeout(timer);
    const b = await launching?.catch(() => null);
    await b?.close().catch(() => {});
  }
  row.wall_ms = Date.now() - t0;
  return row;
}

const cell = (v) => {
  if (v === undefined || v === null) return '';
  const s = typeof v === 'number' ? String(Math.round(v * 10) / 10) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

if (!existsSync(CSV)) appendFileSync(CSV, COLS.join(',') + '\n');
const hashes = [...spkiHashes(8443), ...spkiHashes(8444)];
console.log(`[${NETWORK}] SPKI hashes: ${[...new Set(hashes)].length}, runs: ${RUNS}`);
const tally = {};
for (let run = 1; run <= RUNS; run++) {
  const modes = run % 2 ? ['h2', 'h3'] : ['h3', 'h2'];
  for (const site of Object.keys(SITES)) {
    for (const mode of modes) {
      const r = await oneLoad(site, mode, launchArgs(mode, hashes));
      r.run = run;
      appendFileSync(CSV, COLS.map((c) => cell(r[c])).join(',') + '\n');
      const k = `${site} ${mode}`;
      tally[k] ??= { ok: 0, discard: 0, fail: 0 };
      tally[k][r.status]++;
      console.log(`[${NETWORK}] run ${String(run).padStart(2)} ${site.padEnd(4)} ${mode} ${r.status.padEnd(7)} ` +
        (r.status === 'fail' ? r.error : `nav=${r.nav_protocol} products=${Math.round(r.products_ms)}ms load=${Math.round(r.load_ms)}ms ${r.requests} req ${r.transfer_bytes} B`) +
        (r.status === 'discard' ? ` (${r.error})` : ''));
    }
  }
}
console.log(`[${NETWORK}] done:`, JSON.stringify(tally));
