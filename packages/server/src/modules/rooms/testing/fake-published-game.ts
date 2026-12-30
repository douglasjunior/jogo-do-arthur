import type { IPublishedGamePort } from '../ports/published-game.port.js';


export class FakePublishedGame implements IPublishedGamePort {
  current: number | null = null;
  refreshCalls = 0;
  onRefresh?: () => Promise<number | null> | number | null;

  version(): number | null {
    return this.current;
  }

  async refresh(): Promise<number | null> {
    this.refreshCalls += 1;
    if (this.onRefresh) {
      this.current = await this.onRefresh();
    }
    return this.current;
  }
}
