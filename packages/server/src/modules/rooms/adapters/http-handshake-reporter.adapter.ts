import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import type { Handshake, IHandshakeReporterPort } from '../ports/handshake-reporter.port.js';


const REQUEST_TIMEOUT_MS = 5_000;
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
export class HttpHandshakeReporterAdapter implements IHandshakeReporterPort, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HttpHandshakeReporterAdapter.name);
  private readonly enabled = process.env.DASHBOARD_ENABLED?.trim() === 'true';
  private readonly endpoint = this.parseEndpoint(process.env.DASHBOARD_URL);
  private readonly queue: HandshakeEvent[] = [];
  private sending = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  onModuleInit(): void {
    if (this.enabled && !this.endpoint) {
      this.logger.warn('Dashboard events: off, because DASHBOARD_URL is not an http(s) address');
      return;
    }
    this.logger.log(`Dashboard events: ${this.enabled ? 'on' : 'off'}`);
  }

  onModuleDestroy(): void {
    this.queue.length = 0;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  report({ id, relayed }: Handshake): void {
    if (!this.enabled || !this.endpoint || this.queue.length >= MAX_QUEUED) {
      return;
    }
    this.queue.push({ type: 'handshake', id, project: 'game', path: relayed ? 'relay' : 'direct', occurredAt: new Date().toISOString() });
    if (!this.sending && !this.retryTimer) {
      void this.sendQueue(this.endpoint);
    }
  }

  private async sendQueue(endpoint: URL): Promise<void> {
    this.sending = true;
    while (this.queue.length > 0) {
      const status = await this.post(endpoint, this.queue[0]!);
      if (status === null || status >= 500) {
        this.logger.warn(`The dashboard did not take ${this.queue.length} events: ${status ?? 'no answer'}`);
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          void this.sendQueue(endpoint);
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

  private async post(endpoint: URL, event: HandshakeEvent): Promise<number | null> {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      await response.body?.cancel();
      return response.status;
    } catch {
      return null;
    }
  }

  private parseEndpoint(raw: string | undefined): URL | null {
    const base = raw?.trim().replace(/\/+$/, '');
    if (!base || !URL.canParse(base)) {
      return null;
    }
    const url = new URL(`${base}/events`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  }
}
