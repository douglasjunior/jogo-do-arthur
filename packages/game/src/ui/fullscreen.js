// The fullscreen button gives an alternative on browsers that disallow fullscreen, such as on iPhone.
// Hide the button only if the game already launched without browser bars from the Home Screen.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $, isApple } from '../util.js';

const doc = document, root = doc.documentElement;
const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
const fullscreen = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);

let hideHint = 0, hintKey, hintValues;
const showInstructions = () => showHint(isApple ? 'fullscreen.appleHint' : 'fullscreen.browserHint');
function renderHint() {
  const values = typeof hintValues === 'function' ? hintValues() : hintValues;
  $('screen-hint').textContent = t(hintKey, values);
}
export function showHint(key, values) {
  hintKey = key;
  hintValues = values;
  const d = $('screen-hint');
  renderHint();
  d.hidden = false;
  clearTimeout(hideHint);
  hideHint = setTimeout(() => { d.hidden = true; }, 9000);
}

async function toggleFullscreen() {
  if (!request) return showInstructions();
  try {
    if (fullscreen()) return await leave.call(doc);
    await request.call(root);
    $('screen-hint').hidden = true;
    // Where supported, Esc still pauses and holding Esc exits fullscreen.
    await navigator.keyboard?.lock?.(['Escape']);
  } catch { if (!fullscreen()) showInstructions(); }
}
function update() {
  const b = $('b-fullscreen');
  b.classList.toggle('fullscreen', fullscreen());
  b.setAttribute('aria-label', fullscreen() ? t('fullscreen.exit') : t('fullscreen.enter'));
}
onLanguageChange(() => {
  update();
  if (!$('screen-hint').hidden) renderHint();
});

export function initFullscreen() {
  const isStandalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  $('b-fullscreen').hidden = !!isStandalone;
  $('b-fullscreen').onclick = toggleFullscreen;
  $('screen-hint').onclick = () => { $('screen-hint').hidden = true; };
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(t, update);
  update();
}
