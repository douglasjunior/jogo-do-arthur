import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { DashboardEventsClient } from './dashboard-events.client.js';
import { HttpRoomsReporterAdapter } from './http-rooms-reporter.adapter.js';


describe('HttpRoomsReporterAdapter', () => {
  beforeEach(() => {
    rs.stubEnv('DASHBOARD_ENABLED', 'true');
    rs.stubEnv('DASHBOARD_URL', ' https://dashboard.test/ ');
  });

  afterEach(() => {
    rs.unstubAllEnvs();
    rs.unstubAllGlobals();
  });

  it('should post only the active room reading and accept a 204', async () => {
    const fetch = rs.fn(async () => new Response(null, { status: 204 }));
    rs.stubGlobal('fetch', fetch);
    const reporter = new HttpRoomsReporterAdapter(new DashboardEventsClient());

    expect(reporter.enabled).toBe(true);
    await reporter.report(0);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(new URL('https://dashboard.test/events'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"type":"rooms","project":"game","active":0}',
      redirect: 'manual',
      signal: expect.any(AbortSignal),
    });
  });

  it('should reject a response other than 204', async () => {
    rs.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
    const reporter = new HttpRoomsReporterAdapter(new DashboardEventsClient());

    await expect(reporter.report(2)).rejects.toThrow('200');
  });

  it('should reject with no answer on a network failure', async () => {
    rs.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    const reporter = new HttpRoomsReporterAdapter(new DashboardEventsClient());

    await expect(reporter.report(2)).rejects.toThrow('no answer');
  });

  it('should disable sending when dashboard events are off', async () => {
    rs.stubEnv('DASHBOARD_ENABLED', 'false');
    const fetch = rs.fn();
    rs.stubGlobal('fetch', fetch);
    const reporter = new HttpRoomsReporterAdapter(new DashboardEventsClient());

    expect(reporter.enabled).toBe(false);
    await expect(reporter.report(2)).rejects.toThrow('no answer');
    expect(fetch).not.toHaveBeenCalled();
  });
});
