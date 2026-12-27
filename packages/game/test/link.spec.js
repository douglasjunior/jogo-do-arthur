import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createLink } from '../src/net/link.js';
import { createFakePeerConnectionClass, flushMicrotasks } from './fakes.js';

describe('link', () => {
  beforeEach(() => {
    rs.useFakeTimers();
  });

  afterEach(() => {
    rs.useRealTimers();
  });

  it('creates pre-negotiated state and events channels with arraybuffer binaryType', () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const link = createLink({
      iceServers: [{ urls: ['stun:a'] }],
      RTCPeerConnection: FakeRTCPeerConnection,
    });

    const pc = instances[0];
    expect(pc.config).toEqual({ iceServers: [{ urls: ['stun:a'] }] });
    expect(pc.channels.state.options).toEqual({ negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    expect(pc.channels.events.options).toEqual({ negotiated: true, id: 1, ordered: true });
    expect(pc.channels.state.binaryType).toBe('arraybuffer');
    expect(pc.channels.events.binaryType).toBe('arraybuffer');
    expect(link.state).toBe('connecting');
    expect(link.path).toBeNull();
    link.close();
  });

  it('queues candidates that arrive before the remote description and drains them in order', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const outgoing = [];
    const link = createLink({
      polite: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onSignal: (s) => outgoing.push(s),
    });
    const pc = instances[0];

    await link.handleSignal({ kind: 'candidate', candidate: 'cand-1', mid: '0' });
    await link.handleSignal({ kind: 'candidate', candidate: 'cand-2', mid: null });
    expect(pc.addedCandidates).toEqual([]);

    await link.handleSignal({ kind: 'offer', sdp: 'remote-offer' });
    expect(pc.addedCandidates).toEqual([
      { candidate: 'cand-1', sdpMid: '0' },
      { candidate: 'cand-2', sdpMid: null },
    ]);
    expect(outgoing).toEqual([{ kind: 'answer', sdp: 'answer-1' }]);

    // Subsequent candidate after description is added directly.
    await link.handleSignal({ kind: 'candidate', candidate: 'cand-3', mid: '0' });
    expect(pc.addedCandidates).toHaveLength(3);

    // Outgoing ICE candidates are forwarded (null end-of-candidates ignored).
    pc.triggerIceCandidate({ candidate: 'local-cand', sdpMid: '0' });
    pc.triggerIceCandidate({ candidate: 'local-cand-2' });
    pc.triggerIceCandidate(null);
    expect(outgoing.slice(1)).toEqual([
      { kind: 'candidate', candidate: 'local-cand', mid: '0' },
      { kind: 'candidate', candidate: 'local-cand-2', mid: null },
    ]);

    link.close();
  });

  it('leaves the first offer to the impolite side and resolves simultaneous restarts', async () => {
    const politeFactory = createFakePeerConnectionClass();
    const politeOut = [];
    const politeLink = createLink({
      polite: true,
      RTCPeerConnection: politeFactory.FakeRTCPeerConnection,
      onSignal: (s) => politeOut.push(s),
    });
    const politePc = politeFactory.instances[0];

    const impoliteFactory = createFakePeerConnectionClass();
    const impoliteOut = [];
    const impoliteLink = createLink({
      polite: false,
      RTCPeerConnection: impoliteFactory.FakeRTCPeerConnection,
      onSignal: (s) => impoliteOut.push(s),
    });
    const impolitePc = impoliteFactory.instances[0];

    // Both browsers ask to negotiate, but only the impolite side offers, even when the polite one retries.
    await politePc.triggerNegotiationNeeded();
    await impolitePc.triggerNegotiationNeeded();
    politeLink.retry();
    await flushMicrotasks();
    expect(politeOut).toEqual([]);
    expect(impoliteOut).toEqual([{ kind: 'offer', sdp: 'offer-1' }]);
    await politeLink.handleSignal(impoliteOut[0]);
    await impoliteLink.handleSignal(politeOut[0]);
    expect(politeOut).toEqual([{ kind: 'answer', sdp: 'answer-1' }]);
    expect(impolitePc.signalingState).toBe('stable');

    // Later, both sides restart at the same time.
    politePc.restartIce();
    impolitePc.restartIce();
    await flushMicrotasks();
    const [, politeOffer] = politeOut, [, impoliteOffer] = impoliteOut;
    expect([politeOffer.kind, impoliteOffer.kind]).toEqual(['offer', 'offer']);

    // The impolite side ignores the colliding offer and any candidate for it.
    await impoliteLink.handleSignal(politeOffer);
    await impoliteLink.handleSignal({ kind: 'candidate', candidate: 'ignored', mid: '0' });
    expect(impolitePc.addedCandidates).toEqual([]);

    // The polite side gives up its own offer and answers the other.
    await politeLink.handleSignal(impoliteOffer);
    expect(politePc.remoteDescription.sdp).toBe(impoliteOffer.sdp);
    expect(politeOut[2]).toEqual({ kind: 'answer', sdp: 'answer-2' });
    await impoliteLink.handleSignal(politeOut[2]);
    expect(impolitePc.signalingState).toBe('stable');

    // Invalid or unknown signals are ignored safely.
    await politeLink.handleSignal(null);
    await politeLink.handleSignal({ kind: 'unknown' });

    politeLink.close();
    impoliteLink.close();
  });

  it('handles errors from WebRTC operations without throwing', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const link = createLink({
      polite: true,
      RTCPeerConnection: FakeRTCPeerConnection,
    });
    const pc = instances[0];

    pc.failSetLocal = true;
    await pc.triggerNegotiationNeeded();
    pc.failSetLocal = false;

    pc.failAddCandidate = true;
    await link.handleSignal({ kind: 'candidate', candidate: 'queued-bad', mid: '0' });
    await link.handleSignal({ kind: 'offer', sdp: 'ok-offer' });
    await link.handleSignal({ kind: 'candidate', candidate: 'direct-bad', mid: '0' });
    pc.failAddCandidate = false;

    pc.failSetRemote = true;
    await link.handleSignal({ kind: 'offer', sdp: 'bad-offer' });
    pc.failSetRemote = false;

    pc.failGetStats = true;
    pc.openChannels();
    await flushMicrotasks();
    expect(link.path).toBeNull();

    link.close();
  });

  it('requests TURN only after 4 s and only for host links, while spares retry every 10 s', async () => {
    const hostFactory = createFakePeerConnectionClass();
    let hostTurnRequests = 0;
    const hostLink = createLink({
      isHostLink: true,
      RTCPeerConnection: hostFactory.FakeRTCPeerConnection,
      onNeedTurn: () => hostTurnRequests++,
    });

    rs.advanceTimersByTime(3999);
    expect(hostTurnRequests).toBe(0);
    rs.advanceTimersByTime(1);
    expect(hostTurnRequests).toBe(1);

    // Applying TURN updates config and restarts ICE.
    const turnServers = [{ urls: ['stun:a'] }, { urls: ['turn:b'], username: 'u', credential: 'c' }];
    hostLink.applyTurn(turnServers);
    await flushMicrotasks();
    expect(hostFactory.instances[0].config).toEqual({ iceServers: turnServers, iceTransportPolicy: 'all' });
    expect(hostFactory.instances[0].iceRestartCount).toBe(1);
    hostLink.close();

    // Spare link never asks for TURN; on failure it retries silently after 10 s.
    const spareFactory = createFakePeerConnectionClass();
    let spareTurnRequests = 0;
    const spareLink = createLink({
      isHostLink: false,
      RTCPeerConnection: spareFactory.FakeRTCPeerConnection,
      onNeedTurn: () => spareTurnRequests++,
    });
    const sparePc = spareFactory.instances[0];

    rs.advanceTimersByTime(5000);
    expect(spareTurnRequests).toBe(0);

    // applyTurn is ignored on a spare link.
    spareLink.applyTurn(turnServers);
    await flushMicrotasks();
    expect(sparePc.iceRestartCount).toBe(0);

    sparePc.triggerConnectionState('failed');
    expect(spareLink.state).toBe('lost');
    rs.advanceTimersByTime(9999);
    await flushMicrotasks();
    expect(sparePc.iceRestartCount).toBe(0);
    rs.advanceTimersByTime(1);
    await flushMicrotasks();
    expect(sparePc.iceRestartCount).toBe(1);
    expect(spareTurnRequests).toBe(0);
    spareLink.close();
  });

  it('promotes a spare link to a host link on host change and starts the 4 s TURN rule', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    let turnRequests = 0;
    const link = createLink({
      isHostLink: false,
      RTCPeerConnection: FakeRTCPeerConnection,
      onNeedTurn: () => turnRequests++,
    });
    const pc = instances[0];

    // Spare fails and is waiting on 10 s retry.
    pc.triggerConnectionState('failed');
    expect(link.state).toBe('lost');

    // Host changes so this link is now a host link -> restarts immediately and starts 4 s TURN timer.
    link.setHostLink(true);
    await flushMicrotasks();
    expect(link.state).toBe('connecting');
    expect(pc.iceRestartCount).toBe(1);

    // Calling setHostLink with same value is a no-op.
    link.setHostLink(true);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(1);

    // Demoting back cancels the 4 s timer.
    link.setHostLink(false);
    rs.advanceTimersByTime(4000);
    expect(turnRequests).toBe(0);

    // Promoting again starts the 4 s timer and requests TURN.
    link.setHostLink(true);
    rs.advanceTimersByTime(4000);
    expect(turnRequests).toBe(1);
    link.close();
  });

  it('requests TURN immediately when forceRelay is enabled', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    let turnRequests = 0;
    const link = createLink({
      forceRelay: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onNeedTurn: () => turnRequests++,
    });

    expect(instances[0].config.iceTransportPolicy).toBe('relay');
    await flushMicrotasks();
    expect(turnRequests).toBe(1);

    // If TURN credentials have not arrived yet, recovery asks again after 5 s without restarting ICE.
    rs.advanceTimersByTime(5000);
    expect(turnRequests).toBe(2);
    expect(instances[0].iceRestartCount).toBe(0);

    link.applyTurn([{ urls: ['turn:r'], username: 'u', credential: 'c' }]);
    await flushMicrotasks();
    expect(instances[0].config.iceTransportPolicy).toBe('relay');
    expect(instances[0].iceRestartCount).toBe(1);
    link.close();
  });

  it('recovers from 2 s disconnected or failed and refreshes expired 2-hour TURN credentials', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    let now = 0;
    let turnRequests = 0;
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      now: () => now,
      onNeedTurn: () => turnRequests++,
    });
    const pc = instances[0];

    // Connect first so the initial 4 s TURN timer is cleared.
    pc.openChannels();
    expect(link.state).toBe('connected');

    // Brief disconnect that recovers before 2 s does not restart ICE.
    pc.triggerConnectionState('disconnected');
    pc.triggerConnectionState('disconnected');
    rs.advanceTimersByTime(1000);
    pc.triggerConnectionState('connected');
    rs.advanceTimersByTime(2000);
    expect(pc.iceRestartCount).toBe(0);

    // Sustained disconnect for 2 s restarts ICE.
    pc.triggerConnectionState('disconnected');
    now += 2000;
    rs.advanceTimersByTime(2000);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(1);

    // Apply TURN while still disconnected -> configures TURN and restarts ICE.
    link.applyTurn([{ urls: ['turn:b'] }], now);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(2);

    now += 2 * 60 * 60 * 1000;
    pc.triggerConnectionState('failed');
    expect(turnRequests).toBe(1);
    expect(pc.iceRestartCount).toBe(2);

    // Fresh TURN credentials arrive -> restarts ICE.
    link.applyTurn([{ urls: ['turn:b-new'] }], now);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(3);

    // Spare link disconnected for 2 s retries on its recovery loop.
    link.setHostLink(false);
    pc.triggerConnectionState('connected');
    pc.triggerConnectionState('disconnected');
    now += 2000;
    rs.advanceTimersByTime(2000);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(4);

    // Closing a channel after connected marks link lost.
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');
    pc.channels.state.triggerClose();
    expect(link.state).toBe('lost');

    link.close();
  });

  it('returns from lost to connected when ICE recovers without data channels closing', () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const states = [];
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onStateChange: (s) => states.push(s),
    });
    const pc = instances[0];

    pc.openChannels();
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');

    // ICE fails while channels remain open -> lost; then ICE recovers -> back to connected.
    pc.triggerConnectionState('failed');
    expect(link.state).toBe('lost');
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');
    expect(states).toEqual(['connected', 'lost', 'connected']);
    expect(rs.getTimerCount()).toBe(0);

    link.close();
  });

  it('retries with a new ICE-restart offer every 5 s even from have-local-offer and stops when connected', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const outgoing = [];
    let stalledCount = 0;
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onSignal: (s) => outgoing.push(s),
      onStalled: () => stalledCount++,
    });
    const pc = instances[0];

    // Initial offer is lost (socket was down), leaving pc in have-local-offer.
    await pc.triggerNegotiationNeeded();
    expect(pc.signalingState).toBe('have-local-offer');
    expect(outgoing).toHaveLength(1);

    // At 4 s: first TURN fallback asks for TURN without restarting ICE yet.
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();
    expect(outgoing).toHaveLength(1);

    // 5 s later (9 s total): TURN never came -> rolls back stale offer, restarts ICE, and signals stalled.
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    expect(outgoing).toHaveLength(2);
    expect(outgoing[1].sdp).toMatch(/^restart-offer-/);
    expect(stalledCount).toBe(1);

    // Another 5 s later (14 s total): rolls back again and sends another restart offer.
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    expect(outgoing).toHaveLength(3);

    // A rollback failure during recovery does not throw.
    pc.failSetLocal = true;
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    pc.failSetLocal = false;

    // Once connected, recovery loop stops and retry() is a no-op.
    pc.openChannels();
    pc.triggerConnectionState('connected');
    expect(rs.getTimerCount()).toBe(0);
    link.retry();
    await flushMicrotasks();
    expect(outgoing).toHaveLength(3);

    link.close();
  });

  it('does not restart ICE when late TURN credentials arrive on an already-connected direct link', () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
    });
    const pc = instances[0];

    pc.openChannels();
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');

    const beforeConfigs = pc.configurations.length;
    link.applyTurn([{ urls: ['turn:late'], username: 'u', credential: 'c' }]);
    expect(pc.configurations.length).toBe(beforeConfigs);
    expect(pc.iceRestartCount).toBe(0);

    // Changing hostLink while already connected does not disrupt the link or start timers.
    link.setHostLink(false);
    expect(rs.getTimerCount()).toBe(0);

    link.close();
  });

  it('reports lost immediately on disconnected and returns to connected when browser recovers alone', () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const states = [];
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onStateChange: (s) => states.push(s),
    });
    const pc = instances[0];

    pc.openChannels();
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');

    // Network drops -> browser reports disconnected -> link must immediately report lost, still waiting 2 s before restart.
    pc.triggerConnectionState('disconnected');
    expect(link.state).toBe('lost');
    rs.advanceTimersByTime(1000);
    expect(pc.iceRestartCount).toBe(0);

    // Browser recovers on its own -> link returns to connected without restarting ICE.
    pc.triggerConnectionState('connected');
    expect(link.state).toBe('connected');
    expect(states).toEqual(['connected', 'lost', 'connected']);
    expect(rs.getTimerCount()).toBe(0);

    link.close();
  });

  it('sends only one offer per restart, defers restart while an offer is in flight, and waits for applyTurn on first TURN request', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const outgoing = [];
    let turnRequests = 0;
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onSignal: (s) => outgoing.push(s),
      onNeedTurn: () => turnRequests++,
    });
    const pc = instances[0];

    // At 4 s: first TURN request asks for credentials WITHOUT restarting ICE yet.
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();
    expect(turnRequests).toBe(1);
    expect(pc.iceRestartCount).toBe(0);
    expect(outgoing).toHaveLength(0);

    // applyTurn arrives -> calls restartIce once -> sends exactly ONE offer (via negotiationneeded).
    link.applyTurn([{ urls: ['turn:t'] }]);
    await flushMicrotasks();
    expect(pc.iceRestartCount).toBe(1);
    expect(outgoing).toHaveLength(1);
    expect(outgoing[0]).toEqual({ kind: 'offer', sdp: 'restart-offer-1' });

    // While that offer is in flight (only 200 ms old), another restart does NOT overwrite it;
    // instead negotiationneeded fires automatically once the answer arrives.
    rs.advanceTimersByTime(200);
    link.applyTurn([{ urls: ['turn:t2'] }]);
    await flushMicrotasks();
    expect(outgoing).toHaveLength(1);

    await link.handleSignal({ kind: 'answer', sdp: 'remote-answer-1' });
    await flushMicrotasks();
    expect(outgoing).toHaveLength(2);
    expect(outgoing[1]).toEqual({ kind: 'offer', sdp: 'restart-offer-2' });

    // A late answer arriving in stable state does no harm.
    await link.handleSignal({ kind: 'answer', sdp: 'remote-answer-2' });
    expect(pc.signalingState).toBe('stable');
    await link.handleSignal({ kind: 'answer', sdp: 'stale-late-answer' });
    expect(pc.signalingState).toBe('stable');

    link.close();
  });

  it('rolls back a lost first offer and restarts ICE directly if TURN never arrives', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const outgoing = [];
    let turnRequests = 0;
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onSignal: (s) => outgoing.push(s),
      onNeedTurn: () => turnRequests++,
    });
    const pc = instances[0];

    // Initial offer at t = 0 is lost -> stuck in have-local-offer.
    // Overlapping negotiationneeded while an offer is in flight is ignored.
    const firstOffer = pc.triggerNegotiationNeeded();
    pc.triggerNegotiationNeeded();
    await firstOffer;
    expect(pc.signalingState).toBe('have-local-offer');
    expect(outgoing).toHaveLength(1);

    // At 4 s: first TURN request does not restart ICE yet.
    rs.advanceTimersByTime(4000);
    await flushMicrotasks();
    expect(turnRequests).toBe(1);
    expect(outgoing).toHaveLength(1);

    // TURN never arrives -> at 9 s (next 5 s retry), asks TURN again AND re-offers directly without dropping m-lines.
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    expect(turnRequests).toBe(2);
    expect(outgoing).toHaveLength(2);
    expect(outgoing[1]).toEqual({ kind: 'offer', sdp: 'restart-offer-2' });

    // Once an answer arrives (remoteDescription is set), a subsequent lost restart offer rolls back to stable and restarts ICE.
    await link.handleSignal({ kind: 'answer', sdp: 'remote-answer' });
    expect(pc.signalingState).toBe('stable');

    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    expect(pc.signalingState).toBe('have-local-offer');
    expect(outgoing).toHaveLength(3);

    // 5 s later with no answer -> rolls back and restarts ICE cleanly.
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    expect(outgoing).toHaveLength(4);
    expect(outgoing[3]).toEqual({ kind: 'offer', sdp: 'restart-offer-4' });

    // Rollback error on established connection does not throw.
    pc.failSetLocal = true;
    rs.advanceTimersByTime(5000);
    await flushMicrotasks();
    pc.failSetLocal = false;

    link.close();
  });

  it('detects direct and relayed path from stats with and without selectedCandidatePairId', async () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const changes = [];
    const link = createLink({
      RTCPeerConnection: FakeRTCPeerConnection,
      onStateChange: (s, p) => changes.push([s, p]),
    });
    const pc = instances[0];

    // 1. Standard stats with transport.selectedCandidatePairId -> direct.
    pc.stats = new Map([
      ['t1', { type: 'transport', selectedCandidatePairId: 'pair1' }],
      ['pair1', { type: 'candidate-pair', state: 'succeeded', localCandidateId: 'l1', remoteCandidateId: 'r1' }],
      ['l1', { type: 'local-candidate', candidateType: 'host' }],
      ['r1', { type: 'remote-candidate', candidateType: 'srflx' }],
    ]);
    pc.openChannels();
    await flushMicrotasks();
    expect(link.path).toBe('direct');

    // 2. Safari fallback without selectedCandidatePairId -> nominated succeeded pair with relay.
    pc.stats = new Map([
      ['pair2', { type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'l2', remoteCandidateId: 'r2' }],
      ['l2', { type: 'local-candidate', candidateType: 'relay' }],
      ['r2', { type: 'remote-candidate', candidateType: 'host' }],
    ]);
    pc.triggerConnectionState('connected');
    await flushMicrotasks();
    expect(link.path).toBe('relayed');
    expect(changes).toContainEqual(['connected', 'direct']);
    expect(changes).toContainEqual(['connected', 'relayed']);

    link.close();
  });

  it('enforces channel readiness and 32 KiB buffer limit on state channel, and cleans up on close', () => {
    const { FakeRTCPeerConnection, instances } = createFakePeerConnectionClass();
    const received = [];
    const link = createLink({
      isHostLink: true,
      RTCPeerConnection: FakeRTCPeerConnection,
      onMessage: (ch, data) => received.push([ch, data]),
    });
    const pc = instances[0];
    const bytes = new Uint8Array([16, 1, 2]);

    // Not open yet -> false.
    expect(link.send('state', bytes)).toBe(false);
    expect(link.send('unknown', bytes)).toBe(false);

    pc.openChannels();
    expect(link.send('state', bytes)).toBe(true);
    expect(link.send('events', bytes)).toBe(true);

    // Above 32 KiB bufferedAmount -> state skipped, events still sent.
    pc.channels.state.bufferedAmount = 32 * 1024 + 1;
    pc.channels.events.bufferedAmount = 32 * 1024 + 1;
    expect(link.send('state', bytes)).toBe(false);
    expect(link.send('events', bytes)).toBe(true);

    pc.channels.state.triggerMessage(bytes.buffer);
    expect(received).toEqual([['state', bytes.buffer]]);

    link.close();
    expect(pc.closed).toBe(true);
    expect(pc.channels.state.closed).toBe(true);
    expect(pc.channels.events.closed).toBe(true);
    expect(pc.onnegotiationneeded).toBeNull();
    expect(pc.onicecandidate).toBeNull();
    expect(pc.onconnectionstatechange).toBeNull();
    expect(link.send('events', bytes)).toBe(false);
    expect(rs.getTimerCount()).toBe(0);

    // Calling close twice is safe.
    link.close();
  });
});
