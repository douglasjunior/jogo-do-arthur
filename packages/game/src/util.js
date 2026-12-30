import { DEFAULT_KARTS, KART_COUNTS } from './race/grid.js';

export const $ = (id) => document.getElementById(id);
export const TURBO_SPEED = 53, ROCKET_SPEED = 64, STEERING_RATE = 2.3;
// Each character has top speed and acceleration ratings from 1 to 5.
export const topSpeed = (hero) => 37 + 0.6 * (hero.speed - 1);
export function poweredTopSpeed(k, turbo, rhythm = 1) {
  if (k.rocket > 0) return ROCKET_SPEED;
  const factor = k.comet > 0 ? 1.3 : k.giant > 0 ? 1.15 : 1;
  const speed = turbo ? TURBO_SPEED : topSpeed(k.hero) * rhythm;
  return Math.min(ROCKET_SPEED, speed * factor);
}
export const launchForce = (hero) => 0.41 + 0.085 * (hero.acceleration - 1);
// Fills the bar of a loading screen. `part` goes from 0 to 1.
export function showLoaded(screen, part) {
  const bar = screen.querySelector('i');
  bar.style.setProperty('--loaded', part);
  bar.textContent = `${Math.round(part * 100)}%`;
}
// Lap count changes on the main menu and is saved on the device.
const LAP_OPTIONS = [3, 6, 9];
const savedLaps = Number(localStorage.getItem('laps'));
export let LAPS = LAP_OPTIONS.includes(savedLaps) ? savedLaps : LAP_OPTIONS[0];
// An online race uses the host's choice without saving it here.
export const setLaps = (n) => { LAPS = n; };
export function changeLaps() {
  LAPS = LAP_OPTIONS[(LAP_OPTIONS.indexOf(LAPS) + 1) % LAP_OPTIONS.length];
  localStorage.setItem('laps', LAPS);
}
const savedKarts = Number(localStorage.getItem('karts'));
export let KARTS = KART_COUNTS.includes(savedKarts) ? savedKarts : DEFAULT_KARTS;
export function changeKarts() {
  KARTS = KART_COUNTS[(KART_COUNTS.indexOf(KARTS) + 1) % KART_COUNTS.length];
  localStorage.setItem('karts', KARTS);
}
// Switch between one player and two-player split screen from the main menu.
export let PLAYERS = 1;
export const setPlayers = (n) => { PLAYERS = n; };
export const WHEEL_HEIGHT = 0.07; // Clearance keeps the wheel above the road and its painted markings.
export const limit = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (rate, dt) => 1 - Math.exp(-rate * dt);
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Moves between the buttons of a window with the stick or the arrow keys, starting from its main button.
export function moveFocus(panel, main, side) {
  const buttons = [...panel.querySelectorAll('button:enabled')].filter((button) => button.getClientRects().length);
  if (!buttons.length) return;
  const active = buttons.indexOf(document.activeElement);
  const from = active < 0 ? buttons.indexOf(main) : active;
  buttons[(from + side + buttons.length) % buttons.length].focus({ focusVisible: true });
}
