import { afterAll, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';

const listeners = {};
let controls, beneath;
const button = (action) => ({ dataset: { action }, closest: () => button(action) });

beforeAll(async () => {
  const element = (id) => ({
    addEventListener: (type, listener) => { listeners[`${id} ${type}`] = listener; },
    setPointerCapture() {}, querySelectorAll: () => [], querySelector: () => ({ style: {} }), style: {},
  });
  rs.stubGlobal('navigator', { userAgent: '', languages: ['en'], getGamepads: () => [] });
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('matchMedia', () => ({ matches: false }));
  rs.stubGlobal('addEventListener', () => {});
  rs.stubGlobal('document', { getElementById: element, elementFromPoint: () => beneath && button(beneath) });
  controls = await import('../src/controls.js');
  controls.enableTouch();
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
