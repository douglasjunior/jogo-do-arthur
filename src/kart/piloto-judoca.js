// Arthur, o judoca: cabelo castanho com franja, orelhas à mostra, sorrisão, kimono branco e faixa azul.
import * as THREE from 'three';
import { caixa, anel, cilindro, peca } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';
import { mecha } from './piloto-shihtzu.js';

const curva = (...pontos) => new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q)));
// Formato do rosto: testa redonda, bochechas cheias e queixo mais estreito.
// Para cada altura, a metade da largura e o quanto a frente avança
const ROSTO = { largo: 0.63, testa: 0.68, queixo: 0.75, fundo: 0.62, nuca: 0.6 };
const alturaNoRosto = (y) => Math.max(-1, Math.min(1, y / (y > 0 ? ROSTO.testa : ROSTO.queixo)));
const largura = (v) => ROSTO.largo * Math.sqrt(1 - v * v) * (1 - (v < 0 ? 0.3 * (-v) ** 1.4 : 0));
const avanco = (v) => ROSTO.fundo * Math.sqrt(1 - Math.abs(v) ** (v < 0 ? 3 : 2.2)); // de perfil, o queixo fica quase embaixo da boca
const curvaDoLado = (lado) => Math.sqrt(Math.max(0, 1 - Math.abs(lado) ** 2.3)); // a frente é mais plana que uma bola
const frente = (x, y) => { const v = alturaNoRosto(y); return avanco(v) * curvaDoLado(Math.min(1, Math.abs(x) / Math.max(0.001, largura(v)))); };

function formaDaCabeca() {
  const VOLTA = 36, ANDARES = 26, pontos = [], faces = [];
  for (let i = 0; i <= ANDARES; i++) {
    const v = Math.cos((i / ANDARES) * Math.PI), y = v * (v > 0 ? ROSTO.testa : ROSTO.queixo);
    for (let j = 0; j <= VOLTA; j++) {
      const a = Math.PI + (j / VOLTA) * Math.PI * 2, lado = Math.sin(a); // começa e termina na nuca, embaixo do cabelo
      const z = Math.cos(a) > 0 ? avanco(v) * curvaDoLado(lado) : ROSTO.nuca * Math.sqrt(1 - v * v) * Math.cos(a);
      pontos.push(largura(v) * lado, y, z);
      if (i < ANDARES && j < VOLTA) { const n = i * (VOLTA + 1) + j; faces.push(n, n + VOLTA + 1, n + 1, n + 1, n + VOLTA + 1, n + VOLTA + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Faixa pintada no rosto, acompanhando a curva dele. "cima" e "baixo" dizem a altura em cada ponto, de -1 a 1
function noRosto(pai, corDela, metade, cima, baixo, folga, centro = 0) {
  const L = 14, A = 4, pontos = [], faces = [];
  for (let i = 0; i <= L; i++)
    for (let j = 0; j <= A; j++) {
      const u = (i / L) * 2 - 1, x = centro + u * metade, y = cima(u) + (baixo(u) - cima(u)) * (j / A);
      pontos.push(x, y, frente(x, y) + folga);
      if (i < L && j < A) { const n = i * (A + 1) + j; faces.push(n, n + 1, n + A + 1, n + 1, n + A + 2, n + A + 1); }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return peca(pai, g, corDela, 0, 0, 0);
}

// Olho grande e arredondado, rente ao rosto: a pálpebra cobre um pedacinho da íris, como num olho de verdade
const OLHO = { x: 0.232, y: 0.03, largo: 0.122, cima: 0.1, baixo: 0.078 };
function olho(pai, c, lado) {
  const { x, y, largo, cima, baixo } = OLHO, centro = lado * x;
  const canto = (u) => y - lado * u * 0.006; // o canto de fora é um pouquinho mais baixo
  const alto = (u) => canto(u) + cima * Math.max(0, 1 - Math.abs(u) ** 2.2) ** 0.62;
  const fundo = (u) => canto(u) - baixo * Math.max(0, 1 - Math.abs(u) ** 2.2) ** 0.68;
  // Um disco recortado pelas pálpebras; dx e dy são a distância até o meio do olho
  const disco = (corDele, raio, folga, dx = 0, dy = 0) => {
    const meio = centro + dx, noOlho = (u) => (dx + u * raio) / largo, arco = (u) => raio * Math.sqrt(Math.max(0, 1 - u * u));
    noRosto(pai, corDele, raio, (u) => Math.min(alto(noOlho(u)) - 0.004, y + dy + arco(u)), (u) => Math.max(fundo(noOlho(u)) + 0.002, y + dy - arco(u)), folga, meio);
  };
  noRosto(pai, 0xfaf7f4, largo, alto, fundo, 0.008, centro);
  disco(c.olhos, 0.082, 0.013, 0, 0.012);
  disco(c.iris, 0.07, 0.017, 0, 0.01);
  disco(0x120c0c, 0.038, 0.021, 0, 0.012);
  disco(0xffffff, 0.019, 0.026, 0.026, 0.042);
  // Cílios em cima, dobrinha da pálpebra e um traço leve embaixo
  const traco = (altura, folga, corDele, grossura) => {
    const pontos = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((u) => [centro + u * largo, altura(u), frente(centro + u * largo, altura(u)) + folga]);
    peca(pai, tubo(curva(...pontos), grossura, 0, 1, 12, 6), corDele, 0, 0, 0);
  };
  const paraFora = (t) => (lado > 0 ? t : 1 - t);
  traco(alto, 0.01, c.olhos, (t) => 0.007 + 0.006 * paraFora(t));
  traco((u) => alto(u) + 0.024, 0, c.dobra, () => 0.005);
  traco(fundo, 0.004, c.dobra, () => 0.005);
}

// Nó da faixa com as duas pontas caindo
export function noDaFaixa(pai, corDela, x, y, z, tamanho) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(tamanho);
  pai.add(g);
  for (const l of [-1, 1]) {
    const ponta = peca(g, caixa(0.17, 0.5, 0.05), corDela, l * 0.17, -0.25, 0.03);
    ponta.rotation.set(-0.12, 0, l * 0.42);
    peca(g, caixa(0.24, 0.17, 0.12), corDela, l * 0.11, 0.01, 0.02).rotation.z = l * 0.25;
  }
  peca(g, caixa(0.18, 0.2, 0.17), corDela, 0, 0, 0.05);
}

export function pilotoJudoca(p, cabeca, h) {
  const c = h.cores, PANO = c.roupa;
  // Kimono: casaco, saia curta abaixo da faixa e gola cruzada, com um pedacinho do pescoço
  oval(p, PANO, 0, 0.6, 0, 0.58, 0.62, 0.46);
  oval(p, PANO, 0, 0.14, 0, 0.58, 0.26, 0.48);
  for (const x of [-1, 1]) oval(p, PANO, x * 0.54, 0.9, 0, 0.23, 0.22, 0.24);
  oval(p, c.pele, 0, 1.12, 0.04, 0.22, 0.3, 0.23);
  oval(p, c.pele, 0, 0.98, 0.29, 0.17, 0.18, 0.12);
  const gola = (x, z) => peca(p, tubo(curva([x * 0.24, 1.2, -0.06], [x * 0.27, 1.08, 0.24], [x * 0.1, 0.8, 0.45 + z], [-x * 0.14, 0.56, 0.47 + z], [-x * 0.24, 0.36, 0.42 + z]), () => 0.075, 0, 1, 14, 8), c.gola, 0, 0, 0);
  gola(-1, 0);
  gola(1, 0.035);
  const cinta = peca(p, anel, c.faixa, 0, 0.32, 0);
  cinta.scale.set(0.47, 0.4, 0.4);
  cinta.rotation.x = Math.PI / 2;
  noDaFaixa(p, c.faixa, 0, 0.33, 0.52, 0.9);

  // Cabeça e orelhas
  peca(cabeca, formaDaCabeca(), c.pele, 0, 0, 0);
  for (const x of [-1, 1]) {
    const orelha = oval(cabeca, c.pele, x * 0.655, -0.07, -0.04, 0.085, 0.19, 0.135);
    orelha.rotation.set(0, -x * 0.45, -x * 0.14);
    const dentro = oval(cabeca, c.corado, x * 0.695, -0.06, 0.005, 0.045, 0.125, 0.08);
    dentro.rotation.set(0, -x * 0.45, -x * 0.14);
    const arco = (u) => 0.075 * Math.sqrt(Math.max(0, 1 - u * u));
    noRosto(cabeca, c.bochecha, 0.105, (u) => -0.2 + arco(u), (u) => -0.2 - arco(u), 0.003, x * 0.36);
    olho(cabeca, c, x);
    const sobrancelha = [[0.115, 0.235], [0.225, 0.262], [0.355, 0.2]].map(([a, b]) => [x * a, b, frente(a, b) + 0.006]);
    peca(cabeca, tubo(curva(...sobrancelha), (t) => 0.021 - 0.012 * t, 0, 1, 10, 6), c.sobrancelha, 0, 0, 0);
    oval(cabeca, c.pele, x * 0.053, -0.145, 0.615, 0.04, 0.034, 0.045); // asas do nariz
  }
  // Nariz: começa fininho entre os olhos e termina numa pontinha arrebitada
  peca(cabeca, tubo(curva([0, 0.03, 0.575], [0, -0.05, 0.605], [0, -0.12, 0.645]), (t) => 0.03 + 0.03 * t, 0, 1, 8, 10), c.pele, 0, 0, 0);
  oval(cabeca, c.pele, 0, -0.125, 0.65, 0.066, 0.056, 0.06);
  // Sorrisão com os dentes de cima
  const cantos = (u) => -0.345 + 0.05 * u * u, arco = (fundo) => (u) => cantos(u) - fundo * (1 - u * u);
  noRosto(cabeca, c.labio, 0.25, (u) => cantos(u) + 0.014 * (1 - u ** 4), arco(0.118), 0.012);
  noRosto(cabeca, 0x6e1f2b, 0.226, cantos, arco(0.102), 0.02);
  noRosto(cabeca, 0xffffff, 0.215, (u) => cantos(u) - 0.002, arco(0.062), 0.028);
  noRosto(cabeca, 0xe9808a, 0.11, (u) => -0.423 + 0.01 * (1 - u * u), (u) => -0.425 - 0.018 * (1 - u * u), 0.026);
  for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) {
    const y = cantos(x / 0.215);
    peca(cabeca, caixa(0.005, 0.05, 0.005), 0xd3d6de, x, y - 0.028, frente(x, y - 0.03) + 0.028);
  }

  // Cabelo: volume atrás e em cima, e mechas penteadas para a frente
  oval(cabeca, c.cabelo, 0, 0.17, -0.12, 0.675, 0.63, 0.63);
  oval(cabeca, c.cabelo, 0, -0.2, -0.3, 0.52, 0.42, 0.37);
  const franja = [[-0.52, 0.22], [-0.4, 0.27], [-0.26, 0.35], [-0.12, 0.31], [0.02, 0.41], [0.15, 0.33], [0.28, 0.37], [0.41, 0.28], [0.52, 0.22]];
  franja.forEach(([x, y], i) => {
    const z = Math.max(0.24, frente(x, y));
    mecha(cabeca, i % 2 ? c.cabelo : c.mecha, 0.125, [x * 0.35 + 0.08, 0.82, -0.08], [x * 0.75 + 0.03, 0.77 - x * x * 0.4, 0.25], [x, 0.57 - x * x * 0.3, z - 0.02], [x, y, z + 0.035]);
  });
  for (const x of [-1, 1]) {
    mecha(cabeca, c.mecha, 0.14, [x * 0.26, 0.78, -0.14], [x * 0.52, 0.56, 0.02], [x * 0.65, 0.3, 0.08], [x * 0.625, 0.07, 0.12]);
    mecha(cabeca, c.cabelo, 0.15, [x * 0.24, 0.8, -0.3], [x * 0.55, 0.52, -0.24], [x * 0.67, 0.18, -0.24], [x * 0.58, -0.26, -0.28]);
    mecha(cabeca, c.mecha, 0.15, [x * 0.14, 0.76, -0.4], [x * 0.38, 0.5, -0.66], [x * 0.44, 0.1, -0.68], [x * 0.36, -0.42, -0.56]);
  }
  mecha(cabeca, c.cabelo, 0.16, [0, 0.76, -0.4], [0, 0.5, -0.72], [0, 0.05, -0.75], [0, -0.46, -0.6]);
  // Fiozinhos arrepiados no topo
  for (const [x, a, z] of [[-0.1, 0.94, -0.28], [0.08, 0.98, -0.34], [0.22, 0.91, -0.22]]) mecha(cabeca, c.mecha, 0.06, [x * 0.6, 0.74, -0.14], [x, a - 0.06, -0.2], [x * 1.4, a, z]);
}

// Gola do kimono: uma tira grossa de pano com duas costuras, de um ponto a outro.
// Nasce deitada no plano do pai, que pode ser girado para qualquer lado
function gola(pai, c, [x1, y1], [x2, y2], altura) {
  const g = new THREE.Group(), comprida = Math.hypot(x2 - x1, y2 - y1);
  g.position.set((x1 + x2) / 2, (y1 + y2) / 2, altura);
  g.rotation.z = Math.atan2(y2 - y1, x2 - x1);
  pai.add(g);
  peca(g, caixa(comprida, 0.24, 0.05), c.gola, 0, 0, 0);
  for (const y of [-0.055, 0.055]) peca(g, caixa(comprida - 0.04, 0.018, 0.012), c.costura, 0, y, 0.024);
}

// Kart de kimono: gola cruzada atrás do banco, faixa azul amarrada e escapamentos de bambu
export function vestirKartDeJudo(corpo, h) {
  const c = h.cores;
  peca(corpo, caixa(2.56, 0.17, 0.51), c.faixa, 0, 0.56, 1.95);
  noDaFaixa(corpo, c.faixa, 0, 0.57, 2.22, 1.15);
  peca(corpo, caixa(2.63, 0.19, 0.2), c.faixa, 0, 1.95, -1.7); // faixa no aerofólio
  peca(corpo, caixa(2.15, 0.16, 3.55), c.faixa, 0, 0.62, 0); // faixa em volta do kart
  // Atrás do banco, que é o que mais se vê na corrida: gola cruzada e a faixa com o nó
  const costas = new THREE.Group();
  costas.position.set(0, 1.3, -1.335);
  costas.rotation.y = Math.PI;
  corpo.add(costas);
  gola(costas, c, [0.6, 0.5], [-0.28, -0.2], 0);
  gola(costas, c, [-0.6, 0.5], [0.28, -0.2], 0.012);
  peca(corpo, caixa(1.75, 0.18, 0.42), c.faixa, 0, 1.08, -1.15);
  noDaFaixa(costas, c.faixa, 0, -0.21, 0.09, 0.8);
  for (const x of [-0.55, 0.55]) {
    const cano = (corDela, raio, comprido, z) => {
      const m = peca(corpo, cilindro, corDela, x, 0.78, z);
      m.scale.set(comprido, raio, raio);
      m.rotation.y = Math.PI / 2;
    };
    cano(c.bambu, 0.21, 0.95, -2.05);
    for (const z of [-1.84, -2.17, -2.5]) cano(c.noDoBambu, 0.235, 0.07, z);
    cano(0x2a2418, 0.15, 0.02, -2.535);
  }
}
