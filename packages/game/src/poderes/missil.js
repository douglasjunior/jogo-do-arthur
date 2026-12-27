import * as P from '../mundo/pista.js';
import { imune, derrubar, PULAO } from './transformacoes.js';

const VELOCIDADE_MISSIL = 70;
const FARO = 55; // de quão perto ele percebe um kart e começa a perseguir

export function criarSistemaMisseis(ctx) {
  const misseis = [];
  let ultimoMissilContraPessoa = -Infinity;

  // Na contramão, a frente do kart aponta para trás na pista
  const rumoDe = (k, sentido) => (Math.cos(k.a) < 0 ? -sentido : sentido);

  // Quem está mais perto no caminho do míssil (ou do kart que vai lançar)
  function maisPerto(de, rumo, karts, alcance = Infinity) {
    let melhor = null, menor = alcance;
    for (const k of karts) {
      const falta = P.distCurta(k.s, de.s) * rumo;
      if (k === de || k.id === de.dono || k.fim || falta <= 0 || falta >= menor) continue;
      melhor = k; menor = falta;
    }
    return melhor;
  }
  // Míssil ou bumerangue de outro kart vindo na direção contrária, o mais perto primeiro
  function vindoContra(de, dono, rumo, alcance) {
    let melhor = null, menor = alcance;
    const olhar = (x, rumoDele) => {
      const falta = P.distCurta(x.s, de.s) * rumo;
      if (x.dono === dono || rumoDele * rumo >= 0 || falta <= 0 || falta >= menor) return;
      melhor = x; menor = falta;
    };
    for (const x of misseis) olhar(x, x.rumo);
    for (const x of ctx.bumerangues) olhar(x, Math.cos(x.a));
    return melhor;
  }
  const alvoDe = (k, karts, sentido) => maisPerto(k, rumoDe(k, sentido), karts);

  function podeLancar(k, alvo, tempo) {
    return !(!k.pessoa && alvo?.pessoa && tempo - ultimoMissilContraPessoa < 15);
  }

  // sentido: 1 para frente, -1 para trás. O míssil sai reto e só persegue quando chega perto de alguém
  function lancar(k, proximo, sentido, tempo) {
    const rumo = rumoDe(k, sentido), contraPessoa = !!proximo?.pessoa, alvo = proximo?.id ?? -1;
    // Com alguém ou algum poder colado no kart, o míssil sai mais perto para não nascer depois dele
    const contra = vindoContra(k, k.id, rumo, 4.2);
    if (contra) proximo = contra;
    const saida = proximo ? Math.max(0, Math.min(3.2, P.distCurta(proximo.s, k.s) * rumo - 1)) : 3.2;
    const m = { n: ctx.novoNumero(), dono: k.id, alvo: -1, rumo, s: k.s + saida * rumo, d: k.d, vida: 10 };
    misseis.push(m);
    if (!k.pessoa && contraPessoa) ultimoMissilContraPessoa = tempo;
    ctx.avisar({ tipo: 'lancou', com: 'missil', dono: k.id, alvo, n: m.n });
  }

  // Parado pela teia ou pela caixinha armadilha, o míssil explode ali mesmo
  // e pega quem estiver do lado, menos quem largou a barreira
  function explodirNaBarreira(m, barreira, ativos, tempo, podeAcertar) {
    for (const k of ativos)
      if (k.id !== barreira.dono && podeAcertar(k) && !imune(k) && !k.cambalhota && ctx.toca(m, k, 5.5, 5.5, 3) && !ctx.bloquear(k)) {
        derrubar(k, tempo, PULAO, ctx);
        ctx.acertou(m.dono, k);
      }
    ctx.avisar({ tipo: 'estourou', com: 'missil', n: m.n, dono: m.dono, barreira: barreira.dono, s: m.s, d: m.d, h: 1 });
  }

  function mover(dt, ativos, tempo, podeAcertar, barreiras) {
    for (let i = misseis.length - 1; i >= 0; i--) {
      const m = misseis[i];
      let alvo = ctx.kart(m.alvo);
      if (alvo?.fim) alvo = null;
      m.s += VELOCIDADE_MISSIL * m.rumo * dt;
      m.vida -= dt;
      alvo ??= maisPerto(m, m.rumo, ativos.filter((k) => podeAcertar(k) && !k.cambalhota), FARO);
      if (alvo) {
        if (m.alvo !== alvo.id) ctx.avisar({ tipo: 'mirou', n: m.n, quem: alvo.id });
        const passou = P.distCurta(m.s, alvo.s) * m.rumo;
        if (passou >= 2.3 && passou < 10) alvo = null;
      }
      m.alvo = alvo?.id ?? -1;
      // O míssil lançado para trás também defende: vai de encontro ao que vier antes do alvo
      const contra = m.rumo < 0 && vindoContra(m, m.dono, m.rumo, alvo ? Math.abs(P.distCurta(alvo.s, m.s)) : FARO);
      const mira = contra || alvo;
      // Para trás, os dois se aproximam bem mais rápido: ele precisa virar mais depressa
      if (mira) m.d += (mira.d - m.d) * (1 - Math.exp((m.rumo < 0 ? -20 : -8) * dt));
      const atingido = ativos.find((k) => k.id !== m.dono && podeAcertar(k) && !k.cambalhota && ctx.toca(m, k, 2.3, 1.65, 1.5));
      const barreira = !atingido && barreiras.noCaminho(m);
      if (atingido || barreira || m.vida <= 0) {
        if (atingido && !imune(atingido) && !ctx.bloquear(atingido)) {
          derrubar(atingido, tempo, PULAO, ctx);
          ctx.acertou(m.dono, atingido);
        }
        if (barreira) {
          explodirNaBarreira(m, barreira, ativos, tempo, podeAcertar);
          barreiras.tirar(barreira);
        }
        ctx.avisar({ tipo: 'estourou', com: 'missil', n: m.n, dono: m.dono, quem: atingido?.id ?? -1, s: m.s, d: m.d, h: 1 });
        misseis.splice(i, 1);
      }
    }
  }

  // Mísseis de karts diferentes, ou um míssil e um bumerangue, explodem quando se encontram
  function baterNoAr() {
    const encostou = (a, b) => a.dono !== b.dono && Math.abs(P.distCurta(a.s, b.s)) < 2.6 && Math.abs(a.d - b.d) < 2.4;
    const estourar = (x, lista, com, outro, donoDoBumerangue) => {
      ctx.avisar({ tipo: 'estourou', com, n: x.n, dono: x.dono, s: x.s, d: x.d, h: com === 'missil' ? 1 : 1.5,
        ar: true, outro, donoDoBumerangue });
      lista.splice(lista.indexOf(x), 1);
    };
    for (const m of [...misseis]) {
      if (!misseis.includes(m)) continue;
      const outro = misseis.find((x) => encostou(m, x)), b = outro ? null : ctx.bumerangues.find((x) => encostou(m, x));
      if (!outro && !b) continue;
      estourar(m, misseis, 'missil', outro?.n ?? -1, b?.dono ?? -1);
      estourar(outro ?? b, outro ? misseis : ctx.bumerangues, outro ? 'missil' : 'bumerangue', -1, -1);
    }
  }

  // O míssil mais perto entre os que vêm de trás perseguindo este kart
  function perseguindo(k) {
    const longe = (m) => Math.abs(P.distCurta(k.s, m.s));
    return misseis.filter((m) => m.alvo === k.id && m.rumo > 0).sort((a, b) => longe(a) - longe(b))[0];
  }

  function limpar() {
    misseis.length = 0;
    ultimoMissilContraPessoa = -Infinity;
  }

  return { misseis, alvoDe, podeLancar, lancar, mover, baterNoAr, perseguindo, limpar,
    get ultimoMissilContraPessoa() { return ultimoMissilContraPessoa; },
    set ultimoMissilContraPessoa(valor) { ultimoMissilContraPessoa = valor; } };
}
