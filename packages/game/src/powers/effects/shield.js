import * as pc from 'playcanvas';
import * as THREE from 'three';
import { flagColor } from '../../kart/flag.js';
import { ball, colorOf, show } from '../../draw/materials.js';
import { moveTo } from '../../draw/turns.js';
import { giantScale } from '../transformations.js';

// A bubble with a transparent center and a bright edge, in the color of the flag.
const glass = new pc.ShaderMaterial({
  uniqueName: 'shield',
  attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_normal: pc.SEMANTIC_NORMAL },
  vertexGLSL: `
    attribute vec3 vertex_position; attribute vec3 vertex_normal;
    uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform mat3 matrix_normal; uniform vec3 view_position;
    varying vec3 vNormal; varying vec3 vView;
    void main(void) {
      vec4 p = matrix_model * vec4(vertex_position, 1.0);
      vNormal = matrix_normal * vertex_normal; vView = view_position - p.xyz;
      gl_Position = matrix_viewProjection * p;
    }`,
  fragmentGLSL: `
    precision highp float;
    uniform vec3 tint; uniform float force;
    varying vec3 vNormal; varying vec3 vView;
    void main(void) {
      float border = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
      gl_FragColor = vec4(mix(tint, vec3(1.0), border * 0.4), (0.13 + border * 0.82) * force);
    }`,
  vertexWGSL: `
    attribute vertex_position: vec3f; attribute vertex_normal: vec3f;
    uniform matrix_model: mat4x4f; uniform matrix_viewProjection: mat4x4f; uniform matrix_normal: mat3x3f; uniform view_position: vec3f;
    varying vNormal: vec3f; varying vView: vec3f;
    @vertex fn vertexMain(input: VertexInput) -> VertexOutput {
      var output: VertexOutput;
      let p = uniform.matrix_model * vec4f(input.vertex_position, 1.0);
      output.vNormal = uniform.matrix_normal * input.vertex_normal; output.vView = uniform.view_position - p.xyz;
      output.position = uniform.matrix_viewProjection * p;
      return output;
    }`,
  fragmentWGSL: `
    uniform tint: vec3f; uniform force: f32;
    varying vNormal: vec3f; varying vView: vec3f;
    @fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
      var output: FragmentOutput;
      let border = pow(1.0 - abs(dot(normalize(input.vNormal), normalize(input.vView))), 2.2);
      output.color = vec4f(mix(uniform.tint, vec3f(1.0), border * 0.4), (0.13 + border * 0.82) * uniform.force);
      return output;
    }`,
});
glass.blendType = pc.BLEND_NORMAL;
glass.depthWrite = false;
glass.update();

export function createBubble(color) {
  const e = show(ball(1, 20), glass, { solid: false }), { r, g, b } = colorOf(color), [mi] = e.render.meshInstances;
  mi.setParameter('tint', [r, g, b]);
  mi.setParameter('force', 1);
  return { e, fade: (force) => mi.setParameter('force', force) };
}

export function createBubbles(ctx) {
  const bubbles = new Map(), point = new THREE.Vector3();

  function removeEffect(k) {
    bubbles.get(k)?.e.destroy();
    bubbles.delete(k);
  }
  function update(k, time) {
    if (!(k.shield > 0)) return removeEffect(k);
    if (!bubbles.has(k)) bubbles.set(k, createBubble(flagColor(k.hero)));
    const { e, fade } = bubbles.get(k), startProgress = Math.min(1, (time - k.shieldStartedAt) / 0.3);
    const size = giantScale(k) * startProgress * (1 + 0.35 * Math.sin(Math.PI * startProgress)) * (1 + 0.025 * Math.sin(time * 7));
    e.enabled = !(k.rocket > 0);
    ctx.trackToWorld(k.s, k.d, 1.5 * giantScale(k) + k.h, point);
    moveTo(e, point);
    e.setLocalScale(2.9 * size, 2.6 * size, 2.9 * size);
    // Blink as the shield runs out.
    fade(k.shield < 2 ? 0.55 + 0.45 * Math.cos(k.shield * 16) : 1);
  }
  function reset() {
    for (const k of bubbles.keys()) removeEffect(k);
  }
  function burst(k, e) {
    ctx.trackToWorld(e.s, e.d, e.h, point);
    ctx.release(point, flagColor(k.hero), 18, 17);
    ctx.release(point, 0xffffff, 8, 12);
    ctx.hear('shieldBroke', k);
  }
  return { update, burst, removeEffect, reset };
}
