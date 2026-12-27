import * as THREE from 'three';

// Ferramentas para montar os cenários. Tudo que se repete é desenhado de uma vez só (InstancedMesh)
export function criarSorte(semente) {
  const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  return Object.assign(sorte, { entre: (a, b) => a + (b - a) * sorte(), um: (lista) => lista[Math.floor(sorte() * lista.length)] });
}

const o = new THREE.Object3D(), base = new THREE.Matrix4(), cr = new THREE.Color();
export const CUBO = new THREE.BoxGeometry(1, 1, 1);
export const BOLA = new THREE.SphereGeometry(1, 11, 7);
export const BOLINHA = new THREE.SphereGeometry(1, 8, 5); // para o que é pequeno ou está longe
export const lambert = (opcoes = {}) => new THREE.MeshLambertMaterial(opcoes);

// Uma peça repetida muitas vezes. Cada item: x, y, z, tamanho l (largura), a (altura), p (profundidade), giro, rx, rz e cor
export function repetir(grupo, geo, material, lista, sombra = false) {
  if (!lista.length) return null;
  const m = new THREE.InstancedMesh(geo, material, lista.length);
  lista.forEach((b, i) => {
    o.position.set(b.x, b.y, b.z);
    o.rotation.set(b.rx ?? 0, b.giro ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, cr.setHex(b.cor ?? 0xffffff));
  });
  m.castShadow = sombra;
  m.frustumCulled = false;
  grupo.add(m);
  return m;
}

// Um objeto feito de várias peças, repetido em vários lugares. Monta uma peça por vez, para não travar a tela.
// pecas: { geo, material, cor, x, y, z, l, a, p, giro, rx, rz }. cor pode ser o nome de uma cor do lugar
// lugares: { x, y, z, giro, rx, rz, tamanho, ...cores }
export function* espalhar(grupo, pecas, lugares) {
  if (!lugares.length) return;
  const matrizes = lugares.map((q) => {
    o.position.set(q.x, q.y, q.z);
    o.rotation.set(q.rx ?? 0, q.giro ?? 0, q.rz ?? 0, 'YXZ');
    o.scale.setScalar(q.tamanho ?? 1);
    o.updateMatrix();
    return o.matrix.clone();
  });
  for (const b of pecas) {
    const m = new THREE.InstancedMesh(b.geo ?? CUBO, b.material ?? lambert(), lugares.length);
    o.position.set(b.x ?? 0, b.y ?? 0, b.z ?? 0);
    o.rotation.set(b.rx ?? 0, b.giro ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    base.copy(o.matrix);
    lugares.forEach((q, i) => {
      m.setMatrixAt(i, matrizes[i].clone().multiply(base));
      m.setColorAt(i, cr.setHex(typeof b.cor === 'string' ? q[b.cor] : b.cor ?? 0xffffff));
    });
    m.frustumCulled = false;
    grupo.add(m);
    yield;
  }
}

// Junta várias peças em uma forma só, com a cor de cada uma nos pontos. Use com repetir() e corNosPontos
export const corNosPontos = () => lambert({ vertexColors: true });
export function moldar(pecas) {
  const v = [], n = [], c = [];
  for (const b of pecas) {
    o.position.set(b.x ?? 0, b.y ?? 0, b.z ?? 0);
    o.rotation.set(b.rx ?? 0, b.giro ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    const g = (b.geo ?? CUBO).clone().applyMatrix4(o.matrix), t = g.index ? g.toNonIndexed() : g;
    cr.setHex(b.cor ?? 0xffffff);
    v.push(...t.attributes.position.array); n.push(...t.attributes.normal.array);
    for (let i = 0; i < t.attributes.position.count; i++) c.push(cr.r, cr.g, cr.b);
  }
  const junta = new THREE.BufferGeometry();
  junta.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  junta.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  junta.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return junta;
}

// Desenho feito na hora, que serve de pintura
export function pintura(l, a, desenhar, { repete = false, pixels = false } = {}) {
  const tela = document.createElement('canvas');
  tela.width = l; tela.height = a;
  desenhar(tela.getContext('2d'), l, a);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (pixels) t.magFilter = THREE.NearestFilter;
  t.anisotropy = 4;
  return t;
}

// Quantos metros há de um lugar até a mureta mais próxima. Negativo é dentro da pista
export const distanciaDaPista = ({ pos, dir, gramas }, x, z) => {
  let perto = Infinity;
  for (let i = 0; i < pos.length; i += 6) {
    const dx = x - pos[i].x, dz = z - pos[i].z;
    perto = Math.min(perto, Math.hypot(dx, dz) - gramas[dx * dir[i].x + dz * dir[i].z < 0 ? -1 : 1][i]);
  }
  return perto;
};

// Lugares ao lado da estrada, a cada tantos metros, dos dois lados. Pula onde passa outro pedaço da pista
export function beiraDaPista(T, sorte, { cada, de, ate, folga = 3, comeco = 0 }) {
  const q = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, lugares = [];
  for (let s = comeco; s < T.COMPRIMENTO - 4; s += cada)
    for (const lado of [-1, 1]) {
      const aqui = s + sorte.entre(-0.3, 0.3) * cada;
      T.quadro(aqui, q);
      const d = T.gramaEm(aqui, lado) + sorte.entre(de, ate), x = q.p.x + q.r.x * d * lado, z = q.p.z + q.r.z * d * lado;
      if (distanciaDaPista(T, x, z) < Math.min(de, folga) - 0.5) continue;
      // "paraPista" vira a frente do objeto para quem está passando
      lugares.push({ x, z, yDaPista: q.p.y, lado, paraPista: Math.atan2(-q.t.x, -q.t.z), rumo: Math.atan2(q.t.x, q.t.z) });
    }
  return lugares;
}
// Lugares soltos pelo mundo, longe da estrada
export function longeDaPista(T, sorte, { quantos, area = 330, folga }) {
  const lugares = [];
  for (let tent = 0; tent < quantos * 12 && lugares.length < quantos; tent++) {
    const x = sorte.entre(-area, area), z = sorte.entre(-area, area);
    if (distanciaDaPista(T, x, z) > folga && !lugares.some((l) => Math.hypot(l.x - x, l.z - z) < folga)) lugares.push({ x, z });
  }
  return lugares;
}
