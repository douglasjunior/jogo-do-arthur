import * as THREE from 'three';
import * as P from '../../mundo/pista.js';
import { sons } from '../../som/som.js';
import { TEMPO_NO_AR } from '../poderes.js';
import { criarCaixas } from './caixas.js';
import { criarTeia, criarFios } from './teia.js';
import { criarMissil, moverMissil } from './missil.js';
import { criarBumerangue, moverBumerangue } from './bumerangue.js';
import { criarBrilhos } from './transformacoes.js';
import { criarFoguetes } from './foguete.js';
import { criarBolhas } from './escudo.js';
import { criarPlacar } from './placar.js';

export function criarEfeitos(cena, karts, poderes, soltar, botao, botaoContrario) {
  const grupo = new THREE.Group(), ponto = new THREE.Vector3(), mira = new THREE.Vector3(), q = P.novoQuadro();
  cena.add(grupo);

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
  function colocar(malha, item, h) {
    posicao(item.s, item.d, h, malha.position);
    malha.lookAt(mira.copy(malha.position).add(q.t));
  }

  const ctx = { grupo, peca, posicao, colocar, soltar, ponto };
  const caixas = criarCaixas(ctx), fios = criarFios(ctx), brilhos = criarBrilhos(ctx);
  const foguetes = criarFoguetes(ctx), bolhas = criarBolhas(ctx);
  const placar = criarPlacar(ctx, botao, botaoContrario);
  const itens = new Map(), misseisOuvidos = new Set(), perdas = new Set(), finsDeVoo = new Map();
  const rastros = new Map();
  let desenhados = [], ultimoTempo = 0;

  const kart = (id) => karts().find((k) => k.id === id);
  const local = (id) => kart(id)?.local;
  const perto = (s) => karts().some((k) => k.local && !k.fim && Math.abs(P.distCurta(k.s, s)) < 60);
  const corDe = (dono) => kart(dono)?.heroi.cores.farol ?? 0xffe878;

  function obter(item, com) {
    const anterior = itens.get(item.n);
    if (anterior && anterior.com === com && anterior.dono === item.dono) return anterior;
    if (anterior) apagar(item.n);

    let efeito;
    if (com === 'missil') efeito = criarMissil(ctx, corDe(item.dono));
    else if (com === 'bumerangue') efeito = criarBumerangue(ctx, corDe(item.dono));
    else efeito = { malha: com === 'teia' ? criarTeia() : caixas.criarCaixa(true) };
    efeito.dono = item.dono;
    efeito.com = com;
    grupo.add(efeito.malha);
    itens.set(item.n, efeito);
    return efeito;
  }

  function apagar(n) {
    const efeito = itens.get(n);
    if (efeito) grupo.remove(efeito.malha);
    itens.delete(n);
    misseisOuvidos.delete(n);
    rastros.delete(n);
  }

  function moverTeia(malha, item) {
    colocar(malha, item, 0.09 + item.h);
    if (item.noAr !== undefined) malha.rotateY((1 - item.noAr / TEMPO_NO_AR) * Math.PI * 2);
  }

  function desenharProjetil(efeito, item, com, tempo, soltaRastro) {
    if (com === 'missil') moverMissil(ctx, efeito, item, tempo);
    else moverBumerangue(ctx, efeito, item, tempo);
    const acabouDeSair = com === 'missil' ? item.vida === 10 : item.nasceu === tempo;
    if (!soltaRastro || acabouDeSair || rastros.get(item.n) > tempo) return;

    const cor = corDe(efeito.dono);
    if (com === 'missil') {
      rastros.set(item.n, tempo + 0.03);
      soltar(ponto.copy(efeito.malha.position).addScaledVector(q.t, -1.1 * item.rumo), cor, 2, 3, 0.34);
    } else {
      rastros.set(item.n, tempo + 0.05);
      soltar(efeito.malha.position, cor, 1, 2, 0.3);
    }
  }

  function desenharCaixas(estado, tempo) {
    caixas.prontas.forEach((malha, i) => {
      const c = estado.caixas[i];
      if (!c) { grupo.remove(malha); return; }
      if (!malha.parent) grupo.add(malha);
      malha.visible = c.some <= tempo;
      caixas.animar(c, malha, tempo);
    });
  }

  function lancar(e) {
    if (e.com === 'missil') {
      if (local(e.dono) || local(e.alvo)) {
        misseisOuvidos.add(e.n);
        sons.lancarMissil();
      }
    } else if (local(e.dono)) {
      if (e.com === 'bumerangue') sons.bumerangue();
      else sons.arremesso();
    }
  }

  function posicaoBarreira(e) {
    posicao(e.s, e.d, (e.com === 'armadilha' ? 2 : 0.09) + e.h, ponto);
    return ponto;
  }

  function estourar(e) {
    const p = ponto, ouviu = misseisOuvidos.has(e.n) || local(e.dono);
    posicao(e.s, e.d, e.h, p);
    if (e.barreira !== undefined) {
      soltar(p, 0xfffcf4, 22, 22);
      soltar(p, 0xff7a2b, 18, 28);
      if (ouviu || local(e.barreira)) sons.explosao();
      return;
    }

    const cor = corDe(e.dono);
    if (e.ar && (e.outro >= 0 || e.donoDoBumerangue >= 0)) {
      if (ouviu || misseisOuvidos.has(e.outro) || local(e.donoDoBumerangue)) sons.explosao();
    }
    if (e.com === 'missil' || e.ar) {
      soltar(p, cor, 16, 24);
      soltar(p, 0xffba62, 14, 20);
      if (!e.ar && (ouviu || local(e.quem))) sons.explosao();
    } else {
      soltar(p, cor, 14, 18);
      soltar(p, 0xfffcf4, 8, 14);
      if (e.bateu && perto(e.s)) sons.armadilha();
    }
  }

  function mostrar(e) {
    const k = kart(e.quem);
    switch (e.tipo) {
      case 'lancou':
        lancar(e);
        break;
      case 'mirou':
        if (k?.local) misseisOuvidos.add(e.n);
        break;
      case 'quicou':
        posicao(e.s, e.d, e.h, ponto);
        soltar(ponto, 0xfffcf4, 7, 12, 0.35);
        if (perto(e.s)) sons.quique();
        break;
      case 'estourou':
        estourar(e);
        break;
      case 'caiu':
      case 'recolheu':
        soltar(posicaoBarreira(e), 0xfffcf4, 8, 9);
        break;
      case 'pegou':
        caixas.pegar(k, e, poderes().tempo);
        break;
      case 'acertou':
        if (e.com === 'teia') {
          if (k?.local || local(e.dono)) sons.teia();
          soltar(posicaoBarreira(e), 0xfffcf4, 10, 8);
        } else {
          if (k?.local || local(e.dono)) sons.armadilha();
          caixas.faiscas(e.com === 'foguete' ? k.m.grupo.position : posicaoBarreira(e));
        }
        break;
      case 'bloqueou':
        bolhas.estourar(k, e);
        break;
      case 'ativou':
        if (e.com === 'foguete') {
          // A cabeça usa os materiais do kart quando é copiada.
          brilhos.restaurarCometa(k);
          foguetes.estourar(e);
          if (k?.local) sons.foguete();
        } else if (k?.local) sons[e.com]();
        break;
      case 'terminou':
        if (e.com === 'foguete') finsDeVoo.set(e.quem, e);
        else if (k?.local || local(e.dono)) sons.desamassar();
        break;
      case 'perdeu':
        perdas.add(e.quem);
        break;
    }
  }

  function desenhar(estado, dt = 0, emMovimento = true) {
    const { tempo, misseis, bumerangues, teias, armadilhas } = estado;
    ultimoTempo = tempo;
    desenharCaixas(estado, tempo);

    // O estado também basta para montar a cena sem os acontecimentos do quadro.
    const presentes = new Set();
    for (const [com, lista] of [['teia', teias], ['armadilha', armadilhas], ['missil', misseis], ['bumerangue', bumerangues]]) {
      for (const item of lista) {
        presentes.add(item.n);
        const efeito = obter(item, com);
        if (com === 'teia') moverTeia(efeito.malha, item);
        else if (com === 'armadilha') caixas.animar(item, efeito.malha, tempo);
        else desenharProjetil(efeito, item, com, tempo, emMovimento && dt > 0);
        if (com === 'missil' && (local(item.dono) || local(item.alvo))) misseisOuvidos.add(item.n);
      }
    }
    for (const n of itens.keys()) if (!presentes.has(n)) apagar(n);
    for (const n of misseisOuvidos) if (!presentes.has(n)) misseisOuvidos.delete(n);
    for (const n of rastros.keys()) if (!presentes.has(n)) rastros.delete(n);

    if (!emMovimento) return;
    const corredores = karts();
    for (const k of desenhados) {
      if (corredores.includes(k)) continue;
      brilhos.restaurarCometa(k);
      foguetes.apagar(k);
      bolhas.apagar(k);
      fios.apagar(k);
      placar.apagar(k);
      k.m.grupo.visible = true;
      k.m.grupo.scale.setScalar(1);
    }
    desenhados = [...corredores];
    for (const k of corredores) {
      brilhos.atualizar(k, tempo, dt > 0);
      foguetes.atualizar(k, tempo, finsDeVoo.get(k.id), dt > 0);
      bolhas.atualizar(k, tempo);
      const restante = k.protegidoAte - tempo;
      k.m.grupo.visible = !(k.foguete > 0) && (k.fim || restante <= 0 || restante > 2 || restante % 0.28 > 0.035);
      fios.atualizarFios(k);
      if (dt > 0 && perdas.has(k.id)) placar.mostrarPerda(k);
      placar.atualizarPlacar(k, corredores, estado, dt);
    }
    perdas.clear();
    finsDeVoo.clear();
  }

  function limpar(fimDaCorrida = false) {
    brilhos.limpar(fimDaCorrida);
    foguetes.limpar(fimDaCorrida);
    bolhas.limpar();
    fios.limpar();
    for (const k of new Set([...desenhados, ...karts()])) {
      k.m.grupo.visible = true;
      k.m.grupo.scale.setScalar(1);
    }
    grupo.clear();
    itens.clear();
    perdas.clear();
    finsDeVoo.clear();
    desenhados = [];
    // A remontagem da mesma corrida conserva a cadência dos efeitos.
    if (fimDaCorrida) {
      ultimoTempo = 0;
      misseisOuvidos.clear();
      rastros.clear();
    }
    placar.limpar(fimDaCorrida);
  }

  function repor(estado, emMovimento) {
    // Os prazos dos rastros pertencem ao trecho atual da corrida.
    if (estado.tempo < ultimoTempo || !emMovimento) limpar(true);
    desenhar(estado, 0);
  }

  const mostrarToque = (k, ativo) => placar.mostrarToque(k, ativo, poderes().tempo);
  return { mostrar, desenhar, mostrarToque, limpar, repor };
}
