import * as THREE from 'three';
import { N } from './pista.js';
import { CUBO, lambert } from './oficina.js';

// A estrada é feita de faixas compridas. As cores vêm do tema: cada uma é uma função do pedaço da pista
export function* criarEstrada(grupo, T, cores) {
  const { pos, dir, MEIA_ESTRADA: M, GRAMA: G } = T, material = lambert({ vertexColors: true, side: THREE.DoubleSide });
  let v = [], c = [];
  const q = [0, 1, 2, 3].map(() => new THREE.Vector3()), cr = new THREE.Color();
  // y é a altura a partir da estrada; { chao } desce até uma altura do mundo, fixa ou uma função do pedaço
  const por = (alvo, i, d, y) => {
    const k = i % N;
    alvo.copy(pos[k]).addScaledVector(dir[k], d);
    alvo.y = typeof y === 'object' ? (typeof y.chao === 'function' ? y.chao(k) : y.chao) : pos[k].y + y;
  };
  const faixa = (d0, y0, d1, y1, corDe) => {
    for (let i = 0; i < N; i++) {
      const hex = corDe(i);
      if (hex === null) continue;
      por(q[0], i, d0, y0); por(q[1], i, d1, y1); por(q[2], i + 1, d1, y1); por(q[3], i + 1, d0, y0);
      cr.setHex(hex);
      for (const n of [0, 1, 2, 0, 2, 3]) { v.push(q[n].x, q[n].y, q[n].z); c.push(cr.r, cr.g, cr.b); }
    }
  };
  // Junta as faixas em malhas de tamanho médio: uma só, gigante, travaria a tela ao ficar pronta
  const fechar = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    const malha = new THREE.Mesh(g, material);
    malha.receiveShadow = true;
    grupo.add(malha);
    v = []; c = [];
  };
  faixa(-G, -0.06, G, -0.06, cores.beira);
  yield;
  // Com ladrilhos, a estrada é dividida também para os lados
  const colunas = cores.ladrilhos ?? 1, largura = (2 * M) / colunas;
  for (let x = 0; x < colunas; x++) {
    faixa(x * largura - M, 0, (x + 1) * largura - M, 0, (i) => cores.estrada(i, x));
    if (x % 3 === 2) { yield; fechar(); }
    yield;
  }
  for (const l of [-1, 1]) {
    faixa(l * M, 0.03, l * (M + 1), 0.03, cores.zebra);
    yield;
    cores.paredes(faixa, l, G);
    yield;
    fechar();
    yield;
  }
  const [a, b] = cores.largada;
  faixa(-0.22, 0.03, 0.22, 0.03, (i) => (i % 8 < 4 && i >= 5 ? cores.risco : null));
  const casa = M / 5;
  for (let x = 0; x < 10; x++) faixa(x * casa - M, 0.05, (x + 1) * casa - M, 0.05, (i) => (i < 4 ? (((i >> 1) + x) % 2 ? a : b) : null));
  fechar();
}

// Lugares da mureta, para ninguém cair da pista
export function lugaresDaMureta(T, cada, altura) {
  const lista = [], f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, total = Math.floor(T.COMPRIMENTO / cada);
  for (let i = 0; i < total; i++)
    for (const l of [-1, 1]) {
      T.quadro((i / total) * T.COMPRIMENTO, f);
      const d = (T.GRAMA - 0.3) * l;
      lista.push({ x: f.p.x + f.r.x * d, y: f.p.y + altura, z: f.p.z + f.r.z * d, giro: Math.atan2(f.t.x, f.t.z), numero: i, lado: l });
    }
  return lista;
}

// Portal de largada: o tema faz as colunas, e a faixa quadriculada é igual em todas as pistas
export function criarPortal(grupo, T, coluna, [clara, escura]) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, portal = new THREE.Group();
  T.quadro(2, f);
  portal.position.copy(f.p);
  portal.rotation.y = Math.atan2(f.t.x, f.t.z);
  const centro = T.GRAMA - 2.4;
  for (const l of [-1, 1]) coluna(portal, l * centro, l);
  const largo = (centro * 2 + 1.7) / 13;
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(CUBO, lambert({ color: (i % 13 + (i > 12)) % 2 ? clara : escura }));
    b.scale.set(largo, 1.2, 1.2);
    b.position.set(((i % 13) - 6) * largo, 12 + (i > 12 ? 1.2 : 0), 0);
    portal.add(b);
  }
  grupo.add(portal);
}
