import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HttpPublishedGameAdapter } from './http-published-game.adapter.js';


describe('HttpPublishedGameAdapter', () => {
  let asked: string[];
  let answer: () => Promise<Response>;
  let adapter: HttpPublishedGameAdapter | undefined;

  beforeEach(() => {
    rs.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    rs.setSystemTime(1_000_000);
    asked = [];
    answer = async () => Response.json({ version: 53 });
    rs.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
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

  async function start(url: string, environment = 'test'): Promise<HttpPublishedGameAdapter> {
    rs.stubEnv('GAME_VERSION_URL', url);
    rs.stubEnv('NODE_ENV', environment);
    adapter = new HttpPublishedGameAdapter();
    adapter.onModuleInit();
    await rs.advanceTimersByTimeAsync(0);
    return adapter;
  }

  it('should know the version of the site as soon as it answers', async () => {
    const game = await start('http://site.test/version.json');

    expect(game.version()).toBe(53);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toBe('http://site.test/version.json');
  });

  it('should follow a new publish within a minute', async () => {
    const game = await start('http://site.test/version.json');
    answer = async () => Response.json({ version: 54 });

    await rs.advanceTimersByTimeAsync(60_000);

    expect(game.version()).toBe(54);
    expect(asked).toHaveLength(2);
  });

  it('should share one in-flight refresh across callers and throttle refreshes to at most once every 5 seconds', async () => {
    const game = await start('http://site.test/version.json');
    expect(asked).toHaveLength(1);

    // Within 5 s of the initial read, refresh returns the cached version without hitting the site.
    answer = async () => Response.json({ version: 54 });
    expect(await game.refresh()).toBe(53);
    expect(asked).toHaveLength(1);

    // After 5 s, concurrent callers share one in-flight request.
    rs.setSystemTime(1_005_000);
    let resolveFetch!: (response: Response) => void;
    answer = () => new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    const first = game.refresh();
    const second = game.refresh();
    expect(asked).toHaveLength(2);
    resolveFetch(Response.json({ version: 54 }));
    expect(await Promise.all([first, second])).toEqual([54, 54]);
    expect(game.version()).toBe(54);

    // Immediately after, another refresh is throttled until 5 s have passed.
    answer = async () => Response.json({ version: 55 });
    rs.setSystemTime(1_009_999);
    expect(await game.refresh()).toBe(54);
    expect(asked).toHaveLength(2);

    rs.setSystemTime(1_010_000);
    expect(await game.refresh()).toBe(55);
    expect(asked).toHaveLength(3);
  });

  it('should ask the published site in production', async () => {
    await start('', 'production');

    expect(asked).toHaveLength(1);
    expect(asked[0]).toBe('https://karthurgame.com/version.json');
  });

  it('should ask nothing outside production without an address', async () => {
    const game = await start('');
    await rs.advanceTimersByTimeAsync(60_000);

    expect(await game.refresh()).toBeNull();
    expect(asked).toEqual([]);
    expect(game.version()).toBeNull();
  });

  it.each([
    ['cannot be reached', () => Promise.reject(new Error('down'))],
    ['answers with a page', () => Promise.resolve(new Response('<html></html>', { status: 404 }))],
    ['answers with something else', () => Promise.resolve(Response.json({ version: 'new' }))],
  ])('should keep the last version and warn once when the site %s', async (_case, failure) => {
    const warn = rs.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const game = await start('http://site.test/version.json');
    answer = failure;

    await rs.advanceTimersByTimeAsync(120_000);

    expect(asked).toHaveLength(3);
    expect(game.version()).toBe(53);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
