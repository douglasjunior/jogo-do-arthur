// How long a message takes to reach another person and come back, as signal bars and milliseconds.
const GOOD = 80, FAIR = 160; // Up to here the other karts still follow their drivers closely.

export function createPing() {
  const el = document.createElement('small'), bars = document.createElement('i'), value = document.createElement('b'), unit = document.createElement('span');
  el.className = 'ping';
  bars.append(...Array.from({ length: 3 }, () => document.createElement('i')));
  unit.textContent = 'ms';
  el.append(bars, value, unit);
  return el;
}

// The ping changes every second, so only its own text is touched. It is null while there is no connection.
export function updatePing(el, ping) {
  const text = ping === null ? '–' : String(Math.max(1, Math.round(ping)));
  if (el.dataset.ping === text) return;
  el.dataset.ping = text;
  el.dataset.level = ping === null ? 'none' : ping <= GOOD ? 'good' : ping <= FAIR ? 'fair' : 'poor';
  el.children[1].textContent = text;
  el.lastChild.hidden = ping === null;
}
