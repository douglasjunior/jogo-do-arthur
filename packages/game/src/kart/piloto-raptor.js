// Velociraptor de verdade: focinho comprido, pele de escamas, listras, garras e rabo.
import * as THREE from 'three';
import { peca, bola, cor } from './pecas.js';
import { escamas } from './pinturas.js';
import { pontas, garra } from './piloto-dino.js';

const MARFIM = 0xfff6dc;

export const oval = (pai, corDele, x, y, z, l, a, f) => {
  const m = peca(pai, bola, corDele, x, y, z);
  m.scale.set(l, a, f);
  return m;
};

// Tubo que segue uma curva entre "de" e "ate" (0 a 1) e muda de grossura no caminho
export function tubo(curva, grossura, de = 0, ate = 1, PASSOS = Math.max(3, Math.ceil(22 * (ate - de))), LADOS = 12) {
  const pontos = Array.from({ length: PASSOS + 1 }, (_, i) => curva.getPoint(de + ((ate - de) * i) / PASSOS));
  const trecho = new THREE.CatmullRomCurve3(pontos), geo = new THREE.TubeGeometry(trecho, PASSOS, 1, LADOS);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= PASSOS; i++) {
    const centro = trecho.getPointAt(i / PASSOS), r = grossura(de + ((ate - de) * i) / PASSOS);
    for (let j = 0; j <= LADOS; j++) {
      const n = i * (LADOS + 1) + j;
      v.fromBufferAttribute(p, n).sub(centro).multiplyScalar(r).add(centro);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  return geo;
}

// Rabo listrado que afina até a ponta
export function raboDeRaptor(pai, h, caminho) {
  const c = h.cores, curva = new THREE.CatmullRomCurve3(caminho.map((p) => new THREE.Vector3(...p)));
  const grossura = (t) => 0.27 * (1 - t) + 0.035;
  peca(pai, tubo(curva, grossura), c.roupa, 0, 0, 0);
  for (const t of [0.26, 0.38, 0.5, 0.62, 0.74, 0.86]) peca(pai, tubo(curva, (q) => grossura(q) + 0.008, t, t + 0.055), c.enfeite, 0, 0, 0);
}

export function pilotoRaptor(p, cabeca, h) {
  const c = h.cores;
  // Corpo magro, com a barriga clara e listras nas costas
  oval(p, c.roupa, 0, 0.56, -0.02, 0.5, 0.62, 0.45);
  oval(p, c.barriga, 0, 0.56, 0.17, 0.33, 0.52, 0.32);
  for (const x of [-1, 1]) {
    oval(p, c.roupa, x * 0.5, 0.86, 0.03, 0.2, 0.2, 0.2);
    for (const y of [0.4, 0.62, 0.84]) oval(p, c.enfeite, x * 0.38, y, -0.12, 0.12, 0.04, 0.24).rotation.z = x * 0.5;
  }

  // Pescoço: vai junto com a cabeça
  const pescoco = new THREE.CatmullRomCurve3([[0, -0.78, -0.08], [0, -0.45, -0.16], [0, 0, -0.1]].map((q) => new THREE.Vector3(...q)));
  peca(cabeca, tubo(pescoco, (t) => 0.37 - 0.05 * t), c.roupa, 0, 0, 0);
  oval(cabeca, c.barriga, 0, -0.5, 0.08, 0.23, 0.36, 0.16);

  // Cabeça alta e estreita, com o focinho fundo e a mandíbula forte
  oval(cabeca, c.roupa, 0, 0.2, -0.02, 0.42, 0.52, 0.48);
  oval(cabeca, c.roupa, 0, 0.19, 0.48, 0.29, 0.36, 0.56);
  oval(cabeca, c.roupa, 0, 0.17, 0.86, 0.225, 0.29, 0.25);
  oval(cabeca, 0x7a2230, 0, -0.13, 0.42, 0.27, 0.09, 0.58);
  oval(cabeca, c.roupa, 0, -0.27, 0.36, 0.27, 0.16, 0.6);
  oval(cabeca, c.barriga, 0, -0.33, 0.38, 0.235, 0.14, 0.56);
  const dentes = [];
  for (let i = 0; i < 11; i++) {
    const a = ((i / 10) * 2 - 1) * 1.75, t = i % 3 === 1 ? 0.19 : 0.13;
    dentes.push([Math.sin(a) * 0.25, -0.06 - t / 2, 0.46 + Math.cos(a) * 0.55, t, Math.PI]);
  }
  peca(cabeca, pontas(dentes), MARFIM, 0, 0, 0);

  for (const x of [-1, 1]) {
    // Bochecha forte e canto da boca puxado para cima: ele está rindo
    oval(cabeca, c.roupa, x * 0.31, -0.06, 0.04, 0.13, 0.32, 0.27);
    oval(cabeca, 0x7a2230, x * 0.3, -0.06, 0.29, 0.05, 0.04, 0.13).rotation.x = 0.6;
    oval(cabeca, 0x2b2233, x * 0.125, 0.3, 1.04, 0.035, 0.05, 0.04);
    // Crista de osso do olho até o nariz
    oval(cabeca, c.roupa, x * 0.15, 0.46, 0.56, 0.075, 0.075, 0.4).rotation.x = 0.16;
    // Olhos espertos, com a pálpebra inclinada
    oval(cabeca, c.roupa, x * 0.29, 0.44, 0.24, 0.18, 0.2, 0.22);
    oval(cabeca, c.olhos, x * 0.33, 0.43, 0.34, 0.125, 0.14, 0.13);
    oval(cabeca, 0x1c1c2e, x * 0.345, 0.43, 0.455, 0.032, 0.1, 0.03);
    oval(cabeca, 0xffffff, x * 0.345 + 0.03, 0.475, 0.475, 0.02, 0.024, 0.012);
    oval(cabeca, c.enfeite, x * 0.31, 0.57, 0.32, 0.18, 0.06, 0.2).rotation.z = x * 0.42;
    // Listras nas bochechas
    for (const y of [0.08, 0.26]) oval(cabeca, c.enfeite, x * 0.385, y, -0.14, 0.05, 0.035, 0.19);
  }

  // Listras escuras do alto da cabeça até a nuca
  for (const [y, z, l] of [[0.66, -0.16, 0.16], [0.5, -0.36, 0.2], [0.24, -0.47, 0.21], [-0.06, -0.48, 0.19], [-0.36, -0.47, 0.17]])
    oval(cabeca, c.enfeite, 0, y, z, l, 0.045, 0.07).rotation.x = -0.6;
}

// Pé com três garras e a garra grande, levantada, que só os raptores têm
export function peDeRaptor(pai, h, x, y, z) {
  oval(pai, h.cores.detalhe, x, y, z, 0.22, 0.16, 0.34);
  for (const lado of [-1, 0, 1]) peca(pai, garra, h.cores.garra, x + lado * 0.13, y - 0.02, z + 0.27);
  const grande = peca(pai, garra, h.cores.garra, x - Math.sign(x) * 0.17, y + 0.12, z + 0.1);
  grande.scale.setScalar(1.35);
  grande.rotation.x = -0.8;
}

// Garras curvadas nas pontas do para-choque
export function garrasNoParachoque(corpo, h) {
  for (const x of [-1, -0.72, -0.44, 0.44, 0.72, 1]) peca(corpo, garra, MARFIM, x, 0.6, 2.14).scale.set(1.25, 1.25, 1.35);
}

// Troca a cor lisa da pele por escamas
export function vestirEscamas(grupo, h) {
  for (const corDela of [h.cores.roupa, h.cores.detalhe]) {
    const lisa = cor(corDela), pele = escamas(corDela);
    grupo.traverse((m) => { if (m.material === lisa) m.material = pele; });
  }
}
