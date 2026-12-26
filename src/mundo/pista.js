import * as THREE from 'three';
import { PISTAS, VOLTA } from './pistas.js';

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

// Reparte a volta em N pedaços iguais e guarda, em cada um, o lugar, a direção e a curva
function tracar({ forma, altura, inicio, meia, limite, grama }) {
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
  return { pos, dir, quadro, COMPRIMENTO: total, MEIA_ESTRADA: meia, LIMITE: limite, GRAMA: grama };
}

const tracados = [];
export const tracado = (i) => (tracados[i] ??= tracar(PISTAS[i]));

// A pista escolhida: estes valores mudam quando ela muda
export let COMPRIMENTO = 0, MEIA_ESTRADA = 0, LIMITE = 0, atual = 0;
let ativa;
export function usarPista(i) {
  ativa = tracado(i);
  atual = i;
  ({ COMPRIMENTO, MEIA_ESTRADA, LIMITE } = ativa);
}
const salva = PISTAS.findIndex((p) => p.id === localStorage.getItem('pista'));
usarPista(Math.max(0, salva));

export const quadro = (s, saida) => ativa.quadro(s, saida);
export const novoQuadro = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0 });
const mod = (s) => ((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO;
export const distCurta = (a, b) => mod(a - b + COMPRIMENTO / 2) - COMPRIMENTO / 2;
