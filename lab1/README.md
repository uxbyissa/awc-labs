# Lab 1: HTTP/2 vs HTTP/3

Compares page loading over HTTP/2 and HTTP/3 for two builds of the same shop UI:

- **mfe**: the Lab 4 micro-frontend shell plus three Module Federation remotes (products, cart, account), served at `https://localhost:8443`
- **mono**: the Lab 4 monolith, served at `https://localhost:8444`

Both sites are served by Caddy on the same machine and loaded by Playwright Chromium. The setup and protocol check are described below. The measurement matrix (320 cold loads, run on 2026-12-18) is in `lab1/results/lab1.csv`, and its summary is in `lab1/results/lab1-summary.md`.

## Setup

| Component | Version |
|---|---|
| Host | Windows 11, WSL 2 (`networkingMode=mirrored` in `%UserProfile%\.wslconfig`) |
| Linux | Ubuntu 26.04.1 LTS, kernel `6.18.58.1-microsoft-standard-WSL2` |
| Caddy | v2.11.9 (apt package, systemd service disabled; started by hand) |
| Node.js / npm | v26.15.1 / 11.21.3 |
| Playwright | 1.65.1 (exact devDependency in `lab1/package.json`) |
| Chromium | Chrome Headless Shell 159.0.8154.6 (Playwright build) |
| OpenSSL | 3.5.5 |
| Network emulation | `tc qdisc ... netem` (iproute2), checked working |

**Why mirrored networking?** With the default WSL NAT mode, DNS resolved but no outbound TCP connection succeeded. Mirrored mode fixed it.

### 1. Build the sites

```bash
bash lab1/scripts/build-sites.sh
```

The script:

1. Clones <https://github.com/uxbyissa/lab4-micro-frontends> into `~/build/` and checks out commit `c1d58ab`.
2. In that build copy only, rewrites `mfe/shell/src/app/remotes.ts` so all three remotes point to `https://localhost:8443/<page>/remoteEntry.js`.
3. Builds the three remotes, the shell and the monolith.
4. Copies the output to `lab1/sites/mfe` (with the remotes in `products/`, `cart/` and `account/`) and to `lab1/sites/mono`.

The Lab 4 repository itself is not changed. `lab1/sites/` is build output, so it is git-ignored.

### 2. Start Caddy

Run from the repository root, because the site roots in the Caddyfile are relative to it:

```bash
cd ~/awc-labs
bash lab1/server/start-caddy.sh   # prints tcp and udp listeners on 8443 and 8444
```

`start-caddy.sh` starts `caddy run --config lab1/server/Caddyfile` in the background with `QUIC_GO_DISABLE_GSO=true`. By default quic-go (Caddy's HTTP/3 stack) sends several QUIC packets as one UDP GSO batch, and netem would treat that batch as one packet. With GSO off, each QUIC packet is a separate datagram.

What `lab1/server/Caddyfile` configures:

- `tls internal`: a local CA, which is not installed in the system trust store (`skip_install_trust`).
- HTTP/1.1, HTTP/2 and HTTP/3 enabled (the Caddy default). HTTP/3 runs on UDP on the same port and is advertised with `alt-svc: h3`.
- `file_server` with the SPA fallback `try_files {path} /index.html`.
- The response header `x-served-by: caddy`.
- `encode gzip`, to match the Lab 4 measurements.
- `admin off` and `auto_https disable_redirects`. The second one is needed because the HTTP→HTTPS redirect listener on port 80 needs root.

### 3. Protocol check

```bash
cd ~/awc-labs/lab1 && npm ci && npx playwright install chromium
# Chromium system libraries (one time, needs sudo):
sudo npx playwright install-deps chromium
cd ~/awc-labs && node lab1/measure/check-protocol.mjs
```

The script:

1. Reads the SPKI SHA-256 of the certificate Caddy serves on each port, using `openssl s_client`. Caddy's internal leaf certificate is short-lived, so this runs every time.
2. Launches Chromium in one of two modes:
   - **h2**: `--disable-quic --ignore-certificate-errors-spki-list=<hash>`
   - **h3**: `--enable-quic --origin-to-force-quic-on=localhost:8443,localhost:8444 --ignore-certificate-errors-spki-list=<hash>`
3. Opens `/products` and waits until the product cards are visible.
4. Reads `nextHopProtocol` for the navigation and for every resource, and saves a screenshot.

Result on 2026-12-18 (`lab1/results/check-protocol.json`):

| Site | Mode | Navigation | Resources | Product cards visible | Console errors |
|---|---|---|---|---|---|
| mfe | h2 | h2 | 11 × h2 | yes (6) | 0 |
| mfe | h3 | h3 | 11 × h3 | yes (6) | 0 |
| mono | h2 | h2 | 5 × h2 | yes (6) | 0 |
| mono | h3 | h3 | 5 × h3 | yes (6) | 0 |

The screenshots are `lab1/results/setup-{mfe,mono}-{h2,h3}.png`. All four are byte-identical: the two builds render the same UI, and the protocol does not change the pixels.

## Measurements

```bash
cd ~/awc-labs
bash lab1/measure/run-matrix.sh   # run as the normal user; asks for the sudo password once
```

**Matrix:** 4 networks × 2 sites × 2 modes × 20 cold loads, 320 loads in total.

**Networks:** `tc netem` on `lo`, one block per network, in this order:

| Network | netem |
|---|---|
| normal | no qdisc |
| slow | `delay 50ms rate 1600kbit` |
| lossy | `delay 50ms loss 2%` |
| lossy5 | `delay 50ms loss 5%` |

- **Order within a block:** for each run, both sites in turn. h2 goes first in odd runs and h3 first in even runs.
- **Cold load:** each load starts a new Chromium process, so the cache is empty and no connections are open.
- **Timeout:** each load has 60 s. A load that runs out is recorded as `fail`.
- **Protocol mismatch:** if the navigation or any resource used a different protocol from the requested mode, the load is recorded as `discard`.
- **Excluded loads:** failed and discarded loads stay in the CSV, but the statistics leave them out.

**What run-matrix.sh does:**

1. Checks that Caddy is running with `QUIC_GO_DISABLE_GSO=true`.
2. On `lo`, sets the MTU to 1500 and turns TSO, GSO, GRO and UDP GSO off with `ethtool`. Otherwise netem would drop or delay 64 KB batches instead of real ~1.5 KB packets, and TCP and QUIC would see very different effective loss.
3. Prints `tc qdisc show dev lo` and a `ping` RTT before each block.
4. On exit, including errors and Ctrl-C, removes the qdisc and puts `lo` back: MTU 65536, offloads on.

**What each load records** (`lab1/measure/measure.mjs`), in ms from navigation start:

| Column | Meaning |
|---|---|
| nav protocol | `nextHopProtocol` of the navigation |
| resource protocols | count of resources per protocol |
| TTFB | `responseStart` |
| connection setup | `connectEnd − connectStart` of the navigation |
| DCL | `domContentLoadedEventEnd` |
| load | `loadEventEnd` |
| products visible | first animation frame in which the 6 `lab-card` elements have a non-zero box |
| request count | navigation + resource entries |
| transferred bytes | sum of `transferSize` |

**Outputs:**

- `lab1/results/lab1.csv`: one row per load, including failed and discarded loads.
- `lab1/results/lab1-summary.md`: median and nearest-rank p95 per cell; h3 − h2 as the difference of medians, in ms and %; ok, discard and fail counts per cell. It is generated by `lab1/measure/summarize.mjs`.
- `lab1/results/lab1-run.log`: the console log of the run.

## Limitations

- **All remotes share one origin here; Lab 4 used separate origins.** In Lab 4, each remote had its own port. Here, the shell and the three remotes are all served from `https://localhost:8443` (`/products/`, `/cart/`, `/account/`). With separate origins, a browser opens one connection per origin, so the connection setup costs differ from this lab.
- Everything runs on one machine over loopback, through WSL's mirrored network. Latency and loss come only from netem, not from a real network.
- Chromium is the headless shell, not the full Chrome browser.
- `--ignore-certificate-errors-spki-list` is used in both modes, so certificate trust is handled the same way in both.
- netem on `lo` applies to every packet leaving `lo`. Requests and responses both leave `lo`, so:
  - `delay 50ms` gives an RTT of about 100 ms (ping measured 100–102 ms);
  - `rate 1600kbit` is shared by both directions;
  - loss applies in both directions.
- The transferred bytes come from Chromium's `transferSize`. For each response, Chromium reports the encoded body size plus a fixed 300 bytes for headers. So this column is the same for h2 and h3, and it does not show the real protocol overhead on the wire.
- 20 loads per cell. The p95 is the 19th of 20 values, so it depends on a single load.
