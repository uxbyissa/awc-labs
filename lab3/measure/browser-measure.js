// Lab 3 measurement. Open the file's own URL in Chrome (so the page is on the same origin and every
// header and Resource Timing field is readable), open DevTools > Console, paste this, press Enter.
//   A) https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js            (public CDN)
//   B) https://www.iugaza.edu.ps/wp-includes/js/jquery/jquery.min.js            (single site, Cloudflare edge HIT)
//   C) same as B with BUST = true: a unique query string makes the edge MISS, so the request goes to the origin server
const BUST = false;
performance.clearResourceTimings(); performance.setResourceTimingBufferSize(2000);
const rows = [];
for (let i = 0; i < 10; i++) {
  const u = location.origin + location.pathname + (BUST ? '?nocache=' + Date.now() + Math.random().toString(36).slice(2) : '');
  const t = performance.now();
  const r = await fetch(u, { cache: 'no-store' });        // skip the browser cache, so every load goes to the network
  const body = await r.arrayBuffer();
  const total = performance.now() - t;
  await new Promise((z) => setTimeout(z, 80));
  const e = performance.getEntriesByName(u).pop();
  rows.push({
    run: i + 1, total: Math.round(total),
    ttfb: Math.round(e.responseStart - e.requestStart),     // request sent -> first byte (distance + server work)
    connect: Math.round(e.connectEnd - e.connectStart),     // new connection setup (0 when reused)
    download: Math.round(e.responseEnd - e.responseStart),  // body transfer (bandwidth)
    bytesOnWire: e.encodedBodySize, bytes: body.byteLength, protocol: e.nextHopProtocol,
    cache: r.headers.get('cf-cache-status') || r.headers.get('x-cache'), age: r.headers.get('age'),
    cacheControl: r.headers.get('cache-control'),
  });
}
console.table(rows);
