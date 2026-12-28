import { defineConfig } from '@rsbuild/core';

// Devices share a room only when they run the same version, so each publish gets its own number.
const version = Number(process.env.GAME_VERSION) || 1;
// The room server reads this file of the published site to know which version is the current one.
const versionFile = {
  name: 'version-file',
  setup(api) {
    api.processAssets({ stage: 'additional' }, ({ compilation, sources }) => compilation.emitAsset('version.json', new sources.RawSource(JSON.stringify({ version }))));
  },
};

export default defineConfig({
  plugins: [versionFile],
  source: {
    entry: { index: './src/main.js' },
    define: {
      'import.meta.env.GAME_VERSION': JSON.stringify(version),
      // Without the id, the game has no analytics.
      'import.meta.env.FIREBASE_MEASUREMENT_ID': JSON.stringify(process.env.FIREBASE_MEASUREMENT_ID || ''),
    },
  },
  html: {
    template: './index.html',
    // The page carries its own title and tags.
    title: '',
    meta: { charset: false, viewport: false },
  },
  // Listening on every address lets an iPad or phone of the home network open the game.
  server: { host: '0.0.0.0', port: Number(process.env.PORT) || 8080, strictPort: true },
  // The game reloads itself when its code changes, because it waits for the race to end (src/main.js).
  dev: { liveReload: false },
});
