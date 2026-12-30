// The help button follows the active input method, whether touch, controller, or keyboard.
// While help is open, the diagram lights up the controls being pressed.
import { onLanguageChange, t } from '../i18n/i18n.js';
import * as C from '../controls.js';
import { $ } from '../util.js';

export const ICONS = {
  controller: '<svg viewBox="0 0 48 32" aria-hidden="true"><path fill="currentColor" d="M14 2q4 2 10 2t10-2q6 0 8 7l4 15q1 7-4 7-4 0-7-6-1-2-4-2H17q-3 0-4 2-3 6-7 6-5 0-4-7L6 9q2-7 8-7z"/><path stroke="#fffaf0" stroke-width="3" stroke-linecap="round" d="M11 13h8m-4-4v8"/><g fill="#fffaf0"><circle cx="33" cy="9" r="2.1"/><circle cx="33" cy="17" r="2.1"/><circle cx="29" cy="13" r="2.1"/><circle cx="37" cy="13" r="2.1"/></g></svg>',
  keyboard: '<svg viewBox="0 0 48 32" aria-hidden="true"><rect x="1" y="3" width="46" height="26" rx="5" fill="currentColor"/><path stroke="#fffaf0" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 7.4" d="M9 10h32M9 17h32"/><path stroke="#fffaf0" stroke-width="4" stroke-linecap="round" d="M16 24h16"/></svg>',
};

// ---------- Controller diagram ----------
// Each row gives [action, label, buttons to light, box x, box y, line to button].
const LABELS = [
  ['brake', 'controls.brake', '6', 4, 34, 'M140 54 232 78'],
  ['power', 'help.power', '4', 4, 88, 'M140 108 218 112'],
  ['tilt', 'help.steer', 'axis', 4, 164, 'M140 184H238'],
  ['power', 'help.throwForward', '12', 4, 218, 'M140 238H314'],
  ['power', 'help.throwBack', '13', 4, 268, 'M140 288H314'],
  ['pause', 'help.help', '8', 220, 2, 'M340 42 349 174'],
  ['pause', 'help.pause', '9', 372, 2, 'M410 42V174'],
  ['accelerate', 'controls.accelerate', '7', 620, 34, 'M620 54 528 78'],
  ['power', 'help.power', '5', 620, 88, 'M620 108 542 112'],
  ['power', 'help.power', '2 3', 620, 142, 'M620 160 508 153'],
  ['brake', 'controls.brake', '1', 620, 196, 'M620 214 540 187'],
  ['accelerate', 'controls.accelerate', '0', 620, 250, 'M620 270H550L504 226'],
];
const round = (x, y, letter, buttonIndex, action) =>
  `<g class="${action}" data-button="${buttonIndex}"><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y + 7}" class="letter">${letter}</text></g>`;
const drawControllerDiagram = () => `<svg class="controller" viewBox="0 0 760 410" role="img" aria-label="${t('help.controllerDiagram')}">
  <g class="brake" data-button="6"><path d="M222 100V80q4-26 36-26 34 0 36 26v20z"/><text x="258" y="86" class="letter">LT</text></g>
  <g class="accelerate" data-button="7"><path d="M466 100V80q4-26 36-26 34 0 36 26v20z"/><text x="502" y="86" class="letter">RT</text></g>
  <g class="power" data-button="4"><path d="M208 136q4-36 42-38h56v30z"/><text x="258" y="119" class="letter small">LB</text></g>
  <g class="power" data-button="5"><path d="M552 136q-4-36-42-38h-56v30z"/><text x="502" y="119" class="letter small">RB</text></g>
  <path class="body" d="M262 126q58-12 118-12t118 12q44 6 58 50l42 142q12 76-38 80-34 0-62-46-16-28-50-28H312q-34 0-50 28-28 46-62 46-50-4-38-80l42-142q14-44 58-50z"/>
  <g class="tilt" data-button="axis"><circle cx="270" cy="186" r="33" class="backdrop"/><circle cx="270" cy="186" r="23" class="stick"/></g>
  <g class="tilt" data-button="14 15"><path d="M292 252h66v22h-66z"/><path class="arrow" d="m297 263 10-7v14zm56 0-10-7v14z"/></g>
  <g class="power" data-button="12"><path d="M314 230h22v22h-22z"/><path class="arrow" d="m325 235 7 10h-14z"/></g>
  <g class="power" data-button="13"><path d="M314 274h22v22h-22z"/><path class="arrow" d="m325 291 7-10h-14z"/></g>
  <circle cx="436" cy="264" r="30" class="idle"/><circle cx="436" cy="264" r="20" class="idle"/>
  <g class="pause" data-button="8"><circle cx="350" cy="184" r="12"/><path class="strokes" d="M345 179h7v7h-7zm4 7v3h7v-7h-4"/></g>
  <g class="pause" data-button="9"><circle cx="410" cy="184" r="12"/><path class="strokes" d="M404 180h12m-12 4h12m-12 4h12"/></g>
  ${round(492, 152, 'Y', 3, 'power')}${round(458, 186, 'X', 2, 'power')}${round(526, 186, 'B', 1, 'brake')}${round(492, 220, 'A', 0, 'accelerate')}
  ${LABELS.map(([action, text, buttons, x, y, line]) => {
    const wide = 136;
    return `<g class="callout ${action}" data-button="${buttons}"><path class="line" d="${line}"/><rect x="${x}" y="${y}" width="${wide}" height="40" rx="14"/><text x="${x + wide / 2}" y="${y + 29}">${t(text)}</text></g>`;
  }).join('')}
</svg>`;

// ---------- Keyboard diagram ----------
const key = (action, name, text, codes, area) =>
  `<div class="key ${action}" data-key-code="${codes}" style="grid-area:${area}"><b>${name}</b><span>${t(text)}</span></div>`;
const drawKeyboardDiagram = () => `<div class="keyboards">
  <div class="keys"><h3>${t('help.letterKeys')}</h3>
    ${key('accelerate', 'W', 'controls.accelerate', 'KeyW', 'up')}${key('tilt', 'A', 'help.steerKey', 'KeyA', 'left')}${key('brake', 'S', 'controls.brake', 'KeyS', 'down')}${key('tilt', 'D', 'help.steerKey', 'KeyD', 'right')}
    ${key('power', 'E', 'help.power', 'KeyE', 'power')}${key('power', t('keys.space'), 'help.power', 'Space', 'power2')}
    ${key('power', 'R', 'help.forwardKey', 'KeyR', 'forward')}${key('power', 'F', 'help.backKey', 'KeyF', 'backward')}</div>
  <div class="keys"><h3>${t('help.arrowKeys')}</h3>
    ${key('accelerate', '▲', 'controls.accelerate', 'ArrowUp', 'up')}${key('tilt', '◀', 'help.steerKey', 'ArrowLeft', 'left')}${key('brake', '▼', 'controls.brake', 'ArrowDown', 'down')}${key('tilt', '▶', 'help.steerKey', 'ArrowRight', 'right')}
    ${key('power', t('keys.rightShift'), 'help.power', 'ShiftRight', 'power2')}
    ${key('power', 'L', 'help.forwardKey', 'KeyL', 'forward')}${key('power', '.', 'help.backKey', 'Period', 'backward')}</div>
</div>
<p class="extra">${t('help.pauseKey', { key: `<span class="key pause" data-key-code="Escape"><b>Esc</b></span>` })}</p>`;

let mode = 'touch', onChange = () => {};
export const isUsingTouch = () => mode === 'touch';
export const isUsingController = () => mode === 'controller';
const inRace = () => document.body.classList.contains('racing') && $('results').hidden;
export const helpOpen = () => !$('help').hidden;

export const useController = () => setInputMode('controller', true);

function setInputMode(nextMode, force = false) {
  if (nextMode === mode) return;
  // Keep the display steady in duo when one player uses a controller and the other uses a keyboard.
  if (!force && C.duo.owners && inRace() && $('pause').hidden) return;
  mode = nextMode;
  localStorage.setItem('mode', mode);
  // On-screen buttons show their controller or keyboard shortcuts using data-controller and data-keyboard.
  document.body.classList.toggle('with-controller', mode === 'controller');
  document.body.classList.toggle('with-keyboard', mode === 'keyboard');
  $('b-touch').hidden = mode !== 'touch';
  $('b-help').hidden = mode === 'touch';
  $('b-help').innerHTML = ICONS[mode] ?? '';
  labelHelpButton();
  if (mode === 'touch') closeHelp();
  else if (helpOpen()) draw();
  onChange();
}
function labelHelpButton() {
  $('b-help').setAttribute('aria-label', mode === 'controller' ? t('help.controllerButton') : t('help.keyboardButton'));
}
onLanguageChange(() => {
  labelHelpButton();
  if (helpOpen()) draw();
});
function draw() {
  $('help-title').textContent = mode === 'controller' ? t('help.controllerTitle') : t('help.keyboardTitle');
  $('help-diagram').innerHTML = mode === 'controller' ? drawControllerDiagram() : drawKeyboardDiagram();
}
export function openHelp() {
  draw();
  $('help').hidden = false;
}
export function closeHelp() { $('help').hidden = true; }

export function initHelp(changed) {
  onChange = changed;
  // The browser reveals controllers after the first button press. Until then use the previous input method.
  const last = localStorage.getItem('mode');
  if (last in ICONS) setInputMode(last);
  C.events.used = setInputMode;
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setInputMode('keyboard', true);
  });
  let optionsPointer;
  addEventListener('pointerdown', (e) => {
    optionsPointer = e.target.closest('#b-options') ? e.pointerType : null;
    if (optionsPointer) return;
    if (e.pointerType === 'mouse') setInputMode('keyboard', true);
    if (e.pointerType !== 'touch') return;
    if (!inRace() || !e.target.closest('button, .panel') || (mode === 'controller' && !C.hasController())) setInputMode('touch');
  });
  // Keep the icon under the pointer until its click opens the window.
  addEventListener('click', (e) => {
    if (e.isTrusted && optionsPointer === 'mouse' && e.target.closest('#b-options')) setInputMode('keyboard', true);
    optionsPointer = null;
  });
  addEventListener('pointercancel', () => { optionsPointer = null; });
  addEventListener('gamepadconnected', () => setInputMode('controller'));
  addEventListener('gamepaddisconnected', () => { if (mode === 'controller' && !C.hasController()) setInputMode('touch'); });
}

// Light up the controls that are currently pressed.
export function updateHelp() {
  if (!helpOpen()) return;
  const buttons = C.heldButtons();
  $('help-diagram').querySelectorAll('[data-button], [data-key-code]').forEach((el) => {
    const { button, keyCode } = el.dataset;
    el.classList.toggle('lit', button ? button.split(' ').some((x) => buttons.has(x)) : C.keyDown(keyCode));
  });
}
