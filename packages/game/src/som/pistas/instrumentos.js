// Instrumentos das músicas das pistas, todos feitos na hora com ondas e chiado
export const freq = (tecla) => 440 * 2 ** ((tecla - 69) / 12);

// Uma melodia por compasso, em pares [tecla, duração em passos] (0 é silêncio), vira uma lista com um lugar por passo
export const emPassos = (compassos) => compassos.flatMap((c) => c.flatMap(([tecla, dura]) => [{ tecla, dura }, ...Array(dura - 1).fill(null)]));

export function criarInstrumentos(ctx, saida, volume) {
  const destino = ctx.createGain();
  destino.gain.value = volume;
  destino.connect(saida);
  const filtro = (type, frequency) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; return f; };
  // "doce" tira o agudo que cansa; "grave" é para o baixo e os acordes
  const doce = filtro('lowpass', 3000), grave = filtro('lowpass', 1500);
  doce.connect(destino);
  grave.connect(destino);
  // Eco que vai sumindo, para dar a sensação de lugar grande
  const eco = ctx.createGain(), atraso = ctx.createDelay(1), volta = ctx.createGain(), abafa = filtro('lowpass', 1800);
  atraso.delayTime.value = 0.36;
  volta.gain.value = 0.36;
  eco.connect(destino);
  eco.connect(atraso).connect(abafa).connect(volta).connect(atraso);
  volta.connect(destino);

  // Onda estreita dos videogames antigos
  const H = 16, sen = new Float32Array(H), cos = new Float32Array(H);
  for (let n = 1; n < H; n++) cos[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
  const estreita = ctx.createPeriodicWave(cos, sen);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), dados = ruido.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;

  // Nota sustentada, como a de um sopro
  function nota(tipo, tecla, t, dura, vol, para = doce) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (tipo === 'estreita') o.setPeriodicWave(estreita); else o.type = tipo;
    o.frequency.value = freq(tecla);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setTargetAtTime(vol * 0.55, t + 0.006, 0.05);
    g.gain.setTargetAtTime(0, t + dura, 0.018);
    o.connect(g).connect(para);
    o.start(t);
    o.stop(t + dura + 0.12);
  }
  // Nota que nasce forte e vai sumindo. "timbre" são pares [vezes a frequência, volume]
  function toque(timbre, tecla, t, dura, vol, para = doce) {
    for (const [vezes, parte] of timbre) {
      const o = ctx.createOscillator(), g = ctx.createGain(), some = dura / Math.sqrt(vezes);
      o.frequency.value = freq(tecla) * vezes;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * parte, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0004, t + some);
      o.connect(g).connect(para);
      o.start(t);
      o.stop(t + some + 0.02);
    }
  }
  function bumbo(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
    o.connect(g).connect(destino);
    o.start(t);
    o.stop(t + 0.15);
  }
  function batida(t, tipo, f, dura, vol) {
    const b = ctx.createBufferSource(), g = ctx.createGain(), corte = filtro(tipo, f);
    b.buffer = ruido;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dura);
    b.connect(corte).connect(g).connect(destino);
    b.start(t);
    b.stop(t + dura + 0.02);
  }
  return { nota, toque, bumbo, batida, doce, grave, eco };
}
export const PIANO = [[1, 1], [2, 0.32], [3, 0.12], [4, 0.05]];
export const SININHO = [[1, 1], [2.76, 0.28], [5.4, 0.1]];
export const PIZZICATO = [[1, 1], [2, 0.5], [3, 0.2]];
export const MADEIRA = [[1, 1], [4, 0.3]];
