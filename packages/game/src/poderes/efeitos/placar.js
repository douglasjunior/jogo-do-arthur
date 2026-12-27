import { sons } from '../../som/som.js';
import { SENTIDO_NORMAL } from '../tipos.js';
import { DURACAO_OURO, tiposPara } from '../poderes.js';
import { vindoAtras } from '../bumerangue.js';
import { mostrarIcone } from './icones.js';
import { avisarPerigo } from './perigo.js';

export function criarPlacar(ctx, botao, botaoContrario) {
  const pulsos = new Map(), caindo = new Set();

  const cargaOuro = (k, tempo) => k?.ouroAte ? Math.max(0, (k.ouroAte - tempo) / DURACAO_OURO) : 1;

  // O que mostrar no placar e no botão: durante o sorteio, os poderes passam girando
  function poderNaTela(k, tempo) {
    if (k.fim) return '';
    if (!k.sorteio) return k.poder;
    const quadros = tiposPara(k.lugar);
    return quadros[Math.floor(Math.max(0, 0.8 + tempo - k.sorteio) / 0.1) % quadros.length];
  }
  function atualizarPlacar(k, karts, estado, dt) {
    if (!k.local) return;
    const { tempo, misseis, bumerangues } = estado;
    const tipo = poderNaTela(k, tempo);
    mostrarIcone(k.iconePoder, tipo, k.sorteio ? 3 : k.usos, cargaOuro(k, tempo));
    pulsos.set(k, avisarPerigo(k, karts, misseis, vindoAtras(k, bumerangues), dt, pulsos.get(k) ?? 1));
  }
  // O poder perdido voa para longe do kart e cai do placar
  function mostrarPerda(k) {
    ctx.posicao(k.s, k.d, 2.4, ctx.ponto);
    ctx.soltar(ctx.ponto, 0xb07cff, 8, 13);
    ctx.soltar(ctx.ponto, 0xffd23f, 5, 10);
    if (!k.local) return;
    sons.perderPoder();
    const icone = k.iconePoder.cloneNode(true);
    caindo.add(icone);
    icone.classList.add('perdido');
    icone.style.left = `${k.iconePoder.offsetLeft}px`;
    icone.style.top = `${k.iconePoder.offsetTop}px`;
    icone.onanimationend = () => { icone.remove(); caindo.delete(icone); };
    k.placar.append(icone);
  }
  function mostrarToque(k, ativo, tempo) {
    const tipo = ativo && k?.piloto === 'aqui' ? poderNaTela(k, tempo) : '';
    botao.hidden = !tipo;
    mostrarIcone(botao, tipo, k?.sorteio ? 3 : k?.usos, cargaOuro(k, tempo), true);
    // Ao lado, um botão menor lança para o lado contrário do normal
    const normal = tipo && !k.sorteio && SENTIDO_NORMAL[tipo];
    botaoContrario.hidden = !normal;
    botao.classList.toggle('dividido', !!normal);
    if (!normal) return;
    botaoContrario.dataset.acao = normal > 0 ? 'tras' : 'frente';
    botaoContrario.setAttribute('aria-label', normal > 0 ? 'Lançar para trás' : 'Lançar para frente');
  }
  function limpar(fimDaCorrida) {
    if (!fimDaCorrida) return;
    pulsos.clear();
    for (const icone of caindo) icone.remove();
    caindo.clear();
    mostrarToque();
  }

  return { atualizarPlacar, mostrarPerda, mostrarToque, apagar: (k) => pulsos.delete(k), limpar };
}
