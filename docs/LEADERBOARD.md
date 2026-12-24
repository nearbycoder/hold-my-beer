# Running a leaderboard

The game needs no server. Without one, the Daily Spill shows the scores saved on the device.

`server/scores.mjs` is a small shared board for the Daily Spill. It has no dependencies, accounts or cookies.

```sh
PORT=8787 SCORES_FILE=/data/scores.json ALLOW_ORIGIN=https://nearbycoder.github.io node server/scores.mjs
```

Then set its HTTPS address in `site/network.js` and rebuild:

```js
export const API='https://scores.example.com/'
```

The site will show a **Global daily** tab and offer to post a finished daily run under up to four letters or digits.

| Request | Answer |
|---|---|
| `GET /api/scores` | Today’s key, stop and top 20 |
| `POST /api/scores` with `player`, `key`, `level`, `pct`, `score` | The new board, or 400, 409 if the day has changed, 429 above eight posts a minute |

Good to know:

- **It runs on the honor system.** Scores come from the browser and can be faked. The simulation is deterministic, so a stricter server could replay recorded input. That isn’t built.
- It keeps today only, and the best entry for each set of initials.
- Addresses are held in memory for a minute to limit posting, and never written down. Behind a proxy every visitor shares the proxy’s address, so limit posting at the proxy.
- Run one copy. The board is one file.
