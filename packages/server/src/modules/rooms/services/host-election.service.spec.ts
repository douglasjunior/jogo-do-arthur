import { describe, expect, it } from '@rstest/core';

import type { PeerLink, Room, RoomDevice } from '../models/room.model.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { HostElectionService } from './host-election.service.js';


function makeDevice(id: string, online = true, peers: [string, PeerLink][] = [], version = 1): RoomDevice {
  return {
    id,
    seats: 1,
    page: 1,
    version,
    tokenHash: `hash-${id}`,
    socket: online ? new FakeRoomSocket() : null,
    synced: false,
    peers: new Map(peers),
    disconnectTimer: null,
  };
}

function makeRoom(devices: RoomDevice[], hostId = devices[0]!.id): Room {
  return {
    code: 'BCDFGH',
    karts: 10,
    isPublic: true,
    version: 1,
    epoch: 1,
    hostId,
    ownerId: devices[0]!.id,
    devices,
    hostMissingReports: new Map(),
  };
}

describe('HostElectionService', () => {
  const service = new HostElectionService();

  it('should return undefined when no other online candidate exists', () => {
    const room = makeRoom([makeDevice('a', true), makeDevice('b', false)]);
    expect(service.selectNextHost(room)).toBeUndefined();
  });

  it('should prefer the candidate with more direct links over relayed links', () => {
    const a = makeDevice('a');
    const b = makeDevice('b', true, [
      ['c', { pingMs: 10, relayed: true }],
      ['d', { pingMs: 10, relayed: true }],
    ]);
    const c = makeDevice('c', true, [['d', { pingMs: 40, relayed: false }]]);
    const d = makeDevice('d');
    const room = makeRoom([a, b, c, d], 'a');

    expect(service.selectNextHost(room)?.id).toBe('c');
  });

  it('should break direct-link ties by total reachable peers, then lowest worst ping, then joining order', () => {
    const host = makeDevice('host');
    const b = makeDevice('b', true, [
      ['c', { pingMs: 50, relayed: false }],
      ['d', { pingMs: 80, relayed: true }],
    ]);
    const c = makeDevice('c', true, [['b', { pingMs: 50, relayed: false }]]);
    const d = makeDevice('d', true, [['b', { pingMs: 60, relayed: true }]]);
    const room1 = makeRoom([host, c, b, d], 'host');
    expect(service.selectNextHost(room1)?.id).toBe('b');

    const host2 = makeDevice('host', true, [['e', { pingMs: 10, relayed: true }]]);
    const e = makeDevice('e', true, [['host', { pingMs: 50, relayed: false }]]);
    const f = makeDevice('f', true, [['host', { pingMs: 20, relayed: false }]]);
    const room2 = makeRoom([host2, e, f], 'host');
    expect(service.selectNextHost(room2)?.id).toBe('f');

    const h = makeDevice('h', true, [['host', { pingMs: 30, relayed: false }]]);
    const i = makeDevice('i', true, [['host', { pingMs: 30, relayed: false }]]);
    const room3 = makeRoom([host, h, i], 'host');
    expect(service.selectNextHost(room3)?.id).toBe('h');
  });

  it('should count a link when either side reported it and prefer direct over relayed on asymmetry', () => {
    const host = makeDevice('host');
    const b = makeDevice('b', true, [['c', { pingMs: 40, relayed: true }]]);
    const c = makeDevice('c', true, [['b', { pingMs: 25, relayed: false }]]);
    const d = makeDevice('d');
    const room = makeRoom([host, d, b, c], 'host');

    // Both b and c have 1 direct link (b-c is direct because c reported !relayed); b joined before c.
    expect(service.selectNextHost(room)?.id).toBe('b');
  });

  it('should replace host on missing reports when more than half of other online devices reported within 5 seconds', () => {
    const room = makeRoom([makeDevice('a'), makeDevice('b'), makeDevice('c'), makeDevice('d')], 'a');
    room.hostMissingReports.set('b', 10_000);
    expect(service.shouldReplaceHostOnMissing(room, 12_000)).toBe(false);

    room.hostMissingReports.set('c', 11_000);
    expect(service.shouldReplaceHostOnMissing(room, 12_000)).toBe(true);

    // Expire b's report (> 5s old), leaving only c (1 of 3 <= half)
    expect(service.shouldReplaceHostOnMissing(room, 15_500)).toBe(false);
    expect(room.hostMissingReports.has('b')).toBe(false);
  });

  it('should replace an offline host with a single missing report and prune invalid reporters', () => {
    const room = makeRoom([makeDevice('a', false), makeDevice('b', true), makeDevice('c', true)], 'a');
    room.hostMissingReports.set('a', 10_000);
    room.hostMissingReports.set('ghost', 10_000);
    expect(service.shouldReplaceHostOnMissing(room, 10_000)).toBe(false);

    room.hostMissingReports.set('b', 10_000);
    expect(service.shouldReplaceHostOnMissing(room, 10_000)).toBe(true);
  });

  it('should prefer candidates on the outgoing host version and fall back when none match', () => {
    const host = makeDevice('host', true, [], 2);
    const newerWithLinks = makeDevice('newer', true, [['same', { pingMs: 10, relayed: false }]], 3);
    const sameVersion = makeDevice('same', true, [], 2);
    const room = makeRoom([host, newerWithLinks, sameVersion], 'host');

    expect(service.selectNextHost(room)?.id).toBe('same');

    const onlyDifferent = makeRoom([host, newerWithLinks], 'host');
    expect(service.selectNextHost(onlyDifferent)?.id).toBe('newer');

    const afterRemoval = makeRoom([newerWithLinks, sameVersion], 'host');
    expect(service.selectNextHost(afterRemoval, 2)?.id).toBe('same');
    expect(service.selectNextHost(afterRemoval)?.id).toBe('newer');
  });
});
