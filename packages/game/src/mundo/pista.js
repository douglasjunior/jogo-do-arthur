import * as THREE from 'three';
import { PISTAS, VOLTA, MEIA_ESTRADA } from './pistas.js';

export { MEIA_ESTRADA };

// Tudo na corrida usa duas medidas:
//   s = distância percorrida ao longo da estrada
//   d = posição para os lados (negativo = esquerda, positivo = direita)
export const N = 1400;
const CIMA = new THREE.Vector3(0, 1, 0);

// Passa uma curva suave e fechada pelos pontos
function curvaFechada(pontos) {
  const curva = new THREE.CatmullRomCurve3(pontos.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const Q = 1500, R = 6;
  let lista = Array.from({ length: Q }, (_, i) => { const p = curva.getPoint(i / Q); return [p.x, p.z]; });
  // Alisa as emendas entre os pontos: sem isso, as curvas fechadas ficam com quinas
  for (let vez = 0; vez < 3; vez++) lista = lista.map((_, i) => [0, 1].map((e) => { let soma = 0; for (let k = -R; k <= R; k++) soma += lista[(i + k + Q) % Q][e]; return soma / (2 * R + 1); }));
  return (u) => { const f = (u % 1) * Q, i = Math.floor(f), a = lista[i % Q], b = lista[(i + 1) % Q]; return [0, 1].map((e) => a[e] + (b[e] - a[e]) * (f - i)); };
}

// Distância do meio da estrada até a mureta, de cada lado e em cada pedaço da volta
export const GRAMA_MINIMA = MEIA_ESTRADA + 1.8;
const PERTO = 68; // metros de estrada: antes disso, o vizinho é a própria curva
function medirGrama({ pos, dir, curva, passo }, { base, fora, atalho, onda }) {
  const NARRO = Math.ceil(PERTO / passo), gramas = {};
  for (const l of [-1, 1]) {
    const quer = pos.map((p, i) => {
      const u = (i / N) * Math.PI * 2, fase = l > 0 ? 0.6 : 2.9;
      let porFora = 0, porDentro = 0;
      for (let e = -9; e <= 9; e++) { const k = curva[(i + e * 2 + N) % N] * l; porFora += Math.max(0, -k) / 19; porDentro = Math.max(porDentro, k); }
      const vai = 0.5 + 0.32 * Math.sin(u * 5 + fase) + 0.18 * Math.sin(u * 11 + fase * 2);
      let g = MEIA_ESTRADA + base + fora * Math.min(1, porFora * 60) + atalho * Math.min(1, porDentro * 70) + onda * vai;
      if (porDentro > 0) g = Math.min(g, 0.68 / porDentro); // por dentro, a grama para bem antes do centro da curva
      if (Math.min(i, N - i) * passo < 34) g = Math.min(g, MEIA_ESTRADA + 5); // o portal fica sempre do mesmo tamanho
      // Divide o espaço com a estrada vizinha. Se ela passa por cima ou por baixo, fica estreito
      for (let j = i + NARRO; j <= i + N - NARRO; j += 3) {
        const v = pos[j % N], x = v.x - p.x, z = v.z - p.z, d = Math.hypot(x, z);
        if (d > 90) continue;
        if (Math.abs(v.y - p.y) > 3) { if (d < 58) g = GRAMA_MINIMA; }
        else if ((x * dir[i].x + z * dir[i].z) * l > 0) g = Math.min(g, d / 2 - 0.3);
      }
      return Math.max(GRAMA_MINIMA, g);
    });
    // A mureta abre e fecha devagar, sem degraus
    const INCLINA = 0.34 * passo;
    for (let vez = 0; vez < 2; vez++) {
      for (let i = 1; i < N * 2; i++) quer[i % N] = Math.min(quer[i % N], quer[(i - 1) % N] + INCLINA);
      for (let i = N * 2; i > 0; i--) quer[(i - 1) % N] = Math.min(quer[(i - 1) % N], quer[i % N] + INCLINA);
    }
    gramas[l] = quer.map((_, i) => { let soma = 0; for (let e = -8; e <= 8; e++) soma += quer[(i + e + N) % N]; return soma / 17; });
  }
  return gramas;
}

// Reparte a volta em N pedaços iguais e guarda, em cada um, o lugar, a direção e a curva
function tracar({ forma, altura, inicio, grama }) {
  const M = 6000, plano = typeof forma === 'function' ? forma : curvaFechada(forma);
  const b = Array.from({ length: M + 1 }, (_, i) => { const [x, z] = plano(i / M); return new THREE.Vector3(x, altura(i / M), z); });
  // Aumenta ou diminui só no plano, até a volta ter o comprimento certo
  const medir = () => { const a = [0]; for (let i = 1; i <= M; i++) a.push(a[i - 1] + b[i].distanceTo(b[i - 1])); return a; };
  let acum = medir();
  for (let vez = 0; vez < 4; vez++) { const e = VOLTA / acum[M]; for (const p of b) { p.x *= e; p.z *= e; } acum = medir(); }
  const total = acum[M];
  let pos = [];
  for (let i = 0, j = 0; i < N; i++) {
    const alvo = (i / N) * total;
    while (acum[j + 1] < alvo) j++;
    pos.push(b[j].clone().lerp(b[j + 1], (alvo - acum[j]) / (acum[j + 1] - acum[j])));
  }
  const vizinhos = () => pos.map((_, i) => pos[(i + 1) % N].clone().sub(pos[(i + N - 1) % N]).normalize());
  const passo = total / N;
  const curvas = (tan, dir) => tan.map((_, i) => tan[(i + 1) % N].clone().sub(tan[(i + N - 1) % N]).dot(dir[i]) / (2 * passo));
  const lados = (tan) => tan.map((t) => t.clone().cross(CIMA).normalize());
  let tan = vizinhos(), dir = lados(tan), curva = curvas(tan, dir);
  // Sem início marcado, larga no trecho mais reto: a fila de karts fica atrás da linha
  if (inicio === undefined) {
    let melhor = Infinity, onde = 0;
    for (let i = 0; i < N; i++) {
      let soma = 0;
      for (let k = -45; k < 45; k += 3) soma += Math.abs(curva[(i + k + N) % N]);
      if (soma < melhor) { melhor = soma; onde = i; }
    }
    const girar = (lista) => [...lista.slice(onde), ...lista.slice(0, onde)];
    pos = girar(pos); tan = girar(tan); dir = girar(dir); curva = girar(curva);
  }
  const mod = (s) => ((s % total) + total) % total;
  function quadro(s, saida) {
    const f = (mod(s) / total) * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
    saida.p.copy(pos[i]).lerp(pos[j], k);
    saida.t.copy(tan[i]).lerp(tan[j], k).normalize();
    saida.r.copy(dir[i]).lerp(dir[j], k).normalize();
    saida.k = curva[i] + (curva[j] - curva[i]) * k; // positivo = curva para a direita
    return saida;
  }
  const gramas = medirGrama({ pos, dir, curva, passo }, grama);
  // Do meio da estrada até a mureta. lado: negativo = esquerda, positivo = direita
  function gramaEm(s, lado) {
    const f = (mod(s) / total) * N, i = Math.floor(f) % N, g = gramas[lado < 0 ? -1 : 1];
    return g[i] + (g[(i + 1) % N] - g[i]) * (f - Math.floor(f));
  }
  return { pos, dir, quadro, gramas, gramaEm, COMPRIMENTO: total, MEIA_ESTRADA };
}

const tracados = [];
export const tracado = (i) => (tracados[i] ??= tracar(PISTAS[i]));

// A pista escolhida: estes valores mudam quando ela muda
export let COMPRIMENTO = 0, atual = 0;
let ativa;
export function usarPista(i) {
  ativa = tracado(i);
  atual = i;
  ({ COMPRIMENTO } = ativa);
}
const salva = PISTAS.findIndex((p) => p.id === localStorage.getItem('pista'));
usarPista(Math.max(0, salva));

export const quadro = (s, saida) => ativa.quadro(s, saida);
// Até onde dá para ir: um pouco antes da mureta, que muda de lugar ao longo da pista
export const limiteEm = (s, lado) => ativa.gramaEm(s, lado) - 1.9;
export const naPista = (s, d) => Math.sign(d) * Math.min(Math.abs(d), limiteEm(s, d));
export const novoQuadro = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0 });
const mod = (s) => ((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO;
export const distCurta = (a, b) => mod(a - b + COMPRIMENTO / 2) - COMPRIMENTO / 2;
