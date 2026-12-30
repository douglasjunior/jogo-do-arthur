import { afterAll, beforeAll, beforeEach, expect, it, rs } from '@rstest/core';

const pad = { index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
const choose = rs.fn(), shoulder = rs.fn(), back = rs.fn(), replay = rs.fn();
let controls, context, time;

beforeAll(async () => {
  rs.stubGlobal('navigator', { userAgent: '', languages: ['en'], getGamepads: () => [pad] });
  rs.stubGlobal('localStorage', { getItem: () => null });
  rs.stubGlobal('matchMedia', () => ({ matches: false }));
  rs.stubGlobal('addEventListener', () => {});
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
