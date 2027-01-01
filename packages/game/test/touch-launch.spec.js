import { afterAll, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';

const listeners = {};
let controls, beneath;
const pressed = new Set();
const button = (action) => ({
  dataset: { action }, closest: () => button(action),
  classList: { toggle: (_, on) => on ? pressed.add(action) : pressed.delete(action) },
});

beforeAll(async () => {
  const element = (id) => ({
    addEventListener: (type, listener) => { listeners[`${id} ${type}`] = listener; },
    setPointerCapture() {}, querySelectorAll: () => [], querySelector: () => ({ style: {} }), style: {},
  });
  rs.stubGlobal('navigator', { userAgent: '', languages: ['en'], getGamepads: () => [] });
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('matchMedia', () => ({ matches: false }));
  rs.stubGlobal('addEventListener', () => {});
  rs.stubGlobal('document', {
    getElementById: element, elementFromPoint: () => beneath && button(beneath),
    querySelector: () => ({ style: {}, parentElement: { classList: { toggle() {} } } }),
    querySelectorAll: () => ['accelerate', 'brake', 'power'].map(button),
  });
  controls = await import('../src/controls.js');
  controls.enableTouch();
  controls.enableMouse(element('screen'));
});
beforeEach(() => finger('up'));
afterAll(() => rs.unstubAllGlobals());

// Moves the only finger and returns what the kart was told to launch, as in one physics step.
function finger(type, action) {
  beneath = action;
  listeners[`touch pointer${type}`]({ pointerId: 1, target: button(action), preventDefault() {} });
  const { power, aim } = controls.input(0);
  controls.endFrame();
  return power && (aim || 'default');
}

it('launches a single item while a finger wobbles between the launch buttons', () => {
  expect(finger('down', 'power')).toBe('default');
  for (const action of ['backward', 'power', undefined, 'backward', undefined, 'power']) expect(finger('move', action)).toBe(false);
  finger('up');
  expect(finger('down', 'backward')).toBe(-1);
});

it('launches again when the finger comes back from a pedal, which stays pressed', () => {
  expect(finger('down', 'accelerate')).toBe(false);
  expect(finger('move', 'power')).toBe('default');
  expect(controls.input(0).throttle).toBe(true);
  expect(finger('move', 'accelerate')).toBe(false);
  expect(finger('move', 'power')).toBe('default');
});

it('keeps the pedal lit through a pause and accepts release while the controls are hidden', () => {
  finger('down', 'accelerate');
  finger('move', 'power');
  controls.keepHeldAccelerators();
  expect(controls.input(0)).toMatchObject({ throttle: true, power: false });
  expect([...pressed]).toEqual(['accelerate']);
  finger('move', undefined);
  finger('up');
  expect(controls.input(0).throttle).toBe(false);
  expect([...pressed]).toEqual([]);
  controls.keepHeldAccelerators();
  expect(controls.input(0).throttle).toBe(false);
});

it('drops a held touch brake and clears the pedal when all inputs are released', () => {
  finger('down', 'brake');
  controls.keepHeldAccelerators();
  expect(controls.input(0).brake).toBe(false);
  finger('up');
  finger('down', 'accelerate');
  controls.releaseAll();
  expect(controls.input(0).throttle).toBe(false);
  expect([...pressed]).toEqual([]);
});

it('keeps the held mouse accelerator with neutral steering until release or movement', () => {
  rs.stubGlobal('innerWidth', 800);
  listeners['screen pointerdown']({ pointerType: 'mouse', button: 0, clientX: 700, pointerId: 1 });
  controls.keepHeldAccelerators();
  expect(controls.input(0)).toMatchObject({ throttle: true, side: 0 });
  listeners['screen pointermove']({ clientX: 100 });
  expect(controls.input(0).side).toBe(-1);
  listeners['screen pointerup']();
  controls.keepHeldAccelerators();
  expect(controls.input(0).throttle).toBe(false);
});
