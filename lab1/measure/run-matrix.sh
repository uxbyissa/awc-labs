#!/usr/bin/env bash
# Lab 1 measurement matrix: 4 networks x 2 sites x 2 modes x RUNS cold loads (default 20).
# Run as your normal user from the repository root (NOT "sudo bash ..."). It asks for the sudo
# password once, at the start, for tc, ip and ethtool. Caddy must be running with
# lab1/server/start-caddy.sh.
#
#   bash lab1/measure/run-matrix.sh
#
# Networks: tc netem on lo. Delay and rate apply to each packet leaving lo, and every packet
# leaves lo once. So "delay 50ms" means about 100 ms RTT, and "rate 1600kbit" is shared by
# both directions.
#   normal  no qdisc
#   slow    delay 50ms rate 1600kbit
#   lossy   delay 50ms loss 2%
#   lossy5  delay 50ms loss 5%
#
# Realistic packets on lo while the matrix runs (put back on exit):
# - MTU 1500 instead of 65536;
# - TSO, GSO, GRO and UDP GSO off, so netem drops or delays single ~1.5 KB packets and not
#   64 KB batches. This matters equally for TCP (h2) and QUIC (h3).
# On exit (normal end, error or Ctrl-C) the qdisc is removed and lo is put back.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
RUNS=${RUNS:-20}
CSV=lab1/results/lab1.csv
SUMMARY=lab1/results/lab1-summary.md
LOG=lab1/results/lab1-run.log
NETS=(normal slow lossy lossy5)
declare -A NETEM=([normal]="" [slow]="delay 50ms rate 1600kbit" [lossy]="delay 50ms loss 2%" [lossy5]="delay 50ms loss 5%")

pid=$(pgrep -f "caddy run --config lab1/server/Caddyfile" | head -1)
[ -n "$pid" ] || { echo "Caddy is not running: bash lab1/server/start-caddy.sh"; exit 1; }
tr '\0' '\n' < "/proc/$pid/environ" | grep -qx 'QUIC_GO_DISABLE_GSO=true' \
  || { echo "Caddy must run with QUIC_GO_DISABLE_GSO=true: bash lab1/server/start-caddy.sh"; exit 1; }

sudo -v || exit 1
( while sleep 50; do kill -0 $$ 2>/dev/null || exit 0; sudo -n true || exit 0; done ) &
KEEPALIVE=$!

exec > >(tee -a "$LOG") 2>&1

cleanup() {
  echo "== cleanup"
  sudo -n tc qdisc del dev lo root 2>/dev/null
  sudo -n ip link set dev lo mtu 65536
  sudo -n ethtool -K lo tso on gso on gro on tx-udp-segmentation on 2>/dev/null
  kill "$KEEPALIVE" 2>/dev/null
  echo "tc qdisc show dev lo:"; tc qdisc show dev lo
  ip link show lo | head -1
}
trap cleanup EXIT
trap 'echo "interrupted"; exit 130' INT TERM

echo "== Lab 1 matrix $(date -Is), RUNS=$RUNS, caddy pid $pid"
sudo ip link set dev lo mtu 1500 || exit 1
sudo ethtool -K lo tso off gso off gro off tx-udp-segmentation off || exit 1
ethtool -k lo | grep -E '^(tcp-segmentation-offload|generic-segmentation-offload|generic-receive-offload|tx-udp-segmentation):'

[ -f "$CSV" ] && mv "$CSV" "$CSV.$(date +%Y%m%d-%H%M%S).bak"
start=$(date +%s)
for net in "${NETS[@]}"; do
  sudo tc qdisc del dev lo root 2>/dev/null
  if [ -n "${NETEM[$net]}" ]; then
    sudo tc qdisc add dev lo root netem ${NETEM[$net]} || exit 1
  fi
  echo; echo "== block $net ($(date -Is)): tc qdisc show dev lo"
  tc qdisc show dev lo
  command -v ping >/dev/null && ping -c 5 -i 0.2 -q 127.0.0.1 | tail -2
  b0=$(date +%s)
  node lab1/measure/measure.mjs --network "$net" --runs "$RUNS" --csv "$CSV" || echo "!! measure.mjs exited with $?"
  echo "== block $net took $(( $(date +%s) - b0 )) s"
done
sudo tc qdisc del dev lo root 2>/dev/null
node lab1/measure/summarize.mjs "$CSV" "$SUMMARY"
echo "== total run time $(( $(date +%s) - start )) s"
