// The fullscreen button gives an alternative on browsers that disallow fullscreen, such as on iPhone.
// Hide the button only if the game already launched without browser bars from the Home Screen.
import { $, isApple } from '../util.js';

const doc = document, root = doc.documentElement;
const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
const fullscreen = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);

let hideHint = 0;
const showInstructions = () => showHint(isApple
  ? 'Para jogar em tela inteira: abra no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”. Depois abra o jogo pelo ícone.'
  : 'Este navegador não deixou abrir em tela inteira. Tente abrir o jogo no Chrome.');
export function showHint(text) {
  const d = $('screen-hint');
  d.textContent = text;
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
  b.setAttribute('aria-label', fullscreen() ? 'Sair da tela inteira' : 'Tela inteira');
}
export function initFullscreen() {
  const isStandalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  $('b-fullscreen').hidden = !!isStandalone;
  $('b-fullscreen').onclick = toggleFullscreen;
  $('screen-hint').onclick = () => { $('screen-hint').hidden = true; };
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(t, update);
  update();
}
