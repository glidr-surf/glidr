# Glidr

Community-owned surfboard opinions. Shapers say every board "paddles like a log and turns like a shortie"; Glidr is where surfers say what boards actually ride like.

- `apps/iphone`: the iPhone app, plain SwiftUI with no dependencies.
- `apps/mobile`: glidr.surf, built with Expo for the web.
- `packages/data`: types, queries, our own Supabase client, migrations and the simulation. Every read and write goes through here.
- `packages/data/catalogue`: the shapers' boards and where each photo came from. `pnpm --filter @glidr/data photos <folder>` uploads finished cutouts (`<board>.webp`, `<board>.bottom.webp`, `<board>.side.webp`) to `SB_URL` with `SB_SERVICE_KEY`; surfers' own photos are never touched. `pnpm --filter @glidr/data videos` does the same for the YouTube reviews in `videos.json`: only exact models, and only videos that may play on other sites. `pnpm --filter @glidr/data fins <folder>` does it for `fins.json`, with cutouts in `<maker>/<name>.webp`.
- `scripts`: `ship.sh` releases, `hunt.sh` looks for bugs around the clock on `dev`.

## Work

```
pnpm dev                                     # website, app and a seeded backend; sign-in code is 123456
pnpm verify                                  # types, design, simulation and app journeys in under a minute
pnpm design                                  # brings the iPhone's colours, sizes and icons in line with the website's
pnpm --filter @glidr/iphone journeys         # the iPhone app in the simulator, about eight minutes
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
- No emoji in the apps, and no icons from outside `icons.ts`.

## Traps

- `seed.sql` truncates every table. Production holds real opinions: never seed it.
- Older app builds still write to `user_identities` when someone signs up. Keep the table until those builds have expired.
- When deleting an account, remove photo files before the login. Afterwards nobody has permission to.
- Rating a board again edits your existing opinion. If that lookup fails, never open a blank form: posting it would wipe the old one. A guest's draft is merged into what they said before.
- Expo caches the backend address in builds. `ship.sh` builds with `--clear` for that reason.
- glidr.surf runs behind `public/sw.js`: returning visitors get the version they already have and the new one on their next visit. The development server doesn't use it.
- Guests' reads carry the public key in the address, not in a header, because a header costs an extra round trip per request.
- In a journey, wait on what the screen shows. Polling the database starves the event loop and stalls uploads.

## iPhone app

- New files in `ios/Glidr/` join the target by themselves.
- `API/Backend.swift` owns the session and every request. `API/Glidr.swift` has one function per thing a surfer can do.
- Use what iOS already has: `NavigationStack`, `TabView`, `.searchable`, sheets, `PhotosPicker`, `ShareLink`.
- `Design/Tokens.swift` and `Assets.xcassets/Icons` are generated. Never edit them: change `theme.ts` or `icons.ts` and run `pnpm design`.
- Swift leaves `nil` out of JSON, and the database refuses a call with a missing argument. Mark those `@SentAsNull`.
- The simulator can't run Apple's cutout model. Check photos on a real iPhone.

## Design

Light, quiet and precise, in lagoon teal, so the boards do the talking. Four things carry the character: board photos cut out and stood on their tail, loud posters in red, blue or yellow, big condensed capitals, and `brand` teal on everything you tap. Check changes against Instagram and Revolut, not against other surf sites.

- The highlighted tab is always the page you're on. Never colour an action as if it were selected.
- One system, two apps. `apps/mobile/src/theme.ts` and `src/ui/icons.ts` are the source. `pnpm design` turns them into the iPhone's `Tokens.swift` and icon assets, and `pnpm verify` fails when the apps drift apart or a screen uses a value outside the system. Need a new size or icon? Add it there, so both apps get it.
- Bebas Neue only for page titles, board names on posters and rating numbers, in `s`, `m`, `l` and `xl`. DM Sans for everything else: `body` to read, `small` beside it, `tiny` for the bar and credits, `title` over a section, semibold for names and buttons. A word never breaks: `Display` shrinks to its longest word.
- Gaps are 2, 4, 8, 12, 16, 20, 24, 32, 48 or 64. Pages have 20 at the sides.
- One surface: `well`, a pale sea-glass, on white, never a border, never a shadow. Fields and thumbnails have 12, cards and tiles 20, posters and sheets 28, and anything you tap is a capsule. Shadows are for what floats: the bar and menus. Hairlines only between rows of one list.
- No underlined links. A text action is semibold; add an arrow when it leads somewhere.
- Buttons: `brand` for the one main action, `well` for the rest, red only to delete. Selected chips, filters and sliders are `brand` with white text; the page you're on is `brand` on `brandSoft`. Ink is for words, never for controls.
- Red is for what you picked: stars and votes. Yellow marks your size. Charts on a board page use the board's poster colour. As a poster colour, the board's photo decides.
- Icons are Phosphor's regular line, and solid only when on, picked or earned. Boards is ours, drawn to match: one board at 45 degrees with its stringer. Sizes: `xs` beside small text, `s` in rows, `m` in buttons and bars, `l` for badges and stars you tap, `xl` for the rating itself.
- `pnpm brand:gen` draws the iPhone app icon, favicon and social cards from `theme.ts`. Run it after changing `brand`, `well` or `ink`.
- Same names in both apps: `Heading` over a section, `Headline` on a page, `Section`, `Card`, `Tiles`, `Carousel`, `OpinionCard`, `Stars`, `Pick`, `Switch`, `Field`.
- The tab bar is Apple's own on the iPhone. The website's bar copies it.
- `useLayout()` says whether there is room for the laptop layout and how much space the bar needs. Never hardcode insets.
- Every tap target is at least 44pt.
- Rating, comparing, signing in and settings are steps of one sheet (`src/sheet`). Ask for the sign-in last, then carry on with what the surfer tapped: use `asMember`.
- Bottoms and rockers lie flat under the poster, deck up, turned to face the same way. Never mirror a photo: the logos would read backwards.
- A board without a photo is drawn from its dimensions. The first surfer's photo colours it in. Shaper photos keep their credit.
- Both apps lift the board out of a photo: Apple's Vision on iPhone (`API/Cutout.swift`), U²-Net in the browser (`src/lib/cutout.ts`). Keep their shape checks the same.
- A quiver has three parts: boards you have, past ones you sold or only tried, and your wishlist, which only you can see. `opinions.owned` says which; a wish goes away by itself once you have the board.
- Nothing rated yet? Say "No ratings yet", nothing else.
- After a write that changes a board or fin call `refreshEverything()` on the website, `refreshScreens()` for votes and follows, and `app.refresh()` on the iPhone. Every open screen reloads.
- Nobody waits for what the device already knows. Every release publishes the whole catalogue as `glidr.surf/shelf.json`. The apps read that file, then ask `shelf()` with its version: the database answers with ratings only, and sends the whole list (2 MB, too much for the free server under load) only when a listing changed since the release. `shelf_lists` is rebuilt by triggers when an approved listing or its shaper photo changes. Both apps keep the lists, and lists, search, sorting, filters and posters come from it. Pages show their last answer and refresh behind it. A new screen starts from the catalogue and asks for the rest.
- Exact search, sorting and size filters exist three times: `find_boards`, `packages/data/src/catalogue.ts` and the iPhone's `API/Shelf.swift`. Change them together; the simulation compares the first two. Typos are only forgiven by the database, when the device finds nothing.
- A size filter fits one stock size, not a mix of several, and snaps to sixteenths because shapers round (2.63 for 2 5/8).
- An opinion on a board names one favourite set of fins, saved as its `fin` tag. A board's favourites are the sets most of its surfers named. Stars for the fins themselves live in `fin_opinions`.
- Pages come from the database in one request: `home_page`, `board_page`, `fin_page`, `compare_page`, `surfer_page`, `find_boards`, `find_fins`. Ranking, matching and winners are decided there so every client agrees; clients only choose words and layout.
- Every release writes real HTML for each page (`scripts/start.mts`): search engines, AI assistants and first-time visitors get it before the script runs, and `takeOver()` removes it once the app has drawn the same page. Change a poster or list in the app? Change it there too. It holds catalogue facts and average ratings only, never surfers' words, names or photos, because those must vanish the moment they're deleted.
- Check both a phone and a laptop width before shipping.
