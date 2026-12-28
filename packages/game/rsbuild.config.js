import { defineConfig } from '@rsbuild/core';


export default defineConfig({
  source: {
    entry: { index: './src/main.js' },
    define: {
      // Devices share a room only when they run the same version, so each publish gets its own number.
      'import.meta.env.GAME_VERSION': JSON.stringify(Number(process.env.GAME_VERSION) || 1),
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
