import { DEFAULT_KARTS } from '../race/grid.js';
import { rankingKey } from '../net/room-screen.js';
import { createPing, updatePing } from './ping.js';
import { createPortrait, hasPortrait } from './portrait.js';

const rendered = new WeakMap(); // The key of what each list shows and the ping of each of its people.

// Shows people by face and name: in seat order while they choose, with a check on who is ready, and by place during the race.
// Everyone but the people on this device comes with the ping between the two devices.
export function renderPlayerList(list, players, ranking, pingOf) {
  const faces = players.map(({ hero }) => +hasPortrait(hero)).join('');
  const key = faces + (ranking ? rankingKey(players) : JSON.stringify(players.map(({ hero, self, ready }) => [hero?.name, self, ready])));
  if (rendered.get(list)?.key !== key) rendered.set(list, { key, pings: fill(list, players, ranking) });
  const { pings } = rendered.get(list);
  players.forEach((player, i) => { if (pings[i]) updatePing(pings[i], pingOf(player)); });
}
function fill(list, players, ranking) {
  const pings = [];
  const ordered = ranking ? [...players].sort((a, b) => a.place - b.place) : players;
  list.classList.toggle('full-grid', players.length > DEFAULT_KARTS);
  if (ranking) list.style.setProperty('--ranking-rows', Math.ceil(players.length / 2));
  list.replaceChildren(...ordered.map((player) => {
    const { hero, place, self, local, ready } = player;
    const li = document.createElement('li'), name = document.createElement('span');
    if (ranking) {
      const position = document.createElement('b');
      position.textContent = `${place}º`;
      li.append(position);
    }
    name.textContent = hero?.name ?? 'Escolhendo…';
    li.append(createPortrait(hero), name);
    // The highlighted row already shows who this is, so the check takes the place of the word.
    if (self && !ready) {
      const you = document.createElement('small');
      you.textContent = 'você';
      li.append(you);
    }
    if (!self && !local) li.append(pings[players.indexOf(player)] = createPing());
    if (ready) {
      const check = document.createElement('i');
      check.className = 'check';
      check.textContent = '✓';
      check.setAttribute('role', 'img');
      check.setAttribute('aria-label', 'pronto');
      li.append(check);
    }
    if (self || local) li.classList.add('self');
    return li;
  }));
  return pings;
}
