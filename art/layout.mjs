// Writes the road of each track, as the game works it out, for the Blender scripts of its lap: `node art/layout.mjs <folder> [track…]`.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

globalThis.localStorage = { getItem: () => null }; // Where the game keeps the last track of the player.
const { TRACKS } = await import('../packages/game/src/world/tracks.js'), { trackLayout } = await import('../packages/game/src/world/track.js');
const [folder, ...only] = process.argv.slice(2), short = (n, digits = 3) => +n.toFixed(digits);

TRACKS.forEach(({ id }, i) => {
  if (only.length && !only.includes(id)) return;
  const { LENGTH, pos, right, grassWidths } = trackLayout(i), triple = (list) => list.map(({ x, y, z }) => [x, y, z].map((n) => short(n, 4)));
  writeFileSync(join(folder, `${id}-lap.json`), JSON.stringify({ length: LENGTH, pos: triple(pos), right: triple(right), left: grassWidths[-1].map((g) => short(g)), rightWidth: grassWidths[1].map((g) => short(g)) }));
  console.log(id, short(LENGTH), 'm');
});
