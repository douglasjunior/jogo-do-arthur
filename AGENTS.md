# Project guide

A 3D kart game for the browser, made by a father and his six-year-old son. The [README](README.md) introduces the game to players.

## What belongs in this file

Every session reads this file whole, so each line must earn its place. Ask: *would someone make a mistake without this line, in most tasks?* If not, it goes somewhere else.

| What | Where |
|---|---|
| Decisions, rules and commands that matter to any task | Here, in under 200 lines |
| How one part of the game works and its rules | The skill of that part, in `.agents/skills/` |
| Why something is the way it is, what was tried and what went wrong | `docs/decisions/` |
| What the code already shows, such as lists of files, functions and values | Nowhere |
| Change history, plans and anything true only for now | Git |
| Secrets, personal data and details of the family | Never in the repository |

- Change the rule where it lives instead of repeating it. When something documented changes, update it in the same commit.
- Write short, concrete sentences that someone can check. Remove what is no longer true.
- A new skill has a `description` that says when to use it, and a line in the table below.

## Skills

Read the skill of a part before changing it. Codes, limits and exceptions are there, not here.

| Before changing | Read |
|---|---|
| Menus, windows, buttons, controller, touch, languages | `screens` |
| Cups, driving, collisions, camera, rivals, vibration, powers | `race-rules` |
| Rooms and races between devices, in the game | `online-race` |
| `packages/server`, its messages, limits and deployment | `room-server` |
| Heroes, karts, materials, light, Blender scripts | `heroes-and-models` |
| Track layouts, scenery, adding a track | `tracks` |
| Music, engines, effects, voices | `sounds` |
| The published site, its version and analytics | `publishing` |
| Any TypeScript in `packages/server` | `clean-architecture-nestjs`, `code-organization`, `code-comments`, `tests-best-practices` |

`docs/decisions/` has one file for each hero and each track, and one for [cups](docs/decisions/cup.md), the podium, the voices, [performance](docs/decisions/performance.md) and [the sense of speed](docs/decisions/speed.md). Read the file before changing what it covers, and add to it when a decision is made or changes.

## Game decisions

- **Everything is original.** The game takes inspiration from other games and uses its own artwork, characters, music, and sounds.
- **Only add what was requested.** Ask before adding obstacles, items, or rules, or replacing an idea that seems like a poor fit.
- The game should run well on iPad, phones, and computers, with touch, keyboard, mouse, or controller, in solo, two-player split screen and online.
- There is no difficulty setting: the game varies how the rivals drive on its own.
- A character has a name, an appearance, and a kart. Heroes have speed and acceleration ratings from 1 to 5 that add up to 8. Every kart collides the same way.
- **Download only what is needed, when it is needed.** The opening brings the last hero and the last track of the player. Choosing another one downloads it, and entering a race downloads only what that race still misses. Never download the others ahead of time, not even in the background. In a room, the heroes of the people in it also download, because the list shows their faces.

## Code

- **Quality comes before compatibility with older versions.** Rewrite what needs rewriting instead of patching around it. Breaking changes are fine, saved data and online messages included.
- The pnpm monorepo has two packages: `packages/game`, in plain JavaScript modules bundled by Rsbuild, and `packages/server`, the NestJS room server.
- The game has two main runtime dependencies: PlayCanvas, the engine, and Three.js, only for the math of vectors and curves. Never draw with Three.js. Use what PlayCanvas offers before writing our own. Prefer the tools of the `agent-remote-control` project when a new one is needed.
- The game opens from iOS 15.4 on. Rsbuild converts the syntax, libraries included. For a feature that those browsers lack, use a polyfill. When there is none, write a port with two adapters, one on the browser's own feature and one on a library, chosen by testing for the feature.
- Use English throughout the repository. Player-facing text and accessibility labels live in the three dictionaries in `packages/game/src/i18n/`, short and easy for a child to understand. The page sharing metadata and the web app manifest stay in Brazilian Portuguese.
- Only the README is translated: a change to `README.md` also goes into `README.pt.md` and `README.es.md`.
- Comments explain why and describe the code as it works today. Keep change history out of comments.
- Finished models in `packages/game/src/models/` and the scripts in `art/` that make them both stay in the repository, so nobody needs Blender to run the game. Never edit the finished files by hand.
- The `privado/` folder holds backups and references and stays out of the repository.

## Children play this game

- Keep ad features off, and never send names, characters, or room codes to analytics.
- Never send a recording of a child to an outside service.

## Commands

- `pnpm dev`: the game at http://localhost:8080 and the room server at http://localhost:3200. `pnpm dev:game` and `pnpm dev:server` start one of them.
- `pnpm build`: builds both packages. `pnpm --filter @jogo-do-arthur/game preview` serves the built game.
- `pnpm test:cov`, `pnpm ts`, `pnpm lint`: specs, types and lint. `rstest.config.ts` lists the files that need 100% coverage.
- `?fps` in the address shows a frame counter. The `game` object in the browser console exists only in development.
- WebGPU and the tilt sensor need HTTPS or localhost. To test from an iPad on the home network, set `HTTPS_FOLDER` to the folder with a certificate and its key (`packages/game/rsbuild.config.js`).

## Before committing and publishing

- Run `pnpm build`, `pnpm ts`, `pnpm lint` and `pnpm test:cov`.
- Try the change in the browser, with a clear console: every screen that changed, a full race on every track that changed, with the karts inside its limits, and split screen if the camera changed.
- Write commit messages in English using Conventional Commits.
- Every push to `main` publishes the game to GitHub Pages, at https://karthurgame.com, and deploys the room server when something in its image changed.
