// The results list shows each driver's place and time before showing the trophy.
import { $, LAPS, PLAYERS } from '../util.js';
import { clothingColor } from './player-list.js';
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
  $('results-list').replaceChildren(...finishOrder.map((k, i) => {
    const li = document.createElement('li'), color = document.createElement('i'), name = document.createElement('span'), time = document.createElement('b');
    li.className = k.local ? 'self' : '';
    li.style.setProperty('--order', i);
    li.dataset.place = i + 1;
    color.style.background = clothingColor(k.hero);
    const number = k.number ?? (k.local && PLAYERS > 1 ? k.slot + 1 : null);
    name.textContent = k.hero.name + (number ? ` (Jogador ${number})` : '');
    time.textContent = clock(times[i]);
    li.append(color, name, time);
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
