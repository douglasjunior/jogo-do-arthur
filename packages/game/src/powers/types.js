export const NAMES = {
  missile: 'Míssil', missile3: 'Míssil triplo', boomerang: 'Bumerangue', boomerang3: 'Bumerangue triplo',
  web: 'Teia', trap: 'Caixa falsa', turbo: 'Turbo', turbo3: 'Turbo triplo', goldenTurbo: 'Turbo dourado',
  giant: 'Gigante', comet: 'Cometa', rocket: 'Foguete', shield: 'Escudo',
};

// Weaker and defensive powers favor the front, while stronger ones help karts catch up.
const WEIGHTS_BY_PLACE = {
  missile: [10, 24, 20, 14, 8, 4],
  missile3: [0, 0, 4, 9, 9, 5],
  boomerang: [22, 20, 16, 10, 6, 3],
  boomerang3: [0, 5, 10, 9, 5, 2],
  web: [30, 20, 16, 10, 6, 3],
  trap: [28, 18, 13, 8, 4, 2],
  turbo: [8, 18, 22, 20, 14, 8],
  turbo3: [0, 3, 8, 14, 18, 18],
  goldenTurbo: [0, 0, 2, 6, 10, 14],
  giant: [0, 3, 7, 10, 9, 6],
  comet: [0, 0, 1, 5, 12, 18],
  rocket: [0, 0, 0, 4, 14, 28],
  shield: [28, 22, 14, 8, 4, 2],
};
export function powerWeight(kind, place, size) {
  const weights = WEIGHTS_BY_PLACE[kind];
  const index = (Math.min(place, size) - 1) * (weights.length - 1) / (size - 1);
  const low = Math.floor(index), high = Math.ceil(index);
  return weights[low] + (weights[high] - weights[low]) * (index - low);
}

export const MULTI_USE = { turbo3: 'turbo', boomerang3: 'boomerang', missile3: 'missile' };
export const isOrbitPower = (kind) => kind === 'boomerang3' || kind === 'missile3';
export const orbitInterrupted = (k) => k.finished || k.tumble > 0 || k.squashed > 0;
export const hasOrbit = (k) => k.orbitStartedAt !== undefined && !orbitInterrupted(k);

// Powers that can launch either way and their default directions.
export const DEFAULT_AIM = { missile: 1, missile3: 1, boomerang: 1, boomerang3: 1, web: -1, trap: -1 };

export const TYPES = Object.keys(NAMES);
