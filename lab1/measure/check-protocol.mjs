// Lab 1: which HTTP protocol Chromium really uses against the local Caddy sites.
// For each site (mfe :8443, mono :8444) and mode (h2, h3): a fresh browser, open /products,
// wait until the product cards are visible, then read nextHopProtocol of the navigation
// entry and of every resource entry (Resource Timing), and take a screenshot.
//
// Trust: Caddy's internal CA is not installed in the system. Both modes launch Chromium
// with --ignore-certificate-errors-spki-list=<SPKI hash of the leaf certificate Caddy
// serves right now>, read with openssl s_client (Caddy renews its internal leaf often,
// so the hash is taken at run time, per port).
//   h2: --disable-quic
//   h3: --enable-quic --origin-to-force-quic-on=localhost:8443,localhost:8444
//
// Usage (repo root, Caddy running): node lab1/measure/check-protocol.mjs
// Writes lab1/results/check-protocol.json and lab1/results/setup-<site>-<mode>.png
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAB1 = join(dirname(fileURLToPath(import.meta.url)), '..');
const RESULTS = join(LAB1, 'results');
mkdirSync(RESULTS, { recursive: true });

export const SITES = { mfe: 'https://localhost:8443', mono: 'https://localhost:8444' };
const CARD = 'lab-card';

/** base64 SHA-256 of the SubjectPublicKeyInfo of the leaf certificate served on a port. */
export function spkiHash(port) {
  return execSync(
    `openssl s_client -connect localhost:${port} -servername localhost </dev/null 2>/dev/null` +
      ` | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`,
    { encoding: 'utf8', shell: '/bin/bash' },
  ).trim();
}

export function launchArgs(mode, hashes) {
  const trust = `--ignore-certificate-errors-spki-list=${[...new Set(hashes)].join(',')}`;
  return mode === 'h3'
    ? ['--enable-quic', '--origin-to-force-quic-on=localhost:8443,localhost:8444', trust]
    : ['--disable-quic', trust];
}

async function check(site, mode, hashes) {
  const browser = await chromium.launch({ args: launchArgs(mode, hashes) });
  const out = { site, mode, url: `${SITES[site]}/products`, chromium: browser.version() };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(out.url, { waitUntil: 'load', timeout: 30000 });
    await page.locator(CARD).first().waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForLoadState('networkidle');
    out.productsVisible = true;
    out.cards = await page.locator(CARD).count();
    const t = await page.evaluate(() => ({
      nav: performance.getEntriesByType('navigation')[0]?.nextHopProtocol ?? '',
      resources: performance.getEntriesByType('resource').map((r) => ({ name: new URL(r.name).pathname, protocol: r.nextHopProtocol })),
    }));
    out.navProtocol = t.nav;
    out.resourceProtocols = t.resources.reduce((m, r) => ({ ...m, [r.protocol || '(empty)']: (m[r.protocol || '(empty)'] ?? 0) + 1 }), {});
    out.resources = t.resources;
    out.consoleErrors = errors;
    await page.screenshot({ path: join(RESULTS, `setup-${site}-${mode}.png`), fullPage: true });
  } catch (e) {
    out.productsVisible = false;
    out.error = e.message.split('\n')[0];
  } finally {
    await browser.close();
  }
  return out;
}

const hashes = [spkiHash(8443), spkiHash(8444)];
console.log('SPKI sha256 (8443, 8444):', hashes.join(', '));
const results = [];
for (const site of Object.keys(SITES)) {
  for (const mode of ['h2', 'h3']) {
    const r = await check(site, mode, hashes);
    results.push(r);
    console.log(`${site.padEnd(4)} ${mode}  nav=${r.navProtocol ?? '-'}  resources=${JSON.stringify(r.resourceProtocols ?? {})}  products visible=${r.productsVisible ? 'yes' : 'no'} (${r.cards ?? 0} cards)  errors=${r.consoleErrors?.length ?? '-'}${r.error ? '  ERROR ' + r.error : ''}`);
  }
}
writeFileSync(join(RESULTS, 'check-protocol.json'), JSON.stringify({ when: new Date().toISOString(), spki: hashes, results }, null, 2));
console.log('wrote lab1/results/check-protocol.json');
