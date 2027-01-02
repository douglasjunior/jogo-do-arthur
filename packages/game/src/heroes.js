// The heroes of the game. Their shapes and paint come from Blender (art/).
// Give each new hero a stable English id and add its name to all three language files in src/i18n/.
// Speed and acceleration go from 1 to 5 and add up to 8.
// `kart` is the color behind the face, `kart` and `bumper` paint the rocket of the hero, and the flag has the color of the headlights
// unless it has its own.
export const HEROES = [
  { id: 'nightMonkey', speed: 3, acceleration: 5, colors: { kart: 0x2fb84a, bumper: 0xffd23f, headlight: 0xff2a2a } },
  { id: 'adventurer', speed: 5, acceleration: 3, colors: { kart: 0x3f9b3a, bumper: 0xff6a1f, headlight: 0x3dff5a } },
  { id: 'dinoboy', speed: 4, acceleration: 4, colors: { kart: 0xf7ecd2, bumper: 0x37a83c, headlight: 0xb44dff } },
  { id: 'velocicar', speed: 5, acceleration: 3, colors: { kart: 0xe5372f, bumper: 0x33303f, headlight: 0x2f8bff } },
  { id: 'kartodactyl', speed: 4, acceleration: 4, colors: { kart: 0x7a3fd6, bumper: 0x2f2358, headlight: 0xff8a1f } },
  { id: 'spinokart', speed: 3, acceleration: 5, colors: { kart: 0xffc62b, bumper: 0x175a5c, flag: 0x0b6f6c, headlight: 0x25e6d8 } },
  { id: 'santaClaus', speed: 4, acceleration: 4, colors: { kart: 0xc3141f, bumper: 0x1d7a3e, headlight: 0xffcf3a } },
  { id: 'nutella', speed: 3, acceleration: 5, colors: { kart: 0xff8fc0, bumper: 0xe0243a, headlight: 0xff5cb8 } },
  { id: 'arthur', speed: 4, acceleration: 4, colors: { kart: 0xf6f8fd, bumper: 0xfbfbff, headlight: 0xc6ff1a } },
  { id: 'chester', speed: 5, acceleration: 3, colors: { kart: 0x4a4e60, bumper: 0x23242e, headlight: 0xeaf0ff } },
  { id: 'astrocar', speed: 4, acceleration: 4, colors: { kart: 0x0f7f94, bumper: 0xff8420, headlight: 0x35f0e0 } },
  { id: 'dartkart', speed: 4, acceleration: 4, colors: { kart: 0xeff5ff, bumper: 0xab143c, flag: 0x9c1238, headlight: 0xa8dcff } },
  { id: 'mechamelow', speed: 3, acceleration: 5, colors: { kart: 0xde1928, bumper: 0xde1928, flag: 0xc9a6ff, headlight: 0xffe2a5 } },
];
