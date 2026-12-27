// A small server for the computer and the home network.
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT_NUMBER = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Only these paths are served so the rest of the folder stays private.
const ALLOWED_PATHS = /^(?!.*\.\.)\/(index\.html|network-test\.html|style\.css|manifest\.webmanifest|brand\/[\w-]+\.(svg|png)|src\/([\w-]+\/)*[\w.-]+\.js)$/;
// The vendor/ URLs exist only as this list here and as copies in the published site (.github/workflows/publish.yml).
// Matching exact names keeps the rest of node_modules private.
const THREE = path.join(ROOT, 'node_modules/three');
const VENDOR = new Map([
  ['/vendor/three.module.js', 'build/three.module.js'],
  ['/vendor/three.core.js', 'build/three.core.js'],
  ['/vendor/RoundedBoxGeometry.js', 'examples/jsm/geometries/RoundedBoxGeometry.js'],
]);

// Open game pages get a notification when a game file changes.
const screens = new Set();
async function version() {
  const entries = await readdir(path.join(ROOT, 'src'), { recursive: true, withFileTypes: true });
  const files = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'network-test.html'),
    path.join(ROOT, 'style.css'),
    ...entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name)),
  ];
  const modifiedTimes = await Promise.all(files.map(async (a) => (await stat(a)).mtimeMs));
  return Math.max(...modifiedTimes);
}
let wait;
const notify = () => {
  clearTimeout(wait);
  wait = setTimeout(async () => {
    try { const v = await version(); screens.forEach((t) => t.write(`data: ${v}\n\n`)); } catch { notify(); }
  }, 1000);
};
watch(path.join(ROOT, 'src'), { recursive: true }, notify);
watch(ROOT, (_, changedFile) => {
  if (changedFile === 'index.html' || changedFile === 'network-test.html' || changedFile === 'style.css') notify();
});
setInterval(() => screens.forEach((t) => t.write(': hi\n\n')), 20000);

createServer(async (req, res) => {
  const route = req.url.split('?')[0];
  if (route === '/updates') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(`retry: 2000\ndata: ${await version()}\n\n`);
    screens.add(res);
    req.on('close', () => screens.delete(res));
    return;
  }
  const file = route === '/' ? '/index.html' : route;
  const source = VENDOR.has(file) ? path.join(THREE, VENDOR.get(file)) : ALLOWED_PATHS.test(file) && path.join(ROOT, file);
  if (!source) return res.writeHead(404).end('Not found');
  try {
    const data = await readFile(source);
    res.writeHead(200, {
      'Content-Type': `${TYPES[path.extname(file)]}; charset=utf-8`,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT_NUMBER, () => {
  console.log(`On this computer:  http://localhost:${PORT_NUMBER}`);
  for (const list of Object.values(networkInterfaces()))
    for (const r of list)
      if (r.family === 'IPv4' && !r.internal) console.log(`iPad or Android:   http://${r.address}:${PORT_NUMBER}`);
});
