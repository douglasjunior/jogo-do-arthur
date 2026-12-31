// Records frames [from, to) of the 60 fps film: node record.mjs <port> <from> <to> <out.mp4> [crf]
import { open } from './chrome.mjs';
import { spawn } from 'node:child_process';

const PLACES = { clouds: 800, stars: 1040, northPole: 60, motherboard: 780, candy: 1020, blocks: 60 };
const [port, from, to, out, crf = '14'] = process.argv.slice(2), a = +from, b = +to;
const c = await open(+port);
try {
  await c.run(`teaser(${JSON.stringify(PLACES)})`);
  await c.run(`teaserApi.load('/card.png')`);
  const total = Math.round((await c.run('teaserApi.info().total')) * 60);
  // Every part walks the whole film up to its first frame, so flags, smoke and sparks match at the seams.
  await c.run(`{ teaserApi.reset(); for (let i = 0; i < ${a}; i++) teaserApi.advance(i / 60); }`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-threads', '4', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = a; i < Math.min(b, total); i++) {
    const d = await c.run(`teaserApi.frame(${i} / 60).then(() => teaserApi.jpeg(0.96))`);
    if (!ff.stdin.write(Buffer.from(d.slice(23), 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(out, Math.min(b, total) - a, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
} finally {
  c.close();
}
process.exit(0);
