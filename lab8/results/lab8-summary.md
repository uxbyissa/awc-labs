# Lab 8 results: timeouts, retries and fallback

Generated from `results/lab8.csv`. Endpoint fails ~30 % (half HTTP 500, half a 5 s delay). 5 runs (seeds 1–5) × 20 sequential requests per mode; each run starts in a fresh browser context (empty cache) and resets the server to the same seed. Protected = 2 s timeout, up to 3 retries (200/400/800 ms backoff + jitter), fallback to the last successful result.

## Online (100 requests per mode)

| Metric | Without protection | With protection |
|---|---|---|
| User saw data | 86/100 | 100/100 |
| Fresh answer | 86 | 100 |
| Shown from fallback | 0 | 0 |
| Failed (nothing shown) | 14 | 0 |
| Waited more than 2.5 s | 17 | 8 |
| Attempts sent = server load | 100 | 145 |
| Server answered HTTP 500 | 14 | 21 |
| Server answered slowly (5 s) | 17 | 24 |
| Median of the per-run p50 latency (ms) | 63 | 82 |
| Median of the per-run p95 latency (ms) | 5007 | 2339 |
| Median time for 20 requests (s) | 16.0 | 12.7 |

Per run:

| Seed | Without: shown / failed / >2.5 s / total s | With: shown / failed / >2.5 s / attempts / total s |
|---|---|---|
| 1 | 18 / 2 / 4 / 21 | 20 / 0 / 3 / 33 / 24.4 |
| 2 | 16 / 4 / 3 / 16 | 20 / 0 / 1 / 30 / 12.7 |
| 3 | 17 / 3 / 3 / 16 | 20 / 0 / 0 / 27 / 9.3 |
| 4 | 18 / 2 / 2 / 11.1 | 20 / 0 / 1 / 25 / 7.4 |
| 5 | 17 / 3 / 5 / 25.9 | 20 / 0 / 3 / 30 / 16.5 |

## Offline (Playwright `context.setOffline(true)` = DevTools Offline), 20 requests after one good answer

| Mode | User saw data | Failed | Attempts | Time per request (median ms) | Total (s) |
|---|---|---|---|---|---|
| Without protection | 0/20 | 20 | 20 | 2 | 0 |
| With protection v1 (no offline shortcut) | 20/20 | 0 | 80 | 1535 | 31.1 |
| With protection v2 (offline shortcut) | 20/20 | 0 | 0 | 0 | 0 |
