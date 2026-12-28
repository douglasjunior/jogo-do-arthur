// The look decides how everything is drawn, and nothing about how the game plays.
// The rest of the game only says what a thing is made of. The address can ask for the legacy look with ?legacy.
import * as THREE from 'three';
import { legacy } from './legacy.js';
import { toy } from './toy.js';

export const look = new URLSearchParams(globalThis.location?.search).has('legacy') ? legacy : toy;

// A shader with colors of its own writes them as they should appear on the screen, and then includes this.
THREE.ShaderChunk.screen_color = look.screenColor;

// What a part is made of when it does not say so itself. A builder sets it for everything it makes.
let current = 'plastic';
export function madeOf(finish, build) {
  const before = current;
  current = finish;
  try { return build(); } finally { current = before; }
}

export const finishInUse = () => current;

// The one way to make a lit material. It takes the Three.js options and a finish: plastic, vinyl, rubber, metal, gold,
// cloth, felt, cotton, stone or road. A `detail` draws more on top of the finish: `compile` changes the program, and `key` names it.
export function surface({ finish = current, detail, ...options } = {}) {
  const material = look.surface(finish, options);
  if (detail) {
    const { onBeforeCompile } = material;
    material.onBeforeCompile = (program) => { onBeforeCompile(program); detail.compile(program); };
    material.customProgramCacheKey = () => detail.key;
  }
  material.userData.finish = finish;
  // Parts that only have a color can merge into one mesh.
  material.userData.plain = !detail && Object.keys(options).every((name) => name === 'color');
  return material;
}
