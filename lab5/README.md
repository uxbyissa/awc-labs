# Lab 5 – Serverless API (cold start, warm start, concurrency)

The shop's cart as a small CRUD API running as a serverless function on **Cloudflare Workers** (free tier), with the data in **Cloudflare D1** (serverless SQLite).

Live API: `https://lab5-cart-api.ibarhoom4.workers.dev`

| Method | Path | What it does |
|---|---|---|
| GET | `/cart` | list the cart |
| GET | `/cart/:id` | one item |
| POST | `/cart` | add `{ product, qty, price }` |
| PUT | `/cart/:id` | change `{ qty }` |
| DELETE | `/cart/:id` | remove |
| GET | `/ping` | no database, only the function itself |

Every response carries three headers so the client can see the platform at work:

- `x-isolate`: which isolate (the Workers equivalent of a function instance) answered;
- `x-request-no`: how many requests that isolate has served;
- `x-cold`: `true` when this was the first request of a new isolate, i.e. a cold start.

The isolate id is created on the first request, not at module scope, because Workers do not allow random values or I/O outside a request.

## Measure

Measured from a real browser (Chrome on my laptop in Gaza), not from a data centre, so the numbers include the real network.
Open the API's `/ping` page, then paste [`measure/browser-measure.js`](measure/browser-measure.js) into the DevTools console. It runs:

1. 30 sequential requests to `/ping` and to `/cart`;
2. 1, 10, 25 and 50 parallel requests, 3 rounds each;
3. an idle test: wait 30 s, 1, 2, 5 and 10 min, then one request and four more.

Results: [`results/lab5-summary.md`](results/lab5-summary.md), raw data in `results/`.

Forced cold starts: edit any line in the dashboard editor and deploy; the next request is the first one of a new isolate (`x-cold: true`). Read its Resource Timing entry to split connection setup from TTFB.

## Deploy your own

```bash
npm install -g wrangler
wrangler d1 create lab5-cart            # put the id into worker/wrangler.toml
cd worker && wrangler deploy
```

(This copy was created and deployed from the Cloudflare dashboard: D1 database `lab5-cart`, Worker `lab5-cart-api`, binding `DB`.)
