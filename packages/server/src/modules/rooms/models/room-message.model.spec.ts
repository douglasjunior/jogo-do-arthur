import { describe, expect, it } from '@rstest/core';

import { parseClientMessage } from './room-message.model.js';


describe('parseClientMessage', () => {
  it.each([
    { type: 'rooms.watch' },
    { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 },
    { type: 'room.create', karts: 6, isPublic: false, version: 2, seats: 2 },
    { type: 'room.join', version: 1, code: 'bcdfgh', seats: 1 },
    { type: 'room.rejoin', version: 1, code: 'BCDFGH', deviceId: 'dev-1', token: 'tok-1', reloaded: false },
    { type: 'room.leave' },
    { type: 'page.closing' },
    { type: 'signal.send', to: 'dev-2', page: 1, signal: { kind: 'offer', sdp: 'v=0' } },
    { type: 'signal.send', to: 'dev-2', page: 1, signal: { kind: 'answer', sdp: 'v=0' } },
    { type: 'signal.send', to: 'dev-2', page: 1, signal: { kind: 'candidate', candidate: 'cand', mid: '0' } },
    { type: 'signal.send', to: 'dev-2', page: 1, signal: { kind: 'candidate', candidate: '', mid: null } },
    { type: 'peers.report', peers: [{ deviceId: 'dev-2', pingMs: 24.5, relayed: false }] },
    { type: 'host.missing', epoch: 1 },
    { type: 'host.handover', epoch: 3 },
    { type: 'turn.request' },
  ])('should accept valid client message %o', (payload) => {
    expect(parseClientMessage(payload)).toEqual({ ok: true, value: payload });
  });

  it.each([
    null,
    'raw text',
    {},
    { type: 'unknown' },
    { type: 'room.create', version: 1, seats: 1, isPublic: true },
    { type: 'room.create', version: 1, seats: 1, karts: 8, isPublic: true },
    { type: 'room.create', version: 1, seats: 1, karts: 6 },
    { type: 'room.create', karts: 6, isPublic: true, version: 0, seats: 1 },
    { type: 'room.create', karts: 6, isPublic: true, version: 1.5, seats: 1 },
    { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 3 },
    { type: 'room.join', version: 1, code: '', seats: 1 },
    { type: 'room.rejoin', version: 1, code: 'BCDFGH', deviceId: '', token: 'tok', reloaded: false },
    { type: 'signal.send', to: 'dev-2', page: 1, signal: { kind: 'offer', sdp: '' } },
    { type: 'peers.report', peers: [{ deviceId: 'dev-2', pingMs: -1, relayed: false }] },
    { type: 'peers.report', peers: Array.from({ length: 10 }, (_, i) => ({ deviceId: `d${i}`, pingMs: 10, relayed: false })) },
    { type: 'host.missing', epoch: 0 },
    { type: 'host.handover', epoch: -1 },
  ])('should reject invalid payload %o', (payload) => {
    expect(parseClientMessage(payload)).toEqual({ ok: false });
  });
});
