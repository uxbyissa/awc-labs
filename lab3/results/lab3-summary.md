# Lab 3 results: CDN edge vs a single server

The same file, jQuery 3.7.1 minified (about 87.5 KB, 27–32 KB compressed), loaded 10 times from each source in Chrome on my laptop in Gaza (18 Dec 2026), with the browser cache off. Raw data: `lab3.csv`, `raw-browser.txt`.

| Source | Cache | Total (median ms) | TTFB (median ms) | Download (median ms) | Range of total (ms) |
|---|---|---|---|---|---|
| A. jsDelivr CDN | HIT (edge, Age ≈ 14 days) | 98 | 24 | 67 | 80–224 |
| B. University site via its Cloudflare edge | HIT (Age ≈ 40 min) | 203 | 30 | 160 | 128–356 |
| C. University origin server (cache bypassed) | MISS every time | 561 | 294 | 265 | 348–639 |

Headers that matter:

| | jsDelivr | University |
|---|---|---|
| Cache-Control | `public, max-age=31536000, s-maxage=31536000, immutable` | `max-age=14400` |
| Age seen | 1,209,669 s (about 14 days) | about 2,396 s (40 min) |
| URL has a version | yes (`jquery@3.7.1`) | no (`/wp-includes/js/jquery/jquery.min.js`) |
| Bytes on the wire | 27,445 | 32,221 |
| Protocol | HTTP/3 | HTTP/3 |
