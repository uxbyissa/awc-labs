// Lab 1: summarise lab1.csv into a markdown file.
//   node lab1/measure/summarize.mjs lab1/results/lab1.csv lab1/results/lab1-summary.md
// Statistics use only "ok" loads (protocol matched, no failure).
// p95 is nearest-rank: the ceil(0.95 * n)-th smallest value, which is the 19th of 20.
// "h3 vs h2" compares medians: delta = h3 - h2, in ms and as a % of h2. Negative means h3 is faster.
import { readFileSync, writeFileSync } from 'node:fs';

const [csvPath = 'lab1/results/lab1.csv', outPath = 'lab1/results/lab1-summary.md'] = process.argv.slice(2);

function parseCsv(text) {
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...data] = rows;
  return data.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const rows = parseCsv(readFileSync(csvPath, 'utf8'));
const NETS = ['normal', 'slow', 'lossy', 'lossy5'].filter((n) => rows.some((r) => r.network === n));
const SITES = ['mfe', 'mono'];
const MODES = ['h2', 'h3'];
const METRICS = [['ttfb_ms', 'TTFB'], ['conn_ms', 'Conn. setup'], ['dcl_ms', 'DCL'], ['load_ms', 'Load'], ['products_ms', 'Products visible']];

const sorted = (a) => [...a].sort((x, y) => x - y);
const median = (a) => { if (!a.length) return NaN; const s = sorted(a), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const p95 = (a) => { if (!a.length) return NaN; const s = sorted(a); return s[Math.ceil(0.95 * s.length) - 1]; };
const fmt = (v) => (Number.isFinite(v) ? (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString() : '–');
const pct = (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}%` : '–');

const cellRows = (net, site, mode) => rows.filter((r) => r.network === net && r.site === site && r.mode === mode);
const vals = (rs, k) => rs.filter((r) => r.status === 'ok').map((r) => Number(r[k])).filter(Number.isFinite);

const out = [];
out.push('# Lab 1 results: HTTP/2 vs HTTP/3 (summary)', '');
out.push(`Source: \`${csvPath.replace(/^.*lab1\//, 'lab1/')}\` (${rows.length} loads). Generated ${new Date().toISOString()}.`, '');
out.push('Only `ok` loads are counted in the statistics: the protocol matched the mode for the navigation and every resource, and the load did not fail or time out (60 s limit). All times are in ms from navigation start, except Conn. setup, which is connectEnd − connectStart of the navigation. p95 is nearest-rank (the 19th of 20).', '');

out.push('## Loads per cell (ok / discard / fail)', '');
out.push('| Network | mfe h2 | mfe h3 | mono h2 | mono h3 |', '|---|---|---|---|---|');
for (const net of NETS) {
  out.push(`| ${net} | ` + SITES.flatMap((s) => MODES.map((m) => {
    const rs = cellRows(net, s, m);
    const c = (st) => rs.filter((r) => r.status === st).length;
    return `${c('ok')} / ${c('discard')} / ${c('fail')}`;
  })).join(' | ') + ' |');
}
out.push('');

for (const net of NETS) {
  out.push(`## ${net}: median (p95)`, '');
  out.push('| Site | Mode | ' + METRICS.map(([, l]) => l).join(' | ') + ' | Requests | Transferred KB |');
  out.push('|---|---|' + METRICS.map(() => '---:').join('|') + '|---:|---:|');
  for (const s of SITES) for (const m of MODES) {
    const rs = cellRows(net, s, m);
    out.push(`| ${s} | ${m} | ` + METRICS.map(([k]) => { const v = vals(rs, k); return `${fmt(median(v))} (${fmt(p95(v))})`; }).join(' | ') +
      ` | ${fmt(median(vals(rs, 'requests')))} | ${fmt(median(vals(rs, 'transfer_bytes')) / 1024)} |`);
  }
  out.push('');
}

out.push('## h3 vs h2 (difference of medians; negative = h3 faster)', '');
out.push('| Network | Site | Metric | h2 median | h3 median | Δ ms | Δ % |', '|---|---|---|---:|---:|---:|---:|');
for (const net of NETS) for (const s of SITES) for (const [k, l] of METRICS) {
  const a = median(vals(cellRows(net, s, 'h2'), k)), b = median(vals(cellRows(net, s, 'h3'), k));
  out.push(`| ${net} | ${s} | ${l} | ${fmt(a)} | ${fmt(b)} | ${fmt(b - a)} | ${pct(((b - a) / a) * 100)} |`);
}
out.push('');

const bad = rows.filter((r) => r.status !== 'ok');
if (bad.length) {
  out.push('## Failed and discarded loads', '', '| Network | Run | Site | Mode | Status | Reason |', '|---|---:|---|---|---|---|');
  for (const r of bad) out.push(`| ${r.network} | ${r.run} | ${r.site} | ${r.mode} | ${r.status} | ${String(r.error).replace(/\|/g, '\\|')} |`);
  out.push('');
}

writeFileSync(outPath, out.join('\n'));
console.log(`wrote ${outPath}`);
