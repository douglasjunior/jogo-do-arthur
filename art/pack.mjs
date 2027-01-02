// Packs what Blender made into the files of the game: `node art/pack.mjs <folder of the scripts> [name…]`.
// Pictures become KTX2, which stays compressed in the memory of the device. It needs `ktx` of KTX-Software, from ~/tools/ktx or the KTX variable.
// Colors use the smallest kind. Relief and shine use the precise one, because errors there show as stains of light, and half the size.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const [folder, ...only] = process.argv.slice(2);
const ktx = process.env.KTX ?? join(homedir(), 'tools/ktx/bin/ktx'), models = new URL('../packages/game/src/models/', import.meta.url).pathname, work = mkdtempSync(join(tmpdir(), 'pack-'));
const run = (...args) => execFileSync(ktx, args, { stdio: 'inherit' });
const kilobytes = (data) => `${Math.round(data.length / 1024)} KB`;

const SMALL = ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '230'], PRECISE = ['--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '0.75', '--zstd', '18'];
const TIGHTER = PRECISE.with(PRECISE.indexOf('--uastc-rdo-l') + 1, '2');
const KINDS = {
  shade: { format: 'R8G8B8_UNORM', transfer: 'linear', how: SMALL },
  color: { format: 'R8G8B8_SRGB', transfer: 'srgb', how: SMALL },
  smooth: { format: 'R8G8B8_SRGB', transfer: 'srgb', how: PRECISE }, // For long gradients, where the small kind shows steps.
  relief: { format: 'R8G8B8_UNORM', transfer: 'linear', how: [...PRECISE, '--normalize'], largest: 1024 },
  shine: { format: 'R8G8B8_UNORM', transfer: 'linear', how: PRECISE, largest: 1024 },
  // The karts, which are most of the download of a race. Blender draws them larger, which smooths the edges.
  'kart-color': { format: 'R8G8B8_SRGB', transfer: 'srgb', how: SMALL, largest: 2048 },
  'kart-relief': { format: 'R8G8B8_UNORM', transfer: 'linear', how: [...TIGHTER, '--normalize'], largest: 1024 },
  'kart-shine': { format: 'R8G8B8_UNORM', transfer: 'linear', how: TIGHTER, largest: 512 },
};
const kindOf = (name) => {
  const [, kart, kind] = /(-body|-wheel)?-(color|relief|shine)$/.exec(name) ?? [];
  return kind ? `${kart ? 'kart-' : ''}${kind}` : 'color';
};

function pack(name, kind) {
  const png = join(folder, `${name}.png`), out = join(work, `${name}.ktx2`), { format, transfer, how, largest } = KINDS[kind];
  const width = readFileSync(png).readUInt32BE(16), size = largest < width ? ['--width', `${largest}`, '--height', `${largest}`] : [];
  run('create', '--format', format, '--assign-tf', transfer, '--assign-primaries', 'bt709', '--generate-mipmap', ...size, ...how, png, out);
  return readFileSync(out);
}

// Replaces the pictures inside a model.
function packModel(name) {
  const file = readFileSync(join(folder, `${name}.glb`)), length = file.readUInt32LE(12), json = JSON.parse(file.subarray(20, 20 + length)), old = file.subarray(28 + length);
  const pictures = new Map((json.images ?? []).map(({ name: picture, bufferView }) => [bufferView, pack(picture, kindOf(picture))])), parts = [];
  let at = 0;
  json.bufferViews.forEach((view, i) => {
    const data = pictures.get(i) ?? old.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength), gap = Buffer.alloc(-data.length & 3);
    Object.assign(view, { byteOffset: at, byteLength: data.length });
    parts.push(data, gap);
    at += data.length + gap.length;
  });
  json.buffers[0].byteLength = at;
  for (const image of json.images ?? []) image.mimeType = 'image/ktx2';
  for (const texture of json.textures ?? []) {
    texture.extensions = { KHR_texture_basisu: { source: texture.extensions?.EXT_texture_webp?.source ?? texture.source } };
    delete texture.source;
  }
  if (json.textures) for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = [...(json[key] ?? []).filter((n) => n !== 'EXT_texture_webp'), 'KHR_texture_basisu'];
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]), numbers = (...n) => Buffer.from(Uint32Array.from(n).buffer);
  return Buffer.concat([numbers(0x46546c67, 2, 28 + head.length + at, head.length, 0x4e4f534a), head, numbers(at, 0x004e4942), ...parts]);
}

// A small copy for what the game draws on a canvas.
function copy(name, width, height) {
  const out = join(work, `${name}.webp`);
  execFileSync('cwebp', ['-quiet', '-q', '88', '-resize', `${width}`, `${height}`, join(folder, `${name}.png`), '-o', out]);
  return readFileSync(out);
}

const FILES = {
  'dinoboy.glb': () => packModel('dinoboy'),
  'santaClaus.glb': () => packModel('santaClaus'),
  'kartodactyl.glb': () => packModel('kartodactyl'),
  'spinokart.glb': () => packModel('spinokart'),
  'nutella.glb': () => packModel('nutella'),
  'velocicar.glb': () => packModel('velocicar'),
  'chester.glb': () => packModel('chester'),
  'arthur.glb': () => packModel('arthur'),
  'astrocar.glb': () => packModel('astrocar'),
  'dartkart.glb': () => packModel('dartkart'),
  'nightMonkey.glb': () => packModel('nightMonkey'),
  'adventurer.glb': () => packModel('adventurer'),
  'mechamelow.glb': () => packModel('mechamelow'),
  'items.glb': () => packModel('items'),
  'podium-clouds.glb': () => packModel('podium-clouds'),
  'podium-candy.glb': () => packModel('podium-candy'),
  'podium-blocks.glb': () => packModel('podium-blocks'),
  'podium-northPole.glb': () => packModel('podium-northPole'),
  'podium-stars.glb': () => packModel('podium-stars'),
  'podium-motherboard.glb': () => packModel('podium-motherboard'),
  'candy-shade.ktx2': () => pack('candy-shade', 'shade'),
  'candy-lap.glb': () => packModel('candy-lap'),
  'candy-sweets.json': () => readFileSync(join(folder, 'candy-sweets.json')),
  'sweets-near.glb': () => packModel('sweets-near'),
  'sweets-near.ktx2': () => pack('sweets-near', 'color'),
  'sweets-far.glb': () => packModel('sweets-far'),
  'sweets-far.ktx2': () => pack('sweets-far', 'color'),
  'candy-sky.ktx2': () => pack('candy-sky', 'smooth'),
  'candy-reflection.webp': () => copy('candy-sky', 1024, 512), // What the karts reflect.
  'stars-shade.ktx2': () => pack('stars-shade', 'shade'),
  'stars-lap.glb': () => packModel('stars-lap'),
  'stars-things.json': () => readFileSync(join(folder, 'stars-things.json')),
  'outpost-near.glb': () => packModel('outpost-near'),
  'outpost-near.ktx2': () => pack('outpost-near', 'color'),
  'outpost-far.glb': () => packModel('outpost-far'),
  'outpost-far.ktx2': () => pack('outpost-far', 'color'),
  'outpost-lamps.glb': () => packModel('outpost-lamps'),
  'stars-sky.ktx2': () => pack('stars-sky', 'smooth'),
  'stars-reflection.webp': () => copy('stars-sky', 1024, 512),
  'motherboard-shade.ktx2': () => pack('motherboard-shade', 'shade'),
  'motherboard-lap.glb': () => packModel('motherboard-lap'),
  'motherboard-things.json': () => readFileSync(join(folder, 'motherboard-things.json')),
  'motherboard-board.ktx2': () => pack('motherboard-board', 'color'),
  'computer-near.glb': () => packModel('computer-near'),
  'computer-near.ktx2': () => pack('computer-near', 'color'),
  'computer-far.glb': () => packModel('computer-far'),
  'computer-far.ktx2': () => pack('computer-far', 'color'),
  'computer-lamps.glb': () => packModel('computer-lamps'),
  'motherboard-room.ktx2': () => pack('motherboard-room', 'smooth'),
  'motherboard-sky.ktx2': () => pack('motherboard-sky', 'smooth'),
  'motherboard-reflection.webp': () => copy('motherboard-mirror', 1024, 512),
  'northPole-shade.ktx2': () => pack('northPole-shade', 'shade'),
  'northPole-lap.glb': () => packModel('northPole-lap'),
  'northPole-things.json': () => readFileSync(join(folder, 'northPole-things.json')),
  'village-near.glb': () => packModel('village-near'),
  'village-near.ktx2': () => pack('village-near', 'color'),
  'village-far.glb': () => packModel('village-far'),
  'village-far.ktx2': () => pack('village-far', 'color'),
  'village-lamps.glb': () => packModel('village-lamps'),
  'northPole-sky.ktx2': () => pack('northPole-sky', 'smooth'),
  'northPole-reflection.webp': () => copy('northPole-mirror', 1024, 512),
  'clouds-shade.ktx2': () => pack('clouds-shade', 'shade'),
  'clouds-lap.glb': () => packModel('clouds-lap'),
  'clouds-things.json': () => readFileSync(join(folder, 'clouds-things.json')),
  'kingdom-near.glb': () => packModel('kingdom-near'),
  'kingdom-near.ktx2': () => pack('kingdom-near', 'color'),
  'kingdom-far.glb': () => packModel('kingdom-far'),
  'kingdom-far.ktx2': () => pack('kingdom-far', 'color'),
  'kingdom-lamps.glb': () => packModel('kingdom-lamps'),
  'clouds-sky.ktx2': () => pack('clouds-sky', 'smooth'),
  'clouds-reflection.webp': () => copy('clouds-sky', 1024, 512),
  'podium-mushrooms.glb': () => packModel('podium-mushrooms'),
  'mushrooms-shade.ktx2': () => pack('mushrooms-shade', 'shade'),
  'mushrooms-lap.glb': () => packModel('mushrooms-lap'),
  'mushrooms-things.json': () => readFileSync(join(folder, 'mushrooms-things.json')),
  'town-near.glb': () => packModel('town-near'),
  'town-far.glb': () => packModel('town-far'),
  'town-lamps.glb': () => packModel('town-lamps'),
  'mushrooms-sky.ktx2': () => pack('mushrooms-sky', 'smooth'),
  'mushrooms-reflection.webp': () => copy('mushrooms-sky', 1024, 512),
  'podium-waterfalls.glb': () => packModel('podium-waterfalls'),
  'waterfalls-haze.ktx2': () => pack('waterfalls-haze', 'smooth'),
  'waterfalls-threads.ktx2': () => pack('waterfalls-threads', 'smooth'),
  'waterfalls-sheet.ktx2': () => pack('waterfalls-sheet', 'smooth'),
  'waterfalls-current.ktx2': () => pack('waterfalls-current', 'smooth'),
  'waterfalls-shade.ktx2': () => pack('waterfalls-shade', 'shade'),
  'waterfalls-lap.glb': () => packModel('waterfalls-lap'),
  'waterfalls-things.json': () => readFileSync(join(folder, 'waterfalls-things.json')),
  'citadel-near.glb': () => packModel('citadel-near'),
  'citadel-near.ktx2': () => pack('citadel-near', 'color'),
  'citadel-far.glb': () => packModel('citadel-far'),
  'citadel-far.ktx2': () => pack('citadel-far', 'color'),
  'citadel-lamps.glb': () => packModel('citadel-lamps'),
  'waterfalls-sky.ktx2': () => pack('waterfalls-sky', 'smooth'),
  'waterfalls-reflection.webp': () => copy('waterfalls-sky', 1024, 512),
  'blocks-shade.ktx2': () => pack('blocks-shade', 'shade'),
  'blocks-lap.glb': () => packModel('blocks-lap'),
  'blocks-things.json': () => readFileSync(join(folder, 'blocks-things.json')),
  'meadow-near.glb': () => packModel('meadow-near'),
  'meadow-near.ktx2': () => pack('meadow-near', 'color'),
  'meadow-far.glb': () => packModel('meadow-far'),
  'meadow-far.ktx2': () => pack('meadow-far', 'color'),
  'meadow-lamps.glb': () => packModel('meadow-lamps'),
  'blocks-sky.ktx2': () => pack('blocks-sky', 'smooth'),
  'blocks-reflection.webp': () => copy('blocks-sky', 1024, 512),
};
for (const [file, make] of Object.entries(FILES)) {
  if (only.length && !only.some((name) => file.startsWith(name))) continue;
  const data = make();
  writeFileSync(join(models, file), data);
  console.log(file, kilobytes(data));
}
