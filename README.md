<p align="center">
  <img src="apps/mobile/public/social-card.png" alt="Glidr — community-owned surfboard ratings" width="640">
</p>

<p align="center">
  <a href="https://glidr.surf"><img alt="Live" src="https://img.shields.io/badge/live-glidr.surf-E8432A"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

# Glidr

Surfboard opinions from kooks and corelords. Every board "paddles like a dream and turns on a dime", according to the shaper. Glidr is where surfers share how boards **actually** ride, so you can find your next magic board without the marketing froth.

Community-owned. Open source. **It's the board, silly.**

## Run it

You need Node.js 22.18 or newer and pnpm (`npm install --global pnpm`). Nothing else: no accounts, keys or Docker.

```
pnpm install
pnpm dev
```

Press `w` for the website. It uses a local backend with placeholder boards. Sign in with any email and the code `123456`.

The iPhone app is `apps/iphone/ios/Glidr.xcodeproj`. Open it in Xcode 26 or newer and press run; it uses our staging backend.

## Change it

```
pnpm verify
```

It checks the types, simulates surfers on bad connections and walks through the app. Green or it's not done.

[AGENTS.md](./AGENTS.md) has the layout, the house rules and the traps, for humans too.

Found a security problem? Email [contact@glidr.surf](mailto:contact@glidr.surf?subject=Security) rather than opening an issue.

The operator runs `pnpm review` with a signed-in Supabase CLI to see reports and private suggestions. Check the listing independently before `pnpm review approve board ID`. Use `reject` for invalid suggestions, `hide` or `restore` for opinions, `suspend` or `reinstate` for surfers and `dismiss` to clear a report. Use the kind and ID in the queue. Prefix with `STAGING=1` to practise on staging.

Photos are cut out in the browser with [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0) and on iPhone with Apple's Vision.

## License

The code is [MIT](./LICENSE) © Dominik Harz. Fork it, run your own service and keep the licence notice.

[Download the catalogue](https://glidr.surf/data). Glidr releases its rights in the factual catalogue and anonymous statistics in that download under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Photos, opinions, branding and third-party rights are not included. Authors keep their work.

[Terms](https://glidr.surf/terms) · [Privacy](https://glidr.surf/privacy) · [Community rules and reports](https://glidr.surf/community)
