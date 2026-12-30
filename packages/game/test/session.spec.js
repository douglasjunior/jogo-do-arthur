import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createSession } from '../src/net/session.js';
import {
  createFakePeerConnectionClass,
  createFakeWebSocketClass,
  createFakeWindow,
  flushMicrotasks,
} from './fakes.js';

function makePing(sent) {
  const bytes = new Uint8Array(9);
  bytes[0] = 1;
  new DataView(bytes.buffer).setFloat64(1, sent, true);
  return bytes;
}

function makePong(sent, remote) {
  const bytes = new Uint8Array(17);
  bytes[0] = 2;
  const view = new DataView(bytes.buffer);
  view.setFloat64(1, sent, true);
  view.setFloat64(9, remote, true);
  return bytes;
}

describe('session', () => {
  beforeEach(() => {
    rs.useFakeTimers();
  });

  afterEach(() => {
    rs.useRealTimers();
  });

  it('manages links per device, keeps offline devices, removes departed ones, and routes messages', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    const win = createFakeWindow('localhost');
    const messages = [];
    const states = [];
    let mono = 1000;

    const session = createSession({
      version: 2,
      seats: 1,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: win,
      now: () => mono,
      onMessage: (from, ch, bytes) => messages.push([from, ch, Array.from(bytes)]),
      onState: (s) => states.push(s),
    });

    const joinPromise = session.join('BCDFGH');
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await joinPromise;

    expect(session.deviceId).toBe('dev-2');
    expect(session.code).toBe('BCDFGH');
    expect(session.state).toBeNull();
    expect(session.isHost).toBe(false);
    expect(session.hostId).toBeNull();
    expect(session.timeOf('dev-1')).toBe(1000);

    // Room has dev-1 (host), dev-2 (self), dev-3 (spare).
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-3', seats: 1, online: true, page: 1, version: 2 },
      ],
    });

    session.reportMissing(1);
    session.handover(1);
    expect(ws.sent.slice(-2)).toEqual([{ type: 'host.missing', epoch: 1 }, { type: 'host.handover', epoch: 1 }]);
    expect(session.hostId).toBe('dev-1');
    expect(session.isHost).toBe(false);
    expect(pcFactory.instances).toHaveLength(2);
    const hostPc = pcFactory.instances[0];
    const sparePc = pcFactory.instances[1];

    // Relay signal from room to link; unknown peer signal is ignored.
    ws.triggerMessage({ type: 'signal.received', from: 'dev-1', signal: { kind: 'offer', sdp: 'host-offer' } });
    ws.triggerMessage({ type: 'signal.received', from: 'ghost', signal: { kind: 'offer', sdp: 'x' } });
    await flushMicrotasks();
    expect(ws.sent.some((m) => m.type === 'signal.send' && m.to === 'dev-1' && m.signal.kind === 'answer')).toBe(true);

    // Open both links and send game messages.
    hostPc.openChannels();
    sparePc.openChannels();

    const payload = new Uint8Array([16, 42]);
    expect(session.sendTo('dev-1', 'state', payload)).toBe(true);
    expect(session.sendTo('dev-3', 'events', payload)).toBe(true);
    expect(session.sendTo('unknown', 'events', payload)).toBe(false);
    expect(session.broadcast('events', payload)).toBe(2);

    // Incoming game messages (Uint8Array and ArrayBuffer) reach onMessage.
    hostPc.channels.state.triggerMessage(new Uint8Array([16, 9]).buffer);
    sparePc.channels.events.triggerMessage(new Uint8Array([20, 7]));
    expect(messages).toEqual([
      ['dev-1', 'state', [16, 9]],
      ['dev-3', 'events', [20, 7]],
    ]);

    // Marking dev-3 offline in room.state MUST keep its link open.
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-3', seats: 1, online: false, page: 1, version: 2 },
      ],
    });
    expect(sparePc.closed).toBe(false);

    // Removing dev-3 from room.state closes its link.
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
      ],
    });
    expect(sparePc.closed).toBe(true);

    // Losing the room server must NOT close WebRTC links.
    ws.triggerClose();
    rs.advanceTimersByTime(500);
    wsFactory.instances[1].triggerOpen();
    wsFactory.instances[1].triggerMessage({ type: 'error', code: 'room-not-found' });
    expect(hostPc.closed).toBe(false);

    session.leave();
    expect(hostPc.closed).toBe(true);
    expect(win.listenerCount('pagehide')).toBe(0);
    expect(rs.getTimerCount()).toBe(0);
    // Double leave is a no-op.
    session.leave();
  });

  it('pings every 1 s, reports reachable peers every 2 s, computes the time of the host, and exposes info()', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    let mono = 5000;

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: createFakeWindow(),
      now: () => mono,
    });

    const p = session.join('BCDFGH');
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [],
    });
    await p;

    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 2, online: true, page: 1, version: 2 },
      ],
    });

    const hostPc = pcFactory.instances[0];
    hostPc.stats = new Map([
      ['t', { type: 'transport', selectedCandidatePairId: 'p' }],
      ['p', { type: 'candidate-pair', state: 'succeeded', localCandidateId: 'l', remoteCandidateId: 'r' }],
      ['l', { type: 'local-candidate', candidateType: 'relay' }],
      ['r', { type: 'remote-candidate', candidateType: 'host' }],
    ]);
    hostPc.openChannels();
    await flushMicrotasks();

    // After 1 s, session sends a ping on state.
    mono = 6000;
    rs.advanceTimersByTime(1000);
    expect(hostPc.channels.state.sent).toHaveLength(1);
    const pingSent = hostPc.channels.state.sent[0];
    expect(pingSent[0]).toBe(1);
    expect(pingSent.byteLength).toBe(9);

    // Host replies with pong 20 ms later; host clock is +1000 ms ahead.
    mono = 6020;
    hostPc.channels.state.triggerMessage(makePong(6000, 7010).buffer);

    expect(session.timeOf('dev-1')).toBe(7020);
    expect(session.info()).toEqual([
      { id: 'dev-1', seats: 1, online: true, self: false, host: true, state: 'connected', path: 'relayed', ping: 20, updating: false },
      { id: 'dev-2', seats: 2, online: true, self: true, host: false, state: 'connected', path: null, ping: 0, updating: false },
    ]);

    // Responding to an incoming ping sends back a pong with local time.
    hostPc.channels.state.sent.length = 0;
    hostPc.channels.state.triggerMessage(makePing(9000).buffer);
    expect(hostPc.channels.state.sent).toHaveLength(1);
    expect(hostPc.channels.state.sent[0][0]).toBe(2);
    expect(hostPc.channels.state.sent[0].byteLength).toBe(17);

    // At 2 s total, peers.report includes dev-1 because pong was < 3 s ago.
    mono = 7000;
    rs.advanceTimersByTime(1000);
    const reports = ws.sent.filter((m) => m.type === 'peers.report');
    expect(reports).toEqual([
      { type: 'peers.report', peers: [{ deviceId: 'dev-1', pingMs: 20, relayed: true }] },
    ]);

    // Advance 4 s without any new pong -> peer is omitted from peers.report.
    mono = 11_000;
    rs.advanceTimersByTime(2000);
    const latestReport = ws.sent.filter((m) => m.type === 'peers.report').at(-1);
    expect(latestReport).toEqual({ type: 'peers.report', peers: [] });

    session.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('drops malformed or invalid incoming messages without throwing', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    const messages = [];

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: createFakeWindow(),
      now: () => 1000,
      onMessage: (...args) => messages.push(args),
    });

    const p = session.create(10, true);
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    expect(ws.sent[0]).toEqual({ type: 'room.create', karts: 10, isPublic: true, version: 2, seats: 1 });
    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-1',
      token: 'tok-1',
      iceServers: [],
    });
    await p;
    ws.triggerMessage({
      type: 'room.state', karts: 10, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
      ],
    });

    const pc = pcFactory.instances[0];
    pc.openChannels();

    // Strings, empty buffers, bad ping/pong lengths, non-finite timestamps, and internal kinds < 16 are dropped.
    pc.channels.state.triggerMessage('hello string');
    pc.channels.state.triggerMessage(new Uint8Array(0));
    pc.channels.state.triggerMessage(new Uint8Array([1, 2, 3]));
    pc.channels.state.triggerMessage(makePing(NaN));
    pc.channels.state.triggerMessage(new Uint8Array([2, 2, 3]));
    pc.channels.state.triggerMessage(makePong(2000, 1000)); // sent > received -> ignored
    pc.channels.state.triggerMessage(new Uint8Array([15, 1, 2]));
    pc.channels.events.triggerMessage(new Uint8Array([1, 0, 0, 0, 0, 0, 0, 0, 0])); // ping on events is dropped

    expect(messages).toEqual([]);
    expect(session.isHost).toBe(true);
    expect(session.timeOf('dev-1')).toBe(1000);

    session.leave();
  });

  it('deduplicates TURN requests and shares fresh TURN credentials', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    const errors = [];
    let wall = 1000;

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: createFakeWindow(),
      onError: (c) => errors.push(c),
    });

    const p = session.create(6, true);
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-1',
      token: 'tok-1',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await p;

    // Two peers join at once and neither connects -> both ask for TURN after 4 s, deduplicated to 1 turn.request.
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-3', seats: 1, online: true, page: 1, version: 2 },
      ],
    });
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();
    expect(ws.sent.filter((m) => m.type === 'turn.request')).toHaveLength(1);

    // If turn-unavailable arrives, pending flag resets so a later request can retry.
    ws.triggerMessage({ type: 'error', code: 'turn-unavailable' });
    expect(errors).toEqual(['turn-unavailable']);

    // Server delivers TURN credentials -> applied to both peers.
    const turnServers = [{ urls: ['turn:t'], username: 'u', credential: 'c' }];
    ws.triggerMessage({ type: 'turn.credentials', iceServers: turnServers });
    expect(pcFactory.instances[0].config.iceServers).toEqual(turnServers);
    expect(pcFactory.instances[1].config.iceServers).toEqual(turnServers);

    // A fourth device joins while TURN credentials are still fresh -> reuses cached TURN without a new turn.request.
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-3', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-4', seats: 1, online: true, page: 1, version: 2 },
      ],
    });
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();
    expect(ws.sent.filter((m) => m.type === 'turn.request')).toHaveLength(1);
    expect(pcFactory.instances[2].config.iceServers).toEqual(turnServers);

    expect(typeof session.timeOf('dev-1')).toBe('number');
    session.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('applies TURN credentials only to peers that requested them', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: createFakeWindow(),
    });

    const p = session.join('BCDFGH');
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await p;

    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-3', seats: 1, online: true, page: 1, version: 2 },
      ],
    });

    // After 4 s, only the host link (dev-1) asks for TURN; spare (dev-3) does not.
    rs.advanceTimersByTime(4000);
    expect(ws.sent.filter((m) => m.type === 'turn.request')).toHaveLength(1);

    const turnServers = [{ urls: ['turn:t'], username: 'u', credential: 'c' }];
    ws.triggerMessage({ type: 'turn.credentials', iceServers: turnServers });
    expect(pcFactory.instances[0].config.iceServers).toEqual(turnServers);
    expect(pcFactory.instances[1].config.iceServers).toEqual([{ urls: ['stun:a'] }]);

    session.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('retries unconnected links immediately on rejoin and recovers TURN requests after drops', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: createFakeWindow(),
    });

    const p = session.join('BCDFGH');
    const ws1 = wsFactory.instances[0];
    ws1.triggerOpen();
    ws1.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await p;

    ws1.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
      ],
    });

    ws1.triggerMessage({ type: 'signal.received', from: 'dev-1', signal: { kind: 'offer', sdp: 'first-offer' } });
    await flushMicrotasks();

    // Socket drops right before the 4 s TURN fallback fires -> requestTurn() returns false, turnPending must NOT stick.
    ws1.triggerClose();
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();

    // Rejoin socket opens and completes room.joined -> unconnected link retries immediately and asks for TURN!
    const ws2 = wsFactory.instances.at(-1);
    ws2.triggerOpen();
    ws2.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await flushMicrotasks();

    expect(ws2.sent.some((m) => m.type === 'turn.request')).toBe(true);
    expect(ws2.sent.some((m) => m.type === 'signal.send' && m.to === 'dev-1' && m.signal.kind === 'offer')).toBe(true);

    // Even if the socket stays alive (signals arrive) but turn.request goes unanswered, the next 5 s recovery tick asks again.
    ws2.triggerMessage({ type: 'signal.received', from: 'dev-1', signal: { kind: 'candidate', candidate: 'c', mid: '0' } });
    rs.advanceTimersByTime(4999);
    ws2.triggerMessage({ type: 'signal.received', from: 'dev-1', signal: { kind: 'candidate', candidate: 'c2', mid: '0' } });
    rs.advanceTimersByTime(1);
    await flushMicrotasks();
    expect(ws2.sent.filter((m) => m.type === 'turn.request')).toHaveLength(2);

    session.leave();
    expect(rs.getTimerCount()).toBe(0);
  });

  it('replaces a dead WebSocket on window online event or 5 s link stall, and refreshes path every 2 s', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    const win = createFakeWindow();
    let mono = 1000;

    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: pcFactory.FakeRTCPeerConnection,
      window: win,
      now: () => mono,
    });

    const p = session.join('BCDFGH');
    const ws1 = wsFactory.instances[0];
    ws1.triggerOpen();
    ws1.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });
    await p;

    ws1.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [
        { id: 'dev-1', seats: 1, online: true, page: 1, version: 2 },
        { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 },
      ],
    });

    // Window fires online while the link is still connecting -> replaces the OPEN socket immediately.
    win.dispatch('online');
    expect(ws1.closed).toBe(true);
    expect(wsFactory.instances).toHaveLength(2);
    const ws2 = wsFactory.instances[1];
    ws2.triggerOpen();
    ws2.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });

    // Advance 10 s with no signal from server -> 5 s stall triggers another reconnect after the 10 s cooldown.
    rs.advanceTimersByTime(10_000);
    await flushMicrotasks();
    expect(wsFactory.instances.length).toBeGreaterThanOrEqual(3);
    const ws3 = wsFactory.instances.at(-1);
    ws3.triggerOpen();
    ws3.triggerMessage({
      type: 'room.joined',
      code: 'BCDFGH',
      deviceId: 'dev-2',
      token: 'tok-2',
      iceServers: [{ urls: ['stun:a'] }],
    });

    // Connect the link as direct, then silently change stats to relay with no connectionState event.
    const hostPc = pcFactory.instances[0];
    hostPc.stats = new Map([
      ['t', { type: 'transport', selectedCandidatePairId: 'p1' }],
      ['p1', { type: 'candidate-pair', state: 'succeeded', localCandidateId: 'l1', remoteCandidateId: 'r1' }],
      ['l1', { type: 'local-candidate', candidateType: 'host' }],
      ['r1', { type: 'remote-candidate', candidateType: 'host' }],
    ]);
    hostPc.openChannels();
    hostPc.triggerConnectionState('connected');
    await flushMicrotasks();
    expect(session.info()[0].path).toBe('direct');

    // Online event when all links are connected does NOT replace the socket.
    const socketCountBeforeOnline = wsFactory.instances.length;
    win.dispatch('online');
    expect(wsFactory.instances).toHaveLength(socketCountBeforeOnline);

    // Path silently flips to relay -> 2 s report timer re-reads stats and updates path.
    hostPc.stats = new Map([
      ['t', { type: 'transport', selectedCandidatePairId: 'p2' }],
      ['p2', { type: 'candidate-pair', state: 'succeeded', localCandidateId: 'l2', remoteCandidateId: 'r2' }],
      ['l2', { type: 'local-candidate', candidateType: 'relay' }],
      ['r2', { type: 'remote-candidate', candidateType: 'host' }],
    ]);
    mono += 2000;
    rs.advanceTimersByTime(2000);
    await flushMicrotasks();
    expect(session.info()[0].path).toBe('relayed');

    session.leave();
    expect(win.listenerCount('online')).toBe(0);
    expect(rs.getTimerCount()).toBe(0);
  });

  it('keeps its own room socket when the other device is the one that dropped', async () => {
    const wsFactory = createFakeWebSocketClass();
    const session = createSession({
      version: 2,
      WebSocket: wsFactory.FakeWebSocket,
      RTCPeerConnection: createFakePeerConnectionClass().FakeRTCPeerConnection,
      window: createFakeWindow(),
    });
    const joined = session.join('BCDFGH');
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ type: 'room.joined', code: 'BCDFGH', deviceId: 'dev-2', token: 'tok-2', iceServers: [] });
    await joined;
    ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true,
      code: 'BCDFGH',
      version: 2,
      epoch: 1,
      hostId: 'dev-1',
      ownerId: 'dev-1',
      devices: [{ id: 'dev-1', seats: 1, online: false, page: 1, version: 2 }, { id: 'dev-2', seats: 1, online: true, page: 1, version: 2 }],
    });

    await rs.advanceTimersByTimeAsync(30_000);
    expect(wsFactory.instances).toHaveLength(1);
    expect(ws.closed).toBe(false);
    session.leave();
  });

  it('comes back to its seat and connects again to a device that reloaded the game', async () => {
    const wsFactory = createFakeWebSocketClass();
    const pcFactory = createFakePeerConnectionClass();
    const session = createSession({
      version: 2, WebSocket: wsFactory.FakeWebSocket, RTCPeerConnection: pcFactory.FakeRTCPeerConnection, window: createFakeWindow(),
    });
    const seat = { code: 'BCDFGH', deviceId: 'dev-1', token: 'tok-1' };
    const resumed = session.resume(seat);
    const ws = wsFactory.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ type: 'room.joined', ...seat, iceServers: [] });
    await resumed;
    expect(session.seat).toEqual(seat);

    const showPage = (page, version = 2) => ws.triggerMessage({
      type: 'room.state', karts: 6, isPublic: true, code: 'BCDFGH', version: 2, epoch: 1, hostId: 'dev-1', ownerId: 'dev-1',
      devices: [{ id: 'dev-1', seats: 1, online: true, page: 2, version: 2 }, { id: 'dev-2', seats: 1, online: true, page, version }],
    });
    showPage(1);
    showPage(1);
    expect(pcFactory.instances).toHaveLength(1);
    showPage(2);
    expect(pcFactory.instances).toHaveLength(2);

    pcFactory.instances[1].onicecandidate({ candidate: { candidate: 'c', sdpMid: '0' } });
    expect(ws.sent.at(-1)).toMatchObject({ type: 'signal.send', to: 'dev-2', page: 2 });

    // On a newer version of the game it has nobody to talk to until this device updates too.
    showPage(3, 3);
    expect(pcFactory.instances).toHaveLength(2);
    expect(session.info()[1]).toMatchObject({ online: false, updating: true, state: 'connecting' });
    session.leave();
  });
});
