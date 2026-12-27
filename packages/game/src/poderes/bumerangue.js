// Bumerangue: não persegue ninguém. Vai reto, quica nas beiradas da pista e derruba quem estiver no caminho.
import * as P from '../mundo/pista.js';
import { imune, derrubar, PULO } from './transformacoes.js';

const VELOCIDADE = 64, DURACAO = 12, QUIQUES = 10;
const SAINDO_DO_DONO = 1.2; // segundos até poder sumir ao encostar em quem jogou
const beirada = (b) => P.limiteEm(b.s, b.d) - 0.6;

export function criarSistemaBumerangues(ctx) {
  const bumerangues = [];

  // sentido: 1 para frente, -1 para trás
  function lancar(k, sentido, tempo) {
    const a = k.a + (sentido < 0 ? Math.PI : 0);
    const b = { n: ctx.novoNumero(), dono: k.id, a, s: k.s + 3 * Math.cos(a), d: ctx.limitarLado(k.s, k.d + 3 * Math.sin(a)), nasceu: tempo, quiques: 0 };
    bumerangues.push(b);
    ctx.avisar({ tipo: 'lancou', com: 'bumerangue', dono: k.id });
  }

  // "a" é medido a partir da pista: descontar a curva faz ele voar reto de verdade
  function voar(b, dt) {
    P.quadro(b.s, ctx.q);
    const anda = VELOCIDADE * Math.cos(b.a) * dt / Math.max(0.4, 1 - ctx.q.k * b.d);
    b.d += VELOCIDADE * Math.sin(b.a) * dt;
    b.s += anda;
    b.a -= ctx.q.k * anda;
    if (Math.abs(b.d) < beirada(b)) return;
    b.d = Math.sign(b.d) * beirada(b);
    if (Math.sin(b.a) * b.d <= 0) return;
    b.a = -b.a;
    b.quiques++;
    ctx.avisar({ tipo: 'quicou', s: b.s, d: b.d, h: 1.5 });
  }

  function mover(dt, ativos, tempo, podeAcertar, barreiras) {
    for (let i = bumerangues.length - 1; i >= 0; i--) {
      const b = bumerangues[i], idade = tempo - b.nasceu;
      voar(b, dt);
      const atingido = ativos.find((k) => (k.id === b.dono ? idade > SAINDO_DO_DONO : podeAcertar(k)) && !k.cambalhota && ctx.toca(b, k, 2.5, 2.1, 1.7));
      const barreira = !atingido && barreiras.noCaminho(b);
      // Em quem jogou ele só some, sem derrubar
      if (atingido && atingido.id !== b.dono && !imune(atingido) && !ctx.bloquear(atingido)) {
        derrubar(atingido, tempo, PULO, ctx);
        ctx.acertou(b.dono, atingido);
      }
      if (barreira) barreiras.tirar(barreira);
      if (atingido || barreira || idade > DURACAO || b.quiques > QUIQUES) {
        ctx.avisar({ tipo: 'estourou', com: 'bumerangue', n: b.n, dono: b.dono, bateu: !!(atingido || barreira), s: b.s, d: b.d, h: 1.5 });
        bumerangues.splice(i, 1);
      }
    }
  }

  // O rival joga para trás quando só tem gente atrás dele por perto
  function miraDoRival(k, karts) {
    const alguem = (de, ate) => karts.some((r) => { const f = P.distCurta(r.s, k.s); return r !== k && !r.fim && f > de && f < ate; });
    return !alguem(0, 50) && alguem(-40, 0) ? -1 : 1;
  }

  const limpar = () => { bumerangues.length = 0; };
  return { bumerangues, lancar, mover, miraDoRival, limpar };
}

// O bumerangue mais perto que vem por trás e está na direção do kart
export function vindoAtras(k, bumerangues) {
  let melhor = null, menor = Infinity;
  for (const b of bumerangues) {
    const atras = P.distCurta(k.s, b.s);
    if (b.dono === k.id || atras <= 0 || atras >= menor || Math.cos(b.a) < 0.3 || Math.abs(b.d - k.d) > 5) continue;
    melhor = b; menor = atras;
  }
  return melhor;
}
