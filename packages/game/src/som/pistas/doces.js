import { criarInstrumentos, emPassos, SININHO, PIZZICATO } from './instrumentos.js';

// Coração de Doces: valsinha de caixinha de música, com cordas beliscadas e balas estourando.
// Em dó maior, 12 passos por compasso: dois "um, dois, três" de 6 passos, cada um com o seu acorde
const DO = [36, 60, 64, 67], DO7 = [36, 58, 64, 67], LA7 = [33, 61, 64, 67], REm = [38, 62, 65, 69], SOL7 = [31, 59, 62, 65];
const MI7 = [28, 59, 62, 68], LAm = [33, 60, 64, 69], FA = [29, 60, 65, 69], FAm = [29, 60, 65, 68], RE7 = [38, 60, 66, 69];

// Cada compasso: [acordes, melodia]; na melodia, [tecla, duração], e 0 é silêncio
const RODA = [
  [[DO, DO], [[79, 2], [76, 2], [79, 2], [84, 4], [83, 2]]],
  [[LA7, LA7], [[81, 2], [76, 2], [79, 2], [76, 4], [73, 2]]],
  [[REm, REm], [[77, 2], [74, 2], [77, 2], [81, 4], [79, 2]]],
  [[SOL7, SOL7], [[77, 2], [76, 2], [74, 2], [71, 4], [0, 2]]],
  [[DO, DO], [[79, 2], [76, 2], [79, 2], [84, 4], [86, 2]]],
  [[MI7, LAm], [[88, 2], [86, 2], [83, 2], [84, 4], [81, 2]]],
  [[REm, SOL7], [[77, 2], [81, 2], [86, 2], [83, 2], [79, 2], [74, 2]]],
  [[DO, DO], [[84, 2], [0, 2], [79, 2], [72, 2], [0, 4]]],
];
const CARROSSEL = [
  [[FA, FA], [[81, 3], [82, 1], [81, 2], [77, 4], [72, 2]]],
  [[DO, DO], [[79, 3], [81, 1], [79, 2], [76, 4], [72, 2]]],
  [[SOL7, SOL7], [[74, 2], [75, 2], [76, 2], [77, 2], [79, 2], [80, 2]]],
  [[DO, DO7], [[79, 4], [76, 2], [82, 4], [0, 2]]],
  [[FA, FAm], [[81, 2], [84, 2], [81, 2], [80, 2], [84, 2], [80, 2]]],
  [[DO, LA7], [[79, 2], [84, 2], [88, 2], [85, 4], [81, 2]]],
  [[RE7, SOL7], [[86, 2], [84, 2], [78, 2], [83, 2], [81, 2], [77, 2]]],
  [[DO, DO], [[76, 2], [79, 2], [84, 2], [84, 2], [0, 4]]],
];
const MUSICA = [...RODA, ...RODA, ...CARROSSEL, ...RODA];
const NOTAS = emPassos(MUSICA.map(([, m]) => m));
const VOLUME = 0.4; // na altura das outras pistas em alto-falante de tablet

export const PASSO = 0.1; // segundos, no andamento normal
export const COMPASSO = 12;
export function criar(ctx, saida) {
  const { nota, toque, bumbo, batida, doce, grave, eco } = criarInstrumentos(ctx, saida, VOLUME);
  // Na última volta ela corre, sobe um tom e ganha mais chocalho
  return function tocarPasso(t, dur, n, andamento) {
    const passo = n % NOTAS.length, p = passo % 12, compasso = Math.floor(passo / 12), parte = compasso >> 3;
    const [baixo, ...notas] = MUSICA[compasso][0][p < 6 ? 0 : 1], corre = andamento > 1.05, tom = corre ? 2 : 0, tempo = p % 6;

    // Um, dois, três: baixo no primeiro tempo, acorde beliscado nos outros dois
    if (tempo === 0) {
      toque(PIZZICATO, baixo + (p ? 7 : 0) + (baixo < 32 ? 12 : 0) + tom, t, 0.34, 0.34, grave);
      bumbo(t, p ? 0.14 : 0.22);
    }
    if (tempo === 2 || tempo === 4) {
      notas.forEach((k) => toque(PIZZICATO, k + tom, t, 0.16, 0.075, doce));
      batida(t, 'highpass', 6000, 0.04, 0.05);
    }
    if (corre && p % 2) batida(t, 'highpass', 7000, 0.025, 0.03);
    // Bala estourando no fim das frases
    if (compasso % 4 === 3 && p >= 8 && p % 2 === 0) toque(SININHO, 84 + [0, 4, 7][(p - 8) / 2 % 3] + tom, t, 0.12, 0.08, eco);

    const m = NOTAS[passo];
    if (!m?.tecla) return;
    if (parte === 2) {
      // No carrossel a melodia vai para uma flautinha
      nota('triangle', m.tecla + tom, t, dur * m.dura * 0.85, 0.17);
      nota('estreita', m.tecla - 12 + tom, t, dur * m.dura * 0.6, 0.035);
    } else {
      toque(SININHO, m.tecla + tom, t, 0.55, 0.2, eco);
      toque(PIZZICATO, m.tecla - 12 + tom, t, 0.2, 0.1);
      if (parte) toque(SININHO, m.tecla + 12 + tom, t + dur, 0.2, 0.04, eco); // na repetição, um brilho que responde
    }
  };
}
