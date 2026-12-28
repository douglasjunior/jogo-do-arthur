import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HttpPublishedGameAdapter } from './http-published-game.adapter.js';


describe('HttpPublishedGameAdapter', () => {
  let asked: string[];
  let answer: () => Promise<Response>;
  let adapter: HttpPublishedGameAdapter | undefined;

  beforeEach(() => {
    rs.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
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
    expect(asked).toEqual(['http://site.test/version.json']);
  });

  it('should follow a new publish within a minute', async () => {
    const game = await start('http://site.test/version.json');
    answer = async () => Response.json({ version: 54 });

    await rs.advanceTimersByTimeAsync(60_000);

    expect(game.version()).toBe(54);
  });

  it('should ask the published site in production', async () => {
    await start('', 'production');

    expect(asked).toEqual(['https://karthurgame.com/version.json']);
  });

  it('should ask nothing outside production without an address', async () => {
    const game = await start('');
    await rs.advanceTimersByTimeAsync(60_000);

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
