// Standalone network test page for verifying real-device WebRTC and TURN connectivity.

import { GAME_VERSION } from './version.js';
import { createSession } from './net/session.js';
import { readServer } from './net/room-link.js';

const KIND_CLIENT_STATE = 16; // 150 B at 30/s from each non-host to host
const KIND_HOST_STATE = 17;   // 200 B at 20/s from host to everyone
const KIND_HOST_FULL = 18;    // 1.5 KB at 2/s from host to everyone
const KIND_EVENT = 19;        // 1/s reliable ordered event

const CLIENT_STATE_BYTES = 150;
const HOST_STATE_BYTES = 200;
const HOST_FULL_BYTES = 1536;
const EVENT_BYTES = 16;

const ERROR_TEXT = {
  'room-full': 'A sala está cheia.',
  'room-not-found': 'Sala não encontrada.',
  'version-mismatch': 'Versão diferente. Atualize a página.',
  'rejoin-refused': 'Não foi possível voltar para a sala.',
  'too-many-attempts': 'Muitas tentativas. Espere um pouco.',
  'server-full': 'O servidor está cheio agora.',
  'turn-unavailable': 'Servidor TURN indisponível.',
  'peer-unavailable': 'O outro aparelho não respondeu.',
  'connection-closed': 'Não deu para conectar ao servidor da sala.',
};

const $ = (id) => document.getElementById(id);
const createButton = $('b-create');
const joinButton = $('b-join');
const leaveButton = $('b-leave');
const codeInput = $('code-input');
const relayCheckbox = $('c-relay');
const setupControls = $('setup-controls');
const codeBox = $('code-box');
const codeEl = $('code');
const statusEl = $('status');
const roomCard = $('room-card');
const devicesEl = $('devices');
const diagnosticsEl = $('diagnostics');

const customServer = readServer(location.href);

let session = null;
let trafficTimers = [];
let renderTimer = null;
let sendSeq = { client: 0, host: 0, full: 0, event: 0 };
const peerStats = new Map();
let connections = [];

// Names the kind of address without showing the address itself, so screenshots are safe to share.
function candidateKind(text) {
  const parts = (text ?? '').split(' ');
  const address = parts[4] ?? '';
  const type = parts[7];
  if (type === 'relay') return 'TURN';
  const family = address.includes(':') ? 'IPv6' : 'IPv4';
  if (type === 'srflx') return `internet ${family}`;
  if (type !== 'host') return null;
  return address.endsWith('.local') ? 'casa escondido' : `casa ${family}`;
}

function DiagnosedConnection(config) {
  const pc = new RTCPeerConnection(config);
  const entry = { pc, sent: new Set(), received: new Set(), pairs: '' };
  const note = (set, candidate) => {
    const kind = candidateKind(candidate);
    if (kind) set.add(kind);
  };
  pc.addEventListener('icecandidate', (event) => note(entry.sent, event.candidate?.candidate));
  const add = pc.addIceCandidate.bind(pc);
  pc.addIceCandidate = (candidate) => {
    note(entry.received, candidate?.candidate);
    return add(candidate);
  };
  connections.push(entry);
  return pc;
}

async function refreshDiagnostics() {
  connections = connections.filter((entry) => entry.pc.signalingState !== 'closed');
  for (const entry of connections) {
    try {
      const stats = await entry.pc.getStats();
      const pairs = new Set();
      for (const report of stats.values()) {
        if (report.type !== 'candidate-pair') continue;
        const local = stats.get(report.localCandidateId)?.candidateType ?? '?';
        const remote = stats.get(report.remoteCandidateId)?.candidateType ?? '?';
        const result = report.state === 'succeeded' ? 'ok' : report.state === 'failed' ? 'falhou' : 'tentando';
        pairs.add(`${local}→${remote} ${result}`);
      }
      entry.pairs = [...pairs].sort().join(', ');
    } catch {
      // The connection can close while its stats are being read.
    }
  }
  diagnosticsEl.textContent = connections.map((entry, index) => [
    `Conexão ${index + 1}`,
    `Enviou: ${[...entry.sent].join(', ') || '—'}`,
    `Recebeu: ${[...entry.received].join(', ') || '—'}`,
    `Tentativas: ${entry.pairs || '—'}`,
  ].join('\n')).join('\n\n');
}

function getPeerStats(id) {
  let entry = peerStats.get(id);
  if (!entry) {
    entry = {
      recentTimestamps: [],
      channels: new Map(),
      received: 0,
      lost: 0,
      eventLastSeq: 0,
      eventOrderErrors: 0,
    };
    peerStats.set(id, entry);
  }
  return entry;
}

function makePacket(kind, size, seq) {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  bytes[0] = kind;
  view.setUint32(1, seq, true);
  return bytes;
}

function handleMessage(from, channel, bytes) {
  if (bytes.byteLength < 5) return;
  const kind = bytes[0];
  const seq = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true);
  const stats = getPeerStats(from);
  const now = performance.now();

  stats.recentTimestamps.push(now);
  stats.received++;

  if (channel === 'events' && kind === KIND_EVENT) {
    if (stats.eventLastSeq > 0 && seq !== stats.eventLastSeq + 1) {
      stats.eventOrderErrors++;
    }
    stats.eventLastSeq = seq;
    return;
  }

  const stream = stats.channels.get(kind) ?? { lastSeq: 0 };
  if (stream.lastSeq > 0 && seq > stream.lastSeq + 1) {
    stats.lost += seq - stream.lastSeq - 1;
  }
  if (seq > stream.lastSeq) stream.lastSeq = seq;
  stats.channels.set(kind, stream);
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = isError ? 'error' : '';
}

function stopTraffic() {
  for (const id of trafficTimers) clearInterval(id);
  trafficTimers = [];
  clearInterval(renderTimer);
  renderTimer = null;
}

function startTraffic() {
  stopTraffic();
  sendSeq = { client: 0, host: 0, full: 0, event: 0 };

  // 30/s (150 B) from non-host to host
  trafficTimers.push(setInterval(() => {
    if (!session || session.isHost) return;
    session.sendToHost('state', makePacket(KIND_CLIENT_STATE, CLIENT_STATE_BYTES, ++sendSeq.client));
  }, 1000 / 30));

  // 20/s (200 B) from host to everyone
  trafficTimers.push(setInterval(() => {
    if (!session || !session.isHost) return;
    session.broadcast('state', makePacket(KIND_HOST_STATE, HOST_STATE_BYTES, ++sendSeq.host));
  }, 50));

  // 2/s (1.5 KB) from host to everyone
  trafficTimers.push(setInterval(() => {
    if (!session || !session.isHost) return;
    session.broadcast('state', makePacket(KIND_HOST_FULL, HOST_FULL_BYTES, ++sendSeq.full));
  }, 500));

  // 1/s reliable ordered event
  trafficTimers.push(setInterval(() => {
    if (!session) return;
    const packet = makePacket(KIND_EVENT, EVENT_BYTES, ++sendSeq.event);
    if (session.isHost) session.broadcast('events', packet);
    else session.sendToHost('events', packet);
  }, 1000));

  trafficTimers.push(setInterval(refreshDiagnostics, 1000));
  renderTimer = setInterval(render, 250);
}

function formatPath(path) {
  if (path === 'direct') return 'Direto';
  if (path === 'relayed') return 'Pelo servidor (TURN)';
  return '—';
}

function formatState(state) {
  if (state === 'connected') return { text: 'Conectado', cls: 'ok' };
  if (state === 'lost') return { text: 'Desconectado', cls: 'bad' };
  return { text: 'Conectando...', cls: '' };
}

function render() {
  if (!session) return;
  const now = performance.now();
  const list = session.info();
  devicesEl.textContent = '';

  list.forEach((dev, index) => {
    const card = document.createElement('div');
    card.className = dev.self ? 'device self' : 'device';

    const head = document.createElement('div');
    head.className = 'device-head';

    const name = document.createElement('span');
    name.className = 'device-name';
    name.textContent = dev.self ? 'Você' : `Aparelho ${index + 1}`;
    head.appendChild(name);

    if (dev.host) {
      const hostTag = document.createElement('span');
      hostTag.className = 'tag host';
      hostTag.textContent = 'Host';
      head.appendChild(hostTag);
    }

    const st = formatState(dev.state);
    const stateTag = document.createElement('span');
    stateTag.className = st.cls ? `tag ${st.cls}` : 'tag';
    stateTag.textContent = st.text;
    head.appendChild(stateTag);

    card.appendChild(head);

    if (!dev.self) {
      const pStats = getPeerStats(dev.id);
      const cutoff = now - 1000;
      while (pStats.recentTimestamps.length && pStats.recentTimestamps[0] < cutoff) {
        pStats.recentTimestamps.shift();
      }
      const msgPerSec = pStats.recentTimestamps.length;
      const total = pStats.received + pStats.lost;
      const lossPct = total > 0 ? ((pStats.lost / total) * 100).toFixed(1) : '0.0';
      const eventsOk = pStats.eventOrderErrors === 0 ? 'OK' : `${pStats.eventOrderErrors} fora de ordem`;

      const grid = document.createElement('div');
      grid.className = 'stats';
      grid.innerHTML = [
        `<div><span>Caminho</span>${formatPath(dev.path)}</div>`,
        `<div><span>Ping</span>${dev.ping === null ? '—' : `${Math.round(dev.ping)} ms`}</div>`,
        `<div><span>Oscilação</span>${dev.jitter === null ? '—' : `${Math.round(dev.jitter)} ms`}</div>`,
        `<div><span>Mensagens/s</span>${msgPerSec}</div>`,
        `<div><span>Perda</span>${lossPct}%</div>`,
        `<div><span>Eventos</span>${eventsOk}</div>`,
      ].join('');
      card.appendChild(grid);
    }

    devicesEl.appendChild(card);
  });
}

function setConnectedUi(inRoom, code = '') {
  setupControls.hidden = inRoom;
  relayCheckbox.disabled = inRoom;
  codeBox.hidden = !inRoom;
  roomCard.hidden = !inRoom;
  codeEl.textContent = code;
}

function cleanupSession() {
  stopTraffic();
  if (session) {
    session.leave();
    session = null;
  }
  peerStats.clear();
  connections = [];
  diagnosticsEl.textContent = '';
  devicesEl.textContent = '';
  setConnectedUi(false);
}

async function startSession(mode) {
  const code = codeInput.value.trim().toUpperCase();
  if (mode === 'join' && code.length !== 6) {
    setStatus('Digite as 6 letras do código.', true);
    return;
  }

  cleanupSession();
  createButton.disabled = true;
  joinButton.disabled = true;
  setStatus('Conectando...');

  session = createSession({
    version: GAME_VERSION,
    seats: 1,
    url: customServer,
    forceRelay: relayCheckbox.checked,
    RTCPeerConnection: DiagnosedConnection,
    onMessage: handleMessage,
    onState: () => render(),
    onError: (errCode) => {
      setStatus(ERROR_TEXT[errCode] ?? `Erro: ${errCode}`, true);
    },
    onLost: () => {
      setStatus('Sem contato com o servidor da sala. As conexões diretas seguem ativas.', true);
    },
  });

  try {
    const joined = mode === 'create' ? await session.create() : await session.join(code);
    setConnectedUi(true, joined.code);
    setStatus('Na sala. Passe o código para os outros aparelhos.');
    startTraffic();
    render();
  } catch (error) {
    const msg = ERROR_TEXT[error.message] ?? 'Não foi possível entrar na sala.';
    cleanupSession();
    setStatus(msg, true);
  } finally {
    createButton.disabled = false;
    joinButton.disabled = false;
  }
}

createButton.addEventListener('click', () => startSession('create'));
joinButton.addEventListener('click', () => startSession('join'));
codeInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') startSession('join');
});
leaveButton.addEventListener('click', () => {
  cleanupSession();
  setStatus('Você saiu da sala.');
});
