# Lab 1 results: HTTP/2 vs HTTP/3 (summary)

Source: `lab1/results/lab1.csv` (320 loads). Generated 2026-12-18T09:04:17.485Z.

Only `ok` loads are counted in the statistics: the protocol matched the mode for the navigation and every resource, and the load did not fail or time out (60 s limit). All times are in ms from navigation start, except Conn. setup, which is connectEnd − connectStart of the navigation. p95 is nearest-rank (the 19th of 20).

## Loads per cell (ok / discard / fail)

| Network | mfe h2 | mfe h3 | mono h2 | mono h3 |
|---|---|---|---|---|
| normal | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 |
| slow | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 |
| lossy | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 |
| lossy5 | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 | 20 / 0 / 0 |

## normal: median (p95)

| Site | Mode | TTFB | Conn. setup | DCL | Load | Products visible | Requests | Transferred KB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| mfe | h2 | 4.9 (5.7) | 1.8 (2.2) | 25 (31.3) | 108 (127) | 143 (171) | 12 | 222 |
| mfe | h3 | 6 (6.6) | 2.5 (2.7) | 26 (29.7) | 108 (113) | 145 (151) | 12 | 222 |
| mono | h2 | 4.8 (5.6) | 1.9 (2.1) | 68.3 (86.1) | 83.9 (119) | 99 (120) | 6 | 129 |
| mono | h3 | 6 (7.7) | 2.7 (2.9) | 69.3 (75.6) | 85.4 (107) | 98.7 (112) | 6 | 129 |

## slow: median (p95)

| Site | Mode | TTFB | Conn. setup | DCL | Load | Products visible | Requests | Transferred KB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| mfe | h2 | 337 (339) | 228 (229) | 478 (483) | 1998 (2050) | 2263 (2313) | 12 | 222 |
| mfe | h3 | 247 (248) | 129 (130) | 388 (389) | 1798 (1807) | 2061 (2070) | 12 | 222 |
| mono | h2 | 338 (339) | 228 (229) | 1324 (1331) | 1465 (1478) | 1480 (1495) | 6 | 129 |
| mono | h3 | 247 (249) | 129 (130) | 1170 (1175) | 1316 (1328) | 1327 (1335) | 6 | 129 |

## lossy: median (p95)

| Site | Mode | TTFB | Conn. setup | DCL | Load | Products visible | Requests | Transferred KB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| mfe | h2 | 307 (438) | 203 (204) | 428 (558) | 1093 (2607) | 1320 (3096) | 12 | 222 |
| mfe | h3 | 208 (335) | 104 (231) | 328 (582) | 1085 (1990) | 1366 (2219) | 12 | 222 |
| mono | h2 | 308 (408) | 204 (204) | 863 (1879) | 1099 (2105) | 1113 (2105) | 6 | 129 |
| mono | h3 | 208 (413) | 104 (307) | 688 (1083) | 886 (1198) | 900 (1218) | 6 | 129 |

## lossy5: median (p95)

| Site | Mode | TTFB | Conn. setup | DCL | Load | Products visible | Requests | Transferred KB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| mfe | h2 | 308 (508) | 203 (304) | 559 (899) | 2269 (4155) | 2544 (4478) | 12 | 222 |
| mfe | h3 | 324 (668) | 104 (565) | 450 (788) | 2367 (3060) | 2621 (3292) | 12 | 222 |
| mono | h2 | 308 (510) | 204 (304) | 1014 (2811) | 1308 (3091) | 1321 (3105) | 6 | 129 |
| mono | h3 | 266 (674) | 104 (569) | 985 (1825) | 1193 (1935) | 1216 (1948) | 6 | 129 |

## h3 vs h2 (difference of medians; negative = h3 faster)

| Network | Site | Metric | h2 median | h3 median | Δ ms | Δ % |
|---|---|---|---:|---:|---:|---:|
| normal | mfe | TTFB | 4.9 | 6 | 1 | +21.4% |
| normal | mfe | Conn. setup | 1.8 | 2.5 | 0.8 | +42.9% |
| normal | mfe | DCL | 25 | 26 | 1.1 | +4.2% |
| normal | mfe | Load | 108 | 108 | 0.6 | +0.6% |
| normal | mfe | Products visible | 143 | 145 | 1.8 | +1.3% |
| normal | mono | TTFB | 4.8 | 6 | 1.2 | +25.3% |
| normal | mono | Conn. setup | 1.9 | 2.7 | 0.8 | +43.2% |
| normal | mono | DCL | 68.3 | 69.3 | 1 | +1.5% |
| normal | mono | Load | 83.9 | 85.4 | 1.5 | +1.8% |
| normal | mono | Products visible | 99 | 98.7 | -0.2 | -0.3% |
| slow | mfe | TTFB | 337 | 247 | -90.2 | -26.7% |
| slow | mfe | Conn. setup | 228 | 129 | -98.5 | -43.2% |
| slow | mfe | DCL | 478 | 388 | -90 | -18.8% |
| slow | mfe | Load | 1998 | 1798 | -200 | -10% |
| slow | mfe | Products visible | 2263 | 2061 | -202 | -8.9% |
| slow | mono | TTFB | 338 | 247 | -90.2 | -26.7% |
| slow | mono | Conn. setup | 228 | 129 | -98.6 | -43.3% |
| slow | mono | DCL | 1324 | 1170 | -154 | -11.6% |
| slow | mono | Load | 1465 | 1316 | -149 | -10.2% |
| slow | mono | Products visible | 1480 | 1327 | -152 | -10.3% |
| lossy | mfe | TTFB | 307 | 208 | -99.1 | -32.3% |
| lossy | mfe | Conn. setup | 203 | 104 | -98.9 | -48.7% |
| lossy | mfe | DCL | 428 | 328 | -99.5 | -23.3% |
| lossy | mfe | Load | 1093 | 1085 | -7.7 | -0.7% |
| lossy | mfe | Products visible | 1320 | 1366 | 46 | +3.5% |
| lossy | mono | TTFB | 308 | 208 | -99.3 | -32.3% |
| lossy | mono | Conn. setup | 204 | 104 | -99.5 | -48.9% |
| lossy | mono | DCL | 863 | 688 | -175 | -20.3% |
| lossy | mono | Load | 1099 | 886 | -212 | -19.3% |
| lossy | mono | Products visible | 1113 | 900 | -214 | -19.2% |
| lossy5 | mfe | TTFB | 308 | 324 | 15.5 | +5% |
| lossy5 | mfe | Conn. setup | 203 | 104 | -99.3 | -48.8% |
| lossy5 | mfe | DCL | 559 | 450 | -109 | -19.6% |
| lossy5 | mfe | Load | 2269 | 2367 | 98 | +4.3% |
| lossy5 | mfe | Products visible | 2544 | 2621 | 77.3 | +3% |
| lossy5 | mono | TTFB | 308 | 266 | -41.3 | -13.4% |
| lossy5 | mono | Conn. setup | 204 | 104 | -99.9 | -49% |
| lossy5 | mono | DCL | 1014 | 985 | -28.7 | -2.8% |
| lossy5 | mono | Load | 1308 | 1193 | -115 | -8.8% |
| lossy5 | mono | Products visible | 1321 | 1216 | -106 | -8% |
