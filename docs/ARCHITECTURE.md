# Architecture

One simulation, written in Blood and compiled to WebAssembly, runs everywhere: in a headset, on a phone, in the test suite and in the bots that check the difficulty. JavaScript reads devices, draws, plays sound and saves progress. It never decides whether a drink was spilled.

```text
hands, touch, mouse, keys, gamepad
          |  site/input.js, host/xr
          v
   pad: 32 numbers ---> game/*.blood at 120 steps a second ---> telemetry: 121 numbers
                              |                                     |
                              v                                     v
                      instanced scene data                    HUD, sound, haptics, report
                      host/gl draws it                        site/*.js
```

## The interface

`site/protocol.js` and `game/rules.blood` describe the same three arrays.

| Array | Size | When |
|---|---|---|
| Config | 160 floats and text | Once, before a run. Rules, three vessels, one recipe, up to 16 cues, a custom course, then the words for the signs |
| Pad | 32 floats | Every frame. Held and pressed buttons, tilt, position, aim, MR anchor, seat from the previous room and the current caption |
| Telemetry | 121 floats | After every frame. Phase, time, liquid, warnings, tallies, haptics for each hand, where sounds come from |

A run goes through `ready`, `count`, `live`, `result`, and optionally `cinema` (the replay) and `paused`. After a glass empties, breaks or falls, the scene keeps moving for just under a second so the replay has an ending. The score can’t change in that time.

The simulation always advances in fixed 1/120 second steps, whatever the display does. The same seed and the same input give the same result. That is what makes the Daily Spill fair and the tests possible.

## Hands

In a headset nothing in the game asks which button is down. `game/touch.blood` works out what each hand touches and writes the result to the same pad that keys and thumbs use, so the rules of a round are the same on every device. A grip that starts between two steps of the simulation is kept for the next one, and a fist that closes a tenth of a second early still takes the glass.

| File | What it does |
|---|---|
| `game/desk.blood` | Buttons on the counter. Each fires once per push, and only after hands have left it |
| `game/lesson.blood` | The training, and what the ghost hand shows |
| `game/pub.blood` | The room between rounds, which buttons are out when |
| `game/toys.blood` | The throwing game, the jukebox, the map and Buddy as a host |
| `game/walk.blood` | Floor plans read from the scenery, walking with a drink, height and reach |

Rounds, the training and the pub are separate runs. The page starts the next one while the view is dark and hands over where the player stood, so changing rooms never turns or moves anyone.

## The liquid

`game/liquid.blood` is a low-order free-surface model, not particles. It is cheap enough for a standalone headset and it conserves volume.

1. **The vessel** is two stacked frusta: bottom to belly, belly to rim. Its volume below any height has a closed form.
2. **The slosh** is a damped spring that drives the slope of the surface toward apparent “up”. A second, quicker mode adds the wobble after a knock. The main frequency is that of the first sideways mode in a cylinder, `sqrt(g·k·tanh(k·depth))` with `k = 1.841/radius`. A narrow flute shivers and a bucket rolls. Viscosity and ice add damping. Heavy fizz adds agitation.
3. **The surface height** is solved so that the volume under the sloping plane equals the volume left.
4. **The spill** is weir flow over the lowest part of the rim, so it depends on how far over the liquid is and for how long. An upside-down glass empties, and in orbit sudden movement throws blobs instead.

The rendered liquid, foam, ice, stream, stains and droplets read from this state. They never own any liquid themselves.

`Cup` in `game/hands.blood` adds rigid motion: gripping, passing, tossing, parking on a table, impacts, cracks and breaking.

## Chaos

`game/director.blood` plays the cues of a stop, warns 1.45 seconds ahead, throws props and turns events into acceleration and gravity. It adapts. If you are losing liquid it leaves more time between throws, within a bounded range. Daily, Competitive and Perfect Pint don’t adapt, so everyone gets the same run.

`game/twists.blood` gives every stop its own steady motion on top of that, and the four orders: a pole to duck or lift over, a freeze and a hot glass. All of it acts on the drink and none of it on the view.

Props fly on analytic arcs. Twelve slots cover the whole game.

## Scenes

Every set is built once from a shared palette of shapes and drawn as instances. See [SCENES.md](SCENES.md) for coordinates and the building functions. The stage never moves the player’s camera. Motion is shown by moving the scenery and pushing on the drink.

## Files worth knowing

| File | Job |
|---|---|
| `site/campaign.js` | The 52 stops, events, jobs and the daily seed |
| `site/catalog.js` | Drinks, vessels, modes, modifiers, clothes |
| `site/progress.js` | Saves, stamps, unlocks, achievements. Validates everything it reads |
| `site/sim.js` | Loads WebAssembly, steps it and hands buffers to the renderer |
| `site/player.js`, `site/xr.js` | The flat session and the headset session |
| `game/simulation.blood` | One step of a run |
| `game/jobs.blood` | The twelve side jobs |
| `game/twists.blood` | How each stop moves a glass, and its orders |
| `game/crowd.blood`, `game/chat.blood` | People who watch, wince and blink. What Buddy says |
| `game/air.blood` | Dust that shows wind and gravity, and the comic bursts |
| `site/sound.js`, `site/music.js` | Sample playback, mix levels, XR placement, the jukebox and its sequencer |
| `site/barkeep.js` | Dialogue timing and captions, independent of speaker and codec availability |
| `site/foley.js` | Slosh, wind, crowd and room sound, made in code from telemetry |
| `game/replay.blood` | Recording and slow motion |
| `tools/offline.js` | The service worker that lets the game play without a connection |

## Sound

The master feeds a compressor followed by a soft ceiling for overlapping impacts. Music, effects and barkeep dialogue have separate gains. The jukebox carries its playing source from the pub speaker into the round. Slots 1–3 keep their original meanings in saved games. Slot 4 plays *Loose Tap Swing*, a 16-bar instrumental at 120 BPM. The loop runs from 0.25 to 32.25 seconds inside the recording. The extra audio on either side keeps codec padding out of the loop.

The service worker includes all 17 MP3s in the core cache. After a gesture, the mixer decodes each clip once. A missed reaction stays in the past. If the band fails to decode, the first synth tune plays. A missing specific impact falls back to a thump or clink.

The simulation signals cake flight, cake contact and the spare landing in bits 17–19 of the sound mask. A rising rim triggers a short glug above the continuous slosh. A win adds a toast. The barkeep welcomes the first round, notices one clean recovery when the floor is quiet and signs off a win. The same words go into the sign book after the four stage strings. Pad slot 27 selects a line, starting at 1. Zero leaves the signs alone.

## Changes to Blood XR

The engine and host come from the commit named in [NOTICE](../NOTICE). This game adds a boot configuration, a drink material with depth, foam and a tilted surface, and grouped in-world text. `engine/interact/locomotion.blood` gained `tunnel`, which sets how far the edges close in, and `lift`, which keeps a chosen eye height while walking and teleporting.

The local Blood XR arm-swing updates in `engine/interact/swing.blood` require two visible, free hands to start running. The recognizer measures how far the midpoint of the hands travels through each stroke and tracks gaps per hand. At the turn it checks that the hands return along the previous stroke in opposite directions, including the vertical motion. This reduces false starts during fidgeting. A forward hand lifting relative to the returning hand distinguishes a jog with a sideways glance from turning in place. `swing_tests.blood` covers these cases, hands passing behind the hips and a brief pause at the turn. The game reserves any hand occupied by a glass, the rail or a prop.

Two fixes for Blood 0.0.24 come from Blood XR. `World.write_stream` lends whole buffers with `[..]`, because the compiler now counts what `slice_mut` returned as borrowed until the function ends. Culling in `engine/world/frame.blood` copies the planes of the view first, which keeps it as fast as before.

The local tracker in `engine/input/tracker.blood` accepts either grip or aim from an XR controller. Some devices keep sending stick and button values while both poses are absent. The tracker handles that as a tracking gap, neutralizing the stick and preserving existing holds for its usual grace period. `tracker_tests.blood` and the emulated pub check cover this case.

For bare hands, `engine/interact/teleport.blood` measures 50 ms between observed closed poses before landing. A short tracking gap keeps the arc in place and restarts that timer. `engine/interact/locomotion.blood` checks both thumbs even when one hand steers. An active turn pauses through a short gap unless the other hand takes over. An idle thumb that disappears must come back upright before it can steer. Aiming a teleport or returning to the stool clears both gestures. `moves_tests.blood` covers those transitions, including cancellation and landing.
