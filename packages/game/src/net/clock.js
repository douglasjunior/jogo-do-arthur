// Estimates round-trip time, jitter, and clock offset to a remote peer.
// Offset uses the lowest-RTT sample in a rolling window so a single slow packet does not skew it.

const WINDOW_SIZE = 16;
const RTT_ALPHA = 0.2;
const JITTER_ALPHA = 0.25;

export function createClock(now = () => performance.now()) {
  const samples = [];
  let smoothedRtt = null;
  let smoothedJitter = null;
  let bestOffset = 0;

  function sample(sent, remoteTime, received = now()) {
    const rtt = received - sent;
    if (!Number.isFinite(rtt) || rtt < 0 || !Number.isFinite(remoteTime) || remoteTime < 0) return false;

    if (smoothedRtt === null) {
      smoothedRtt = rtt;
      smoothedJitter = 0;
    } else {
      const diff = Math.abs(rtt - smoothedRtt);
      smoothedRtt += (rtt - smoothedRtt) * RTT_ALPHA;
      smoothedJitter += (diff - smoothedJitter) * JITTER_ALPHA;
    }

    const offset = remoteTime - (sent + rtt / 2);
    samples.push({ rtt, offset });
    if (samples.length > WINDOW_SIZE) samples.shift();

    let best = samples[0];
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].rtt < best.rtt) best = samples[i];
    }
    bestOffset = best.offset;
    return true;
  }

  return {
    sample,
    rtt: () => smoothedRtt,
    jitter: () => smoothedJitter,
    offset: () => bestOffset,
    toRemote: (t = now()) => t + bestOffset,
    toLocal: (t) => t - bestOffset,
  };
}
