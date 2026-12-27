import * as nuvens from './pistas/nuvens.js';
import * as doces from './pistas/doces.js';
import * as blocos from './pistas/blocos.js';
import * as polo from './pistas/polo.js';
import { emPassos, freq } from './pistas/instrumentos.js';

const DAS_PISTAS = { nuvens, doces, blocos, polo }; // cada pista tem a sua, com o mesmo nome dela

// Músicas originais do jogo, tocadas nota por nota. A primeira é a do menu: baixo, violãozinho, melodia e percussão leve.
// As das corridas ficam na pasta pistas.
// O tempo é contado em passos: 16 por compasso.
const PASSO = 0.125; // segundos, no andamento normal

// Um acorde por compasso: [baixo, ...notas], em números de tecla de piano (60 = dó central)
const DO = [36, 55, 60, 64], LAm = [33, 57, 60, 64], FA = [29, 57, 60, 65], SOL = [31, 55, 59, 62];
const MIm = [28, 55, 59, 64], REm = [38, 57, 62, 65];
const ACORDES = [DO, LAm, FA, SOL, DO, MIm, FA, SOL, LAm, FA, DO, SOL, REm, LAm, FA, SOL];

// Melodia, um compasso por linha: [tecla, duração em passos]; 0 é silêncio
const MELODIA = emPassos([
  [[64, 3], [67, 3], [69, 2], [67, 4], [64, 2], [62, 2]],
  [[60, 3], [62, 3], [64, 2], [57, 6], [0, 2]],
  [[57, 3], [60, 3], [62, 2], [65, 4], [64, 2], [62, 2]],
  [[62, 3], [64, 3], [62, 2], [59, 6], [0, 2]],
  [[64, 3], [67, 3], [69, 2], [72, 4], [69, 2], [67, 2]],
  [[67, 3], [64, 3], [62, 2], [64, 6], [0, 2]],
  [[65, 3], [69, 3], [67, 2], [65, 2], [64, 2], [62, 2], [60, 2]],
  [[62, 6], [59, 2], [62, 4], [0, 4]],
  [[0, 2], [69, 2], [69, 2], [67, 2], [64, 4], [60, 4]],
  [[0, 2], [69, 2], [69, 2], [67, 2], [65, 4], [60, 4]],
  [[0, 2], [67, 2], [67, 2], [64, 2], [62, 2], [64, 2], [67, 4]],
  [[62, 2], [64, 2], [67, 2], [71, 2], [69, 4], [67, 4]],
  [[65, 3], [69, 3], [74, 2], [72, 4], [69, 4]],
  [[64, 3], [69, 3], [72, 2], [69, 4], [64, 4]],
  [[69, 2], [67, 2], [65, 2], [64, 2], [65, 4], [69, 4]],
  [[67, 6], [69, 2], [71, 4], [0, 4]],
]);

// Música do cometa: quatro compassos correndo, com arpejo cintilante e bumbo em todo tempo
const ACORDES_COMETA = [[29, 65, 69, 72], [31, 67, 71, 74], [33, 69, 72, 76], [36, 67, 72, 76]];
const MELODIA_COMETA = [
  [72, 0, 72, 69, 0, 72, 0, 77, 0, 76, 0, 72, 74, 0, 72, 0],
  [74, 0, 74, 71, 0, 74, 0, 79, 0, 77, 0, 74, 76, 0, 74, 0],
  [76, 0, 76, 72, 0, 76, 0, 81, 0, 79, 0, 76, 77, 0, 76, 0],
  [79, 0, 76, 0, 79, 0, 76, 79, 0, 81, 0, 79, 76, 74, 72, 0],
].flat();
const ARPEJO = [0, 1, 2, 3, 2, 1, 2, 3]; // 3 é a primeira nota do acorde, uma oitava acima

// Pódio: a feliz é uma marchinha saltitante; a triste é lenta, com o acorde aberto nota por nota
const FELIZ = {
  acordes: [DO, FA, SOL, DO, LAm, FA, SOL, DO],
  melodia: emPassos([
    [[67, 2], [67, 1], [67, 1], [72, 4], [76, 2], [74, 2], [72, 4]],
    [[69, 2], [69, 1], [69, 1], [72, 4], [77, 2], [76, 2], [74, 4]],
    [[71, 2], [71, 1], [71, 1], [74, 4], [74, 2], [76, 2], [77, 2], [74, 2]],
    [[76, 2], [72, 2], [67, 2], [72, 2], [76, 6], [0, 2]],
    [[72, 3], [69, 3], [72, 2], [76, 4], [72, 4]],
    [[77, 3], [72, 3], [69, 2], [72, 4], [77, 4]],
    [[74, 2], [74, 1], [74, 1], [79, 4], [77, 2], [74, 2], [71, 4]],
    [[72, 2], [67, 1], [67, 1], [72, 2], [76, 2], [72, 6], [0, 2]],
  ]),
};
const TRISTE = {
  acordes: [LAm, REm, MIm, LAm],
  melodia: emPassos([
    [[69, 4], [67, 2], [65, 2], [64, 8]],
    [[65, 4], [64, 2], [62, 2], [57, 8]],
    [[59, 4], [60, 2], [62, 2], [64, 8]],
    [[60, 4], [59, 4], [57, 8]],
  ]),
};

const LEVADA = [0, 3, 6, 10, 12]; // passos em que o violãozinho toca
const BAIXO = { 0: 0, 6: 0, 8: 7, 14: 12 }; // passo -> distância da nota do acorde

export function criarMusica(ctx, destino) {
  // O filtro tira o brilho que cansa o ouvido
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 2400;
  filtro.connect(destino);
  const chiado = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate), dados = chiado.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  let proxima = 0, temaAtual = '';
  const posicao = {}; // tema -> passo em que ele está

  function som(tipo, f, t, dura, vol, ataque = 0.012) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0005, t + ataque + dura);
    o.connect(g).connect(filtro);
    o.start(t);
    o.stop(t + ataque + dura + 0.02);
    return o;
  }
  function chocalho(t, vol) {
    const b = ctx.createBufferSource(), g = ctx.createGain(), agudos = ctx.createBiquadFilter();
    b.buffer = chiado;
    agudos.type = 'highpass';
    agudos.frequency.value = 5000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    b.connect(agudos).connect(g).connect(destino);
    b.start(t);
    b.stop(t + 0.07);
  }
  function tocarPassoMenu(t, dur, passo) {
    const p = passo % 16, compasso = Math.floor(passo / 16) % 16, repeticao = Math.floor(passo / 256) % 2;
    const [grave, ...notas] = ACORDES[compasso];
    if (p in BAIXO) som('triangle', freq(grave + BAIXO[p]), t, dur * 3.2, 0.3);
    if (LEVADA.includes(p)) notas.forEach((n, i) => som('triangle', freq(n), t + i * 0.012, dur * 2.2, 0.045));
    if (p % 8 === 0) som('sine', 95, t, 0.13, 0.32, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.12);
    if (p % 4 === 2) chocalho(t, 0.05);
    else if (p % 8 === 4) chocalho(t, 0.1);
    const nota = MELODIA[passo % 256];
    if (!nota?.tecla) return;
    // Na repetição a melodia muda de instrumento: de flauta para marimba
    if (repeticao) {
      som('sine', freq(nota.tecla), t, 0.42, 0.2, 0.004);
      som('sine', freq(nota.tecla) * 4, t, 0.09, 0.035, 0.002);
    } else {
      som('triangle', freq(nota.tecla), t, dur * nota.dura * 1.1, 0.15, 0.03);
      som('sine', freq(nota.tecla - 12), t, dur * nota.dura * 1.1, 0.06, 0.03);
    }
  }

  function tocarPassoCometa(t, dur, n) {
    const p = n % 16, [grave, ...notas] = ACORDES_COMETA[Math.floor(n / 16) % 4];
    const a = ARPEJO[p % 8], nota = MELODIA_COMETA[n % 64];
    som('sine', freq(a === 3 ? notas[0] + 12 : notas[a]), t, 0.13, 0.075, 0.004);
    if (p % 2 === 0) som('triangle', freq(grave + (p % 4 ? 12 : 0)), t, dur * 1.7, 0.3);
    if (p % 4 === 0) som('sine', 110, t, 0.12, 0.36, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.11);
    if (p % 4 === 2) chocalho(t, 0.12);
    if (!nota) return;
    som('triangle', freq(nota), t, dur * 1.9, 0.17);
    som('triangle', freq(nota) * 1.006, t, dur * 1.9, 0.08);
  }

  function tocarPassoFeliz(t, dur, n) {
    const p = n % 16, [grave, ...notas] = FELIZ.acordes[Math.floor(n / 16) % 8], nota = FELIZ.melodia[n % 128];
    if (p % 8 === 0) som('triangle', freq(grave), t, dur * 2.4, 0.32);
    if (p % 8 === 4) som('triangle', freq(grave + 7), t, dur * 2.4, 0.28);
    if (p % 4 === 2) { notas.forEach((k) => som('triangle', freq(k), t, dur * 1.3, 0.055)); chocalho(t, 0.1); }
    if (p % 4 === 0) som('sine', 100, t, 0.12, 0.3, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.11);
    if (!nota?.tecla) return;
    som('triangle', freq(nota.tecla), t, dur * nota.dura, 0.17);
    som('triangle', freq(nota.tecla - 12), t, dur * nota.dura, 0.08);
  }
  function tocarPassoTriste(t, dur, n) {
    const p = n % 16, [grave, ...notas] = TRISTE.acordes[Math.floor(n / 16) % 4], nota = TRISTE.melodia[n % 64];
    if (p === 0) som('triangle', freq(grave + 12), t, dur * 13, 0.2, 0.04);
    if (p % 4 === 2) som('sine', freq(notas[(p >> 2) % 3]), t, dur * 5, 0.09, 0.02);
    if (nota?.tecla) som('triangle', freq(nota.tecla), t, dur * nota.dura * 1.2, 0.17, 0.05);
  }
  const TEMAS = {
    menu: { toca: tocarPassoMenu, passo: PASSO },
    cometa: { toca: tocarPassoCometa, passo: PASSO },
    feliz: { toca: tocarPassoFeliz, passo: 0.115 },
    triste: { toca: tocarPassoTriste, passo: 0.19 },
  };
  // Na escolha da pista toca uma prévia, que é um tema à parte para a corrida começar a música do início
  for (const [id, m] of Object.entries(DAS_PISTAS)) TEMAS[id] = TEMAS[`previa-${id}`] = { toca: m.criar(ctx, destino), passo: m.PASSO, compasso: m.COMPASSO };

  return {
    // Agenda as notas até o instante pedido. Cada tema começa do início, mas a corrida
    // continua de onde estava depois da música do cometa ou da pausa
    tocar(ate, andamento, tema) {
      if (tema !== temaAtual) {
        if (!(tema in DAS_PISTAS)) posicao[tema] = 0;
        if (!(tema in DAS_PISTAS) && tema !== 'cometa') for (const id in DAS_PISTAS) posicao[id] = 0;
        temaAtual = tema;
      }
      if (proxima < ctx.currentTime - 0.3) this.parar();
      const { toca, passo } = TEMAS[tema], dur = passo / andamento;
      for (; proxima < ate; proxima += dur) {
        posicao[tema] = (posicao[tema] ?? 0) + 1;
        toca(proxima, dur, posicao[tema] - 1, andamento);
      }
    },
    // Ao voltar, recomeça do início do compasso
    parar() {
      proxima = ctx.currentTime + 0.05;
      for (const t in posicao) posicao[t] -= posicao[t] % (TEMAS[t].compasso ?? 16);
    },
  };
}
