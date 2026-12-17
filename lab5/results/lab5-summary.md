# Lab 5 results: serverless cart API (Cloudflare Workers + D1)

Measured in Chrome on my laptop in Gaza, 17 Dec 2026, against `lab5-cart-api.ibarhoom4.workers.dev` (Cloudflare colo ZDM, HTTP/3). Times are end-to-end in the browser (`fetch` start to body read), so they include the real network. Raw data: `lab5-latency.csv`, `raw-browser.txt`.

## 1. Warm latency and concurrency

`/ping` = the function only. `/cart` = the function plus one D1 query. Concurrency = that many requests started at the same moment (3 rounds each, except sequential = 30 one after another).

| Requests at once | Path | n | median ms | p95 ms | isolates that answered | cold starts |
|---|---|---|---|---|---|---|
| 1 (sequential ×30) | `/ping` | 30 | 20 | 42 | 1 | 0 |
| 1 (sequential ×30) | `/cart` | 30 | 142 | 187 | 1 | 0 |
| 10 | `/ping` | 30 | 60 | 129 | 1 | 0 |
| 10 | `/cart` | 30 | 201 | 282 | 1 | 0 |
| 25 | `/ping` | 75 | 163 | 462 | 1 | 0 |
| 25 | `/cart` | 75 | 337 | 601 | 1 | 0 |
| 50 | `/ping` | 150 | 502 | 806 | 2 | 0 |
| 50 | `/cart` | 150 | 414 | 1227 | 2 | 1 |

## 2. Cold start after a new deploy (Resource Timing)

A new deploy forces new isolates, so the next request is a cold start (`x-cold: true`). Resource Timing splits the time: `connect` = opening the QUIC/TLS connection, `TTFB` = request sent to first byte (the function, the platform and the network round trip).

| Deploy | Path | Cold: total / connect / TTFB (ms) | Next 4 warm: TTFB median (ms) |
|---|---|---|---|
| 2 | `/ping` | 2,469 / 2,410 / **51** | 418 (279, 102, 780, 556) |
| 3 | `/ping` | 258 / 32 / **70** | 70 (323, 97, 43, 30) |
| 4 | `/cart` | 199 / 10 / **182** | 162 (158, 198, 162, 163) |
| warm reference | `/ping` | – | 43 (20, 20, 98, 43, 89) |

## 3. Idle test

| Idle before the request | First request (ms) | Cold? | Next requests (ms) |
|---|---|---|---|
| 30 s | 59 | no | 30, 17, 17, 38 |
| 1 min | 19,319 | no | 39, 306, 23, 57 |
| 2 min | 1,511 | yes | 246, 142, 155, 168 |
| 5 min | 4,754 | no | 6,041, 1,512, 58, 45 |

The 10-minute step did not finish (the laptop went to sleep). The 19 s and 6 s values are network stalls, not cold starts: the isolate was already warm.

## 4. CRUD check

POST 201 · GET list 200 · GET one 200 · PUT 200 · DELETE 200 · GET deleted 404 · POST without product 400.

