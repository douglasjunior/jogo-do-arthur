import { reloadGame } from './net/game-update.js';

const RETRY = 2000; // Milliseconds until a download that failed starts again.

export async function download(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw response;
  return response;
}

// PlayCanvas passes the HTTP status itself. Only a new publish removes a hashed file.
export async function insist(file, get, signal) {
  for (;;) {
    signal?.throwIfAborted();
    try { return await get(); } catch (e) {
      signal?.throwIfAborted();
      if (e === 404 || e?.status === 404) reloadGame();
      else console.warn(`${file}: ${e}`);
    }
    await new Promise((done) => { setTimeout(done, RETRY); });
  }
}
