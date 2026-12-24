# Performance and balance

## Frame budget

The target is 90 frames a second on Quest 3, which leaves 11.1 ms for everything. These limits keep every set well inside what a standalone headset can draw. `node tools/profile.mjs --check` fails if a set goes over.

| | Limit | Worst set today |
|---|---|---|
| Draw calls | 80 | 50 (Lava You Later) |
| Triangles | 110,000 | 87,854 (the pub) |
| Simulation, mean per 90 Hz frame, desktop | 0.5 ms | 0.05 ms |

The table is for one eye, or for both at once with multiview, which Quest has. The pub and the training are checked from three spots in six directions by `npm run test:browser`.

Draws and triangles are the same on every machine. The time was measured on a desktop computer, and a headset is several times slower. **The frame rate has not been measured on a headset yet.** See [HEADSETS.md](HEADSETS.md).

When a headset falls behind, the game first lowers the render scale, then thins out effects. **Reduced graphics** in Settings does the same by hand.

What keeps it cheap:

- One mesh per shape and finish, drawn as instances
- The stage is built once. Only moving parts are updated
- A liquid solver with a handful of numbers instead of particles
- A fixed pool of twelve props, and no memory growth during play, which a test checks

## Balance

`node tools/players.mjs` plays every stop eight times with three imperfect bots. They react late, miss blocks and have shaky hands. They don’t use the free-hand jobs, so people have options the bots don’t.

| Chapter | Novice | Regular | Veteran |
|---|---|---|---|
| Everyday Disasters | 77% | 97% | 100% |
| Extreme Transportation | 40% | 86% | 99% |
| Environmental Chaos | 13% | 74% | 96% |
| Complete Absurdity | 10% | 62% | 92% |

Aim for that slope when adding a stop. Doing nothing must lose from the fourth stop on. In the first three the glass cracks but only a real drop breaks it. After three losses in a row the game offers to skip the stop, so nobody gets stuck.
