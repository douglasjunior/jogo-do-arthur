// Todos os sons e a música são criados aqui, sem arquivos de áudio.
import { criarMusica } from './musica.js';
import { criarMotor } from './motor.js';
import { criarSabre } from './sabre.js';
import { criarTurbo } from './turbo.js';

let ctx, saida, sabre, turbo, musica, canalMusica;
const motores = []; // um por jogador
export let ligado = true;

function montarSom() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ctx = new Ctx();
  saida = ctx.createGain();
  saida.gain.value = ligado ? 0.5 : 0;
  saida.connect(ctx.destination);
  canalMusica = ctx.createGain();
  canalMusica.connect(saida);
  musica = criarMusica(ctx, canalMusica);
  sabre = criarSabre(ctx, saida);
  turbo = criarTurbo(ctx, saida);
  motores.length = 0;
  andou = { em: performance.now(), ate: 0 };
}

// Minimizar o navegador ou atender uma ligação congela o som, e às vezes ele não volta mais.
// Aí o jeito é jogar fora o aparelho de som e montar outro.
const TRAVOU = 1500, TENTAR_DE_NOVO = 700; // milissegundos
let andou = { em: 0, ate: 0 }, toqueSemSom = 0, ultimaTentativa = 0;
function remontarSom() {
  ctx.close().catch(() => {});
  montarSom();
  acordar();
}
function acordar() {
  ultimaTentativa = performance.now();
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // sem um toque, o navegador pode recusar
}
// Chamado a cada toque ou tecla, quando o navegador deixa ligar o som
export function iniciarSom() {
  if (!ctx) montarSom();
  if (!ctx) return;
  if (ctx.state === 'running') { toqueSemSom = 0; return; }
  const agora = performance.now();
  if (toqueSemSom && agora - toqueSemSom > TENTAR_DE_NOVO) { toqueSemSom = 0; remontarSom(); return; }
  toqueSemSom ||= agora;
  acordar();
}
// Chamado a cada quadro, com a página à vista: religa sozinho o som que parou
export function cuidarDoSom() {
  if (!ctx) return;
  const agora = performance.now();
  if (ctx.state !== 'running') {
    andou = { em: agora, ate: ctx.currentTime };
    if (agora - ultimaTentativa > TENTAR_DE_NOVO) acordar();
  } else if (ctx.currentTime !== andou.ate) {
    andou = { em: agora, ate: ctx.currentTime };
    toqueSemSom = 0;
  } else if (agora - andou.em > TRAVOU) remontarSom(); // diz que está tocando, mas o relógio parou
}
// Com a página escondida, o som descansa; na volta, recomeça de onde parou
export function esconderSom(escondido) {
  if (!ctx) return;
  andou.em = performance.now();
  if (escondido) ctx.suspend().catch(() => {});
  else acordar();
}
export function alternarSom() {
  ligado = !ligado;
  if (ctx) saida.gain.value = ligado ? 0.5 : 0;
  return ligado;
}
function nota(f, dur, { tipo = 'square', vol = 0.12, ate = f, em = 0 } = {}) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, em || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(saida);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sons = {
  turbo: () => turbo?.(),
  caixa: () => nota(410, 0.2, { ate: 1240, tipo: 'triangle', vol: 0.24 }),
  lancarMissil: () => nota(220, 0.34, { ate: 720, tipo: 'sawtooth', vol: 0.12 }),
  foguete: () => {
    nota(70, 1.5, { ate: 620, tipo: 'sawtooth', vol: 0.16 });
    nota(105, 1.5, { ate: 930, tipo: 'triangle', vol: 0.22 });
    [523, 659, 784].forEach((f, i) => nota(f, 0.16, { em: ctx?.currentTime + i * 0.08, tipo: 'triangle', vol: 0.26 }));
  },
  batida: (forca) => {
    nota(190, 0.16, { ate: 55, tipo: 'triangle', vol: 0.3 + 0.25 * forca });
    nota(620, 0.07, { ate: 210, tipo: 'square', vol: 0.07 + 0.06 * forca });
  },
  perderPoder: () => [660, 494, 330].forEach((f, i) => nota(f, 0.16, { ate: f * 0.8, em: ctx?.currentTime + 0.12 + i * 0.11, tipo: 'triangle', vol: 0.26 })),
  bumerangue: () => [0, 0.09, 0.18].forEach((em) => nota(420, 0.1, { ate: 760, em: ctx?.currentTime + em, tipo: 'triangle', vol: 0.2 })),
  quique: () => nota(980, 0.09, { ate: 520, tipo: 'triangle', vol: 0.22 }),
  arremesso: () => nota(260, 0.32, { ate: 880, tipo: 'sine', vol: 0.22 }),
  escudo: () => sabre?.ligar(),
  escudoQuebrou: () => sabre?.bater(),
  explosao: () => nota(135, 0.32, { ate: 32, tipo: 'sawtooth', vol: 0.19 }),
  teia: () => nota(350, 0.32, { ate: 90, tipo: 'sine', vol: 0.36 }),
  desamassar: () => nota(150, 0.27, { ate: 690, tipo: 'triangle', vol: 0.28 }),
  armadilha: () => {
    nota(250, 0.19, { ate: 670, tipo: 'triangle', vol: 0.28 });
    nota(540, 0.32, { ate: 155, tipo: 'sine', vol: 0.26, em: ctx?.currentTime + 0.12 });
  },
  avisoMissil: () => nota(920, 0.08, { tipo: 'sine', vol: 0.24 }),
  conta: () => nota(392, 0.25, { vol: 0.2 }),
  vai: () => nota(784, 0.6, { vol: 0.2 }),
  volta: () => [523, 659, 880].forEach((f, i) => nota(f, 0.2, { em: ctx?.currentTime + i * 0.1 })),
  // A música abaixa para a chamada da última volta e depois volta mais rápida
  ultimaVolta: () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    canalMusica.gain.cancelScheduledValues(t);
    canalMusica.gain.setTargetAtTime(0.08, t, 0.05);
    canalMusica.gain.setTargetAtTime(1, t + 1.5, 0.12);
    [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42], [494, 0.7], [523, 0.84], [659, 0.98]].forEach(([f, em], i) => {
      const dur = i === 6 ? 0.75 : i === 3 ? 0.3 : 0.16;
      nota(f, dur, { em: t + em, tipo: 'triangle', vol: 0.4 });
      nota(f / 2, dur, { em: t + em, vol: 0.07 });
    });
  },
  fimTriste: () => [440, 392, 349, 294].forEach((f, i) => nota(f, 0.45, { em: ctx?.currentTime + i * 0.22, tipo: 'triangle', vol: 0.3 })),
  trofeu: () => [[392, 0, 0.16], [523, 0.16, 0.16], [659, 0.32, 0.16], [784, 0.48, 0.45], [659, 0.96, 0.18], [784, 1.16, 1.3]].forEach(([f, em, dur]) => {
    for (const [vezes, vol] of [[1, 0.36], [0.5, 0.2], [0.75, 0.14]]) nota(f * vezes, dur, { em: ctx?.currentTime + em, tipo: 'triangle', vol });
  }),
  fim: () => [440, 554, 659, 554, 740, 880].forEach((f, i) => nota(f, 0.35, { em: ctx?.currentTime + i * 0.15, vol: 0.2 })),
};
export function somDosMotores(karts) {
  if (!ctx || ctx.state !== 'running') return;
  karts.forEach((k, i) => { motores[i] ??= criarMotor(ctx, saida); });
  motores.forEach((m, i) => m.atualizar(karts[i] ?? { vel: 0, acelera: false, ativo: false }));
}
// Sem tema, a música para
export function tocarMusica(tema, andamento = 1) {
  if (!ctx || ctx.state !== 'running') return;
  if (tema) musica.tocar(ctx.currentTime + 0.15, andamento, tema);
  else musica.parar();
}
