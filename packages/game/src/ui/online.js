// The room window, available with ?online. It connects the devices, and the host starts each race
// with the character, track, and lap screens the game already has.
import { $, LAPS, PLAYERS, STEERING_RATE, setLaps } from '../util.js';
import { CHARACTERS } from '../heroes.js';
import * as P from '../world/track.js';
import { TRACKS } from '../world/tracks.js';
import { showTrack } from '../world/scene.js';
import { race } from '../race/state.js';
import { startRace, finishOnline, pause } from '../race/race.js';
import { buildGrid } from '../race/grid.js';
import { VERSION } from '../net/messages.js';
import { createSession } from '../net/session.js';
import { createOnlineRace } from '../net/online-race.js';
import { createBadNetwork, parseBadNetwork } from '../net/bad-network.js';
import { decodeEvent, encodeEvent } from '../net/race-events.js';
import { resolveCharacters } from '../net/host.js';
import { finishTimes } from './results.js';
import { goToMenu } from './menu.js';
import { closeTracks, tracksOpen } from './tracks.js';
import { closeHelp, helpOpen } from './help.js';
import { chooseSolo, closeDuo, duoOpen, openDuo } from './duo.js';
import { showHint } from './fullscreen.js';
import { preloadWorld } from './preload.js';

const LOADING_FRAME_BUDGET = 9, REFRESH_INTERVAL = 500, INVITE_TIMEOUT = 8000; // Milliseconds.
const parameters = new URLSearchParams(location.search);
const ENTRY_BUTTONS = ['b-online-create', 'b-online-join', 'b-online-one', 'b-online-two'];
const ERRORS = {
  'room-full': 'A sala está cheia.',
  'room-not-found': 'Não achei essa sala. Confira o código.',
  'version-mismatch': 'O jogo mudou. Atualize a página nos aparelhos.',
  'rejoin-refused': 'Não deu para voltar para a sala.',
  'too-many-attempts': 'Muitas tentativas. Espere um minutinho.',
  'server-full': 'Muita gente jogando agora. Tente daqui a pouco.',
};

let session = null, seats = 1, network = null, refreshedAt = 0;
let pending = null; // The race waiting for this device to build the track.
let ownChoices = null; // This device's track and laps, back after a race with the host's.
let lastNumber = 0;
let cancelledNumber = null; // The race this host ended early, for devices that missed the news.
let invitingSince = null; // When the host asked to start, while a device is still connecting.
const characters = new Map(), sentCharacters = new Map(); // By device.
const frame = P.newFrame();
const track = {
  curvatureAt: (s) => { P.frame(s, frame); return frame.k; },
  limitAt: (s, d) => P.limitAt(s, d),
  steeringRate: STEERING_RATE,
};

// On touch screens the window shows its own letters, because the device's keyboard covers most of a phone on its side.
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', touchScreen = matchMedia('(pointer: coarse)');
const typingCode = () => !$('online-letters').hidden;
function showLetters(on) {
  $('online-letters').hidden = !on;
  $('online').classList.toggle('typing-code', on);
}
function letterButton(text, name, change) {
  const button = document.createElement('button'), input = $('online-code-input');
  button.textContent = text;
  button.setAttribute('aria-label', name);
  button.onclick = () => { input.value = change(input.value).slice(0, input.maxLength); };
  return button;
}

export const onlineOpen = () => !$('online').hidden;
export function openOnline() {
  $('online').hidden = false;
  document.body.classList.add('choosing-online');
  showRoom();
}
export function closeOnline() {
  $('online-code-input').blur(); // Closes the on-screen keyboard.
  showLetters(false);
  $('online').hidden = true;
  document.body.classList.remove('choosing-online');
}
// A device enters the room with as many players as it has now, one or two.
export function showOnlinePlayers() {
  $('b-online-one').setAttribute('aria-pressed', PLAYERS === 1);
  $('b-online-two').setAttribute('aria-pressed', PLAYERS === 2);
}
// The second player needs a controller, so the duo setup opens first and then returns here.
function chooseTwo() {
  if (PLAYERS === 2) return;
  closeOnline();
  openDuo(openOnline);
}
const say = (text) => { $('online-status').textContent = text; };
export function showWaiting(text) {
  $('online-waiting').textContent = text;
  $('online-waiting').hidden = !text;
}

function send(device, channel, bytes) {
  const current = session, deliver = () => current?.sendTo(device, channel, bytes);
  if (!network) return deliver();
  network.send(channel, deliver);
  return true;
}

function showRoom() {
  race.inRoom = !!session?.code;
  document.body.classList.toggle('in-room', race.inRoom);
  document.body.classList.toggle('room-guest', race.inRoom && !session.isHost);
  $('online-entry').hidden = $('online-players').hidden = race.inRoom;
  showOnlinePlayers();
  $('online-room').hidden = $('b-online-ok').hidden = $('b-online-leave').hidden = !race.inRoom;
  $('b-online-close').hidden = race.inRoom;
  $('b-online').setAttribute('aria-pressed', race.inRoom);
  $('b-resume').textContent = race.inRoom ? 'Voltar à corrida' : 'Continuar';
  $('b-menu').textContent = race.inRoom ? 'Sair da sala' : 'Sair da corrida';
  $('b-leave-room').hidden = true;
  if (!race.inRoom) return;
  showLetters(false);
  $('online-code').textContent = session.code;
  let player = 0;
  $('online-devices').replaceChildren(...session.info().map((device) => {
    const chosen = device.self ? ownCharacters() : characters.get(device.id) ?? [];
    const names = Array.from({ length: device.seats }, (_, seat) => {
      const name = CHARACTERS[chosen[seat]]?.name;
      return `Jogador ${++player}${name ? ` · ${name}` : ''}`;
    });
    const link = !device.online ? 'caiu' : device.state !== 'connected' ? 'conectando…'
      : `${Math.round(device.ping ?? 0)} ms · ${device.path === 'relayed' ? 'pelo servidor' : 'direto'}`;
    const li = document.createElement('li'), who = document.createElement('b'), how = document.createElement('small');
    who.textContent = names.join(' e ');
    how.textContent = [device.host && 'criou a sala', device.self ? 'você' : link].filter(Boolean).join(' · ');
    li.append(who, how);
    return li;
  }));
  if (race.state === 'menu') say(session.isHost ? 'Passe o código para quem vai jogar.' : 'Escolha seu herói e espere a corrida começar.');
}

const ownCharacters = () => race.chosen.slice(0, seats);
// Everyone hears about each choice, and a device that connects later hears about it then.
// The host only invites devices it heard from, so waiting for the first ping also means every clock is in sync.
function shareCharacters() {
  const chars = ownCharacters(), key = chars.join();
  for (const { id, self, state, ping } of session.info()) {
    if (self) continue;
    if (state !== 'connected') sentCharacters.delete(id);
    else if (ping !== null && sentCharacters.get(id) !== key && send(id, 'events', encodeEvent({ type: 'chars', chars }))) sentCharacters.set(id, key);
  }
}

function receive(from, channel, bytes) {
  const event = channel === 'events' ? decodeEvent(bytes) : null;
  if (event?.type === 'chars') characters.set(from, event.chars);
  else if (event?.type === 'start') { if (from === session.hostId && isNewStart(event, from)) prepare(event, from); }
  else if (pending || race.online) (pending?.online ?? race.online).receive(from, channel, bytes);
  // This device is back at the menu, so the sender is still in the race that was cancelled.
  else if (cancelledNumber !== null) send(from, 'events', encodeEvent({ type: 'cancel', race: cancelledNumber }));
}

// The grid must seat exactly the players of this device, and a repeated message must not restart the race.
function isNewStart({ race: number, grid }, from) {
  const current = pending?.online ?? race.online;
  return grid.filter((entry) => entry.device === session.deviceId).length === seats && !(current?.number === number && current.host === from);
}

function endRace() {
  invitingSince = null;
  pending = race.online = null;
  showWaiting('');
  if (!ownChoices) return;
  setLaps(ownChoices.laps);
  if (P.current !== ownChoices.track) showTrack(ownChoices.track);
  ownChoices = null;
}

const canJoin = (device) => device.self || (device.online && device.state === 'connected' && characters.get(device.id)?.length === device.seats);

// The host calls this with the track already on screen. A device that has just entered gets some time to connect.
export function startOnlineRace() {
  if (!session?.isHost) return goToMenu();
  if (race.state !== 'menu') goToMenu();
  endRace();
  invitingSince = performance.now();
  showWaiting('Esperando todo mundo…');
}

function invite() {
  if (!session.isHost) return endRace();
  if (performance.now() - invitingSince < INVITE_TIMEOUT && session.info().some((device) => device.online && !canJoin(device))) return;
  endRace();
  const devices = session.info().filter(canJoin)
    .map(({ id, self }) => ({ id, chars: self ? ownCharacters() : characters.get(id) }));
  const grid = buildGrid(resolveCharacters(devices, CHARACTERS.length), CHARACTERS.length);
  const start = { type: 'start', race: (lastNumber % 65535) + 1, track: TRACKS[P.current].id, laps: LAPS, grid };
  for (const { id } of devices) if (id !== session.deviceId) send(id, 'events', encodeEvent(start));
  prepare(start, session.deviceId);
}

function prepare(start, host) {
  if (tracksOpen()) closeTracks();
  if (helpOpen()) closeHelp();
  if (duoOpen()) closeDuo();
  if (onlineOpen()) closeOnline();
  if (race.state !== 'menu') goToMenu();
  endRace();
  lastNumber = start.race;
  cancelledNumber = null;
  const current = session;
  pending = {
    start, track: TRACKS.findIndex(({ id }) => id === start.track),
    online: createOnlineRace({
      number: start.race, grid: start.grid, me: session.deviceId, host, track, send,
      now: () => current.timeOf(host), localNow: () => performance.now(), estimateTimes: finishTimes, onResults: finishOnline, onCancelled: returnToMenu, onLost: lostHost,
    }),
  };
  showWaiting('Montando a pista…');
}

function returnToMenu() {
  goToMenu();
  endRace();
}

// The host takes everyone back to the character selection, still in the room.
export function cancelOnlineRace() {
  race.online.cancel();
  cancelledNumber = race.online.number;
  returnToMenu();
}

function lostHost() {
  returnToMenu();
  showHint('A conexão com quem criou a sala caiu.');
}

function buildPending() {
  if (!preloadWorld(pending.track, performance.now() + LOADING_FRAME_BUDGET)) return;
  const { start, online } = pending;
  ownChoices = { track: P.current, laps: LAPS };
  if (P.current !== pending.track) showTrack(pending.track);
  setLaps(start.laps);
  pending = null;
  race.online = online;
  startRace(start.grid.map((entry) => ({ ...entry,
    driver: entry.device === session.deviceId ? 'local' : entry.bot && online.isHost ? 'bot' : 'remote' })));
  $('countdown').hidden = true;
  online.attach(race.karts);
  if (helpOpen()) closeHelp();
  // The host can also end the race for everyone and stay in the room.
  $('b-menu').textContent = online.isHost ? 'Sair da corrida' : 'Sair da sala';
  $('b-leave-room').hidden = !online.isHost;
  // The race does not wait for a hidden page or for a device that still has to be turned.
  if (document.hidden || !$('tilt').hidden || !$('no-sensor').hidden) pause(true);
}

// Runs on every frame, before the race steps.
export function updateOnline(frameTime) {
  if (!session) return;
  if (PLAYERS !== seats) return leaveRoom('Mudou a quantidade de jogadores. Entre na sala de novo.');
  if (race.online && race.state === 'menu') endRace();
  const online = pending?.online ?? race.online;
  if (pending?.online.ended) endRace();
  else if (online && !online.ended && !session.state?.devices.some(({ id }) => id === online.host)) lostHost();
  else if (pending) buildPending();
  else if (invitingSince !== null) invite();
  race.online?.update();
  if (race.online) showWaiting(race.online.untilGreen() === null ? 'Esperando todo mundo…' : '');
  if (frameTime - refreshedAt < REFRESH_INTERVAL) return;
  refreshedAt = frameTime;
  if (!session.code) return;
  shareCharacters();
  if (race.state === 'menu') showRoom();
}

export function leaveRoom(reason = '') {
  const previous = session;
  session = cancelledNumber = null;
  network?.clear();
  previous?.leave();
  characters.clear();
  sentCharacters.clear();
  if (race.state !== 'menu' && race.inRoom) goToMenu();
  endRace();
  showRoom();
  say(onlineOpen() ? reason : '');
  if (reason && !onlineOpen()) showHint(reason);
}

async function enter(action) {
  leaveRoom();
  seats = PLAYERS;
  const entering = session = createSession({
    version: VERSION, seats, url: parameters.get('server') || undefined, onMessage: receive,
    onLost: () => { if (session === entering) leaveRoom('A conexão com a sala caiu.'); },
  });
  for (const id of ENTRY_BUTTONS) $(id).disabled = true;
  say('Conectando…');
  try {
    await action(entering);
    if (session === entering) showRoom();
  } catch (error) {
    if (session === entering) leaveRoom(ERRORS[error?.code ?? error?.message] ?? 'Não deu para conectar. Tente de novo.');
  } finally {
    for (const id of ENTRY_BUTTONS) $(id).disabled = false;
  }
}

const create = () => enter((entering) => entering.create());
const join = () => enter((entering) => entering.join($('online-code-input').value.trim().toUpperCase()));
// The main button of the window, also pressed from a controller or the keyboard.
export function confirmOnline() {
  if (race.inRoom) closeOnline();
  else if (typingCode()) { if (!$('b-online-join').disabled) join(); }
  else if (!$('b-online-create').disabled && document.activeElement !== $('online-code-input')) create();
}

export function initOnline() {
  if (!parameters.has('online')) return;
  const settings = parseBadNetwork(location.search, location.hostname);
  if (settings) network = createBadNetwork(settings);
  $('b-online').hidden = false;
  document.body.classList.add('with-online');
  const input = $('online-code-input');
  // Typing the code must not drive the menu.
  for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => e.stopPropagation());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !$('b-online-join').disabled) join();
    else if (e.key === 'Escape') closeOnline();
  });
  $('b-online').onclick = () => (onlineOpen() ? closeOnline() : openOnline());
  $('b-online-ok').onclick = closeOnline;
  $('b-online-close').onclick = () => (typingCode() ? showLetters(false) : closeOnline());
  $('online-letters').replaceChildren(...[...CODE_LETTERS].map((letter) => letterButton(letter, letter, (code) => code + letter)),
    letterButton('⌫', 'Apagar', (code) => code.slice(0, -1)));
  input.addEventListener('pointerdown', () => { input.inputMode = touchScreen.matches ? 'none' : 'text'; });
  input.addEventListener('click', () => { if (touchScreen.matches) showLetters(true); });
  $('b-online-one').onclick = () => { if (PLAYERS === 2) chooseSolo(); };
  $('b-online-two').onclick = chooseTwo;
  $('b-online-create').onclick = create;
  $('b-online-join').onclick = join;
  $('b-online-leave').onclick = () => leaveRoom();
}
