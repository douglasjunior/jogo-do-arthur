// The room window connects devices when a player creates or joins a room.
import { $, LAPS, PLAYERS, STEERING_RATE, setLaps } from '../util.js';
import { CHARACTERS } from '../heroes.js';
import * as P from '../world/track.js';
import { TRACKS } from '../world/tracks.js';
import { showTrack } from '../world/scene.js';
import { race } from '../race/state.js';
import { startRace, finishOnline, openRacePodium, pause } from '../race/race.js';
import { buildGrid } from '../race/grid.js';
import { GAME_VERSION } from '../version.js';
import { createSession } from '../net/session.js';
import { buildRoomLink, readRoomCode, readServer } from '../net/room-link.js';
import { startSound } from '../sound/sound.js';
import { createOnlineRace, ASLEEP_MS, HOST_SILENCE_MS } from '../net/online-race.js';
import { createBadNetwork, parseBadNetwork } from '../net/bad-network.js';
import { decodeEvent, encodeEvent } from '../net/race-events.js';
import { acceptRoomScreen, roomPlayers, roomScreenAction } from '../net/room-screen.js';
import { renderPlayerList } from './player-list.js';
import { buildPortrait, createPortrait, hasPortrait } from './portrait.js';
import { resolveCharacters } from '../net/host.js';
import { finishTimes } from './results.js';
import { goToMenu } from './menu.js';
import { closeTracks, tracksOpen } from './tracks.js';
import { closeHelp, helpOpen } from './help.js';
import { chooseSolo, closeDuo, duoOpen, openDuo } from './duo.js';
import { showHint } from './fullscreen.js';
import { preloadWorld } from './preload.js';

const LOADING_FRAME_BUDGET = 9, PORTRAIT_FRAME_BUDGET = 3, REFRESH_INTERVAL = 500, REPEAT_INTERVAL = 1000, INVITE_TIMEOUT = 8000, RESULTS_RELAY_MS = 2000; // Milliseconds.
const server = readServer(location.href);
const ENTRY_BUTTONS = ['b-online-create', 'b-online-join', 'b-online-invite', 'b-online-one', 'b-online-two'];
const BRAVE_NOTICE_KEY = 'online-brave-notice';
const ERRORS = {
  'room-full': 'A sala está cheia.',
  'room-not-found': 'Não achei essa sala. Confira o código.',
  'version-mismatch': 'Os aparelhos estão com versões diferentes do jogo. Atualize a página nos dois.',
  'rejoin-refused': 'Não deu para voltar para a sala.',
  'too-many-attempts': 'Muitas tentativas. Espere um minutinho.',
  'server-full': 'Muita gente jogando agora. Tente daqui a pouco.',
};

let session = null, seats = 1, network = null, refreshedAt = 0;
let inviteCode = null, braveNoticeSeen = false, copyTimer = null;
let pending = null; // The race waiting for this device to build the track.
let ownChoices = null; // This device's track and laps, back after a race with the host's.
let lastNumber = 0;
let invitation = null; // The host's track and laps while waiting for devices to connect.
let previousStart = null, activeRace = null; // The start message and original host shared by all participants.
let roomScreen = null, heardScreenAt = null, sentScreen = null, sentScreenAt = -Infinity;
let updatedAt = null, hostGoneAt = null; // Frame times: the last update, and when the race lost its host.
let sentChoicesAt = -Infinity, sentChoices = '';
const characters = new Map(); // By device.
const frame = P.newFrame();
const track = {
  curvatureAt: (s) => { P.frame(s, frame); return frame.k; },
  limitAt: (s, d) => P.limitAt(s, d),
  steeringRate: STEERING_RATE,
};

// A phone on its side has little room left above its keyboard, so typing the code there uses a thin bar at the top.
const lowTouchScreen = matchMedia('(pointer: coarse) and (max-height: 460px)');
const typingCode = () => $('online').classList.contains('typing-code');
function showCodeBar(on) {
  $('online').classList.toggle('typing-code', on);
  followKeyboard();
}
// Safari may scroll the page when its keyboard opens, and the bar has to stay in the visible part.
function followKeyboard() {
  $('online').style.top = typingCode() ? `${(window.visualViewport?.offsetTop ?? 0) + 6}px` : '';
}

export const onlineOpen = () => !$('online').hidden;
export function openOnline() {
  $('online').hidden = false;
  document.body.classList.add('choosing-online');
  showBraveNotice();
  showRoom();
}
function hideOnline() {
  $('online-code-input').blur(); // Closes the on-screen keyboard.
  showCodeBar(false);
  $('online').hidden = true;
  document.body.classList.remove('choosing-online');
}
export function closeOnline() {
  hideOnline();
  $('online-brave').hidden = true;
  inviteCode = null;
  clearInviteAddress();
  if (session && !session.code) leaveRoom();
  if (!session) say('');
}

function clearInviteAddress() {
  const url = new URL(location.href);
  if (!url.searchParams.has('sala')) return;
  url.searchParams.delete('sala');
  history.replaceState(history.state, '', url);
}

function showBraveNotice() {
  if (braveNoticeSeen || !navigator.brave || !/Android/i.test(navigator.userAgent)) return;
  braveNoticeSeen = true;
  try {
    if (localStorage.getItem(BRAVE_NOTICE_KEY)) return;
    localStorage.setItem(BRAVE_NOTICE_KEY, '1');
  } catch {
    // The in-memory flag still applies when the browser blocks storage.
  }
  $('online-brave').hidden = false;
}
// A device enters the room with as many players as it has now, one or two.
export function showOnlinePlayers() {
  $('b-online-one').setAttribute('aria-pressed', PLAYERS === 1);
  $('b-online-two').setAttribute('aria-pressed', PLAYERS === 2);
}
// The second player needs a controller, so the duo setup opens first and then returns here.
function chooseTwo() {
  if (PLAYERS === 2) return;
  hideOnline();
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
  updateRoomControls();
  $('online-title').textContent = inviteCode ? `Entrar na sala ${inviteCode}` : 'Jogar online';
  $('online-entry').hidden = race.inRoom || !!inviteCode;
  $('b-online-invite').hidden = race.inRoom || !inviteCode;
  $('online-players').hidden = race.inRoom;
  showOnlinePlayers();
  $('online-room').hidden = $('b-online-ok').hidden = $('b-online-leave').hidden = !race.inRoom;
  $('b-online-close').hidden = race.inRoom;
  $('b-online').setAttribute('aria-pressed', race.inRoom);
  $('b-resume').textContent = race.inRoom ? 'Voltar à corrida' : 'Continuar';
  $('b-menu').textContent = race.inRoom ? 'Sair da sala' : 'Sair da corrida';
  $('b-leave-room').hidden = true;
  if (!race.inRoom) return;
  showCodeBar(false);
  $('online-code').textContent = session.code;
  $('online-devices').replaceChildren(...session.info().map((device) => {
    const chosen = device.self ? ownCharacters() : characters.get(device.id) ?? [];
    const link = !device.online ? 'caiu' : device.state !== 'connected' ? 'conectando…'
      : `${Math.round(device.ping ?? 0)} ms · ${device.path === 'relayed' ? 'pelo servidor' : 'direto'}`;
    const li = document.createElement('li'), who = document.createElement('b'), how = document.createElement('small');
    for (let seat = 0; seat < device.seats; seat++) {
      const hero = CHARACTERS[chosen[seat]];
      who.append(seat ? ' e ' : '', createPortrait(hero), ` ${hero?.name ?? 'Escolhendo…'}`);
    }
    how.textContent = [device.host && 'criou a sala', device.self ? 'você' : link].filter(Boolean).join(' · ');
    li.append(who, how);
    return li;
  }));
  if (race.state === 'menu') say(session.isHost ? 'Mande o link para quem vai jogar.' : 'Escolha seu herói e espere a corrida começar.');
}

async function shareRoomLink() {
  const current = session;
  const url = buildRoomLink(location.href, current.code);
  if (navigator.maxTouchPoints > 0 && navigator.share) {
    try {
      await navigator.share({ url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  if (session !== current || !onlineOpen()) return;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      if (session !== current) return;
      $('online-link').hidden = true;
      $('b-online-share').textContent = 'Link copiado!';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { $('b-online-share').textContent = 'Copiar link'; }, 2000);
      return;
    } catch {
      // The browser can expose the clipboard API without granting access.
    }
  }
  if (session !== current || !onlineOpen()) return;
  const field = $('online-link');
  field.value = url;
  field.hidden = false;
  field.focus();
  field.select();
}

const ownCharacters = () => race.chosen.slice(0, seats);
export const roomGuest = () => race.inRoom && !session?.isHost;

function updateRoomControls() {
  const guest = roomGuest(), laps = $('b-laps');
  document.body.classList.toggle('room-guest', guest);
  if (laps.disabled !== guest) {
    laps.disabled = guest;
    if (guest) laps.removeAttribute('title');
    else laps.title = 'Trocar a quantidade de voltas';
  }
  $('b-podium').hidden = $('b-menu2').hidden = $('b-retry-race').hidden = guest;
  $('b-podium-leave').hidden = !guest;
  const current = roomScreen?.epoch === session?.state?.epoch ? roomScreen : null;
  const count = guest ? current?.laps : LAPS;
  const label = count ? `${count} voltas` : 'Voltas…';
  if (laps.textContent !== label) laps.textContent = label;
  const waiting = current?.screen === 'tracks' ? 'Escolhendo a pista…' : 'Espere a corrida começar!';
  if ($('online-guest').textContent !== waiting) $('online-guest').textContent = waiting;
}

// A changed choice is sent on the next frame. Repetition also reaches newly connected devices.
// The host only invites devices it heard from, so waiting for the first ping also means every clock is in sync.
function shareCharacters(devices, now) {
  const chars = ownCharacters(), key = chars.join();
  if (key === sentChoices && now - sentChoicesAt < REPEAT_INTERVAL) return;
  sentChoices = key;
  sentChoicesAt = now;
  const bytes = encodeEvent({ type: 'chars', chars });
  for (const { id, self, state, ping } of devices) if (!self && state === 'connected' && ping !== null) send(id, 'events', bytes);
}

export function shareRoomScreen(now) {
  if (!session?.isHost) return;
  const results = race.online?.results;
  const screen = results ? (race.state === 'podium' ? 'podium' : 'results')
    : activeRace ? 'race' : tracksOpen() || invitation ? 'tracks' : 'menu';
  const epoch = session.state.epoch, laps = activeRace?.start.laps ?? LAPS;
  const previous = sentScreen;
  const changed = previous?.epoch !== epoch || previous.screen !== screen || previous.laps !== laps || previous.start !== activeRace?.start;
  if (changed) {
    sentScreen = { type: 'room-screen', epoch, revision: (previous?.revision ?? 0) + 1, screen, laps, ...activeRace };
    if (results) sentScreen.results = { type: 'results', race: activeRace.start.race, standings: results };
  } else if (now - sentScreenAt < REPEAT_INTERVAL) return;
  sentScreenAt = now;
  const bytes = encodeEvent(sentScreen);
  for (const { id, self, state } of session.info()) if (!self && state === 'connected') send(id, 'events', bytes);
}

function receive(from, channel, bytes) {
  const event = channel === 'events' ? decodeEvent(bytes) : null;
  if (event?.type === 'chars') {
    const device = session.state?.devices.find(({ id }) => id === from);
    if (event.chars.length === device?.seats) characters.set(from, event.chars);
  } else if (event?.type === 'room-screen') {
    const { hostId, state } = session;
    if (from !== hostId || event.epoch !== state?.epoch) return;
    if (acceptRoomScreen(roomScreen, event, from, hostId, state.epoch)) roomScreen = event;
    if (roomScreen.revision === event.revision) heardScreenAt = performance.now();
  } else {
    const online = pending?.online ?? race.online;
    // Once the room elects a new host, only its screen message can relay the previous results.
    if (['results', 'cancel'].includes(event?.type) && from !== session.hostId) return;
    // The current screen also carries the final order if the track is still being built.
    if (!(pending && event?.type === 'results')) online?.receive(from, channel, bytes);
  }
}

function endRace() {
  invitation = pending = race.online = activeRace = null;
  showWaiting('');
  if (!ownChoices) return;
  setLaps(ownChoices.laps);
  if (P.current !== ownChoices.track) showTrack(ownChoices.track);
  ownChoices = null;
}

const canJoin = (device) => device.self || (device.online && device.state === 'connected' && characters.get(device.id)?.length === device.seats);

export function startOnlineRace() {
  if (!session?.isHost || invitation || pending) return;
  invitation = { at: performance.now(), track: P.current, laps: LAPS };
  showWaiting('Esperando todo mundo…');
}

function invite(devices) {
  if (performance.now() - invitation.at < INVITE_TIMEOUT && devices.some((device) => device.online && !canJoin(device))) return;
  const { track, laps } = invitation;
  const players = roomPlayers(devices);
  const people = resolveCharacters(devices.filter(canJoin)
    .map(({ id, self }) => ({ id, chars: self ? ownCharacters() : characters.get(id) })), CHARACTERS.length);
  const grid = buildGrid(people.map((entry) => ({
    ...entry, number: players.find(({ device, seat }) => device === entry.device && seat === entry.seat).number,
  })), CHARACTERS.length);
  prepare({ type: 'start', race: (lastNumber % 65535) + 1, track: TRACKS[track].id, laps, grid }, session.deviceId);
}

function prepare(start, host) {
  if (tracksOpen()) closeTracks();
  if (helpOpen()) closeHelp();
  if (duoOpen()) closeDuo();
  if (onlineOpen()) closeOnline();
  if (race.state !== 'menu' && race.state !== 'podium') goToMenu();
  endRace();
  lastNumber = start.race;
  previousStart = activeRace = { start, raceHost: host };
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
  if (helpOpen()) closeHelp();
  goToMenu();
  endRace();
}

export function returnFromPodium() {
  if (roomGuest()) return;
  if (race.inRoom) returnToMenu();
  else goToMenu();
}

// The cancel event ends the race immediately. The repeated menu screen reaches anyone who missed it.
export function cancelOnlineRace() {
  race.online.cancel();
  returnToMenu();
}

function lostHost() {
  returnToMenu();
  showHint('A conexão com o anfitrião caiu.');
}

function buildPending() {
  const { start, online } = pending, until = performance.now() + LOADING_FRAME_BUDGET;
  if (!preloadWorld(pending.track, until)) return;
  if (!start.grid.every(({ bot, character }) => bot || buildPortrait(CHARACTERS[character], until))) return;
  ownChoices = { track: P.current, laps: LAPS };
  if (P.current !== pending.track) showTrack(pending.track);
  setLaps(start.laps);
  pending = null;
  race.online = online;
  startRace(start.grid.map((entry) => ({ ...entry,
    driver: entry.device === session.deviceId ? 'local' : entry.bot && online.isHost ? 'bot' : 'remote' })));
  $('countdown').hidden = true;
  online.attach(race.karts, race.powers);
  if (helpOpen()) closeHelp();
  // The host can also end the race for everyone and stay in the room.
  $('b-menu').textContent = online.isHost ? 'Sair da corrida' : 'Sair da sala';
  $('b-leave-room').hidden = !online.isHost;
  // The race does not wait for a hidden page or for a device that still has to be turned.
  if (document.hidden || !$('tilt').hidden || !$('no-sensor').hidden) pause(true);
}

// The results can still come from the next host's screen.
function raceLostHost() {
  const online = pending?.online ?? race.online;
  if (!online || online.ended || session.info().some(({ id }) => id === online.host)) return false;
  return !(roomGuest() && roomScreen?.epoch === session.state.epoch && roomScreen.results?.race === online.number);
}

function followRoomScreen() {
  const action = roomScreenAction(roomScreen, session.state.epoch, activeRace, previousStart, session.deviceId, seats);
  if (action === 'menu') (raceLostHost() ? lostHost : returnToMenu)();
  else if (action === 'start') prepare(roomScreen.start, roomScreen.raceHost);
  else if (action === 'results' && race.online) {
    race.online.followResults(roomScreen.results.standings);
    if (roomScreen.screen === 'podium' && race.state === 'finished') {
      if (helpOpen()) closeHelp();
      openRacePodium();
    }
  }
}

// Runs on every frame, before the race steps.
export function updateOnline(frameTime) {
  if (!session?.state) return; // The room's devices arrive just after its code.
  if (PLAYERS !== seats) return leaveRoom('Mudou a quantidade de jogadores. Entre na sala de novo.');
  const devices = session.info(), guest = roomGuest();
  updateRoomControls();
  // No message is read while the page sleeps, so that time does not count as silence from the host.
  const slept = frameTime - (updatedAt ?? frameTime);
  updatedAt = frameTime;
  if (slept > ASLEEP_MS && heardScreenAt) heardScreenAt += slept;
  if (guest) {
    if (tracksOpen()) closeTracks();
    invitation = null;
    followRoomScreen();
    if (race.state === 'finished' && race.standings && performance.now() - (heardScreenAt ?? frameTime) > HOST_SILENCE_MS) {
      return lostHost();
    }
  }
  const hostGone = raceLostHost();
  if (!hostGone) hostGoneAt = null;
  else hostGoneAt ??= frameTime;
  if (pending?.online.ended) endRace();
  // A host that leaves right after the finish may have given the results to the next host, who repeats them.
  else if (hostGone && (!guest || frameTime - hostGoneAt > RESULTS_RELAY_MS)) lostHost();
  else if (pending) buildPending();
  else if (invitation) invite(devices);
  race.online?.update();
  if (race.online && !invitation) showWaiting(!race.online.ended && race.online.untilGreen() === null ? 'Esperando todo mundo…' : '');
  shareCharacters(devices, frameTime);
  const own = ownCharacters();
  const people = roomPlayers(devices).map(({ device, self, seat }) => ({ self, hero: CHARACTERS[(self ? own : characters.get(device))?.[seat]] }));
  if (race.state === 'menu') {
    const unseen = people.find(({ hero }) => hero && !hasPortrait(hero));
    if (unseen) buildPortrait(unseen.hero, performance.now() + PORTRAIT_FRAME_BUDGET);
  }
  const list = $('room-heroes');
  if (race.state === 'menu' && !tracksOpen() && !onlineOpen()) {
    renderPlayerList(list, people, false);
    list.hidden = false;
  } else list.hidden = true;
  if (frameTime - refreshedAt < REFRESH_INTERVAL) return;
  refreshedAt = frameTime;
  if (onlineOpen()) showRoom();
}

export function leaveRoom(reason = '') {
  const previous = session;
  session = roomScreen = sentScreen = heardScreenAt = previousStart = updatedAt = hostGoneAt = null;
  inviteCode = null;
  clearInviteAddress();
  clearTimeout(copyTimer);
  $('online-link').hidden = true;
  $('b-online-share').textContent = 'Copiar link';
  for (const id of ENTRY_BUTTONS) $(id).disabled = false;
  sentChoicesAt = sentScreenAt = -Infinity;
  $('room-heroes').hidden = true;
  network?.clear();
  previous?.leave();
  characters.clear();
  if (race.state !== 'menu' && race.inRoom) goToMenu();
  endRace();
  showRoom();
  say(onlineOpen() ? reason : '');
  if (reason && !onlineOpen()) showHint(reason);
}

async function enter(action) {
  if (session) return;
  startSound();
  clearInviteAddress();
  seats = PLAYERS;
  const entering = session = createSession({
    version: GAME_VERSION, seats, url: server,
    onMessage: (...args) => { if (session === entering) receive(...args); },
    onLost: () => { if (session === entering) leaveRoom('A conexão com a sala caiu.'); },
  });
  for (const id of ENTRY_BUTTONS) $(id).disabled = true;
  say('Conectando…');
  try {
    await action(entering);
    if (session !== entering) return;
    inviteCode = null;
    for (const id of ENTRY_BUTTONS) $(id).disabled = false;
    showRoom();
  } catch (error) {
    if (session !== entering) return;
    if (inviteCode) $('online-code-input').value = inviteCode;
    leaveRoom(ERRORS[error?.code ?? error?.message] ?? 'Não deu para conectar. Tente de novo.');
  }
}

const create = () => enter((entering) => entering.create());
function join() {
  const input = $('online-code-input');
  const code = inviteCode ?? input.value.trim().toUpperCase();
  input.blur(); // Without the keyboard, the whole window is back to show how it went.
  return enter((entering) => entering.join(code));
}
function primaryOnlineButton() {
  if (race.inRoom) return $('b-online-ok');
  if (inviteCode) return $('b-online-invite');
  return $(typingCode() ? 'b-online-join' : 'b-online-create');
}
export function moveOnlineFocus(side) {
  const buttons = [...$('online').querySelectorAll('button:enabled')].filter((button) => button.getClientRects().length);
  if (!buttons.length) return;
  const active = buttons.indexOf(document.activeElement);
  const from = active < 0 ? buttons.indexOf(primaryOnlineButton()) : active;
  buttons[(from + side + buttons.length) % buttons.length].focus({ focusVisible: true });
}
// The main button of the window, also pressed from a controller or the keyboard.
export function confirmOnline() {
  const active = document.activeElement;
  if (active.matches('#online button') && active.getClientRects().length) active.click();
  else if (!active.matches('#online input')) primaryOnlineButton().click();
}

export function initOnline() {
  const settings = parseBadNetwork(location.search, location.hostname);
  if (settings) network = createBadNetwork(settings);
  const input = $('online-code-input');
  // Typing the code must not drive the menu.
  for (const type of ['keydown', 'keyup']) {
    for (const field of [input, $('online-link')]) field.addEventListener(type, (e) => e.stopPropagation());
  }
  $('online-link').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOnline(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !$('b-online-join').disabled) join();
    else if (e.key === 'Escape') closeOnline();
  });
  $('b-online').onclick = () => (onlineOpen() ? closeOnline() : openOnline());
  $('b-online-ok').onclick = closeOnline;
  $('b-online-close').onclick = () => {
    if (!typingCode()) return closeOnline();
    input.blur();
  };
  input.addEventListener('focus', () => showCodeBar(lowTouchScreen.matches));
  input.addEventListener('blur', () => showCodeBar(false));
  // Pressing a button of the bar would close the keyboard and move the button away before the tap counts.
  $('online').addEventListener('mousedown', (e) => { if (typingCode() && e.target !== input) e.preventDefault(); });
  for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, followKeyboard);
  $('b-online-one').onclick = () => { if (PLAYERS === 2) chooseSolo(); };
  $('b-online-two').onclick = chooseTwo;
  $('b-online-create').onclick = create;
  $('b-online-join').onclick = $('b-online-invite').onclick = join;
  $('b-online-leave').onclick = () => leaveRoom();
  $('b-online-share').onclick = shareRoomLink;
  inviteCode = readRoomCode(location.href);
  if (inviteCode) openOnline();
}
