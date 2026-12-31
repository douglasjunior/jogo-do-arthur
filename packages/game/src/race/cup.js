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

// Grid ids stay with their drivers. Only the points change between races.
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
