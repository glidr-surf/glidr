#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/ios"

SIMULATOR="${SIMULATOR:-iPhone 17}"

pnpm --filter @glidr/data build >/dev/null
log="$(mktemp)"
export PORT="${PORT:-54321}"
export TEST_RUNNER_GLIDR_PORT="$PORT"
node ../../../packages/data/sim/serve.ts >"$log" &
backend=$!
trap 'kill $backend 2>/dev/null; rm -f "$log"' EXIT
until grep -q anonKey "$log"; do
  kill -0 $backend 2>/dev/null || { cat "$log" >&2; exit 1; }
  sleep 1
done

xcodebuild test -project Glidr.xcodeproj -scheme Glidr -destination "platform=iOS Simulator,name=$SIMULATOR" -quiet "$@"
