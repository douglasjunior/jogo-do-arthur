export function criarSistemaTeias(ctx) {
  const teias = [];

  function largar(k, saida) {
    const c = { n: ctx.novoNumero(), dono: k.id, ...saida, desvios: {} };
    if (teias.length === 12) teias.shift();
    teias.push(c);
    return c;
  }

  function prender(k, c, tempo) {
    k.grudado = 1.8;
    k.protegidoAte = tempo + 1.8 + 2;
    k.v = Math.min(k.v, 8);
    ctx.avisar({ tipo: 'acertou', quem: k.id, dono: c.dono, com: 'teia', s: c.s, d: c.d, h: c.h });
  }

  function limpar() {
    teias.length = 0;
  }

  return { teias, largar, prender, limpar };
}
