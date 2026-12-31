---
name: publishing
description: >
  How the game reaches the site and how visits are counted: GitHub Pages, the domain, the version number, and Google
  Analytics through Firebase. Use when changing `.github/workflows/`, `src/analytics.js`, `src/version.js`, the domain
  or the build, or when asked how many people are playing.
---

# Publishing and analytics

## The site

- Every push to `main` publishes the game to GitHub Pages, at https://karthurgame.com, and gives `GAME_VERSION` a new number. Devices on different versions do not race together, so a push makes open games reload (see the `online-race` skill).
- The domain is set in the Pages settings of the repository, and `ALLOWED_ORIGINS` of the room server must include it.
- The room server is deployed by its own workflow (see the `room-server` skill).

## Pull request previews

- Open pull requests from this repository get `https://karthurgame.com/<number>/`. Preview builds use `PREVIEW=<number>` for their asset paths and disable online play and analytics. Fork pull requests are excluded because previews share the game's origin.
- Pages replaces the whole site. The deploy job assembles it from the latest unexpired official build from `main` and eligible previews, without running pull request code. Preview-only deployments reuse the official files and version so open games keep playing.
- Artifacts last 90 days. The assembly script leaves out closed pull requests and missing or failed previews, and gives recently updated pull requests first use of the 900 MB site budget. If the official artifact is missing, run “Publish to GitHub Pages” from `main`.

## Analytics

`packages/game/src/analytics.js` counts visits and race starts in Google Analytics, through the Firebase project `karthur-80225`. The number of people online is in the Firebase console, under Analytics, in the real-time view. It counts devices, so a duo is one.

- Only the published site counts. The publish workflow passes the repository variable `FIREBASE_MEASUREMENT_ID` (GitHub → Settings → Secrets and variables → Actions → Variables) to the build. Without it, as in development and local builds, the game has no analytics.
- Children play this game: keep ad features off, and never send names, characters, or room codes. The page address goes without its `?sala=CODE`.
- The game must work the same when a blocker stops the Google tag.
