import * as P from '../mundo/pista.js';
import { derrubar, PULO } from './transformacoes.js';

export function criarSistemaCaixas(ctx) {
  const caixas = [], armadilhas = [];

  // Quatro fileiras de seis, no mesmo ponto da volta em qualquer pista
  function preparar() {
    for (const fracao of [0.115, 0.34, 0.58, 0.765])
      for (const lado of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
        caixas.push({ s: fracao * P.COMPRIMENTO, d: lado * P.MEIA_ESTRADA * 0.31, some: 0 });
  }

  function pegar(k, c, tempo) {
    c.some = tempo + 5;
    ctx.avisar({ tipo: 'pegou', quem: k.id, s: c.s, d: c.d, h: 0 });
    if (!k.poder && !k.sorteio) k.sorteio = tempo + 0.8;
  }

  function largarArmadilha(k, saida) {
    const c = { n: ctx.novoNumero(), dono: k.id, ...saida, desvios: {} };
    if (armadilhas.length === 8) armadilhas.shift();
    armadilhas.push(c);
    return c;
  }

  function virarDeCabeca(k, c, tempo) {
    derrubar(k, tempo, PULO, ctx);
    ctx.avisar({ tipo: 'acertou', quem: k.id, dono: c.dono, com: 'armadilha', s: c.s, d: c.d, h: c.h });
  }

  function limpar() {
    caixas.length = armadilhas.length = 0;
  }

  return { caixas, armadilhas, preparar, pegar, largarArmadilha, virarDeCabeca, limpar };
}
