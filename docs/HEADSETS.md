# Headsets

## What has been tested

| | Status |
|---|---|
| VR and tabletop MR in an emulated Quest 3 | Automated. `npm run test:browser` grips the glass, spills it with a wrist turn, loses a controller, places the table and plays with hand tracking |
| Desktop Chrome, phone-sized Chrome | Automated |
| A real Quest 3 or 3S | **Not yet** |
| A real Android XR headset | **Not yet** |
| Safari and Firefox | **Not yet** |

The emulator is [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime), from Meta. It proves that the session, input and pause logic work. It can’t show what the frame rate, comfort or hand-tracking quality are like on a device. If you have a headset, a [device report](https://github.com/nearbycoder/hold-my-beer/issues/new?template=headset.yml) is the most useful thing you can send.

## Try it on a headset

Open the site in the headset’s browser and choose **Enter VR** or **Tabletop MR**. For a local build, run `npm start` and forward the port over USB, because WebXR only trusts HTTPS and localhost:

```sh
adb reverse tcp:4173 tcp:4173
```

Then open the address that `npm start` printed. Use that port number if it differs.

What to look for:

1. Does the glass sit naturally in the hand, in both hands and with hand tracking?
2. Does a still hand keep a full pint still?
3. Do all four free-hand actions reach comfortably while seated?
4. Does the frame rate hold at 90 in Last Call, Party Animal and Human Cannonball? Those have the most triangles.
5. Does taking the headset off pause the game?

## Comfort rules

- The game never moves the camera. Vehicles shake the scenery and the drink.
- It is playable seated, with one hand on the drink, left or right.
- Scene motion, vignette, reach, grip help and a miniature view are in Settings.
- Losing tracking or leaving the headset pauses the round. It never drops the glass.
- Room data and hand poses stay in the running session. Nothing is stored or sent.

## Native apps

The browser version comes first because it is one build for every headset. There are three routes to an installed app.

**Quest, packaged page.** Meta’s fork of Bubblewrap turns an installable web page into an APK. This site already has the manifest, icons and offline worker it asks for. Two things are missing. An immersive app must prove it owns its site through `/.well-known/assetlinks.json` at the root of the domain, which a project page on github.io can’t do, so it needs its own domain. It also needs a signing key that the publisher keeps.

**Android XR, packaged page.** Chrome on Android XR runs WebXR pages. We found nothing that says a packaged page may start a WebXR session there, so this needs a test on a device or the emulator.

**A native host.** Blood already compiles for `android-arm64`, and Blood XR’s own checks run the same experience natively with bit-identical results. `bash tools/blood.sh native` builds this game as a native library. What’s missing is an OpenXR host to give it frames, hands, sound and a renderer. That belongs in Blood XR, which [plans one](https://github.com/nearbycoder/blood-xr/blob/main/docs/NATIVE.md).
