// Coordinates room membership, peer-to-peer links, clock sync, and reachability reports.

import { createClock } from './clock.js';
import { createLink } from './link.js';
import { createRoom } from './room.js';

const KIND_PING = 1;
const KIND_PONG = 2;
const GAME_KIND_MIN = 16;
const PING_BYTES = 9;
const PONG_BYTES = 17;
const PING_INTERVAL_MS = 1000;
const REPORT_INTERVAL_MS = 2000;
const REACHABLE_WINDOW_MS = 3000;
const STALL_RECONNECT_MS = 5000;
const TURN_REQUEST_TIMEOUT_MS = 4000;
const TURN_MAX_AGE_MS = 115 * 60 * 1000;

function encodePing(sent) {
  const bytes = new Uint8Array(PING_BYTES);
  const view = new DataView(bytes.buffer);
  bytes[0] = KIND_PING;
  view.setFloat64(1, sent, true);
  return bytes;
}

function encodePong(sent, remoteTime) {
  const bytes = new Uint8Array(PONG_BYTES);
  const view = new DataView(bytes.buffer);
  bytes[0] = KIND_PONG;
  view.setFloat64(1, sent, true);
  view.setFloat64(9, remoteTime, true);
  return bytes;
}

function toBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return null;
}

export function createSession({
  version,
  seats = 1,
  url,
  forceRelay = false,
  WebSocket,
  RTCPeerConnection,
  window: win = globalThis.window,
  now = () => performance.now(),
  wallNow = () => Date.now(),
  onMessage,
  onState,
  onError,
  onLost,
}) {
  const peers = new Map();
  let pingTimer = null;
  let reportTimer = null;
  let turnServers = null;
  let turnReceivedAt = 0;
  let turnPending = false;
  let turnRequestedAt = 0;
  let lastSignalAt = 0;
  let left = false;

  const room = createRoom({
    version,
    seats,
    url,
    WebSocket,
    window: win,
    now: wallNow,
    onState: handleRoomState,
    onSignal: handleRoomSignal,
    onTurn: handleTurnCredentials,
    onRejoined: handleRoomRejoined,
    onError: handleRoomError,
    onLost: (reason) => onLost?.(reason),
  });

  function handleOnline() {
    for (const peer of peers.values()) {
      if (peer.link.state !== 'connected') {
        room.reconnect();
        return;
      }
    }
  }

  function stopTimers() {
    clearInterval(pingTimer);
    clearInterval(reportTimer);
    pingTimer = null;
    reportTimer = null;
  }

  function startTimers() {
    pingTimer = setInterval(() => {
      const payload = encodePing(now());
      for (const peer of peers.values()) {
        peer.link.send('state', payload);
      }
    }, PING_INTERVAL_MS);

    reportTimer = setInterval(() => {
      const current = now();
      const report = [];
      for (const [id, peer] of peers) {
        if (peer.link.state === 'connected') peer.link.refreshPath();
        const rtt = peer.clock.rtt();
        if (peer.lastPongAt === null || rtt === null) continue;
        if (current - peer.lastPongAt > REACHABLE_WINDOW_MS) continue;
        report.push({
          deviceId: id,
          pingMs: Math.round(rtt * 10) / 10,
          relayed: peer.link.path === 'relayed',
        });
      }
      room.reportPeers(report);
    }, REPORT_INTERVAL_MS);
  }

  function requestTurnFor(peer) {
    peer.needsTurn = true;
    const current = wallNow();
    const fresh = turnServers && current - turnReceivedAt < TURN_MAX_AGE_MS;
    if (fresh && peer.turnAppliedAt !== turnReceivedAt) {
      peer.needsTurn = false;
      peer.turnAppliedAt = turnReceivedAt;
      peer.link.applyTurn(turnServers, turnReceivedAt);
      return;
    }
    if (!turnPending || current - turnRequestedAt >= TURN_REQUEST_TIMEOUT_MS) {
      if (room.requestTurn()) {
        turnPending = true;
        turnRequestedAt = current;
      }
    }
  }

  // The server already told us when the other device is the one that dropped, so this socket is fine.
  function handleLinkStalled(peerId) {
    if (!room.state.devices.some((device) => device.id === peerId && device.online)) return;
    if (wallNow() - lastSignalAt >= STALL_RECONNECT_MS) {
      room.reconnect();
    }
  }

  function handlePeerMessage(peerId, channel, raw) {
    const bytes = toBytes(raw);
    if (!bytes || bytes.byteLength < 1) return;

    const kind = bytes[0];
    const peer = peers.get(peerId);

    if (channel === 'state' && kind === KIND_PING) {
      if (bytes.byteLength !== PING_BYTES) return;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const sent = view.getFloat64(1, true);
      if (!Number.isFinite(sent)) return;
      peer.link.send('state', encodePong(sent, now()));
      return;
    }

    if (channel === 'state' && kind === KIND_PONG) {
      if (bytes.byteLength !== PONG_BYTES) return;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const sent = view.getFloat64(1, true);
      const remoteTime = view.getFloat64(9, true);
      const received = now();
      if (peer.clock.sample(sent, remoteTime, received)) {
        peer.lastPongAt = received;
      }
      return;
    }

    if (kind < GAME_KIND_MIN) return;
    onMessage?.(peerId, channel, bytes);
  }

  function handleRoomState(roomState) {
    const selfId = room.deviceId;
    const devices = roomState.devices;
    const myIndex = devices.findIndex((d) => d.id === selfId);

    for (const [id, peer] of peers) {
      // A device that reloaded the game has a new page, with none of the old connection.
      const device = devices.find((d) => d.id === id);
      if (!device || device.updating || device.page !== peer.page) {
        peer.link.close();
        peers.delete(id);
      }
    }

    for (let i = 0; i < devices.length; i++) {
      const device = devices[i];
      if (device.id === selfId || device.updating) continue;

      const isHostLink = roomState.hostId === selfId || roomState.hostId === device.id;
      const existing = peers.get(device.id);
      if (existing) {
        existing.link.setHostLink(isHostLink);
        continue;
      }

      const peer = {
        page: device.page,
        clock: createClock(now),
        lastPongAt: null,
        needsTurn: false,
        turnAppliedAt: 0,
        link: null,
      };
      peers.set(device.id, peer);
      peer.link = createLink({
        iceServers: room.iceServers,
        polite: myIndex > i,
        isHostLink,
        forceRelay,
        RTCPeerConnection,
        now: wallNow,
        onSignal: (signal) => room.sendSignal(device.id, device.page, signal),
        onNeedTurn: () => requestTurnFor(peer),
        onStalled: () => handleLinkStalled(device.id),
        onMessage: (channel, data) => handlePeerMessage(device.id, channel, data),
      });
    }

    onState?.(roomState);
  }

  function handleRoomSignal(from, signal) {
    lastSignalAt = wallNow();
    const peer = peers.get(from);
    if (!peer) return;
    peer.link.handleSignal(signal);
  }

  function handleTurnCredentials(servers) {
    lastSignalAt = wallNow();
    turnPending = false;
    turnServers = servers;
    turnReceivedAt = wallNow();
    for (const peer of peers.values()) {
      if (!peer.needsTurn && !forceRelay) continue;
      peer.needsTurn = false;
      peer.turnAppliedAt = turnReceivedAt;
      peer.link.applyTurn(servers, turnReceivedAt);
    }
  }

  function handleRoomRejoined() {
    lastSignalAt = wallNow();
    turnPending = false;
    for (const peer of peers.values()) {
      if (peer.link.state !== 'connected') peer.link.retry();
    }
  }

  function handleRoomError(code) {
    if (code === 'turn-unavailable') turnPending = false;
    onError?.(code);
  }

  async function enter(action) {
    const result = await action();
    lastSignalAt = wallNow();
    win?.addEventListener?.('online', handleOnline);
    startTimers();
    return result;
  }

  return {
    get deviceId() { return room.deviceId; },
    get code() { return room.code; },
    get seat() { return room.seat; },
    get state() { return room.state; },
    get hostId() { return room.state?.hostId ?? null; },
    get isHost() { return room.deviceId !== null && room.state?.hostId === room.deviceId; },
    create: () => enter(() => room.create()),
    join: (code) => enter(() => room.join(code)),
    resume: (seat) => enter(() => room.resume(seat)),
    leave() {
      if (left) return;
      left = true;
      win?.removeEventListener?.('online', handleOnline);
      stopTimers();
      for (const peer of peers.values()) peer.link.close();
      peers.clear();
      room.leave();
    },
    reportMissing: room.reportMissing,
    handover: room.handover,
    sendTo(id, channel, bytes) {
      const peer = peers.get(id);
      if (!peer) return false;
      return peer.link.send(channel, bytes);
    },
    sendToHost(channel, bytes) {
      const hostId = room.state?.hostId;
      if (!hostId || hostId === room.deviceId) return false;
      return peers.get(hostId)?.link.send(channel, bytes) ?? false;
    },
    broadcast(channel, bytes) {
      let sent = 0;
      for (const peer of peers.values()) {
        if (peer.link.send(channel, bytes)) sent++;
      }
      return sent;
    },
    // This moment on another device's clock.
    timeOf(id) {
      const current = now();
      return peers.get(id)?.clock.toRemote(current) ?? current;
    },
    hostTime() { return this.timeOf(room.state?.hostId); },
    info() {
      const devices = room.state?.devices ?? [];
      const hostId = room.state?.hostId ?? null;
      const selfId = room.deviceId;
      return devices.map((device) => {
        const self = device.id === selfId;
        const peer = peers.get(device.id);
        return {
          id: device.id,
          seats: device.seats,
          online: device.online,
          updating: device.updating,
          self,
          host: device.id === hostId,
          state: self ? 'connected' : (peer?.link.state ?? 'connecting'),
          path: self ? null : (peer?.link.path ?? null),
          ping: self ? 0 : (peer?.clock.rtt() ?? null),
          jitter: self ? 0 : (peer?.clock.jitter() ?? null),
        };
      });
    },
  };
}
