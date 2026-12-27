import { box, addMesh } from './parts.js';

// Block driver for robots and boxy heroes.
export function blockDriver(p, head, h) {
  const c = h.colors;
  addMesh(p, box(1.05, 1.0, 0.75), c.clothing, 0, 0.6, 0);
  if (h.antennas) addMesh(p, box(0.7, 0.75, 0.12), c.belly, 0, 0.6, 0.36);
  if (h.antennas) {
    addMesh(head, box(1.35, 1.1, 1.1), c.clothing, 0, 0, 0);
    addMesh(head, box(1.1, 0.55, 0.12), 0x222a44, 0, 0.05, 0.54);
    for (const x of [-0.25, 0.25]) addMesh(head, box(0.2, 0.28, 0.1), 0x7dffea, x, 0.05, 0.6);
    addMesh(head, box(0.1, 0.5, 0.1), c.accentDetail, 0, 0.75, 0);
    addMesh(head, box(0.28, 0.28, 0.28), 0xffd23f, 0, 1.05, 0);
  } else {
    // Block figure with a striped shirt and a cube on its chest.
    addMesh(p, box(1.09, 0.3, 0.79), c.stripe, 0, 0.66, 0);
    const smallCube = addMesh(p, box(0.3, 0.3, 0.1), c.accent, 0, 0.66, 0.4);
    smallCube.rotation.z = Math.PI / 4;
    addMesh(p, box(0.5, 0.16, 0.5), c.skin, 0, 1.12, 0);

    // Face.
    addMesh(head, box(1.26, 1.16, 1.12), c.skin, 0, 0, 0);
    for (const x of [-1, 1]) {
      addMesh(head, box(0.26, 0.3, 0.06), 0xffffff, x * 0.29, 0.06, 0.55);
      addMesh(head, box(0.16, 0.24, 0.06), c.eyes, x * 0.27, 0.05, 0.58);
      addMesh(head, box(0.07, 0.08, 0.06), 0xffffff, x * 0.27 + 0.03, 0.12, 0.595);
      addMesh(head, box(0.28, 0.08, 0.08), c.hair, x * 0.3, 0.3, 0.55);
      addMesh(head, box(0.12, 0.26, 0.26), c.skin, x * 0.67, 0, 0.02);
      addMesh(head, box(0.1, 0.1, 0.06), 0x8a3b32, x * 0.2, -0.24, 0.55); // Corners of the smile.
    }
    addMesh(head, box(0.34, 0.1, 0.06), 0x8a3b32, 0, -0.31, 0.55);

    // Hair with a side-swept quiff.
    addMesh(head, box(1.36, 0.34, 1.22), c.hair, 0, 0.6, -0.04);
    addMesh(head, box(1.36, 0.9, 0.3), c.hair, 0, 0.2, -0.5);
    for (const x of [-0.64, 0.64]) addMesh(head, box(0.14, 0.4, 0.66), c.hair, x, 0.36, -0.2);
    addMesh(head, box(0.5, 0.36, 0.4), c.hair, -0.42, 0.78, 0.42);
    addMesh(head, box(0.5, 0.28, 0.36), c.hair, 0.02, 0.76, 0.44);
    addMesh(head, box(0.4, 0.2, 0.3), c.hair, 0.42, 0.72, 0.44);
  }
}
