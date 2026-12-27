// Kart de rock: guitarra no para-choque, caixas de som atrás do banco e tachinhas no aerofólio.
import * as THREE from 'three';
import { caixa, cilindro, aro, bola, peca } from './pecas.js';

const tachinha = new THREE.ConeGeometry(0.075, 0.2, 10);

// Um alto-falante virado para trás
function altoFalante(pai, c, x, y, raio) {
  const disco = (corDele, r, fundo, z) => {
    const m = peca(pai, cilindro, corDele, x, y, z);
    m.scale.set(fundo, r, r);
    m.rotation.y = Math.PI / 2;
  };
  disco(0x0c0c10, raio, 0.05, -0.27);
  disco(0x3d404d, raio * 0.78, 0.05, -0.282);
  disco(0x23242c, raio * 0.6, 0.05, -0.292);
  peca(pai, bola, c.miolo, x, y, -0.31).scale.set(raio * 0.3, raio * 0.3, 0.05);
  const borda = peca(pai, aro, c.metal, x, y, -0.29);
  borda.scale.set(raio, raio, 0.25);
}

function guitarra(pai, c, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = 0.1;
  pai.add(g);
  // Corpo pontudo, de guitarra de rock, com quatro pontas
  const forma = new THREE.Shape();
  [[-0.98, 0.42], [-0.42, 0.2], [0.02, 0.44], [-0.06, 0.1], [0.06, -0.06], [0.1, -0.4], [-0.36, -0.22], [-0.8, -0.42], [-0.66, 0]].forEach(([a, b], i) => (i ? forma.lineTo(a, b) : forma.moveTo(a, b)));
  const borda = (medida, fundo) => new THREE.ExtrudeGeometry(forma, { depth: fundo, bevelEnabled: true, bevelSize: medida, bevelThickness: 0.03, bevelSegments: 2 });
  peca(g, borda(0.055, 0.1), c.metal, 0, 0, -0.02);
  peca(g, borda(0.02, 0.1), c.estampa, 0, 0, 0.03);
  // Braço, trastes, mão com as tarraxas, captadores e cordas
  peca(g, caixa(1.5, 0.15, 0.1), 0x5a3520, 0.72, 0.02, 0.16);
  for (let i = 0; i < 9; i++) peca(g, caixa(0.02, 0.15, 0.02), c.metal, 0.28 + i * 0.13, 0.02, 0.215);
  const mao = peca(g, caixa(0.42, 0.25, 0.09), 0x15151b, 1.56, 0.04, 0.15);
  mao.rotation.z = 0.12;
  for (const a of [1.45, 1.57, 1.69]) for (const l of [-1, 1]) peca(g, bola, c.metal, a, 0.04 + l * 0.15, 0.16).scale.setScalar(0.04);
  for (const a of [-0.12, -0.36]) peca(g, caixa(0.1, 0.24, 0.05), 0x15151b, a, 0.02, 0.17);
  peca(g, caixa(0.07, 0.24, 0.06), c.metal, -0.54, 0.02, 0.17);
  for (const b of [-0.045, -0.015, 0.015, 0.045]) peca(g, caixa(2.0, 0.008, 0.008), 0xf4f6fb, 0.46, 0.02 + b, 0.225);
}

export function vestirKartDeRock(corpo, h) {
  const c = h.cores;
  guitarra(corpo, c, -0.42, 0.6, 2.2);
  // Amplificador: é o que mais se vê na corrida
  const som = new THREE.Group();
  som.position.set(0, 1.3, -1.6);
  corpo.add(som);
  peca(som, caixa(1.46, 1.02, 0.5), 0x24252e, 0, 0, 0);
  for (const y of [-0.49, 0.49]) peca(som, caixa(1.5, 0.06, 0.54), c.metal, 0, y, 0);
  altoFalante(som, c, -0.35, -0.1, 0.29);
  altoFalante(som, c, 0.35, -0.1, 0.29);
  peca(som, caixa(1.3, 0.16, 0.06), 0xe0b24a, 0, 0.34, -0.25);
  for (let i = -3; i <= 3; i++) peca(som, bola, i === 3 ? 0xff3326 : 0x15151b, i * 0.17, 0.34, -0.29).scale.setScalar(0.045);
  // Escapamentos cromados
  for (const x of [-0.55, 0.55]) {
    const cano = (corDele, raio, comprido, z) => { const m = peca(corpo, cilindro, corDele, x, 0.66, z); m.scale.set(comprido, raio, raio); m.rotation.y = Math.PI / 2; };
    cano(c.metal, 0.17, 0.9, -2);
    cano(0x15151b, 0.12, 0.02, -2.455);
  }
  // Tachinhas pontudas no aerofólio
  for (let i = -4; i <= 4; i++) peca(corpo, tachinha, c.metal, i * 0.28, 2.12, -1.7);
}
