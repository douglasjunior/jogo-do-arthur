import { defineConfig } from '@rstest/core';


export default defineConfig({
  name: 'game',
  source: { assetsInclude: /\.(glb|ktx2)$/ },
  globals: true,
  include: ['test/**/*.spec.js'],
  testEnvironment: 'node',
});
