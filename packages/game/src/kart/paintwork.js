import * as THREE from 'three';

// Draw the hero smiling in their own colors.
const photos = new Map();
export function heroPortrait(h) {
  if (photos.has(h)) return photos.get(h);
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d'), hex = (n) => '#' + n.toString(16).padStart(6, '0'), c = h.colors;
  const block = (color, a, b, l, t, r = 10) => { x.fillStyle = color; x.beginPath(); x.roundRect(a, b, l, t, r); x.fill(); };
  const disc = (color, r) => { x.fillStyle = color; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); };
  const corner = h.round ? 18 : 8;
  disc('#ffffff', 126);
  disc('#7fd4ff', 112);
  x.save();
  x.beginPath(); x.arc(128, 128, 112, 0, 7); x.clip();
  block(hex(c.clothing), 48, 206, 160, 60);
  block(hex(c.accentDetail), 72, 192, 112, 28);
  block(hex(c.skin), 46, 118, 24, 36, corner); block(hex(c.skin), 186, 118, 24, 36, corner);
  block(hex(c.skin), 62, 66, 132, 136, h.round ? 62 : 22);
  for (const [px, g] of [[88, -0.35], [128, 0], [168, 0.35]]) {
    x.save(); x.translate(px, 52); x.rotate(g); block(hex(c.hair), -20, -28, 40, 56, h.round ? 20 : 10); x.restore();
  }
  block(hex(c.hair), 56, 46, 144, 40, h.round ? [40, 40, 8, 8] : 10);
  block('#37415c', 54, 78, 148, 14, 4);
  for (const px of [76, 132]) { block(hex(c.accent), px, 66, 50, 36, corner); block('#9beaff', px + 8, 74, 34, 20, corner); }
  for (const px of [94, 144]) { block('#1c1c2e', px, 114, 18, 30, 8); block('#ffffff', px + 9, 118, 6, 8, 3); }
  x.fillStyle = '#7a2230'; x.beginPath(); x.moveTo(90, 156); x.lineTo(166, 156); x.arc(128, 156, 38, 0, Math.PI); x.fill();
  block('#ffffff', 98, 156, 60, 12, 4);
  x.restore();
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  photos.set(h, t);
  return t;
}

// Crystal sword decal.
export function swordDrawing() {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d');
  const shape = (color, points) => { x.fillStyle = color; x.beginPath(); points.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.fill(); };
  const disc = (color, a, b, r) => { x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  disc('#ffffff', 128, 128, 126);
  disc('#4b2a8c', 128, 128, 112);
  x.translate(128, 128);
  x.rotate(0.7);
  shape('#ffffff', [[0, -106], [30, -66], [22, 34], [-22, 34], [-30, -66]]);
  shape('#35e0e8', [[0, -96], [22, -62], [16, 34], [-16, 34], [-22, -62]]);
  shape('#b8fbff', [[0, -96], [0, 34], [-16, 34], [-22, -62]]);
  shape('#ffd23f', [[-46, 20], [-34, 36], [34, 36], [46, 20], [42, 50], [-42, 50]]);
  shape('#ff8a1f', [[-9, 50], [9, 50], [9, 84], [-9, 84]]);
  disc('#ffd23f', 0, 90, 14);
  disc('#ff4f7b', 0, 42, 9);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Square camouflage patches are grouped into diagonal steps.
const SMALL_SQUARES = 16, SMALL_SQUARE_SIZE = 0.17;
export function camouflageTexture(colors) {
  const T = SMALL_SQUARES, screen = document.createElement('canvas');
  screen.width = screen.height = T;
  const x = screen.getContext('2d');
  let n = 29;
  const luck = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  const paint = (color, a, b) => { x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.fillRect((a + T) % T, (b + T) % T, 1, 1); };
  for (let i = 0; i < T * T; i++) paint(colors[0], i % T, Math.floor(i / T));
  for (let i = 0; i < 34; i++) {
    const color = colors[1 + (i % (colors.length - 1))];
    let a = Math.floor(luck() * T), b = Math.floor(luck() * T);
    for (let k = 0; k < 3; k++) {
      paint(color, a, b); paint(color, a + 1, b);
      if (luck() < 0.5) paint(color, a, b + 1);
      a += 1; b += 1;
    }
  }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Project the pattern by position on the kart so the squares stay the same size on every part.
export function applyPrint(m, paintwork) {
  const g = m.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  g.setAttribute('uv', uv);
  const scale = 1 / (SMALL_SQUARES * SMALL_SQUARE_SIZE);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * m.scale.x + m.position.x, y = p.getY(i) * m.scale.y + m.position.y, z = p.getZ(i) * m.scale.z + m.position.z;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (nx > ny && nx > nz) uv.setXY(i, z * scale, y * scale);
    else if (ny > nz) uv.setXY(i, x * scale, z * scale);
    else uv.setXY(i, x * scale, y * scale);
  }
  m.geometry = g;
  m.material = paintwork;
}

// Spiderwebs that reach the edges of a panel. The threads leave from (cx, cy), in fractions of the panel, and the
// rings between them sag toward the center. `hole` leaves room, in meters, for the portrait on the hood.
const SPOKES = [0.12, 0.72, 1.2, 1.78, 2.4, 2.98, 3.62, 4.2, 4.78, 5.45];
const webs = new Map();
export function webDecal(width, height, cx = 0.5, cy = 0.5, hole = 0) {
  const key = [width, height, cx, cy, hole].join();
  if (webs.has(key)) return webs.get(key);
  const scale = 320, screen = document.createElement('canvas');
  screen.width = Math.round(width * scale); screen.height = Math.round(height * scale);
  const x = screen.getContext('2d'), reach = Math.hypot(screen.width, screen.height);
  // An almost invisible white keeps the green around the threads from darkening when the texture shrinks.
  x.fillStyle = '#ffffff03'; x.fillRect(0, 0, screen.width, screen.height);
  x.translate(cx * screen.width, cy * screen.height);
  x.strokeStyle = '#ffffff'; x.lineCap = x.lineJoin = 'round';
  const at = (i, r) => { const a = SPOKES[i % SPOKES.length]; return [Math.cos(a) * r, Math.sin(a) * r]; };
  x.lineWidth = 9;
  x.beginPath();
  SPOKES.forEach((_, i) => { x.moveTo(...at(i, hole * scale)); x.lineTo(...at(i, reach)); });
  x.stroke();
  x.lineWidth = 7;
  for (let r = Math.max(30, hole * scale + 26), step = 34; r < reach; r += step, step += 9) {
    x.beginPath();
    x.moveTo(...at(0, r));
    SPOKES.forEach((a, i) => {
      const next = SPOKES[i + 1] ?? SPOKES[0] + Math.PI * 2, middle = (a + next) / 2;
      x.quadraticCurveTo(Math.cos(middle) * r * 0.76, Math.sin(middle) * r * 0.76, ...at(i + 1, r));
    });
    x.stroke();
  }
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const material = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false });
  webs.set(key, material);
  return material;
}

// Cream dinosaur eggshell with soft patches, speckles, and cracks. The pattern tiles seamlessly.
export function eggshellTexture([shell, shadow, speck, crack]) {
  const T = 512, screen = document.createElement('canvas'), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  screen.width = screen.height = T;
  const x = screen.getContext('2d');
  x.fillStyle = hex(shell);
  x.fillRect(0, 0, T, T);
  let n = 23;
  const luck = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  // Draw across the opposite edges too so the pattern joins.
  const repeated = (paint) => { for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) { x.save(); x.translate(a, b); paint(); x.restore(); } };
  const spot = (color, a, b, r, steering) => repeated(() => { x.fillStyle = color; x.beginPath(); x.ellipse(a, b, r * 1.3, r, steering, 0, 7); x.fill(); });
  for (let i = 0; i < 16; i++) spot(hex(shadow), luck() * T, luck() * T, 20 + luck() * 26, luck() * 3);
  for (let i = 0; i < 26; i++) spot(hex(speck), luck() * T, luck() * T, 6 + luck() * 9, luck() * 3);
  for (let i = 0; i < 90; i++) spot(hex(speck), luck() * T, luck() * T, 1.5 + luck() * 3, luck() * 3);
  for (let i = 0; i < 4; i++) {
    const points = [[((i % 2) + 0.25 + luck() * 0.3) * T / 2, (Math.floor(i / 2) + 0.2 + luck() * 0.3) * T / 2]];
    for (let k = 1; k < 7; k++) points.push([points[k - 1][0] + 20 + luck() * 8, points[k - 1][1] + (k % 2 ? 1 : -1) * (14 + luck() * 14)]);
    repeated(() => {
      x.strokeStyle = hex(crack); x.lineWidth = 5; x.lineJoin = x.lineCap = 'round';
      x.beginPath(); points.forEach(([a, b]) => x.lineTo(a, b)); x.stroke();
    });
  }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Decal of a pterodactyl flying in front of the moon.
export function flightDrawing(h) {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d'), c = h.colors;
  const disc = (color, a, b, r) => { x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  disc('#ffffff', 128, 128, 126);
  disc('#2b1b52', 128, 128, 112);
  disc('#ffe9a8', 128, 118, 78);
  x.fillStyle = toHex(c.clothing); x.strokeStyle = '#2b1b52'; x.lineWidth = 6; x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(128, 104);
  for (const l of [1, -1]) {
    const q = (a) => 128 + l * a;
    if (l === 1) { x.quadraticCurveTo(q(44), 66, q(100), 92); x.quadraticCurveTo(q(76), 104, q(66), 132); x.quadraticCurveTo(q(44), 122, q(32), 150); x.quadraticCurveTo(q(14), 140, 128, 186); }
    else { x.quadraticCurveTo(q(14), 140, q(32), 150); x.quadraticCurveTo(q(44), 122, q(66), 132); x.quadraticCurveTo(q(76), 104, q(100), 92); x.quadraticCurveTo(q(44), 66, 128, 104); }
  }
  x.closePath(); x.stroke(); x.fill();
  // Side view of the head with its beak and crest.
  x.beginPath(); x.moveTo(74, 62); x.lineTo(118, 66); x.quadraticCurveTo(130, 62, 176, 40); x.lineTo(144, 82); x.lineTo(136, 116); x.lineTo(118, 116); x.lineTo(116, 84); x.closePath(); x.stroke(); x.fill();
  disc('#1c1c2e', 128, 75, 5);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Dinosaur footprint decal.
export function footprintDrawing(h) {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d'), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const oval = (color, a, b, l, c, steering = 0) => { x.fillStyle = color; x.beginPath(); x.ellipse(a, b, l, c, steering, 0, 7); x.fill(); };
  oval('#ffffff', 128, 128, 126, 126);
  oval(hex(h.colors.belly), 128, 128, 112, 112);
  const green = hex(h.colors.accent);
  oval(green, 128, 164, 38, 36);
  for (const [a, b, steering] of [[78, 108, -0.6], [128, 88, 0], [178, 108, 0.6]]) {
    oval(green, a, b, 20, 46, steering);
    x.save(); x.translate(a, b); x.rotate(steering);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-11, -34); x.lineTo(0, -62); x.lineTo(11, -34); x.closePath(); x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const toHex = (n) => '#' + n.toString(16).padStart(6, '0');

// Large scales in close shades, so from far away the skin reads as one flat toy color. Cache one texture per color.
const skins = new Map();
export function scales(skinColor) {
  if (skins.has(skinColor)) return skins.get(skinColor);
  const T = 128, screen = document.createElement('canvas'), base = new THREE.Color(skinColor);
  screen.width = screen.height = T;
  const x = screen.getContext('2d'), pitch = (n) => `#${base.clone().multiplyScalar(n).getHexString()}`;
  x.fillStyle = pitch(0.84);
  x.fillRect(0, 0, T, T);
  // Alternate rows so each row overlaps the one before it.
  for (let l = -1; l <= 4; l++)
    for (let i = -1; i <= 4; i++) {
      const a = (i + (l & 1 ? 0.5 : 0)) * 32 + 16, b = l * 32 + 16;
      x.fillStyle = pitch(0.84); x.beginPath(); x.ellipse(a, b, 17, 21, 0, 0, 7); x.fill();
      x.fillStyle = pitch((i + l) % 3 ? 1 : 0.95); x.beginPath(); x.ellipse(a, b - 2, 15, 18.5, 0, 0, 7); x.fill();
    }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  skins.set(skinColor, new THREE.MeshLambertMaterial({ map: t }));
  return skins.get(skinColor);
}

// Jagged scratches cut through the design to reveal bare metal underneath.
export function scratchTexture([shadow, metal], ratio = 1) {
  const A = 256, L = A * ratio, screen = document.createElement('canvas');
  screen.width = L; screen.height = A;
  const x = screen.getContext('2d');
  let n = 31;
  const luck = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  for (const [place, initial, finished] of [[-0.3, 0.12, 0.86], [-0.1, 0.02, 1], [0.1, 0, 0.95], [0.3, 0.14, 0.8]]) {
    // Uneven edges are wide in the middle and pointed at both ends.
    const P = 14, borders = [[], []];
    for (let i = 0; i <= P; i++) {
      const t = i / P, middle = Math.sin(t * Math.PI) ** 0.7, y = (initial + (finished - initial) * t) * A;
      const center = L * (0.5 + place * 0.8 + 0.2 * (0.5 - t)) + Math.sin(t * 5) * 5;
      borders[0].push([center - middle * (10 + luck() * 7), y]);
      borders[1].unshift([center + middle * (10 + luck() * 7), y]);
    }
    const scratchOutline = borders.flat();
    x.beginPath(); scratchOutline.forEach(([a, b]) => x.lineTo(a, b)); x.closePath();
    x.lineJoin = 'miter'; x.lineWidth = 9; x.strokeStyle = toHex(shadow); x.stroke();
    x.fillStyle = toHex(metal); x.fill();
    // Shade only one inside edge of each scratch.
    x.save(); x.clip(); x.translate(-9, 0); x.lineWidth = 7; x.strokeStyle = '#7d8496';
    x.beginPath(); borders[1].forEach(([a, b]) => x.lineTo(a, b)); x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t, transparent: true });
}

// Animal stripes with a seamless repeat.
export function stripeTexture([depth, stripe]) {
  const T = 512, screen = document.createElement('canvas');
  screen.width = screen.height = T;
  const x = screen.getContext('2d');
  x.fillStyle = toHex(depth);
  x.fillRect(0, 0, T, T);
  x.fillStyle = toHex(stripe);
  for (let i = 0; i < 8; i++) {
    const wide = 90 + ((i * 37) % 50), high = 15 + ((i * 5) % 9);
    for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) {
      x.save(); x.translate(((i * 197) % T) + a, i * 64 + 32 + b);
      x.beginPath(); x.moveTo(-wide, -14); x.quadraticCurveTo(0, -high - 12, wide, 16); x.quadraticCurveTo(0, high, -wide, -14); x.fill();
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Snowflake.
export function snowflakeDrawing() {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d');
  for (const [color, r] of [['#ffffff', 126], ['#1d7a3e', 112]]) { x.fillStyle = color; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); }
  x.strokeStyle = '#ffffff'; x.lineWidth = 13; x.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 3);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -88);
    for (const [y, l] of [[-40, 22], [-62, 24]]) { x.moveTo(-l, y - l * 0.8); x.lineTo(0, y); x.lineTo(l, y - l * 0.8); }
    x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Dog paw decal.
export function pawDrawing(h) {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d'), brown = toHex(h.colors.accentDetail);
  const oval = (color, a, b, l, c, steering = 0) => { x.fillStyle = color; x.beginPath(); x.ellipse(a, b, l, c, steering, 0, 7); x.fill(); };
  oval(toHex(h.colors.accent), 128, 128, 126, 126);
  oval('#fff4e4', 128, 128, 112, 112);
  for (const [a, b, steering] of [[62, 122, -0.45], [102, 80, -0.12], [154, 80, 0.12], [194, 122, 0.45]]) oval(brown, a, b, 21, 29, steering);
  oval(brown, 128, 158, 42, 34);
  oval(brown, 100, 178, 23, 20); oval(brown, 156, 178, 23, 20);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Judo fabric with embossed rice-grain stitching. The pattern tiles seamlessly.
export function giTexture([depth, shadow, glow]) {
  const T = 512, L = 16, screen = document.createElement('canvas');
  screen.width = screen.height = T;
  const x = screen.getContext('2d');
  x.fillStyle = toHex(depth); x.fillRect(0, 0, T, T);
  const grain = (partColor, a, b, l, c) => { x.fillStyle = toHex(partColor); x.beginPath(); x.ellipse(a, b, l, c, 0, 0, 7); x.fill(); };
  for (let i = 0; i <= T / L; i++) for (let j = 0; j <= T / L; j++) for (const middle of [0, L / 2]) {
    grain(shadow, i * L + middle, j * L + middle + 1, 3.4, 6);
    grain(glow, i * L + middle, j * L + middle, 2.7, 5);
  }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// The hood decal is the red circle from the Japanese flag.
export function sunDrawing() {
  const screen = document.createElement('canvas');
  screen.width = screen.height = 256;
  const x = screen.getContext('2d');
  x.fillStyle = '#d4082f';
  x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// The doors read "judo" in Japanese.
export function judoLettering() {
  const screen = document.createElement('canvas');
  screen.width = 512; screen.height = 256;
  const x = screen.getContext('2d');
  x.fillStyle = '#1b1b28';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 226px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
  x.fillText('柔', 134, 134);
  x.fillText('道', 378, 134);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
