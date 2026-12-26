import { CORACAO, ARTHUR, POLO, CRUZAMENTOS_DO_POLO } from './formas.js';

// Todas as pistas têm o mesmo comprimento, para a corrida durar parecido em qualquer uma
export const VOLTA = 1550; // metros
export const MEIA_ESTRADA = 19; // do meio até a beira do asfalto, igual em todas
const onda = (u, vezes) => Math.sin(u * vezes * Math.PI * 2);

// No Polo Norte, cada laço sobe ou desce um andar: uma passagem é o túnel, e a outra vai por cima dele.
// São três laços (sobe, desce, sobe), então a estrada desce o último andar na volta grande por fora
export const ANDAR = 11.5;
const PLANO = 0.008; // pedaço reto perto de cada cruzamento
const RAMPAS = CRUZAMENTOS_DO_POLO.map(([a, b], i) => [a, b, i % 2 ? -1 : 1]);
RAMPAS.push([RAMPAS.at(-1)[1], RAMPAS[0][0] + 1, -1]);
const alturaDoPolo = (u) => {
  const daqui = u < RAMPAS[0][0] ? u + 1 : u;
  return RAMPAS.reduce((y, [a, b, lado]) => {
    const t = Math.max(0, Math.min(1, (daqui - a - PLANO) / (b - a - PLANO * 2)));
    // Rampa quase reta, só com o começo e o fim arredondados
    const k = 0.22, rampa = t < k ? (t * t) / (2 * k) : t > 1 - k ? 1 - k - ((1 - t) ** 2) / (2 * k) : t - k / 2;
    return y + lado * ANDAR * (rampa / (1 - k));
  }, 0);
};

// forma: função de 0 a 1 que devolve [x, z], ou lista de pontos. altura: função de 0 a 1.
// grama: quantos metros há entre o asfalto e a mureta: "base" nas retas, mais "fora" por fora das curvas,
// mais "atalho" por dentro delas, para quem quiser cortar caminho, e mais "onda", que vai e vem ao longo da volta.
// Onde falta espaço (pontes, túneis, estradas vizinhas, curvas fechadas) ela encolhe
export const PISTAS = [
  {
    id: 'nuvens', nome: 'Turbo nas Nuvens', tema: 'nuvens', // um "oito" com ponte
    grama: { base: 3, fora: 16, atalho: 24, onda: 9 },
    forma: (u) => { const t = 1.25 + u * Math.PI * 2; return [150 * Math.sin(t) - 10 * Math.sin(3 * t), 85 * Math.sin(2 * t) + 12 * Math.sin(5 * t)]; },
    altura: (u) => { const t = 1.25 + u * Math.PI * 2; return 9 * Math.cos(t) + 3 * Math.sin(3 * t); },
    inicio: 0,
  },
  {
    id: 'doces', nome: 'Coração de Doces', tema: 'doces',
    grama: { base: 3, fora: 24, atalho: 30, onda: 14 },
    forma: CORACAO,
    altura: (u) => 2.4 * onda(u, 3) + 1.2 * onda(u, 5),
  },
  {
    id: 'blocos', nome: 'Pista do Arthur', tema: 'blocos', // desenhada por ele no papel
    grama: { base: 2.5, fora: 20, atalho: 20, onda: 14 },
    forma: ARTHUR,
    altura: (u) => 1.1 * onda(u, 4) + 0.6 * onda(u, 7),
  },
  {
    id: 'polo', nome: 'Noite no Polo Norte', tema: 'polo', // também desenhada por ele: três laços com túnel, um deles para o lado de fora
    grama: { base: 2.5, fora: 22, atalho: 26, onda: 11 },
    forma: POLO,
    altura: alturaDoPolo,
    inicio: 0,
  },
];
