// WebSocket client for the room server with automatic rejoin on unexpected drops.
import { KART_COUNTS } from '../race/grid.js';

const PRODUCTION_URL = 'wss://jogo-do-arthur-sala.arc.douglasjunior.work/rooms';
const LOCAL_PORT = 3200;
const OPEN_TIMEOUT_MS = 8000;
const INITIAL_RETRY_MS = 500;
const MAX_RETRY_MS = 5000;
const REJOIN_WINDOW_MS = 120_000;
const RECONNECT_COOLDOWN_MS = 10_000;
const FATAL_REJOIN_ERRORS = new Set(['room-not-found', 'rejoin-refused']);

function validElection(message, previous) {
  const { epoch, hostId, devices, version, karts, isPublic } = message;
  if (!Number.isSafeInteger(version) || version < 1) return false;
  if (!Number.isSafeInteger(epoch) || epoch < 1 || epoch < previous?.epoch) return false;
  if (epoch === previous?.epoch && hostId !== previous.hostId) return false;
  if (typeof isPublic !== 'boolean' || !KART_COUNTS.includes(karts) || (previous && previous.karts !== karts)) return false;
  if (!Array.isArray(devices) || devices.length > karts) return false;
  const ids = new Set();
  let seats = 0;
  for (const d of devices) {
    if (typeof d?.id !== 'string' || !d.id || ids.has(d.id) || ![1, 2].includes(d.seats) || typeof d.online !== 'boolean' ||
      !Number.isSafeInteger(d.page) || d.page < 1 || !Number.isSafeInteger(d.version) || d.version < 1) return false;
    ids.add(d.id);
    seats += d.seats;
  }
  return ids.has(hostId) && seats <= karts;
}

function isPrivateHost(host) {
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true;
  if (host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
}

export function resolveUrl(win) {
  const host = win?.location?.hostname ?? '';
  if (!isPrivateHost(host)) return PRODUCTION_URL;
  const formatted = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
  return `ws://${formatted}:${LOCAL_PORT}/rooms`;
}

export function createRoom({
  version,
  seats = 1,
  WebSocket: WS = globalThis.WebSocket,
  window: win = globalThis.window,
  now = () => Date.now(),
  onState,
  onSignal,
  onTurn,
  onRejoined,
  onError,
  onLost,
}) {
  const endpoint = resolveUrl(win);
  let socket = null;
  let code = null;
  let deviceId = null;
  let token = null;
  let state = null;
  let iceServers = [];
  let closed = false;
  let rejoining = false, synced = false;
  let retryDelay = INITIAL_RETRY_MS;
  let rejoinDeadline = 0;
  let lastReconnectAt = -Infinity;
  let openTimer = null;
  let retryTimer = null;
  let deadlineTimer = null;
  let pending = null;

  function clearOpenTimer() {
    clearTimeout(openTimer);
    openTimer = null;
  }

  function clearTimers() {
    clearOpenTimer();
    clearTimeout(retryTimer);
    clearTimeout(deadlineTimer);
    retryTimer = null;
    deadlineTimer = null;
  }

  function send(payload) {
    if (!socket || socket.readyState !== 1) return false;
    socket.send(JSON.stringify(payload));
    return true;
  }

  function closeSocket() {
    clearOpenTimer();
    if (!socket) return;
    const old = socket;
    socket = null;
    old.close();
  }

  function settlePending(ok, value) {
    if (!pending) return;
    const { resolve, reject } = pending;
    pending = null;
    if (ok) resolve(value);
    else reject(value);
  }

  function markLost(reason) {
    closed = true;
    rejoining = false;
    clearTimers();
    closeSocket();
    detachPagehide();
    onLost?.(reason);
  }

  function handlePagehide(event) {
    if (event.persisted) return;
    send({ type: 'page.closing' });
  }

  function attachPagehide() {
    win?.addEventListener?.('pagehide', handlePagehide);
  }

  function detachPagehide() {
    win?.removeEventListener?.('pagehide', handlePagehide);
  }

  function beginRejoinWindow() {
    if (rejoining) return;
    rejoining = true;
    retryDelay = INITIAL_RETRY_MS;
    rejoinDeadline = now() + REJOIN_WINDOW_MS;
    deadlineTimer = setTimeout(() => {
      deadlineTimer = null;
      markLost('timeout');
    }, REJOIN_WINDOW_MS);
  }

  const rejoin = (reloaded) => ({ type: 'room.rejoin', version, code, deviceId, token, reloaded });

  function scheduleRejoin() {
    const remaining = Math.max(0, rejoinDeadline - now());
    const wait = Math.min(retryDelay, remaining);
    retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      openSocket(rejoin(false));
    }, wait);
  }

  function startRejoin() {
    beginRejoinWindow();
    scheduleRejoin();
  }

  function handleMessage(ws, raw) {
    if (ws !== socket || typeof raw !== 'string') return;
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (!message || typeof message.type !== 'string') return;

    switch (message.type) {
      case 'room.joined': {
        const wasRejoining = rejoining;
        code = message.code;
        deviceId = message.deviceId;
        token = message.token;
        iceServers = message.iceServers;
        rejoining = false;
        retryDelay = INITIAL_RETRY_MS;
        clearTimers();
        settlePending(true, { code, deviceId, iceServers });
        if (wasRejoining) {
          send({ type: 'race.sync', synced });
          onRejoined?.();
        }
        break;
      }
      case 'room.state':
        if (!validElection(message, state)) return;
        // Different versions of the game do not understand each other, so those devices count as away until they match.
        state = { ...message, devices: message.devices.map((device) => {
          const same = device.version === version;
          return { ...device, online: device.online && same, updating: device.online && !same };
        }) };
        onState?.(state);
        break;
      case 'signal.received':
        onSignal?.(message.from, message.signal);
        break;
      case 'turn.credentials':
        onTurn?.(message.iceServers);
        break;
      case 'error':
        onError?.(message.code);
        if (pending) {
          closeSocket();
          settlePending(false, new Error(message.code));
        } else if (rejoining && FATAL_REJOIN_ERRORS.has(message.code)) {
          markLost(message.code);
        }
        break;
    }
  }

  function openSocket(firstMessage) {
    closeSocket();
    const ws = new WS(endpoint);
    socket = ws;

    openTimer = setTimeout(() => {
      openTimer = null;
      closeSocket();
      if (pending) {
        settlePending(false, new Error('connection-closed'));
        return;
      }
      if (token) startRejoin();
    }, OPEN_TIMEOUT_MS);

    ws.addEventListener('open', () => {
      if (ws !== socket) return;
      clearOpenTimer();
      ws.send(JSON.stringify(firstMessage));
    });

    ws.addEventListener('message', (event) => {
      handleMessage(ws, event.data);
    });

    ws.addEventListener('close', (event) => {
      if (ws !== socket) return;
      clearOpenTimer();
      socket = null;
      if (pending) {
        settlePending(false, new Error('connection-closed'));
        return;
      }
      // A copied tab has the same seat. Taking it back would make the two tabs drop each other forever.
      if (event?.reason === 'replaced') markLost('replaced');
      else if (token) startRejoin();
    });

    ws.addEventListener('error', () => {
      // Wait for the matching close event to drive rejection or rejoin.
    });
  }

  function connect(firstMessage) {
    if (closed) return Promise.reject(new Error('room-closed'));
    attachPagehide();
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      openSocket(firstMessage);
    });
  }

  return {
    get deviceId() { return deviceId; },
    get code() { return code; },
    // What a reloaded page needs to come back as the same device.
    get seat() { return { code, deviceId, token }; },
    get state() { return state; },
    get iceServers() { return iceServers; },
    create: (karts, isPublic) => connect({ type: 'room.create', version, seats, karts, isPublic }),
    join: (roomCode) => connect({
      type: 'room.join',
      version,
      code: String(roomCode).trim().toUpperCase(),
      seats,
    }),
    resume: (seat) => connect({ type: 'room.rejoin', version, ...seat, reloaded: true }),
    sendSignal: (to, page, signal) => send({ type: 'signal.send', to, page, signal }),
    reportPeers: (peers) => send({ type: 'peers.report', peers }),
    reportSync(value) {
      if (value === synced) return;
      synced = value;
      if (!rejoining) send({ type: 'race.sync', synced });
    },
    reportMissing: (epoch) => send({ type: 'host.missing', epoch }),
    handover: (epoch) => send({ type: 'host.handover', epoch }),
    requestTurn: () => send({ type: 'turn.request' }),
    reconnect() {
      if (closed || !token || pending) return false;
      const current = now();
      if (current - lastReconnectAt < RECONNECT_COOLDOWN_MS) return false;
      lastReconnectAt = current;
      beginRejoinWindow();
      clearTimeout(retryTimer);
      retryTimer = null;
      openSocket(rejoin(false));
      return true;
    },
    leave() {
      if (closed) return;
      closed = true;
      rejoining = false;
      clearTimers();
      detachPagehide();
      send({ type: 'room.leave' });
      closeSocket();
      settlePending(false, new Error('room-left'));
    },
  };
}
