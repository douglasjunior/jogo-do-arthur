// Luck that repeats: the same seed gives the same numbers on every device.
export function createSeededRandom(seed) {
  const luck = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Object.assign(luck, { between: (a, b) => a + (b - a) * luck(), one: (list) => list[Math.floor(luck() * list.length)] });
}
