import { Injectable } from '@nestjs/common';

import type { IRoomsReporterPort } from '../ports/rooms-reporter.port.js';

import { DashboardEventsClient } from './dashboard-events.client.js';


@Injectable()
export class HttpRoomsReporterAdapter implements IRoomsReporterPort {
  constructor(private readonly dashboard: DashboardEventsClient) {}

  get enabled(): boolean {
    return this.dashboard.enabled;
  }

  async report(active: number): Promise<void> {
    const status = await this.dashboard.post({ type: 'rooms', project: 'game', active });
    if (status !== 204) {
      throw new Error(`The dashboard did not take the active room count: ${status ?? 'no answer'}`);
    }
  }
}
