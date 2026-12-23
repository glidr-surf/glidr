#!/usr/bin/env bash
set -euo pipefail

REPO=glidr-surf/glidr
HOME_DIR="$HOME/.cache/glidr-hunt"
SRC="$HOME_DIR/src"
PNPM=(npx --yes pnpm@10.11.0)

mkdir -p "$HOME_DIR"
[[ -d "$SRC/.git" ]] || git clone --quiet "git@github.com:$REPO.git" "$SRC"
cd "$SRC"
git fetch --quiet origin main
git reset --quiet --hard origin/main
"${PNPM[@]}" install --frozen-lockfile --silent
"${PNPM[@]}" --filter @glidr/data build >/dev/null

from="$(shuf -i 1000-2000000000 -n 1)"
log="$HOME_DIR/last.log"
if FROM="$from" SEEDS="${SEEDS:-300}" "${PNPM[@]}" --filter @glidr/data sim >"$log" 2>&1; then
  echo "Clean: ${SEEDS:-300} new worlds from seed $from on $(git rev-parse --short HEAD)"
  exit 0
fi

seed="$(grep -m1 -oE 'SEED=[0-9]+' "$log" || true)"
title="The bug hunt found a failure"
if [[ -n "$(gh issue list --repo "$REPO" --state open --search "in:title \"$title\"" --json number --jq '.[].number')" ]]; then
  echo "Failed at ${seed:-startup}; an open issue already covers the hunt"
  exit 1
fi
{
  echo "Commit $(git rev-parse --short HEAD). Replay it with:"
  echo
  echo "    ${seed:-FROM=$from SEEDS=${SEEDS:-300}} pnpm --filter @glidr/data sim"
  echo
  echo '```'
  sed 's/\x1b\[[0-9;]*m//g' "$log" | grep -m1 -A80 -E 'AssertionError|Error:' | head -c 6000
  echo '```'
} | gh issue create --repo "$REPO" --title "$title" --body-file -
exit 1
