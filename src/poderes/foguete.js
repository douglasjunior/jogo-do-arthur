export const DURACAO_FOGUETE = 6.5;
export const LARGURA_FOGUETE = 2.1, TAMANHO_FOGUETE = 1.6; // quanto ele cresce para os lados e no comprimento

// O foguete dá tempo de sair de perto ao voltar ao kart
export function criarSistemaFoguetes(ctx) {
  function lancar(k, tempo) {
    k.foguete = DURACAO_FOGUETE;
    k.inicioFoguete = tempo;
    k.tonto = k.grudado = k.amassado = k.desamassa = k.turbo = k.gigante = k.cometa = 0;
    ctx.avisar({ tipo: 'ativou', quem: k.id, com: 'foguete', s: k.s, d: k.d, h: 1.4 });
  }

  function atualizar(k, tempo) {
    if (k.inicioFoguete == null || k.foguete > 0) return;
    delete k.inicioFoguete;
    k.protegidoAte = tempo + 2;
    ctx.avisar({ tipo: 'terminou', quem: k.id, com: 'foguete', s: k.s, d: k.d, h: 1.4 });
  }
  return { lancar, atualizar };
}
