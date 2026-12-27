// During a race, one button in the corner opens the others, so they do not cover the track.
import { $ } from '../util.js';

function open(on) {
  document.body.classList.toggle('top-open', on);
  $('b-more').setAttribute('aria-expanded', on);
}
export const closeTopBar = () => open(false);

export function initTopBar() {
  $('b-more').onclick = () => open(!document.body.classList.contains('top-open'));
  $('b-pause').addEventListener('click', closeTopBar);
  $('b-help').addEventListener('click', closeTopBar);
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#top')) closeTopBar(); });
}
