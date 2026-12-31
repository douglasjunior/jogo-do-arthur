import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';

import type { Handshake, IHandshakeReporterPort } from '../ports/handshake-reporter.port.js';

import { DashboardEventsClient } from './dashboard-events.client.js';


const RETRY_DELAY_MS = 30_000;
const MAX_QUEUED = 500;

type HandshakeEvent = {
  readonly type: 'handshake';
  readonly id: string;
  readonly project: 'game';
  readonly path: 'direct' | 'relay';
  readonly occurredAt: string;
};

/**
 * Sends the handshakes to the private dashboard, one at a time, when `DASHBOARD_ENABLED` is `true` and `DASHBOARD_URL`
 * is set. The ones that fail wait in memory for the next attempt, up to a limit, and are lost on a restart.
 */
@Injectable()
export class HttpHandshakeReporterAdapter implements IHandshakeReporterPort, OnModuleDestroy {
  private readonly logger = new Logger(HttpHandshakeReporterAdapter.name);
  private readonly queue: HandshakeEvent[] = [];
  private sending = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly dashboard: DashboardEventsClient) {}

  onModuleDestroy(): void {
    this.queue.length = 0;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  report({ id, relayed }: Handshake): void {
    if (!this.dashboard.enabled || this.queue.length >= MAX_QUEUED) {
      return;
    }
    this.queue.push({ type: 'handshake', id, project: 'game', path: relayed ? 'relay' : 'direct', occurredAt: new Date().toISOString() });
    if (!this.sending && !this.retryTimer) {
      void this.sendQueue();
    }
  }

  private async sendQueue(): Promise<void> {
    this.sending = true;
    while (this.queue.length > 0) {
      const status = await this.dashboard.post(this.queue[0]!);
      if (status === null || status >= 500) {
        this.logger.warn(`The dashboard did not take ${this.queue.length} events: ${status ?? 'no answer'}`);
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          void this.sendQueue();
        }, RETRY_DELAY_MS);
        break;
      }
      if (status >= 300) {
        this.logger.warn(`The dashboard refused an event: ${status}`);
      }
      this.queue.shift();
    }
    this.sending = false;
  }
}
