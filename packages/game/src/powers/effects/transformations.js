import * as THREE from 'three';

export function createCometGlow(ctx) {
  const glowing = new Set(), trails = new Map(), sparkColor = new THREE.Color(), point = new THREE.Vector3();

  function restoreComet(k) {
    if (glowing.delete(k)) k.m.glow(null);
  }

  function update(k, time, emitTrail) {
    if (!(k.comet > 0)) {
      restoreComet(k);
      trails.delete(k);
      return;
    }
    glowing.add(k);
    k.m.glow((time * 1.1) % 1);
    if (!emitTrail || (trails.get(k) ?? 0) > time) return;
    trails.set(k, time + 0.035);
    ctx.trackToWorld(k.s - 2 * Math.cos(k.a), k.d - 2 * Math.sin(k.a), 1.2, point);
    ctx.release(point, sparkColor.setHSL((time * 2.7) % 1, 0.95, 0.72).getHex(), 3, 7, 0.5);
  }

  function reset(raceOver) {
    if (raceOver) trails.clear();
    for (const k of glowing) restoreComet(k);
  }

  return { update, restoreComet, reset };
}
