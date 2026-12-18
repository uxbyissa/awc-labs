# Lab 3 – CDN and edge vs a single server

One popular library (jQuery 3.7.1, minified) loaded 10 times from three places, from Chrome in Gaza:

- **A. jsDelivr**, a public multi-CDN;
- **B. the university website**, which sits behind Cloudflare, so a normal request is answered from Cloudflare's edge cache (HIT);
- **C. the same university file with a unique query string**, so Cloudflare has no copy (MISS) and must fetch it from the university's own server every time. This is the "single server" case, measured through the same network path.

B against C isolates the effect of the edge cache on the same file and the same site. A adds a dedicated CDN with a versioned, immutable URL.

Results: [`results/lab3-summary.md`](results/lab3-summary.md). Measurement script: [`measure/browser-measure.js`](measure/browser-measure.js) (paste into the DevTools console on the file's own URL).
