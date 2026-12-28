// The look decides how everything is drawn, and nothing about how the game plays.
// The rest of the game only says what a thing is made of. The address chooses the look: ?new opens the new one.
import { classic } from './classic.js';

export const look = classic;

// What a part is made of when it does not say so itself. A builder sets it for everything it makes.
let current = 'plastic';
export function madeOf(finish, build) {
  const before = current;
  current = finish;
  try { return build(); } finally { current = before; }
}
export const currentFinish = () => current;

// The one way to make a lit material. It takes the Three.js options and a finish: plastic, rubber, metal, cloth, skin,
// road, foliage, cloud or gold.
export function surface({ finish = current, ...options } = {}) {
  const material = look.surface(finish, options);
  material.userData.finish = finish;
  // Parts that only have a color can merge into one mesh.
  material.userData.plain = Object.keys(options).every((name) => name === 'color');
  return material;
}
