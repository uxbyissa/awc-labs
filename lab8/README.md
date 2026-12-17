# Lab 8 – Timeouts, retries and fallback

Client-side fault tolerance for the shop's product list. The server endpoint `GET /api/products` fails about 30 % of the time: half of the failures return **HTTP 500** at once, the other half answer only after **5 s**. The browser loads it 20 times, first with a plain `fetch`, then with a protected one.

## The protected fetch (`public/resilient-fetch.js`)

| Step | What it does | Why |
|---|---|---|
| 1. Timeout | `AbortController` cancels an attempt after 2 s | the user does not wait 5 s for a slow answer |
| 2. Retry | up to 3 more attempts, waiting 200 / 400 / 800 ms (+ jitter) | most failures are random, so a second try usually works; the growing wait protects a struggling server |
| 3. Fallback | if every attempt fails, show the last successful result from `localStorage`, marked as old | the page never goes blank |
| 4. Offline shortcut | if `navigator.onLine` is false, go to the fallback at once | added after the first offline test: retries cannot help without a network |

## Results (5 runs × 20 requests per mode)

See [`results/lab8-summary.md`](results/lab8-summary.md) and the raw data in `results/lab8.csv`.

## Run it

Node.js ≥ 20.

```bash
npm install
npm start                          # http://localhost:4310  (options: --fail=0.3 --slow=5000)
```

Open the page and press **Without protection**, then **With timeout + retry + fallback**. For the offline test, open DevTools → Network → **Offline** and press the buttons again.

Measurements (needs the server running):

```bash
npx playwright install chromium    # once
npm run measure                    # writes results/lab8.csv
```

The server's failure sequence is seeded (`/api/seed?seed=N`), so every mode is tested against the same server behaviour at the start of each run.

## Files

```
server/server.mjs          static files + the failing endpoint
public/flaky-core.js       failure model (30 %: half HTTP 500, half 5 s delay)
public/resilient-fetch.js  naiveFetch() and resilientFetch()
public/index.html          product page with the two buttons and a 20-cell result grid
measure/run.mjs            Playwright runner: 5 seeds × 2 modes, then the offline test
results/                   lab8.csv, lab8-summary.md
```
