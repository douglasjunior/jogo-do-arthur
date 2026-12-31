import { readFileSync } from 'node:fs';
import { defineConfig } from '@rsbuild/core';
import { mixedColors } from './build/mixed-colors.js';

// Devices share a room only when they run the same version, so each publish gets its own number.
const version = Number(process.env.GAME_VERSION) || 1;
// The number of the pull request, when the build is its preview, which lives in a folder of the site.
const preview = process.env.PREVIEW || '';
// The room server reads this file of the published site to know which version is the current one.
const versionFile = {
  name: 'version-file',
  setup(api) {
    api.processAssets({ stage: 'additional' }, ({ compilation, sources }) => compilation.emitAsset('version.json', new sources.RawSource(JSON.stringify({ version }))));
  },
};

// The licenses of what the published game carries.
const licensesFile = {
  name: 'licenses-file',
  setup(api) {
    const text = ['playcanvas', 'three', 'canvas-roundrect-polyfill'].map((name) => `${name}\n\n${readFileSync(new URL(`./node_modules/${name}/LICENSE`, import.meta.url), 'utf8')}`);
    text.push('Draco (Google) and Basis Universal (Binomial), which open the models and their pictures\n\nApache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n');
    api.processAssets({ stage: 'additional' }, ({ compilation, sources }) => compilation.emitAsset('licenses.txt', new sources.RawSource(text.join('\n\n----\n\n'))));
  },
};

// Browsers only offer WebGPU on a secure address. To test it on another device, give the folder with the key.pem and cert.pem of the computer.
const { HTTPS_FOLDER: folder } = process.env;
const https = folder ? { key: readFileSync(`${folder}/key.pem`), cert: readFileSync(`${folder}/cert.pem`) } : undefined;

export default defineConfig({
  plugins: [versionFile, licensesFile],
  source: {
    entry: { index: './src/main.js' },
    include: [/node_modules[\\/](three|playcanvas)[\\/]/], // The libraries also use syntax that the oldest browsers do not read.
    assetsInclude: /\.(glb|ktx2)$|[\\/]models[\\/][^\\/]+\.json$/, // The models.
    define: {
      'import.meta.env.GAME_VERSION': JSON.stringify(version),
      'import.meta.env.PREVIEW': JSON.stringify(preview),
      // Without the id, the game has no analytics.
      'import.meta.env.FIREBASE_MEASUREMENT_ID': JSON.stringify(preview ? '' : process.env.FIREBASE_MEASUREMENT_ID || ''),
    },
  },
  html: {
    template: './index.html',
    // The page carries its own title and tags.
    title: '',
    meta: { charset: false, viewport: false },
  },
  // An iPhone 7 stops at iOS 15.8.
  output: {
    assetPrefix: preview ? `/${preview}/` : '/',
    overrideBrowserslist: ['chrome >= 107', 'edge >= 107', 'firefox >= 104', 'safari >= 15.4', 'ios_saf >= 15.4'],
  },
  tools: { postcss: { postcssOptions: { plugins: [mixedColors()] } } },
  // Listening on every address lets an iPad or phone of the home network open the game.
  server: { host: '0.0.0.0', port: Number(process.env.PORT) || 8080, strictPort: true, https },
  // The game reloads itself when its code changes, because it waits for the race to end (src/main.js).
  dev: { liveReload: false },
});
