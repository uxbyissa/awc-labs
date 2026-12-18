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

## Network distance (tracert from the same laptop)

| Destination | Resolves to | Hops | Last-hop RTT (ms) |
|---|---|---|---|
| cdn.jsdelivr.net | 104.16.180.112 (Cloudflare) | 6 | 52 / 16 / 18 |
| www.iugaza.edu.ps | 172.67.149.152 (Cloudflare) | 7 | – / 67 / 79 |

Both names end at Cloudflare, not at the university's own machine: the origin server's address is hidden behind the proxy, so tracert cannot reach it. The two Cloudflare addresses take different routes from the same ISP (hop 4: 10.74.19.174 at about 40 ms vs 10.74.59.142 at about 85 ms), so even two edges of the same CDN are not equally close. Full output: `traceroute.txt`.
