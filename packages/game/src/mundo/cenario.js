import * as THREE from 'three';
import { PISTAS } from './pistas.js';
import { tracado } from './pista.js';
import * as nuvens from './temas/nuvens.js';
import * as doces from './temas/doces.js';
import * as blocos from './temas/blocos.js';
import * as polo from './temas/polo.js';

// Cada pista tem o seu mundo. Ele é montado uma vez só, aos pedaços, e depois fica guardado
const TEMAS = { nuvens, doces, blocos, polo };
const mundos = PISTAS.map((p) => ({ tema: TEMAS[p.tema], grupo: new THREE.Group(), obra: null, pronto: false }));

export const mundoPronto = (i) => mundos[i].pronto;
export const ceuDoMundo = (i) => mundos[i].tema.ceu;
export const grupoDoMundo = (i) => mundos[i].grupo;

// Luzes que piscam e neve que cai, nos mundos que têm
export const animarMundo = (i, tempo) => mundos[i].grupo.userData.animar?.(tempo);

// Trabalha no mundo até a hora marcada. Devolve true quando ele fica pronto
export function adiantarMundo(i, ate = Infinity) {
  const m = mundos[i];
  if (m.pronto) return true;
  m.obra ??= m.tema.montar(m.grupo, tracado(i));
  do m.pronto = m.obra.next().done; while (!m.pronto && performance.now() < ate);
  if (m.pronto) {
    m.obra = null;
    // Nada do cenário sai do lugar: não precisa refazer as contas de posição a cada quadro
    m.grupo.updateMatrixWorld(true);
    m.grupo.traverse((o) => { o.matrixAutoUpdate = false; });
  }
  return m.pronto;
}
