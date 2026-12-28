// The results list shows each driver's place and time before showing the trophy.
import { number, onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import { $, LAPS, PLAYERS } from '../util.js';
import { DEFAULT_KARTS } from '../race/grid.js';
import { createPortrait } from './portrait.js';
import * as P from '../world/track.js';
import { formatRaceTime } from './race-time.js';

const WAIT = 1; // Seconds before accepting input so players do not skip the results accidentally.
let openedAt = 0, rows = [];
export const resultsOpen = () => !$('results').hidden;
export const canCloseResults = () => resultsOpen() && performance.now() - openedAt > WAIT * 1000;

// Estimate unfinished karts' finish times from their average speed so far.
export function finishTimes(finishOrder, elapsed) {
  let previous = 0;
  return finishOrder.map((k) => {
    const shortfall = Math.max(0, LAPS * P.LENGTH - k.s);
    const time = k.time || elapsed + shortfall / Math.max(15, k.s / elapsed);
    return (previous = k.time || Math.max(time, previous + 0.05));
  });
}

// Order contains the karts from first to last. Time now is seconds since green.
export function openResults(finishOrder, elapsed) {
  const times = finishTimes(finishOrder, elapsed);
  const list = $('results-list');
  list.classList.toggle('two-columns', finishOrder.length > DEFAULT_KARTS);
  list.style.setProperty('--result-rows', Math.ceil(finishOrder.length / 2));
  rows = finishOrder.map((k, i) => {
    const li = document.createElement('li'), place = document.createElement('b');
    const name = document.createElement('span'), time = document.createElement('b');
    li.className = k.local ? 'self' : '';
    place.className = 'result-place';
    li.style.setProperty('--order', i);
    li.dataset.place = i + 1;
    li.append(place, createPortrait(k.hero), name, time);
    return { li, place, name, time, kart: k, seconds: times[i] };
  });
  renderResultsText();
  list.replaceChildren(...rows.map(({ li }) => li));
  $('results').hidden = false;
  document.body.classList.add('in-results');
  openedAt = performance.now();
}
function renderResultsText() {
  rows.forEach(({ place, name, time, kart, seconds }, i) => {
    place.textContent = ordinal(i + 1);
    const hero = t(`heroes.${kart.hero.id}`);
    name.textContent = kart.local && PLAYERS > 1 ? t('results.duoName', { hero, player: kart.slot + 1 }) : hero;
    time.textContent = formatRaceTime(seconds, number);
  });
}
onLanguageChange(renderResultsText);

export function closeResults() {
  rows = [];
  $('results').hidden = true;
  document.body.classList.remove('in-results');
}
