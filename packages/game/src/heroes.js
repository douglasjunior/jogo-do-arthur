// THE GAME'S HEROES
// Give each new hero a stable English id and add its name to all three language files in src/i18n/.
// Speed and acceleration each range from 1 to 5. They add up to 8 for heroes and 7 for bots.
// Colors use hexadecimal notation. For example, 0xff0000 is red.
export const HEROES = [
  {
    id: 'nightMonkey',
    speed: 3, acceleration: 5,
    colors: { clothing: 0x1f6fe5, accentDetail: 0xe8283c, accent: 0xffd23f, skin: 0xe0a578, hair: 0x4a2c1d, kart: 0x2fb84a, bumper: 0xffd23f, wheel: 0xe8283c, hub: 0x1f6fe5, headlight: 0xff2a2a },
    decal: true,   // A smiling portrait on the hood. 'sword' uses the crystal sword.
    webs: true,    // Spiderwebs painted on the kart.
    kit: 'web', wheels: 'web', // The kart's shape details and its wheels. See kart/kits.js and kart/wheels.js.
    round: true,   // Uses spheres. With this off, the driver is made of blocks.
    power: null,
  },
  {
    id: 'adventurer',
    speed: 5, acceleration: 3,
    colors: { clothing: 0x6cc8ff, stripe: 0xffffff, pants: 0x4b3a78, accentDetail: 0xf2b48a, accent: 0xff7a1f, skin: 0xf2b48a, hair: 0x1f1b2e, eyes: 0x2c8f5a, kart: 0x3f9b3a, bumper: 0xff6a1f, wheel: 0xffd23f, hub: 0xff6a1f, headlight: 0x3dff5a },
    shortSleeves: true,
    camouflaged: [0x2f7d34, 0x15171a, 0x7ed957, 0x15171a, 0x1f5527], // Green, black, light green, and dark green squares.
    decal: 'sword',
    kit: 'blocks', wheels: 'blocks',
    power: null,
  },
  {
    id: 'dinoboy',
    speed: 4, acceleration: 4,
    colors: { clothing: 0x4fc24a, accentDetail: 0x37a83c, accent: 0x1f7a35, belly: 0xe3f3a6, skin: 0xffcfa6, hair: 0x5b3520, kart: 0xf7ecd2, bumper: 0x37a83c, wheel: 0xfff1c9, hub: 0x37a83c, headlight: 0xb44dff },
    dino: true,      // Tyrannosaurus costume with an open mouth framing the driver's face.
    egg: [0xf7ecd2, 0xeadbb8, 0xb08d62, 0x7d6244], // Eggshell paint with a shell color, shadows, speckles, and cracks.
    decal: 'footprint',
    kit: 'egg', wheels: 'footprint',
    round: true,
    power: null,
  },
  {
    id: 'velocicar',
    speed: 5, acceleration: 3,
    colors: { clothing: 0xcda06c, accentDetail: 0xb58a58, accent: 0x74492a, belly: 0xf6e3bd, claw: 0x241a16, eyes: 0xffb81f, kart: 0xe5372f, bumper: 0x33303f, wheel: 0xff9a2e, hub: 0x33303f, headlight: 0x2f8bff },
    raptor: true,    // A velociraptor with scaly skin and a tail.
    kit: 'claws', wheels: 'claws',
    striped: [0xe5372f, 0x8a1a20], // Background and stripe colors for striped paint.
    scratchColors: [0x4d0d12, 0xe9edf4], // Shadow and exposed metal colors for scratches.
    round: true,
    power: null,
  },
  {
    id: 'kartodactyl',
    speed: 4, acceleration: 4,
    colors: { clothing: 0xff8a2b, accentDetail: 0xf07418, accent: 0xc23a1c, belly: 0xffe7b8, wing: 0xffc27a, bone: 0xcf4f12, beak: 0xffd873, claw: 0x3a2418, eyes: 0xffe04a, kart: 0x7a3fd6, bumper: 0x2f2358, wheel: 0xffb02e, hub: 0x2f2358, headlight: 0xff8a1f },
    ptero: true,     // A pterodactyl with wings half open and hands on the wheel.
    decal: 'flight',
    kit: 'flight', wheels: 'propeller',
    round: true,
    power: null,
  },
  {
    id: 'spinokart',
    speed: 3, acceleration: 5,
    colors: { clothing: 0x2f9a94, accentDetail: 0x27827f, accent: 0x14504f, belly: 0xe9f0c8, sail: 0xff7a2b, sailTip: 0xd92b3a, claw: 0x20242e, eyes: 0xffd21f, kart: 0xffc62b, bumper: 0x175a5c, wheel: 0x3fd0c4, hub: 0x175a5c, headlight: 0x25e6d8, flag: 0x0b6f6c },
    spino: true,     // A spinosaurus with a sail on its back.
    proportions: { high: 0.32, wide: 0.17, thick: 1.35, head: 1.12 }, // Larger and stockier than the other drivers.
    kit: 'fins', wheels: 'studs',
    striped: [0xffc62b, 0xf08a1c],
    round: true,
    power: null,
  },
  {
    id: 'santaClaus',
    speed: 4, acceleration: 4,
    colors: { clothing: 0xd8202c, accentDetail: 0xf7f7fc, fur: 0xffffff, skin: 0xf7c4a3, boot: 0x20202c, gold: 0xf5b52e, sack: 0x9c6a3a, kart: 0xc3141f, bumper: 0x1d7a3e, wheel: 0xf5b52e, hub: 0x1d7a3e, headlight: 0xffcf3a },
    santa: true,
    sleigh: true,     // A sleigh-shaped kart with skis and a bag of presents.
    proportions: { high: 0.06, wide: 0.08, thick: 1.25 },
    decal: 'snowflake',
    round: true,
    power: null,
  },
  {
    id: 'nutella',
    speed: 3, acceleration: 5,
    colors: { clothing: 0xfaf1e0, honey: 0xe2cda6, shadow: 0xa8977f, skin: 0xd9a377, accentDetail: 0xb87445, accent: 0xe0243a, ribbon: 0xff8fa8, gold: 0xf5c14e, stone: 0x0f7a4c, kart: 0xff8fc0, bumper: 0xe0243a, wheel: 0xfff1e0, hub: 0xe0243a, headlight: 0xff5cb8 },
    shihtzu: true,   // A dog with long ears, a mustache, and a bow with a green gem.
    shortSleeves: true, // The paws are caramel and the rest of the fur is cream.
    decal: 'paw',
    kit: 'paw', wheels: 'paw',
    round: true,
    power: null,
  },
  {
    id: 'arthur',
    speed: 4, acceleration: 4,
    colors: { clothing: 0xfbfbff, collar: 0xe3e7f2, stripe: 0x1f5fe0, accentDetail: 0xfbcdaa, skin: 0xfbcdaa, blush: 0xf0a68c, cheek: 0xfcc6a5, lip: 0xd98f84, hair: 0x453023, hairLock: 0x5c4231, eyebrow: 0x6b4d3a, eyes: 0x231a1c, iris: 0x4a2f22, fold: 0xd9a083, bamboo: 0xc9d45a, bambooKnot: 0x7f9a2c, kart: 0xf6f8fd, bumper: 0xfbfbff, seam: 0xb9c2d6, rail: 0x1f5fe0, wheel: 0xfbfbff, hub: 0x1f5fe0, headlight: 0xc6ff1a },
    proportions: { high: 0.1 },
    wheels: 'belt',
    judoFighter: true,    // Judo fighter in a white uniform with a blue belt.
    kimono: [0xf3f5fa, 0xdde2ec, 0xffffff], // Fabric, shadow, and weave highlights for the judo uniform paint.
    decal: 'sun', decalSize: 0.86, // A red circle like the one on Japan's flag.
    round: true,
    power: null,
  },
  {
    id: 'chester',
    speed: 5, acceleration: 3,
    colors: { clothing: 0x1b1b22, accentDetail: 0xf3c3a0, skin: 0xf3c3a0, blush: 0xe2a183, lip: 0xc77f72, hair: 0xffe98f, tip: 0xfff8d2, root: 0xd9b04c, shaved: 0x8b6a55, eyebrow: 0x4d3527, eyes: 0x1c1416, iris: 0x4a2d1c, fold: 0xcf987a, pants: 0x343a52, boot: 0x17171d, metal: 0xd5dae6, graphic: 0xe8332a, kart: 0x4a4e60, bumper: 0x23242e, rail: 0xd8262c, wheel: 0xd5dae6, hub: 0xd8262c, headlight: 0xeaf0ff },
    proportions: { high: 0.16, thick: 0.92 },
    wheels: 'record',
    rocker: true,  // Bleached mohawk, black shirt, and a kart with a guitar and speakers.
    tattoo: true,  // Flames on the forearms and hands.
    shortSleeves: true,
    decal: 'lightning',
    round: true,
    power: null,
  },
  {
    id: 'astrocar',
    speed: 4, acceleration: 4,
    colors: { clothing: 0xf4f6fc, accentDetail: 0x7390bc, joint: 0xff8420, visor: 0xf5b326, boot: 0x5f7090, trim: 0x17b8b0, kart: 0x0f7f94, bumper: 0xff8420, wheel: 0xf6f1e2, hub: 0x17b8b0, headlight: 0x35f0e0 },
    wheels: 'rover',
    astronaut: true, // White space suit, golden visor, and a rocket kart with toy cannons.
    hull: [0xf6f1e2, 0xe6e0cd, 0xfdfbf2, 0xa9a594, 0xff8420, 0x17b8b0], // Three plate whites, seams, and two patch colors.
    round: true,
    power: null,
  },
];

// Bots fill the extra slots. Each added hero displaces the last bot still in the roster.
const bot = (id, speed, clothing, kart) => ({
  id, speed, acceleration: 7 - speed, colors: { clothing, accentDetail: 0x37415c, belly: 0xffffff, kart, wheel: 0xffffff }, antennas: true,
});
export const BOTS = [
  bot('can', 3, 0xb7c2d6, 0x5a6785),
  bot('pudding', 4, 0xc58bff, 0x8a3fd1),
  bot('beep', 4, 0xff6b81, 0xd92f52),
  bot('bolt', 3, 0x4cc3ff, 0x1f74d1),
  bot('popcorn', 4, 0xffd23f, 0xe58a00),
];

// The roster for character selection and racing.
const SLOTS = 7;
export const CHARACTERS = [...HEROES, ...BOTS.slice(0, Math.max(0, SLOTS - HEROES.length))];
