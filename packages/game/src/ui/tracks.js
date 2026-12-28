// Track selection follows character selection. A flyover of the chosen track plays behind the menu.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $ } from '../util.js';
import { TRACKS } from '../world/tracks.js';
import { current, trackLayout } from '../world/track.js';
import { showTrack } from '../world/scene.js';
import { race } from '../race/state.js';
import { drawTrackOutline } from './map.js';
import { worldUploaded, preloadWorld, preloadWorlds } from './preload.js';

const LOADING_FRAME_BUDGET = 9; // Milliseconds per frame to build an unfinished world.
let selected = current, cards = [], onStartRace, wantsToRace = null;
let ownTrack = null; // A guest's own track, while it watches the host choose on the same screen.

export const tracksOpen = () => !$('tracks').hidden;
export const watchingTracks = () => ownTrack !== null;
export const selectedTrack = () => TRACKS[selected].id;

// Brings the chosen card to the middle of the row, as far as the row can scroll.
function scrollToSelected(behavior) {
  const list = $('track-list'), card = cards[selected];
  list.scrollTo({ left: card.offsetLeft + (card.offsetWidth - list.clientWidth) / 2, behavior });
}
function mark() {
  cards.forEach((c, i) => c.setAttribute('aria-pressed', i === selected));
  scrollToSelected('smooth');
  if (!watchingTracks()) localStorage.setItem('track', TRACKS[selected].id);
  wantsToRace = null;
  showLoading();
}
// A kart circles the track outline while the world builds.
let waiting = -1;
function showLoading() {
  const shortfall = selected !== current && !worldUploaded(selected), loadingOverlay = $('tracks-loading');
  loadingOverlay.classList.toggle('show', shortfall);
  if (!shortfall || waiting === selected) return;
  waiting = selected;
  loadingOverlay.dataset.track = TRACKS[selected].id;
  loadingOverlay.replaceChildren();
  const svg = drawTrackOutline(loadingOverlay, trackLayout(selected)), rail = svg.querySelector('.road').getAttribute('d');
  svg.insertAdjacentHTML('beforeend', [0, 0.05, 0.1, 0.15].map((delay, n) =>
    `<circle r="${17 - n * 3.5}" class="moving-kart" opacity="${1 - n * 0.22}"><animateMotion dur="2.6s" begin="${delay - 2.6}s" repeatCount="indefinite" path="${rail}"/></circle>`).reverse().join(''));
}
// Selecting the already highlighted track again starts the race.
export function initTrackPicker(runRace) {
  onStartRace = runRace;
  cards = TRACKS.map((p, i) => {
    const b = document.createElement('button'), name = document.createElement('span');
    b.className = `track card ${p.id}`;
    drawTrackOutline(b, trackLayout(i));
    name.textContent = t(`tracks.names.${p.id}`);
    b.append(name);
    b.onclick = () => { if (i === selected) runRace(); else { selected = i; mark(); } };
    $('track-list').append(b);
    return b;
  });
  new ResizeObserver(() => scrollToSelected('instant')).observe($('track-list')); // Also runs when the screen opens.
}
function showTracksTitle() {
  $('tracks-title').textContent = watchingTracks() ? t('tracks.watching') : t('tracks.choose');
}
onLanguageChange(() => {
  cards.forEach((card, i) => { card.querySelector('span').textContent = t(`tracks.names.${TRACKS[i].id}`); });
  showTracksTitle();
});

export function openTracks() {
  showTracksTitle();
  $('b-track-confirm').hidden = watchingTracks();
  for (const card of cards) card.disabled = watchingTracks();
  selected = current;
  mark();
  race.trackFlyover = race.clock;
  $('tracks').hidden = false;
  document.body.classList.add('choosing-track');
}
// Follows the track that the host has selected now.
export function watchTracks(id) {
  if (!watchingTracks()) {
    if (tracksOpen()) closeTracks();
    ownTrack = current;
    openTracks();
  }
  if (id === selectedTrack()) return;
  selected = TRACKS.findIndex((track) => track.id === id);
  mark();
}
export function closeTracks() {
  if (watchingTracks() && ownTrack !== current) showTrack(ownTrack);
  ownTrack = wantsToRace = null;
  $('tracks').hidden = true;
  race.trackFlyover = null;
  document.body.classList.remove('choosing-track');
}
export function changeTrack(n) {
  if (watchingTracks()) return;
  selected = (selected + n + TRACKS.length) % TRACKS.length;
  mark();
}
// While track selection is open, show the chosen world as soon as it is ready.
export function updateTrackSelection() {
  if (selected === current) { preloadWorlds(); return; }
  if (!preloadWorld(selected, performance.now() + LOADING_FRAME_BUDGET)) return;
  showTrack(selected);
  race.trackFlyover = race.clock;
  showLoading();
  if (wantsToRace) onStartRace(...wantsToRace);
}
// Returns true if the race can start. If the world is still building, start automatically when it is ready.
export function confirmTrack(...data) {
  if (selected !== current) { wantsToRace = data; return false; }
  closeTracks();
  return true;
}
