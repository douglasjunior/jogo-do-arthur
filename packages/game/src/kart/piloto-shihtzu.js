// Shih Tzu: cabeça redonda, olhos grandes, focinho curto com bigode, orelhas compridas,
// rabinho de cavalo com laço, patinhas caramelo e o rabo peludo curvado para cima.
import * as THREE from 'three';
import { peca } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';

const curva = (pontos) => new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q)));
// Mecha de pelo: engorda no meio e termina em ponta
export const mecha = (pai, corDela, grossa, ...pontos) =>
  peca(pai, tubo(curva(pontos), (t) => grossa * (0.12 + 0.88 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.7), 0, 1, 9, 8), corDela, 0, 0, 0);

// Laço de fita: vermelho atrás, risco dourado, rosa na frente e uma pedra verde no meio
function asaDoLaco(lado, tamanho, fundura) {
  const f = new THREE.Shape(), q = (x, y) => [lado * x * tamanho, y * tamanho];
  f.moveTo(...q(0, -0.05));
  f.quadraticCurveTo(...q(0.16, -0.2), ...q(0.34, -0.23));
  f.quadraticCurveTo(...q(0.41, 0), ...q(0.34, 0.23));
  f.quadraticCurveTo(...q(0.16, 0.2), ...q(0, 0.05));
  return new THREE.ExtrudeGeometry(f, { depth: fundura, bevelEnabled: false, curveSegments: 6 });
}
export function laco(pai, h, x, y, z, tamanho) {
  const c = h.cores, g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(tamanho);
  pai.add(g);
  for (const l of [-1, 1]) {
    peca(g, asaDoLaco(l, 1.12, 0.05), c.enfeite, 0, 0, -0.03).rotation.z = l * 0.12;
    peca(g, asaDoLaco(l, 1, 0.06), c.ouro, 0, 0, -0.01);
    peca(g, asaDoLaco(l, 0.9, 0.08), c.fita, 0, 0, 0);
  }
  oval(g, c.ouro, 0, 0, 0.07, 0.09, 0.135, 0.05);
  oval(g, c.pedra, 0, 0, 0.095, 0.06, 0.1, 0.05);
  oval(g, 0xffffff, -0.018, 0.04, 0.138, 0.014, 0.022, 0.01);
}

// Rabo de pluma, com mechas caindo dos dois lados
export function raboDeShihTzu(p, h, caminho) {
  const c = h.cores, eixo = curva(caminho);
  peca(p, tubo(eixo, (t) => 0.1 + 0.1 * Math.sin(t * Math.PI), 0, 1, 12, 10), c.roupa, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = eixo.getPoint(0.4 + i * 0.12);
    for (const l of [-1, 1])
      mecha(p, i % 3 === 1 ? c.mel : c.roupa, 0.15, [a.x, a.y, a.z], [a.x + l * 0.2, a.y + 0.04, a.z - 0.05], [a.x + l * 0.32, a.y - 0.3, a.z - 0.1]);
  }
}

export function pilotoShihTzu(p, cabeca, h) {
  const c = h.cores;
  // Corpo fofinho, com o peito peludo
  oval(p, c.roupa, 0, 0.55, 0, 0.6, 0.64, 0.5);
  for (const x of [-1, 1]) oval(p, c.roupa, x * 0.54, 0.86, 0.02, 0.25, 0.25, 0.25);
  for (const [x, y] of [[0, 0.98], [-0.2, 0.92], [0.2, 0.92], [-0.1, 0.7], [0.1, 0.7]])
    mecha(p, c.roupa, 0.14, [x, y + 0.1, 0.34], [x * 1.1, y - 0.08, 0.52], [x * 1.2, y - 0.32, 0.5]);

  // Cabeça e bochechas
  oval(cabeca, c.roupa, 0, 0, 0, 0.7, 0.66, 0.62);
  for (const x of [-1, 1]) {
    // Sombra caramelo em volta dos olhos, olhos grandes e brilhantes
    oval(cabeca, c.pele, x * 0.29, -0.01, 0.5, 0.21, 0.23, 0.13);
    oval(cabeca, 0xffffff, x * 0.285, 0.05, 0.565, 0.165, 0.175, 0.1);
    oval(cabeca, 0x17121a, x * 0.27, 0.045, 0.6, 0.142, 0.155, 0.09);
    oval(cabeca, 0xffffff, x * 0.27 + 0.045, 0.1, 0.682, 0.038, 0.045, 0.018);
    oval(cabeca, 0xffffff, x * 0.27 - 0.045, 0.0, 0.683, 0.018, 0.022, 0.012);
  }

  // Barba caramelo por baixo, boca com a linguinha e focinho curto
  for (const [x, para, tam] of [[0, 0, 0.62], [-0.13, -0.17, 0.58], [0.13, 0.17, 0.58]])
    mecha(cabeca, c.pele, 0.13, [x, -0.3, 0.5], [x * 1.2, -0.48, 0.58], [para, -0.2 - tam, 0.5]);
  oval(cabeca, 0x3a1c20, 0, -0.33, 0.66, 0.13, 0.09, 0.09);
  oval(cabeca, 0xf08a9a, 0, -0.355, 0.71, 0.08, 0.055, 0.075);
  for (const x of [-1, 1]) oval(cabeca, 0xffffff, x * 0.12, -0.2, 0.64, 0.165, 0.125, 0.14);
  oval(cabeca, 0xffffff, 0, -0.06, 0.6, 0.12, 0.12, 0.12);
  oval(cabeca, 0x1a171c, 0, -0.1, 0.77, 0.115, 0.085, 0.075);
  oval(cabeca, 0x8d8a94, -0.03, -0.055, 0.83, 0.035, 0.016, 0.014);

  for (const x of [-1, 1]) {
    // Bigode comprido, caindo para os lados
    mecha(cabeca, 0xffffff, 0.12, [x * 0.06, -0.17, 0.72], [x * 0.24, -0.28, 0.73], [x * 0.33, -0.56, 0.66], [x * 0.3, -0.82, 0.58]);
    mecha(cabeca, c.roupa, 0.13, [x * 0.12, -0.13, 0.68], [x * 0.38, -0.27, 0.62], [x * 0.48, -0.55, 0.55], [x * 0.46, -0.78, 0.48]);
    mecha(cabeca, c.mel, 0.12, [x * 0.4, -0.12, 0.5], [x * 0.56, -0.32, 0.42], [x * 0.6, -0.56, 0.38], [x * 0.56, -0.76, 0.34]);
    // Testa: mechas puxadas para o laço, com a raiz arredondada
    for (const [corDela, r, a, b, z] of [[0xffffff, 0.074, 0.07, 0.12, 0.63], [c.roupa, 0.096, 0.26, 0.24, 0.58], [c.mel, 0.11, 0.5, 0.2, 0.42]]) oval(cabeca, corDela, x * a, b, z, r, r, r);
    mecha(cabeca, 0xffffff, 0.1, [x * 0.07, 0.12, 0.63], [x * 0.08, 0.36, 0.58], [x * 0.03, 0.64, 0.36]);
    mecha(cabeca, c.roupa, 0.13, [x * 0.26, 0.24, 0.58], [x * 0.24, 0.46, 0.48], [x * 0.05, 0.68, 0.28]);
    mecha(cabeca, c.mel, 0.15, [x * 0.5, 0.2, 0.42], [x * 0.42, 0.48, 0.32], [x * 0.08, 0.7, 0.2]);
    // Orelhas compridas, como cortinas de pelo
    for (const [corDela, grossa, z, abre, desce] of [[c.roupa, 0.17, 0.26, 0.8, -0.66], [c.mel, 0.18, 0.1, 0.89, -0.76], [c.roupa, 0.18, -0.07, 0.9, -0.72], [c.sombra, 0.17, -0.24, 0.84, -0.64]])
      mecha(cabeca, corDela, grossa, [x * 0.38, 0.5, z * 0.7], [x * (abre - 0.14), 0.28, z], [x * abre, -0.2, z * 1.1], [x * (abre - 0.03), desce, z * 1.15]);
    // Rabinho de cavalo, que abre como um chafariz
    mecha(cabeca, c.roupa, 0.19, [0, 0.62, 0.2], [x * 0.13, 0.94, 0.16], [x * 0.38, 1, 0.08], [x * 0.62, 0.62, 0.02]);
    mecha(cabeca, c.mel, 0.19, [0, 0.62, 0.14], [x * 0.09, 1, 0.04], [x * 0.3, 1.04, -0.14], [x * 0.5, 0.62, -0.32]);
  }
  mecha(cabeca, c.roupa, 0.2, [0, 0.62, 0.16], [0, 1.03, 0.06], [0, 1.06, -0.24], [0, 0.6, -0.54]);
  // Pelo da nuca, para quem vê de trás
  for (const [i, x] of [-0.42, -0.21, 0, 0.21, 0.42].entries())
    mecha(cabeca, i % 2 ? c.mel : c.roupa, 0.17, [x * 0.6, 0.5, -0.36], [x, 0.1, -0.6], [x * 1.1, -0.35, -0.58], [x * 1.1, -0.68, -0.46]);
  oval(cabeca, c.enfeite, 0, 0.42, 0.615, 0.055, 0.03, 0.05);
  laco(cabeca, h, 0, 0.7, 0.4, 0.82);
}
