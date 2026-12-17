// Lab 8 server: static files + GET /api/products that fails about 30% of the time.
// node server/server.mjs [--port=4310] [--fail=0.3] [--slow=5000]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTS, mulberry32, decide } from '../public/flaky-core.js';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] ?? d;
const PORT = +arg('port', 4310), FAIL = +arg('fail', 0.3), SLOW = +arg('slow', 5000);
const PUB = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };
let rand = mulberry32(1), n = 0, log = [];

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/seed') { // test harness: reset the failure sequence so every mode faces the same server
    rand = mulberry32(+url.searchParams.get('seed') || 1); n = 0; log = [];
    res.writeHead(204).end(); return;
  }
  if (url.pathname === '/api/log') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(log)); return; }
  if (url.pathname === '/api/products') {
    const d = decide(rand, FAIL, SLOW); const id = ++n;
    log.push({ id, kind: d.kind, at: Date.now() });
    let closed = false; req.on('close', () => { closed = true; });
    await new Promise((r) => setTimeout(r, d.delay));
    if (closed) return; // the client gave up (timeout or offline)
    if (d.kind === 'error') res.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"internal"}');
    else res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ request: id, products: PRODUCTS }));
    return;
  }
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  let body;
  try { body = await readFile(join(PUB, file)); } catch { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
}).listen(PORT, () => console.log(`Lab 8 server on http://localhost:${PORT}  (fail ${FAIL * 100}%, slow ${SLOW} ms)`));
