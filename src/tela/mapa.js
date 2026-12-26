// Mapa da pista no canto da tela: a silhueta vista de cima e um pontinho por kart
import * as P from '../mundo/pista.js';
import { corDaBandeira } from '../kart/bandeira.js';

const NS = 'http://www.w3.org/2000/svg', q = P.novoQuadro();
const criar = (pai, nome, atributos) => {
  const el = document.createElementNS(NS, nome);
  for (const [a, v] of Object.entries(atributos)) el.setAttribute(a, v);
  pai.append(el);
  return el;
};

// Desenha a silhueta de uma pista vista de cima, com a linha de largada
export function desenharPista(pai, { quadro, COMPRIMENTO }) {
  const pontos = Array.from({ length: 200 }, (_, i) => { quadro((i / 200) * COMPRIMENTO, q); return [q.p.x, q.p.z]; });
  const [x0, x1, z0, z1] = [0, 1].flatMap((e) => [Math.min(...pontos.map((p) => p[e])), Math.max(...pontos.map((p) => p[e]))]);
  const FOLGA = 24, d = `M${pontos.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
  const svg = criar(pai, 'svg', { class: 'mapa', 'aria-hidden': 'true', viewBox: `${x0 - FOLGA} ${z0 - FOLGA} ${x1 - x0 + FOLGA * 2} ${z1 - z0 + FOLGA * 2}` });
  criar(svg, 'path', { d, class: 'borda' });
  criar(svg, 'path', { d, class: 'estrada' });
  quadro(0, q);
  criar(svg, 'line', { class: 'largada', x1: q.p.x - q.r.x * 13, y1: q.p.z - q.r.z * 13, x2: q.p.x + q.r.x * 13, y2: q.p.z + q.r.z * 13 });
  return svg;
}

// Devolve a função que atualiza os pontinhos. "donos" são os karts de quem está jogando.
export function criarMapa(pai, karts, donos) {
  const svg = desenharPista(pai, P);
  // Os donos vão por último para ficar por cima dos outros
  const meu = (k) => donos.includes(k);
  const pinos = [...karts].sort((a, b) => meu(a) - meu(b)).map((k) => {
    return [k, criar(svg, 'circle', { r: meu(k) ? 15 : 9, class: meu(k) ? 'eu' : '', fill: `#${corDaBandeira(k.heroi).toString(16).padStart(6, '0')}` })];
  });
  return () => {
    for (const [k, pino] of pinos) {
      P.quadro(k.s, q);
      pino.setAttribute('cx', (q.p.x + q.r.x * k.d).toFixed(1));
      pino.setAttribute('cy', (q.p.z + q.r.z * k.d).toFixed(1));
    }
  };
}
