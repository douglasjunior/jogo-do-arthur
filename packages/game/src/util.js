export const $ = (id) => document.getElementById(id);
export const CORREDORES = 6, VEL_TURBO = 53, VEL_FOGUETE = 64, VIRADA = 2.3;
// Cada personagem tem a sua velocidade final e a sua arrancada (notas de 1 a 5)
export const velocidadeFinal = (heroi) => 37 + 0.6 * (heroi.velocidade - 1);
export const forcaDaArrancada = (heroi) => 0.41 + 0.085 * (heroi.arrancada - 1);
// Quantas voltas tem a corrida. Muda na tela de início e fica guardado no aparelho
const OPCOES_DE_VOLTAS = [3, 6, 9];
const voltasSalvas = Number(localStorage.getItem('voltas'));
export let VOLTAS = OPCOES_DE_VOLTAS.includes(voltasSalvas) ? voltasSalvas : OPCOES_DE_VOLTAS[0];
export function trocarVoltas() {
  VOLTAS = OPCOES_DE_VOLTAS[(OPCOES_DE_VOLTAS.indexOf(VOLTAS) + 1) % OPCOES_DE_VOLTAS.length];
  localStorage.setItem('voltas', VOLTAS);
}
// Um ou dois jogadores (tela dividida). Muda na tela de início
export let JOGADORES = 1;
export const definirJogadores = (n) => { JOGADORES = n; };
export const ALTURA_RODA = 0.07; // folga para a roda não entrar na pista nem na faixa pintada
export const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
export const suave = (taxa, dt) => 1 - Math.exp(-taxa * dt);
export const daApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
