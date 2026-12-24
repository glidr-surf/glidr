# Glidr

Community-owned surfboard opinions. Shapers say every board "paddles like a log and turns like a shortie"; Glidr is where surfers say what boards actually ride like.

- `apps/iphone`: the iPhone app, plain SwiftUI with no dependencies.
- `apps/mobile`: glidr.surf, built with Expo for the web.
- `packages/data`: types, queries, our own Supabase client, migrations and the simulation. Every read and write goes through here.
- `packages/data/catalogue`: the shapers' boards and where each photo came from. `pnpm --filter @glidr/data photos <folder>` uploads finished cutouts to `SB_URL` with `SB_SERVICE_KEY`; surfers' own photos are never touched. `pnpm --filter @glidr/data videos` does the same for the YouTube reviews in `videos.json`: only exact models, and only videos that may play on other sites.
- `scripts`: `ship.sh` releases, `hunt.sh` looks for bugs around the clock on `dev`.

## Work

```
pnpm dev                                     # website, app and a seeded backend; sign-in code is 123456
pnpm verify                                  # types, simulation and app journeys in under a minute
pnpm --filter @glidr/iphone journeys         # the iPhone app in the simulator, about six minutes
pnpm ship                                    # verify, rehearse on staging, push main, update production, publish glidr.surf
SEED=42 pnpm --filter @glidr/data sim        # replay one failure exactly
SEEDS=1000 pnpm --filter @glidr/data sim     # hunt wider
```

There are no pull requests and no CI. Work in your own worktree, commit, then `pnpm ship`. Every step is safe to repeat, so if it stops, fix the cause and run it again. No Docker, accounts or secrets are needed until you ship; shipping needs `supabase login`.

App releases: `pnpm ship` first, because the app may need the new migration. Then `pnpm --filter @glidr/iphone journeys` and `pnpm --filter @glidr/iphone release`, which builds on EAS and hands the result to TestFlight. EAS holds the signing certificates and counts the build number. Debug builds use staging, release builds use production; to use another backend, launch a debug build with `-GlidrBackend <url> -GlidrKey <key>`.

## Simulation

`packages/data/sim` sends random surfers through the real queries, PostgREST, Postgres, migrations, row-level security and storage policies. It drops requests and replies, then checks that surfers see what the model says and that trying again finishes the job once. `session.sim.ts` does the same for sign-in, token refresh and sign-out in every order. The app journeys in `apps/mobile/e2e` run on the same backend.

- Changing a query, migration or policy? Add the action to `glidr.sim.ts` and its effect to `model.ts`, then break the rule on purpose and watch the simulation catch it.
- Found a bug? Make the simulation find it before you fix it.
- An open issue titled "The bug hunt found a failure" has the seed that replays it.
- `staging.rehearsal.ts` runs one surfer's life against real Supabase each time you ship.

## Rules

- No unit tests, and no mocks of our own code. Use the simulation for data and the journeys for screens.
- No code comments. Use a better name or a type. Delete the ones you find in files you touch.
- No plan, spec or design documents in the repo.
- Every write must be safe to repeat: one request where possible, keyed on what makes the thing unique.
- Screens hold one discriminated union, not a handful of booleans. If two values can contradict each other, they are one state.
- Before adding a dependency, write the few lines you need. We replaced supabase-js that way.
- Never edit a migration that has shipped. Add a new one that older app builds can live with.
- No emoji in the app. Phosphor icons only.

## Traps

- `seed.sql` truncates every table. Production holds real opinions: never seed it.
- Older app builds still write to `user_identities` when someone signs up. Keep the table until those builds have expired.
- When deleting an account, remove photo files before the login. Afterwards nobody has permission to.
- Rating a board again edits your existing opinion. If that lookup fails, never open a blank form: posting it would wipe the old one. A guest's draft is merged into what they said before.
- Expo caches the backend address in builds. `ship.sh` builds with `--clear` for that reason.
- In a journey, wait on what the screen shows. Polling the database starves the event loop and stalls uploads.

## iPhone app

- New files in `ios/Glidr/` join the target by themselves.
- `API/Backend.swift` owns the session and every request. `API/Glidr.swift` has one function per thing a surfer can do.
- Use what iOS already has: `NavigationStack`, `TabView`, `.searchable`, sheets, `PhotosPicker`, `ShareLink`, SF Symbols.
- Swift leaves `nil` out of JSON, and the database refuses a call with a missing argument. Mark those `@SentAsNull`.
- The simulator can't run Apple's cutout model. Check photos on a real iPhone.

## Design

Two things carry it: board photos cut out and stood on a rack, and one loud poster per page in red, blue or yellow. Everything else is calm paper with thin lines.

- The highlighted tab is always the page you're on. Never colour an action as if it were selected.
- `src/theme.ts` holds colours and fonts. Bebas Neue for names and numbers, DM Sans for everything you read. Nothing below 14px except the bar and chart labels.
- `useLayout()` says whether there is room for the laptop layout and how much space the bar needs. Never hardcode insets.
- Every tap target is at least 44pt. No emoji: icons come from Phosphor and live in `src/ui/Icon.tsx`.
- Rating, comparing, signing in and settings are steps of one sheet (`src/sheet`). Ask for the sign-in last, then carry on with what the surfer tapped: use `asMember`.
- A board without a photo is drawn from its dimensions. The first surfer's photo colours it in. Shaper photos keep their credit.
- Both apps lift the board out of a photo: Apple's Vision on iPhone (`API/Cutout.swift`), U²-Net in the browser (`src/lib/cutout.ts`). Keep their shape checks the same.
- After a write call `refreshScreens()`, and every open screen reloads.
- Pages come from the database in one request: `board_page`, `compare_page`, `surfer_page`, `find_boards`. Ranking, matching and winners are decided there so every client agrees; clients only choose words and layout.
- Check both a phone and a laptop width before shipping.
