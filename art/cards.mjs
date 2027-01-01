// Capture the track screen's flyover at 1920×1200 with the interface hidden.
// Pick a view with more scenery than asphalt. Save privado/copa/hd/<track id>.png.
// Run node art/cards.mjs with cwebp on the path.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const originals = new URL('../privado/copa/hd/', import.meta.url);
const cards = new URL('../packages/game/public/cards/', import.meta.url);
const crops = {
  clouds: [180, 0], candy: [0, 60], blocks: [0, 120], northPole: [90, 60],
  stars: [0, 0], motherboard: [672, 0], waterfalls: [180, 0], mushrooms: [0, 0],
};

mkdirSync(cards, { recursive: true });
for (const [id, [x, y]] of Object.entries(crops)) {
  const source = fileURLToPath(new URL(`${id}.png`, originals));
  const target = fileURLToPath(new URL(`${id}.webp`, cards));
  execFileSync('cwebp', ['-quiet', '-crop', x, y, 1248, 780, '-resize', 480, 300, '-q', 84, source, '-o', target]);
}
