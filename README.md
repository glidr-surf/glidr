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

Found a security problem? Email dominik.harz@gmail.com rather than opening an issue.

Photos are cut out in the browser with [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0) and on iPhone with Apple's Vision.

## License

[MIT](./LICENSE) © Dominik Harz
