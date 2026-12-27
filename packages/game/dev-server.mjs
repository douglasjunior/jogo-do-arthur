// A small server for the computer and the home network.
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT_NUMBER = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Only these paths are served so the rest of the folder stays private.
const ALLOWED_PATHS = /^(?!.*\.\.)\/(index\.html|network-test\.html|style\.css|src\/([\w-]+\/)*[\w.-]+\.js|vendor\/[\w.-]+\.js)$/;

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
  if (!ALLOWED_PATHS.test(file)) return res.writeHead(404).end('Not found');
  try {
    const data = await readFile(path.join(ROOT, file));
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
