import type { IPublishedGamePort } from '../ports/published-game.port.js';


export class FakePublishedGame implements IPublishedGamePort {
  current: number | null = null;

  version(): number | null {
    return this.current;
  }
}
