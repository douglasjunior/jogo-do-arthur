import { criarInstrumentos, emPassos, PIANO, MADEIRA } from './instrumentos.js';

// Pista do Arthur: piano calmo e com eco, como quem passeia por um mundo de bloquinhos, com uma batidinha para correr.
// Em fá maior, 16 passos por compasso
const FA = [29, 57, 60, 64], DO_MI = [28, 55, 60, 62], REm = [26, 57, 60, 65], SIb = [34, 58, 62, 65], DO = [36, 55, 60, 64];
const LAm = [33, 57, 60, 64], SOLm = [31, 58, 62, 65];

// Cada compasso: [acorde, melodia]; na melodia, [tecla, duração], e 0 é silêncio
const MUSICA = [
  // Começa com bastante espaço entre as notas
  [FA, [[0, 2], [69, 2], [72, 4], [76, 4], [72, 4]]],
  [DO_MI, [[67, 6], [0, 2], [72, 2], [74, 6]]],
  [REm, [[0, 2], [69, 2], [74, 4], [77, 4], [76, 4]]],
  [SIb, [[74, 8], [0, 2], [72, 2], [70, 4]]],
  [FA, [[0, 2], [69, 2], [72, 4], [76, 4], [79, 4]]],
  [DO_MI, [[79, 6], [0, 2], [76, 2], [72, 6]]],
  [SIb, [[0, 2], [74, 2], [77, 4], [74, 4], [72, 4]]],
  [DO, [[67, 6], [69, 2], [72, 8]]],
  // Desce lá de cima
  [FA, [[81, 4], [79, 2], [76, 2], [72, 4], [0, 4]]],
  [DO_MI, [[79, 4], [76, 2], [74, 2], [72, 4], [67, 4]]],
  [REm, [[77, 4], [76, 2], [74, 2], [69, 4], [0, 4]]],
  [SIb, [[74, 2], [77, 2], [81, 4], [79, 4], [77, 4]]],
  [FA, [[76, 6], [72, 2], [69, 4], [72, 4]]],
  [DO_MI, [[74, 6], [72, 2], [67, 8]]],
  [SIb, [[70, 2], [74, 2], [77, 4], [81, 4], [79, 4]]],
  [DO, [[76, 4], [74, 4], [72, 8]]],
  // Parte mais misteriosa, como dentro de uma caverna
  [REm, [[0, 2], [74, 2], [77, 2], [81, 2], [84, 4], [81, 4]]],
  [LAm, [[84, 4], [81, 4], [76, 8]]],
  [SIb, [[0, 2], [74, 2], [77, 2], [82, 2], [81, 4], [77, 4]]],
  [FA, [[81, 6], [79, 2], [76, 8]]],
  [SOLm, [[0, 2], [74, 2], [79, 2], [82, 2], [81, 4], [79, 4]]],
  [REm, [[77, 6], [76, 2], [74, 8]]],
  [SIb, [[74, 4], [77, 4], [82, 4], [81, 4]]],
  [DO, [[79, 6], [76, 2], [72, 4], [0, 4]]],
];
const NOTAS = emPassos(MUSICA.map(([, m]) => m));
const ONDINHA = { 2: 0, 4: 1, 6: 2, 10: 1, 12: 2, 14: 1 }; // passo -> nota do acorde que o piano toca
const VOLUME = 0.46; // na altura das outras pistas em alto-falante de tablet

export const PASSO = 0.128; // segundos, no andamento normal
export const COMPASSO = 16;
export function criar(ctx, saida) {
  const { nota, toque, bumbo, batida, doce, grave, eco } = criarInstrumentos(ctx, saida, VOLUME);
  // Na última volta ela corre, sobe um tom e a batida aperta
  return function tocarPasso(t, dur, n, andamento) {
    const passo = n % NOTAS.length, p = passo % 16, compasso = passo >> 4, [baixo, ...notas] = MUSICA[compasso][0];
    const corre = andamento > 1.05, tom = corre ? 2 : 0, caverna = compasso >= 16;
    if (p === 0) {
      toque(PIANO, baixo + 12 + tom, t, dur * 15, 0.26, grave);
      notas.forEach((k) => nota('sine', k + tom, t, dur * 14, 0.035, grave)); // tapete por baixo de tudo
    }
    if (p === 8 || p === 11) toque(PIANO, baixo + (p === 8 ? 12 : 19) + tom, t, dur * 5, 0.17, grave);
    if (p in ONDINHA) toque(PIANO, notas[ONDINHA[p]] + tom, t, dur * 6, 0.06, eco);

    if (p % 8 === 0 || p === 14) bumbo(t, p ? 0.17 : 0.26);
    if (p % 8 === 4) batida(t, 'bandpass', 1500, 0.07, 0.09);
    if (corre ? p % 2 === 0 : p % 4 === 2) batida(t, 'highpass', 6500, 0.035, 0.035);
    // Toquinhos de madeira, como blocos sendo colocados
    if (p === 3 || p === 6 || (p === 13 && compasso % 2)) toque(MADEIRA, 72 + (p === 6 ? 5 : 0) + tom, t, 0.06, 0.08);

    const m = NOTAS[passo];
    if (!m?.tecla) return;
    toque(PIANO, m.tecla + tom, t, Math.max(0.5, dur * m.dura * 1.5), 0.24, eco);
    if (caverna) toque(PIANO, m.tecla - 12 + tom, t, dur * m.dura * 1.4, 0.08, eco);
    else if (compasso >= 8) nota('triangle', m.tecla + tom, t, dur * m.dura * 0.9, 0.035, doce);
  };
}
