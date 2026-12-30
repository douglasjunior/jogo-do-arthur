// Fire that comes out of the back of something: a bright core inside a wider orange flame.
import { cone, glow, show } from '../../draw/materials.js';

export function createFlame(parent, radius, z) {
  const flames = [[0xff7a2b, 0.75, 1], [0xffe36a, 0.9, 0.55]].map(([color, opacity, size]) => {
    const e = show(cone(radius, 1), glow(color, opacity), { parent, solid: false });
    e.setLocalEulerAngles(-90, 0, 0);
    return { e, size };
  });
  return (length) => {
    for (const { e, size } of flames) {
      const long = length * (0.45 + size * 0.55);
      e.setLocalScale(size, long, size);
      e.setLocalPosition(0, 0, z - long / 2);
    }
  };
}
