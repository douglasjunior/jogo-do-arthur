export const NAMES = { missile: 'Míssil', web: 'Teia', trap: 'Caixa falsa', turbo: 'Turbo', turbo3: 'Turbo triplo', giant: 'Gigante', goldenTurbo: 'Turbo dourado', comet: 'Cometa', rocket: 'Foguete', shield: 'Escudo', boomerang: 'Bumerangue' };
// Higher weights make a power more likely to be drawn.
const WEIGHTS = { missile: 20, boomerang: 20, web: 20, trap: 18, turbo: 20, giant: 7 };
// Weights vary by position from first to sixth. Rockets and comets help karts catch up,
// while shields mostly protect the karts in front. The leader never gets the triple or
// golden turbo, second and third almost never do, and the golden one is the rarer of the two in every place.
const WEIGHTS_BY_PLACE = { turbo3: [0, 2, 3, 10, 13, 16], goldenTurbo: [0, 1, 1, 4, 6, 8], rocket: [0, 0, 0, 8, 17, 30], comet: [0, 0, 0, 4, 9, 16], shield: [28, 25, 22, 10, 8, 6] };
export function powerWeight(kind, place, size) {
  const weights = WEIGHTS_BY_PLACE[kind];
  if (!weights) return WEIGHTS[kind];
  const index = (Math.min(place, size) - 1) * (weights.length - 1) / (size - 1);
  const low = Math.floor(index), high = Math.ceil(index);
  return weights[low] + (weights[high] - weights[low]) * (index - low);
}
// Powers that can launch either way and their default directions.
export const DEFAULT_AIM = { missile: 1, boomerang: 1, web: -1, trap: -1 };

export const TYPES = Object.keys(NAMES);

