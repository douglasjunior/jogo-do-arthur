// Contact sheet: node sheet.mjs <port> <out.jpg> <places json> <t1,t2,...> [columns] [width]
import { open } from './chrome.mjs';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [port, out, places, times, cols = '4', width = '640'] = process.argv.slice(2);
const c = await open(+port);
try {
  await c.run(`teaser(${places})`);
  console.log(JSON.stringify(await c.run('teaserApi.info()')));
  await c.run(`teaserApi.load('/card.png')`);
  const list = times.includes(':')
    ? (([a, b, n]) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)))(times.split(':').map(Number))
    : times.split(',').map(Number);
  const dir = `tmp-${port}`;
  mkdirSync(dir, { recursive: true });
  await c.run('teaserApi.reset()');
  let cursor = 0, n = 0;
  for (const t of list) {
    const idx = Math.round(t * 60);
    if (idx > cursor) await c.run(`{ for (let i = ${cursor}; i < ${idx}; i++) teaserApi.advance(i / 60); }`);
    const d = await c.run(`teaserApi.frame(${idx} / 60).then(() => teaserApi.jpeg(0.9, ${width}))`);
    cursor = idx + 1;
    writeFileSync(`${dir}/${String(n++).padStart(3, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', `${dir}/%03d.jpg`, '-vf', `tile=${cols}x${Math.ceil(n / cols)}`, '-frames:v', '1', '-q:v', '3', out]);
  rmSync(dir, { recursive: true });
} finally {
  c.close();
}
process.exit(0);
