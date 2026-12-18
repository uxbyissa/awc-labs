#!/usr/bin/env bash
# Start (or restart) Caddy for Lab 1 in the background, from the repository root.
#
# QUIC_GO_DISABLE_GSO=true: by default quic-go (Caddy's HTTP/3 stack) batches several
# QUIC packets into one UDP GSO send. netem sees such a batch as ONE packet, so it would
# drop or delay a whole batch at once. With GSO off, every QUIC packet is its own datagram,
# the same as TCP after run-matrix.sh turns TSO/GSO off on lo.
cd "$(dirname "$0")/../.." || exit 1
pkill -f "caddy run --config lab1/server/Caddyfile" 2>/dev/null && sleep 1
QUIC_GO_DISABLE_GSO=true nohup caddy run --config lab1/server/Caddyfile > /tmp/caddy-lab1.log 2>&1 &
sleep 3
pid=$(pgrep -f "caddy run --config lab1/server/Caddyfile" | head -1)
echo "caddy pid ${pid:-NOT RUNNING}"
ss -tulpn 2>/dev/null | grep -E ':844[34]\b'
