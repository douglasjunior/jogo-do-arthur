import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createRoom } from '../src/net/room.js';
import { createFakeWebSocketClass, createFakeWindow } from './fakes.js';

describe('room', () => {
  beforeEach(() => {
    rs.useFakeTimers();
  });

  afterEach(() => {
    rs.useRealTimers();
  });

  it('picks the production or local URL based on page host and supports overrides', async () => {
    const prodWs = createFakeWebSocketClass();
    const prod = createRoom({
      version: 2,
      seats: 1,
      WebSocket: prodWs.FakeWebSocket,
      window: createFakeWindow('douglasjunior.work'),
    });
    const p1 = prod.create(6, true);
    expect(prodWs.instances[0].url).toBe('wss://jogo-do-arthur-sala.arc.douglasjunior.work/rooms');
    prod.leave();
    await expect(p1).rejects.toThrow('room-left');

    for (const [host, expected] of [
      ['localhost', 'ws://localhost:3200/rooms'],
      ['127.0.0.1', 'ws://127.0.0.1:3200/rooms'],
      ['::1', 'ws://[::1]:3200/rooms'],
      ['10.0.0.5', 'ws://10.0.0.5:3200/rooms'],
      ['192.168.1.42', 'ws://192.168.1.42:3200/rooms'],
      ['172.16.0.9', 'ws://172.16.0.9:3200/rooms'],
      ['ipad.local', 'ws://ipad.local:3200/rooms'],
      ['', 'wss://jogo-do-arthur-sala.arc.douglasjunior.work/rooms'],
    ]) {
      const ws = createFakeWebSocketClass();
      const room = createRoom({
        version: 2,
        WebSocket: ws.FakeWebSocket,
        window: createFakeWindow(host),
      });
      const pending = room.create(6, true);
      expect(ws.instances[0].url).toBe(expected);
      room.leave();
      await expect(pending).rejects.toThrow('room-left');
    }
  });

  it('creates, joins, relays messages, and leaves cleanly', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    const win = createFakeWindow('localhost');
    const states = [];
    const signals = [];
    const turns = [];
    const errors = [];

    const room = createRoom({
      version: 2,
      seats: 2,
      WebSocket: FakeWebSocket,
      window: win,
      onState: (s) => states.push(s),
      onSignal: (from, sig) => signals.push([from, sig]),
      onTurn: (servers) => turns.push(servers),
      onError: (code) => errors.push(code),
    });

    const joinedPromise = room.join(' bcdfgh ');
    const ws = instances[0];
    ws.triggerOpen();
    expect(ws.sent[0]).toEqual({ type: 'room.join', version: 2, code: 'BCDFGH', seats: 2 });

    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-1',
      token: 'tok-1',
      iceServers: [{ urls: ['stun:a'] }],
    });
    const joined = await joinedPromise;
    expect(joined).toEqual({ code: 'BCDFGH', deviceId: 'dev-1', iceServers: [{ urls: ['stun:a'] }] });
    expect(room.code).toBe('BCDFGH');
    expect(room.deviceId).toBe('dev-1');
    expect(room.iceServers).toEqual([{ urls: ['stun:a'] }]);

    const stateMsg = {
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [{ id: 'dev-1', seats: 2, online: true, page: 1, version: 2 }],
    };
    ws.triggerMessage(stateMsg);
    const moreDevices = Array.from({ length: 6 }, (_, i) => ({ ...stateMsg.devices[0], id: `dev-${i + 2}` }));
    for (const patch of [{ karts: undefined }, { karts: 8 }, { karts: 10, epoch: 2 },
      { devices: [...stateMsg.devices, ...moreDevices] }, { devices: [...stateMsg.devices, ...moreDevices.slice(0, 3)] }, { epoch: 0 }, { epoch: 1.5 }, { hostId: 'dev-2' }, { devices: null },
      { version: 0 }, { devices: [{ ...stateMsg.devices[0], version: undefined }] }, { devices: [null] }, { devices: [] }, { devices: [...stateMsg.devices, ...stateMsg.devices] }])
      ws.triggerMessage({ ...stateMsg, ...patch });
    const own = { ...stateMsg.devices[0], updating: false };
    expect(states).toEqual([{ ...stateMsg, devices: [own] }]);

    // A device on another version of the game counts as away. One that dropped is not updating anything.
    const other = { id: 'dev-2', seats: 1, online: true, page: 1, version: 3 }, dropped = { ...other, id: 'dev-3', online: false };
    ws.triggerMessage({ ...stateMsg, version: 3, devices: [...stateMsg.devices, other, dropped] });
    expect(room.state.version).toBe(3);
    expect(room.state.devices).toEqual([own, { ...other, online: false, updating: true }, { ...dropped, updating: false }]);

    ws.triggerMessage({ type: 'signal.received', from: 'dev-2', signal: { kind: 'offer', sdp: 'v=0' } });
    expect(signals).toEqual([['dev-2', { kind: 'offer', sdp: 'v=0' }]]);

    ws.triggerMessage({ type: 'turn.credentials', iceServers: [{ urls: ['turn:t'] }] });
    expect(turns).toEqual([[{ urls: ['turn:t'] }]]);

    // Malformed payloads are ignored silently.
    ws.triggerRawMessage(12345);
    ws.triggerMessage('not-json{');
    ws.triggerMessage({ nope: true });

    expect(room.sendSignal('dev-2', 3, { kind: 'answer', sdp: 'v=0' })).toBe(true);
    expect(room.reportPeers([{ deviceId: 'dev-2', pingMs: 12, relayed: false }])).toBe(true);
    expect(room.requestTurn()).toBe(true);
    expect(ws.sent.slice(1)).toEqual([
      { type: 'signal.send', to: 'dev-2', page: 3, signal: { kind: 'answer', sdp: 'v=0' } },
      { type: 'peers.report', peers: [{ deviceId: 'dev-2', pingMs: 12, relayed: false }] },
      { type: 'turn.request' },
    ]);

    // A page kept in memory says nothing. One that closes may be reloading, so it does not leave the room.
    win.dispatch('pagehide', { persisted: true });
    expect(ws.sent.filter((m) => m.type === 'page.closing')).toHaveLength(0);
    win.dispatch('pagehide', { persisted: false });
    expect(ws.sent.filter((m) => m.type === 'page.closing')).toHaveLength(1);

    room.leave();
    expect(ws.closed).toBe(true);
    expect(win.listenerCount('pagehide')).toBe(0);
    expect(room.sendSignal('dev-2', 3, { kind: 'answer', sdp: 'v=0' })).toBe(false);
    // Calling leave again is a no-op; connecting after leave rejects.
    room.leave();
    await expect(room.create(6, true)).rejects.toThrow('room-closed');
    expect(errors).toEqual([]);
  });

  it('rejects initial join on server error or premature close', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    const errors = [];
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
      onError: (c) => errors.push(c),
    });

    const p1 = room.join('BCDFGH');
    instances[0].triggerOpen();
    instances[0].triggerMessage({ type: 'error', code: 'room-not-found' });
    await expect(p1).rejects.toThrow('room-not-found');
    expect(errors).toEqual(['room-not-found']);

    const p2 = room.create(6, true);
    instances[1].triggerError();
    instances[1].triggerClose();
    await expect(p2).rejects.toThrow('connection-closed');
    room.leave();
  });

  it('rejoins with exponential backoff up to 5 s and recovers', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    let now = 1000;
    const lost = [];
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
      now: () => now,
      onLost: (r) => lost.push(r),
    });

    const p = room.create(6, true);
    instances[0].triggerOpen();
    instances[0].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p;

    // Unexpected drop -> retry after 500 ms.
    instances[0].triggerClose();
    expect(instances).toHaveLength(1);

    now += 500;
    rs.advanceTimersByTime(500);
    expect(instances).toHaveLength(2);
    instances[1].triggerOpen();
    expect(instances[1].sent[0]).toEqual({
      type: 'room.rejoin',
      version: 2,
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      reloaded: false,
    });

    // Drop again -> next backoff is 1000 ms.
    instances[1].triggerClose();
    now += 999;
    rs.advanceTimersByTime(999);
    expect(instances).toHaveLength(2);
    now += 1;
    rs.advanceTimersByTime(1);
    expect(instances).toHaveLength(3);

    // Succeed on rejoin.
    instances[2].triggerOpen();
    instances[2].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [{ urls: ['stun:new'] }],
    });
    expect(room.iceServers).toEqual([{ urls: ['stun:new'] }]);

    // Even after 2 minutes pass, room is not lost because rejoin succeeded.
    now += 150_000;
    rs.advanceTimersByTime(150_000);
    expect(lost).toEqual([]);
    room.leave();
  });

  it('reports room lost after 2 minutes of failed rejoins or on fatal rejoin errors', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    let now = 0;
    const lost = [];
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
      now: () => now,
      onLost: (r) => lost.push(r),
    });

    const p = room.create(6, true);
    instances[0].triggerOpen();
    instances[0].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p;

    instances[0].triggerClose();

    // Advance through the full 2-minute window, closing each attempt.
    for (let step = 0; step < 30; step++) {
      now += 5000;
      rs.advanceTimersByTime(5000);
      const latest = instances[instances.length - 1];
      if (!latest.closed && latest.readyState !== 3) latest.triggerClose();
    }
    expect(lost).toEqual(['timeout']);

    // Fatal rejoin error: rejoin-refused / room-not-found stops immediately.
    const ws2 = createFakeWebSocketClass();
    const lost2 = [];
    const room2 = createRoom({
      version: 2,
      WebSocket: ws2.FakeWebSocket,
      window: createFakeWindow(),
      onLost: (r) => lost2.push(r),
    });
    const p2 = room2.create(6, true);
    ws2.instances[0].triggerOpen();
    ws2.instances[0].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p2;

    ws2.instances[0].triggerClose();
    rs.advanceTimersByTime(500);
    ws2.instances[1].triggerOpen();
    ws2.instances[1].triggerMessage({ type: 'error', code: 'rejoin-refused' });
    expect(lost2).toEqual(['rejoin-refused']);
    expect(ws2.instances[1].closed).toBe(true);
  });

  it('ignores events from sockets that were already replaced', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    const states = [];
    const lost = [];
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
      onState: (s) => states.push(s),
      onLost: (r) => lost.push(r),
    });

    const p = room.create(6, true);
    const first = instances[0];
    first.triggerOpen();
    first.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p;

    // Trigger drop and open a replacement socket.
    first.triggerClose();
    rs.advanceTimersByTime(500);
    const second = instances[1];
    second.triggerOpen();
    second.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });

    // Late events from the old socket must be completely ignored.
    first.triggerOpen();
    first.triggerMessage({ type: 'room.state', karts: 6, isPublic: true, code: 'STALE', version: 2, epoch: 99, hostId: 'x', ownerId: 'x', devices: [] });
    first.triggerClose();

    expect(states).toEqual([]);
    expect(lost).toEqual([]);
    room.leave();
  });

  it('times out sockets stuck in CONNECTING after 8 s for both initial connect and rejoin', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
    });

    // Initial create stuck in CONNECTING rejects after 8 s.
    const p1 = room.create(6, true);
    rs.advanceTimersByTime(7999);
    expect(instances[0].closed).toBe(false);
    rs.advanceTimersByTime(1);
    await expect(p1).rejects.toThrow('connection-closed');
    expect(instances[0].closed).toBe(true);

    // Join succeeds, then drops; rejoin socket stuck in CONNECTING times out after 8 s and advances to next attempt.
    const p2 = room.create(6, true);
    instances[1].triggerOpen();
    instances[1].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p2;

    instances[1].triggerClose();
    rs.advanceTimersByTime(500);
    expect(instances).toHaveLength(3);

    // Rejoin socket never opens -> closed at 8 s, then next rejoin attempt opens after 1 s backoff.
    rs.advanceTimersByTime(8000);
    expect(instances[2].closed).toBe(true);
    rs.advanceTimersByTime(1000);
    expect(instances).toHaveLength(4);

    room.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('replaces a suspected dead socket via reconnect() at most once every 10 s and fires onRejoined', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    let now = 10_000;
    let rejoinedCount = 0;
    const room = createRoom({
      version: 2,
      WebSocket: FakeWebSocket,
      window: createFakeWindow(),
      now: () => now,
      onRejoined: () => rejoinedCount++,
    });

    // Before joining, reconnect is a no-op.
    expect(room.reconnect()).toBe(false);

    const p = room.create(6, true);
    instances[0].triggerOpen();
    instances[0].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    await p;
    expect(rejoinedCount).toBe(0);
    room.reportSync(true);
    room.reportSync(true);
    expect(instances[0].sent.slice(1)).toEqual([{ type: 'race.sync', synced: true }]);

    // Force reconnect replaces the OPEN socket immediately.
    expect(room.reconnect()).toBe(true);
    expect(instances[0].closed).toBe(true);
    expect(instances).toHaveLength(2);

    // Within 10 s, reconnect is throttled.
    now += 5000;
    expect(room.reconnect()).toBe(false);
    expect(instances).toHaveLength(2);

    // Rejoin completes and fires onRejoined.
    instances[1].triggerOpen();
    expect(instances[1].sent[0].type).toBe('room.rejoin');
    instances[1].triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'd1',
      token: 't1',
      iceServers: [],
    });
    expect(rejoinedCount).toBe(1);
    expect(instances[1].sent.at(-1)).toEqual({ type: 'race.sync', synced: true });
    room.reportSync(false);
    expect(instances[1].sent.at(-1)).toEqual({ type: 'race.sync', synced: false });

    // After 10 s cooldown, reconnect is allowed again.
    now += 5000;
    expect(room.reconnect()).toBe(true);
    expect(instances).toHaveLength(3);

    room.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('takes the seat back after the page reloads, and gives it up to a copied tab', async () => {
    const { FakeWebSocket, instances } = createFakeWebSocketClass();
    const seat = { code: 'BCDFGH', deviceId: 'd1', token: 't1' };
    const lost = [];
    const room = createRoom({ version: 2, WebSocket: FakeWebSocket, window: createFakeWindow(), onLost: (reason) => lost.push(reason) });

    const resumed = room.resume(seat);
    instances[0].triggerOpen();
    expect(instances[0].sent).toEqual([{ type: 'room.rejoin', version: 2, ...seat, reloaded: true }]);
    instances[0].triggerMessage({ type: 'room.joined', ...seat, iceServers: [] });
    await resumed;
    expect(room.seat).toEqual(seat);

    instances[0].triggerClose('replaced');
    expect(lost).toEqual(['replaced']);
    rs.advanceTimersByTime(10_000);
    expect(instances).toHaveLength(1);
  });
});
