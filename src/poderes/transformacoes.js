import * as THREE from 'three';
import { sons } from '../som/som.js';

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
function perderPoder(k) {
  if (!k.poder) return;
  k.poder = '';
  k.usos = k.ouroAte = 0;
  k.perdeuPoder = true; // para mostrar na tela
}

// Joga o kart para o alto, girando. A armadilha dá um pulo só; o míssil e o foguete jogam mais longe
export const PULO = { altura: 2, voltas: 1, dura: 1 }, PULAO = { altura: 4, voltas: 2, dura: 1.35 };
export function derrubar(k, tempo, salto) {
  k.cambalhota = 1; // vai de 1 até 0
  k.salto = salto;
  k.alturaDaCambalhota = k.h;
  k.protegidoAte = tempo + salto.dura + 2;
  k.v = k.turbo = k.tonto = 0;
  perderPoder(k);
}

export function criarTransformacoes(ctx) {
  const brilhosCometa = new Map(), corCometa = new THREE.Color(), ponto = new THREE.Vector3();

  function amassar(dono, k, vulneravel) {
    if (dono.fim || !(dono.gigante > 0) || imune(k) || !vulneravel(k)) return;
    k.amassado = 2;
    k.desamassa = 0;
    k.turbo = 0;
    k.v = Math.min(k.v, 10);
    perderPoder(k);
    k.somAmassado = dono.humano || k.humano;
  }

  function restaurarCometa(k) {
    const brilho = brilhosCometa.get(k);
    if (!brilho) return;
    for (const [malha, original] of brilho.pecas) malha.material = original;
    for (const material of brilho.copias.values()) material.dispose();
    brilhosCometa.delete(k);
  }

  function iluminarCometa(k, tempo) {
    if (!brilhosCometa.has(k)) {
      const pecas = [], copias = new Map();
      k.m.grupo.traverse((m) => {
        const original = m.material;
        if (!m.isMesh || !original?.emissive || !original.depthWrite) return;
        if (!copias.has(original)) copias.set(original, original.clone());
        pecas.push([m, original]);
        m.material = copias.get(original);
      });
      brilhosCometa.set(k, { pecas, copias, proximo: 0 });
    }
    const brilho = brilhosCometa.get(k);
    let fase = 0;
    for (const material of brilho.copias.values()) {
      material.emissive.setHSL((tempo * 1.1 + fase) % 1, 1, 0.48);
      material.emissiveIntensity = 0.85;
      fase += 0.035;
    }
    if (brilho.proximo <= tempo) {
      brilho.proximo = tempo + 0.035;
      const s = k.s - 2 * Math.cos(k.a), d = k.d - 2 * Math.sin(k.a);
      ctx.posicao(s, d, 1.2, ponto);
      ctx.soltar(ponto, corCometa.setHSL((tempo * 2.7) % 1, 0.95, 0.72).getHex(), 3, 7, 0.5);
    }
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
      if (k.somAmassado) sons.desamassar();
    }
  }

  function atualizar(k, tempo) {
    if (k.fim) k.gigante = k.cometa = k.foguete = k.amassado = k.desamassa = 0;
    if (k.cometa > 0) iluminarCometa(k, tempo);
    else restaurarCometa(k);
  }

  function limpar(karts) {
    for (const k of brilhosCometa.keys()) restaurarCometa(k);
    for (const k of karts) {
      k.gigante = k.cometa = k.amassado = k.desamassa = 0;
      k.m.grupo.visible = true;
      k.m.grupo.scale.setScalar(1);
    }
  }

  return { amassar, antesDeMover, atualizar, limpar };
}
