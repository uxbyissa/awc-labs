#!/usr/bin/env bash
# Lab 1: builds the two static sites from Lab 4 (github.com/uxbyissa/lab4-micro-frontends)
# into lab1/sites/. Lab 4 itself is not modified: a throw-away clone in ~/build is used.
#   sites/mono                      = Lab 4 monolith build
#   sites/mfe                       = Lab 4 shell build, with ONE change in the build copy:
#                                     src/app/remotes.ts points to the same origin
#                                     (https://localhost:8443/<page>/remoteEntry.js)
#   sites/mfe/products|cart|account = the three remote builds (Module Federation publicPath
#                                     is "auto", so their chunks load from the same folder)
# Usage: bash lab1/scripts/build-sites.sh
set -euo pipefail
LAB4_REPO=https://github.com/uxbyissa/lab4-micro-frontends
LAB4_COMMIT=c1d58ab   # Lab 4 main as published
LAB1="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$HOME/build/lab4-micro-frontends"

if [ ! -d "$SRC/.git" ]; then git clone "$LAB4_REPO" "$SRC"; fi
git -C "$SRC" fetch -q origin
git -C "$SRC" checkout -q --force "$LAB4_COMMIT"
git -C "$SRC" clean -q -fdx -e node_modules

cat > "$SRC/mfe/shell/src/app/remotes.ts" <<'EOF'
// Lab 1 build copy only: all remotes on the same origin as the shell (see lab1/README.md).
export const REMOTES = {
  products: 'https://localhost:8443/products/remoteEntry.js',
  cart: 'https://localhost:8443/cart/remoteEntry.js',
  account: 'https://localhost:8443/account/remoteEntry.js',
} as const;
EOF

cd "$SRC"
[ -d node_modules ] || npm ci --no-audit --no-fund
for app in mfe-products mfe-cart mfe-account shell monolith; do
  echo "=== build $app (clean, CI=1)"
  CI=1 npm run build -w "$app" > "/tmp/lab1-build-$app.log" 2>&1 || { tail -30 "/tmp/lab1-build-$app.log"; exit 1; }
  grep -E "Initial total|Build at" "/tmp/lab1-build-$app.log" || true
done

rm -rf "$LAB1/sites/mfe" "$LAB1/sites/mono"
mkdir -p "$LAB1/sites"
cp -r "$SRC/mfe/shell/dist/shell" "$LAB1/sites/mfe"
for p in products cart account; do cp -r "$SRC/mfe/mfe-$p/dist/mfe-$p" "$LAB1/sites/mfe/$p"; done
cp -r "$SRC/monolith/dist/monolith" "$LAB1/sites/mono"
echo "Lab 4 commit: $(git -C "$SRC" rev-parse --short HEAD)" > "$LAB1/sites/BUILD-INFO.txt"
echo "built: $(date -u +%FT%TZ), node $(node -v)" >> "$LAB1/sites/BUILD-INFO.txt"
grep -o 'https://localhost:8443/[a-z]*/remoteEntry.js' "$LAB1"/sites/mfe/*.js | sort -u
find "$LAB1/sites" -maxdepth 2 | sort
