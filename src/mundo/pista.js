import * as THREE from 'three';

// A pista é um "oito" com ponte. Tudo na corrida usa duas medidas:
//   s = distância percorrida ao longo da estrada
//   d = posição para os lados (negativo = esquerda, positivo = direita)
// Cabem seis karts lado a lado com folga
export const MEIA_ESTRADA = 19;
export const LIMITE = MEIA_ESTRADA + 2.6;
export const GRAMA = MEIA_ESTRADA + 5;
const ESCALA = 1.25;
export const N = 1400;
const CIMA = new THREE.Vector3(0, 1, 0);
export const pos = [], dir = [];
const tan = [], curva = [];
export let COMPRIMENTO = 0;

function ponto(t) {
  return new THREE.Vector3(
    ESCALA * (150 * Math.sin(t) - 10 * Math.sin(3 * t)),
    8 * Math.cos(t) + 3 * Math.sin(3 * t),
    ESCALA * (85 * Math.sin(2 * t) + 12 * Math.sin(5 * t)));
}

(function preparar() {
  const M = 12000, inicio = 1.25, b = [], acum = [0];
  for (let i = 0; i <= M; i++) b.push(ponto(inicio + (i / M) * Math.PI * 2));
  for (let i = 1; i <= M; i++) acum.push(acum[i - 1] + b[i].distanceTo(b[i - 1]));
  COMPRIMENTO = acum[M];
  for (let i = 0, j = 0; i < N; i++) {
    const alvo = (i / N) * COMPRIMENTO;
    while (acum[j + 1] < alvo) j++;
    pos.push(b[j].clone().lerp(b[j + 1], (alvo - acum[j]) / (acum[j + 1] - acum[j])));
  }
  for (let i = 0; i < N; i++) {
    const t = pos[(i + 1) % N].clone().sub(pos[(i + N - 1) % N]).normalize();
    tan.push(t);
    dir.push(t.clone().cross(CIMA).normalize());
  }
  const passo = COMPRIMENTO / N;
  for (let i = 0; i < N; i++)
    curva.push(tan[(i + 1) % N].clone().sub(tan[(i + N - 1) % N]).dot(dir[i]) / (2 * passo));
})();

const mod = (s) => ((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO;

export function quadro(s, saida) {
  const f = (mod(s) / COMPRIMENTO) * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
  saida.p.copy(pos[i]).lerp(pos[j], k);
  saida.t.copy(tan[i]).lerp(tan[j], k).normalize();
  saida.r.copy(dir[i]).lerp(dir[j], k).normalize();
  saida.k = curva[i] + (curva[j] - curva[i]) * k; // positivo = curva para a direita
  return saida;
}
export const novoQuadro = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0 });
export const distCurta = (a, b) => mod(a - b + COMPRIMENTO / 2) - COMPRIMENTO / 2;
