import * as THREE from 'three';
import { PERSONAGENS } from '../herois.js';
import * as P from '../mundo/pista.js';
import { criarKart } from '../kart/kart.js';
import * as C from '../controles.js';
import * as S from '../som/som.js';
import { $, CORREDORES, JOGADORES } from '../util.js';
import { cena } from '../mundo/cena.js';
import { soltar, limparParticulasPoder } from '../mundo/particulas.js';
import { criarEtiqueta, tirarEtiqueta } from '../tela/etiqueta.js';
import { criarMapa } from '../tela/mapa.js';
import { abrirPodio, fecharPodio } from '../tela/podio.js';
import { abrirResultado, fecharResultado } from '../tela/resultado.js';
import { corrida } from './estado.js';
import { moverKart } from './direcao.js';
import { encontroes } from './batidas.js';
import { sortearPilotos } from './rivais.js';
import { prepararLargada, passoDaLargada } from './largada.js';
import { arrumarTela } from './camera.js';

const TEMPO_DA_LISTA = 12; // segundos com a lista na tela, se ninguém apertar nada
const posConfete = new THREE.Vector3();

export function novoKart(heroi, id, { pessoa, local, piloto }) {
  const m = criarKart(heroi);
  cena.add(m.grupo);
  // O piloto indica quem comanda o kart: 'aqui', 'robo' ou 'rede'.
  return { heroi, m, id, pessoa, local, piloto, s: -6 - id * 4, d: ((id % 3) - 1) * P.MEIA_ESTRADA * 0.52, a: 0, giro: 0, v: 0, h: 0, turbo: 0, tonto: 0, lugar: id + 1, fim: 0, tempo: 0, volta: 1, fase: id * 1.7,
    poder: '', sorteio: 0, usarEm: Infinity, usos: 0, ouroAte: 0, grudado: 0, cambalhota: 0, protegidoAte: 0,
    gigante: 0, amassado: 0, desamassa: 0, cometa: 0, foguete: 0, escudo: 0, festa: 0, empurrao: 0, batidas: new Map() };
}

export function limpar() {
  fecharPodio();
  fecharResultado();
  corrida.poderes.limpar();
  corrida.efeitos.limpar(true);
  limparParticulasPoder();
  corrida.karts.forEach((k) => { cena.remove(k.m.grupo); tirarEtiqueta(k); });
  corrida.karts = []; corrida.locais = []; corrida.pessoas = [];
}

// Embaralha sem mexer na lista original
function embaralhar(lista) {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function largar() {
  if (corrida.temNovidade) return location.reload();
  S.iniciarSom();
  C.soltarTudo();
  corrida.vitrines.forEach((v) => cena.remove(v.grupo));
  corrida.vitrines = [];
  limpar();
  // Os rivais largam na frente para dar a graça de ultrapassar
  // A cada corrida, sorteia os rivais entre os personagens que ninguém escolheu, até completar a pista
  const pilotos = corrida.escolhidos.slice(0, JOGADORES).map((n) => PERSONAGENS[n]);
  const rivais = embaralhar(PERSONAGENS.filter((r) => !pilotos.includes(r))).slice(0, CORREDORES - JOGADORES);
  $('placares').replaceChildren();
  rivais.forEach((r, i) => corrida.karts.push(novoKart(r, i, { pessoa: false, local: false, piloto: 'robo' })));
  for (let j = 0; j < JOGADORES; j++) {
    const k = novoKart(pilotos[j], rivais.length + j, { pessoa: true, local: true, piloto: 'aqui' });
    k.indice = j;
    k.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 700);
    if (JOGADORES > 1) criarEtiqueta(k);
    k.olhar = null;
    k.placar = document.createElement('div');
    k.placar.className = 'placar';
    k.placar.innerHTML = '<div class="lugar"></div><div class="info">' + (JOGADORES > 1 ? `<span class="j">Jogador ${j + 1}</span>` : '') + '<span class="v"></span></div><div class="poder" role="img" aria-label="Sem poder"></div><div class="perigo" role="img" hidden></div>';
    [, , k.iconePoder, k.perigo] = k.placar.children;
    $('placares').append(k.placar);
    corrida.karts.push(k); corrida.locais.push(k);
  }
  corrida.pessoas = corrida.karts.filter((k) => k.pessoa);
  // Em dupla, um mapa só para os dois, no meio da tela
  corrida.mapa = criarMapa(JOGADORES > 1 ? $('placares') : corrida.locais[0].placar, corrida.karts, corrida.locais);
  sortearPilotos(corrida.karts);
  corrida.poderes.preparar();
  corrida.efeitos.desenhar(corrida.poderes, 0, false);
  corrida.classificacao = null;
  corrida.chegaram = 0; corrida.relogio = 0; corrida.estado = 'contagem';
  prepararLargada();
  $('menu').hidden = $('fim').hidden = $('pausa').hidden = true;
  document.body.classList.remove('no-menu');
  document.body.classList.add('correndo');
  arrumarTela();
}

export function pausar(forcar) {
  if (corrida.estado === 'pausa' && !forcar) { corrida.estado = corrida.antes; $('pausa').hidden = true; C.soltarTudo(); }
  else if (corrida.estado === 'corrida' || corrida.estado === 'contagem') { corrida.antes = corrida.estado; corrida.estado = 'pausa'; $('pausa').hidden = false; }
  corrida.efeitos.mostrarToque(corrida.locais[0], corrida.estado === 'corrida');
}

export function terminou(k) {
  if (k.local) S.sons[k.fim <= 3 ? 'fim' : 'fimTriste']();
  if (corrida.pessoas.some((k) => !k.fim)) return;
  corrida.estado = 'fim';
  corrida.esperaPodio = 1.8;
}

// Primeiro a lista com os tempos, depois o troféu e o pódio
function depoisDaChegada() {
  if (!corrida.classificacao) {
    corrida.classificacao = [...corrida.karts].sort((a, b) => a.lugar - b.lugar);
    corrida.esperaPodio = TEMPO_DA_LISTA;
    abrirResultado(corrida.classificacao, corrida.relogio - corrida.verdeEm);
    return;
  }
  fecharResultado();
  corrida.estado = 'podio';
  document.body.classList.remove('correndo');
  abrirPodio(corrida.classificacao, corrida.locais.map((k) => k.fim));
}
export const verPodio = () => { corrida.esperaPodio = 0; };

export function passo(dt) {
  if (corrida.estado === 'pausa') return;
  corrida.relogio += dt;
  if (['contagem', 'corrida'].includes(corrida.estado) && passoDaLargada(dt)) { corrida.estado = 'corrida'; corrida.verdeEm = corrida.relogio; }
  if (corrida.estado === 'corrida' || corrida.estado === 'fim') {
    corrida.poderes.antesDeMover(dt);
    corrida.karts.forEach((k) => moverKart(k, dt, terminou));
    encontroes(dt);
    [...corrida.karts].sort((a, b) => (a.fim || 99) - (b.fim || 99) || b.s - a.s).forEach((k, i) => { k.lugar = i + 1; });
    if (corrida.estado === 'fim' && Math.random() < 0.3)
      corrida.locais.filter((k) => k.fim <= 3).forEach((k) => {
        posConfete.copy(k.m.grupo.position); posConfete.y += 7;
        soltar(posConfete, [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322][Math.floor(Math.random() * 4)], 5, 14, 1.6);
      });
  }
  if (corrida.estado === 'fim' && (corrida.esperaPodio -= dt) <= 0) depoisDaChegada();
  if (corrida.estado !== 'menu' && corrida.estado !== 'podio') {
    const emMovimento = corrida.estado === 'corrida' || corrida.estado === 'fim';
    corrida.poderes.passo(dt, emMovimento);
    corrida.efeitos.desenhar(corrida.poderes, dt, emMovimento);
    corrida.efeitos.mostrarToque(corrida.locais[0], corrida.estado === 'corrida');
  }
}
