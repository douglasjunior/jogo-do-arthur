// Injectable fakes for WebSocket, RTCPeerConnection, and window in unit tests.

export function createFakeWindow(hostname = 'douglasjunior.work') {
  const listeners = new Map();
  return {
    location: { hostname },
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn(event);
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

export function createFakeWebSocketClass() {
  const instances = [];

  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      this.closed = false;
      this._listeners = new Map();
      instances.push(this);
    }

    addEventListener(type, fn) {
      let list = this._listeners.get(type);
      if (!list) {
        list = [];
        this._listeners.set(type, list);
      }
      list.push(fn);
    }

    _emit(type, event = {}) {
      for (const fn of [...(this._listeners.get(type) ?? [])]) fn(event);
    }

    send(data) {
      this.sent.push(JSON.parse(data));
    }

    close() {
      this.closed = true;
      this.readyState = 3;
    }

    triggerOpen() {
      this.readyState = 1;
      this._emit('open');
    }

    triggerMessage(payload) {
      const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
      this._emit('message', { data });
    }

    triggerRawMessage(data) {
      this._emit('message', { data });
    }

    triggerClose() {
      this.readyState = 3;
      this._emit('close');
    }

    triggerError() {
      this._emit('error');
    }
  }

  return { FakeWebSocket, instances };
}

class FakeDataChannel {
  constructor(label, options) {
    this.label = label;
    this.options = options;
    this.binaryType = 'blob';
    this.readyState = 'connecting';
    this.bufferedAmount = 0;
    this.sent = [];
    this.closed = false;
    this.onopen = null;
    this.onclose = null;
    this.onmessage = null;
  }

  send(data) {
    this.sent.push(data);
  }

  close() {
    this.closed = true;
    this.readyState = 'closed';
  }

  triggerOpen() {
    this.readyState = 'open';
    this.onopen?.();
  }

  triggerClose() {
    this.readyState = 'closed';
    this.onclose?.();
  }

  triggerMessage(data) {
    this.onmessage?.({ data });
  }
}

export function createFakePeerConnectionClass() {
  const instances = [];

  class FakeRTCPeerConnection {
    constructor(config) {
      this.config = config;
      this.configurations = [config];
      this.signalingState = 'stable';
      this.connectionState = 'new';
      this.localDescription = null;
      this.remoteDescription = null;
      this.channels = {};
      this.addedCandidates = [];
      this.iceRestartCount = 0;
      this.closed = false;
      this.stats = new Map();
      this.failAddCandidate = false;
      this.failSetRemote = false;
      this.failSetLocal = false;
      this.failGetStats = false;
      this.onnegotiationneeded = null;
      this.onicecandidate = null;
      this.onconnectionstatechange = null;
      this._offerCount = 0;
      this._answerCount = 0;
      instances.push(this);
    }

    createDataChannel(label, options) {
      const ch = new FakeDataChannel(label, options);
      this.channels[label] = ch;
      return ch;
    }

    setConfiguration(config) {
      this.config = config;
      this.configurations.push(config);
    }

    restartIce() {
      this.iceRestartCount++;
    }

    async createOffer(options = {}) {
      if (this.failSetLocal) throw new Error('createOffer failed');
      this._offerCount++;
      return {
        type: 'offer',
        sdp: options.iceRestart ? `restart-offer-${this._offerCount}` : `offer-${this._offerCount}`,
      };
    }

    async setLocalDescription(desc) {
      if (this.failSetLocal) throw new Error('setLocalDescription failed');
      if (desc?.type === 'rollback') {
        this.signalingState = 'stable';
        this.localDescription = null;
        return;
      }
      if (desc?.type === 'offer') {
        this.localDescription = desc;
        this.signalingState = 'have-local-offer';
        return;
      }
      if (this.signalingState === 'have-remote-offer') {
        this._answerCount++;
        this.localDescription = { type: 'answer', sdp: `answer-${this._answerCount}` };
        this.signalingState = 'stable';
      } else {
        this._offerCount++;
        this.localDescription = { type: 'offer', sdp: `offer-${this._offerCount}` };
        this.signalingState = 'have-local-offer';
      }
    }

    async setRemoteDescription(desc) {
      if (this.failSetRemote) throw new Error('setRemoteDescription failed');
      this.remoteDescription = desc;
      if (desc.type === 'offer') this.signalingState = 'have-remote-offer';
      else if (desc.type === 'answer') this.signalingState = 'stable';
    }

    async addIceCandidate(candidate) {
      if (this.failAddCandidate) throw new Error('addIceCandidate failed');
      this.addedCandidates.push(candidate);
    }

    async getStats() {
      if (this.failGetStats) throw new Error('getStats failed');
      return this.stats;
    }

    close() {
      this.closed = true;
      this.connectionState = 'closed';
    }

    triggerNegotiationNeeded() {
      return this.onnegotiationneeded?.();
    }

    triggerIceCandidate(candidate) {
      this.onicecandidate?.({ candidate });
    }

    triggerConnectionState(next) {
      this.connectionState = next;
      this.onconnectionstatechange?.();
    }

    openChannels() {
      this.channels.state.triggerOpen();
      this.channels.events.triggerOpen();
    }
  }

  return { FakeRTCPeerConnection, instances };
}

export async function flushMicrotasks(turns = 6) {
  for (let i = 0; i < turns; i++) await Promise.resolve();
}
