import * as THREE from 'three';
import { createItem } from '../../draw/models.js';
import { moveTo, resize, turn } from '../../draw/turns.js';

const BOX_SIZE = 1.25; // Traps match the box size to blend in.
const BOX_COLORS = [0xb881ff, 0xffd95c, 0x7af8de, 0xff87be], BOXES = 24;

export function createBox(fake) {
  const box = createItem(fake ? 'trap' : 'box');
  resize(box, BOX_SIZE);
  return box;
}

export function createBoxes(ctx) {
  const point = new THREE.Vector3();
  const readyItems = Array.from({ length: BOXES }, () => {
    const box = createBox(false);
    box.enabled = false;
    return box;
  });

  function boxPosition(c, time) {
    ctx.trackToWorld(c.s, c.d, 2 + (c.h ?? 0) + Math.sin(time * 3 + c.d) * 0.28, point);
    return point;
  }

  function animate(c, box, time) {
    moveTo(box, boxPosition(c, time));
    turn(box, 0.2, time * 1.6 + c.d, 0.2);
  }

  function sparks(p) {
    for (const boxTint of BOX_COLORS) ctx.release(p, boxTint, 5, 14);
  }

  function pick(k, e, time) {
    sparks(boxPosition(e, time));
    ctx.hear('box', e, k.local);
  }

  return { readyItems, animate, sparks, pick };
}
