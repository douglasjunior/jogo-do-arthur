import { rankingKey } from '../net/room-screen.js';

const rendered = new WeakMap();

export const clothingColor = (hero) => `#${hero.colors.clothing.toString(16).padStart(6, '0')}`;

export function renderPlayerList(list, players, ranking) {
  const key = ranking ? rankingKey(players) : JSON.stringify(players.map(({ hero, self }) => [hero?.name, self]));
  if (rendered.get(list) === key) return;
  rendered.set(list, key);
  const ordered = ranking ? [...players].sort((a, b) => a.place - b.place) : players;
  list.replaceChildren(...ordered.map(({ hero, number, place, self, local }) => {
    const li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('span');
    dot.style.background = hero ? clothingColor(hero) : '';
    name.textContent = ranking ? `${place}º Jogador ${number}` : hero?.name ?? 'Escolhendo…';
    li.append(dot, name);
    if (self) li.append(' você');
    if (local) li.classList.add('self');
    return li;
  }));
}
