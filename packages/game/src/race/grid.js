// The starting grid: rivals ahead so the people get to overtake them.

export const KART_COUNTS = [6, 10];
export const [DEFAULT_KARTS, MAX_KARTS] = KART_COUNTS;

export function kartCount(choice, people) {
  return people > DEFAULT_KARTS ? MAX_KARTS : choice;
}

export function startPosition(id, roadHalfWidth) {
  return { s: -6 - id * 4, d: ((id % 3) - 1) * roadHalfWidth * 0.52 };
}

// Shuffles a copy so the original list keeps its order.
export function shuffle(list, random = Math.random) {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

// People are objects with a character index, in grid order. Rivals are drawn from the characters nobody picked.
// Each entry's id is its place on the grid.
export function buildGrid(people, characters, size, random = Math.random) {
  const taken = people.map((p) => p.character), free = [];
  for (let c = 0; c < characters; c++) if (!taken.includes(c)) free.push(c);
  const rivals = shuffle(free, random).slice(0, size - people.length).map((character) => ({ character, bot: true }));
  return [...rivals, ...people].map((entry, id) => ({ ...entry, id }));
}
