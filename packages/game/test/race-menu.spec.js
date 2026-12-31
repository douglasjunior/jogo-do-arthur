import { afterAll, afterEach, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';
import { createFakePeerConnectionClass, createFakeWebSocketClass, createFakeWindow } from './fakes.js';
import { encodeEvent } from '../src/net/race-events.js';
import { race } from '../src/race/state.js';
import { HEROES } from '../src/heroes.js';
import { initialPowers } from './power-fixture.js';

rs.mock('../src/version.js', () => ({ GAME_VERSION: 1 }));
rs.mock('../src/i18n/i18n.js', () => ({ onLanguageChange() {}, t: (key) => key }));
rs.mock('../src/controls.js', () => ({ duo: {}, solo: {}, needsController: () => false, input: () => ({ side: 0, rhythm: 1 }) }));
rs.mock('../src/draw/screen.js', () => ({ viewLayer() {} }));
rs.mock('../src/sound/sound.js', () => ({ startSound() {}, sounds: { chosen: rs.fn(), hero() {}, finished() {} } }));
rs.mock('../src/world/particles.js', () => ({ clearPowerParticles() {}, release() {} }));
rs.mock('../src/race/animation.js', () => ({ celebrate: (kart, time) => kart.celebrate(time) }));
rs.mock('../src/race/camera.js', () => ({}));
rs.mock('../src/ui/portrait.js', () => ({ createPortrait: () => document.createElement('i'), buildPortrait() {}, hasPortrait: () => false }));
rs.mock('../src/ui/player-list.js', () => ({ renderPlayerList() {} }));
rs.mock('../src/ui/podium.js', () => ({ closePodium() {} }));
rs.mock('../src/ui/name-tag.js', () => ({ removeNameTag() {} }));
rs.mock('../src/ui/top-bar.js', () => ({}));
rs.mock('../src/ui/map.js', () => ({ drawTrackOutline: (parent) => parent }));
rs.mock('../src/ui/help.js', () => ({ helpOpen: () => false, isUsingController: () => false }));
rs.mock('../src/ui/duo.js', () => ({ duoOpen: () => false }));
rs.mock('../src/ui/fullscreen.js', () => ({ showHint() {}, hideHint() {} }));
rs.mock('../src/world/scenery.js', () => ({ chosenTrack: rs.fn(() => 0), showTrack() {}, worldReady: rs.fn(() => true) }));
rs.mock('../src/kart/kart.js', () => ({
  createKart: () => ({ remove() {}, celebrate: rs.fn() }),
  heroIsHere: rs.fn(() => true), loadHero: rs.fn(),
}));

function element() {
  const classes = new Set();
  return {
    hidden: true, children: [], dataset: {}, style: { setProperty() {} },
    classList: { toggle: (c, on) => on ? classes.add(c) : classes.delete(c), contains: (c) => classes.has(c), add() {}, remove() {} },
    append(...items) { this.children.push(...items); this.lastChild = items.at(-1); },
    querySelector: element, getAttribute() {}, insertAdjacentHTML() {}, scrollTo() {}, replaceChildren(...items) { this.children = items; },
    addEventListener() {}, blur() {}, setAttribute() {}, removeAttribute() {},
  };
}
const nodes = new Map();
function get(id) {
  if (!nodes.has(id)) nodes.set(id, element());
  return nodes.get(id);
}
let online, menu, tracks, scenery, kart, physics, road, sounds, sockets, peers, arrivals;
beforeAll(async () => {
  rs.stubGlobal('document', { body: element(), getElementById: get, createElement: element });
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
  road = await import('../src/world/track.js');
  ({ sounds } = await import('../src/sound/sound.js'));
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

it('shows the remaining host time and celebrates once when a guest is confirmed automatically', async () => {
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

it('consumes a queued start once when the guest track restores itself', () => {
  const start = rs.fn(), previous = road.current;
  tracks.initTrackPicker(start);
  scenery.chosenTrack.mockReturnValue(1);
  scenery.worldReady.mockReturnValue(false);
  tracks.openTracks();
  expect(tracks.confirmTrack(3)).toBe(false);
  road.useTrack(1);
  scenery.worldReady.mockReturnValue(true);
  tracks.updateTrackSelection();
  tracks.updateTrackSelection();
  expect(start).toHaveBeenCalledExactlyOnceWith(3);
  expect(get('tracks-loading').classList.contains('show')).toBe(false);
  road.useTrack(previous);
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

it('keeps the mode buttons hidden in a room', async () => {
  const choose = await roomWithGuest();
  choose(true);
  online.updateOnline(0);
  expect(get('track-modes').hidden).toBe(true);
  tracks.changeMode('cup');
  expect(tracks.selectedCup()).toBeNull();
});
