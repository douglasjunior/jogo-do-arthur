// Many small cubes of any color in a single draw: sparks and confetti.
import * as pc from 'playcanvas';
import { device } from './screen.js';
import { flat, show } from './materials.js';

const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const SIDES = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);

export function createCubes(count, [width, height, depth], parent) {
  const mesh = new pc.Mesh(device), spots = new Float32Array(count * 24), colors = new Uint8Array(count * 32).fill(255);
  let repainted = true;
  mesh.clear(true, false);
  mesh.setPositions(spots);
  mesh.setColors32(colors);
  mesh.setIndices(Array.from({ length: count }, (_, i) => SIDES.map((k) => k + i * 8)).flat());
  mesh.update();
  const entity = show(mesh, flat({ emissiveVertexColor: true, vertexColorGamma: true }), { parent, solid: false, always: true });
  return {
    entity,
    paint(i, hex) {
      for (let k = i * 32; k < i * 32 + 32; k += 4) { colors[k] = hex >> 16; colors[k + 1] = (hex >> 8) & 255; colors[k + 2] = hex & 255; }
      repainted = true;
    },
    // The cube turns around x and then around y.
    place(i, { x, y, z }, size, turnX = 0, turnY = 0) {
      const sx = Math.sin(turnX), cx = Math.cos(turnX), sy = Math.sin(turnY), cy = Math.cos(turnY);
      CORNERS.forEach(([a, b, c], n) => {
        const u = a * width * size * 0.5, v = b * height * size * 0.5, w = c * depth * size * 0.5, k = i * 24 + n * 3, v2 = v * cx - w * sx, w2 = v * sx + w * cx;
        spots[k] = x + u * cy + w2 * sy; spots[k + 1] = y + v2; spots[k + 2] = z - u * sy + w2 * cy;
      });
    },
    send() {
      mesh.setPositions(spots);
      if (repainted) mesh.setColors32(colors);
      repainted = false;
      mesh.update(pc.PRIMITIVE_TRIANGLES, false);
    },
  };
}
