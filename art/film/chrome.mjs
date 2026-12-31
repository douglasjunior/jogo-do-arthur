// Opens a headless Chrome on the film's Rsbuild server (port 8470) with WebGPU and waits for window.filmReady.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const FILM_URL = 'http://localhost:8470/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function open(port) {
  const userDir = mkdtempSync(join(tmpdir(), 'teaser-'));
  const chrome = spawn(
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDir}`,
      '--window-size=1280,720',
      '--mute-audio',
      '--use-angle=metal',
      '--enable-unsafe-webgpu',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let page;
  while (!page) {
    await sleep(200);
    page = await fetch(`http://127.0.0.1:${port}/json/list`)
      .then((r) => r.json())
      .then((l) => l.find((t) => t.type === 'page'))
      .catch(() => null);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') {
      const msg = m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text;
      errors.push(msg);
      console.error('CONSOLE_EXCEPTION', msg?.slice(0, 300));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const msg = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      errors.push(msg);
      console.error('CONSOLE_ERROR', msg.slice(0, 300));
    }
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    waiting.set(++id, (m) => (m.error ? rej(new Error(m.error.message)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: FILM_URL });
  let ready;
  for (let i = 0; i < 150; i++) {
    ready = await run('window.filmReady ? window.filmReady : null').catch(() => null);
    if (ready) break;
    await sleep(200);
  }
  if (!ready) throw new Error('filmReady did not resolve');
  const cleanup = () => {
    try { ws.close(); } catch {}
    try { chrome.kill(); } catch {}
    try { rmSync(userDir, { recursive: true, force: true }); } catch {}
  };
  process.on('exit', cleanup);
  return { run, ready, errors, close: cleanup };
}
