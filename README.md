<img src="assets/art/mascot.svg" alt="A panicked pint on the run" align="right" width="195">

# Hold My Beer

**The world can end. Just don’t spill the beer.**

Keep your drink upright from happy hour to the heat death of the universe. Bat away a flying pretzel, fix the time machine with your free hand and leave the bar with as much liquid as possible. Every mode can be played alcohol-free. All drinks and props are virtual. Never hold a real drink while wearing a headset.

This open-source game uses [Blood](https://blood-lang.org) and [Blood XR](https://github.com/nearbycoder/blood-xr). The same fixed-step game runs in the browser through WebAssembly and in the headless test harness. The browser handles device input, rendering, persistent storage and media.

## Build the game

Use Node 22.15 or newer. On Linux or Apple Silicon macOS install a C toolchain, Clang, LLD, curl and Bash. On Windows use WSL 2 with those packages and run the installer in WSL. The Node scripts can run on Windows.

```sh
sh tools/install-blood.sh
npm ci
npm run check
npm run test:blood
npm run build
node tools/balance.mjs guard
```

The compiler version is pinned in `workspace.blood`. The installer verifies both downloads, and Blood checks the package lock. The local build writes to `dist/`. Use `npm start` for a loopback origin. WebXR requires HTTPS outside localhost.

## Source

- [game](game) contains the 120 Hz simulation, scenes, gestures, objectives, replay and visual effects.
- [engine](engine) and [host](host) contain Blood XR and its browser integration.
- [site](site) contains the catalog, campaign, WebAssembly bridge and browser interface.
- [tools](tools) contains build, capture and playtest tooling.

See [LICENSE](LICENSE) and [NOTICE](NOTICE) for reuse and third-party licenses.
