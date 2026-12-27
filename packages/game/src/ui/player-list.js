import { rankingKey } from '../net/room-screen.js';
import { createPortrait, hasPortrait } from './portrait.js';

const rendered = new WeakMap();

// Shows people by face and name: in seat order while they choose, with a check on who is ready, and by place during the race.
export function renderPlayerList(list, players, ranking) {
  const faces = players.map(({ hero }) => +hasPortrait(hero)).join('');
  const key = faces + (ranking ? rankingKey(players) : JSON.stringify(players.map(({ hero, self, ready }) => [hero?.name, self, ready])));
  if (rendered.get(list) === key) return;
  rendered.set(list, key);
  const ordered = ranking ? [...players].sort((a, b) => a.place - b.place) : players;
  list.replaceChildren(...ordered.map(({ hero, place, self, local, ready }) => {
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
}
