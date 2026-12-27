import { criarInstrumentos, emPassos, SININHO, PIANO } from './instrumentos.js';

// Noite no Polo Norte: clima de Natal, com guizos de trenó sem parar, sininhos na melodia e sinos grandes no fundo.
// Em ré maior, 16 passos por compasso
const RE = [38, 57, 62, 66], SIm = [35, 59, 62, 66], SOL = [31, 59, 62, 67], LA7 = [33, 55, 61, 64], MIm = [28, 59, 64, 67];
const FAs7 = [30, 58, 61, 64], MI7 = [28, 56, 62, 64], SOLm = [31, 58, 62, 67];

// Cada compasso: [acordes (um, ou dois de meio compasso), melodia]; na melodia, [tecla, duração], e 0 é silêncio
const TRENO = [
  [[RE], [[78, 2], [74, 2], [78, 2], [79, 2], [81, 4], [74, 4]]],
  [[SIm], [[83, 2], [81, 2], [78, 2], [74, 2], [78, 8]]],
  [[SOL], [[79, 2], [74, 2], [79, 2], [81, 2], [83, 4], [79, 4]]],
  [[LA7], [[81, 2], [79, 2], [76, 2], [73, 2], [76, 6], [0, 2]]],
  [[RE], [[78, 2], [74, 2], [78, 2], [79, 2], [81, 4], [86, 4]]],
  [[FAs7, SIm], [[85, 2], [82, 2], [78, 2], [82, 2], [83, 4], [78, 4]]],
  [[MIm, LA7], [[79, 2], [83, 2], [88, 2], [86, 2], [85, 2], [81, 2], [79, 2], [76, 2]]],
  [[RE], [[74, 4], [81, 2], [78, 2], [74, 4], [0, 4]]],
];
const AURORA = [
  [[SOL], [[83, 6], [81, 2], [79, 4], [74, 4]]],
  [[RE], [[81, 6], [79, 2], [78, 8]]],
  [[MI7], [[80, 4], [83, 4], [86, 4], [83, 4]]],
  [[LA7], [[81, 2], [0, 2], [81, 2], [0, 2], [81, 1], [83, 1], [85, 2], [81, 4]]],
  [[SOL], [[83, 6], [86, 2], [83, 4], [79, 4]]],
  [[SOLm], [[82, 6], [86, 2], [82, 4], [79, 4]]],
  [[RE], [[81, 4], [78, 4], [86, 4], [78, 4]]],
  [[LA7], [[79, 2], [76, 2], [73, 2], [76, 2], [79, 2], [81, 2], [83, 2], [85, 2]]],
];
const MUSICA = [...TRENO, ...TRENO, ...AURORA, ...TRENO];
const NOTAS = emPassos(MUSICA.map(([, m]) => m));
const VOLUME = 0.48; // na altura das outras pistas em alto-falante de tablet

export const PASSO = 0.112; // segundos, no andamento normal
export const COMPASSO = 16;
export function criar(ctx, saida) {
  const { nota, toque, bumbo, batida, doce, grave, eco } = criarInstrumentos(ctx, saida, VOLUME);
  // Vários guizinhos juntos, quase no mesmo instante
  const guizos = (t, vol) => { for (const [atraso, f] of [[0, 7200], [0.012, 9000]]) batida(t + atraso, 'bandpass', f, 0.07, vol); };
  // Na última volta ela corre, sobe um tom e os guizos dobram
  return function tocarPasso(t, dur, n, andamento) {
    const passo = n % NOTAS.length, p = passo % 16, compasso = passo >> 4, parte = compasso >> 3, [acordes] = MUSICA[compasso];
    const [baixo, ...notas] = acordes[acordes.length > 1 && p >= 8 ? 1 : 0], corre = andamento > 1.05, tom = corre ? 2 : 0;

    if (p % 2 === 0) guizos(t, p % 4 ? 0.1 : 0.2);
    else if (corre) guizos(t, 0.07);
    if (p % 4 === 0) nota('triangle', baixo + (p % 8 ? 7 : 0) + (baixo < 32 ? 12 : 0) + tom, t, dur * 2.2, 0.27, grave);
    if (p % 4 === 2) notas.forEach((k) => toque(PIANO, k + tom, t, dur * 2.4, 0.055, grave));
    if (p % 8 === 0) bumbo(t, 0.26);
    if (p % 8 === 4) batida(t, 'bandpass', 2100, 0.08, 0.12);
    // Sino grande da torre abrindo cada frase
    if (p === 0 && compasso % 4 === 0) toque(SININHO, 62 + tom, t, 2, 0.12, eco);

    const m = NOTAS[passo];
    if (!m?.tecla) return;
    toque(SININHO, m.tecla + tom, t, Math.max(0.5, dur * m.dura * 1.6), 0.19, eco);
    if (parte === 2) nota('sine', m.tecla - 12 + tom, t, dur * m.dura * 0.95, 0.11); // na aurora, um coro por baixo
    else nota('triangle', m.tecla - 12 + tom, t, dur * m.dura * 0.7, 0.07, doce);
    // Na repetição, uma segunda voz com a nota do acorde logo abaixo
    const abaixo = parte && notas.flatMap((k) => [k, k + 12]).filter((k) => k <= m.tecla - 3).sort((a, b) => b - a)[0];
    if (abaixo) toque(SININHO, abaixo + tom, t, dur * m.dura * 1.2, 0.07, eco);
  };
}
