# Adding content

Most content is one row in a table. IDs are array positions, and saves store them, so **add to the end and never reorder**.

After any change:

```sh
npm run build
npm run test:js
```

The tests run every drink in every vessel and check that each campaign stop can be won.

## A drink

Add a row to `drinks` in `site/catalog.js`:

```js
// name, note, color, foam, density, viscosity, fizz, froth, ice, instability, glow, opacity, stamps, alcohol, pearls
['Gravy Train','Savoury. Regrettable.',0x7a4a1e,0xd9b98a,1.05,3.4,0,.1,0,0,0,.97,13],
```

| Value | Feels like |
|---|---|
| Viscosity | 1 is water. 5 is a thick milkshake, slower to slosh and to pour |
| Fizz | Above 1 it starts to shake itself |
| Froth | Foam height at rest, 0 to 1 |
| Ice | Number of cubes. They damp the slosh |
| Instability | Constant churning. .2 is a lot |
| Stamps | How many the player needs. 0 is available from the start |

Set `alcohol` to 1 for anything alcoholic. The alcohol-free setting depends on it. Keep the starting drinks balanced so that at least three are alcohol-free.

## A vessel

Add a row to `glasses` in the same file. Radii, height and stem are millimetres, mass is grams, capacity is millilitres.

```js
// name, bottom, belly, rim, height, stem, mass, center, capacity, fill, strength, grip, difficulty, trim, flags, stamps
['Flower Vase',30,55,34,190,6,610,.52,980,.9,3.4,.9,1.3,0x7fd6c2,facets,17],
```

The simulation builds the shape from the two cone sections, so the looks and the physics always agree. Flags add a handle, facets, a straw, gold trim and so on. A high `center` makes it tippy. `strength` is how hard it can be hit.

## Clothes

One row each in `gloves` or `outfits`: name, color, stamps.

## A campaign stop

Add a `scene(...)` to the end of `campaign` in `site/campaign.js`:

```js
scene('Name','Venue','What you have to do.','What the report says when it goes wrong.',
  34,52,          // seconds, and the percentage to keep
  'Repair*4','Bonus goal in words',
  .95,2.7,        // strength of the chaos, seconds between throws
  [23,16,14,11],  // four props by index, from `props` in catalog.js
  '3/RIFT 7/HERD 12/SURGE/120 17/FLIP/70'),  // second/EVENT/strength in percent
```

Then give it a set:

1. Write `fn my_place(mut s: Stage, mut w: bxr.World)` in a new file in `game/`. [SCENES.md](SCENES.md) lists the building functions.
2. Send your level number to it in the dispatch near the top of `game/game.blood`.
3. Give it a house rule: how the place moves a glass, in `feel_of` in `game/twists.blood`, and one line about it in Buddy’s words in `twists` in `site/campaign.js`. It should be a pattern a player can learn in one round. `UNDER`, `OVER`, `FREEZE` and `HOT` are cues that order the player to duck, lift, hold still or swap hands.
4. Render its picture with `node tools/film.mjs cards`.
5. Check it with `node tools/players.mjs` and `npm run profile`.

`tests/content.test.mjs` expects 52 stops in four chapters. Change that number in the same pull request. A new chapter also needs a name in `chapters`.

## An event

1. Add it to the end of `events` in `site/campaign.js`, with a warning short enough to read mid-panic.
2. Add its constant in `game/director.blood` and its effect in `Weather.forces`. It can push, change gravity or both.
3. If it throws things, add a branch to `Run.launch_props` in `game/obstacles.blood`.
4. Give it a short headset warning in `warning` in `game/hud.blood`.

Orders have a big word in `game/hud.blood` and must be possible with one hand, seated. Endless mode picks from the first 18 events. Raise that number in `choose_extra` to include yours.

Never move the player’s camera. Push on the drink or the scenery.

## A modifier

Add a row to `modifiers` in `site/catalog.js`. Its bit is its position. Add the matching constant to `game/rules.blood`, then use `r.mod(YOUR_FLAG)` wherever the rule applies. To let the Daily Spill pick it, add the bit to `masks` in `daily()`. That changes the course for everybody, so say so in the pull request.

## A side job

Add the name and hint to `jobs` in `site/campaign.js` and its rules to `Run.objectives` in `game/jobs.blood`. It must be reachable while seated, with one hand, on a phone and with a keyboard.

## A prop or character

Projectiles are drawn by number in the `game/props_*.blood` files and named in `props`. Buddy the robot is in `props_buddy.blood`. The people and creatures in a set belong to that set’s file.

## An achievement

Add a row to `badges` in `site/progress.js`. The test receives the finished run and the profile:

```js
['Room Temperature','Finish the ice palace with an iced drink.',r=>r.win&&r.level===30&&[2,3].includes(r.drink)],
```

`receipt()` in that file lists everything a run records.

## A mode

Modes need a row in `modes`, a name in `MODE` in `site/protocol.js` and a constant in `game/rules.blood`. Its end conditions go in `Run.judge` in `game/round.blood`.

## Numbers on the page

Totals in the game come from the catalogs. The headline counts in `index.html` and the README are written by hand, so update them if yours changes one.

## Tone

The joke is on the situation, never on a group of people or on someone being drunk. Don’t use real brands.
