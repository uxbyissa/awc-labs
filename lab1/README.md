# Lab 1: HTTP/2 vs HTTP/3

Compares page loading over HTTP/2 and HTTP/3 for two builds of the same shop UI:

- **mfe**: the Lab 4 micro-frontend shell plus three Module Federation remotes (products, cart, account), served at `https://localhost:8443`
- **mono**: the Lab 4 monolith, served at `https://localhost:8444`

Both sites are served by Caddy on the same machine and loaded by Playwright Chromium. This commit covers **setup and the protocol check only**. No timing measurements have been taken yet.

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
nohup caddy run --config lab1/server/Caddyfile > /tmp/caddy-lab1.log 2>&1 &
ss -tulpn | grep -E ':844[34]'   # expect tcp and udp on 8443 and 8444
```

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

## Limitations

- **All remotes share one origin here; Lab 4 used separate origins.** In Lab 4, each remote had its own port. Here, the shell and the three remotes are all served from `https://localhost:8443` (`/products/`, `/cart/`, `/account/`). With separate origins, a browser opens one connection per origin, so the connection setup costs differ from this lab.
- Everything runs on one machine over loopback, through WSL's mirrored network. Latency and loss come only from netem, not from a real network.
- Chromium is the headless shell, not the full Chrome browser.
- `--ignore-certificate-errors-spki-list` is used in both modes, so certificate trust is handled the same way in both.
