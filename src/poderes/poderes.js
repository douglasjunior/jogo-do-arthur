import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { sons } from '../som/som.js';
import { TIPOS, SENTIDO_NORMAL, pesoDoPoder, mostrarIcone } from './icones.js';
import { DURACAO_TRANSFORMACAO, DURACAO_FESTA, progressoGigante, escalaGigante, imune, PULAO, criarTransformacoes } from './transformacoes.js';
import { criarSistemaCaixas } from './caixas.js';
import { criarSistemaTeias } from './teia.js';
import { criarSistemaMisseis } from './missil.js';
import { criarSistemaBumerangues } from './bumerangue.js';
import { criarSistemaFoguetes } from './foguete.js';
import { criarSistemaEscudos } from './escudo.js';
import { avisarPerigo } from './perigo.js';

const DURACAO_OURO = 7;
const TEMPO_NO_AR = 0.9, ALCANCE_ARREMESSO = 30; // teia e armadilha jogadas para frente

function toca(item, k, ds, dd, h) {
  const extra = escalaGigante(k) - 1;
  return k.h < h && Math.abs(P.distCurta(item.s, k.s)) < ds + 1.8 * extra && Math.abs(item.d - k.d) < dd + 1.3 * extra;
}
const limitarLado = P.naPista;
const tocaArmadilha = (item, k) => toca(item, k, 2.4, 2.3, 3.2);
const tocaBonus = (item, k) => toca(item, k, 2.7, 2.7, 3.4); // de propósito mais fácil de pegar

const tiposPara = (lugar) => TIPOS.filter((tipo) => pesoDoPoder(tipo, lugar) > 0);
export function sortear(lugar) {
  const tipos = tiposPara(lugar);
  let numero = Math.random() * tipos.reduce((soma, tipo) => soma + pesoDoPoder(tipo, lugar), 0);
  return tipos.find((tipo) => (numero -= pesoDoPoder(tipo, lugar)) < 0);
}

export function criarPoderes(cena, karts, emCorrida, soltar, botao, botaoContrario, darTurbo) {
  const grupo = new THREE.Group();
  cena.add(grupo);
  const q = P.novoQuadro(), ponto = new THREE.Vector3();
  let tempo = 0;

  function peca(pai, geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  }
  function posicao(s, d, h, destino) {
    P.quadro(s, q);
    destino.copy(q.p).addScaledVector(q.r, d);
    destino.y += h;
  }
  function colocar(item, h) {
    const g = item.malha;
    posicao(item.s, item.d, h, g.position);
    g.lookAt(ponto.copy(g.position).add(q.t));
  }

  const ctx = { grupo, q, soltar, peca, posicao, colocar, limitarLado, toca, bloquear: (k) => sistemaEscudos.bloquear(k, tempo),
    // Quem lançou comemora quando acerta outro kart
    acertou: (dono, k) => { if (dono !== k) dono.festa = DURACAO_FESTA; } };
  const sistemaCaixas = criarSistemaCaixas(ctx);
  const sistemaTeias = criarSistemaTeias(ctx);
  const sistemaMisseis = criarSistemaMisseis(ctx);
  const sistemaBumerangues = criarSistemaBumerangues(ctx);
  const sistemaTransf = criarTransformacoes(ctx);
  const sistemaFoguetes = criarSistemaFoguetes(ctx);
  const sistemaEscudos = criarSistemaEscudos(ctx);
  const { caixas, armadilhas } = sistemaCaixas;
  const { teias } = sistemaTeias;
  const { misseis } = sistemaMisseis;
  const { bumerangues } = sistemaBumerangues;
  ctx.bumerangues = bumerangues;

  const vulneravel = (k) => !k.fim && !(k.amassado > 0) && k.protegidoAte <= tempo;
  const podeAcertar = (k) => !k.fim && (imune(k) || vulneravel(k));
  function amassar(dono, k) {
    if (!dono.fim && dono.gigante > 0 && !imune(k) && vulneravel(k) && ctx.bloquear(k)) return;
    sistemaTransf.amassar(dono, k, vulneravel);
  }
  // O foguete joga para o alto quem estiver no caminho
  function atropelar(dono, k) {
    if (!dono.fim && dono.foguete > 0 && !imune(k) && !k.cambalhota && vulneravel(k) && !ctx.bloquear(k)) sistemaCaixas.virarDeCabeca(k, { dono, malha: k.m.grupo }, tempo, PULAO);
  }
  // A teia e a caixinha armadilha seguram o míssil e o bumerangue que passar por elas
  const barreiras = {
    noCaminho: (m) => [...teias, ...armadilhas].find((c) => c.h < 2 && Math.abs(P.distCurta(c.s, m.s)) < 2.4 && Math.abs(c.d - m.d) < 2.8),
    tirar(c) {
      const lista = teias.includes(c) ? teias : armadilhas;
      grupo.remove(c.malha);
      lista.splice(lista.indexOf(c), 1);
    },
  };
  // Para trás, cai logo atrás do kart; para frente, sai voando e cai na pista lá adiante
  function saidaDe(k, sentido) {
    const cos = Math.cos(k.a), sen = Math.sin(k.a), perto = sentido > 0 ? 3 : -4;
    const saida = { s: k.s + perto * cos, d: limitarLado(k.s, k.d + perto * sen), h: 0, noAr: 0, nasceu: tempo };
    if (sentido < 0) return saida;
    const v = Math.max(0, k.v) + ALCANCE_ARREMESSO / TEMPO_NO_AR;
    return { ...saida, h: 1, noAr: TEMPO_NO_AR, nasceu: tempo + TEMPO_NO_AR, vs: v * cos, vd: v * sen };
  }
  function moverArremessos(dt) {
    for (const c of [...teias, ...armadilhas]) {
      if (!(c.noAr > 0)) continue;
      c.noAr = Math.max(0, c.noAr - dt);
      c.s += c.vs * dt;
      c.d = limitarLado(c.s, c.d + c.vd * dt);
      const t = 1 - c.noAr / TEMPO_NO_AR;
      c.h = 1 - t + 13 * t * (1 - t);
      if (teias.includes(c)) {
        colocar(c, 0.09 + c.h);
        c.malha.rotateY(t * Math.PI * 2);
      }
      if (!c.noAr) soltar(c.malha.position, 0xfffcf4, 8, 9);
    }
  }
  function largarBarreira(k, sentido) {
    const m = sistemaMisseis.perseguindo(k) ?? sistemaBumerangues.vindoAtras(k), distancia = m ? P.distCurta(k.s, m.s) : Infinity;
    const lista = k.poder === 'teia' ? teias : armadilhas;
    if (k.poder === 'teia') sistemaTeias.largar(k, saidaDe(k, sentido));
    else sistemaCaixas.largarArmadilha(k, saidaDe(k, sentido), tempo);
    if (sentido > 0 && k.local) sons.arremesso();
    // Com o míssil ou o bumerangue já colado atrás, ela nasce em cima dele
    if (sentido < 0 && distancia > 0 && distancia < 7) Object.assign(lista.at(-1), { s: m.s, d: m.d });
  }
  const antesDeMover = (dt) => sistemaTransf.antesDeMover(karts(), dt, tempo);

  function limpar() {
    grupo.clear();
    sistemaCaixas.limpar();
    sistemaTeias.limpar();
    sistemaMisseis.limpar();
    sistemaBumerangues.limpar();
    sistemaTransf.limpar(karts());
    sistemaFoguetes.limpar(karts());
    sistemaEscudos.limpar(karts());
    tempo = 0;
    mostrarToque();
  }
  function preparar() {
    sistemaCaixas.preparar(tempo);
  }
  function dar(k, tipo) {
    if (!karts().includes(k) || k.fim || !TIPOS.includes(tipo)) return false;
    k.poder = tipo;
    k.usos = tipo === 'turbo3' ? 3 : 0;
    k.ouroAte = 0;
    k.sorteio = 0;
    k.usarEm = tempo + 0.8 + (1 - k.habilidade) * 3 + Math.random() * 1.5; // o esperto usa logo
    if (tipo === 'escudo') k.usarEm += 3 + Math.random() * 6; // o rival guarda um pouco, à espera de um míssil
    return true;
  }
  // O rival esperto se defende do míssil com o escudo ou soltando a teia ou a armadilha
  function defender(k) {
    if (!['escudo', 'teia', 'armadilha'].includes(k.poder)) return false;
    const m = sistemaMisseis.perseguindo(k);
    if (!m) return false;
    m.defesa ??= Math.random() < 0.75 * k.habilidade;
    return m.defesa && Math.abs(P.distCurta(k.s, m.s)) < 22;
  }
  // mira: 1 para frente, -1 para trás; sem mira, vai para o lado normal do poder
  function usar(k, mira = 0) {
    if (!emCorrida() || !karts().includes(k) || k.fim || !k.poder || k.sorteio || k.cambalhota > 0 || k.foguete > 0) return false;
    const sentido = mira || SENTIDO_NORMAL[k.poder];
    if (k.poder === 'gigante' || k.poder === 'cometa') {
      if (k.poder === 'gigante') k.inicioGigante = progressoGigante(k);
      k[k.poder] = DURACAO_TRANSFORMACAO;
      k.tonto = k.grudado = k.amassado = k.desamassa = 0;
    } else if (k.poder === 'foguete') {
      k.cometa = 0;
      sistemaTransf.atualizar(k, tempo); // devolve as cores antes de copiar a cabeça
      sistemaFoguetes.lancar(k, tempo);
    } else if (k.poder === 'missil') {
      const alvo = sistemaMisseis.alvoDe(k, karts(), sentido);
      if (!sistemaMisseis.podeLancar(k, alvo, tempo)) return false;
      sistemaMisseis.lancar(k, alvo, sentido, tempo);
    } else if (k.poder === 'teia' || k.poder === 'armadilha') {
      largarBarreira(k, sentido);
    } else if (k.poder === 'bumerangue') {
      sistemaBumerangues.lancar(k, sentido, tempo);
    } else if (k.poder === 'escudo') {
      sistemaEscudos.ligar(k, tempo);
    } else {
      const dourado = k.poder === 'turboOuro';
      if ((dourado && k.ouroAte && k.ouroAte <= tempo) || !darTurbo(k, dourado ? 0.9 : 1.8)) return false;
      if (dourado) {
        k.ouroAte ||= tempo + DURACAO_OURO;
        k.usarEm = tempo + 0.8;
        return true;
      }
      if (k.poder === 'turbo3' && --k.usos > 0) {
        k.usarEm = tempo + 1.5 + Math.random() * 1.5;
        return true;
      }
    }
    k.poder = '';
    return true;
  }
  function desviar(k, alvo) {
    if (imune(k)) return alvo;
    for (const c of [...teias, ...armadilhas]) {
      if (c.noAr > 0) continue;
      const ds = P.distCurta(c.s, k.s);
      if (ds <= 0 || ds > 22 || Math.abs(c.d - alvo) >= 3.2 || (c.dono === k && tempo - c.nasceu < 1.5)) continue;
      if (!c.desvios.has(k)) c.desvios.set(k, Math.random() < 0.15 + 0.8 * k.habilidade);
      if (c.desvios.get(k)) alvo = c.d + (k.d >= c.d ? 3.8 : -3.8);
    }
    return limitarLado(k.s, alvo);
  }
  function checarObstaculos(lista, ativos, encostou, acertar) {
    for (let i = lista.length - 1; i >= 0; i--) {
      const c = lista[i], idade = tempo - c.nasceu;
      const atingido = idade < 30 && c.h < 2 && ativos.find((k) => (k === c.dono ? idade >= 1.5 : podeAcertar(k)) && encostou(c, k));
      // O que é do próprio kart some quando ele passa, mas não faz nada com ele
      if (atingido === c.dono) soltar(c.malha.position, 0xfffcf4, 8, 9);
      else if (atingido && !imune(atingido) && !ctx.bloquear(atingido)) {
        acertar(atingido, c, tempo);
        ctx.acertou(c.dono, atingido);
      }
      if (atingido || idade >= 30) {
        grupo.remove(c.malha);
        lista.splice(i, 1);
      }
    }
  }

  const cargaOuro = (k) => k?.ouroAte ? Math.max(0, (k.ouroAte - tempo) / DURACAO_OURO) : 1;

  // O que mostrar no placar e no botão: durante o sorteio, os poderes passam girando
  function poderNaTela(k) {
    if (k.fim) return '';
    if (!k.sorteio) return k.poder;
    const quadros = tiposPara(k.lugar);
    return quadros[Math.floor((0.8 + tempo - k.sorteio) / 0.1) % quadros.length];
  }
  function atualizarPlacar(k, dt) {
    if (!k.local) return;
    const tipo = poderNaTela(k);
    mostrarIcone(k.iconePoder, tipo, k.sorteio ? 3 : k.usos, cargaOuro(k));
    avisarPerigo(k, karts(), misseis, sistemaBumerangues.vindoAtras(k), dt);
  }
  // O poder perdido voa para longe do kart e cai do placar
  function mostrarPerda(k) {
    k.perdeuPoder = false;
    posicao(k.s, k.d, 2.4, ponto);
    soltar(ponto, 0xb07cff, 8, 13);
    soltar(ponto, 0xffd23f, 5, 10);
    if (!k.local) return;
    sons.perderPoder();
    const caindo = k.iconePoder.cloneNode(true);
    caindo.classList.add('perdido');
    caindo.style.left = `${k.iconePoder.offsetLeft}px`;
    caindo.style.top = `${k.iconePoder.offsetTop}px`;
    caindo.onanimationend = () => caindo.remove();
    k.placar.append(caindo);
  }
  function mostrarToque(k, ativo) {
    const tipo = ativo && k?.piloto === 'aqui' ? poderNaTela(k) : '';
    botao.hidden = !tipo;
    mostrarIcone(botao, tipo, k?.sorteio ? 3 : k?.usos, cargaOuro(k), true);
    // Ao lado, um botão menor lança para o lado contrário do normal
    const normal = tipo && !k.sorteio && SENTIDO_NORMAL[tipo];
    botaoContrario.hidden = !normal;
    botao.classList.toggle('dividido', !!normal);
    if (!normal) return;
    botaoContrario.dataset.acao = normal > 0 ? 'tras' : 'frente';
    botaoContrario.setAttribute('aria-label', normal > 0 ? 'Lançar para trás' : 'Lançar para frente');
  }
  function passo(dt, emMovimento) {
    tempo += dt;
    sistemaCaixas.animarCaixas(tempo);
    if (!emMovimento) return;
    const ativos = karts().filter((k) => !k.fim);
    moverArremessos(dt);
    sistemaMisseis.mover(dt, ativos, tempo, podeAcertar, barreiras);
    sistemaBumerangues.mover(dt, ativos, tempo, podeAcertar, barreiras);
    sistemaMisseis.baterNoAr();
    checarObstaculos(teias, ativos, (c, k) => toca(c, k, 2, 2.15, 0.6), sistemaTeias.prender);
    checarObstaculos(armadilhas, ativos, tocaArmadilha, sistemaCaixas.virarDeCabeca);
    for (const k of ativos) {
      if (k.poder === 'turboOuro' && k.ouroAte && k.ouroAte <= tempo) k.poder = '';
      if (k.sorteio && k.sorteio <= tempo) dar(k, sortear(k.lugar));
      if (k.piloto === 'aqui') {
        if (k.apertouPoder) usar(k, k.mira);
      } else if (k.piloto === 'robo' && (k.usarEm <= tempo || defender(k))) {
        usar(k, k.poder === 'bumerangue' ? sistemaBumerangues.miraDoRival(k, ativos) : 0);
      }
      for (const c of caixas)
        if (c.some <= tempo && tocaBonus(c, k)) sistemaCaixas.pegar(k, c, tempo);
    }
    for (const k of karts()) {
      // Quem é atingido para de comemorar
      k.festa = k.tonto > 0 || k.grudado > 0 || k.cambalhota > 0 || k.amassado > 0 ? 0 : Math.max(0, k.festa - dt);
      sistemaTransf.atualizar(k, tempo);
      sistemaFoguetes.atualizar(k, tempo);
      sistemaEscudos.atualizar(k, tempo);
      const restante = k.protegidoAte - tempo;
      k.m.grupo.visible = !(k.foguete > 0) && (k.fim || restante <= 0 || restante > 2 || restante % 0.28 > 0.035);
      sistemaTeias.atualizarFios(k);
      if (k.perdeuPoder) mostrarPerda(k); // antes de o placar apagar o ícone
      atualizarPlacar(k, dt);
    }
  }

  return { caixas, misseis, bumerangues, teias, armadilhas, amassar, atropelar, dar, usar, limpar, preparar, antesDeMover, desviar, mostrarToque, passo };
}
