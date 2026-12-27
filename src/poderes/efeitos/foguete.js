import * as THREE from 'three';
import { sons } from '../../som/som.js';
import { LARGURA_FOGUETE, TAMANHO_FOGUETE } from '../foguete.js';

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

// A cabine leva a cabeça do piloto durante o voo.
export function criarFoguetes(ctx) {
  const voando = new Map(), rastros = new Map(), ponto = new THREE.Vector3();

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
    return { malha, corpo, chamas, tintas: [tinta, enfeite] };
  }
  function estourar(e) {
    ctx.posicao(e.s, e.d, e.h, ponto);
    for (const cor of CORES_ESTOURO) ctx.soltar(ponto, cor, 9, 20);
  }
  function obter(k) {
    if (!voando.has(k)) {
      const f = montar(k);
      ctx.grupo.add(f.malha);
      voando.set(k, f);
    }
    return voando.get(k);
  }
  function apagar(k) {
    const f = voando.get(k);
    if (!f) return;
    ctx.grupo.remove(f.malha);
    f.tintas.forEach((tinta) => tinta.dispose());
    voando.delete(k);
  }
  function atualizar(k, tempo, fim, soltaRastro) {
    if (!(k.foguete > 0)) {
      apagar(k);
      rastros.delete(k);
      if (fim && soltaRastro) {
        estourar(fim);
        if (k.local) sons.desamassar();
      }
      return;
    }
    const f = obter(k);
    const t = Math.min(1, (tempo - (k.inicioFoguete ?? tempo)) / TRANSFORMA), volta = 1 - t;
    ctx.colocar(f.malha, k, 3 + Math.sin(tempo * 9) * 0.08);
    // Cresce passando um pouquinho do tamanho e parando de girar
    const cresce = 0.25 + 0.75 * (1 - volta ** 3) + 0.35 * Math.sin(Math.PI * t) * t;
    f.malha.scale.set(LARGURA_FOGUETE * cresce, LARGURA_FOGUETE * cresce, TAMANHO_FOGUETE * cresce);
    f.corpo.rotation.set(0, volta ** 2 * Math.PI * 4, t < 1 ? 0 : Math.sin(tempo * 5) * 0.07);
    const pulsa = 1.7 + Math.sin(tempo * 50) * 0.35;
    f.chamas[0].scale.set(1, 1, pulsa);
    f.chamas[1].scale.set(0.55, 0.55, pulsa * 0.75);
    if (soltaRastro && (rastros.get(k) ?? 0) <= tempo) {
      rastros.set(k, tempo + 0.04);
      ctx.posicao(k.s - 5.8, k.d, 2.8, ponto);
      ctx.soltar(ponto, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 2, 6, 0.5);
    }
  }

  function limpar(fimDaCorrida) {
    if (fimDaCorrida) rastros.clear();
    for (const k of voando.keys()) apagar(k);
  }
  return { estourar, atualizar, apagar, limpar };
}
