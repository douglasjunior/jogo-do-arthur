// Manages one RTCPeerConnection to a single peer with perfect negotiation,
// pre-negotiated state/events channels, host-only TURN fallback, and a single recovery loop.

import { detectPath } from './path.js';

const TURN_FALLBACK_MS = 4000;
const DISCONNECT_RECOVERY_MS = 2000;
const HOST_RETRY_MS = 5000;
const SPARE_RETRY_MS = 10_000;
// Slightly below 4 s so a 5 s recovery retry always treats an unanswered offer as lost.
const STALE_OFFER_MS = 3800;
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
  let turnAsked = false;
  let turnReceivedAt = 0;
  let offerSentAt = null;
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

    if (connState === 'failed' || connState === 'closed' || connState === 'disconnected') {
      setState('lost');
    } else if (channelsOpen) {
      setState('connected');
    } else if (state === 'connected') {
      setState('lost');
    }

    if (isHealthy()) {
      unconnectedSince = null;
      turnAsked = false;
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

  // Only the impolite side makes the first offer. When both do, the polite one rolls back,
  // and Chrome can stop gathering candidates for good if that happens before it finds the first.
  const awaitsFirstOffer = () => polite && !pc.remoteDescription;

  function triggerRestart() {
    signalQueue = signalQueue.then(async () => {
      if (closed || isHealthy() || awaitsFirstOffer()) return;
      const staleOffer = pc.signalingState === 'have-local-offer'
        && offerSentAt !== null
        && now() - offerSentAt >= STALE_OFFER_MS;
      if (staleOffer) {
        if (pc.remoteDescription) {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
            offerSentAt = null;
          } catch {
            // Ignore rollback failure if state changed concurrently.
          }
          pc.restartIce();
          return;
        }
        // Rolling back an initial data-channel offer in Chrome drops the m=application section;
        // re-applying setLocalDescription in place preserves it and re-gathers with updated ICE servers.
        makingOffer = true;
        try {
          pc.restartIce();
          await pc.setLocalDescription();
          if (!closed && pc.localDescription) {
            offerSentAt = now();
            onSignal?.({ kind: 'offer', sdp: pc.localDescription.sdp });
          }
        } catch {
          // Recovery will retry on the next tick.
        } finally {
          makingOffer = false;
        }
        return;
      }
      pc.restartIce();
    });
  }

  function runRecovery() {
    const elapsed = unconnectedSince === null ? 0 : now() - unconnectedSince;
    if (elapsed >= HOST_RETRY_MS) onStalled?.();

    const turnExpired = hasTurn && now() - turnReceivedAt >= TURN_MAX_AGE_MS;
    if (needsFreshTurn()) {
      onNeedTurn?.();
      // First TURN request waits for applyTurn instead of racing it with an immediate restart.
      if (turnExpired || forceRelay || !turnAsked) {
        turnAsked = true;
        scheduleRecovery(HOST_RETRY_MS);
        return;
      }
    }

    triggerRestart();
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
    if (signal.kind === 'answer' && pc.signalingState !== 'have-local-offer') return;

    const readyForOffer = !makingOffer && (pc.signalingState === 'stable' || settingRemoteAnswer);
    const offerCollision = signal.kind === 'offer' && !readyForOffer;
    ignoreOffer = !polite && offerCollision;
    if (ignoreOffer) return;

    settingRemoteAnswer = signal.kind === 'answer';
    try {
      // setRemoteDescription(offer) performs implicit rollback without a gap to stable.
      await pc.setRemoteDescription({ type: signal.kind, sdp: signal.sdp });
      settingRemoteAnswer = false;
      offerSentAt = null;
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
    if (makingOffer || awaitsFirstOffer()) return;
    makingOffer = true;
    try {
      await pc.setLocalDescription();
      if (!closed && pc.localDescription) {
        offerSentAt = now();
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
      turnAsked = false;
      turnReceivedAt = receivedAt;
      pc.setConfiguration({
        iceServers: servers,
        iceTransportPolicy: forceRelay ? 'relay' : 'all',
      });
      clearRecovery();
      triggerRestart();
      scheduleRecovery(HOST_RETRY_MS);
    },
    setHostLink(nextHostLink) {
      if (closed || nextHostLink === hostLink) return;
      hostLink = nextHostLink;
      if (isHealthy()) return;
      clearRecovery();
      if (hostLink) {
        unconnectedSince = now();
        turnAsked = false;
        if (state === 'lost') {
          setState('connecting');
          triggerRestart();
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
