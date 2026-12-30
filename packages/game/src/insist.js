const RETRY = 2000; // Milliseconds until a download that failed starts again.

// A connection that drops for a moment must not stop the game.
export async function insist(file, get) {
  for (;;) {
    try { return await get(); } catch (e) { console.warn(`${file}: ${e}`); }
    await new Promise((done) => { setTimeout(done, RETRY); });
  }
}
