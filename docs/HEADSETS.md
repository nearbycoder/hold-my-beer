# Headsets

## What has been tested

| | Status |
|---|---|
| VR and tabletop MR in an emulated Quest 3 | Automated. `npm run test:browser` has a robot with two hands and no access to menus. It goes through the whole training, walks and turns, works the pub, throws balls, plays rounds, spills with a wrist turn, loses a controller, uses bare hands and places the table |
| Desktop Chrome, phone-sized Chrome | Automated |
| A real Quest 3 or 3S | **Not yet** |
| A real Android XR headset | **Not yet** |
| Safari and Firefox | **Not yet** |

The emulator is [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime), from Meta. It proves that the session, input and pause logic work. It can’t show what the frame rate, comfort or hand-tracking quality are like on a device. If you have a headset, a [device report](https://github.com/nearbycoder/hold-my-beer/issues/new?template=headset.yml) is the most useful thing you can send.

## How it works in a headset

**Everything is a thing.** The glass is taken by closing a hand on it, and wherever the wrist is at that moment counts as level, so no grab starts with a spill. Choices are buttons on the counter that go down when a hand pushes them. Pointing and pulling the trigger works for anyone who can’t reach. Pausing puts the glass on the counter and picking it up carries on.

**Training** has fifteen short steps and waits for each move to be done for real: wave, fit the bar, stretch, slap a button, grab, carry, spill on purpose, swat, hold the rail, throw, swap hands, trust Buddy, set down, walk, come back. A ghost hand shows each one. Nothing in it can be failed and any step can be skipped.

**Fit.** Pull the red handle and the bar comes to your height, up to 45 cm either way. Hold both arms out and the game measures them. Shorter arms get a longer virtual reach that grows from the chest, so nothing near the body feels off. Both are remembered.

**Getting around.** The floor of every venue is read off its scenery, so all 52 can be walked without going through walls or the bar, or out over water. Walking by stick closes in the edges of the view as much as you like. A snap turn or a teleport carries the drink along without spilling it. Trouble follows whoever wanders off mid-round. When a round ends the game fades back to the bar.

## Try it on a headset

Open the site in the headset’s browser and choose **Enter VR** or **Tabletop MR**. For a local build, run `npm start` and forward the port over USB, because WebXR only trusts HTTPS and localhost:

```sh
adb reverse tcp:4173 tcp:4173
```

Then open the address that `npm start` printed. Use that port number if it differs.

What to look for:

1. Does the glass sit naturally in the hand, in both hands and with hand tracking?
2. Does a still hand keep a full pint still? Does a spill feel like your fault?
3. Do the buttons, the rail and Buddy reach comfortably while seated? Does FIT ME help?
4. Does walking feel right, and is the drink steady while you walk and turn?
5. Can you duck, lift, freeze and swap hands in time, seated and standing? (Sir Spills-a-Lot, Beach Please, Jurassic Pour and Lava You Later.)
6. Do you feel each touch in the hand that did it?
7. Does the frame rate hold at 90 in Last Call, Party Animal and Human Cannonball? Those have the most triangles.
8. Does taking the headset off pause the game?

## Comfort rules

- The view only moves when you walk, turn or teleport. Vehicles shake the scenery and the drink, never you. The one exception is a fade back to the bar when a round stops while you are away from it.
- Walking, teleporting, both or neither, snap or smooth turns, and how far the edges close in are in Settings.
- It is playable seated, with one hand on the drink, left or right.
- Scene motion, vignette, reach, grip help and a miniature view are in Settings.
- Hide the carrying hand briefly and bring it back a handspan away. The clock should hold still and the return should cause no spill. After 0.32 seconds without tracking the game takes a break. Pick the glass back up or press Resume with a tracked grip. Leaving the headset should pause the round and preserve the carrying hand on desktop.
- Room data and hand poses stay in the running session. Nothing is stored or sent.

## Native apps

The browser version comes first because it is one build for every headset. There are three routes to an installed app.

**Quest, packaged page.** Meta’s fork of Bubblewrap turns an installable web page into an APK. This site already has the manifest, icons and offline worker it asks for. Two things are missing. An immersive app must prove it owns its site through `/.well-known/assetlinks.json` at the root of the domain, which a project page on github.io can’t do, so it needs its own domain. It also needs a signing key that the publisher keeps.

**Android XR, packaged page.** Chrome on Android XR runs WebXR pages. We found nothing that says a packaged page may start a WebXR session there, so this needs a test on a device or the emulator.

**A native host.** Blood already compiles for `android-arm64`, and Blood XR’s own checks run the same experience natively with bit-identical results. `bash tools/blood.sh native` builds this game as a native library. What’s missing is an OpenXR host to give it frames, hands, sound and a renderer. That belongs in Blood XR, which [plans one](https://github.com/nearbycoder/blood-xr/blob/main/docs/NATIVE.md).
