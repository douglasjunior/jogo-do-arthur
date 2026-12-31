import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';


const REQUEST_TIMEOUT_MS = 5_000;

@Injectable()
export class DashboardEventsClient implements OnModuleInit {
  private readonly logger = new Logger(DashboardEventsClient.name);
  private readonly requested = process.env.DASHBOARD_ENABLED?.trim() === 'true';
  private readonly endpoint = this.parseEndpoint(process.env.DASHBOARD_URL);

  get enabled(): boolean {
    return this.requested && this.endpoint !== null;
  }

  onModuleInit(): void {
    if (this.requested && !this.endpoint) {
      this.logger.warn('Dashboard events: off, because DASHBOARD_URL is not an http(s) address');
      return;
    }
    this.logger.log(`Dashboard events: ${this.enabled ? 'on' : 'off'}`);
  }

  async post(event: object): Promise<number | null> {
    if (!this.requested || !this.endpoint) {
      return null;
    }
    try {
      const response = await fetch(this.endpoint, {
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
