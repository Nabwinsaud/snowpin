#!/bin/bash
# Snowpin for Raycast: one-command install (until it is live in the Raycast Store).
# Usage:  bash <(curl -fsSL https://raw.githubusercontent.com/Nabwinsaud/snowpin/main/install.sh)
set -e

say() { printf "\033[1;36m❄ %s\033[0m\n" "$1"; }
fail() { printf "\033[1;31m✗ %s\033[0m\n" "$1"; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "Snowpin for Raycast needs macOS."
[ -d "/Applications/Raycast.app" ] || fail "Install Raycast first: https://raycast.com"
command -v node >/dev/null || fail "Install Node.js first: https://nodejs.org (the LTS version)"
command -v git >/dev/null || fail "Install git first: run  xcode-select --install"

# Use this repo if the script is run from inside it, otherwise keep a copy in ~/.snowpin
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd || true)"
if [ -n "$HERE" ] && [ -f "$HERE/raycast/package.json" ]; then
  DIR="$HERE"
else
  DIR="$HOME/.snowpin"
  if [ -d "$DIR/.git" ]; then say "Updating Snowpin…"; git -C "$DIR" pull -q
  else say "Downloading Snowpin…"; git clone -q --depth 1 https://github.com/Nabwinsaud/snowpin.git "$DIR"; fi
fi
cd "$DIR/raycast"

say "Installing (about a minute)…"
npm install --silent --no-fund --no-audit >/dev/null

open -a Raycast
say "Adding Snowpin to Raycast…"
LOG="$(mktemp)"
npx ray develop >"$LOG" 2>&1 &
PID=$!
for _ in $(seq 1 120); do
  if grep -q "built extension successfully" "$LOG"; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then cat "$LOG"; fail "Install failed (see above)."; fi
  sleep 1
done
grep -q "built extension successfully" "$LOG" || { kill "$PID" 2>/dev/null; cat "$LOG"; fail "Install timed out."; }
sleep 3
kill "$PID" 2>/dev/null || true # Snowpin stays installed in Raycast after this
rm -f "$LOG"

open "raycast://extensions/nabwinsaud/snowpin/menu-bar" 2>/dev/null || true
say "Done! Click the ❄ countdown in your menu bar to turn on snow, lights and Santa."
