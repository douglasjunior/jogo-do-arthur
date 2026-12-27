import * as THREE from 'three';
import { sounds } from '../../sound/sound.js';
import { flagColor } from '../../kart/flag.js';
import { giantScale } from '../transformations.js';

const bubbleGeometry = new THREE.SphereGeometry(1, 28, 18);

// The bubble uses the flag color, with a transparent center and a bright edge.
const createMaterial = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { color: { value: new THREE.Color(color) }, force: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 color; uniform float force; varying vec3 vN; varying vec3 vV;
    void main() { float border = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(mix(color, vec3(1.0), border * 0.4), (0.13 + border * 0.82) * force);
    #include <colorspace_fragment>
    }`,
});

export function createBubbles(ctx) {
  const bubbles = new Map(), point = new THREE.Vector3();

  function removeEffect(k) {
    const bubble = bubbles.get(k);
    if (!bubble) return;
    ctx.group.remove(bubble);
    bubble.material.dispose();
    bubbles.delete(k);
  }
  function update(k, time) {
    if (!(k.shield > 0)) return removeEffect(k);
    if (!bubbles.has(k)) {
      const nextPhase = new THREE.Mesh(bubbleGeometry, createMaterial(flagColor(k.hero)));
      bubbles.set(k, nextPhase);
      ctx.group.add(nextPhase);
    }
    const bubble = bubbles.get(k), startProgress = Math.min(1, (time - k.shieldStartedAt) / 0.3);
    const size = giantScale(k) * startProgress * (1 + 0.35 * Math.sin(Math.PI * startProgress)) * (1 + 0.025 * Math.sin(time * 7));
    bubble.visible = !(k.rocket > 0);
    ctx.trackToWorld(k.s, k.d, 1.5 * giantScale(k) + k.h, bubble.position);
    bubble.scale.set(2.9 * size, 2.6 * size, 2.9 * size);
    // Blink as the shield runs out.
    bubble.material.uniforms.force.value = k.shield < 2 ? 0.55 + 0.45 * Math.cos(k.shield * 16) : 1;
  }
  function reset() {
    for (const k of bubbles.keys()) removeEffect(k);
  }
  function burst(k, e) {
    ctx.trackToWorld(e.s, e.d, e.h, point);
    ctx.release(point, flagColor(k.hero), 18, 17);
    ctx.release(point, 0xffffff, 8, 12);
    if (k.local) sounds.shieldBroke();
  }
  return { update, burst, removeEffect, reset };
}
