import { criarInstrumentos, emPassos } from './instrumentos.js';

// Turbo nas Nuvens: saltitante, com jeito de videogame clássico.
// Baixo pulando, acordes no contratempo e melodia sincopada, em sol maior. 16 passos por compasso.
const SOL = [31, 59, 62, 67], MI7 = [28, 56, 62, 64], LAm = [33, 57, 60, 64], RE7 = [26, 57, 60, 66], MIm = [28, 55, 59, 64];
const DO = [36, 55, 60, 64], DOm = [36, 55, 60, 63], LA7 = [33, 55, 61, 64], SI7 = [35, 57, 63, 66], SUSTO = [37, 55, 58, 64], SOL_RE = [26, 59, 62, 67];

// Cada compasso: [acordes (um, ou dois de meio compasso), melodia]; na melodia, [tecla, duração], e 0 é silêncio
const TEMA = [
  [[SOL], [[74, 2], [0, 1], [71, 1], [74, 2], [76, 2], [0, 2], [79, 2], [78, 2], [76, 2]]],
  [[MI7], [[74, 2], [0, 1], [71, 1], [68, 2], [71, 2], [76, 4], [0, 4]]],
  [[LAm], [[72, 2], [0, 1], [69, 1], [72, 2], [74, 2], [0, 2], [76, 2], [75, 2], [76, 2]]],
  [[RE7], [[78, 2], [76, 2], [74, 2], [72, 2], [69, 4], [0, 2], [73, 2]]],
  [[SOL], [[74, 2], [0, 1], [71, 1], [74, 2], [76, 2], [0, 2], [79, 2], [81, 2], [79, 2]]],
  [[MIm], [[83, 3], [81, 1], [79, 2], [76, 2], [79, 4], [0, 4]]],
];
const VOLTA = [
  [[LAm, RE7], [[72, 2], [76, 2], [0, 1], [81, 1], [79, 2], [78, 2], [74, 2], [0, 1], [72, 1], [69, 2]]],
  [[SOL], [[67, 2], [0, 2], [71, 2], [74, 2], [79, 2], [0, 2], [79, 2], [0, 2]]],
];
const FECHO = [
  [[LAm, RE7], [[81, 2], [0, 1], [79, 1], [76, 2], [72, 2], [78, 2], [0, 1], [81, 1], [84, 2], [81, 2]]],
  [[SOL], [[79, 2], [0, 2], [74, 2], [76, 2], [79, 2], [0, 6]]],
];
const PONTE = [
  [[DO], [[76, 3], [79, 3], [76, 2], [84, 4], [83, 2], [79, 2]]],
  [[DOm], [[75, 3], [79, 3], [75, 2], [84, 4], [82, 2], [79, 2]]],
  [[SOL], [[83, 2], [0, 1], [79, 1], [74, 2], [79, 2], [83, 4], [0, 4]]],
  [[MI7], [[80, 2], [0, 1], [76, 1], [71, 2], [76, 2], [80, 4], [0, 4]]],
  [[LA7], [[81, 1], [81, 1], [0, 2], [79, 2], [76, 2], [73, 2], [76, 2], [79, 4]]],
  [[LA7], [[81, 1], [81, 1], [0, 2], [79, 2], [76, 2], [73, 2], [0, 2], [76, 2], [0, 2]]],
  [[RE7], [[74, 2], [76, 2], [78, 2], [81, 2], [84, 4], [81, 4]]],
  [[RE7], [[78, 2], [0, 2], [78, 1], [78, 1], [0, 2], [78, 2], [76, 2], [74, 2], [73, 2]]],
];
const AVENTURA = [
  [[MIm], [[76, 2], [76, 2], [0, 2], [79, 2], [0, 2], [76, 2], [74, 2], [76, 2]]],
  [[SI7], [[75, 2], [75, 2], [0, 2], [78, 2], [0, 2], [75, 2], [71, 4]]],
  [[MIm], [[76, 2], [76, 2], [0, 2], [79, 2], [0, 2], [83, 2], [81, 2], [79, 2]]],
  [[LA7], [[81, 6], [79, 2], [76, 2], [73, 2], [0, 4]]],
  [[DO], [[72, 2], [76, 2], [79, 2], [84, 2], [0, 2], [83, 2], [81, 2], [79, 2]]],
  [[SUSTO], [[73, 2], [76, 2], [79, 2], [82, 2], [0, 2], [81, 2], [79, 2], [76, 2]]],
  [[SOL_RE], [[74, 2], [79, 2], [83, 2], [86, 2], [0, 2], [83, 2], [79, 4]]],
  [[RE7], [[78, 1], [78, 1], [0, 2], [78, 2], [0, 2], [74, 2], [76, 2], [78, 2], [0, 2]]],
];
const MUSICA = [...TEMA, ...VOLTA, ...TEMA, ...FECHO, ...PONTE, ...TEMA, ...FECHO, ...AVENTURA];
const NOTAS = emPassos(MUSICA.map(([, m]) => m));
const BALANCO = 0.3; // atraso dos contratempos, que dá o jeito saltitante

const VOLUME = 0.67; // na altura das outras pistas em alto-falante de tablet

export const PASSO = 0.108; // segundos, no andamento normal
export const COMPASSO = 16;
export function criar(ctx, saida) {
  const { nota, bumbo, batida, doce, grave } = criarInstrumentos(ctx, saida, VOLUME);

  // Na última volta ela corre, sobe um tom e ganha mais chocalho
  return function tocarPasso(inicio, dur, n, andamento) {
    const passo = n % NOTAS.length, p = passo % 16, compasso = passo >> 4, [acordes] = MUSICA[compasso];
    const [baixo, ...notas] = acordes[acordes.length > 1 && p >= 8 ? 1 : 0], corre = andamento > 1.05, tom = corre ? 2 : 0;
    const t = inicio + (p % 4 === 2 ? dur * BALANCO : p % 4 === 3 ? dur * BALANCO * 0.5 : 0);

    // Baixo pulando entre a nota do acorde, a quinta e a oitava
    const pulo = { 0: 0, 4: 7, 6: 12, 8: 0, 12: 7, 14: 12 }[p];
    if (pulo !== undefined) {
      // O acorde diminuto do susto pede a quinta mais baixa
      const salto = acordes[0] === SUSTO && pulo === 7 ? 6 : pulo;
      nota('triangle', baixo + salto + (baixo < 30 ? 12 : 0) + tom, t, dur * (p % 4 ? 0.9 : 1.5), 0.26, grave);
    }
    // Acordes curtinhos no contratempo
    if (p % 4 === 2) notas.forEach((k) => nota('triangle', k + tom, t, dur * 0.8, 0.05, grave));

    if (p === 0 || p === 8 || (p === 10 && compasso % 2)) bumbo(t, 0.3);
    if (p === 4 || p === 12) batida(t, 'bandpass', 1900, 0.09, 0.17);
    if (compasso % 8 === 7 && p > 12) batida(t, 'bandpass', 1900, 0.06, 0.1); // viradinha
    if (p % 4 === 2) batida(t, 'highpass', 6500, 0.045, 0.07);
    else if (corre && p % 2) batida(t, 'highpass', 6500, 0.025, 0.035);

    const m = NOTAS[passo];
    if (!m?.tecla) return;
    const dura = dur * (m.dura > 2 ? m.dura - 0.5 : m.dura * 0.72);
    nota('estreita', m.tecla + tom, t, dura, 0.15, doce);
    // Segunda voz: a nota do acorde logo abaixo da melodia
    const abaixo = notas.flatMap((k) => [k, k + 12, k + 24]).filter((k) => k <= m.tecla - 3).sort((a, b) => b - a)[0];
    if (abaixo) nota('estreita', abaixo + tom, t, dura, 0.055, doce);
    // Na segunda metade, um sininho dobra a melodia
    if (compasso >= 16 && compasso < 32) nota('sine', m.tecla + 12 + tom, t, dura * 0.6, 0.04, doce);
  };
}
