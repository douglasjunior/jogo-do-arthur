// Combines keyboard, mouse, gamepad, touch, and tilt into one input per player.
//   { side: -1..1, throttle, brake, power, aim }
// Aim is 1 to launch forward, -1 backward, or 0 for the power's default direction.
import { t } from './i18n/i18n.js';
import { tiltSteering } from './tilt.js';

const keys = new Set(), pressedThisFrame = new Set();
const mouse = { active: false, x: 0 };
const touches = new Map(); // Maps each finger ID to an action.
const newTouches = new Set();
const over = new Map(), launched = new Set();
const thumb = { finger: null, side: 0 }; // The on-screen stick.
const previousButtons = new Map(), previousSticks = new Map();
// Tracks whether someone used the keyboard or a controller.
export const events = { confirm: () => {}, pause: () => {}, used: () => {}, moved: () => {}, choose: () => {}, back: () => {}, shoulder: () => {}, directionContext: () => null, fastRepeat: () => false, replay: () => {}, help: () => {}, disconnected: () => {} };

// In duo, owners identifies each player's device as 'keyboard' or a controller number. In solo it is null.
export const duo = { owners: null };
export const lastInput = { at: 0 }; // Most recent input from each controller.
// In solo, the controller that starts the race stays assigned until the main menu.
// Keyboard and touch players can also pick up a controller. The first button press claims it.
export const solo = { controller: null };
const counts = (g) => !!duo.owners || solo.controller === null || g.index === solo.controller;
// The browser cannot detect a keyboard directly. A mouse or an earlier keypress counts as evidence.
let keyboardDetected = matchMedia('(hover: hover) and (pointer: fine)').matches;

const DRIVING_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash', 'ControlRight'];
addEventListener('keydown', (e) => {
  if (DRIVING_KEYS.includes(e.code)) e.preventDefault();
  if (e.repeat || e.metaKey) return;
  keyboardDetected = true;
  events.moved('keyboard');
  if (!e.altKey) events.used('keyboard');
  keys.add(e.code);
  pressedThisFrame.add(e.code);
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') events.confirm('keyboard', 'keyboard');
  if (e.code === 'Escape') events.pause();
  if (e.code === 'KeyR') events.replay();
  if (e.code === 'ArrowUp') events.choose('up', 'keyboard');
  if (e.code === 'ArrowDown') events.choose('down', 'keyboard');
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') events.choose('left', 'keyboard');
  if (e.code === 'ArrowRight' || e.code === 'KeyD') events.choose('right', 'keyboard');
});
addEventListener('keyup', (e) => keys.delete(e.code));

// A held accelerator has no new press when the countdown starts or the player resumes.
export function keepHeldAccelerators() {
  for (const code of keys) if (!KEYS.throttleKey.includes(code)) keys.delete(code);
  pressedThisFrame.clear();
  mouse.x = 0;
  for (const [finger, action] of touches) if (action !== 'accelerate') touches.delete(finger);
  clearTouchCommands();
}

export function releaseAll() {
  keys.clear();
  pressedThisFrame.clear();
  mouse.active = false;
  releaseTouches();
}
export function releaseTouches() {
  touches.clear();
  clearTouchCommands();
}
function clearTouchCommands() {
  newTouches.clear();
  over.clear();
  for (const finger of launched) if (!touches.has(finger)) launched.delete(finger);
  releaseStick();
  paintTouch();
}
addEventListener('blur', releaseAll);

export function enableMouse(screen) {
  const move = (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; };
  screen.addEventListener('mousedown', (e) => { if (e.button === 2) pressedThisFrame.add('RightMouse'); });
  // Scroll up to launch forward and down to launch backward. A continuous scroll only counts once.
  let lastScrollTime = 0;
  screen.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.timeStamp - lastScrollTime > 250 && e.deltaY && !e.ctrlKey)
      pressedThisFrame.add((e.deltaY < 0) !== !!e.webkitDirectionInvertedFromDevice ? 'WheelForward' : 'WheelBackward');
    lastScrollTime = e.timeStamp;
  }, { passive: false });
  screen.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    mouse.active = true; move(e); screen.setPointerCapture(e.pointerId);
  });
  screen.addEventListener('pointermove', (e) => { if (mouse.active) move(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) screen.addEventListener(t, () => { mouse.active = false; });
}

// The ball reaches the edge of the circle at STICK_REACH of its radius. The curve makes small turns finer than large ones.
const STICK_REACH = 0.62, STICK_DEAD_ZONE = 0.08, STICK_CURVE = 1.4;
function placeStick(x, y) {
  const ball = document.querySelector('#stick i');
  ball.style.transform = x || y ? `translate(${x}px, ${y}px)` : '';
  ball.parentElement.classList.toggle('held', thumb.finger !== null);
}
function moveStick(e) {
  const box = document.getElementById('stick').getBoundingClientRect(), reach = (box.width / 2) * STICK_REACH;
  const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
  const shrink = Math.min(1, reach / Math.hypot(x, y));
  // Steering ignores the height of the thumb, so a full turn does not need a perfectly level drag.
  const pull = Math.min(1, Math.abs(x) / reach);
  thumb.side = Math.sign(x) * (Math.max(0, pull - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE)) ** STICK_CURVE;
  placeStick(x * shrink, y * shrink);
}
function releaseStick() {
  thumb.finger = null;
  thumb.side = 0;
  placeStick(0, 0);
}
function enableStick() {
  const stick = document.getElementById('stick');
  stick.addEventListener('pointerdown', (e) => {
    if (thumb.finger !== null) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    thumb.finger = e.pointerId;
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === thumb.finger) moveStick(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stick.addEventListener(t, (e) => { if (e.pointerId === thumb.finger) releaseStick(); });
}

const LAUNCH_ACTIONS = ['power', 'forward', 'backward'];
function paintTouch() {
  const held = [...touches.values(), ...over.values()];
  document.querySelectorAll('#touch [data-action]').forEach((b) => b.classList.toggle('pressed', held.includes(b.dataset.action)));
}
export function enableTouch() {
  enableStick();
  const area = document.getElementById('touch');
  const actionAtPointer = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-action]')?.dataset.action;
  const updateTouchInput = (e, action) => {
    if (over.get(e.pointerId) === action) return;
    over.set(e.pointerId, action);
    if (action) {
      const launches = LAUNCH_ACTIONS.includes(action);
      // The launch buttons are side by side, and a finger that wobbles between them must launch a single item.
      if (!launches || !launched.has(e.pointerId)) newTouches.add(action);
      if (launches) launched.add(e.pointerId);
      else launched.delete(e.pointerId);
      // Sliding from the pedals onto the power button fires without letting go of the pedal.
      if (!launches || !touches.has(e.pointerId)) touches.set(e.pointerId, action);
    }
    paintTouch();
  };
  area.addEventListener('pointerdown', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    e.preventDefault();
    // The whole touch area captures the pointer because the power button disappears after use.
    area.setPointerCapture(e.pointerId);
    updateTouchInput(e, action);
  });
  area.addEventListener('pointermove', (e) => { if (touches.has(e.pointerId)) updateTouchInput(e, actionAtPointer(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    area.addEventListener(t, (e) => { touches.delete(e.pointerId); over.delete(e.pointerId); launched.delete(e.pointerId); paintTouch(); });
}

// The browser reveals all controllers after the first button press.
export let controllerDetected = false;
function connectedControllers() {
  const list = [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected);
  if (list.length) controllerDetected = true;
  return list;
}
export const hasController = () => connectedControllers().length > 0;
export const devices = () => [
  ...connectedControllers().map((g, i) => ({ id: g.index, kind: 'controller', name: t('controls.controller', { controller: i + 1 }) })),
  ...(keyboardDetected ? [{ id: 'keyboard', kind: 'keyboard', name: t('controls.keyboard') }] : []),
];
// Returns the player without a controller or -1. A button press lets an unassigned controller take over.
export function playerWithoutController() {
  const { owners } = duo, controls = connectedControllers();
  if (!owners) return -1;
  const j = owners.findIndex((id) => id !== 'keyboard' && !controls.some((g) => g.index === id));
  if (j < 0) return -1;
  const available = controls.find((g) => !owners.includes(g.index) && g.buttons.some((b) => b.pressed));
  if (!available) return j;
  owners[j] = available.index;
  return playerWithoutController();
}
export const needsController = (j) => !!duo.owners && duo.owners[j] !== 'keyboard' && !connectedControllers().some((g) => g.index === duo.owners[j]);
// Assigns free controllers to players who need them. Returns false when there are too few.
export function splitControls() {
  const { owners } = duo;
  for (const j of [0, 1]) {
    if (!needsController(j)) continue;
    const available = connectedControllers().find((g) => !owners.includes(g.index));
    if (!available) return false;
    owners[j] = available.index;
  }
  return true;
}
export const keyDown = (inputCode) => keys.has(inputCode);
const stick = (g) => Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > 0.4;
// Numbers of buttons held on any controller. 'axis' represents the left stick.
export function heldButtons() {
  const r = new Set();
  for (const g of connectedControllers().filter(counts)) {
    g.buttons.forEach((b, i) => { if (b.pressed) r.add(String(i)); });
    if (stick(g)) r.add('axis');
  }
  return r;
}

const menuRepeat = new Map();
addEventListener('gamepaddisconnected', ({ gamepad }) => {
  previousButtons.delete(gamepad.index);
  previousSticks.delete(gamepad.index);
  menuRepeat.delete(gamepad.index);
});

function readMenuInput(g, hasAction) {
  const b = (i) => g.buttons[i]?.pressed, [x = 0, y = 0] = g.axes;
  const side = Number(!!b(15)) - Number(!!b(14));
  const height = Number(!!b(13)) - Number(!!b(12));
  const horizontal = side || height ? side : x;
  const vertical = side || height ? height : y;
  const direction = Math.abs(horizontal) >= Math.abs(vertical)
    ? (horizontal < -0.6 ? 'left' : horizontal > 0.6 ? 'right' : null)
    : (vertical < -0.6 ? 'up' : vertical > 0.6 ? 'down' : null);
  if (!direction && !stick(g)) { menuRepeat.delete(g.index); return; }

  const before = menuRepeat.get(g.index), context = events.directionContext();
  const repeated = before?.direction === direction;
  // Steering held while a window opens must return to neutral before it can choose anything.
  const blocked = before?.blocked || (!!before && before.context !== context);
  const now = performance.now();
  if (blocked || !direction || !context) {
    menuRepeat.set(g.index, { direction, context, blocked, next: 0 });
    return;
  }
  if (repeated && now < before.next) return;
  const delay = events.fastRepeat(direction) ? 120 : repeated ? 350 : 600;
  menuRepeat.set(g.index, { direction, context, blocked: false, next: now + delay });
  if (!hasAction) events.choose(direction, g.index);
}

// Reads controllers once per frame. Any controller can navigate the menu.
let newPresses = new Map();
export function pollControllers(inMenu) {
  newPresses = new Map();
  const controls = connectedControllers();
  if (solo.controller !== null && !controls.some((g) => g.index === solo.controller)) {
    solo.controller = null;
    events.disconnected();
  }
  for (const g of controls) {
    const before = previousButtons.get(g.index) ?? [];
    const pressedButtons = g.buttons.map((b) => b.pressed);
    newPresses.set(g.index, pressedButtons.map((b, i) => b && !before[i]));
    previousButtons.set(g.index, pressedButtons);
    if (!duo.owners && !inMenu && solo.controller === null && newPresses.get(g.index).includes(true)) solo.controller = g.index;
    if (!counts(g)) continue;
    const pushed = stick(g), wasPushed = previousSticks.get(g.index);
    previousSticks.set(g.index, pushed);
    const justPressed = newPresses.get(g.index);
    if (pressedButtons.includes(true) || pushed) {
      lastInput.at = performance.now();
      if (justPressed.includes(true) || (pushed && !wasPushed)) events.used('controller');
      events.moved(g.index);
    }
    const action = [0, 1, 2, 4, 5, 8, 9].some((i) => justPressed[i]);
    readMenuInput(g, action);
    if (justPressed[9]) events.pause('controller', g.index);
    else if (justPressed[0]) events.confirm('controller', g.index);
    else if (justPressed[1]) events.back();
    else if (justPressed[2]) events.replay('controller');
    else if (justPressed[8]) events.help();
    else if (justPressed[4] || justPressed[5]) events.shoulder(justPressed[4] ? 'left' : 'right');
  }
}
export function endFrame() {
  pressedThisFrame.clear(); newTouches.clear();
  for (const presses of newPresses.values()) for (const i of [2, 3, 4, 5, 12, 13]) presses[i] = false;
}

const KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], throttleKey: ['KeyW', 'ArrowUp'], brakeKey: ['KeyS', 'ArrowDown'],
  power: ['KeyE', 'Space', 'Enter', 'ShiftRight', 'Slash', 'ControlRight'], forward: ['KeyR', 'KeyL'], backward: ['KeyF', 'Period'],
};

// The controller that a player is using, if any.
export const controllerOf = (slot) => connectedControllers().find((g) => g.index === (duo.owners ? duo.owners[slot] : solo.controller));

// Solo accepts keyboard, mouse, touch, and the controller that started the race. Each duo player uses their assigned device.
export function input(slot) {
  const owner = duo.owners?.[slot], r = { side: 0, throttle: false, brake: false, power: false, aim: 0 };
  if (!duo.owners || owner === 'keyboard') {
    const hasInput = (action, collection = keys) => KEYS[action].some((k) => collection.has(k));
    r.side = hasInput('right') - hasInput('left');
    r.throttle = hasInput('throttleKey');
    r.brake = hasInput('brakeKey');
    r.power = hasInput('power', pressedThisFrame) || pressedThisFrame.has('RightMouse');
    r.aim = (hasInput('forward', pressedThisFrame) || pressedThisFrame.has('WheelForward')) - (hasInput('backward', pressedThisFrame) || pressedThisFrame.has('WheelBackward'));
    if (mouse.active) { r.throttle = true; r.side += mouse.x * 1.8; }
  }
  if (!duo.owners) {
    const t = [...touches.values()];
    r.side += thumb.side + tiltSteering();
    r.brake ||= t.includes('brake');
    r.throttle ||= t.includes('accelerate');
    r.power ||= newTouches.has('power');
    r.aim ||= newTouches.has('forward') - newTouches.has('backward');
  }
  const g = controllerOf(slot);
  if (g) {
    const b = (i) => g.buttons[i]?.pressed, n = newPresses.get(g.index) ?? [], x = g.axes[0] ?? 0;
    if (Math.abs(x) > 0.18) r.side += x;
    r.side += (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    r.throttle ||= b(0) || b(7);
    r.brake ||= b(1) || b(6);
    r.power ||= n[2] || n[3] || n[4] || n[5];
    // The directional pad launches immediately and also sets the aim for the power button while held.
    if (n[12] || n[13] || r.power) r.aim ||= (b(12) ? 1 : 0) - (b(13) ? 1 : 0);
  }
  r.side = Math.max(-1, Math.min(1, r.side));
  r.power ||= r.aim !== 0;
  return r;
}
