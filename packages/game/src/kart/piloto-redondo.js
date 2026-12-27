import * as THREE from 'three';
import { peca, bola, touca, capsula, anel, tiraFina, sorriso } from './pecas.js';

// Piloto feito de bolas e cápsulas
export function pilotoRedondo(p, cabeca, h) {
  const c = h.cores;
  const oval = (pai, cor, x, y, z, l, a, f) => {
    const m = peca(pai, bola, cor, x, y, z);
    m.scale.set(l, a, f);
    return m;
  };
  // Corpo: colete por fora, roupa aparecendo no peito
  oval(p, c.detalhe, 0, 0.6, 0, 0.6, 0.64, 0.46);
  oval(p, c.roupa, 0, 0.62, 0.2, 0.34, 0.54, 0.32);
  for (const x of [-0.08, 0.08]) {
    const seta = peca(p, capsula, c.enfeite, x, 0.7, 0.53);
    seta.scale.setScalar(0.05);
    seta.rotation.z = Math.sign(x) * 0.75;
  }
  for (const x of [-1, 1]) {
    oval(p, c.roupa, x * 0.56, 0.86, 0.05, 0.22, 0.22, 0.22);
  }
  const gola = peca(p, anel, c.detalhe, 0, 1.12, 0);
  gola.scale.set(0.38, 0.38, 0.5);
  gola.rotation.x = Math.PI / 2;

  // Cabeça
  oval(cabeca, c.pele, 0, 0, 0, 0.74, 0.7, 0.68);
  oval(cabeca, c.pele, 0, -0.06, 0.69, 0.09, 0.08, 0.08);
  for (const x of [-1, 1]) {
    oval(cabeca, c.pele, x * 0.74, -0.02, 0, 0.13, 0.18, 0.15);
    oval(cabeca, 0x1c1c2e, x * 0.25, 0.06, 0.62, 0.09, 0.135, 0.06);
    oval(cabeca, 0xffffff, x * 0.25 + 0.03, 0.11, 0.675, 0.03, 0.04, 0.02);
  }
  peca(cabeca, sorriso, 0x7a2230, 0, -0.18, 0.62).rotation.x = 0.25;

  // Cabelo arrepiado
  const cabelo = peca(cabeca, touca, c.cabelo, 0, 0.02, -0.02);
  cabelo.scale.set(0.79, 0.76, 0.74);
  cabelo.rotation.x = -0.5;
  for (const [x, z, giro, a] of [[-0.42, 0.05, 0.6, 0.26], [-0.16, 0.12, 0.2, 0.34], [0.14, 0.1, -0.2, 0.36], [0.42, 0.05, -0.6, 0.26], [0, -0.3, 0, 0.3]])
    oval(cabeca, c.cabelo, x, 0.72 - Math.abs(x) * 0.35, z, 0.17, a, 0.18).rotation.z = giro;

  // Óculos de piloto na testa
  const tira = peca(cabeca, tiraFina, 0x37415c, 0, 0.36, -0.02);
  tira.scale.set(0.7, 0.67, 1.1);
  tira.rotation.x = Math.PI / 2;
  for (const x of [-0.24, 0.24]) {
    const lente = new THREE.Group();
    lente.position.set(x, 0.38, 0.62);
    lente.rotation.set(-0.3, x * 0.9, 0);
    cabeca.add(lente);
    peca(lente, anel, c.enfeite, 0, 0, 0.04).scale.set(0.17, 0.17, 0.22);
    oval(lente, 0x9beaff, 0, 0, 0.02, 0.17, 0.17, 0.08);
  }
}
