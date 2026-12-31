// The first coordinate of the picture runs downstream, even where the water turns over the lip.
import * as pc from 'playcanvas';
import { flat } from '../draw/materials.js';

export function createWater(picture, bands, haze, threads) {
  const water = { emissiveMap: picture, emissiveVertexColor: true, cull: pc.CULLFACE_NONE };
  const clear = { ...water, blendType: pc.BLEND_NORMAL, depthWrite: false };
  // Red is how solid the water is.
  const spray = { ...clear, emissiveMap: bands, opacityMap: bands, opacityMapChannel: 'r' };
  // Thin water is brighter than the deep fall beside it, or it turns muddy over the brown rock.
  const curtain = { ...clear, emissiveVertexColor: false, opacityMap: threads, opacityMapChannel: 'r', opacityVertexColor: true, opacityVertexColorChannel: 'r', emissiveIntensity: 1.7 };
  const looks = {
    river: flat(water),
    fall: flat(water),
    veil: flat(curtain),
    front: flat(curtain),
    foam: flat({ ...curtain, emissiveMap: null, opacityMapChannel: 'g', emissiveIntensity: 1.15 }),
    spray: flat({ ...spray, opacity: 0.36, emissiveIntensity: 1.6 }),
    mist: flat({ ...water, emissiveMap: haze }),
  };
  function drift(look, offset) {
    look.emissiveMapOffset.x = offset;
    if (look.opacityMap) look.opacityMapOffset.x = offset;
    look.update();
  }
  function move(time) {
    const current = 2 - (time * 0.29) % 1, falling = 2 - (time * 0.85) % 1;
    drift(looks.river, current);
    drift(looks.fall, falling);
    drift(looks.veil, falling);
    drift(looks.front, 2 - (time * 0.75) % 1); // Nearer water passes faster.
    drift(looks.foam, 2 + (time * 0.12) % 1); // It rolls away from the water.
    drift(looks.spray, 2 + (time * 0.16) % 1);
    drift(looks.mist, 2 - (time * 0.015) % 1);
  }
  move(0);
  return {
    ground: (name) => looks[name.split('-')[0]],
    move,
    free() { for (const look of Object.values(looks)) look.destroy(); },
  };
}
