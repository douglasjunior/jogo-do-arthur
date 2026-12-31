// Captures frames of the final film: node shots.mjs <port> <second> [<second>...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, open } from './chrome.mjs';

export const PLACES = {
  clouds: 800,
  stars: 1040,
  northPole: 60,
  motherboard: 780,
  candy: 1020,
  blocks: 60,
};

const [portArg, ...rawSeconds] = process.argv.slice(2);
if (!portArg || !rawSeconds.length) {
  console.error('Usage: node shots.mjs <port> <second> [<second>...]');
  process.exit(1);
}

const c = await open(+portArg);
try {
  await c.run(`teaser(${JSON.stringify(PLACES)})`);
  await c.run(`teaserApi.load('/card.png')`);
  const info = await c.run('teaserApi.info()');
  console.log('ready:', JSON.stringify(c.ready), 'info:', JSON.stringify(info));
  const outDir = join(HERE, 'shots');
  mkdirSync(outDir, { recursive: true });

  // Sort times ascending so sequential advance and track loads are minimized while preserving exact frame repeatability.
  const entries = rawSeconds.map((raw) => ({ raw, sec: Number(raw), frameIdx: Math.round(Number(raw) * 60) }));
  entries.sort((a, b) => a.frameIdx - b.frameIdx);

  await c.run('teaserApi.reset()');
  let cursor = 0;
  for (const { raw, frameIdx } of entries) {
    const t0 = Date.now();
    if (frameIdx > cursor) {
      await c.run(`{ for (let i = ${cursor}; i < ${frameIdx}; i++) teaserApi.advance(i / 60); }`);
    }
    const dataUrl = await c.run(`teaserApi.frame(${frameIdx} / 60).then(() => teaserApi.jpeg(0.92))`);
    cursor = frameIdx + 1;
    const outPath = join(outDir, `${raw}.jpg`);
    writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`shots/${raw}.jpg (frame ${frameIdx}, ${((Date.now() - t0) / 1000).toFixed(2)}s)`);
  }
  if (c.errors.length) {
    console.error('Console errors:', c.errors.length);
    process.exitCode = 1;
  }
} finally {
  c.close();
}
