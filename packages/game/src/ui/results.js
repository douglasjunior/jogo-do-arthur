// The results list shows each driver's place and time before showing the trophy.
import { $, LAPS, PLAYERS } from '../util.js';
import { DEFAULT_KARTS } from '../race/grid.js';
import { createPortrait } from './portrait.js';
import * as P from '../world/track.js';

const WAIT = 1; // Seconds before accepting input so players do not skip the results accidentally.
let openedAt = 0;
export const resultsOpen = () => !$('results').hidden;
export const canCloseResults = () => resultsOpen() && performance.now() - openedAt > WAIT * 1000;

function clock(seconds) {
  const c = Math.round(seconds * 100), two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(c / 6000)}:${two(Math.floor(c / 100) % 60)},${two(c % 100)}`;
}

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
  list.replaceChildren(...finishOrder.map((k, i) => {
    const li = document.createElement('li'), name = document.createElement('span'), time = document.createElement('b');
    li.className = k.local ? 'self' : '';
    li.style.setProperty('--order', i);
    li.dataset.place = i + 1;
    name.textContent = k.hero.name + (k.local && PLAYERS > 1 ? ` (Jogador ${k.slot + 1})` : '');
    time.textContent = clock(times[i]);
    li.append(createPortrait(k.hero), name, time);
    return li;
  }));
  $('results').hidden = false;
  document.body.classList.add('in-results');
  openedAt = performance.now();
}
export function closeResults() {
  $('results').hidden = true;
  document.body.classList.remove('in-results');
}
