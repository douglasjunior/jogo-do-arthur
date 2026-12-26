// Som do motor, criado na hora: explosões dos cilindros no ritmo do giro, passando pelo escapamento.
// Pisar no acelerador deixa o som mais forte e aberto; cada marcha sobe o giro e a troca derruba.
const MARCHAS = [14, 25, 34, 44]; // até que velocidade vai cada marcha
const LENTA = 850, GIRO_MAXIMO = 5000, LIMITE_DE_GIRO = 5800; // rotações por minuto
const TROCA = 0.22; // segundos sem força enquanto a marcha entra

// Um ciclo do motor: quatro cilindros, como num carro, com diferenças pequenas para não soar como teclado
function criarOnda(ctx) {
  const AMOSTRAS = 1024, HARMONICOS = 90, onda = new Float32Array(AMOSTRAS);
  for (const [inicio, forca] of [[0, 1], [0.252, 0.93], [0.5, 0.97], [0.747, 0.9]])
    for (let i = 0; i < AMOSTRAS; i++) {
      const x = (i / AMOSTRAS - inicio + 1) % 1;
      onda[i] += forca * Math.exp(-x * 15) * Math.sin(2 * Math.PI * x * 5);
    }
  const cos = new Float32Array(HARMONICOS), sen = new Float32Array(HARMONICOS);
  for (let h = 1; h < HARMONICOS; h++)
    for (let i = 0; i < AMOSTRAS; i++) {
      const a = (2 * Math.PI * h * i) / AMOSTRAS;
      cos[h] += onda[i] * Math.cos(a);
      sen[h] += onda[i] * Math.sin(a);
    }
  return ctx.createPeriodicWave(cos, sen);
}
function criarChiado(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), dados = b.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  return b;
}

export function criarMotor(ctx, destino) {
  const ganho = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filtro = (type, f, Q, db = 0) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; x.gain.value = db; return x; };
  const onda = criarOnda(ctx), volume = ganho(0), forca = ganho(1), abertura = filtro('lowpass', 900, 0.6);
  volume.connect(destino);

  // Dois osciladores quase afinados dão corpo
  const pistoes = [[1, 0.62], [1.006, 0.38]].map(([afinacao, v]) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(onda);
    o.connect(ganho(v)).connect(forca);
    o.start();
    return { o, afinacao };
  });
  // Escapamento: aperta o som e ressoa sempre nos mesmos tons, em qualquer giro
  const aperto = ctx.createWaveShaper(), curva = new Float32Array(513);
  for (let i = 0; i < 513; i++) curva[i] = Math.tanh((i / 256 - 1) * 1.1);
  aperto.curve = curva;
  aperto.oversample = '2x';
  forca.connect(aperto).connect(filtro('highpass', 45, 0.7)).connect(filtro('peaking', 105, 1, 5))
    .connect(filtro('peaking', 260, 1.2, 4)).connect(filtro('peaking', 700, 1, 2)).connect(abertura).connect(volume);

  // Sopro que pulsa junto com as explosões, e o vento, que cresce com a velocidade
  const chiado = ctx.createBufferSource();
  chiado.buffer = criarChiado(ctx);
  chiado.loop = true;
  const sopro = ganho(0), pulso = ganho(0), vento = ganho(0), tomDoVento = filtro('bandpass', 500, 0.5);
  pistoes[0].o.connect(pulso).connect(sopro.gain);
  chiado.connect(filtro('bandpass', 1500, 0.7)).connect(sopro).connect(volume);
  chiado.connect(tomDoVento).connect(vento).connect(volume);
  chiado.start();

  let marcha = 0, giro = LENTA, pe = 0, vAntes = 0, trocandoAte = 0, antes = null;

  // vel: velocidade do kart; acelera: pé no acelerador; livre: parado na largada; foguete: só o jato
  function atualizar({ vel, acelera, ativo, livre = false, foguete = false, alto = 1 }, t = ctx.currentTime) {
    const dt = antes === null ? 0.03 : t - antes;
    if (dt < 0.015) return;
    antes = t;
    const v = Math.abs(vel);
    if (marcha < MARCHAS.length - 1 && v > MARCHAS[marcha] && acelera) { marcha++; trocandoAte = t + TROCA; }
    while (marcha > 0 && v < MARCHAS[marcha - 1] - 2.5) marcha--;

    const trocando = t < trocandoAte;
    // Saindo do lugar a embreagem patina, e o giro já sobe antes do kart
    let alvo = Math.max(LENTA, (v / MARCHAS[marcha]) * GIRO_MAXIMO);
    if (marcha === 0 && acelera) alvo = Math.max(alvo, livre ? 3300 : 1900);
    alvo = Math.min(alvo, LIMITE_DE_GIRO);
    giro += (alvo - giro) * (1 - Math.exp(-dt * (livre ? 4 : 9)));
    // Já na velocidade final o motor trabalha folgado, e o som descansa
    const folgado = !livre && marcha > 1 && (v - vAntes) / dt < 0.8;
    vAntes = v;
    pe += ((acelera && !trocando ? (folgado ? 0.55 : 1) : 0) - pe) * (1 - Math.exp(-dt * (trocando ? 16 : folgado ? 1.2 : 6)));

    const alto01 = Math.min(1, (giro - LENTA) / (GIRO_MAXIMO - LENTA));
    const tremor = 1 + (Math.random() - 0.5) * (0.016 - 0.011 * alto01); // em marcha lenta ele engasga mais
    const por = (param, valor, tempo = 0.03) => param.setTargetAtTime(valor, t, tempo);
    for (const { o, afinacao } of pistoes) por(o.frequency, (giro / 120) * afinacao * tremor, 0.02);
    por(abertura.frequency, 420 + 330 * alto01 + pe * (250 + 750 * alto01));
    por(pulso.gain, (0.03 + 0.07 * pe) * (0.4 + 0.6 * alto01));
    por(sopro.gain, 0.006 + 0.016 * pe);
    por(tomDoVento.frequency, foguete ? 330 : 350 + v * 14);
    por(vento.gain, foguete ? 1.1 : 0.2 * Math.min(1.5, v / 40) ** 2);
    por(forca.gain, foguete ? 0 : 0.5 + 0.5 * pe + 0.25 * alto01);
    por(volume.gain, ativo ? alto * (foguete ? 0.2 : 0.055 + 0.022 * pe) : 0, 0.06);
  }
  return { atualizar, get estado() { return { marcha: marcha + 1, giro, pe }; } };
}
