// Track selection follows character selection. A flyover of the chosen track plays behind the menu.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $ } from '../util.js';
import { TRACKS } from '../world/tracks.js';
import { current, trackLayout } from '../world/track.js';
import { chosenTrack, showTrack, worldReady } from '../world/scenery.js';
import { race } from '../race/state.js';
import { drawTrackOutline } from './map.js';
import { CUPS, CUP_LENGTH, validTracks } from '../race/cup.js';

const ids = TRACKS.map(({ id }) => id), cups = Object.keys(CUPS);
const saved = localStorage.getItem('cup');
const custom = localStorage.getItem('my-cup')?.split(',') ?? [];
let mine = validTracks(custom, ids) ? custom : [];
let cup = cups.includes(saved) ? saved : cups[0];
let mode, draft, quick, selected = current, cards = [], onStartRace, wantsToRace = null;
let ownPicker, watched, shared;

export const tracksOpen = () => !$('tracks').hidden;
export const watchingTracks = () => !!ownPicker;
export const selectedTrack = () => ids[selected];
const pickingCup = () => mode === 'cup' && !draft;
const tracksOf = (id) => id === 'mine' ? mine : CUPS[id];
export const selectedCup = () => pickingCup() ? { id: cup, tracks: tracksOf(cup) } : null;
const cursor = () => pickingCup() ? cups.indexOf(cup) : selected;

function scrollToSelected(behavior) {
  const list = $('track-list'), card = cards[cursor()];
  if (card) list.scrollTo({ left: card.offsetLeft + (card.offsetWidth - list.clientWidth) / 2, behavior });
}

function mark(behavior = 'smooth') {
  wantsToRace = null;
  shared = mode === 'cup' ? { id: cup, mine, ...(draft && { draft: [...draft] }) } : undefined;
  cards.forEach((card, i) => card.setAttribute('aria-pressed', i === cursor()));
  scrollToSelected(behavior);
  labelPicker();
  showLoading();
}

// A kart circles the track outline while the world builds.
let waiting = -1;
function showLoading() {
  const shortfall = !worldReady(selected), loadingOverlay = $('tracks-loading');
  loadingOverlay.classList.toggle('show', shortfall);
  if (!shortfall) { waiting = -1; return; }
  if (waiting === selected) return;
  waiting = selected;
  loadingOverlay.dataset.track = TRACKS[selected].id;
  loadingOverlay.replaceChildren();
  const svg = drawTrackOutline(loadingOverlay, trackLayout(selected)), rail = svg.querySelector('.road').getAttribute('d');
  svg.insertAdjacentHTML('beforeend', [0, 0.05, 0.1, 0.15].map((delay, n) =>
    `<circle r="${17 - n * 3.5}" class="moving-kart" opacity="${1 - n * 0.22}"><animateMotion dur="2.6s" begin="${delay - 2.6}s" repeatCount="indefinite" path="${rail}"/></circle>`).reverse().join(''));
}

function trackCard(id, i) {
  const card = document.createElement('button'), name = document.createElement('span');
  card.className = `track card ${id}`;
  const map = drawTrackOutline(card, trackLayout(i));
  map.style.backgroundImage = `linear-gradient(#2b245633, #2b245633), url("cards/${id}.webp")`;
  name.textContent = t(`tracks.names.${id}`);
  card.append(name);
  if (draft) {
    const badge = document.createElement('b');
    badge.className = 'number';
    card.append(badge);
  }
  return card;
}

function cupCard(id) {
  const card = document.createElement('button'), tracks = tracksOf(id);
  card.className = `track card cup cup-${id}`;
  const stops = Array.from({ length: CUP_LENGTH }, (_, i) => {
    const track = tracks[i];
    return track ? `<div class="stop ${track}" style="background-image:url(cards/${track}.webp)" role="img" aria-label="${i + 1} ${t(`tracks.names.${track}`)}"><b>${i + 1}</b></div>`
      : `<div class="stop empty"><b>${i + 1}</b></div>`;
  });
  card.innerHTML = `<div class="stops">${stops.join('')}</div><span class="title"><svg aria-hidden="true"><use href="#trophy"/></svg>${t(`cups.names.${id}`)}</span>`;
  return card;
}

function labelPicker() {
  const title = $('tracks-title'), editing = pickingCup() && cup === 'mine';
  title.hidden = !draft;
  $('b-quick').disabled = $('b-cup').disabled = watchingTracks();
  $('track-modes').hidden = !title.hidden;
  $('b-quick').setAttribute('aria-pressed', mode === 'quick');
  $('b-cup').setAttribute('aria-pressed', mode === 'cup');
  $('b-change-tracks').hidden = watchingTracks() || !editing || !mine.length;
  const main = $('b-track-confirm');
  main.hidden = watchingTracks();
  if (draft) {
    title.textContent = t('cups.pick', { place: draft.length + 1 });
    main.textContent = t(draft.includes(selectedTrack()) ? 'cups.remove' : 'cups.add');
    cards.forEach((card, i) => {
      const n = draft.indexOf(ids[i]) + 1;
      card.lastChild.hidden = !n;
      card.lastChild.textContent = n;
    });
  } else {
    title.textContent = t(watchingTracks() ? 'tracks.watching' : 'tracks.choose');
    main.textContent = t(editing && !mine.length ? 'cups.build' : 'tracks.race');
  }
}

function showCards() {
  cards = pickingCup() ? cups.map(cupCard) : ids.map(trackCard);
  cards.forEach((card, i) => {
    card.disabled = watchingTracks();
    card.onclick = () => {
      if (draft) { selected = i; chooseStop(); }
      else if (i === cursor()) onStartRace();
      else select(i);
    };
  });
  $('track-list').replaceChildren(...cards);
  mark('instant');
}
onLanguageChange(() => { if (tracksOpen()) showCards(); });

function select(i) {
  if (pickingCup()) {
    cup = cups[i];
    localStorage.setItem('cup', cup);
    selected = firstTrack();
  } else {
    selected = i;
    if (!draft && !watchingTracks()) {
      quick = selected;
      localStorage.setItem('track', selectedTrack());
    }
  }
  mark();
}

const firstTrack = () => tracksOf(cup).length ? ids.indexOf(tracksOf(cup)[0]) : quick;

function showMode(next) {
  mode = next;
  draft = null;
  selected = pickingCup() ? firstTrack() : quick;
  showCards();
}

export function changeMode(next = mode === 'quick' ? 'cup' : 'quick') {
  if (watchingTracks() || draft || mode === next) return;
  localStorage.setItem('race-mode', next);
  showMode(next);
}

function editCup() {
  draft = [];
  showCards();
}

function chooseStop() {
  const i = draft.indexOf(selectedTrack());
  if (i < 0) draft.push(selectedTrack());
  else draft.splice(i, 1);
  if (draft.length < CUP_LENGTH) return mark();
  mine = draft;
  localStorage.setItem('my-cup', mine.join(','));
  showMode('cup');
}

export function undoStop() {
  if (watchingTracks() || !draft) return false;
  if (draft.length) { draft.pop(); mark(); }
  else showMode('cup');
  return true;
}

export function initTrackPicker(runRace) {
  onStartRace = runRace;
  quick = null;
  $('b-quick').onclick = () => changeMode('quick');
  $('b-cup').onclick = () => changeMode('cup');
  $('b-change-tracks').onclick = editCup;
  new ResizeObserver(() => scrollToSelected('instant')).observe($('track-list'));
}

export function openTracks() {
  quick ??= chosenTrack();
  race.trackFlyover = race.clock;
  $('tracks').hidden = false;
  document.body.classList.add('choosing-track');
  showMode(localStorage.getItem('race-mode') === 'cup' ? 'cup' : 'quick');
}

export const pickerState = () => shared;

export function watchTracks(id, picker) {
  if (watchingTracks() && id === selectedTrack() && picker === watched) return;
  const sameCards = watchingTracks() && !!picker === !!watched && !!picker?.draft === !!draft && picker?.mine.join() === watched?.mine.join();
  if (!watchingTracks()) {
    if (tracksOpen()) closeTracks();
    ownPicker = { track: chosenTrack(), mode, cup, mine };
    race.trackFlyover = race.clock;
    $('tracks').hidden = false;
    document.body.classList.add('choosing-track');
  }
  watched = picker;
  mode = picker ? 'cup' : 'quick';
  draft = picker?.draft;
  if (picker) { cup = picker.id; mine = picker.mine; }
  selected = ids.indexOf(id);
  if (sameCards) mark();
  else showCards();
}

export function closeTracks() {
  showTrack(ownPicker?.track ?? chosenTrack());
  if (ownPicker) ({ mode, cup, mine } = ownPicker);
  watched = ownPicker = shared = wantsToRace = draft = null;
  $('tracks').hidden = true;
  race.trackFlyover = null;
  document.body.classList.remove('choosing-track');
}

export function changeTrack(n) {
  if (!watchingTracks()) select((cursor() + n + cards.length) % cards.length);
}

export function updateTrackSelection() {
  if ((selected === current && waiting < 0) || !worldReady(selected)) return;
  showTrack(selected);
  race.trackFlyover = race.clock;
  showLoading();
  const start = wantsToRace;
  wantsToRace = null;
  if (start) onStartRace(...start);
}

export function confirmTrack(...data) {
  if (draft) { chooseStop(); return false; }
  if (pickingCup() && !tracksOf(cup).length) { editCup(); return false; }
  if (selected !== current) { wantsToRace = data; return false; }
  closeTracks();
  return true;
}
