// Chester, o roqueiro: moicano descolorido e espetado, camiseta preta e boca aberta de quem está cantando.
import * as THREE from 'three';
import { caixa, anel, bola, peca } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';
import { criarRosto, curva } from './rosto.js';

const { frente, formaDaCabeca, noRosto, olho } = criarRosto({ largo: 0.59, testa: 0.66, queixo: 0.82, fundo: 0.6, nuca: 0.58, afina: 0.27 });
const OLHO = { x: 0.222, y: 0.05, largo: 0.108, cima: 0.078, baixo: 0.062 };
const espeto = new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0);
const CIMA = new THREE.Vector3(0, 1, 0);

export function pilotoRoqueiro(p, cabeca, h) {
  const c = h.cores;
  // Camiseta preta com um raio no peito, cinto de tachinhas e corrente
  oval(p, c.roupa, 0, 0.62, 0, 0.53, 0.64, 0.4);
  oval(p, c.calca, 0, 0.12, 0, 0.5, 0.24, 0.42);
  for (const x of [-1, 1]) oval(p, c.roupa, x * 0.5, 0.96, 0, 0.22, 0.21, 0.23);
  peca(p, tubo(curva([0, 1.05, 0], [0, 1.25, 0.02], [0, 1.4, 0.03]), () => 0.19, 0, 1, 6, 14), c.pele, 0, 0, 0);
  const raio = new THREE.Shape([[0.06, 0.25], [-0.15, -0.04], [-0.02, -0.04], [-0.09, -0.27], [0.15, 0.06], [0.02, 0.06], [0.12, 0.25]].map(([a, b]) => new THREE.Vector2(a, b)));
  peca(p, new THREE.ExtrudeGeometry(raio, { depth: 0.05, bevelEnabled: false }), c.estampa, 0, 0.72, 0.365).rotation.x = -0.12;
  const cinto = peca(p, anel, 0x0f0f14, 0, 0.27, 0);
  cinto.scale.set(0.42, 0.35, 0.22);
  cinto.rotation.x = Math.PI / 2;
  for (let i = -4; i <= 4; i++) { const a = i * 0.3; peca(p, bola, c.metal, Math.sin(a) * 0.545, 0.27, Math.cos(a) * 0.455).scale.setScalar(0.042); }

  // Cabeça raspada dos lados
  peca(cabeca, formaDaCabeca(), c.pele, 0, 0, 0);
  oval(cabeca, c.raspado, 0, 0.17, -0.1, 0.605, 0.525, 0.565);
  oval(cabeca, c.raspado, 0, -0.12, -0.24, 0.5, 0.4, 0.38);
  for (const x of [-1, 1]) {
    const orelha = oval(cabeca, c.pele, x * 0.61, -0.06, -0.03, 0.08, 0.18, 0.13);
    orelha.rotation.set(0, -x * 0.45, -x * 0.14);
    const dentro = oval(cabeca, c.corado, x * 0.648, -0.05, 0.015, 0.042, 0.115, 0.075);
    dentro.rotation.set(0, -x * 0.45, -x * 0.14);
    const alargador = peca(cabeca, anel, c.metal, x * 0.655, -0.2, 0.02);
    alargador.scale.set(0.042, 0.042, 0.05);
    alargador.rotation.y = x * 1.1;
    olho(cabeca, c, x, OLHO);
    // Sobrancelha reta, de quem canta com vontade
    const sobrancelha = [[0.085, 0.165], [0.215, 0.225], [0.35, 0.2]].map(([a, b]) => [x * a, b, frente(a, b) + 0.008]);
    peca(cabeca, tubo(curva(...sobrancelha), (t) => 0.031 - 0.016 * t, 0, 1, 10, 6), c.sobrancelha, 0, 0, 0);
    oval(cabeca, c.pele, x * 0.052, -0.165, 0.6, 0.038, 0.032, 0.045);
  }
  peca(cabeca, tubo(curva([0, 0.06, 0.565], [0, -0.04, 0.61], [0, -0.14, 0.645]), (t) => 0.034 + 0.024 * t, 0, 1, 8, 10), c.pele, 0, 0, 0);
  oval(cabeca, c.pele, 0, -0.145, 0.645, 0.06, 0.052, 0.056);
  // Boca bem aberta, com os dentes de cima, a língua e a argolinha no lábio
  const boca = (l, cima, baixo, corDela, folga) => noRosto(cabeca, corDela, l, (u) => -0.31 + cima * Math.sqrt(1 - u * u) * 0.6, (u) => -0.31 - baixo * Math.sqrt(1 - u * u), folga);
  boca(0.2, 0.05, 0.215, c.labio, 0.01);
  boca(0.17, 0.026, 0.186, 0x4c1420, 0.02);
  noRosto(cabeca, 0xffffff, 0.15, (u) => -0.31 + 0.012 * Math.sqrt(1 - u * u), (u) => -0.31 - 0.052 * Math.sqrt(1 - u * u), 0.027);
  noRosto(cabeca, 0xe0707c, 0.1, (u) => -0.43 + 0.016 * (1 - u * u), (u) => -0.43 - 0.055 * Math.sqrt(1 - u * u), 0.025);
  const argola = peca(cabeca, anel, c.metal, 0, -0.545, frente(0, -0.545) + 0.012);
  argola.scale.set(0.024, 0.032, 0.03);

  // Moicano: um leque de espetos da testa até a nuca, com a raiz mais escura e a ponta quase branca
  const centro = new THREE.Vector3(0, 0.1, -0.08), sentido = new THREE.Vector3();
  const espetar = (a, lado, comprido, grosso, corDela, afasta = 0.5) => {
    sentido.set(lado, Math.cos(a), Math.sin(a)).normalize();
    const m = peca(cabeca, espeto, corDela, centro.x + sentido.x * afasta, centro.y + sentido.y * afasta, centro.z + sentido.z * afasta);
    m.quaternion.setFromUnitVectors(CIMA, sentido);
    m.scale.set(grosso, comprido, grosso);
  };
  const N = 11;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = 0.85 - t * 2.75, alto = 0.62 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12));
    espetar(a, 0, alto, 0.13, i % 2 ? c.cabelo : c.ponta);
    for (const x of [-1, 1]) {
      espetar(a - 0.11, x * 0.2, alto * 0.82, 0.115, i % 2 ? c.ponta : c.cabelo, 0.49);
      espetar(a - 0.04, x * 0.27, alto * 0.4, 0.12, c.raiz, 0.47);
    }
  }
}
