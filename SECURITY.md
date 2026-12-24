# Security

Please report vulnerabilities privately with [GitHub’s advisory form](https://github.com/nearbycoder/hold-my-beer/security/advisories/new), not in a public issue.

The game is a static site with no accounts and no server. The parts worth a careful look are the save data parser in `site/progress.js`, player names shown on screen, the service worker in `tools/offline.js` and the optional score server in `server/scores.mjs`.

Only the latest version on `main` is supported.
