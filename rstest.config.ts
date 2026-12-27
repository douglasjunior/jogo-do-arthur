import { defineConfig } from '@rstest/core';


export default defineConfig({
  projects: ['packages/server'],
  pool: { maxWorkers: process.env.CI === 'true' ? '100%' : '50%' },
  coverage: {
    provider: 'v8',
    exclude: ['**/*.spec.ts', 'src/**/testing/**', 'src/main.ts', 'test/**'],
    thresholds: { lines: 100, statements: 100, functions: 100 },
  },
});
