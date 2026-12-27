// Som do turbo, em camadas: o "pow" da ignição, o rugido da chama e um motor de brinquedo subindo de giro.
import { criarChiado } from './chiado.js';

const VOLUME = 0.8;

export function criarTurbo(ctx, saida) {
  const chiado = criarChiado(ctx);
  const seguir = (param, pontos, t) => pontos.forEach(([em, v], i) => (i ? param.exponentialRampToValueAtTime(v, t + em) : param.setValueAtTime(v, t + em)));
  function volume(pontos, t) {
    const g = ctx.createGain();
    seguir(g.gain, pontos.map(([em, v]) => [em, v * VOLUME]), t);
    g.connect(saida);
    return g;
  }
  function filtro(tipo, q, tons, t, destino) {
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.Q.value = q;
    seguir(f.frequency, tons, t);
    f.connect(destino);
    return f;
  }
  function tocar(fonte, destino, t, dur) {
    fonte.connect(destino);
    fonte.start(t); fonte.stop(t + dur);
  }
  function onda(tipo, tons, t) {
    const o = ctx.createOscillator();
    o.type = tipo;
    seguir(o.frequency, tons, t);
    return o;
  }
  function vento() {
    const s = ctx.createBufferSource();
    s.buffer = chiado;
    s.loop = true;
    return s;
  }

  // Ignição: uma batida curta e redonda com um estalo por cima
  function ignicao(t) {
    tocar(onda('sine', [[0, 230], [0.13, 62]], t), volume([[0, 0.001], [0.008, 0.5], [0.18, 0.001]], t), t, 0.2);
    tocar(vento(), filtro('highpass', 0.7, [[0, 1800]], t, volume([[0, 0.16], [0.06, 0.001]], t)), t, 0.07);
  }
  // Chama: chiado que abre depressa, treme como fogo e vai fechando
  function chama(t) {
    const tremor = ctx.createGain(), fundo = ctx.createGain();
    tremor.gain.value = 0.82;
    fundo.gain.value = 0.18;
    tocar(onda('sine', [[0, 31], [1.1, 19]], t), fundo, t, 1.2);
    fundo.connect(tremor.gain);
    tremor.connect(volume([[0, 0.001], [0.05, 0.24], [0.4, 0.17], [1.15, 0.001]], t));
    tocar(vento(), filtro('lowpass', 2.5, [[0, 450], [0.16, 3600], [0.5, 1900], [1.15, 420]], t, tremor), t, 1.2);
  }
  // Motor: duas notas agudas quase iguais e a quinta, abafadas, subindo juntas
  function motor(t) {
    const f = filtro('lowpass', 1, [[0, 900], [0.35, 2600], [0.95, 900]], t, volume([[0, 0.001], [0.07, 0.05], [0.45, 0.04], [0.95, 0.001]], t));
    for (const vezes of [1, 1.008, 1.5]) tocar(onda('sawtooth', [[0, 262 * vezes], [0.38, 587 * vezes], [0.95, 659 * vezes]], t), f, t, 1);
  }
  return () => {
    const t = ctx.currentTime;
    ignicao(t); chama(t); motor(t);
  };
}
