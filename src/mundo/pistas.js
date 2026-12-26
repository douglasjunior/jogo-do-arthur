import { CORACAO, ARTHUR, POLO, CRUZAMENTOS_DO_POLO } from './formas.js';

// Todas as pistas têm o mesmo comprimento, para a corrida durar parecido em qualquer uma
export const VOLTA = 1550; // metros
const onda = (u, vezes) => Math.sin(u * vezes * Math.PI * 2);

// No Polo Norte, cada volta em X sobe ou desce um andar: uma passagem é o túnel, e a outra vai por cima dele
export const ANDAR = 11.5;
const alturaDoPolo = (u) => {
  const PLANO = 0.008; // pedaço reto perto de cada cruzamento
  let y = 0;
  CRUZAMENTOS_DO_POLO.forEach(([a, b], i) => {
    const t = Math.max(0, Math.min(1, (u - a - PLANO) / (b - a - PLANO * 2)));
    // Rampa quase reta, só com o começo e o fim arredondados
    const k = 0.22, rampa = t < k ? (t * t) / (2 * k) : t > 1 - k ? 1 - k - ((1 - t) ** 2) / (2 * k) : t - k / 2;
    y += (i % 2 ? -1 : 1) * ANDAR * (rampa / (1 - k));
  });
  const [primeira] = CRUZAMENTOS_DO_POLO[0];
  return y + (u < primeira - 0.02 ? 1.6 * Math.sin((u / (primeira - 0.02)) * Math.PI) ** 2 : 0);
};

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
  {
    id: 'polo', nome: 'Noite no Polo Norte', tema: 'polo', // também desenhada por ele: quatro voltas com túnel
    meia: 13, limite: 14.9, grama: 16.8,
    forma: POLO,
    altura: alturaDoPolo,
    inicio: 0,
  },
];
