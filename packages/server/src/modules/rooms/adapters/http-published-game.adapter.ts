import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import type { IPublishedGamePort } from '../ports/published-game.port.js';


const PRODUCTION_URL = 'https://karthurgame.com/version.json';
/** Routine polling catches a new publish within a minute without waiting for a player on the new version. */
const CHECK_INTERVAL_MS = 60_000;
/** Bounds how long a join waits when the site is slow or unreachable. */
const REQUEST_TIMEOUT_MS = 5_000;
/** Caps on-demand site reads so repeated high-version claims cannot hammer the site. */
const MIN_REFRESH_INTERVAL_MS = 5_000;

const versionFileSchema = z.object({ version: z.int().positive() });

/**
 * Reads the version file of the published site once a minute and on demand when a client claims a higher version.
 * While the site does not answer, the last version read still counts, and without any the rooms open for every version.
 */
@Injectable()
export class HttpPublishedGameAdapter implements IPublishedGamePort, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HttpPublishedGameAdapter.name);
  private readonly url = process.env.GAME_VERSION_URL?.trim() || (process.env.NODE_ENV === 'production' ? PRODUCTION_URL : '');
  private current: number | null = null;
  private reachable = true;
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight: Promise<number | null> | null = null;
  private lastAttemptAt: number | null = null;

  onModuleInit(): void {
    this.logger.log(`Published game version: ${this.url || 'not checked'}`);
    if (!this.url) {
      return;
    }
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), CHECK_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  version(): number | null {
    return this.current;
  }

  refresh(): Promise<number | null> {
    if (!this.url) {
      return Promise.resolve(this.current);
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    const now = Date.now();
    if (this.lastAttemptAt !== null && now - this.lastAttemptAt < MIN_REFRESH_INTERVAL_MS) {
      return Promise.resolve(this.current);
    }
    this.lastAttemptAt = now;
    const pending = this.check().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = pending;
    return pending;
  }

  private async check(): Promise<number | null> {
    try {
      const response = await fetch(this.url, { cache: 'no-store', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const { version } = versionFileSchema.parse(await response.json());
      if (version !== this.current) {
        this.logger.log(`The site has version ${version} of the game`);
      }
      this.current = version;
      this.reachable = true;
    } catch {
      if (this.reachable) {
        this.logger.warn('The site did not tell the version of the game');
      }
      this.reachable = false;
    }
    return this.current;
  }
}
