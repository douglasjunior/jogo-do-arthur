export const CUP_LENGTH = 4;
export const CUPS = {
  arthur: ['candy', 'motherboard', 'waterfalls', 'blocks'],
  clouds: ['candy', 'northPole', 'waterfalls', 'clouds'],
  dinosaurs: ['stars', 'blocks', 'northPole', 'waterfalls'],
  stars: ['motherboard', 'clouds', 'northPole', 'stars'],
  mine: [],
};

const POINTS = {
  6: [10, 7, 5, 3, 2, 1],
  10: [15, 12, 10, 8, 6, 5, 4, 3, 2, 1],
};

export function validTracks(tracks, available) {
  return tracks.length === CUP_LENGTH && new Set(tracks).size === CUP_LENGTH && tracks.every((id) => available.includes(id));
}

// A repeat keeps the same field and clears every score.
export function startCup({ id, tracks }, grid) {
  return { id, tracks: [...tracks], index: 0, entrants: grid.map((entry) => ({ ...entry, points: 0 })) };
}

export function scoreRace(cup, order) {
  const points = POINTS[cup.entrants.length];
  const entrants = cup.entrants.map((entry) => ({ ...entry }));
  const table = order.map((id, i) => {
    const gained = points[i];
    entrants[id].points += gained;
    return { id, gained, total: entrants[id].points };
  });
  // Stable sorting keeps the better finish ahead on equal totals.
  table.sort((a, b) => b.total - a.total);
  const index = cup.index + 1;
  return { table, next: index < cup.tracks.length ? { ...cup, index, entrants } : null };
}

export const maxCupPoints = (size, index) => POINTS[size][0] * index;

// Reserve returning seats first, then heroes reclaimed under a new device id.
// The grid describes this race. The cup remembers owners even when a bot fills in.
export function seatCup(cup, people, heroCount) {
  const entrants = cup.entrants.map(({ id, character, points, device, seat }) =>
    device ? { id, character, points, device, seat } : { id, character, points });
  const grid = entrants.map(({ id, character }) => ({ id, character, bot: true }));
  const waiting = new Set(people);
  function assign(entry, person, character, points) {
    const { device, seat, number } = person;
    Object.assign(entry, { device, seat, character, points });
    grid[entry.id] = { id: entry.id, character, device, seat, number };
    waiting.delete(person);
  }
  for (const person of waiting) {
    const own = entrants.find((e) => e.device === person.device && e.seat === person.seat);
    if (own) assign(own, person, own.character, own.points);
  }
  for (const person of waiting) {
    const match = entrants.find((e) => e.character === person.character && grid[e.id].bot);
    if (match) assign(match, person, match.character, match.device ? match.points : 0);
  }
  for (const person of waiting) {
    // A full field can run out of original rivals after several changes of players.
    const vacant = entrants.filter((e) => grid[e.id].bot);
    const rivals = vacant.filter((e) => !e.device);
    const entry = (rivals.length ? rivals : vacant).sort((a, b) => a.points - b.points)[0];
    let character = person.character;
    while (entrants.some((e) => e.character === character)) character = (character + 1) % heroCount;
    assign(entry, person, character, 0);
  }
  return { cup: { ...cup, entrants }, grid };
}
