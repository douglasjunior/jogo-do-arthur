// Espinossauro: vela grande nas costas, focinho comprido de crocodilo, escamas, garras e rabo.
import * as THREE from 'three';
import { peca } from './pecas.js';
import { escamas } from './pinturas.js';
import { pontas } from './piloto-dino.js';
import { oval, tubo } from './piloto-raptor.js';
import { fatias, malha } from './piloto-ptero.js';

const MARFIM = 0xfff6dc, BOCA = 0x7a2230;

// Vela: a pele fica esticada entre os espinhos, que nascem nas costas e abrem como um leque.
// Cada espinho: [altura e fundo de onde nasce, altura e fundo da ponta]
const VELA = [[1.02, -0.3, 1.9, -0.6], [1.06, -0.4, 2.75, -0.8], [1.1, -0.52, 3.32, -1.12], [1.12, -0.66, 3.42, -1.54], [1.13, -0.8, 3.08, -1.98], [1.14, -0.92, 2.4, -2.26], [1.14, -1, 1.6, -2.22]];
export function velaNasCostas(p, h, desce = 0) {
  const ENTRE = 5, ALTO = 8, n = VELA.length - 1, pontos = [], cores = [], faces = [], c = h.cores;
  const baixo = new THREE.Color(c.roupa), meio = new THREE.Color(c.vela), cima = new THREE.Color(c.pontaDaVela), tom = new THREE.Color();
  for (let i = 0; i <= n * ENTRE; i++) {
    const d = Math.min(n - 1, Math.floor(i / ENTRE)), f = i / ENTRE - d;
    const [y0, z0, y1, z1] = VELA[d].map((v, k) => v + (VELA[d + 1][k] - v) * f);
    for (let j = 0; j <= ALTO; j++) {
      const v = (j / ALTO) * (1 - 0.1 * Math.sin(f * Math.PI)); // a beirada entra um pouquinho entre os espinhos
      pontos.push(0, y0 + (y1 - y0) * v - desce, z0 + (z1 - z0) * v);
      if (v < 0.5) tom.copy(baixo).lerp(meio, v * 2); else tom.copy(meio).lerp(cima, (v - 0.5) * 2);
      cores.push(tom.r, tom.g, tom.b);
      if (i < n * ENTRE && j < ALTO) { const q = i * (ALTO + 1) + j; faces.push(q, q + 1, q + ALTO + 1, q + 1, q + ALTO + 2, q + ALTO + 1); }
    }
  }
  malha(p, pontos, cores, faces);
  for (const [y0, z0, y1, z1] of VELA) {
    const curva = new THREE.LineCurve3(new THREE.Vector3(0, y0 - desce, z0), new THREE.Vector3(0, y0 + (y1 - y0) * 1.04 - desce, z0 + (z1 - z0) * 1.04));
    peca(p, tubo(new THREE.CatmullRomCurve3(curva.getPoints(3)), (t) => 0.075 * (1 - t * 0.6), 0, 1, 4, 7), c.enfeite, 0, 0, 0);
  }
}

// Focinho e mandíbula em fatias: [fundo, embaixo, em cima, meia largura]
const FOCINHO = [[0, -0.06, 0.5, 0.37], [0.4, -0.05, 0.48, 0.31], [0.8, -0.03, 0.34, 0.2], [1.2, 0.01, 0.26, 0.14], [1.42, 0.02, 0.24, 0.13], [1.68, -0.06, 0.27, 0.17], [1.9, -0.05, 0.19, 0.12], [1.99, 0.03, 0.1, 0.01]];
const MANDIBULA = [[0, -0.48, -0.16, 0.34], [0.45, -0.45, -0.21, 0.26], [0.9, -0.4, -0.22, 0.165], [1.3, -0.38, -0.22, 0.13], [1.62, -0.41, -0.21, 0.155], [1.82, -0.36, -0.22, 0.09], [1.88, -0.3, -0.25, 0.01]];

// Dentes: [fundo, quanto aparece]. A raiz fica enterrada na gengiva, e os de trás são maiores
const EM_CIMA = [[0.42, 0.17], [0.58, 0.18], [0.75, 0.17], [0.92, 0.15], [1.09, 0.13], [1.26, 0.11], [1.5, 0.11], [1.65, 0.12], [1.8, 0.09]];
const EMBAIXO = [[0.5, 0.13], [0.665, 0.14], [0.835, 0.13], [1.005, 0.12], [1.175, 0.11], [1.36, 0.1], [1.56, 0.08], [1.7, 0.07]];
const FINURA = 0.22;
function dentes(osso, lista, emCima) {
  return pontas(lista.flatMap(([z, aparece]) => {
    const i = osso.findIndex((f) => f[0] >= z), a = osso[i - 1], b = osso[i], f = (z - a[0]) / (b[0] - a[0]);
    const [, baixo, alto, largo] = a.map((v, k) => v + (b[k] - v) * f);
    const raiz = 0.3 * (alto - baixo) + 0.02, t = aparece + raiz, x = largo * (emCima ? 0.76 : 0.68) - t * FINURA;
    return [-1, 1].map((lado) => (emCima ? [lado * x, baixo + raiz - t / 2, z, t, Math.PI] : [lado * x, alto - raiz + t / 2, z, t]));
  }), FINURA);
}
const dentesDeCima = dentes(FOCINHO, EM_CIMA, true), dentesDeBaixo = dentes(MANDIBULA, EMBAIXO, false);

export function pilotoSpino(p, cabeca, h) {
  const c = h.cores, pele = escamas(c.roupa);
  // Corpo forte, com a barriga clara e listras nas costas
  oval(p, c.roupa, 0, 0.66, -0.02, 0.7, 0.8, 0.56);
  oval(p, c.barriga, 0, 0.64, 0.22, 0.5, 0.66, 0.4);
  for (const x of [-1, 1]) {
    oval(p, c.roupa, x * 0.68, 1.1, 0.02, 0.31, 0.3, 0.31);
    for (const y of [0.45, 0.72, 0.99]) oval(p, c.enfeite, x * 0.56, y, -0.14, 0.14, 0.05, 0.28).rotation.z = x * 0.5;
  }

  // Pescoço: vai junto com a cabeça
  const pescoco = new THREE.CatmullRomCurve3([[0, -0.78, -0.08], [0, -0.45, -0.15], [0, 0.02, -0.08]].map((q) => new THREE.Vector3(...q)));
  peca(cabeca, tubo(pescoco, (t) => 0.47 - 0.1 * t), c.roupa, 0, 0, 0);
  oval(cabeca, c.barriga, 0, -0.52, 0.08, 0.24, 0.36, 0.17);

  // Focinho de crocodilo: comprido e fino, com a ponta mais gordinha
  oval(cabeca, c.roupa, 0, 0.14, -0.03, 0.4, 0.42, 0.46);
  fatias(cabeca, FOCINHO, pele);
  fatias(cabeca, [[0.1, -0.27, 0.02, 0.2, BOCA], [0.7, -0.27, 0.02, 0.07, BOCA], [1.3, -0.26, 0.05, 0.03, BOCA], [1.8, -0.26, 0, 0.03, BOCA]]);
  fatias(cabeca, MANDIBULA, pele);
  fatias(cabeca, [[0.05, -0.52, -0.36, 0.24, c.barriga], [0.6, -0.47, -0.35, 0.17, c.barriga], [1.2, -0.41, -0.33, 0.08, c.barriga], [1.7, -0.42, -0.35, 0.07, c.barriga]]);
  peca(cabeca, dentesDeCima, MARFIM, 0, 0, 0);
  peca(cabeca, dentesDeBaixo, MARFIM, 0, 0, 0);

  // Cristinha colorida entre os olhos
  fatias(cabeca, [[0.2, 0.42, 0.5, 0.02, c.vela], [0.45, 0.4, 0.7, 0.06, c.vela], [0.7, 0.32, 0.58, 0.05, c.pontaDaVela], [0.95, 0.27, 0.33, 0.01, c.pontaDaVela]]);
  for (const x of [-1, 1]) {
    // Bochecha e canto da boca puxado para cima: ele está rindo
    oval(cabeca, c.roupa, x * 0.3, -0.1, 0.05, 0.13, 0.28, 0.26);
    oval(cabeca, BOCA, x * 0.29, -0.07, 0.32, 0.045, 0.035, 0.12).rotation.x = 0.6;
    oval(cabeca, 0x2b2233, x * 0.1, 0.25, 1.3, 0.025, 0.03, 0.06);
    // Olhos espertos, com a pálpebra inclinada
    oval(cabeca, c.roupa, x * 0.28, 0.4, 0.22, 0.17, 0.18, 0.21);
    oval(cabeca, c.olhos, x * 0.325, 0.4, 0.31, 0.12, 0.135, 0.125);
    oval(cabeca, 0x1c1c2e, x * 0.34, 0.4, 0.42, 0.03, 0.095, 0.03);
    oval(cabeca, 0xffffff, x * 0.34 + 0.03, 0.445, 0.44, 0.02, 0.024, 0.012);
    oval(cabeca, c.enfeite, x * 0.3, 0.535, 0.3, 0.17, 0.055, 0.19).rotation.z = x * 0.42;
    for (const y of [0.04, 0.22]) oval(cabeca, c.enfeite, x * 0.365, y, -0.12, 0.05, 0.035, 0.18);
  }
}
