import { defineConfig } from '@rstest/core';


export default defineConfig({
  projects: ['packages/server', 'packages/game'],
  pool: { maxWorkers: process.env.CI === 'true' ? '100%' : '50%' },
  coverage: {
    provider: 'v8',
    include: [
      'src/**/*.ts',
      'src/net/{advance,clock,room,room-list,link,path,session,control,host,motion-codec,power-codec,online-powers,race-events,remote-motion,race-recovery,race-packet,online-race,room-screen,room-ready,room-link,room-seat,game-update}.js',
      'src/race/{grid,cup}.js',
      'src/i18n/translator.js',
    ],
    exclude: ['**/*.spec.ts', '**/*.spec.js', 'src/**/testing/**', 'src/main.ts', 'test/**'],
    thresholds: { lines: 100, statements: 100, functions: 100 },
  },
});
