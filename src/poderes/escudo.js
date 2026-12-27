export const DURACAO_ESCUDO = 10;

export function criarSistemaEscudos(ctx) {
  function ligar(k, tempo) {
    k.escudo = DURACAO_ESCUDO;
    k.inicioEscudo = tempo;
    ctx.avisar({ tipo: 'ativou', quem: k.id, com: 'escudo' });
  }
  // Devolve true se o escudo segurou o golpe
  function bloquear(k, tempo) {
    if (!(k.escudo > 0)) return false;
    k.escudo = 0;
    k.protegidoAte = tempo + 1.2; // dá tempo de sair de perto
    ctx.avisar({ tipo: 'bloqueou', quem: k.id, s: k.s, d: k.d, h: 1.6 });
    return true;
  }
  return { ligar, bloquear };
}
