#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

STAGING=rkndwincilhkdryqanyr
PRODUCTION=htnmwqaedizexicqvnos
SUPABASE=(--workdir packages/data)

step() { printf '\n== %s\n' "$1"; }
stop() { echo "Not shipped: $1" >&2; exit 1; }

service_key() {
  supabase projects api-keys --project-ref "$1" --output json 2>/dev/null | jq -er '[.[] | select(.name == "service_role")][0].api_key'
}

pending() {
  supabase db push "${SUPABASE[@]}" --remote="$1" --dry-run 2>/dev/null | grep '"dryRun"' | jq -r '.migrations[]'
}

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

[[ -z "$(git status --porcelain)" ]] || stop "commit your changes first"

step "Rebasing on main"
git fetch --quiet origin main
git rebase --quiet origin/main

step "Verifying"
pnpm install --frozen-lockfile --silent
pnpm verify

step "Rehearsing on staging"
for migration in $(pending "$PRODUCTION"); do
  if grep -qiE '\b(truncate|drop (table|column|schema)|delete from)\b' "packages/data/supabase/migrations/$migration" && [[ "${DESTROYS_DATA:-}" != "$migration" ]]; then
    stop "$migration deletes production data. If that is intended: DESTROYS_DATA=$migration pnpm ship"
  fi
done
supabase db push "${SUPABASE[@]}" --remote="$STAGING" --yes >/dev/null
STAGING_URL="https://$STAGING.supabase.co" STAGING_KEY="$(jq -er .build.preview.env.EXPO_PUBLIC_SUPABASE_ANON_KEY apps/mobile/eas.json)" STAGING_SERVICE_KEY="$(service_key "$STAGING")" \
  pnpm --filter @glidr/data rehearse

step "Pushing to main"
git push --quiet origin HEAD:main || stop "someone else shipped first. Run pnpm ship again"

step "Updating production"
supabase db push "${SUPABASE[@]}" --remote="$PRODUCTION" --yes >/dev/null
live="$work/live"
mkdir -p "$live/supabase"
cp packages/data/supabase/config.toml "$live/supabase"
supabase functions download waitlist-signup --remote="$PRODUCTION" --workdir "$live" >/dev/null 2>&1 || true
if ! diff -rq "$live/supabase/functions/waitlist-signup" packages/data/supabase/functions/waitlist-signup >/dev/null 2>&1; then
  supabase functions deploy waitlist-signup --remote="$PRODUCTION" "${SUPABASE[@]}" --yes >/dev/null
fi

step "Publishing glidr.surf"
pnpm --filter @glidr/web build
site="$work/site"
mkdir "$site"
cp -R apps/web/dist/. "$site"
touch "$site/.nojekyll"
git -C "$site" init --quiet --initial-branch site
git -C "$site" add --all
git -C "$site" commit --quiet --message "Publish $(git rev-parse --short HEAD)"
git -C "$site" push --quiet --force "$(git remote get-url origin)" site

asset="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html)"
for _ in $(seq 60); do
  curl -fsS "https://glidr.surf/?$(date +%s)" | grep -q "$asset" && { echo "Live: https://glidr.surf"; exit 0; }
  sleep 5
done
stop "main and production are updated, but glidr.surf still serves the old site"
