// Rosto de gente, esculpido por medidas: cada pessoa tem as suas.
import * as THREE from 'three';
import { peca } from './pecas.js';
import { tubo } from './piloto-raptor.js';

export const curva = (...pontos) => new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q)));
// Formato do rosto: testa redonda, bochechas cheias e queixo mais estreito.
// "afina" diz o quanto o rosto estreita até o queixo.
// Para cada altura, a metade da largura e o quanto a frente avança
export function criarRosto(ROSTO) {
  const alturaNoRosto = (y) => Math.max(-1, Math.min(1, y / (y > 0 ? ROSTO.testa : ROSTO.queixo)));
  const largura = (v) => ROSTO.largo * Math.sqrt(1 - v * v) * (1 - (v < 0 ? ROSTO.afina * (-v) ** 1.4 : 0));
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
  function olho(pai, c, lado, OLHO = { x: 0.232, y: 0.03, largo: 0.122, cima: 0.1, baixo: 0.078 }) {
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

  return { frente, formaDaCabeca, noRosto, olho };
}
