import { afterAll, beforeAll, expect, it, rs } from '@rstest/core';
import { CUPS } from '../src/race/cup.js';
import { TRACKS } from '../src/world/tracks.js';
import { race } from '../src/race/state.js';
import { createFakeWindow } from './fakes.js';

rs.mock('../src/analytics.js', () => ({ countRace() {} }));
rs.mock('../src/i18n/i18n.js', () => ({ onLanguageChange() {}, number: String, t: (key) => key }));
rs.mock('../src/sound/sound.js', () => ({ startSound() {}, playFrom() {}, sounds: { lastLap() {}, count() {}, go() {}, turbo() {} } }));
rs.mock('../src/world/scenery.js', () => ({ chosenTrack: () => 2, showTrack: rs.fn(), worldReady: rs.fn(() => true) }));
rs.mock('../src/world/particles.js', () => ({ clearPowerParticles() {} }));
rs.mock('../src/kart/kart.js', () => ({ createKart: () => ({ group: {}, remove() {} }) }));
rs.mock('../src/race/camera.js', () => ({ newCamera() {}, newMirror() {}, resizeViewports() {} }));
rs.mock('../src/ui/menu.js', () => ({ removeShowcases() {} }));
rs.mock('../src/ui/top-bar.js', () => ({ closeTopBar() {} }));
rs.mock('../src/ui/podium.js', () => ({ closePodium() {}, openPodium: rs.fn() }));
rs.mock('../src/ui/results.js', () => ({ closeResults() {}, openResults: rs.fn(), openTable: rs.fn(), tableOpen: rs.fn() }));
rs.mock('../src/ui/map.js', () => ({ createMinimap() {} }));
rs.mock('../src/ui/name-tag.js', () => ({ removeNameTag() {} }));
rs.mock('../src/ui/arrivals.js', () => ({ loadGrid: rs.fn(), showRaceLoading: rs.fn(), hideRaceLoading() {} }));

const keys = createFakeWindow();
let physics, loadGrid, showRaceLoading, worldReady;
beforeAll(async () => {
  const classList = { add() {}, group: {}, remove() {}, toggle() {} };
  const node = () => ({ classList, dataset: {}, lastElementChild: {}, setAttribute() {}, append() {}, replaceChildren() {}, querySelector: node,
    children: [{}, {}, { setAttribute() {} }, {}] });
  rs.stubGlobal('document', { body: node(), getElementById: node, createElement: node,
    querySelectorAll: () => [], querySelector: () => ({ style: {}, parentElement: node() }) });
  rs.stubGlobal('addEventListener', keys.addEventListener);
  rs.stubGlobal('matchMedia', () => ({ matches: true }));
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('navigator', { userAgent: '', getGamepads: () => [] });
  physics = await import('../src/race/race.js');
  ({ loadGrid, showRaceLoading } = await import('../src/ui/arrivals.js'));
  ({ worldReady } = await import('../src/world/scenery.js'));
  race.powers = { reset() {}, prepareReset() {}, beforeMove() {}, step() {}, boxes: [], dodge: (_, target) => target };
  race.effects = { reset() {}, draw() {}, showTouch() {} };
});
afterAll(() => rs.unstubAllGlobals());

it.each([true, false])('drives after green only when the accelerator stayed down during loading (held = %s)', (held) => {
  worldReady.mockReturnValueOnce(false).mockReturnValueOnce(true);
  loadGrid.mockReturnValueOnce(0.5).mockReturnValueOnce(1);
  physics.prepareRace();
  expect(race.state).toBe('loading');
  expect(worldReady).toHaveBeenLastCalledWith(2);
  expect(showRaceLoading).toHaveBeenLastCalledWith(0.25);
  keys.dispatch('keydown', { code: 'ArrowUp', preventDefault() {} });
  if (!held) keys.dispatch('keyup', { code: 'ArrowUp' });
  physics.startWhenReady();
  expect(race.state).toBe('countdown');
  const [player] = race.locals, start = player.s;
  for (let i = 0; i < 180; i++) physics.step(1 / 60);
  expect(player.s).toBe(start);
  for (let i = 0; i < 50; i++) physics.step(1 / 60);
  expect(race.state).toBe('racing');
  expect(player.gotLaunchBoost).toBe(false);
  if (held) expect(player.s).toBeGreaterThan(start);
  else expect(player.s).toBe(start);
  keys.dispatch('keyup', { code: 'ArrowUp' });
});

it('loads the next world at the table, switches on continue and awards the cup podium only once', async () => {
  const { showTrack } = await import('../src/world/scenery.js');
  const { tableOpen, openTable } = await import('../src/ui/results.js');
  const { openPodium } = await import('../src/ui/podium.js');
  const index = (id) => TRACKS.findIndex((track) => track.id === id);
  loadGrid.mockReturnValue(1);
  showTrack.mockClear();
  physics.prepareRace({ id: 'arthur', tracks: CUPS.arthur });
  const grid = race.karts.map((k) => k.hero);
  for (const [i, id] of CUPS.arthur.entries()) {
    expect(race.state).toBe('countdown');
    expect(showTrack).toHaveBeenLastCalledWith(index(id));
    expect(race.karts.map((k) => k.hero)).toEqual(grid);
    worldReady.mockClear();
    showTrack.mockClear();
    race.state = 'finished';
    race.standings = [...race.karts];
    if (i === 3) race.standings.reverse();
    race.resultsDelay = 0;
    physics.step(1 / 60);
    expect(worldReady).not.toHaveBeenCalled();
    tableOpen.mockReturnValue(false);
    worldReady.mockReturnValue(false);
    physics.advanceResults();
    expect(openTable).toHaveBeenCalledTimes(i + 1);
    expect(showTrack).not.toHaveBeenCalled();
    expect(openPodium).not.toHaveBeenCalled();
    tableOpen.mockReturnValue(true);
    const next = CUPS.arthur[i + 1];
    if (next) {
      expect(worldReady).toHaveBeenCalledExactlyOnceWith(index(next));
      physics.advanceResults();
      expect(race.state).toBe('loading');
      expect(showTrack).not.toHaveBeenCalled();
      worldReady.mockReturnValue(true);
      physics.startWhenReady();
    } else {
      expect(worldReady).not.toHaveBeenCalled();
      physics.advanceResults();
    }
  }
  const finalOrder = [0, 1, 2, 3, 5, 4].map((id) => race.karts[id]);
  expect(openPodium).toHaveBeenCalledExactlyOnceWith(finalOrder, [5]);
  expect(race.state).toBe('podium');
  worldReady.mockReturnValue(true);
  physics.prepareRace(race.cup);
  expect(race.karts.map((k) => k.hero)).toEqual(grid);
  expect(race.cup.entrants.every((k) => k.points === 0)).toBe(true);
  expect(showTrack).toHaveBeenLastCalledWith(index('candy'));
});

it('shows the final lap for two seconds of driving and skips a one-lap race', async () => {
  const { LENGTH } = await import('../src/world/track.js');
  const { setLaps, LAPS } = await import('../src/util.js');
  try {
    for (const laps of [3, 1]) {
      setLaps(laps);
      physics.startRace([{ id: 0, character: 0, seat: 0, driver: 'local' }]);
      race.state = 'racing';
      const [player] = race.locals;
      player.s = (laps - 1) * LENGTH + 1;
      physics.step(1 / 60);
      const label = player.notice.lastElementChild;
      if (laps === 1) {
        expect(player.notice.dataset.message).toBe('');
        continue;
      }
      expect(label.textContent).toBe('race.lastLap');
      physics.pause();
      physics.step(3);
      physics.pause();
      for (let i = 0; i < 119; i++) physics.step(1 / 60);
      expect(label.textContent).toBe('race.lastLap');
      physics.step(0.04);
      expect(label.textContent).toBe('');
    }
  } finally {
    setLaps(LAPS);
  }
});

it('discards a cancelled grid even if the world and heroes later arrive', () => {
  worldReady.mockReturnValueOnce(false);
  loadGrid.mockReturnValue(1);
  physics.prepareRace();
  expect(race.state).toBe('loading');
  expect(physics.dropWaitingGrid()).toBe(true);
  physics.startWhenReady();
  expect(race.state).toBe('loading');
  expect(physics.dropWaitingGrid()).toBe(false);
});

it.each([false, true])('keeps only the accelerator on resume (online = %s)', async (online) => {
  const { input } = await import('../src/controls.js');
  Object.assign(race, { state: 'racing', online: online ? { paused: false, pause(on) { this.paused = on; } } : null });
  const press = (code) => keys.dispatch('keydown', { code, preventDefault() {} });
  press('ArrowUp');
  physics.pause();
  press('KeyW');
  press('ArrowDown');
  press('ArrowLeft');
  press('Space');
  keys.dispatch('keyup', { code: 'ArrowUp' });
  physics.pause();
  expect(input(0)).toEqual({ throttle: true, side: 0, brake: false, power: false, aim: 0 });
  physics.pause();
  keys.dispatch('keyup', { code: 'KeyW' });
  physics.pause();
  expect(input(0).throttle).toBe(false);
  race.online = null;
});
