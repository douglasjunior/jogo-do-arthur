import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, rs } from '@rstest/core';
import { createHmac } from 'node:crypto';

import { IceServersService } from './ice-servers.service.js';


describe('IceServersService', () => {
  afterEach(() => {
    rs.useRealTimers();
    rs.unstubAllEnvs();
    rs.restoreAllMocks();
  });

  it('should return default STUN servers and no TURN when unconfigured', () => {
    const log = rs.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const service = new IceServersService();
    service.onModuleInit();

    expect(service.stunOnly()).toEqual([{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]);
    expect(service.forTurn('device-1')).toBeUndefined();
    expect(log).toHaveBeenCalledWith('TURN relay: off');
  });

  it('should issue HMAC-SHA1 TURN credentials valid for two hours by default', () => {
    rs.useFakeTimers({ toFake: ['Date'] });
    rs.setSystemTime(1_700_000_000_000);
    rs.stubEnv('STUN_URLS', ' stun:a.example:3478 , ');
    rs.stubEnv('TURN_URLS', 'turn:relay.example:3478?transport=udp, turn:relay.example:3478?transport=tcp');
    rs.stubEnv('TURN_SECRET', 'super-secret');
    rs.stubEnv('TURN_TTL_SECONDS', 'invalid');
    const log = rs.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const service = new IceServersService();
    service.onModuleInit();

    const servers = service.forTurn('dev-42');
    const expectedUsername = `${1_700_000_000 + 7_200}:dev-42`;
    const expectedCredential = createHmac('sha1', 'super-secret').update(expectedUsername).digest('base64');

    expect(servers).toEqual([
      { urls: ['stun:a.example:3478'] },
      {
        urls: ['turn:relay.example:3478?transport=udp', 'turn:relay.example:3478?transport=tcp'],
        username: expectedUsername,
        credential: expectedCredential,
      },
    ]);
    expect(log).toHaveBeenCalledWith('TURN relay: turn:relay.example:3478?transport=udp, turn:relay.example:3478?transport=tcp');
  });

  it('should use custom TURN_TTL_SECONDS when positive integer', () => {
    rs.useFakeTimers({ toFake: ['Date'] });
    rs.setSystemTime(1_700_000_000_000);
    rs.stubEnv('TURN_URLS', 'turn:relay.example:3478');
    rs.stubEnv('TURN_SECRET', 'secret');
    rs.stubEnv('TURN_TTL_SECONDS', '600');

    const service = new IceServersService();
    const servers = service.forTurn('dev-1');
    expect(servers?.[1]?.username).toBe(`${1_700_000_600}:dev-1`);
  });
});
