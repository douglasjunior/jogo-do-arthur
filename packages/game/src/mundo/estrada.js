import * as THREE from 'three';
import { N } from './pista.js';
import { CUBO, lambert } from './oficina.js';

// A estrada é feita de faixas compridas. As cores vêm do tema: cada uma é uma função do pedaço da pista
export function* criarEstrada(grupo, T, cores) {
  const { pos, dir, gramas, MEIA_ESTRADA: M } = T, material = lambert({ vertexColors: true, side: THREE.DoubleSide });
  let v = [], c = [];
  const q = [0, 1, 2, 3].map(() => new THREE.Vector3()), cr = new THREE.Color();
  // d é a distância do meio, fixa ou uma função do pedaço.
  // y é a altura a partir da estrada; { chao } desce até uma altura do mundo, fixa ou uma função do pedaço
  const por = (alvo, i, d, y) => {
    const k = i % N;
    alvo.copy(pos[k]).addScaledVector(dir[k], typeof d === 'function' ? d(k) : d);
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
  // Lugar da mureta de um lado, mais uns metros para fora
  const mureta = (l, fora = 0) => (k) => l * (gramas[l][k] + fora);
  faixa(mureta(-1), -0.06, mureta(1), -0.06, cores.beira);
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
    cores.paredes(faixa, l, mureta);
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

// Lugares da mureta, para ninguém cair da pista. Anda por ela de "cada" em "cada" metros, dos dois lados
export function lugaresDaMureta(T, cada, altura) {
  const lista = [];
  for (const l of [-1, 1]) {
    const linha = T.pos.map((p, i) => p.clone().addScaledVector(T.dir[i], (T.gramas[l][i] - 0.3) * l)), acum = [0];
    for (let i = 0; i < N; i++) acum.push(acum[i] + linha[i].distanceTo(linha[(i + 1) % N]));
    const total = Math.round(acum[N] / cada), pontos = [];
    for (let n = 0, i = 0; n < total; n++) {
      const alvo = (n / total) * acum[N];
      while (acum[i + 1] < alvo) i++;
      pontos.push(linha[i].clone().lerp(linha[(i + 1) % N], (alvo - acum[i]) / (acum[i + 1] - acum[i])));
    }
    pontos.forEach((p, n) => {
      const q = pontos[(n + 1) % total];
      lista.push({ x: p.x, y: p.y + altura, z: p.z, giro: Math.atan2(q.x - p.x, q.z - p.z), numero: n, lado: l });
    });
  }
  return lista;
}

// Portal de largada: o tema faz as colunas, e a faixa quadriculada é igual em todas as pistas
export function criarPortal(grupo, T, coluna, [clara, escura]) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, portal = new THREE.Group();
  T.quadro(2, f);
  portal.position.copy(f.p);
  portal.rotation.y = Math.atan2(f.t.x, f.t.z);
  const centro = Math.min(T.gramaEm(2, -1), T.gramaEm(2, 1)) - 1.8;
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
