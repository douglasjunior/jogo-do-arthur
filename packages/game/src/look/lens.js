// The last step of the new look: soft shadows where things touch, a glow around bright lights, and rich colors.
import * as THREE from 'three';

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(uniforms.map((name) => [name, { value: null }])), vertexShader, fragmentShader, depthTest: false, depthWrite: false,
});

// How much each point is boxed in by what surrounds it, measured on the depth of the picture.
const contact = pass(['depth', 'reach', 'planes'], `
  uniform highp sampler2D depth;
  uniform vec2 planes;
  uniform vec4 reach; // Half the view at one meter away, and where its center is.
  varying vec2 vUv;
  vec3 place(vec2 uv) {
    // Reading between two points of the picture would draw stripes on flat ground.
    vec2 dots = vec2(textureSize(depth, 0));
    uv = (floor(uv * dots) + .5) / dots;
    float d = texture2D(depth, uv).r;
    float z = planes.x * planes.y / (planes.y - d * (planes.y - planes.x));
    return vec3((uv * 2. - 1. + reach.zw) * reach.xy * z, -z);
  }
  void main() {
    vec3 p = place(vUv);
    float away = -p.z;
    if (away > 90.) { gl_FragColor = vec4(1.); return; }
    vec3 n = normalize(cross(dFdx(p), dFdy(p)));
    // Sixteen turns in a four by four tile, which the next step averages away.
    vec2 tile = mod(floor(gl_FragCoord.xy), 4.);
    float turn = .3927 * mod(tile.x * 5. + tile.y * 11. + floor(tile.y * .5) * 2., 16.);
    float radius = .85, closed = 0.;
    for (int i = 0; i < 9; i++) {
      float r = (float(i) + .5) / 9., angle = turn + float(i) * 2.4;
      vec2 offset = vec2(cos(angle), sin(angle)) * r * radius / (reach.xy * away) * .5;
      vec3 v = place(vUv + offset) - p;
      float far = dot(v, v);
      closed += max(0., dot(v, n) - .012 * away * .25 - .02) / (far + .05) * smoothstep(radius * radius * 1.6, 0., far);
    }
    gl_FragColor = vec4(mix(clamp(1. - closed * .42, 0., 1.), 1., smoothstep(45., 90., away)));
  }`);

// Averages the sixteen turns of the tile. Read between the points, four samples cover all of them.
const soften = pass(['shade', 'shadeDot'], `
  uniform sampler2D shade;
  uniform vec2 shadeDot;
  varying vec2 vUv;
  void main() {
    float s = 0.;
    for (int i = 0; i < 4; i++) s += texture2D(shade, vUv + (vec2(i % 2, i / 2) * 2. - 1.5) * shadeDot).r;
    gl_FragColor = vec4(s * .25);
  }`);

const brightest = pass(['picture'], `
  uniform sampler2D picture;
  varying vec2 vUv;
  void main() {
    vec3 c = min(texture2D(picture, vUv).rgb, vec3(6.));
    float top = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(1.4, 2.8, top), 1.);
  }`);

const spread = pass(['picture', 'dot'], `
  uniform sampler2D picture;
  uniform vec2 dot;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(picture, vUv) * 4.;
    for (int i = 0; i < 4; i++) {
      vec2 side = vec2(i < 2 ? 1. : -1., i % 2 == 0 ? 1. : -1.);
      c += texture2D(picture, vUv + side * dot * .5) * 2. + texture2D(picture, vUv + (i < 2 ? vec2(side.y, 0.) : vec2(0., side.y)) * dot);
    }
    gl_FragColor = c / 16.;
  }`);

const develop = pass(['picture', 'shade', 'glow1', 'glow2', 'glow3'], `
  uniform sampler2D picture, shade, glow1, glow2, glow3;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(picture, vUv).rgb;
    float s = texture2D(shade, vUv).r;
    c *= mix(vec3(.34, .27, .44), vec3(1.), s); // Never a gray shadow: it keeps a hint of violet.
    c += (texture2D(glow1, vUv).rgb + texture2D(glow2, vUv).rgb + texture2D(glow3, vUv).rgb) * .16;
    // Bright colors stay vivid, and only their very top bends towards white.
    float top = max(c.r, max(c.g, c.b));
    float held = top < .86 ? top : 1. - .14 * .14 / (top - .86 + .14);
    c *= held / max(top, .0001);
    c = mix(c, vec3(held), .35 * smoothstep(1.2, 4., top));
    c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.12);
    vec2 edge = vUv - .5;
    c *= 1. - dot(edge, edge) * .28;
    gl_FragColor = vec4(max(c, 0.), 1.);
    #include <colorspace_fragment>
  }`);

const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(plane), eye = new THREE.Camera();
plane.frustumCulled = false;

const target = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
const picture = target({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
const shade = target({ type: THREE.UnsignedByteType }), softShade = target({ type: THREE.UnsignedByteType });
const glows = [4, 8, 16].map((share) => ({ share, a: target(), b: target() }));
const size = new THREE.Vector4(), corner = new THREE.Vector4();

function run(render, material, to, values) {
  for (const [name, value] of Object.entries(values)) material.uniforms[name].value = value;
  plane.material = material;
  render.setRenderTarget(to);
  render.render(flat, eye);
}

export function drawThroughLens(render, scene, camera) {
  render.getCurrentViewport(size).round();
  const { z: width, w: height } = size;
  if (picture.width !== width || picture.height !== height) {
    picture.setSize(width, height);
    for (const t of [shade, softShade]) t.setSize(width >> 1, height >> 1);
    for (const { share, a, b } of glows) for (const t of [a, b]) t.setSize(Math.ceil(width / share), Math.ceil(height / share));
  }
  render.setRenderTarget(picture);
  render.render(scene, camera);
  const shadows = render.shadowMap.autoUpdate;
  render.shadowMap.autoUpdate = false;
  const m = camera.projectionMatrix.elements;
  run(render, contact, shade, {
    depth: picture.depthTexture, planes: new THREE.Vector2(camera.near, camera.far), reach: corner.set(1 / m[0], 1 / m[5], m[8], m[9]).clone(),
  });
  run(render, soften, softShade, { shade: shade.texture, shadeDot: new THREE.Vector2(1 / shade.width, 1 / shade.height) });
  let from = picture.texture;
  glows.forEach(({ a, b }, i) => {
    run(render, i ? spread : brightest, a, i ? { picture: from, dot: new THREE.Vector2(2 / a.width, 2 / a.height) } : { picture: from });
    run(render, spread, b, { picture: a.texture, dot: new THREE.Vector2(2 / a.width, 2 / a.height) });
    run(render, spread, a, { picture: b.texture, dot: new THREE.Vector2(3 / a.width, 3 / a.height) });
    from = a.texture;
  });
  run(render, develop, null, {
    picture: picture.texture, shade: softShade.texture, glow1: glows[0].a.texture, glow2: glows[1].a.texture, glow3: glows[2].a.texture,
  });
  render.shadowMap.autoUpdate = shadows;
}
