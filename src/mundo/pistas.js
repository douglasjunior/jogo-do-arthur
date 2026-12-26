import { CORACAO, ARTHUR } from './formas.js';

// Todas as pistas têm o mesmo comprimento, para a corrida durar parecido em qualquer uma
export const VOLTA = 1550; // metros
const onda = (u, vezes) => Math.sin(u * vezes * Math.PI * 2);

// forma: função de 0 a 1 que devolve [x, z], ou lista de pontos. altura: função de 0 a 1.
// meia: do meio até a beira da estrada. limite: até onde o kart vai. grama: onde fica a mureta
export const PISTAS = [
  {
    id: 'nuvens', nome: 'Turbo nas Nuvens', tema: 'nuvens', // um "oito" com ponte
    meia: 19, limite: 21.6, grama: 24,
    forma: (u) => { const t = 1.25 + u * Math.PI * 2; return [150 * Math.sin(t) - 10 * Math.sin(3 * t), 85 * Math.sin(2 * t) + 12 * Math.sin(5 * t)]; },
    altura: (u) => { const t = 1.25 + u * Math.PI * 2; return 9 * Math.cos(t) + 3 * Math.sin(3 * t); },
    inicio: 0,
  },
  {
    id: 'doces', nome: 'Coração de Doces', tema: 'doces',
    meia: 19, limite: 21.6, grama: 24,
    forma: CORACAO,
    altura: (u) => 2.4 * onda(u, 3) + 1.2 * onda(u, 5),
  },
  {
    id: 'blocos', nome: 'Pista do Arthur', tema: 'blocos', // desenhada por ele no papel
    meia: 13, limite: 14.9, grama: 16.8, // mais estreita, para caberem todas as curvas do desenho
    forma: ARTHUR,
    altura: (u) => 1.1 * onda(u, 4) + 0.6 * onda(u, 7),
  },
];
