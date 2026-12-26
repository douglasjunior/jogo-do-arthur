import * as THREE from 'three';
import { sons } from '../som/som.js';

export const DURACAO_FOGUETE = 6.5;
export const LARGURA_FOGUETE = 2.1, TAMANHO_FOGUETE = 1.6; // quanto ele cresce para os lados e no comprimento
const TRANSFORMA = 0.55; // segundos girando e crescendo até virar foguete
const CORES_ESTOURO = [0xfffaf0, 0xffd23f, 0xff6a2b, 0x4cc3ff];

const perfil = [[0, -1.9], [0.5, -1.9], [0.78, -1.5], [1, -0.5], [1, 0.4], [0.86, 1.3]].map(([x, y]) => new THREE.Vector2(x, y));
const casco = new THREE.LatheGeometry(perfil, 32).rotateX(Math.PI / 2);
const bico = new THREE.LatheGeometry([[0.87, 1.28], [0.62, 2.1], [0.28, 2.7], [0, 2.95]].map(([x, y]) => new THREE.Vector2(x, y)), 32).rotateX(Math.PI / 2);
const cinta = new THREE.TorusGeometry(1.0, 0.09, 10, 36), tubo = new THREE.CylinderGeometry(0.5, 0.72, 0.5, 28).rotateX(Math.PI / 2);
const cabine = new THREE.TorusGeometry(0.62, 0.14, 12, 30).rotateX(Math.PI / 2);
const asa = new THREE.ExtrudeGeometry(new THREE.Shape([[0.7, -0.4], [1.75, -1.7], [1.75, -2.3], [0.6, -1.6]].map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.07).rotateX(Math.PI / 2);
const chamaGeo = new THREE.ConeGeometry(0.55, 1, 20).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
const branco = new THREE.MeshLambertMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }), cinza = new THREE.MeshLambertMaterial({ color: 0x4a5270 });
const fogo = new THREE.MeshBasicMaterial({ color: 0xff7a2b }), fogoClaro = new THREE.MeshBasicMaterial({ color: 0xffe36a });

// O personagem vira um foguete que corre sozinho pelo meio da pista
export function criarSistemaFoguetes(ctx) {
  const voando = new Map(), ponto = new THREE.Vector3();

  function montar(k) {
    const { cores } = k.heroi, malha = new THREE.Group(), corpo = new THREE.Group();
    const tinta = new THREE.MeshLambertMaterial({ color: cores.kart, side: THREE.DoubleSide });
    const enfeite = new THREE.MeshLambertMaterial({ color: cores.parachoque ?? cores.detalhe });
    malha.add(corpo);
    ctx.peca(corpo, casco, branco).castShadow = true;
    ctx.peca(corpo, bico, tinta).castShadow = true;
    ctx.peca(corpo, cinta, enfeite, 0, 0, 0.35);
    ctx.peca(corpo, tubo, cinza, 0, 0, -2);
    for (let i = 0; i < 4; i++) ctx.peca(corpo, asa, tinta).rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
    // Cabine aberta, com a cabeça do personagem para fora
    ctx.peca(corpo, cabine, enfeite, 0, 0.88, 0.1);
    const cabeca = k.m.cabeca.clone();
    cabeca.position.set(0, 1.5, 0.1);
    cabeca.rotation.set(0, 0, 0);
    corpo.add(cabeca);
    const chamas = [ctx.peca(corpo, chamaGeo, fogo, 0, 0, -2.2), ctx.peca(corpo, chamaGeo, fogoClaro, 0, 0, -2.2)];
    return { malha, corpo, chamas, inicio: 0, rastro: 0 };
  }
  function estourar(k) {
    ctx.posicao(k.s, k.d, 1.4, ponto);
    for (const cor of CORES_ESTOURO) ctx.soltar(ponto, cor, 9, 20);
  }

  function lancar(k, tempo) {
    k.foguete = DURACAO_FOGUETE;
    k.tonto = k.grudado = k.amassado = k.desamassa = k.turbo = k.gigante = k.cometa = 0;
    if (!voando.has(k)) {
      const f = montar(k);
      ctx.grupo.add(f.malha);
      voando.set(k, f);
    }
    voando.get(k).inicio = tempo;
    estourar(k);
    if (k.humano) sons.foguete();
  }

  function atualizar(k, tempo) {
    const f = voando.get(k);
    if (!f) return;
    if (!(k.foguete > 0)) {
      ctx.grupo.remove(f.malha);
      voando.delete(k);
      estourar(k);
      k.protegidoAte = tempo + 2;
      if (k.humano) sons.desamassar();
      return;
    }
    const t = Math.min(1, (tempo - f.inicio) / TRANSFORMA), volta = 1 - t;
    ctx.colocar({ malha: f.malha, s: k.s, d: k.d }, 3 + Math.sin(tempo * 9) * 0.08);
    // Cresce passando um pouquinho do tamanho e parando de girar
    const cresce = 0.25 + 0.75 * (1 - volta ** 3) + 0.35 * Math.sin(Math.PI * t) * t;
    f.malha.scale.set(LARGURA_FOGUETE * cresce, LARGURA_FOGUETE * cresce, TAMANHO_FOGUETE * cresce);
    f.corpo.rotation.set(0, volta ** 2 * Math.PI * 4, t < 1 ? 0 : Math.sin(tempo * 5) * 0.07);
    const pulsa = 1.7 + Math.sin(tempo * 50) * 0.35;
    f.chamas[0].scale.set(1, 1, pulsa);
    f.chamas[1].scale.set(0.55, 0.55, pulsa * 0.75);
    if (f.rastro <= tempo) {
      f.rastro = tempo + 0.04;
      ctx.posicao(k.s - 5.8, k.d, 2.8, ponto);
      ctx.soltar(ponto, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 2, 6, 0.5);
    }
  }

  function limpar(karts) {
    voando.clear();
    for (const k of karts) k.foguete = 0;
  }
  return { lancar, atualizar, limpar };
}
