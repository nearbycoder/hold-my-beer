<img src="assets/art/mascot.svg" alt="A panicked pint on the run" align="right" width="195">

# Hold My Beer

**The world can end. Just don’t spill the beer.**

### [Play now in your browser](https://nearbycoder.github.io/hold-my-beer/)

You have one job. Keep the drink in the glass while pretzels, volcanoes, zombies and the heat death of the universe try to take it off you.

It is made for VR first. Reach out and take the glass. Swat, catch and throw with your other hand, grab the brass rail when the floor shakes, and hand the glass to a robot you shouldn’t trust. Between rounds you stand in a pub you can walk around, with a jukebox to slap and balls to throw. There are no floating menus: everything you choose is a thing you push or pick up. Buddy, the robot, shows you how on your first visit.

- **Beer that behaves like beer.** It sloshes two ways, foams, clings to the glass and pours over the low side. A spill is always your fault
- **A house rule at every stop.** Each one moves the drink in its own way, and some give orders: duck, lift, freeze, or swap hands before it burns
- **An audience.** The crowd gasps, winces and cheers, and Buddy has notes. Lose the glass and a fresh one is one press away
- **The house band.** The jukebox plays *Loose Tap Swing* and three synth tunes. Set the music, barkeep and effects separately in Settings. Captions work with sound off
- **52 places to spill a drink**, from a crowded pub to the end of the universe, in four chapters
- **13 modes**, including Endless Chaos, Perfect Pint, Double Fisting, co-op, pass-the-device party games, a no-pressure sandbox and a Daily Spill shared by everyone
- **24 drinks and 24 vessels** that slosh differently. A flute is not a bucket
- **Hands on.** Controllers or bare hands, seated or standing, with height and reach you set by pulling the bar to you and stretching your arms
- **Walk anywhere.** Stick, teleport or arm swing through every venue, with snap or smooth turning and an adjustable comfort tunnel
- **Also on a phone or desktop.** Tabletop MR in WebXR browsers, touch, mouse, keyboard or gamepad everywhere else
- **Slow-motion replays** you can save as a clip
- **Alcohol-free in every mode.** One switch in Settings. Getting drunk is never a mechanic

All drinks and props are virtual. Never hold a real drink while wearing a headset.

![Swatting trouble out of the air on a pirate ship, pint in hand](assets/art/cover.jpg)

| | |
|---|---|
| ![A pint tips in front of a furious mechanical bull](assets/stills/feel.webp) | ![A striped pole to duck at a joust](assets/stills/rules.webp) |

## Controls in ten seconds

| | Tilt | Free hand |
|---|---|---|
| Headset | Your wrist | Swat, grab, throw, squeeze the rail. Left stick walks, right stick turns |
| Desktop | Drag, or the arrow keys | <kbd>Space</kbd> guard, <kbd>Shift</kbd> rail, <kbd>E</kbd> action |
| Phone | Drag, or tilt the phone | On-screen buttons |

The full guide is under **How to play** in the game.

## Build it

The game is written in [Blood](https://blood-lang.org) and runs on [Blood XR](https://github.com/nearbycoder/blood-xr). You need Node 22.13 or newer, Bash, curl, Clang and LLD 19 or newer. On Windows, install the compiler and Clang inside WSL 2. The Node scripts run on either side.

```sh
sh tools/install-blood.sh   # the pinned compiler, checked against its hash
npm ci
npm run build               # writes dist/
npm start                   # serves it on localhost
```

WebXR needs HTTPS everywhere except localhost.

## Test it

```sh
npm test               # Blood tests, build, then rules, content and simulation tests
npm run test:browser   # plays the built game in Chrome, and by hand in an emulated Quest 3
npm run profile        # draws, triangles and simulation cost of all 52 sets
node tools/film.mjs trailer # renders the trailer from real rounds. Also: spill, cards, scenes, art
node tools/players.mjs # win rates of clumsy, regular and skilled bots (add 0 to 3 for one chapter)
```

Every push to `main` runs the tests and then publishes the tested build to GitHub Pages through the `gh-pages` branch.

## Find your way around

| Folder | What’s in it |
|---|---|
| [`game`](game) | The simulation, 52 sets, gestures, objectives and replays, in Blood |
| [`site`](site) | The catalog, campaign, menus and the bridge to WebAssembly |
| [`engine`](engine), [`host`](host) | Blood XR and its browser host |
| [`tools`](tools) | Build, test, balance and film |
| [`server`](server) | An optional shared board for the Daily Spill |

- [Architecture](docs/ARCHITECTURE.md): how a wrist movement becomes a puddle
- [Adding content](docs/CONTENT.md): drinks, vessels, stops, events, modifiers, jobs, characters and achievements
- [Headsets](docs/HEADSETS.md): what has been tested, what hasn’t, and the route to native apps
- [Performance and balance](docs/PERFORMANCE.md)
- [Running a leaderboard](docs/LEADERBOARD.md)

New drinks and terrible places to drink them are very welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed. See [LICENSE](LICENSE), and [NOTICE](NOTICE) for fonts, media and Blood XR.
