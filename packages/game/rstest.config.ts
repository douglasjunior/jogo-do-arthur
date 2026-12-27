import { defineConfig } from '@rstest/core';


export default defineConfig({
  name: 'game',
  globals: true,
  include: ['test/**/*.spec.js'],
  testEnvironment: 'node',
});
