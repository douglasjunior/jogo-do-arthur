// Um segundo de chiado, a base dos sons de vento e de faísca
export function criarChiado(ctx) {
  const chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), amostras = chiado.getChannelData(0);
  for (let i = 0; i < amostras.length; i++) amostras[i] = Math.random() * 2 - 1;
  return chiado;
}
