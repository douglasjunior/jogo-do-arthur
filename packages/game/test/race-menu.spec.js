import { afterAll, afterEach, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';
import { createFakePeerConnectionClass, createFakeWebSocketClass, createFakeWindow } from './fakes.js';
import { createBadNetwork } from './bad-network.js';
import { CUPS, seatCup, startCup } from '../src/race/cup.js';
import { decodeEvent, encodeEvent } from '../src/net/race-events.js';
import { race } from '../src/race/state.js';
import { HEROES } from '../src/heroes.js';
import { initialPowers } from './power-fixture.js';

rs.mock('../src/version.js', () => ({ GAME_VERSION: 1 }));
rs.mock('../src/i18n/i18n.js', () => ({ onLanguageChange() {}, number: String, ordinal: String, t: (key) => key }));
rs.mock('../src/controls.js', () => ({
  duo: {}, solo: {}, events: {}, needsController: () => false, input: () => ({ side: 0, rhythm: 1 }),
  enableMouse() {}, enableTouch() {}, playerWithoutController: () => -1, keepHeldAccelerators() {},
}));
rs.mock('../src/draw/screen.js', () => ({ viewLayer() {}, app: { on() {} } }));
rs.mock('../src/sound/sound.js', () => ({ openSound() {}, startSound() {}, sounds: { chosen: rs.fn(), hero() {}, finished() {} } }));
rs.mock('../src/world/particles.js', () => ({ clearPowerParticles() {}, release() {} }));
rs.mock('../src/race/animation.js', () => ({ celebrate: (kart, time) => kart.celebrate(time) }));
rs.mock('../src/race/camera.js', () => ({ resizeViewports() {} }));
rs.mock('../src/ui/portrait.js', () => ({ createPortrait: () => document.createElement('i'), buildPortrait() {}, hasPortrait: () => false }));
rs.mock('../src/ui/player-list.js', () => ({ renderPlayerList() {} }));
rs.mock('../src/ui/podium.js', () => ({ closePodium() {}, openPodium() {} }));
rs.mock('../src/ui/name-tag.js', () => ({ removeNameTag() {} }));
rs.mock('../src/ui/top-bar.js', () => ({ initTopBar() {} }));
rs.mock('../src/ui/map.js', () => ({ drawTrackOutline: (parent) => parent }));
rs.mock('../src/ui/help.js', () => ({ initHelp() {}, closeHelp() {}, helpOpen: () => false, isUsingController: rs.fn(() => false) }));
rs.mock('../src/ui/duo.js', () => ({ initDuo() {}, rememberDuo() {}, duoOpen: () => false }));
rs.mock('../src/ui/fullscreen.js', () => ({ initFullscreen() {}, showHint() {}, hideHint() {} }));
rs.mock('../src/ui/touch.js', () => ({ initTouchToggle() {}, showTouch() {} }));
rs.mock('../src/ui/opening.js', () => ({ initOpening() {}, openingCovers: () => false }));
rs.mock('../src/powers/effects/effects.js', () => ({ createEffects: () => ({ reset() {} }) }));
rs.mock('../src/world/scenery.js', () => ({ chosenTrack: rs.fn(() => 0), showTrack: rs.fn(), worldReady: rs.fn(() => true) }));
rs.mock('../src/kart/kart.js', () => ({
  createKart: () => ({ remove() {}, celebrate: rs.fn() }),
  heroIsHere: rs.fn(() => true), loadHero: rs.fn(),
}));

function element() {
  const classes = new Set();
  return {
    hidden: true, children: [], dataset: {}, style: { setProperty() {} },
    classList: { toggle: (c, on) => on ? classes.add(c) : classes.delete(c), contains: (c) => classes.has(c), add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
    append(...items) { this.children.push(...items); this.lastChild = items.at(-1); },
    querySelectorAll() { return this.children; }, querySelector: element, getAttribute() {}, hasAttribute() { return false; }, insertAdjacentHTML() {}, scrollTo() {}, replaceChildren(...items) { this.children = items; },
    addEventListener() {}, blur() { if (document.activeElement === this) document.activeElement = document.body; },
    focus() { document.activeElement = this; }, click() { this.onclick?.(); }, scrollIntoView() {},
    contains(node) { return this.children.includes(node); }, matches() { return !this.hidden; },
    getClientRects() { return this.hidden ? [] : [this.getBoundingClientRect()]; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }, setAttribute() {}, removeAttribute() {},
  };
}
const nodes = new Map();
function get(id) {
  if (!nodes.has(id)) nodes.set(id, element());
  return nodes.get(id);
}
let online, menu, tracks, scenery, kart, physics, results, road, sounds, sockets, peers, arrivals, controls, controllerMode;
beforeAll(async () => {
  const body = element();
  rs.stubGlobal('document', { body, activeElement: body, getElementById: get, createElement: element, querySelector: element,
    querySelectorAll: () => [], addEventListener() {} });
  rs.stubGlobal('getComputedStyle', () => ({ visibility: 'visible' }));
  rs.stubGlobal('addEventListener', () => {});
  rs.stubGlobal('window', createFakeWindow());
  rs.stubGlobal('location', { href: 'https://example.org/' });
  rs.stubGlobal('sessionStorage', { getItem: () => null });
  rs.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  rs.stubGlobal('matchMedia', () => ({}));
  rs.stubGlobal('ResizeObserver', class { observe() {} });
  online = await import('../src/ui/online.js');
  arrivals = await import('../src/ui/arrivals.js');
  menu = await import('../src/ui/menu.js');
  tracks = await import('../src/ui/tracks.js');
  scenery = await import('../src/world/scenery.js');
  kart = await import('../src/kart/kart.js');
  physics = await import('../src/race/race.js');
  results = await import('../src/ui/results.js');
  road = await import('../src/world/track.js');
  ({ sounds } = await import('../src/sound/sound.js'));
  ({ events: controls } = await import('../src/controls.js'));
  ({ isUsingController: controllerMode } = await import('../src/ui/help.js'));
  await import('../src/game.js');
  get('entry').hidden = true;
  const choices = get('leave-cup').querySelector('.buttons');
  get('leave-cup').querySelector = () => choices;
  const stay = get('b-cup-continue'), end = get('b-cup-end');
  stay.hidden = end.hidden = false;
  end.getBoundingClientRect = () => ({ left: 100, top: 0, width: 0, height: 0 });
  get('leave-cup').append(stay, end);
  choices.append(stay, end);
});

afterAll(() => rs.unstubAllGlobals());

beforeEach(() => {
  rs.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  sockets = createFakeWebSocketClass();
  peers = createFakePeerConnectionClass();
  rs.stubGlobal('WebSocket', sockets.FakeWebSocket);
  rs.stubGlobal('RTCPeerConnection', peers.FakeRTCPeerConnection);
  rs.stubGlobal('window', createFakeWindow());
  rs.stubGlobal('sessionStorage', { getItem: () => null, removeItem() {}, setItem() {} });
  rs.stubGlobal('location', { href: 'https://example.org/', reload: rs.fn() });
  rs.stubGlobal('history', { replaceState: rs.fn() });
  Object.assign(race, { chosen: [0, 1], karts: [], state: 'menu', powers: { reset() {}, beforeMove() {}, step() {} },
    effects: { reset() {}, draw() {}, showTouch() {} } });
  menu.showShowcase();
  tracks.initTrackPicker(() => {});
  online.initOnline();
});
afterEach(() => {
  online.leaveRoom();
  tracks.closeTracks();
  controllerMode.mockReturnValue(false);
  kart.heroIsHere.mockReturnValue(true);
  scenery.worldReady.mockReturnValue(true);
  scenery.chosenTrack.mockReturnValue(0);
  rs.clearAllMocks();
  rs.useRealTimers();
});

it('closes options even when the loading curtain lifts immediately', () => {
  get('options').hidden = false;
  arrivals.showRaceLoading(1);
  arrivals.hideRaceLoading();
  expect(get('options').hidden).toBe(true);
});

it('keeps the room code and reloads when joining with an old version', async () => {
  get('online-code-input').value = 'BCDFGH';
  const joining = get('b-online-join').onclick();
  const [socket] = sockets.instances;
  socket.triggerOpen();
  socket.triggerMessage({ type: 'error', code: 'version-mismatch' });
  await joining;
  expect(history.replaceState.mock.calls[0][2].searchParams.get('sala')).toBe('BCDFGH');
  expect(location.reload).toHaveBeenCalledOnce();
});

async function roomWithGuest() {
  const creating = get('b-online-public').onclick();
  const [socket] = sockets.instances;
  socket.triggerOpen();
  socket.triggerMessage({ type: 'room.joined', code: 'BCDFGH', deviceId: 'host', token: 'token', iceServers: [] });
  await creating;
  socket.triggerMessage({ type: 'room.state', code: 'BCDFGH', hostId: 'host', epoch: 1, version: 1, karts: 6, isPublic: true,
    devices: ['host', 'guest'].map((id) => ({ id, seats: 1, online: true, page: 1, version: 1 })) });
  menu.markReady(0);
  menu.updateShowcases(2);
  return (ready, hero = 1) => {
    const [peer] = peers.instances;
    if (peer.channels.events.readyState !== 'open') peer.openChannels();
    peer.channels.events.triggerMessage(encodeEvent({ type: 'chars', chars: [hero], ready: [ready] }));
  };
}

it('keeps the host on the tracks and holds the race for up to 15 s when a guest changes heroes', async () => {
  const choose = await roomWithGuest();
  choose(true);
  online.updateOnline(0);
  expect(tracks.tracksOpen()).toBe(true);
  expect(online.checkRoomReady()).toBe(true);
  online.startOnlineRace();
  choose(false);
  online.updateOnline(0);
  expect(race.pending).toBeNull();
  expect(tracks.tracksOpen()).toBe(true);
  expect(online.checkRoomReady()).toBe(false);
  rs.advanceTimersByTime(15_000);
  expect(online.checkRoomReady()).toBe(true);
});

it('locks the heroes after commitment and drops the loading curtain on room loss', async () => {
  const choose = await roomWithGuest();
  choose(true);
  expect(online.checkRoomReady()).toBe(true);
  online.startOnlineRace();
  online.updateOnline(1);
  expect(race.pending).toBeTruthy();
  menu.clearReady();
  menu.changeHero(1);
  menu.markReady(0);
  menu.updateShowcases(2);
  expect(race.chosen[0]).toBe(0);
  expect(menu.allReady()).toBe(false);
  online.updateOnline(2);
  expect(get('race-loading').hidden).toBe(false);
  sockets.instances[0].triggerClose('replaced');
  expect(get('race-loading').hidden).toBe(true);
  expect(race.pending).toBeNull();
});

it('commits the latest hero of an unready guest after the deadline', async () => {
  const choose = await roomWithGuest();
  choose(false);
  online.updateOnline(0);
  rs.advanceTimersByTime(15_000);
  online.updateOnline(15_000);
  expect(tracks.tracksOpen()).toBe(true);
  choose(false, 2);
  expect(online.checkRoomReady()).toBe(true);
  online.startOnlineRace();
  online.updateOnline(15_001);
  expect(race.pending.start.grid.find((entry) => entry.device === 'guest')?.character).toBe(2);
});

it('starts the race without an online guest whose hero never arrived', async () => {
  await roomWithGuest();
  online.updateOnline(0);
  expect(tracks.tracksOpen()).toBe(false);
  rs.advanceTimersByTime(15_000);
  online.updateOnline(15_000);
  expect(tracks.tracksOpen()).toBe(true);
  expect(online.checkRoomReady()).toBe(true);
  online.startOnlineRace();
  online.updateOnline(15_001);
  expect(race.pending.start.grid).toHaveLength(6);
  expect(race.pending.start.grid.some((entry) => entry.device === 'guest')).toBe(false);
});

async function joinAsGuest() {
  get('online-code-input').value = 'BCDFGH';
  const joining = get('b-online-join').onclick();
  const [socket] = sockets.instances;
  socket.triggerOpen();
  socket.triggerMessage({ type: 'room.joined', code: 'BCDFGH', deviceId: 'guest', token: 'token', iceServers: [] });
  await joining;
  socket.triggerMessage({ type: 'room.state', code: 'BCDFGH', hostId: 'host', epoch: 1, version: 1, karts: 6, isPublic: true,
    devices: ['host', 'guest'].map((id) => ({ id, seats: 1, online: true, page: 1, version: 1 })) });
  const [peer] = peers.instances;
  peer.openChannels();
  const pong = new DataView(new ArrayBuffer(17));
  pong.setUint8(0, 2);
  pong.setFloat64(9, 5000, true);
  peer.channels.state.triggerMessage(pong.buffer);
  get('online').hidden = true;
  return { socket, peer };
}

it('shows the remaining host time and celebrates once when a guest is confirmed automatically', async () => {
  const { peer } = await joinAsGuest();
  const screen = { type: 'room-screen', screen: 'menu', epoch: 1, revision: 1, laps: 3, readyDeadline: 13_000 };
  get('online').hidden = true;
  peer.channels.events.triggerMessage(encodeEvent(screen));
  online.updateOnline(0);
  expect(get('room-ready-countdown').textContent).toBe(8);
  expect(get('b-play').textContent).toContain('8');
  expect(sounds.chosen).not.toHaveBeenCalled();

  rs.advanceTimersByTime(8000);
  peer.channels.events.triggerMessage(encodeEvent({ ...screen, screen: 'tracks', track: 'candy', revision: 2 }));
  online.updateOnline(8000);
  expect(sounds.chosen).toHaveBeenCalledExactlyOnceWith(HEROES[0]);
  expect(tracks.tracksOpen()).toBe(false);
  menu.updateShowcases(2);
  online.updateOnline(8001);
  expect(tracks.tracksOpen()).toBe(true);

  tracks.closeTracks();
  menu.showShowcase();
  online.updateOnline(8002);
  expect(sounds.chosen).toHaveBeenCalledOnce();
  expect(tracks.tracksOpen()).toBe(false);
});

it('allows a podium replay without another confirmation', async () => {
  const choose = await roomWithGuest();
  race.state = 'podium';
  online.startOnlineRace();
  choose(false);
  online.updateOnline(1);
  expect(race.pending.start.grid.some((entry) => entry.device === 'guest')).toBe(true);
});

it('cancels a queued celebration on selection change and locks offline loading', async () => {
  const hero = Promise.withResolvers();
  kart.heroIsHere.mockReturnValue(false);
  kart.loadHero.mockReturnValue(hero.promise);
  menu.changeHero(1);
  menu.markReady(0);
  kart.heroIsHere.mockReturnValue(true);
  menu.changeHero(1);
  hero.resolve();
  await hero.promise;
  expect(sounds.chosen).not.toHaveBeenCalled();
  race.state = 'loading';
  menu.changeHero(1);
  menu.markReady(0);
  expect(race.chosen[0]).toBe(2);
  expect(sounds.chosen).not.toHaveBeenCalled();
});

it('waits for the showcase before celebrating and cancels on removal', async () => {
  const hero = Promise.withResolvers();
  kart.heroIsHere.mockReturnValue(false);
  kart.loadHero.mockReturnValue(hero.promise);
  menu.changeHero(1);
  menu.markReady(0);
  menu.updateShowcases(2);
  expect(menu.allReady()).toBe(false);
  expect(sounds.chosen).not.toHaveBeenCalled();
  kart.heroIsHere.mockReturnValue(true);
  hero.resolve();
  await hero.promise;
  expect(sounds.chosen).toHaveBeenCalledOnce();
  expect(menu.allReady()).toBe(false);
  menu.updateShowcases(2);
  expect(menu.allReady()).toBe(true);
  menu.changeHero(1);
  menu.markReady(0);
  menu.removeShowcases();
  menu.clearReady();
  expect(menu.allReady()).toBe(false);
});

it('confirms a downloading track once and Back returns to the same card without starting a race', () => {
  tracks.openTracks();
  tracks.changeTrack(1);
  const selected = tracks.selectedTrack();
  scenery.worldReady.mockReturnValue(false);
  scenery.showTrack.mockImplementation((track) => scenery.chosenTrack.mockReturnValue(track));
  try {
    controls.confirm('keyboard', 'keyboard');
    const [target] = scenery.showTrack.mock.calls.at(-1);
    expect(target).not.toBe(road.current);
    expect(tracks.tracksOpen()).toBe(false);
    expect(race.state).toBe('loading');
    scenery.showTrack.mockClear();
    controls.choose('up', 'keyboard');
    controls.confirm('keyboard', 'keyboard');
    expect(scenery.showTrack).not.toHaveBeenCalled();

    scenery.worldReady.mockClear();
    rs.advanceTimersByTime(8000);
    physics.startWhenReady();
    controls.back();
    expect(scenery.showTrack).toHaveBeenLastCalledWith(road.current);
    expect(race.state).toBe('menu');
    expect(tracks.selectedTrack()).toBe(selected);
    scenery.worldReady.mockReturnValue(true);
    physics.startWhenReady();
    expect(race.state).toBe('menu');
    controls.confirm('keyboard', 'keyboard');
    expect(scenery.showTrack).toHaveBeenLastCalledWith(target);
  } finally {
    scenery.showTrack.mockImplementation(() => {});
  }
});

it('commits the host’s chosen track while the previous world is still on screen', async () => {
  const choose = await roomWithGuest();
  choose(true);
  online.updateOnline(0);
  scenery.worldReady.mockReturnValue(false);
  scenery.showTrack.mockImplementation((track) => scenery.chosenTrack.mockReturnValue(track));
  try {
    tracks.changeTrack(1);
    const track = tracks.selectedTrack();
    expect(tracks.confirmTrack()).toBe(true);
    expect(scenery.chosenTrack()).not.toBe(road.current);
    online.startOnlineRace();
    online.updateOnline(1);
    expect(race.pending.start.track).toBe(track);
  } finally {
    scenery.showTrack.mockImplementation(() => {});
  }
});

it('shows the stuck download only after eight seconds and clears it on progress and dismissal', () => {
  arrivals.showRaceLoading(0);
  rs.advanceTimersByTime(7999);
  arrivals.showRaceLoading(0);
  expect(arrivals.canLeaveLoading()).toBe(false);
  rs.advanceTimersByTime(1);
  arrivals.showRaceLoading(0);
  expect(arrivals.canLeaveLoading()).toBe(true);
  expect(get('race-loading-status')).toMatchObject({ hidden: false, textContent: 'loading.slow' });
  arrivals.showRaceLoading(0.01);
  expect(get('race-loading-status').hidden).toBe(true);
  rs.advanceTimersByTime(7999);
  arrivals.showRaceLoading(0.01);
  expect(arrivals.canLeaveLoading()).toBe(false);
  arrivals.hideRaceLoading();
  rs.advanceTimersByTime(8000);
  arrivals.showRaceLoading(0.01);
  expect(get('race-loading-status').hidden).toBe(true);
});

it('reports waiting for the other players without offering a way back', async () => {
  await roomWithGuest();
  arrivals.showRaceLoading(0.9, true);
  rs.advanceTimersByTime(8000);
  arrivals.showRaceLoading(0.9, true);
  expect(get('race-loading-status')).toMatchObject({ hidden: false, textContent: 'loading.waiting' });
  expect(arrivals.canLeaveLoading()).toBe(false);
});

it.each([
  [null, 'cups.leave', 'cups.end'],
  [{ isHost: true }, 'cups.endQuestion', 'cups.endAll'],
  [{ isHost: false }, 'cups.leaveRoom', 'common.leaveRoom'],
])('labels and focuses the cup exit question from a paused race', (online, question, action) => {
  race.online = online;
  get('pause').hidden = false;
  const cup = race.cup = { index: 1, entrants: [{ points: 10 }] };
  race.state = online ? 'racing' : 'paused';
  if (online) online.paused = true;
  get('b-menu').click();
  expect(document.activeElement).toBe(get('b-cup-continue'));
  expect(get('cup-question').textContent).toBe(question);
  expect(get('b-cup-end').textContent).toBe(action);
  controls.pause();
  expect(race.cup).toBe(cup);
  expect(race.state).toBe(online ? 'racing' : 'paused');
  expect(get('leave-cup').hidden).toBe(true);
  expect(get('pause').hidden).toBe(false);
  race.online = null;
  menu.goToMenu();
});

it('routes controller and keyboard input to the cup exit question over pause', () => {
  const cup = race.cup = { index: 2, entrants: [{ points: 17 }] };
  race.state = 'paused';
  get('pause').hidden = false;
  get('b-menu').click();
  controllerMode.mockReturnValue(true);
  controls.choose('right', 0);
  expect(document.activeElement).toBe(get('b-cup-end'));
  controls.back();
  expect(race.state).toBe('paused');
  expect(race.cup).toBe(cup);
  get('b-menu').click();
  controls.pause('controller');
  expect(race.state).toBe('paused');
  expect(results.askingToLeave()).toBe(false);

  controllerMode.mockReturnValue(false);
  get('b-menu').click();
  controls.choose('down', 'keyboard');
  expect(document.activeElement).toBe(get('b-cup-end'));
  document.activeElement.click();
  expect(results.askingToLeave()).toBe(false);
  expect(race.state).toBe('menu');
  expect(race.cup).toBeNull();
});

it('allows only Back on a stalled curtain and gives the cup question its own controls', () => {
  const cup = race.cup = { index: 1, entrants: [{ points: 10 }] };
  race.state = 'loading';
  controllerMode.mockReturnValue(true);
  arrivals.showRaceLoading(0);
  controls.back();
  expect(results.askingToLeave()).toBe(false);
  rs.advanceTimersByTime(8000);
  arrivals.showRaceLoading(0);
  controls.confirm('controller', 0);
  expect(results.askingToLeave()).toBe(false);
  controls.back();
  expect(results.askingToLeave()).toBe(true);
  controls.confirm('controller', 0);
  expect(results.askingToLeave()).toBe(false);
  expect(race.cup).toBe(cup);
  controls.pause();
  expect(results.askingToLeave()).toBe(true);
  controls.choose('right', 0);
  controls.confirm('controller', 0);
  expect(results.askingToLeave()).toBe(false);
  expect(arrivals.raceLoading()).toBe(false);
  expect(race.state).toBe('menu');
});

it('closes an online cup exit question when the race freezes or finishes', async () => {
  await roomWithGuest();
  Object.assign(race, {
    state: 'racing', cup: { index: 1 },
    online: { isHost: true, paused: true, frozen: true, pause(on) { this.paused = on; }, update() {} },
  });
  results.askToLeaveCup();
  online.updateOnline(0);
  expect(results.askingToLeave()).toBe(false);
  expect(get('b-leave-room').hidden).toBe(false);
  expect(document.body.classList.contains('reconnecting')).toBe(true);

  race.online.frozen = false;
  online.updateOnline(1);
  results.askToLeaveCup();
  physics.finishOnline();
  expect(results.askingToLeave()).toBe(false);
  expect(get('pause').hidden).toBe(true);
});

it('awards the earlier crossing in the same offline step to the second kart', () => {
  const karts = [0.4, 0.1].map((gap, id) => ({ ...initialPowers(), id, hero: HEROES[id], driver: 'local',
    human: true, local: true, s: 3 * road.LENGTH - gap, d: id * 6, v: 30, a: 0, h: 0, steering: 0,
    lap: 3, finished: 0, turbo: 0, dizzy: 0, knockback: 0 }));
  Object.assign(race, { state: 'racing', karts, humans: karts, clock: 90, greenLightAt: 0, finishCount: 0 });
  physics.step(1 / 60);
  expect(karts.map((k) => k.finished)).toEqual([2, 1]);
  expect(karts[1].time).toBeLessThan(karts[0].time);
  expect(karts[0].time).toBeCloseTo(90 + 0.4 / (30 * Math.exp(-0.9 / 60)), 6);
});

it('renumbers tapped tracks, discards a partial replacement and keeps the quick race separate', () => {
  tracks.openTracks();
  tracks.changeTrack(2);
  const quick = tracks.selectedTrack();
  tracks.changeMode('cup');
  tracks.changeTrack(-1);
  expect(tracks.confirmTrack()).toBe(false);
  const cards = get('track-list').children;
  for (const i of [0, 1, 2, 1]) cards[i].onclick();
  expect(cards[2].lastChild.textContent).toBe(2);
  expect(cards[1].lastChild.hidden).toBe(true);
  cards[3].onclick();
  cards[4].onclick();
  const built = tracks.selectedCup();
  expect(built).toEqual({ id: 'mine', tracks: ['clouds', 'blocks', 'northPole', 'stars'] });
  expect(get('b-change-tracks').hidden).toBe(false);
  get('b-change-tracks').onclick();
  tracks.confirmTrack();
  tracks.undoStop();
  tracks.undoStop();
  expect(tracks.selectedCup()).toEqual(built);
  tracks.changeMode('quick');
  expect(tracks.selectedTrack()).toBe(quick);
});

it('lets the room host select a cup', async () => {
  const choose = await roomWithGuest();
  choose(true);
  online.updateOnline(0);
  expect(get('track-modes').hidden).toBe(false);
  tracks.changeMode('cup');
  expect(tracks.selectedCup()).toBeTruthy();
});

it('follows the live draft without changing this device’s cup', () => {
  tracks.openTracks();
  tracks.changeMode('cup');
  const own = tracks.selectedCup();
  tracks.watchTracks('blocks', { id: 'mine', mine: [], draft: ['clouds', 'blocks'] });
  expect(get('track-list').children[2].lastChild.textContent).toBe(2);
  tracks.watchTracks('candy', { id: 'mine', mine: CUPS.arthur });
  expect(tracks.selectedCup().tracks).toEqual(CUPS.arthur);
  tracks.closeTracks();
  expect(tracks.selectedCup()).toEqual(own);
});

async function guestCup(index) {
  const { socket, peer } = await joinAsGuest();
  const grid = Array.from({ length: 6 }, (_, id) => ({ id, character: id }));
  const players = ['guest', 'host'].map((device, id) => ({ device, character: id, seat: 0, number: 2 - id }));
  const field = seatCup({ ...startCup({ id: 'arthur', tracks: CUPS.arthur }, grid), index }, players, HEROES.length);
  const start = { type: 'start', race: 8, epoch: 1, track: CUPS.arthur[index], laps: 6, ...field };
  const results = { type: 'results', race: 8, standings: grid.map(({ id }) => ({ id, finished: id + 1, time: 90 + id })) };
  const link = createBadNetwork({ delay: 40, now: () => performance.now() });
  let revision = 0;
  const show = (screen, fields = {}) => {
    const event = { type: 'room-screen', epoch: 1, revision: ++revision, screen, raceHost: 'host', start, laps: 6, ...fields };
    link.send('events', () => peer.channels.events.triggerMessage(encodeEvent(event)));
    rs.advanceTimersByTime(40);
    online.updateOnline(performance.now());
  };
  scenery.worldReady.mockReturnValue(false);
  show('race');
  const elect = (version = 1) => {
    const devices = ['host', 'guest'].map((id) => ({ id, seats: 1, online: true, version: 1, page: 1 }));
    if (version > 1) devices.push({ id: 'new', seats: 1, online: true, version, page: 1 });
    socket.triggerMessage({ type: 'room.state', code: 'BCDFGH', hostId: 'guest', epoch: 2, version, devices, isPublic: true, karts: 6 });
    online.updateOnline(performance.now());
    online.shareRoomScreen(performance.now());
  };
  const latest = () => peer.channels.events.sent.map((bytes) => decodeEvent(new Uint8Array(bytes))).filter((e) => e?.type === 'room-screen').at(-1);
  function finish() {
    const karts = grid.map(({ id }) => ({ id, hero: HEROES[id], s: 10, m: { group: {}, remove() {} } }));
    Object.assign(race, { online: race.pending.online, pending: null, state: 'racing', karts, locals: [karts[0]], humans: karts.slice(0, 2), standings: null });
    race.online.attach({ karts, powers: { follow() {}, boxes: [] } });
    show('results', { results });
    physics.showRaceTimes();
  }
  return { elect, latest, finish, show, start, results };
}

it('keeps the committed start through election while the next world loads', async () => {
  const { elect, start, latest } = await guestCup(1);
  elect();
  expect(race.pending.online.isHost).toBe(true);
  expect(latest()).toMatchObject({ epoch: 2, screen: 'race', start });
});

it.each(['results', 'table', 'podium'])('takes over the cup on the %s screen with the same order', async (screen) => {
  const { elect, latest, finish, show, start, results } = await guestCup(screen === 'podium' ? 3 : 1);
  finish();
  if (screen === 'table') show(screen, { results, tableDeadline: 20000 });
  if (screen === 'podium') show(screen, { results });
  elect();
  expect(latest()).toMatchObject({ epoch: 2, screen, start, results });
  if (screen === 'table') {
    expect(latest().tableDeadline).toBe(15000);
    rs.advanceTimersByTime(15000 - performance.now());
    online.updateOnline(performance.now());
    expect(race.pending.start.cup.index).toBe(2);
    expect(race.pending.start.cup.entrants[0].points).toBe(10);
    expect(race.pending.start.laps).toBe(6);
  }
  if (screen === 'podium') {
    online.startOnlineRace();
    expect(race.pending.start.cup.index).toBe(0);
    expect(race.pending.start.grid).toEqual(start.grid);
    expect(race.pending.start.cup.entrants.every((e) => !e.points)).toBe(true);
  }
});

it('keeps a different version out until the last countdown and podium end', async () => {
  const { elect, finish, show, results } = await guestCup(3);
  finish();
  show('table', { results, tableDeadline: 20000 });
  elect(2);
  rs.advanceTimersByTime(15000 - performance.now());
  online.updateOnline(performance.now());
  expect(race.state).toBe('podium');
  expect(location.reload).not.toHaveBeenCalled();
  online.returnFromPodium();
  online.updateOnline(performance.now());
  expect(location.reload).toHaveBeenCalledOnce();
});

it('seats a new unready guest at zero while another version waits outside the cup', async () => {
  const { finish, show, results } = await guestCup(1);
  finish();
  show('table', { results, tableDeadline: 20000 });
  const devices = ['guest', 'new', 'updating'].map((id) =>
    ({ id, online: true, seats: 1, page: 1, version: id === 'updating' ? 2 : 1 }));
  sockets.instances[0].triggerMessage({ type: 'room.state', code: 'BCDFGH', hostId: 'guest', epoch: 2, version: 2, devices, isPublic: true, karts: 6 });
  const peer = peers.instances.at(-1);
  peer.openChannels();
  peer.channels.events.triggerMessage(encodeEvent({ type: 'chars', chars: [2], ready: [false] }));
  online.updateOnline(performance.now());
  online.advanceRoomCup();
  const { cup, grid } = race.pending.start;
  expect(grid.filter((e) => !e.bot).map((e) => e.device)).toEqual(['guest', 'new']);
  expect(cup.entrants[1]).toMatchObject({ device: 'host', points: 7 });
  expect(grid[1].bot).toBe(true);
  expect(cup.entrants[2]).toMatchObject({ device: 'new', points: 0 });
  expect(location.reload).not.toHaveBeenCalled();
});

it('relays the table immediately if the successor is still loading on rejoin', async () => {
  const { elect, latest, show, results } = await guestCup(2);
  show('table', { results, tableDeadline: 20000 });
  elect();
  expect(race.pending.online.isHost).toBe(true);
  expect(latest()).toMatchObject({ screen: 'table', results, tableDeadline: 15000 });
});
