import { afterAll, beforeAll, expect, it, rs } from '@rstest/core';
import { race } from '../src/race/state.js';
import { createFakeWindow } from './fakes.js';

rs.mock('../src/analytics.js', () => ({ countRace() {} }));
rs.mock('../src/i18n/i18n.js', () => ({ onLanguageChange() {}, number: String, t: (key) => key }));
rs.mock('../src/sound/sound.js', () => ({ startSound() {}, playFrom() {}, sounds: { count() {}, go() {}, turbo() {} } }));
rs.mock('../src/world/particles.js', () => ({ clearPowerParticles() {} }));
rs.mock('../src/kart/kart.js', () => ({ createKart: () => ({ remove() {} }) }));
rs.mock('../src/race/camera.js', () => ({ newCamera() {}, newMirror() {}, resizeViewports() {} }));
rs.mock('../src/ui/menu.js', () => ({ removeShowcases() {} }));
rs.mock('../src/ui/top-bar.js', () => ({ closeTopBar() {} }));
rs.mock('../src/ui/podium.js', () => ({ closePodium() {} }));
rs.mock('../src/ui/results.js', () => ({ closeResults() {} }));
rs.mock('../src/ui/map.js', () => ({ createMinimap() {} }));
rs.mock('../src/ui/name-tag.js', () => ({ removeNameTag() {} }));
rs.mock('../src/ui/arrivals.js', () => ({ loadGrid: rs.fn(), showRaceLoading() {}, hideRaceLoading() {} }));

const keys = createFakeWindow();
let physics, loadGrid;
beforeAll(async () => {
  const classList = { add() {}, remove() {}, toggle() {} };
  const node = () => ({ classList, append() {}, replaceChildren() {}, querySelector: node,
    children: [{}, {}, { setAttribute() {} }, {}] });
  rs.stubGlobal('document', { body: node(), getElementById: node, createElement: node,
    querySelectorAll: () => [], querySelector: () => ({ style: {}, parentElement: node() }) });
  rs.stubGlobal('addEventListener', keys.addEventListener);
  rs.stubGlobal('matchMedia', () => ({ matches: true }));
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('navigator', { userAgent: '', getGamepads: () => [] });
  physics = await import('../src/race/race.js');
  ({ loadGrid } = await import('../src/ui/arrivals.js'));
  race.powers = { reset() {}, prepareReset() {}, beforeMove() {}, step() {}, boxes: [], dodge: (_, target) => target };
  race.effects = { reset() {}, draw() {}, showTouch() {} };
});
afterAll(() => rs.unstubAllGlobals());

it.each([true, false])('drives after green only when the accelerator stayed down during loading (held = %s)', (held) => {
  loadGrid.mockReturnValueOnce(0).mockReturnValueOnce(1);
  physics.prepareRace();
  expect(race.state).toBe('loading');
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
