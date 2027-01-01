// The results list shows each driver's place and time before showing the trophy.
import { number, onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import { $, LAPS, PLAYERS } from '../util.js';
import { race } from '../race/state.js';
import { DEFAULT_KARTS } from '../race/grid.js';
import { createPortrait } from './portrait.js';
import { clearSelection } from './navigation.js';
import * as P from '../world/track.js';
import { formatRaceTime } from './race-time.js';

const WAIT = 1; // Seconds before accepting input so players do not skip the times or the table by accident.
let openedAt = 0, rows = [], table = null;
export const tableOpen = () => !!table;
export const askingToLeave = () => !$('leave-cup').hidden;
export const dismissCupExit = () => { $('leave-cup').hidden = true; };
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
export function labelCupExit(online, guest) {
  const question = t(guest ? 'cups.leaveRoom' : online ? 'cups.endQuestion' : 'cups.leave');
  const action = t(guest ? 'common.leaveRoom' : online ? 'cups.endAll' : 'cups.end');
  if ($('cup-question').textContent !== question) $('cup-question').textContent = question;
  if ($('b-cup-end').textContent !== action) $('b-cup-end').textContent = action;
  if ($('b-cup-back').getAttribute('aria-label') !== question) $('b-cup-back').setAttribute('aria-label', question);
}

function labelCurrentCupExit() {
  labelCupExit(!!race.online, race.online?.isHost === false);
}

export function askToLeaveCup() {
  clearSelection();
  labelCurrentCupExit();
  $('leave-cup').hidden = false;
  $('b-cup-continue').focus({ preventScroll: true });
}
onLanguageChange(() => { if (askingToLeave() || tableOpen()) labelCurrentCupExit(); });

export function openTable(cup, scores, next) {
  labelCupExit(false, false);
  table = { cup, scores, next };
  const byId = new Map(rows.map((row) => [row.kart.id, row]));
  rows = scores.map(({ id }, i) => {
    const row = byId.get(id);
    row.li.dataset.place = i + 1;
    return row;
  });
  $('results-list').replaceChildren(...rows.map(({ li }) => li));
  $('results').classList.add('cup-table');
  $('b-cup-back').hidden = $('cup-next').hidden = false;
  const image = $('cup-next').querySelector('img');
  image.hidden = !next;
  if (next) image.src = `cards/${next}.webp`;
  renderResultsText();
  openedAt = performance.now();
}

function renderResultsText() {
  if (!rows.length) return;
  const title = $('results-title'), button = $('b-podium');
  if (table) {
    const { cup, next } = table;
    title.textContent = t('cups.title', { cup: t(`cups.names.${cup.id}`), race: cup.index + 1, count: cup.tracks.length });
    $('cup-next').querySelector('span').textContent = next ? t('cups.next') + '\n' + t(`tracks.names.${next}`)
      : t('cups.winner', { hero: t(`heroes.${rows[0].kart.hero.id}`) });
    button.textContent = t(next ? 'cups.race' : 'cups.podium');
  } else {
    title.textContent = t('results.title');
    button.textContent = t('common.continue');
  }
  rows.forEach(({ place, name, time, kart, seconds }, i) => {
    place.textContent = ordinal(i + 1);
    const hero = t(`heroes.${kart.hero.id}`);
    name.textContent = kart.local && PLAYERS > 1 ? t('results.duoName', { hero, player: kart.slot + 1 }) : hero;
    if (table) {
      const gain = document.createElement('small');
      gain.textContent = '+' + number(table.scores[i].gained);
      time.replaceChildren(gain, number(table.scores[i].total));
    } else time.textContent = formatRaceTime(seconds, number);
  });
}
onLanguageChange(renderResultsText);

export function closeResults() {
  if (rows.length) $('results-list').replaceChildren();
  rows = [];
  table = null;
  $('results').classList.remove('cup-table');
  dismissCupExit();
  $('cup-seconds').hidden = $('b-cup-back').hidden = $('cup-next').hidden = true;
  $('results').hidden = true;
  document.body.classList.remove('in-results');
}
