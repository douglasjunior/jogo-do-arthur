import { wrapRace, unwrapRace, unpackState } from './race-packet.js';

export const ASLEEP_MS = 1000;
export const FREEZE_MS = 1500;
const REPORT_MS = 4000, TIMEOUT_MS = 30000;
const ACK_WINDOW_MS = 3000, RESUME_DELAY_MS = 1000;

export function createRecovery({ number, size, me, host, epoch, others, localNow, now, send, reportMissing, handover,
  remaining, onFreeze, changeHost, acknowledge, acceptAck, save, restore, schedule, lose }) {
  let round = 0, online = others, last = localNow(), heard = last, reported = -Infinity;
  let frozen = false, stopped, resumeAt = null, waitingSince = null, announced = -Infinity;
  let handingOver = false, accepted = -1, resumedAt = -Infinity;
  const ready = new Set(), pending = new Set(), probes = new Set();
  const isHost = () => host === me;
  const write = (to, kind, body, channel = 'events') => send(to, channel, wrapRace(number, epoch, round, kind, body));
  const hear = () => { heard = localNow(); reported = -Infinity; };

  function freeze() {
    if (!frozen) { stopped = remaining(); onFreeze(); }
    frozen = true;
    resumeAt = waitingSince = null;
    announced = -Infinity;
    probes.clear();
    ready.clear();
    pending.clear();
    if (isHost()) round++;
  }

  function offer(to) {
    const at = resumeAt ?? now();
    write(to, 'resume', save(at, resumeAt === null ? remaining() : stopped));
  }

  function beginResume() {
    resumeAt = now() + RESUME_DELAY_MS;
    stopped = schedule(resumeAt, stopped, ready);
    for (const id of others) pending.add(id);
    announced = localNow();
    pending.forEach(offer);
  }

  function answerProbes() {
    for (const id of probes) {
      if (frozen && resumeAt === null) write(id, 'freeze');
      else if (remaining() !== null) offer(id);
    }
    probes.clear();
  }

  function hostMessage(from, { kind, round: incoming, body }) {
    // Only a running game loop can confirm that the host is still advancing.
    if (kind === 'probe' && incoming <= round) probes.add(from);
    if (incoming !== round) return;
    if (kind === 'resumed') pending.delete(from);
    if (kind === 'ack' && frozen && resumeAt === null && !ready.has(from) && acceptAck(from, body)) {
      ready.add(from);
      hear();
      waitingSince ??= localNow();
    }
  }

  function guestMessage({ kind, round: incoming, body }) {
    if (incoming < round) return;
    if (kind === 'freeze' && incoming > accepted) {
      if (!frozen || round !== incoming) freeze();
      round = incoming;
      hear();
      write(host, 'ack', acknowledge());
    }
    if (kind !== 'resume') return;
    const state = unpackState(body, now(), size);
    if (!state) return;
    if (incoming > accepted || (frozen && resumeAt === null && state.at > resumedAt)) {
      round = accepted = incoming;
      resumedAt = resumeAt = state.at;
      stopped = state.remaining;
      frozen = true;
      restore(state);
      hear();
    }
    write(host, 'resumed');
  }

  return {
    get host() { return host; },
    get isHost() { return isHost(); },
    get frozen() { return frozen; },
    get stopped() { return stopped; },
    hear,
    loading() {
      for (const id of others) if (isHost() || id === host) write(id, 'loading');
    },
    catchUp: offer,
    send: (to, channel, body) => write(to, 'data', body, channel),
    checkpoint(body) { for (const id of others) write(id, 'checkpoint', body); },
    receive(from, channel, bytes, attached) {
      if (!others.includes(from) || (!isHost() && from !== host)) return;
      const packet = unwrapRace(bytes, number, epoch);
      if (!packet) return;
      if (packet.kind === 'loading' && channel === 'events') {
        if (isHost() && frozen) waitingSince ??= localNow();
        hear();
        return;
      }
      if (packet.kind === 'data') return !frozen && packet.round === round ? packet : null;
      if (channel !== 'events' || !attached) return;
      if (packet.kind === 'checkpoint') {
        if (!isHost() && !frozen && packet.round === round) return unpackState(packet.body, now(), size);
      } else if (isHost()) hostMessage(from, packet);
      else guestMessage(packet);
    },
    room(state, active) {
      if (state.epoch < epoch) return;
      online = others.filter((id) => state.devices.some((d) => d.id === id && d.online));
      if (state.epoch === epoch) return;
      if (active) freeze();
      host = state.hostId;
      epoch = state.epoch;
      round = 0;
      accepted = -1;
      handingOver = false;
      hear();
      if (!active) return;
      changeHost();
      if (isHost()) waitingSince = localNow();
    },
    hide() {
      if (!isHost() || handingOver || !online.length) return;
      handingOver = true;
      handover(epoch);
    },
    update(starting) {
      const t = localNow(), gap = t - last;
      last = t;
      if (gap > ASLEEP_MS && heard <= t - gap) heard += gap;
      if (resumeAt !== null && now() >= resumeAt) {
        frozen = false;
        resumeAt = null;
        hear();
      }
      if (resumeAt !== null) return answerProbes();
      const silent = t - heard;
      if (isHost() && !online.length && !frozen) hear();
      // A host that slept this long left the guests stopped, so it asks where they are before going on.
      else if (!frozen && !starting && (silent >= FREEZE_MS || (isHost() && gap >= FREEZE_MS))) freeze();
      answerProbes();
      if (!frozen) {
        if (pending.size && t - announced >= 1000) { announced = t; pending.forEach(offer); }
        return;
      }
      if (silent >= TIMEOUT_MS) return lose();
      if (!isHost() && silent >= REPORT_MS && t - reported >= 2000) {
        reported = t;
        reportMissing(epoch);
      }
      if (t - announced >= 500) {
        announced = t;
        if (isHost()) {
          for (const id of online) if (!ready.has(id)) write(id, 'freeze');
        } else write(host, 'probe');
      }
      if (isHost() && (online.every((id) => ready.has(id)) ||
          (waitingSince !== null && t - waitingSince >= ACK_WINDOW_MS))) beginResume();
    },
  };
}
