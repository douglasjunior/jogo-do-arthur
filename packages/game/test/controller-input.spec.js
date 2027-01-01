import { afterAll, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';

const pad = { index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
const choose = rs.fn(), shoulder = rs.fn(), back = rs.fn(), replay = rs.fn();
const listeners = {};
let controls, context, time;

beforeAll(async () => {
  rs.stubGlobal('navigator', { userAgent: '', languages: ['en'], getGamepads: () => [pad] });
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('matchMedia', () => ({ matches: false }));
  rs.stubGlobal('addEventListener', (name, fn) => { listeners[name] = fn; });
  rs.stubGlobal('document', { querySelectorAll: () => [], querySelector: () => ({ style: {}, parentElement: { classList: { toggle() {} } } }) });
  rs.stubGlobal('performance', { now: () => time });
  controls = await import('../src/controls.js');
  Object.assign(controls.events, { choose, shoulder, back, replay, directionContext: () => context });
});

beforeEach(() => {
  context = 'menu';
  time = 0;
  pad.axes = [0, 0];
  pad.buttons.forEach((button) => { button.pressed = false; });
  controls.pollControllers(true);
  rs.clearAllMocks();
});

afterAll(() => rs.unstubAllGlobals());

const down = (code) => listeners.keydown({ code, preventDefault() {} });

it.each(['KeyW', 'ArrowUp'])('keeps %s held across loading but clears other commands', (code) => {
  down(code);
  down('Space');
  down('KeyS');
  down('KeyD');
  controls.keepHeldAccelerators();
  expect(controls.input(0)).toEqual({ throttle: true, side: 0, brake: false, power: false, aim: 0 });
  listeners.keyup({ code });
  expect(controls.input(0).throttle).toBe(false);
});

it('never restores an accelerator released during loading or on blur', () => {
  down('KeyW');
  listeners.keyup({ code: 'KeyW' });
  controls.keepHeldAccelerators();
  expect(controls.input(0).throttle).toBe(false);
  down('ArrowUp');
  listeners.blur();
  controls.keepHeldAccelerators();
  expect(controls.input(0).throttle).toBe(false);
});

it('needs a fresh push after a window opens over held steering', () => {
  context = null;
  pad.axes[0] = 0.5;
  controls.pollControllers(false);
  context = 'pause';
  pad.axes[0] = 1;
  time = 1000;
  controls.pollControllers(false);
  expect(choose).not.toHaveBeenCalled();

  pad.axes[0] = 0;
  controls.pollControllers(false);
  pad.axes[1] = 1;
  controls.pollControllers(false);
  expect(choose).toHaveBeenCalledExactlyOnceWith('down', 0);
});

it('uses shoulders as shortcuts, B as back and X as the podium action', () => {
  pad.buttons[4].pressed = true;
  controls.pollControllers(true);
  pad.buttons[5].pressed = true;
  controls.pollControllers(true);
  pad.buttons[1].pressed = true;
  controls.pollControllers(true);
  pad.buttons[2].pressed = true;
  controls.pollControllers(true);
  expect(shoulder.mock.calls).toEqual([['left'], ['right']]);
  expect(back).toHaveBeenCalledOnce();
  expect(replay).toHaveBeenCalledExactlyOnceWith('controller');
  expect(choose).not.toHaveBeenCalled();
});

it('repeats room-code directions after 120 ms', () => {
  controls.events.fastRepeat = () => true;
  pad.buttons[12].pressed = true;
  controls.pollControllers(true);
  time = 119;
  controls.pollControllers(true);
  expect(choose).toHaveBeenCalledTimes(1);
  time = 120;
  controls.pollControllers(true);
  expect(choose.mock.calls).toEqual([['up', 0], ['up', 0]]);
});

it('keeps reading a controller held through the start or a resume', () => {
  pad.buttons[0].pressed = true;
  pad.axes[0] = -1;
  controls.pollControllers(false);
  controls.keepHeldAccelerators();
  expect(controls.input(0)).toMatchObject({ throttle: true, side: -1 });
});
