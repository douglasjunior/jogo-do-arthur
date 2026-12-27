// The top button switches touch steering between on-screen arrows and tilting the device like a wheel.
// On a desktop, the button just shows or hides the touch controls.
import * as C from '../controls.js';
import { $, isApple } from '../util.js';
import { enableSensor, useTilt } from '../tilt.js';
import { isUsingTouch } from './help.js';
import { showHint } from './fullscreen.js';

const canTilt = isApple || matchMedia('(pointer: coarse)').matches, portrait = matchMedia('(orientation: portrait)');
// Phones only play in landscape. The screen's own size tells them apart from a tablet with a narrow window.
const isPhone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
const ICONS = {
  touch: '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="filled" d="M12 5.500a2.500 2.500 0 0 1 5 0V14l7 1.600q3 .8 2.600 3.900L25.500 26q-.5 3-3.500 3h-6q-2.400 0-3.800-2L6.500 19.500q-1.200-2 .6-3.200 1.700-1 3.200.6L12 18.500z"/><path class="crossed-out" d="M5 5l22 22"/></svg>',
  tilt: '<svg viewBox="2 2 36 28" aria-hidden="true"><g transform="rotate(-18 20 17)"><rect x="8" y="10" width="24" height="14" rx="3"/><path d="M28 16v2"/></g><path d="M4 13q0-6 5-9m0 0-5 .5M9 4l.5 5M36 19q0 6-5 9m0 0 5-.5m-5 .5-.5-5"/></svg>',
};
// Android does not prompt. If a browser such as Brave blocks the sensor by default, players must enable it in settings.
// Browsers do not always report a block, so use the same instructions when readings never arrive.
const UNLOCK = {
  title: navigator.brave ? 'O Brave bloqueou o sensor de virar' : 'O navegador bloqueou o sensor de virar',
  steps: [`Abra o menu ${navigator.brave ? 'do Brave' : '⋮ do navegador'} e toque em Configurações`, 'Toque em Configurações do site', 'Toque em Sensores de movimento e permita', 'Volte ao jogo e toque em Tentar de novo'],
};
const SENSOR_ERRORS = {
  insecureContext: { title: 'Aqui não dá para virar o aparelho', steps: ['Abra o jogo pelo endereço da internet, que começa com https'], noRetry: true },
  denied: isApple ? { title: 'O aparelho não deixou usar o sensor', steps: ['Toque em Tentar de novo e depois em Permitir', 'Se ele não perguntar, feche o navegador e abra o jogo outra vez'] } : UNLOCK,
  unavailable: isApple ? { title: 'Este aparelho não tem o sensor de virar', steps: [], noRetry: true } : UNLOCK,
};

const savedValue = localStorage.getItem('touch');
let mode = canTilt ? (savedValue === 'tilt' ? 'tilt' : 'touch') : savedValue === '1' ? 'touch' : 'none';
let pause = () => {}, requesting = false, errorReason = '', orientationLocked = false;
const tilting = () => mode === 'tilt' && isUsingTouch() && !C.duo.owners;

// Android fullscreen can lock to landscape. Elsewhere, the rotation prompt covers the game and pauses the race.
function lockLandscape() {
  if (isPhone || tilting()) screen.orientation?.lock?.('landscape').then(() => { orientationLocked = true; if (!isPhone && !tilting()) lockLandscape(); }, () => {});
  else if (orientationLocked) { orientationLocked = false; screen.orientation.unlock(); }
}
// Overlays for sensor failures and for rotating the device.
function updateOverlays() {
  const noSensor = tilting() && !!errorReason, rotateDevice = portrait.matches && (isPhone || (tilting() && !errorReason));
  $('tilt').hidden = !rotateDevice;
  $('no-sensor').hidden = !noSensor || rotateDevice;
  $('b-tilt').hidden = isPhone; // Arrows need landscape on a phone too.
  if (noSensor || rotateDevice) pause();
}
function showSensorError() {
  const { title, steps, noRetry } = SENSOR_ERRORS[errorReason];
  $('no-sensor').querySelector('h2').textContent = title;
  $('no-sensor').querySelector('ol').replaceChildren(...steps.map((p) => Object.assign(document.createElement('li'), { textContent: p })));
  $('no-sensor').classList.toggle('single-item', steps.length < 2);
  $('b-retry').hidden = !!noRetry;
  $('screen-hint').hidden = true;
}
// Controller and keyboard players can hide the on-screen controls.
export function showTouch() {
  document.body.classList.toggle('with-touch', mode !== 'none' && isUsingTouch() && !C.duo.owners);
  document.body.classList.toggle('tilt', tilting());
  useTilt(tilting());
  const b = $('b-touch');
  b.innerHTML = ICONS[mode] ?? ICONS.touch;
  b.setAttribute('aria-pressed', mode !== 'none');
  b.setAttribute('aria-label', mode === 'tilt' ? 'Dirigir virando o aparelho' : 'Dirigir com os botões da tela');
  lockLandscape();
  updateOverlays();
}
function setTouchMode(nextMode) {
  mode = nextMode;
  errorReason = '';
  localStorage.setItem('touch', { none: '0', touch: '1' }[mode] ?? mode);
  C.releaseAll();
  showTouch();
}
async function trySensor() {
  if (requesting) return;
  requesting = true;
  const reason = await enableSensor();
  requesting = false;
  errorReason = tilting() ? reason : '';
  if (errorReason) showSensorError();
  updateOverlays();
}
const requestSensor = () => { if (!errorReason && tilting()) trySensor(); };

export function initTouchToggle(onPortrait) {
  pause = onPortrait;
  $('b-touch').onclick = () => {
    if (!canTilt) return setTouchMode(mode === 'none' ? 'touch' : 'none');
    setTouchMode(mode === 'touch' ? 'tilt' : 'touch');
    if (mode === 'tilt') showHint('Segure o aparelho como um volante e vire para os lados.');
  };
  $('b-tilt').onclick = $('b-arrows').onclick = () => setTouchMode('touch');
  // Retry immediately to keep the race. If that fails, reload because the new permission may only apply on a fresh page.
  $('b-retry').onclick = async ({ currentTarget: b }) => {
    b.disabled = true;
    await trySensor();
    if (errorReason) location.reload();
    else b.disabled = false;
  };
  // Players who chose tilt grant permission on their first touch after opening the game.
  document.addEventListener('click', requestSensor);
  portrait.addEventListener('change', updateOverlays);
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, lockLandscape);
  // Only Apple requires a touch to request motion input. Elsewhere the sensor starts when the game opens.
  if (!isApple && !document.hidden) requestSensor();
}
