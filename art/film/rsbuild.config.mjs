// Serves the presentation film at http://localhost:8470, with the modules of the game. From the repository root:
// `pnpm --filter @jogo-do-arthur/game exec rsbuild dev -c ../../art/film/rsbuild.config.mjs`
// Then `shots.mjs` takes pictures of a few moments and `record.mjs` records it. `card.png`, the picture of the closing screen,
// stays out of the repository: a 1920x1080 photo of the heroes on the blocks track.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import gameConfig from '../../packages/game/rsbuild.config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '../..');
const GAME = join(REPO, 'packages/game');

export default {
  ...gameConfig,
  root: GAME,
  source: {
    ...gameConfig.source,
    entry: { index: join(HERE, 'entry.js') },
  },
  server: {
    ...gameConfig.server,
    host: 'localhost',
    port: 8470,
    strictPort: true,
    https: undefined,
    publicDir: [
      { name: join(GAME, 'public') },
      { name: HERE },
    ],
  },
  dev: {
    ...gameConfig.dev,
    hmr: false,
    liveReload: false,
  },
  tools: {
    ...gameConfig.tools,
    rspack: {
      resolve: {
        modules: [join(GAME, 'node_modules'), join(REPO, 'node_modules'), 'node_modules'],
      },
    },
  },
};
