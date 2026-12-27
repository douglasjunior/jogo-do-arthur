// Duo setup lists the connected controllers and keyboard and lets players assign them.
// Players can move a device by steering on it, dragging its card, or tapping the card.
import * as C from '../controls.js';
import { $ } from '../util.js';
import { ICONS } from './help.js';

const SLOT = 'duo', WAIT = 4000; // How many milliseconds a missing controller is tolerated before returning to solo.
const PULSE = 350; // How many milliseconds the card stays lit after a press.
let places = [null, null]; // Devices for players one and two.
let lastRendered = '', onChoose = () => {}, onClosed = null, dragging = null;
const lastMovedAt = new Map();

export const duoOpen = () => !$('duo').hidden;
export const duoReady = () => places.every((id) => id !== null);

// Remove disconnected devices and put new ones in empty slots.
function refreshAssignments(devices) {
  const ids = devices.map((a) => a.id);
  places = places.map((id) => (ids.includes(id) ? id : null));
  for (const id of ids) {
    // Return devices to their earlier slots when possible.
    const old = C.duo.owners?.indexOf(id) ?? -1;
    const empty = old >= 0 && places[old] === null ? old : places.indexOf(null);
    if (empty >= 0 && !places.includes(id)) places[empty] = id;
  }
}
// Swap the device in the slot with the one moving into it.
export function moveDevice(id, side) {
  const to = side < 0 ? 0 : 1, fromOffset = places.indexOf(id);
  if (fromOffset === to || !C.devices().some((a) => a.id === id)) return;
  if (fromOffset >= 0) places[fromOffset] = places[to];
  places[to] = id;
}

function card({ id, kind, name }) {
  const el = document.createElement('button');
  el.className = 'device';
  el.dataset.id = id;
  el.setAttribute('aria-label', `${name}: trocar de jogador`);
  el.innerHTML = `<span class="arrow">◀</span><span class="diagram">${ICONS[kind]}<b>${name}</b></span><span class="arrow">▶</span>`;
  el.onpointerdown = (e) => { dragging = { id, el, x: e.clientX, dragOffset: 0 }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (dragging?.el !== el) return;
    dragging.dragOffset = e.clientX - dragging.x;
    el.style.transform = `translateX(${dragging.dragOffset}px)`;
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (dragging?.el !== el) return;
    const { dragOffset } = dragging;
    dragging = null;
    el.style.transform = '';
    if (e.type === 'pointercancel') return;
    if (Math.abs(dragOffset) > 30) moveDevice(id, dragOffset);
    else moveDevice(id, places[0] === id ? 1 : -1);
  };
  return el;
}

// Runs each frame and refreshes the screen only when something changes.
export function updateDuo() {
  if (!duoOpen() || dragging) return;
  const devices = C.devices();
  refreshAssignments(devices);
  const viewKey = JSON.stringify([devices, places]);
  if (viewKey !== lastRendered) {
    lastRendered = viewKey;
    places.forEach((id, j) => {
      const a = devices.find((x) => x.id === id);
      $(`slot-${j + 1}`).replaceChildren(a ? card(a) : 'Falta um aqui');
    });
    $('duo-reserve').replaceChildren(...devices.filter((a) => !places.includes(a.id)).map(card));
    $('duo-warning').hidden = duoReady();
    $('duo-hint').textContent = duoReady()
      ? 'Vire para um lado no controle ou no teclado para trocar de jogador. Também dá para arrastar.'
      : 'Já conectou? Aperte qualquer botão do controle ou qualquer tecla para ele aparecer.';
    $('b-duo-ok').hidden = !duoReady();
  }
  for (const el of $('duo').querySelectorAll('.device'))
    el.classList.toggle('moving', performance.now() - (lastMovedAt.get(el.dataset.id) ?? -PULSE) < PULSE);
}

// The optional callback runs when the setup closes, whatever the players decided.
export function openDuo(closed = null) {
  onClosed = closed;
  if (C.duo.owners) places = [...C.duo.owners];
  lastRendered = '';
  $('b-solo').hidden = !C.duo.owners;
  $('duo').hidden = false;
  document.body.classList.add('choosing-duo');
  updateDuo();
}
export function closeDuo() {
  $('duo').hidden = true;
  document.body.classList.remove('choosing-duo');
  const closed = onClosed;
  onClosed = null;
  closed?.();
}
export function confirmDuo() {
  refreshAssignments(C.devices());
  if (!duoReady()) return;
  choose([...places]);
  closeDuo();
}

// Remember the selection on the device so it survives a reload.
let savedValue = localStorage.getItem(SLOT);
function save(owners) {
  const text = owners && JSON.stringify(owners);
  if (text === savedValue) return;
  savedValue = text;
  if (text) localStorage.setItem(SLOT, text);
  else localStorage.removeItem(SLOT);
}
function choose(owners) {
  save(owners);
  onChoose(owners);
}
export const chooseSolo = () => choose(null);
export function rememberDuo() {
  let owners = null;
  try { owners = JSON.parse(savedValue); } catch { /* Invalid saved selection falls back to solo. */ }
  const counts = Array.isArray(owners) && owners.length === 2 && owners[0] !== owners[1] && owners.every((id) => id === 'keyboard' || Number.isInteger(id));
  if (counts) onChoose(owners);
  else save(null);
}
// At the main menu, switch back to solo if there are too few devices for duo.
// After a reload, wait for the first button press because the browser has not revealed the controllers yet.
let missingSince = 0;
export function pollDuo(inMenu) {
  if (!C.duo.owners) return;
  if (!C.needsController(0) && !C.needsController(1)) { missingSince = 0; save(C.duo.owners); return; }
  if (!inMenu || duoOpen() || !C.controllerDetected) { missingSince = 0; return; }
  missingSince ||= performance.now();
  if (performance.now() - missingSince < WAIT) return;
  missingSince = 0;
  if (!C.splitControls()) choose(null);
}

// The callback receives two assigned devices, or null for solo.
export function initDuo(selectionCallback) {
  onChoose = selectionCallback;
  C.events.moved = (id) => lastMovedAt.set(String(id), performance.now());
  $('b-duo').onclick = () => openDuo();
  $('b-duo-ok').onclick = confirmDuo;
  $('b-duo-close').onclick = closeDuo;
  $('b-solo').onclick = () => { chooseSolo(); closeDuo(); };
}
