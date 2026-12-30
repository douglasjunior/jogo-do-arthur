// The fullscreen button gives an alternative on browsers that disallow fullscreen, such as on iPhone.
// Hide the button only if the game already launched without browser bars from the Home Screen.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $, isApple } from '../util.js';

const doc = document, root = doc.documentElement;
const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
export const fullscreen = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);

let hintTimer = 0, hintKey, hintValues;
const showInstructions = () => showHint(isApple ? 'fullscreen.appleHint' : 'fullscreen.browserHint');
function renderHint() {
  const values = typeof hintValues === 'function' ? hintValues() : hintValues;
  $('screen-hint').textContent = t(hintKey, values);
}
export const hideHint = () => { $('screen-hint').hidden = true; };
export function showHint(key, values) {
  hintKey = key;
  hintValues = values;
  const d = $('screen-hint');
  renderHint();
  d.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, 9000);
}

export async function toggleFullscreen(fromOptions = false) {
  const entering = !fullscreen(), action = entering ? request : leave;
  const refused = () => fromOptions && action ? showHint('fullscreen.gestureHint') : showInstructions();
  if (!action) return refused();
  try {
    const result = action.call(entering ? root : doc);
    if (result) await result;
    else await waitForFullscreen(entering);
    if (fullscreen() !== entering) return refused();
  } catch {
    return refused();
  }
  hideHint();
  // Where supported, Esc still pauses and holding Esc exits fullscreen.
  if (entering) navigator.keyboard?.lock?.(['Escape'])?.catch(() => {});
}

function waitForFullscreen(entering) {
  if (fullscreen() === entering) return;
  return new Promise((resolve) => {
    const events = ['webkitfullscreenchange', 'webkitfullscreenerror'];
    const done = () => {
      clearTimeout(timer);
      for (const event of events) doc.removeEventListener(event, done);
      resolve();
    };
    const timer = setTimeout(done, 1000);
    for (const event of events) doc.addEventListener(event, done);
  });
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
  $('b-fullscreen').onclick = () => toggleFullscreen();
  $('screen-hint').onclick = hideHint;
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(t, update);
  update();
}
