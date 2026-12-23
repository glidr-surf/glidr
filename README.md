<p align="center">
  <img src="apps/web/public/social-card.png" alt="Glidr — community-owned surfboard ratings" width="640">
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

The website is at http://localhost:5173 and the app opens in Expo Go. Both use a local backend with placeholder boards. Sign in with any email and the code `123456`.

## Change it

```
pnpm verify
```

It checks the types, simulates surfers on bad connections and walks through the app. Green or it's not done.

[AGENTS.md](./AGENTS.md) has the layout, the house rules and the traps, for humans too.

Found a security problem? Email dominik.harz@gmail.com rather than opening an issue.

## License

[MIT](./LICENSE) © Dominik Harz
