import { onLanguageChange, t } from '../i18n/i18n.js';
import { frameRate, toggleFrameRate } from '../draw/frame-rate.js';
import { race } from '../race/state.js';
import { $ } from '../util.js';
import { closeTopBar } from './top-bar.js';
import { cycleLanguage, showLanguage } from './language.js';
import { fullscreen, hideHint, toggleFullscreen } from './fullscreen.js';

export const optionsOpen = () => !$('options').hidden;
export const optionsMain = () => $('b-options-players').hidden ? $('b-options-language') : $('b-options-players');

export function closeOptions() {
  $('options').hidden = true;
  hideHint();
  $('b-options').setAttribute('aria-expanded', false);
}

export function showOptions(roomAction) {
  $('b-options-players').hidden = !roomAction;
  $('b-options-players').textContent = roomAction ? t(roomAction) : '';
  $('b-options-frame-rate').hidden = race.state !== 'menu' || !!race.pending;
  $('b-options-fullscreen').hidden = $('b-fullscreen').hidden;
  updateFullscreen();
  showLanguage($('b-options-language'), $('options-language-name'));
  closeTopBar();
  $('options').hidden = false;
  $('b-options').setAttribute('aria-expanded', true);
}

function updateFullscreen() {
  const button = $('b-options-fullscreen'), active = fullscreen();
  button.setAttribute('aria-pressed', active);
  button.textContent = t(active ? 'options.fullscreenOn' : 'options.fullscreenOff');
}

function updateFrameRateButtons() {
  for (const id of ['b-frame-rate', 'b-options-frame-rate']) {
    const button = $(id);
    button.textContent = t('options.frameRate', { fps: frameRate });
    button.setAttribute('aria-label', t('options.changeFrameRate', { fps: frameRate }));
  }
}

export function initOptions(toggle, openHelp, roomAction) {
  $('b-options').onclick = toggle;
  $('b-options-back').onclick = closeOptions;
  $('b-options-players').onclick = () => { closeOptions(); $('b-players').click(); };
  $('b-options-language').onclick = () => cycleLanguage(1);
  $('b-options-fullscreen').onclick = () => toggleFullscreen(true);
  $('b-frame-rate').onclick = $('b-options-frame-rate').onclick = () => {
    if (race.state !== 'menu' || race.pending) return;
    toggleFrameRate();
    updateFrameRateButtons();
  };
  updateFrameRateButtons();
  onLanguageChange(updateFrameRateButtons);
  $('b-options-help').onclick = () => { hideHint(); openHelp(); };
  for (const event of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(event, updateFullscreen);
  onLanguageChange(() => {
    updateFullscreen();
    showLanguage($('b-options-language'), $('options-language-name'));
    const key = roomAction();
    if (key) $('b-options-players').textContent = t(key);
  });
}
