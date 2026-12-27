// Pterodátilo: bico comprido, crista para trás e asas de pele, como as de morcego, que saem das mãozinhas.
import * as THREE from 'three';
import { peca } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';
import { garra } from './piloto-dino.js';

const v3 = (q) => new THREE.Vector3(...q);
const pintada = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export function malha(pai, pontos, cores, faces, material = pintada, uvs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  pai.add(m);
  return geo;
}

// ---------- Asas ----------
const ENTRE = 6, RAIO = 5; // divisões da pele entre dois dedos e da mão até a beirada
const ARCO = 0.2; // quanto os dedos se curvam para cima

// Os dedos saem todos da mão e abrem como um leque; a pele vai esticada de um ao outro, até o corpo.
// O grupo gira em volta da mão
function asa(pai, h, mao, pontas) {
  const grupo = new THREE.Group(), m = v3(mao), dedos = pontas.map((q) => v3(q).sub(m)), n = dedos.length - 1;
  grupo.position.copy(m);
  pai.add(grupo);
  const ponto = new THREE.Vector3(), beirada = new THREE.Vector3(), centro = new THREE.Vector3();
  const noDedo = (ate, v, alvo) => { alvo.copy(ate).multiplyScalar(v); alvo.y += ARCO * Math.sin(v * Math.PI); return alvo; };
  const pontos = [], cores = [], faces = [];
  const perto = new THREE.Color(h.cores.roupa), longe = new THREE.Color(h.cores.asa), tom = new THREE.Color();
  for (let i = 0; i <= n * ENTRE; i++) {
    const d = Math.min(n - 1, Math.floor(i / ENTRE)), f = i / ENTRE - d, barriga = Math.sin(f * Math.PI);
    beirada.copy(dedos[d]).lerp(dedos[d + 1], f).lerp(centro, 0.3 * barriga ** 0.8); // a beirada entra entre um dedo e outro
    for (let j = 0; j <= RAIO; j++) {
      const v = j / RAIO;
      noDedo(beirada, v, ponto);
      ponto.y -= 0.1 * barriga * Math.sin(v * Math.PI);
      pontos.push(...ponto.toArray());
      tom.copy(perto).lerp(longe, Math.min(1, v * 1.3));
      cores.push(tom.r, tom.g, tom.b);
      if (i < n * ENTRE && j < RAIO) { const q = i * (RAIO + 1) + j; faces.push(q, q + 1, q + RAIO + 1, q + 1, q + RAIO + 2, q + RAIO + 1); }
    }
  }
  malha(grupo, pontos, cores, faces);
  // Ossos: o primeiro, na frente da asa, é o mais grosso
  oval(grupo, h.cores.osso, 0, 0, 0, 0.12, 0.12, 0.12);
  dedos.slice(0, n).forEach((ate, d) => {
    const curva = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => noDedo(ate, (i / 5) * 1.04, new THREE.Vector3())));
    peca(grupo, tubo(curva, (t) => (d ? 0.062 : 0.115) * (1 - t * 0.85), 0, 1, 8, 6), h.cores.osso, 0, 0, 0);
  });
  return grupo;
}

// No kart: a mãozinha segura o volante e a asa sai dela, meio aberta para o lado
export const asasNoKart = (p, h) => [-1, 1].map((x) => asa(p, h, [x * 0.56, 0.74, 0.7],
  [[x * 2.1, 2.2, -0.1], [x * 2.65, 1.45, -0.75], [x * 2.1, 0.92, -1.1], [x * 1.25, 0.74, -0.95], [x * 0.42, 0.75, -0.4]]));
// Balanço fixo e leve: as duas asas sobem e descem juntas, sempre no mesmo ritmo
export function baterAsas(asas, tempo) {
  const giro = Math.sin(tempo * 5) * 0.06;
  asas.forEach((a, i) => { a.rotation.z = i ? giro : -giro; });
}
// Em pé: a asa vai junto com o braço. Levantado, ela abre para o lado; abaixado, fica dobrada atrás do corpo
const ABERTO = 2.6; // giro do braço levantado
export function asaNoBraco(braco, h, x) {
  const sen = Math.sin(ABERTO), cos = Math.cos(ABERTO);
  const noBraco = ([a, b]) => [x * (a * cos + b * sen), -a * sen + b * cos, -0.3];
  asa(braco, h, [0, -0.78, -0.1], [[1.35, 1.35], [1.95, 0.5], [1.5, -0.2], [0.8, -0.55], [0, -0.45]].map(noBraco));
}

// Mão segurando o volante: a palma fica do lado do piloto e os dedos dão a volta no aro
export function maoNoVolante(volante, h, lado, raio) {
  const c = h.cores, VOLTA = 0.12, FIM = 1.95; // distância do dedo ao meio do aro; até onde ele dá a volta
  oval(volante, c.detalhe, lado * (raio + 0.04), 0, -0.16, 0.13, 0.2, 0.11);
  const noAro = (a, y, meio) => new THREE.Vector3(meio + lado * VOLTA * Math.cos(a), y, VOLTA * Math.sin(a));
  for (const y of [-0.125, 0, 0.125]) {
    const meio = lado * Math.sqrt(raio ** 2 - y ** 2);
    const curva = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => noAro(-1.5 + ((FIM + 1.5) * i) / 5, y, meio)));
    peca(volante, tubo(curva, () => 0.058, 0, 1, 8, 8), c.detalhe, 0, 0, 0);
    const fim = noAro(FIM, y, meio);
    oval(volante, c.detalhe, fim.x, fim.y, fim.z, 0.06, 0.06, 0.06);
    // A garra continua a curva do dedo
    const unha = peca(volante, garra, c.garra, fim.x, fim.y, fim.z);
    unha.rotation.set(0, Math.atan2(-lado * Math.sin(FIM), Math.cos(FIM)), (-lado * Math.PI) / 2, 'YXZ');
    unha.scale.set(0.6, 0.6, 0.62);
  }
}

// ---------- Cabeça ----------
// Forma comprida feita de fatias: cada uma diz [z, embaixo, em cima, meia largura, cor]. O alto é mais estreito.
// Com "pele", ela cobre a forma toda e as cores não são usadas
export function fatias(pai, lista, pele) {
  const PASSOS = 20, LADOS = 14, pontos = [], cores = [], faces = [], uvs = [];
  const lados = new THREE.CatmullRomCurve3(lista.map(([z, b, c]) => new THREE.Vector3(z, b, c)), false, 'centripetal');
  const largura = new THREE.CatmullRomCurve3(lista.map(([z, , , l]) => new THREE.Vector3(z, l, 0)), false, 'centripetal');
  const tons = lista.map((f) => new THREE.Color(f[4] ?? 0xffffff)), tom = new THREE.Color(), n = lista.length - 1;
  for (let i = 0; i <= PASSOS; i++) {
    const t = i / PASSOS, q = lados.getPoint(t), l = Math.max(0, largura.getPoint(t).y), d = Math.min(n - 1, Math.floor(t * n));
    tom.copy(tons[d]).lerp(tons[d + 1], t * n - d);
    for (let j = 0; j <= LADOS; j++) {
      const a = (j / LADOS) * Math.PI * 2, alto = (Math.sin(a) + 1) / 2;
      pontos.push(Math.cos(a) * l * (1 - 0.35 * alto), q.y + (q.z - q.y) * alto, q.x);
      cores.push(tom.r, tom.g, tom.b);
      uvs.push(j / LADOS, t * 1.4);
      if (i < PASSOS && j < LADOS) { const k = i * (LADOS + 1) + j; faces.push(k, k + 1, k + LADOS + 1, k + 1, k + LADOS + 2, k + LADOS + 1); }
    }
  }
  malha(pai, pontos, cores, faces, pele, uvs);
}

export function pilotoPtero(p, cabeca, h) {
  const c = h.cores;
  oval(p, c.roupa, 0, 0.56, -0.02, 0.48, 0.6, 0.43);
  oval(p, c.barriga, 0, 0.56, 0.16, 0.34, 0.5, 0.32);
  for (const x of [-1, 1]) oval(p, c.roupa, x * 0.48, 0.88, 0.03, 0.2, 0.2, 0.2);

  // Pescoço: vai junto com a cabeça
  const pescoco = new THREE.CatmullRomCurve3([[0, -0.78, -0.06], [0, -0.45, -0.14], [0, 0, -0.08]].map(v3));
  peca(cabeca, tubo(pescoco, () => 0.27), c.roupa, 0, 0, 0);
  oval(cabeca, c.barriga, 0, -0.52, 0.06, 0.2, 0.34, 0.15);

  // Cabeça comprida: a testa vai virando bico, que afina e entorta um pouco para baixo na ponta
  const PONTA = 0xd98a2b, BOCA = 0x7a2230;
  oval(cabeca, c.roupa, 0, 0.14, -0.02, 0.42, 0.44, 0.52);
  fatias(cabeca, [[0.05, -0.08, 0.52, 0.38, c.roupa], [0.45, -0.06, 0.47, 0.33, c.roupa], [0.8, -0.03, 0.34, 0.24, c.bico],
    [1.25, -0.01, 0.23, 0.155, c.bico], [1.7, -0.04, 0.12, 0.085, c.bico], [2.02, -0.13, -0.02, 0.03, PONTA], [2.1, -0.19, -0.16, 0.005, PONTA]]);
  fatias(cabeca, [[0.1, -0.16, -0.03, 0.3, BOCA], [0.6, -0.16, -0.02, 0.23, BOCA], [1.2, -0.14, -0.03, 0.12, BOCA], [1.6, -0.14, -0.1, 0.03, BOCA]]);
  fatias(cabeca, [[0, -0.36, -0.1, 0.33, c.roupa], [0.4, -0.36, -0.12, 0.29, c.roupa], [0.75, -0.32, -0.13, 0.21, c.bico],
    [1.25, -0.27, -0.15, 0.125, c.bico], [1.7, -0.22, -0.16, 0.05, PONTA], [1.86, -0.19, -0.18, 0.005, PONTA]]);
  // Crista de osso, que continua a linha do bico para trás
  fatias(cabeca, [[0.62, 0.36, 0.42, 0.04, c.roupa], [0.3, 0.35, 0.66, 0.12, c.enfeite], [-0.2, 0.3, 0.86, 0.14, c.enfeite],
    [-0.75, 0.52, 1.0, 0.09, c.enfeite], [-1.3, 0.86, 1.13, 0.045, c.enfeite], [-1.7, 1.17, 1.21, 0.005, c.enfeite]]);
  for (const x of [-1, 1]) {
    oval(cabeca, 0x5a2a16, x * 0.125, 0.19, 0.98, 0.02, 0.025, 0.1).rotation.x = 0.2;
    // Olhos espertos, com a pálpebra inclinada
    oval(cabeca, c.roupa, x * 0.28, 0.3, 0.26, 0.17, 0.18, 0.2);
    oval(cabeca, c.olhos, x * 0.33, 0.3, 0.33, 0.115, 0.13, 0.125);
    oval(cabeca, 0x1c1c2e, x * 0.35, 0.3, 0.435, 0.045, 0.09, 0.03);
    oval(cabeca, 0xffffff, x * 0.35 + 0.03, 0.345, 0.455, 0.02, 0.024, 0.012);
    oval(cabeca, c.enfeite, x * 0.31, 0.43, 0.32, 0.17, 0.055, 0.18).rotation.z = x * 0.38;
  }
}

// Pé magrinho com três dedos
export function peDePtero(pai, h, x, y, z, tamanho = 1) {
  oval(pai, h.cores.detalhe, x, y, z, 0.19 * tamanho, 0.13, 0.28 * tamanho);
  for (const lado of [-1, 0, 1]) peca(pai, garra, h.cores.garra, x + lado * 0.12 * tamanho, y - 0.02, z + 0.2 * tamanho);
}
