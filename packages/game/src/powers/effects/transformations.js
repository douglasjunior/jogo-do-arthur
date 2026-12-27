import * as THREE from 'three';

export function createCometGlow(ctx) {
  const cometGlow = new Map(), trails = new Map(), cometColor = new THREE.Color(), point = new THREE.Vector3();

  function restoreComet(k) {
    const glow = cometGlow.get(k);
    if (!glow) return;
    for (const [mesh, original] of glow.pieces) mesh.material = original;
    for (const material of glow.copies.values()) material.dispose();
    cometGlow.delete(k);
  }

  function applyCometGlow(k, time, emitTrail) {
    if (!cometGlow.has(k)) {
      const pieces = [], copies = new Map();
      k.m.group.traverse((m) => {
        const original = m.material;
        if (!m.isMesh || !original?.emissive || !original.depthWrite) return;
        if (!copies.has(original)) copies.set(original, original.clone());
        pieces.push([m, original]);
        m.material = copies.get(original);
      });
      cometGlow.set(k, { pieces, copies });
    }
    const glow = cometGlow.get(k);
    let phase = 0;
    for (const material of glow.copies.values()) {
      material.emissive.setHSL((time * 1.1 + phase) % 1, 1, 0.48);
      material.emissiveIntensity = 0.85;
      phase += 0.035;
    }
    if (emitTrail && (trails.get(k) ?? 0) <= time) {
      trails.set(k, time + 0.035);
      const s = k.s - 2 * Math.cos(k.a), d = k.d - 2 * Math.sin(k.a);
      ctx.trackToWorld(s, d, 1.2, point);
      ctx.release(point, cometColor.setHSL((time * 2.7) % 1, 0.95, 0.72).getHex(), 3, 7, 0.5);
    }
  }

  function update(k, time, emitTrail) {
    if (k.comet > 0) applyCometGlow(k, time, emitTrail);
    else {
      restoreComet(k);
      trails.delete(k);
    }
  }

  function reset(raceOver) {
    if (raceOver) trails.clear();
    for (const k of cometGlow.keys()) restoreComet(k);
  }

  return { update, restoreComet, reset };
}
