// Shares the single AudioContext with PlayCanvas without letting PlayCanvas create its own or attach unlock listeners.
import * as pc from 'playcanvas';

// 30 ms gives ~32 ms on desktop Chrome and asks Android for ~30 ms without the 100+ ms lag that 'playback' can trigger on some HALs.
export const LATENCY_HINT = 0.03;

export class GameSoundManager extends pc.SoundManager {
  #context = null;

  get context() {
    return this.#context;
  }

  // Visibility suspension is managed by sound.js so AppBase never leaves SoundInstances waiting for a separate resume event.
  get suspended() {
    return false;
  }

  suspend() {}

  resume() {}

  setContext(next) {
    if (this.#context && this.#context !== next) this.fire('destroy');
    this.#context = next;
  }

  destroy() {
    this.fire('destroy');
    this.#context?.close?.().catch(() => {});
    this.#context = null;
  }
}

export const soundManager = new GameSoundManager();
