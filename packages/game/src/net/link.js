// Manages one RTCPeerConnection to a single peer with perfect negotiation,
// pre-negotiated state/events channels, host-only TURN fallback, and a single recovery loop.

import { detectPath } from './path.js';

const TURN_FALLBACK_MS = 4000;
const DISCONNECT_RECOVERY_MS = 2000;
const HOST_RETRY_MS = 5000;
const SPARE_RETRY_MS = 10_000;
const STATE_BUFFER_LIMIT = 32 * 1024;
// Refresh TURN credentials 5 minutes before the server's 2-hour TTL expires.
const TURN_MAX_AGE_MS = 115 * 60 * 1000;

export function createLink({
  iceServers = [],
  polite = false,
  isHostLink = false,
  forceRelay = false,
  RTCPeerConnection: PC = globalThis.RTCPeerConnection,
  now = () => Date.now(),
  onSignal,
  onNeedTurn,
  onStalled,
  onMessage,
  onStateChange,
}) {
  const pc = new PC({
    iceServers,
    ...(forceRelay ? { iceTransportPolicy: 'relay' } : {}),
  });

  const channels = {
    state: pc.createDataChannel('state', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }),
    events: pc.createDataChannel('events', { negotiated: true, id: 1, ordered: true }),
  };
  channels.state.binaryType = 'arraybuffer';
  channels.events.binaryType = 'arraybuffer';

  let state = 'connecting';
  let path = null;
  let hostLink = isHostLink;
  let closed = false;
  let makingOffer = false;
  let ignoreOffer = false;
  let settingRemoteAnswer = false;
  let hasTurn = false;
  let turnReceivedAt = 0;
  let unconnectedSince = now();
  let recoveryTimer = null;
  let pendingCandidates = [];
  let signalQueue = Promise.resolve();

  function setState(next) {
    if (state === next) return;
    state = next;
    onStateChange?.(state, path);
  }

  function clearRecovery() {
    clearTimeout(recoveryTimer);
    recoveryTimer = null;
  }

  function isHealthy() {
    return (
      channels.state.readyState === 'open'
      && channels.events.readyState === 'open'
      && pc.connectionState !== 'failed'
      && pc.connectionState !== 'closed'
      && pc.connectionState !== 'disconnected'
    );
  }

  function syncState() {
    const connState = pc.connectionState;
    const channelsOpen = channels.state.readyState === 'open' && channels.events.readyState === 'open';

    if (connState === 'failed' || connState === 'closed') {
      setState('lost');
    } else if (channelsOpen && connState !== 'disconnected') {
      setState('connected');
    } else if (state === 'connected' && !channelsOpen) {
      setState('lost');
    }

    if (isHealthy()) {
      unconnectedSince = null;
      clearRecovery();
      refreshPath();
      return;
    }

    if (unconnectedSince === null) unconnectedSince = now();
    if (connState === 'disconnected') {
      scheduleRecovery(DISCONNECT_RECOVERY_MS);
    } else if (!recoveryTimer) {
      scheduleRecovery(nextDelay());
    }
  }

  function needsFreshTurn() {
    if (!hostLink && !forceRelay) return false;
    if (hasTurn) return now() - turnReceivedAt >= TURN_MAX_AGE_MS;
    if (forceRelay) return true;
    return unconnectedSince !== null && now() - unconnectedSince >= TURN_FALLBACK_MS;
  }

  function nextDelay() {
    if (!hostLink && !forceRelay) return SPARE_RETRY_MS;
    const untilTurn = !forceRelay && !hasTurn && unconnectedSince !== null
      ? TURN_FALLBACK_MS - (now() - unconnectedSince)
      : 0;
    return untilTurn > 0 ? untilTurn : HOST_RETRY_MS;
  }

  function scheduleRecovery(delay) {
    if (recoveryTimer) return;
    recoveryTimer = setTimeout(() => {
      recoveryTimer = null;
      runRecovery();
    }, delay);
  }

  async function sendRestartOffer() {
    if (makingOffer) return;
    makingOffer = true;
    try {
      pc.restartIce();
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      if (!closed && pc.localDescription) {
        onSignal?.({ kind: 'offer', sdp: pc.localDescription.sdp });
      }
    } catch {
      // Recovery will retry on the next tick if negotiation collides or fails.
    } finally {
      makingOffer = false;
    }
  }

  function runRecovery() {
    const elapsed = unconnectedSince === null ? 0 : now() - unconnectedSince;
    if (elapsed >= HOST_RETRY_MS) onStalled?.();

    const turnExpired = hasTurn && now() - turnReceivedAt >= TURN_MAX_AGE_MS;
    if (needsFreshTurn()) {
      onNeedTurn?.();
      // Do not restart ICE with expired credentials or without relay credentials in forceRelay mode.
      if (turnExpired || forceRelay) {
        scheduleRecovery(HOST_RETRY_MS);
        return;
      }
    }

    sendRestartOffer();
    scheduleRecovery(hostLink || forceRelay ? HOST_RETRY_MS : SPARE_RETRY_MS);
  }

  async function refreshPath() {
    try {
      const detected = await detectPath(pc);
      if (closed || !detected || detected === path) return;
      path = detected;
      onStateChange?.(state, path);
    } catch {
      // Ignore stats errors when the connection closes mid-query.
    }
  }

  async function drainCandidates() {
    const queued = pendingCandidates;
    pendingCandidates = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // Ignore stale candidates from an earlier ICE generation.
      }
    }
  }

  async function processSignal(signal) {
    if (closed || !signal || typeof signal.kind !== 'string') return;

    if (signal.kind === 'candidate') {
      if (ignoreOffer) return;
      const candidate = { candidate: signal.candidate, sdpMid: signal.mid ?? null };
      if (!pc.remoteDescription) {
        pendingCandidates.push(candidate);
        return;
      }
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // Ignore candidates that no longer match the current description.
      }
      return;
    }

    if (signal.kind !== 'offer' && signal.kind !== 'answer') return;

    const readyForOffer = !makingOffer && (pc.signalingState === 'stable' || settingRemoteAnswer);
    const offerCollision = signal.kind === 'offer' && !readyForOffer;
    ignoreOffer = !polite && offerCollision;
    if (ignoreOffer) return;

    settingRemoteAnswer = signal.kind === 'answer';
    try {
      if (offerCollision && pc.signalingState !== 'stable') {
        await pc.setLocalDescription({ type: 'rollback' });
      }
      await pc.setRemoteDescription({ type: signal.kind, sdp: signal.sdp });
      settingRemoteAnswer = false;
      await drainCandidates();

      if (signal.kind === 'offer' && !closed) {
        await pc.setLocalDescription();
        if (!closed && pc.localDescription) {
          onSignal?.({ kind: 'answer', sdp: pc.localDescription.sdp });
        }
      }
    } catch {
      settingRemoteAnswer = false;
    }
  }

  for (const [name, ch] of Object.entries(channels)) {
    ch.onopen = syncState;
    ch.onclose = syncState;
    ch.onmessage = (event) => onMessage?.(name, event.data);
  }

  pc.onnegotiationneeded = async () => {
    makingOffer = true;
    try {
      await pc.setLocalDescription();
      if (!closed && pc.localDescription) {
        onSignal?.({ kind: 'offer', sdp: pc.localDescription.sdp });
      }
    } catch {
      // Negotiation can be superseded by an incoming offer on the polite side.
    } finally {
      makingOffer = false;
    }
  };

  pc.onicecandidate = (event) => {
    if (!event.candidate) return;
    onSignal?.({
      kind: 'candidate',
      candidate: event.candidate.candidate,
      mid: event.candidate.sdpMid ?? null,
    });
  };

  pc.onconnectionstatechange = () => {
    const connState = pc.connectionState;
    syncState();
    if (connState === 'failed') {
      clearRecovery();
      if (hostLink || forceRelay) runRecovery();
      else scheduleRecovery(SPARE_RETRY_MS);
    }
  };

  if (forceRelay) {
    queueMicrotask(() => {
      if (!closed && !hasTurn) onNeedTurn?.();
    });
    scheduleRecovery(HOST_RETRY_MS);
  } else {
    scheduleRecovery(nextDelay());
  }

  return {
    get state() { return state; },
    get path() { return path; },
    refreshPath,
    handleSignal(signal) {
      signalQueue = signalQueue.then(() => processSignal(signal));
      return signalQueue;
    },
    retry() {
      if (closed || isHealthy()) return;
      clearRecovery();
      runRecovery();
    },
    applyTurn(servers, receivedAt = now()) {
      if (closed || (!hostLink && !forceRelay)) return;
      // Do not disrupt an already-connected direct link unless relay is forced.
      if (isHealthy() && !forceRelay) return;
      hasTurn = true;
      turnReceivedAt = receivedAt;
      pc.setConfiguration({
        iceServers: servers,
        iceTransportPolicy: forceRelay ? 'relay' : 'all',
      });
      clearRecovery();
      sendRestartOffer();
      scheduleRecovery(HOST_RETRY_MS);
    },
    setHostLink(nextHostLink) {
      if (closed || nextHostLink === hostLink) return;
      hostLink = nextHostLink;
      if (isHealthy()) return;
      clearRecovery();
      if (hostLink) {
        unconnectedSince = now();
        if (state === 'lost') {
          setState('connecting');
          sendRestartOffer();
        }
        scheduleRecovery(nextDelay());
      } else {
        scheduleRecovery(SPARE_RETRY_MS);
      }
    },
    send(channel, bytes) {
      if (closed) return false;
      const ch = channels[channel];
      if (!ch || ch.readyState !== 'open') return false;
      if (channel === 'state' && ch.bufferedAmount > STATE_BUFFER_LIMIT) return false;
      ch.send(bytes);
      return true;
    },
    close() {
      if (closed) return;
      closed = true;
      clearRecovery();
      pc.onnegotiationneeded = null;
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      for (const ch of Object.values(channels)) {
        ch.onopen = null;
        ch.onclose = null;
        ch.onmessage = null;
        ch.close();
      }
      pc.close();
    },
  };
}
