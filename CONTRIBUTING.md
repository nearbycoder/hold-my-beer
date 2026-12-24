# Contributing

Thanks for helping. New drinks, vessels, disasters, fixes and headset reports are all welcome.

## Easy first contributions

- **A drink or a vessel** is one line in `site/catalog.js`. See [Adding content](docs/CONTENT.md).
- **A headset report.** Play three stops on a real device and [tell us how it went](https://github.com/nearbycoder/hold-my-beer/issues/new?template=headset.yml).
- **A better joke.** Every stop has a brief and a failure line in `site/campaign.js`.

## Making a change

1. Set up the build from the [README](README.md).
2. Make the change on a branch. Keep one idea to a pull request.
3. Run `npm test`. Run `npm run test:browser` if you touched the site, input or XR.
4. If you changed how it plays, run `node tools/players.mjs` and include the before and after.
5. If you changed how it looks, include a picture.

Open an issue before starting something big, such as a new mode or a chapter.

## House rules

- **Append to catalogs, never reorder them.** Saves store positions.
- **Game rules live in Blood.** JavaScript shows results and never decides them.
- **No forced camera motion.** Ever.
- **Everything works seated, one-handed on the drink, on a phone and with a keyboard.**
- **Every mode works alcohol-free.** Being drunk is never a mechanic or a reward, and nothing suggests holding a real drink in a headset.
- **No tracking, accounts or third-party requests** in the game.
- Only add media that you made or that has a license allowing it here. Add it to [NOTICE](NOTICE).

## Conduct

Be kind, assume good intentions and argue about the change instead of the person. Harassment and discrimination get you removed. Report problems privately to a maintainer through their GitHub profile.

By contributing you agree that your work is released under the [MIT license](LICENSE).
