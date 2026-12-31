import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { DashboardEventsClient } from './dashboard-events.client.js';
import { HttpHandshakeReporterAdapter } from './http-handshake-reporter.adapter.js';


type Sent = { url: string; body: Record<string, unknown> };

describe('HttpHandshakeReporterAdapter', () => {
  let sent: Sent[];
  let answer: () => Promise<Response>;
  let adapter: HttpHandshakeReporterAdapter | undefined;

  beforeEach(() => {
    rs.useFakeTimers({ now: new Date('2026-12-27T12:00:00Z'), toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    sent = [];
    answer = async () => new Response(null, { status: 204 });
    rs.stubGlobal('fetch', async (url: URL, init: RequestInit) => {
      sent.push({ url: url.href, body: JSON.parse(init.body as string) as Record<string, unknown> });
      return answer();
    });
  });

  afterEach(() => {
    adapter?.onModuleDestroy();
    adapter = undefined;
    rs.useRealTimers();
    rs.unstubAllGlobals();
    rs.unstubAllEnvs();
    rs.restoreAllMocks();
  });

  function start(enabled: string, url: string): HttpHandshakeReporterAdapter {
    rs.stubEnv('DASHBOARD_ENABLED', enabled);
    rs.stubEnv('DASHBOARD_URL', url);
    const dashboard = new DashboardEventsClient();
    dashboard.onModuleInit();
    adapter = new HttpHandshakeReporterAdapter(dashboard);
    return adapter;
  }

  const settle = () => rs.advanceTimersByTimeAsync(0);

  it('should post each handshake with its path to the events of the dashboard', async () => {
    const reporter = start('true', 'http://dashboard.test:3301/');

    reporter.report({ id: 'a', relayed: false });
    reporter.report({ id: 'b', relayed: true });
    await settle();

    const event = { type: 'handshake', project: 'game', occurredAt: '2026-12-27T12:00:00.000Z' };
    expect(sent).toEqual([
      { url: 'http://dashboard.test:3301/events', body: { ...event, id: 'a', path: 'direct' } },
      { url: 'http://dashboard.test:3301/events', body: { ...event, id: 'b', path: 'relay' } },
    ]);
  });

  it.each([
    ['the switch is off', 'false', 'http://dashboard.test:3301'],
    ['the switch is missing', '', 'http://dashboard.test:3301'],
    ['the address is missing', 'true', ''],
    ['the address is not http', 'true', 'ftp://dashboard.test'],
    ['the address is not a URL', 'true', 'dashboard'],
  ])('should send nothing when %s', async (_case, enabled, url) => {
    start(enabled, url).report({ id: 'a', relayed: false });
    await settle();

    expect(sent).toEqual([]);
  });

  it('should warn when it is on without a valid address', () => {
    const warn = rs.spyOn(Logger.prototype, 'warn');

    start('true', '');

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('DASHBOARD_URL'));
  });

  it.each([
    ['cannot be reached', () => Promise.reject(new Error('down'))],
    ['answers with an error', () => Promise.resolve(new Response('error', { status: 502 }))],
  ])('should keep the handshakes and send them 30 seconds later when the dashboard %s', async (_case, failure) => {
    const reporter = start('true', 'http://dashboard.test:3301');
    answer = failure;
    reporter.report({ id: 'a', relayed: false });
    await settle();
    reporter.report({ id: 'b', relayed: false });
    await settle();
    expect(sent.map(({ body }) => body.id)).toEqual(['a']);

    answer = async () => new Response(null, { status: 204 });
    await rs.advanceTimersByTimeAsync(30_000);

    expect(sent.map(({ body }) => body.id)).toEqual(['a', 'a', 'b']);
    expect(sent[1]!.body.occurredAt).toBe('2026-12-27T12:00:00.000Z');
  });

  it('should drop an event the dashboard refuses and go on with the next', async () => {
    const reporter = start('true', 'http://dashboard.test:3301');
    answer = async () => new Response(null, { status: 400 });

    reporter.report({ id: 'a', relayed: false });
    reporter.report({ id: 'b', relayed: false });
    await settle();

    expect(sent.map(({ body }) => body.id)).toEqual(['a', 'b']);
  });

  it('should hold no more than 500 handshakes and forget them when the server stops', async () => {
    const reporter = start('true', 'http://dashboard.test:3301');
    answer = () => Promise.reject(new Error('down'));
    for (let index = 0; index < 600; index += 1) {
      reporter.report({ id: String(index), relayed: false });
    }
    await settle();
    answer = async () => new Response(null, { status: 204 });
    await rs.advanceTimersByTimeAsync(30_000);
    expect(sent).toHaveLength(501);

    answer = () => Promise.reject(new Error('down'));
    reporter.report({ id: 'late', relayed: false });
    await settle();
    reporter.onModuleDestroy();
    await rs.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(502);
  });
});
