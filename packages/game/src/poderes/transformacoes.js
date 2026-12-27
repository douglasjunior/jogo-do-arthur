export const DURACAO_TRANSFORMACAO = 8;
const RECUPERACAO = 0.4;
const suave = (t) => t * t * (3 - 2 * t);

export function progressoGigante(k) {
  const restante = k.gigante ?? 0;
  return Math.min(restante / 0.5, (k.inicioGigante ?? 0) + (DURACAO_TRANSFORMACAO - restante) / 0.5, 1);
}
export const escalaGigante = (k) => 1 + 0.7 * suave(progressoGigante(k));
export function recuperarForma(k) {
  return k.amassado > 0 ? 0 : suave(1 - k.desamassa / RECUPERACAO);
}
export const DURACAO_FESTA = 1.6; // segundos comemorando depois de acertar alguém
export const imune = (k) => k.gigante > 0 || k.cometa > 0 || k.foguete > 0;

// Quem é jogado para o alto ou amassado perde o poder que estava guardando
function perderPoder(k, ctx) {
  if (!k.poder) return;
  k.poder = '';
  k.usos = k.ouroAte = 0;
  ctx.avisar({ tipo: 'perdeu', quem: k.id });
}

// Joga o kart para o alto, girando. A armadilha dá um pulo só; o míssil e o foguete jogam mais longe
export const PULO = { altura: 2, voltas: 1, dura: 1 }, PULAO = { altura: 4, voltas: 2, dura: 1.35 };
export function derrubar(k, tempo, salto, ctx) {
  k.cambalhota = 1; // vai de 1 até 0
  k.salto = salto;
  k.alturaDaCambalhota = k.h;
  k.protegidoAte = tempo + salto.dura + 2;
  k.v = k.turbo = k.tonto = 0;
  perderPoder(k, ctx);
}

export function criarTransformacoes(ctx) {
  function amassar(dono, k, vulneravel) {
    if (dono.fim || !(dono.gigante > 0) || imune(k) || !vulneravel(k)) return;
    k.amassado = 2;
    k.desamassa = 0;
    k.turbo = 0;
    k.v = Math.min(k.v, 10);
    perderPoder(k, ctx);
    k.donoAmassado = dono.id;
  }

  function antesDeMover(karts, dt, tempo) {
    for (const k of karts) {
      for (const tipo of ['grudado', 'gigante', 'cometa', 'foguete', 'escudo', 'desamassa']) k[tipo] = Math.max(0, (k[tipo] ?? 0) - dt);
      if (!(k.amassado > 0)) continue;
      k.amassado = Math.max(0, k.amassado - dt);
      if (k.amassado > 1e-9) continue;
      k.amassado = 0;
      k.desamassa = RECUPERACAO;
      k.protegidoAte = tempo + dt + 2;
      ctx.avisar({ tipo: 'terminou', quem: k.id, dono: k.donoAmassado, com: 'amassado' });
    }
  }

  function atualizar(k) {
    if (k.fim) k.gigante = k.cometa = k.foguete = k.amassado = k.desamassa = 0;
  }

  return { amassar, antesDeMover, atualizar };
}
