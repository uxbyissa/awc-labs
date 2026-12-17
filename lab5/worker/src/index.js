// Lab 5: the shop's cart as a serverless CRUD API (Cloudflare Workers + D1).
// Every response says whether this request was the first one in a new isolate (a cold start).
let ISOLATE_ID = ''; // set on the first request: random values are not allowed at module scope in Workers
let ISOLATE_BORN = 0;
let served = 0;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-expose-headers': 'x-isolate, x-request-no, x-cold, server-timing',
};

function json(body, status, meta) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-isolate': ISOLATE_ID,
      'x-request-no': String(meta.no),
      'x-cold': String(meta.no === 1),
      'server-timing': `app;dur=${meta.ms}`,
    },
  });
}

async function ensureTable(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS cart (id INTEGER PRIMARY KEY AUTOINCREMENT, product TEXT NOT NULL, qty INTEGER NOT NULL, price REAL NOT NULL)').run();
}

export default {
  async fetch(request, env) {
    const t0 = Date.now();
    if (!ISOLATE_ID) { ISOLATE_ID = crypto.randomUUID().slice(0, 8); ISOLATE_BORN = Date.now(); } // first request in this isolate
    const no = ++served;
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean); // ['cart', ':id']
    const meta = () => ({ no, ms: Date.now() - t0 });
    try {
      if (parts[0] === 'ping') { // no database: pure function cost
        return json({ isolate: ISOLATE_ID, requestNo: no, cold: no === 1, isolateAgeMs: Date.now() - ISOLATE_BORN, colo: request.cf?.colo }, 200, meta());
      }
      if (parts[0] !== 'cart') return json({ error: 'not found' }, 404, meta());
      const db = env.DB;
      await ensureTable(db);
      const id = parts[1] ? Number(parts[1]) : null;
      if (request.method === 'GET' && !id) {
        const { results } = await db.prepare('SELECT * FROM cart ORDER BY id').all();
        return json({ items: results, isolate: ISOLATE_ID, requestNo: no, cold: no === 1, colo: request.cf?.colo }, 200, meta());
      }
      if (request.method === 'GET' && id) {
        const row = await db.prepare('SELECT * FROM cart WHERE id = ?').bind(id).first();
        return row ? json(row, 200, meta()) : json({ error: 'not found' }, 404, meta());
      }
      if (request.method === 'POST') {
        const b = await request.json();
        if (!b.product || !(b.qty > 0)) return json({ error: 'product and qty > 0 are required' }, 400, meta());
        const r = await db.prepare('INSERT INTO cart (product, qty, price) VALUES (?, ?, ?) RETURNING *').bind(b.product, b.qty, b.price ?? 0).first();
        return json(r, 201, meta());
      }
      if (request.method === 'PUT' && id) {
        const b = await request.json();
        const r = await db.prepare('UPDATE cart SET qty = ? WHERE id = ? RETURNING *').bind(b.qty, id).first();
        return r ? json(r, 200, meta()) : json({ error: 'not found' }, 404, meta());
      }
      if (request.method === 'DELETE' && id) {
        const r = await db.prepare('DELETE FROM cart WHERE id = ?').bind(id).run();
        return json({ deleted: r.meta.changes }, 200, meta());
      }
      return json({ error: 'method not allowed' }, 405, meta());
    } catch (e) {
      return json({ error: String(e.message || e) }, 500, meta());
    }
  },
};
