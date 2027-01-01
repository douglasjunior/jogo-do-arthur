// The room window connects devices when a player creates or joins a room.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $, KARTS, LAPS, PLAYERS, STEERING_RATE, changeKarts, setLaps, poweredTopSpeed } from '../util.js';
import { HEROES } from '../heroes.js';
import * as P from '../world/track.js';
import { TRACKS } from '../world/tracks.js';
import { chosenTrack, showTrack, worldReady } from '../world/scenery.js';
import { race } from '../race/state.js';
import { advanceResults, startRace, loadHeroes, finishOnline, showRaceTimes, openRacePodium, pause } from '../race/race.js';
import { seatCup, startCup } from '../race/cup.js';
import { driftTopSpeed } from '../race/drift-boost.js';
import { DEFAULT_KARTS, buildGrid } from '../race/grid.js';
import { GAME_VERSION } from '../version.js';
import { createSession } from '../net/session.js';
import { watchRooms } from '../net/room-list.js';
import { buildRoomLink, readRoomCode } from '../net/room-link.js';
import { forgetSeat, readSeat, saveSeat } from '../net/room-seat.js';
import { reloadGame } from '../net/game-update.js';
import { startSound } from '../sound/sound.js';
import { ASLEEP_MS } from '../net/race-recovery.js';
import { createOnlineRace } from '../net/online-race.js';
import { decodeEvent, encodeEvent } from '../net/race-events.js';
import { ROOM_COUNTDOWN_MS, readySeconds, roomReadyGate } from '../net/room-ready.js';
import { acceptRoomScreen, roomPlayers, roomScreenAction } from '../net/room-screen.js';
import { hideRaceLoading, showRaceLoading } from './arrivals.js';
import { createPing, updatePing } from './ping.js';
import { renderPlayerList } from './player-list.js';
import { createPortrait } from './portrait.js';
import { giveWay, resolveCharacters } from '../net/host.js';
import { closeResults, labelCupExit, tableOpen, finishTimes } from './results.js';
import { clearReady, goToMenu, markReady, readyPlayers, replaceHeroes, showPlayersButton, showReadyCountdown } from './menu.js';
import { closeTracks, openTracks, pickerState, selectedCup, selectedTrack, tracksOpen, watchTracks, watchingTracks } from './tracks.js';
import { closeHelp, helpOpen, isUsingController } from './help.js';
import { closeDuo, duoOpen } from './duo.js';
import { showHint } from './fullscreen.js';
import { optionsOpen } from './options.js';
import { changeCodeLetter, codeSlots, nextEmptySlot } from './code-slots.js';
import { chooseButton, usableButton } from './navigation.js';

const REFRESH_INTERVAL = 500, REPEAT_INTERVAL = 1000, INVITE_TIMEOUT = 8000, RESULTS_SILENCE_MS = 5000; // Milliseconds.
const ENTRY_BUTTONS = ['b-online-karts', 'b-online-create', 'b-online-public', 'b-online-private', 'b-online-code', 'b-online-join', 'b-code-slots', 'b-online-invite'];
const BRAVE_NOTICE_KEY = 'online-brave-notice';
const ERROR_CODES = new Set(['room-full', 'room-not-found', 'version-mismatch', 'rejoin-refused', 'too-many-attempts', 'too-many-rooms', 'server-full']);

let session = null, seats = 1, refreshedAt = 0;
let rooms = null, roomsLost = false, stopWatchingRooms = null; // The open rooms, while the player chooses one.
let calledToRace = false; // The host already chose the track, and this guest waits for the start.
let step = 'list'; // Before a room, the window shows the 'list', asks for a 'code' or asks what 'kind' of room to create.
let codeSlot = 0;
let inviteCode = null, braveNoticeSeen = false, copyTimer = null;
let ownChoices = null; // This device's track and laps, back after a race with the host's.
let lastNumber = 0;
let invitation = null; // The host's choices while waiting for devices to connect.
let previousStart = null, activeRace = null; // The start message and original host shared by all participants.
let roomScreen = null, heardScreenAt = null, sentScreen = null, sentScreenAt = -Infinity;
let updatedAt = null, tableDeadline = null, heroChanged = false;
let readyEpoch = null, readyDeadline = null, autoConfirmed = null;
let sentChoicesAt = -Infinity, sentChoices = '';
const characters = new Map(), readiness = new Map(); // By device.
const frame = P.newFrame();
const track = {
  curvatureAt: (s) => { P.frame(s, frame); return frame.k; },
  limitAt: (s, d) => P.limitAt(s, d),
  steeringRate: STEERING_RATE,
  get length() { return P.LENGTH; },
  get finishLine() { return LAPS * P.LENGTH; },
  topSpeed: (k, turbo, drifting) => Math.max(poweredTopSpeed(k, turbo), drifting ? driftTopSpeed(k) : 0),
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
let onBack = null; // Runs when the window closes without a room.
export function openOnline(back = null) {
  if (import.meta.env.PREVIEW) return;
  onBack = back;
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
  followRooms();
}
export function closeOnline() {
  if (step !== 'list') return goToStep('list');
  hideOnline();
  $('online-brave').hidden = true;
  if (!session) {
    inviteCode = null;
    clearRoomAddress();
  }
  if (session && !session.code) leaveRoom();
  if (session) return;
  say('');
  const back = onBack;
  onBack = null;
  back?.();
}

// The address holds the room's code while this device is in it, so reloading the page returns there.
function setRoomAddress(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('sala', code);
  else url.searchParams.delete('sala');
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
const clearRoomAddress = () => setRoomAddress(null);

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
let statusKey = '', waitingKey = '', copiedLink = false;
const say = (key) => {
  statusKey = key;
  $('online-status').textContent = key ? t(key) : '';
};
const labelShareButton = () => {
  $('b-online-share').textContent = copiedLink ? t('online.linkCopied') : t('online.copyLink');
};
const pings = new Map(); // By device, only the ones connected now.
let raceDevices = []; // The device of each kart in the race, by id.
function showWaiting(key) {
  waitingKey = key;
  const text = key ? t(key) : '';
  if ($('online-waiting').textContent === text) return;
  $('online-waiting').textContent = text;
  $('online-waiting').hidden = !text;
}

// The list is only followed while it is on the screen.
function followRooms() {
  const wanted = onlineOpen() && !race.inRoom && !inviteCode;
  if (wanted === !!stopWatchingRooms) return;
  if (!wanted) {
    stopWatchingRooms();
    stopWatchingRooms = rooms = null;
    roomsLost = false;
    return;
  }
  stopWatchingRooms = watchRooms({
    onRooms: (list) => { rooms = list; roomsLost = false; showRooms(); },
    onLost: () => { rooms = null; roomsLost = true; showRooms(); },
  });
}
function showRooms() {
  const list = $('rooms'), rows = new Map([...list.children].map((row) => [row.dataset.code, row]));
  for (const room of rooms ?? []) {
    const row = rows.get(room.code) ?? createRoomRow(room);
    rows.delete(room.code);
    updateRoomRow(row, room);
    if (!row.parentNode) list.append(row);
  }
  for (const row of rows.values()) row.remove();
  $('rooms-note').textContent = roomsLost ? t('online.roomsLost') : !rooms ? t('online.lookingForRooms') : rooms.length ? '' : t('online.noRooms');
}
// A row stays the same element while its room is open, so that a list that arrives during a press does not undo it.
function createRoomRow({ code, karts }) {
  const row = document.createElement('li'), button = document.createElement('button');
  const name = document.createElement('b'), places = document.createElement('span'), count = document.createElement('span');
  row.dataset.code = name.textContent = code;
  places.className = 'places';
  places.append(...Array.from({ length: karts }, () => document.createElement('i')));
  count.className = 'count';
  button.append(name, places, count);
  button.onclick = () => join(code);
  row.append(button);
  return row;
}
function updateRoomRow(row, { code, karts, players }) {
  const button = row.firstChild, full = players + PLAYERS > karts;
  button.disabled = full || !!session;
  button.classList.toggle('full', full);
  button.setAttribute('aria-label', t('online.roomSummary', { code, players, karts }));
  [...button.children[1].children].forEach((place, i) => place.classList.toggle('taken', i < players));
  button.lastChild.textContent = players === karts ? t('online.roomFull') : t('online.roomPlayers', { players, karts });
}
function goToStep(next) {
  if (session) leaveRoom();
  step = next;
  codeSlot = 0;
  say('');
  showRoom();
  if (step === 'code' && !isUsingController()) $('online-code-input').focus();
}

const send = (device, channel, bytes) => session?.sendTo(device, channel, bytes);

const STEP_TITLES = { list: 'online.title', kind: 'online.create', code: 'online.haveCode' };
function showRoom() {
  race.inRoom = !!session?.code;
  document.body.classList.toggle('in-room', race.inRoom);
  if (race.inRoom) step = 'list';
  followRooms();
  showRooms();
  updateRoomControls();
  const kind = { true: 'online.publicTitle', false: 'online.privateTitle' }[session?.state?.isPublic] ?? 'online.room';
  $('online-title').textContent = race.inRoom ? t(kind) : inviteCode ? t('online.inviteTitle', { code: inviteCode }) : t(STEP_TITLES[step]);
  showPlayersButton();
  const showing = race.inRoom || inviteCode ? null : step;
  $('online').classList.toggle('choosing-room', showing === 'list');
  $('online-list').hidden = $('b-online-create').hidden = $('b-online-code').hidden = showing !== 'list';
  $('online-kind').hidden = $('b-online-karts').hidden = showing !== 'kind';
  $('online-join').hidden = showing !== 'code';
  updateOnlineInput();
  $('b-online-invite').hidden = race.inRoom || !inviteCode;
  $('online-room').hidden = $('b-online-ok').hidden = $('b-online-leave').hidden = !race.inRoom;
  $('b-online-close').hidden = race.inRoom;
  $('b-leave-room').hidden = true;
  if (!race.inRoom || !session.state) return;
  showCodeBar(false);
  $('online-code').textContent = session.code;
  const places = session.info().flatMap((device) => {
    const chosen = device.self ? ownCharacters() : characters.get(device.id) ?? [];
    const note = device.self ? t('common.you') : device.updating ? t('online.updating') : !device.online ? t('online.disconnected') : device.state !== 'connected' ? t('online.joining') : '';
    return Array.from({ length: device.seats }, (_, seat) => createPlace(HEROES[chosen[seat]], note, device));
  });
  const { karts } = session.state;
  while (places.length < karts) places.push(createPlace());
  $('online-room').classList.toggle('large-room', karts > DEFAULT_KARTS);
  $('online-players').replaceChildren(...places);
}
// One of the places of the room: a face with a short note or the ping below, or an empty circle.
function createPlace(hero, note = '', device = null) {
  const place = document.createElement('li'), caption = document.createElement('small');
  place.className = device?.self ? 'self' : note ? 'away' : '';
  caption.textContent = note;
  if (device) {
    const face = createPortrait(hero);
    face.setAttribute('role', 'img');
    face.setAttribute('aria-label', hero ? t(`heroes.${hero.id}`) : t('common.choosing'));
    place.append(face, note ? caption : createPing());
    if (!note) updatePing(place.lastChild, device.ping);
  } else {
    place.classList.add('empty');
    place.setAttribute('aria-hidden', 'true');
    place.append(createPortrait(), caption);
  }
  return place;
}

async function shareRoomLink() {
  const current = session;
  const url = buildRoomLink(location.href, current.code);
  const controller = isUsingController();
  if (!controller && navigator.maxTouchPoints > 0 && navigator.share) {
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
      copiedLink = true;
      labelShareButton();
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copiedLink = false; labelShareButton(); }, 2000);
      return;
    } catch {
      // The browser can expose the clipboard API without granting access.
    }
  }
  if (session !== current || !onlineOpen()) return;
  if (controller) return showHint('online.copyHint', { code: current.code });
  const field = $('online-link');
  field.value = url;
  field.hidden = false; // Takes the button's place, ready to be copied by hand.
  $('b-online-share').hidden = true;
  field.focus();
  field.select();
}

const ownCharacters = () => race.chosen.slice(0, seats);
export const roomGuest = () => race.inRoom && !session?.isHost;

function showKartChoice() {
  const trackButton = $('b-karts'), createButton = $('b-online-karts');
  const count = race.inRoom ? session.state?.karts : KARTS;
  trackButton.disabled = race.inRoom;
  const label = count ? t('top.karts', { count }) : t('top.unknownKarts');
  if (trackButton.textContent !== label) trackButton.textContent = label;
  const preference = t('top.karts', { count: KARTS });
  if (createButton.textContent !== preference) createButton.textContent = preference;
}

function updateRoomControls() {
  const guest = roomGuest(), laps = $('b-laps');
  document.body.classList.toggle('room-guest', guest);
  laps.disabled = guest || !!race.cup;
  if (guest) laps.removeAttribute('title');
  else {
    const title = t('top.changeLaps');
    if (laps.title !== title) laps.title = title;
  }
  $('b-podium').hidden = $('b-menu2').hidden = $('b-retry-race').hidden = guest;
  $('b-podium-leave').hidden = !guest;
  const current = roomScreen?.epoch === session?.state?.epoch ? roomScreen : null;
  showKartChoice();
  const count = guest ? current?.laps : LAPS;
  const label = count ? t('top.laps', { count }) : t('top.unknownLaps');
  if (laps.textContent !== label) laps.textContent = label;
}

// Everyone has a different character, and the arrows skip the ones already taken.
function avoidTakenCharacters(devices) {
  const self = devices.findIndex((device) => device.self), charactersOf = (list) => new Set(list.flatMap(({ id }) => characters.get(id) ?? []));
  race.taken = charactersOf(devices.filter((device) => !device.self));
  if (race.state !== 'menu' || (tracksOpen() && !watchingTracks()) || invitation || race.pending) return;
  const own = ownCharacters(), chosen = giveWay(own, charactersOf(devices.slice(0, self)), race.taken, HEROES.length);
  if (chosen.join() === own.join()) return;
  replaceHeroes(chosen);
  showHint('online.heroTaken');
}

const isPlayerReady = ({ device, self, seat }) => !!(self ? readyPlayers() : readiness.get(device))?.[seat];
// The room server knows who is present even before a peer link opens.
function missingPlayers(devices) {
  const present = new Map(devices.filter(({ self, online }) => self || online).map(({ id, state }) => [id, state]));
  return roomPlayers(devices).filter((player) => present.has(player.device) && (present.get(player.device) !== 'connected' || !isPlayerReady(player)));
}
function hostReadyGate(devices, now) {
  const missing = missingPlayers(devices);
  const gate = roomReadyGate(readyDeadline, now, !missing.some(({ self }) => self), !missing.some(({ self }) => !self));
  readyDeadline = gate.deadline;
  return { ...gate, missing };
}

function updateHostReady(devices, now) {
  if (race.state !== 'menu' || activeRace || invitation || race.pending) return;
  const { canChoose } = hostReadyGate(devices, now);
  // A guest who arrives or changes heroes later only holds the start of the race, not the host's choice of the track.
  if (!canChoose || tracksOpen() || onlineOpen() || helpOpen() || duoOpen() || optionsOpen()) return;
  if (!devices.some(({ updating }) => updating)) openTracks();
}

function updateGuestReady(devices) {
  const host = devices.find(({ host }) => host);
  const current = roomScreen?.epoch === readyEpoch ? roomScreen : null;
  const choosing = current && ['menu', 'tracks', 'loading'].includes(current.screen);
  const starting = current?.screen === 'race' && roomScreenAction(current, readyEpoch, activeRace, previousStart, session.deviceId, seats) === 'start';
  readyDeadline = choosing || starting ? current.readyDeadline ?? null : null;
  if (host?.ping == null) return null;
  const seconds = readySeconds(readyDeadline, session.timeOf(host.id));
  if (seconds === 0 && autoConfirmed !== readyDeadline && race.state === 'menu' && !activeRace && !race.pending) {
    autoConfirmed = readyDeadline;
    for (let seat = 0; seat < seats; seat++) markReady(seat);
  }
  return seconds;
}

// Guests who confirmed their heroes watch the host choose the track.
function followTracks() {
  const choosing = race.state === 'menu' && !race.pending && roomScreen?.epoch === session.state.epoch && roomScreen.screen === 'tracks' && readyPlayers().every(Boolean);
  if (!choosing) {
    if (tracksOpen()) closeTracks();
  } else if (watchingTracks() || !(onlineOpen() || helpOpen() || duoOpen() || optionsOpen())) watchTracks(roomScreen.track, roomScreen.picker);
}
// Someone can still arrive or change heroes while the host chooses the track.
export function checkRoomReady(devices = session.info()) {
  const { canChoose, missing } = hostReadyGate(devices, performance.now());
  if (devices.some(({ updating }) => updating)) {
    showHint('online.waitForUpdates');
    return false;
  }
  if (canChoose) return true;
  const heroes = missing.map(({ device, self, seat }) => HEROES[(self ? ownCharacters() : characters.get(device))?.[seat]]);
  showHint('online.notReady', () => ({
    names: heroes.map((hero) => hero ? t(`heroes.${hero.id}`) : t('online.newArrival')).join(', '),
  }));
  return false;
}

// A changed choice is sent on the next frame. Repetition also reaches newly connected devices.
// The host only invites devices it heard from, so waiting for the first ping also means every clock is in sync.
function shareCharacters(devices, now) {
  const chars = ownCharacters(), ready = readyPlayers(), key = [...chars, ...ready].join();
  if (key === sentChoices && now - sentChoicesAt < REPEAT_INTERVAL) return;
  sentChoices = key;
  sentChoicesAt = now;
  const bytes = encodeEvent({ type: 'chars', chars, ready });
  for (const { id, self, state, ping } of devices) if (!self && state === 'connected' && ping !== null) send(id, 'events', bytes);
}

// A successor can still be building the world when it inherits the final order.
function inheritedResults() {
  if (!race.cup || !roomScreen?.results) return;
  if (roomScreenAction(roomScreen, roomScreen.epoch, activeRace, previousStart, session.deviceId, seats) === 'results') return roomScreen;
}

export function shareRoomScreen(now) {
  if (!session?.isHost) return;
  const inherited = race.pending && inheritedResults();
  const results = race.online?.results ?? inherited?.results.standings;
  const screen = invitation ? 'loading' : inherited ? inherited.screen : results ? (race.state === 'podium' ? 'podium' : tableOpen() ? 'table' : 'results')
    : activeRace ? 'race' : tracksOpen() ? 'tracks' : 'menu';
  const epoch = session.state.epoch, laps = activeRace?.start.laps ?? invitation?.laps ?? LAPS;
  const track = invitation ? TRACKS[invitation.track].id : screen === 'tracks' ? selectedTrack() : undefined;
  const deadline = results ? undefined : readyDeadline ?? undefined;
  const picker = screen === 'tracks' ? pickerState() : undefined;
  const previous = sentScreen;
  const changed = previous?.epoch !== epoch || previous.screen !== screen || previous.picker !== picker || previous.laps !== laps || previous.track !== track || previous.readyDeadline !== deadline || previous.start !== activeRace?.start;
  if (changed) {
    sentScreen = { type: 'room-screen', epoch, revision: (previous?.revision ?? 0) + 1, screen, laps, track, picker, readyDeadline: deadline, ...(invitation ? null : activeRace) };
    if (screen === 'table') sentScreen.tableDeadline = tableDeadline ??= now + ROOM_COUNTDOWN_MS;
    if (results && !invitation) sentScreen.results = { type: 'results', race: activeRace.start.race, standings: results };
  } else if (now - sentScreenAt < REPEAT_INTERVAL) return;
  sentScreenAt = now;
  const bytes = encodeEvent(sentScreen);
  for (const { id, self, state } of session.info()) if (!self && state === 'connected') send(id, 'events', bytes);
}

function localTableDeadline(host) {
  const now = performance.now();
  return now + Math.max(0, Math.min(ROOM_COUNTDOWN_MS, roomScreen.tableDeadline - session.timeOf(host)));
}

function receive(from, channel, bytes) {
  const event = channel === 'events' ? decodeEvent(bytes, session.state?.karts) : null;
  if (event?.type === 'chars') {
    const device = session.state?.devices.find(({ id }) => id === from);
    if (event.chars.length !== device?.seats) return;
    characters.set(from, event.chars);
    readiness.set(from, event.ready);
  } else if (event?.type === 'room-screen') {
    const { hostId, state } = session;
    if (from !== hostId || event.epoch !== state?.epoch) return;
    if (acceptRoomScreen(roomScreen, event, from, hostId, state.epoch)) {
      roomScreen = event;
      // Keep the deadline in our clock before the departing peer takes its offset with it.
      if (event.screen === 'table') tableDeadline = localTableDeadline(from);
    }
    if (roomScreen.revision === event.revision) heardScreenAt = performance.now();
  } else {
    (race.pending?.online ?? race.online)?.receive(from, channel, bytes);
  }
}

// Someone entered with a newer version of the game. This device reloads to get it too, after the race and the podium.
const outdated = () => session.state.version > GAME_VERSION;
// The server refused this version. A new one takes a moment to reach every copy of the site, so this waits for the next reload.
function updateToEnter(entering) {
  if (session !== entering) return;
  const updating = reloadGame();
  showWaiting(updating ? 'online.updatingGame' : '');
  if (updating) setTimeout(() => updateToEnter(entering), 1000);
  else leaveRoom('online.errors.version-mismatch');
}
function followVersion(devices) {
  if (race.state !== 'menu' || race.pending || invitation || race.cup) return;
  if (outdated()) {
    if (reloadGame()) showWaiting('online.updatingGame');
    else leaveRoom('online.errors.version-mismatch');
  } else showWaiting(devices.some(({ updating }) => updating) ? 'online.othersUpdating' : '');
}

function endRace() {
  hideRaceLoading();
  tableDeadline = null;
  heroChanged = false;
  race.cup = null;
  session?.reportSync(false);
  invitation = race.pending = race.online = activeRace = null;
  document.body.classList.remove('reconnecting');
  showWaiting('');
  if (!ownChoices) return;
  setLaps(ownChoices.laps);
  showTrack(ownChoices.track);
  ownChoices = null;
}

const canJoin = (device) => device.self || (device.online && device.state === 'connected' && characters.get(device.id)?.length === device.seats);

export function startOnlineRace() {
  if (!session?.isHost || invitation || race.pending) return;
  // The replay from the podium would leave out whoever already has the new version.
  if (outdated()) return returnToMenu();
  if (race.state === 'podium') {
    readyDeadline = null;
    if (race.cup) return commitCup(startCup(race.cup, race.cup.entrants));
  }
  invitation = { at: performance.now(), track: P.current, laps: LAPS, cup: race.state === 'podium' ? null : selectedCup() };
}

function invite(devices) {
  if (race.state !== 'podium' && !checkRoomReady(devices)) {
    invitation = null;
    return openTracks();
  }
  const now = performance.now(), expired = readySeconds(readyDeadline, now) === 0;
  if (!expired && now - invitation.at < INVITE_TIMEOUT && devices.some((device) => device.online && !canJoin(device))) return;
  const { track, laps } = invitation;
  const racers = devices.filter(canJoin);
  const players = roomPlayers(devices);
  const people = resolveCharacters(racers
    .map(({ id, self }) => ({ id, chars: self ? ownCharacters() : characters.get(id) })), HEROES.length);
  const grid = buildGrid(people.map((entry) => ({
    ...entry, number: players.find(({ device, seat }) => device === entry.device && seat === entry.seat).number,
  })), HEROES.length, session.state.karts);
  if (invitation.cup) return commitCup(startCup(invitation.cup, grid), laps);
  commit({ track: TRACKS[track].id, laps, grid });
}

function commit(fields) {
  prepare({ type: 'start', epoch: session.state.epoch, race: (lastNumber % 65535) + 1, ...fields }, session.deviceId);
}

function commitCup(cup, laps = activeRace.start.laps) {
  const devices = session.info();
  const players = roomPlayers(devices);
  const people = players.filter(({ device }) => {
    const peer = devices.find((d) => d.id === device);
    return !peer.updating && (canJoin(peer) || peer.online && cup.entrants.filter((e) => e.device === device).length === peer.seats);
  }).map(({ device, seat, number, self }) => ({
    device, seat, number, character: (self ? ownCharacters() : characters.get(device))?.[seat],
  }));
  const field = seatCup(cup, people, HEROES.length);
  commit({ ...field, track: cup.tracks[cup.index], laps });
}

export function advanceRoomCup() {
  if (!session?.isHost || race.pending || !race.online?.results) return;
  const next = advanceResults();
  if (next) commitCup(next);
}

function updateTable(guest, now) {
  if (!tableOpen()) return;
  if (!guest) tableDeadline ??= now + ROOM_COUNTDOWN_MS;
  if (tableDeadline === null) return;
  const seconds = readySeconds(tableDeadline, now);
  const count = $('cup-seconds');
  count.hidden = false;
  if (count.textContent !== String(seconds)) count.textContent = String(seconds);
  labelCupExit(true, guest);
  if (!guest && seconds === 0) advanceRoomCup();
}

function prepare(start, host) {
  if (tracksOpen()) closeTracks();
  if (helpOpen()) closeHelp();
  if (duoOpen()) closeDuo();
  if (onlineOpen()) closeOnline();
  if (start.cup && race.cup) {
    closeResults();
    race.online = null;
    race.state = 'loading';
    invitation = null;
    document.body.classList.remove('reconnecting');
  } else {
    if (race.state !== 'menu' && race.state !== 'podium') goToMenu();
    endRace();
    ownChoices = { track: chosenTrack(), laps: LAPS };
  }
  race.cup = start.cup ?? null;
  if (start.cup) {
    readyDeadline = null;
    const local = start.grid.filter((e) => e.device === session.deviceId);
    if (local.some((e) => race.chosen[e.seat] !== e.character)) {
      for (const e of local) race.chosen[e.seat] = e.character;
      heroChanged = true;
    }
  }
  if (roomScreen?.start !== start || roomScreen.screen !== 'table') tableDeadline = null;
  lastNumber = start.race;
  activeRace = { start, raceHost: host };
  previousStart = { start: { race: start.race, epoch: start.epoch }, raceHost: host };
  const current = session;
  race.pending = {
    loaded: 0, start, track: TRACKS.findIndex(({ id }) => id === start.track),
    online: createOnlineRace({
      number: start.race, grid: start.grid, cup: start.cup, me: session.deviceId, track, send,
      epoch: current.state.epoch, host: current.hostId, reportMissing: current.reportMissing, handover: current.handover,
      now: (id) => current.timeOf(id), localNow: () => performance.now(), estimateTimes: finishTimes, onPenalty: explainPenalty, onResults: finishOnline, onCancelled: returnToMenu, onLost: lostHost,
    }),
  };
  race.pending.online.room(current.state);
}

function returnToMenu() {
  readyDeadline = autoConfirmed = null;
  if (helpOpen()) closeHelp();
  goToMenu();
  endRace();
  shareRoomScreen(performance.now());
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
  showHint('online.hostLost');
}

const explainPenalty = () => showHint('online.penalty');

function buildPending() {
  const { start, online } = race.pending;
  const world = worldReady(race.pending.track), heroes = loadHeroes(start.grid);
  race.pending.loaded = (heroes + world) / 2;
  if (race.pending.loaded < 1) return;
  showTrack(race.pending.track);
  setLaps(start.laps);
  raceDevices = start.grid.map(({ device }) => device);
  race.pending = null;
  race.online = online;
  startRace(start.grid.map((entry) => ({ ...entry,
    driver: entry.device === session.deviceId ? 'local' : entry.bot && online.isHost ? 'bot' : 'remote' })));
  $('countdown').hidden = true;
  online.attach(race);
  if (session.isHost && inheritedResults()) followRoomScreen(roomScreen.epoch);
  if (helpOpen()) closeHelp();
  // The race does not wait for a hidden page or for a device that still has to be turned.
  if (document.hidden) online.hide();
  if (document.hidden || !$('tilt').hidden || !$('no-sensor').hidden) pause(true);
}

// From the choice of the track until every device has it, everyone sees the loading screen. The last piece of the bar is the others.
const OWN_PART = 0.9;
function updateRaceLoading() {
  if (race.pending) showRaceLoading(race.pending.loaded * OWN_PART);
  else if (invitation || calledToRace) showRaceLoading(0);
  else if (race.online?.waiting) showRaceLoading(OWN_PART);
  else {
    hideRaceLoading();
    if (heroChanged) showHint('online.heroTaken');
    heroChanged = false;
  }
}

function updateRacePanel(online) {
  const { frozen, isHost } = online;
  if (frozen && helpOpen()) closeHelp();
  document.body.classList.toggle('reconnecting', frozen);
  $('pause').hidden = !frozen && !online.paused;
  const label = isHost ? t(race.cup ? 'cups.endAll' : 'pause.endRace') : t('common.leaveRoom');
  if ($('b-menu').textContent !== label) $('b-menu').textContent = label;
  $('b-leave-room').hidden = !frozen && !isHost;
}

function followRoomScreen(epoch) {
  const action = roomScreenAction(roomScreen, epoch, activeRace, previousStart, session.deviceId, seats);
  calledToRace = action === 'start' || (roomScreen?.epoch === session.state.epoch && roomScreen.screen === 'loading');
  if (action === 'menu') returnToMenu();
  // The race runs on the host's clock, which is only known after the first ping.
  else if (action === 'start' && !session.isHost && !session.info().some(({ host, ping }) => host && ping !== null)) return;
  else if (action === 'start') prepare(roomScreen.start, roomScreen.raceHost);
  else if (action === 'results' && race.online) {
    race.online.followResults(roomScreen.results.standings);
    if (race.cup && race.state === 'finished' && ['table', 'podium'].includes(roomScreen.screen)) {
      if (!race.standings) showRaceTimes();
      if (!tableOpen()) advanceResults();
      if (roomScreen.screen === 'podium') advanceResults();
    } else if (roomScreen.screen === 'podium' && race.state === 'finished') {
      if (helpOpen()) closeHelp();
      openRacePodium();
    }
  }
}

// Runs on every frame, before the race steps.
export function updateOnline(frameTime) {
  if (!session?.state) return; // The room's devices arrive just after its code.
  if (PLAYERS !== seats) return leaveRoom('online.playerCountChanged');
  const devices = session.info(), guest = roomGuest();
  pings.clear();
  for (const { id, online, state, ping } of devices) if (online && state === 'connected') pings.set(id, ping);
  updateRoomControls();
  // No message is read while the page sleeps, so that time does not count as silence from the host.
  const slept = frameTime - (updatedAt ?? frameTime);
  updatedAt = frameTime;
  if (slept > ASLEEP_MS && heardScreenAt) heardScreenAt += slept;
  followVersion(devices);
  if (!session) return;
  calledToRace = false;
  avoidTakenCharacters(devices);
  let seconds;
  if (guest) {
    seconds = updateGuestReady(devices);
    invitation = null;
    followRoomScreen(session.state.epoch);
    followTracks();
    if (race.cup && roomScreen?.screen === 'table' && roomScreen.epoch === session.state.epoch && devices.some((d) => d.host && d.ping !== null))
      tableDeadline = localTableDeadline(session.hostId);
    if ((race.state === 'finished' || (race.cup && race.state === 'podium')) && race.standings && performance.now() - (heardScreenAt ?? frameTime) > RESULTS_SILENCE_MS) {
      if (race.cup) {
        session.reportMissing(session.state.epoch);
        heardScreenAt = frameTime;
      } else return lostHost();
    }
  }
  if (!guest && watchingTracks()) closeTracks(); // This device just became the host.
  if (race.pending?.online.ended) returnToMenu();
  else if (race.pending) buildPending();
  else if (invitation) invite(devices);
  (race.pending?.online ?? race.online)?.update();
  if (race.cup) updateTable(guest, frameTime);
  session.reportSync(!!race.cup || !!race.online?.synced);
  if (!guest) {
    updateHostReady(devices, frameTime);
    seconds = readySeconds(readyDeadline, frameTime);
  }
  if (race.online) updateRacePanel(race.online);
  if (race.online && $('live-ranking')) renderPlayerList($('live-ranking'), race.humans, true, ({ id }) => pings.get(raceDevices[id]) ?? null);
  updateRaceLoading();
  shareCharacters(devices, frameTime);
  const own = ownCharacters();
  const people = roomPlayers(devices).map((player) => {
    const { device, self, seat } = player;
    const hero = HEROES[(self ? own : characters.get(device))?.[seat]];
    return { self, device, hero, ready: isPlayerReady(player) || (!self && seconds === 0 && pings.has(device) && !!hero) };
  });
  const list = $('room-heroes');
  const showRoster = race.state === 'menu' && !activeRace && !invitation && !race.pending && !tracksOpen() && !onlineOpen();
  $('room-roster').hidden = !showRoster;
  showReadyCountdown(showRoster && seconds > 0 ? seconds : null);
  if (showRoster) renderPlayerList(list, people, false, ({ device }) => pings.get(device) ?? null);
  if (frameTime - refreshedAt < REFRESH_INTERVAL) return;
  refreshedAt = frameTime;
  if (onlineOpen()) showRoom();
}

export function leaveRoom(reason = '') {
  const previous = session;
  session = roomScreen = sentScreen = heardScreenAt = previousStart = updatedAt = null;
  inviteCode = null;
  clearRoomAddress();
  forgetSeat(sessionStorage);
  clearTimeout(copyTimer);
  $('online-link').hidden = true;
  $('b-online-share').hidden = false;
  copiedLink = false;
  labelShareButton();
  for (const id of ENTRY_BUTTONS) $(id).disabled = false;
  sentChoicesAt = sentScreenAt = -Infinity;
  $('room-roster').hidden = true;
  readyEpoch = readyDeadline = autoConfirmed = null;
  showReadyCountdown(null);
  previous?.leave();
  characters.clear();
  readiness.clear();
  clearReady();
  race.taken = new Set();
  if (watchingTracks()) closeTracks();
  if (race.state !== 'menu' && race.inRoom) goToMenu();
  endRace();
  showRoom();
  say(onlineOpen() ? reason : '');
  if (reason && !onlineOpen()) showHint(reason);
}

async function enter(action, code) {
  if (session) return;
  seats = PLAYERS; // A device enters with the players it has: two after choosing to play as a duo.
  const entering = session = createSession({
    version: GAME_VERSION, seats,
    onMessage: (...args) => { if (session === entering) receive(...args); },
    onState: (state) => {
      if (session !== entering) return;
      if (readyEpoch !== state.epoch) {
        // The election can arrive between a committed screen and the frame that displays it.
        if (session.isHost && roomScreen?.epoch === readyEpoch && race.cup) followRoomScreen(readyEpoch);
        $('leave-cup').hidden = true;
        readyEpoch = state.epoch;
        readyDeadline = autoConfirmed = null;
      }
      const online = race.pending?.online ?? race.online;
      online?.room(state);
      if (document.hidden) online?.hide();
    },
    onLost: (reason) => { if (session === entering) leaveRoom(reason === 'replaced' ? 'online.replaced' : activeRace ? 'online.hostLost' : 'online.roomLost'); },
  });
  for (const id of ENTRY_BUTTONS) $(id).disabled = true;
  showRooms();
  say('online.connecting');
  try {
    await action(entering);
    if (session !== entering) return;
    inviteCode = null;
    setRoomAddress(entering.code);
    saveSeat(sessionStorage, { ...entering.seat, seats });
    for (const id of ENTRY_BUTTONS) $(id).disabled = false;
    say('');
    showWaiting('');
    clearReady();
    showRoom();
  } catch (error) {
    if (session !== entering) return;
    if (error.message === 'version-mismatch') {
      setRoomAddress(code);
      return updateToEnter(entering);
    }
    if (inviteCode) $('online-code-input').value = inviteCode;
    const errorCode = error?.code ?? error?.message;
    leaveRoom(ERROR_CODES.has(errorCode) ? `online.errors.${errorCode}` : 'online.errors.connection');
  }
}

onLanguageChange(() => {
  showRoom();
  if (race.online) updateRacePanel(race.online);
  labelShareButton();
  say(statusKey);
  showWaiting(waitingKey);
});

function create(isPublic) {
  startSound();
  const karts = KARTS;
  return enter((entering) => entering.create(karts, isPublic));
}
// The server gives the seat away some time after the page closes. Then this device enters as a new one.
function returnToRoom(seat) {
  showWaiting('online.returning');
  return enter((entering) => entering.resume(seat).catch((error) => {
    if (error.message !== 'rejoin-refused') throw error;
    return entering.join(seat.code);
  }), seat.code);
}
function join(code) {
  $('online-code-input').blur(); // Without the keyboard, the whole window is back to show how it went.
  startSound();
  return enter((entering) => entering.join(code), code);
}
const joinTyped = () => join($('online-code-input').value.trim().toUpperCase());
export function onlineMain() {
  if (race.inRoom) return $('b-online-ok');
  if (inviteCode) return $('b-online-invite');
  return $({ list: 'b-online-create', kind: 'b-online-public', code: isUsingController() ? 'b-code-slots' : 'b-online-join' }[step]);
}

function renderCodeSlots() {
  const slots = codeSlots($('online-code-input').value);
  $('b-code-slots').replaceChildren(...slots.map((letter, index) => {
    const cell = document.createElement('span');
    cell.textContent = letter;
    cell.classList.toggle('current', index === codeSlot);
    return cell;
  }));
}

export function updateOnlineInput() {
  const controller = isUsingController(), input = $('online-code-input');
  input.hidden = controller;
  $('b-code-slots').hidden = !controller;
  if (controller) {
    input.blur();
    if (typingCode()) showCodeBar(false);
    if (!$('online-link').hidden) {
      $('online-link').hidden = true;
      $('b-online-share').hidden = false;
    }
    if (step === 'code') renderCodeSlots();
  }
}

export function moveCodeSlot(direction) {
  const input = $('online-code-input');
  if (direction === 'up' || direction === 'down') {
    input.value = changeCodeLetter(input.value, codeSlot, direction === 'up' ? 1 : -1);
  } else {
    const next = codeSlot + (direction === 'left' ? -1 : 1);
    if (next < 0 || next >= codeSlots(input.value).length) return false;
    codeSlot = next;
  }
  renderCodeSlots();
  return true;
}

function confirmCodeSlot() {
  const input = $('online-code-input'), empty = nextEmptySlot(input.value, codeSlot);
  if (empty < 0) return join(codeSlots(input.value).join(''));
  codeSlot = empty;
  renderCodeSlots();
  chooseButton($('b-code-slots'));
}

export function confirmOnline() {
  const active = document.activeElement;
  if ($('online').contains(active) && usableButton(active)) active.click();
  else if (!active.matches('#online input')) onlineMain().click();
}

// Returns true when the address leads to a room. Otherwise, or when the player gives up on it, the first window opens.
export function initOnline(back) {
  $('b-karts').onclick = (event) => {
    if (event.currentTarget.disabled) return;
    changeKarts();
    showKartChoice();
  };
  showKartChoice();
  if (import.meta.env.PREVIEW) {
    $('b-mode-online').hidden = true;
    return null;
  }
  $('b-online-karts').onclick = $('b-karts').onclick;
  const input = $('online-code-input');
  // Typing the code must not drive the menu.
  for (const type of ['keydown', 'keyup']) {
    for (const field of [input, $('online-link')]) field.addEventListener(type, (e) => e.stopPropagation());
  }
  $('online-link').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOnline(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !$('b-online-join').disabled) joinTyped();
    else if (e.key === 'Escape') closeOnline();
  });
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
  $('b-online-create').onclick = () => goToStep('kind');
  $('b-online-public').onclick = () => create(true);
  $('b-online-private').onclick = () => create(false);
  $('b-online-code').onclick = () => goToStep('code');
  $('b-online-join').onclick = () => isUsingController() ? confirmCodeSlot() : joinTyped();
  $('b-code-slots').onclick = confirmCodeSlot;
  $('b-online-invite').onclick = () => join(inviteCode);
  $('b-online-leave').onclick = () => leaveRoom();
  $('b-online-share').onclick = shareRoomLink;
  labelShareButton();
  const code = readRoomCode(location.href), seat = readSeat(sessionStorage, code, PLAYERS);
  if (seat) returnToRoom(seat);
  else if (code) {
    inviteCode = code;
    openOnline(back);
  } else showRoom();
  return seat ? 'returning' : code ? 'invited' : null;
}
