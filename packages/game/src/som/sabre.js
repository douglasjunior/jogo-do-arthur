// Sons de espada de laser para o escudo: o "vuuum" de ligar e o estalo elétrico de quando ele segura um golpe.
import { criarChiado } from './chiado.js';

const VOLUME_LIGAR = 0.5, VOLUME_BATER = 0.45; // no mesmo nível dos outros poderes

export function criarSabre(ctx, saida) {
  const chiado = criarChiado(ctx);

  // Volume e brilho seguem listas de [segundos, valor]
  const seguir = (param, pontos, t) => pontos.forEach(([em, v], i) => (i ? param.exponentialRampToValueAtTime(v, t + em) : param.setValueAtTime(v, t + em)));
  function canal(tipo, brilho, volume, t, q, nivel) {
    const filtro = ctx.createBiquadFilter(), g = ctx.createGain();
    filtro.type = tipo;
    filtro.Q.value = q;
    seguir(filtro.frequency, brilho, t);
    seguir(g.gain, volume.map(([em, v]) => [em, v * nivel]), t);
    filtro.connect(g).connect(saida);
    return filtro;
  }
  // Duas ondas quase iguais: a diferença entre elas faz o zumbido ondular
  function zumbido(tons, destino, t, dur) {
    const tremor = ctx.createGain(), onda = ctx.createOscillator(), fundo = ctx.createGain();
    tremor.gain.value = 0.8;
    onda.frequency.value = 13;
    fundo.gain.value = 0.2;
    onda.connect(fundo).connect(tremor.gain);
    tremor.connect(destino);
    onda.start(t); onda.stop(t + dur);
    for (const vezes of [1, 1.013, 2.006]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      seguir(o.frequency, tons.map(([em, f]) => [em, f * vezes]), t);
      o.connect(tremor);
      o.start(t); o.stop(t + dur);
    }
  }
  function sopro(destino, t, dur) {
    const s = ctx.createBufferSource();
    s.buffer = chiado;
    s.connect(destino);
    s.start(t); s.stop(t + dur);
  }

  return {
    ligar() {
      const t = ctx.currentTime;
      zumbido([[0, 62], [0.2, 172], [0.42, 118], [1.5, 112]], canal('lowpass', [[0, 350], [0.2, 3000], [0.5, 1300], [1.5, 500]], [[0, 0.001], [0.05, 0.17], [0.45, 0.13], [1, 0.08], [1.5, 0.001]], t, 3, VOLUME_LIGAR), t, 1.55);
      sopro(canal('bandpass', [[0, 500], [0.24, 3600], [0.5, 1500]], [[0, 0.001], [0.08, 0.2], [0.5, 0.001]], t, 1.6, VOLUME_LIGAR), t, 0.55);
    },
    bater() {
      const t = ctx.currentTime;
      zumbido([[0, 420], [0.1, 165], [0.6, 95]], canal('lowpass', [[0, 5000], [0.15, 2200], [0.6, 500]], [[0, 0.2], [0.12, 0.13], [0.6, 0.001]], t, 4, VOLUME_BATER), t, 0.65);
      sopro(canal('bandpass', [[0, 5200], [0.3, 1300]], [[0, 0.42], [0.07, 0.12], [0.13, 0.26], [0.34, 0.001]], t, 0.9, VOLUME_BATER), t, 0.36);
    },
  };
}
