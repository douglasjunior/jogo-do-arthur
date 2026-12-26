import { criarSorte, repetir, distanciaDaPista, BOLA, BOLINHA, lambert } from '../oficina.js';
import { criarEstrada, criarPortal, lugaresDaMureta } from '../estrada.js';
import * as THREE from 'three';

// Mundo das nuvens: ilhas de nuvem fofa com árvores em tons pastéis
const PASTEIS = [0xffc4dd, 0xc9f0d6, 0xd9ccff, 0xffe3b8, 0xbfe6ff];
export const ceu = { fundo: 0x8fd3ff, nevoa: 0xb9e4ff, de: 150, ate: 480, alto: 0xffffff, baixo: 0xb4b8e0 };

export function* montar(grupo, T) {
  const sorte = criarSorte(7);
  yield* criarEstrada(grupo, T, {
    beira: (i) => ((i >> 3) % 2 ? 0xffffff : 0xeef3ff),
    estrada: (i) => ((i >> 3) % 2 ? 0x8088bd : 0x7982b6),
    zebra: (i) => ((i >> 2) % 2 ? 0xffffff : 0xff9cc4),
    risco: 0xffffff, largada: [0xffffff, 0x3b3a66],
    paredes: (faixa, l, mureta) => {
      faixa(mureta(l), -0.06, mureta(l), -1.4, () => 0xf1f4ff);
      faixa(mureta(l), -1.4, mureta(l, -5), -3.6, () => 0xdfe4fb);
      if (l > 0) faixa(mureta(-1, -5), -3.6, mureta(1, -5), -3.6, () => 0xccd3f3);
    },
  });
  yield;
  // Mureta de bolinhas de nuvem coloridas, e um rolo de nuvem por baixo da beirada
  repetir(grupo, BOLINHA, lambert(), lugaresDaMureta(T, 5, 0.45).map((m) => ({ ...m, l: 0.75, a: 0.8, p: 1.5, cor: PASTEIS[m.numero % 5] })));
  yield;
  const fofo = lambert({ emissive: 0x7f8fc4, emissiveIntensity: 0.55 });
  repetir(grupo, BOLINHA, fofo, lugaresDaMureta(T, 7, -1.7).map((m) => ({ ...m, l: 2 + sorte() * 1.1, a: 1.35 + sorte() * 0.5, p: 4.4 + sorte(), cor: 0xffffff })));
  yield;
  const copas = [], troncos = [], ilhas = [];
  const nuvem = (lista, x, y, z, r, fofos, cor = 0xffffff) => {
    for (let n = 0; n < fofos; n++) {
      const a = (n / fofos) * 6.28 + sorte() * 0.5, d = n ? r * (0.45 + sorte() * 0.3) : 0, t = n ? r * (0.38 + sorte() * 0.2) : r * 0.78;
      lista.push({ x: x + Math.cos(a) * d, y: y - (n ? 0.2 + sorte() * 0.8 : 0), z: z + Math.sin(a) * d, l: t, a: t * 0.55, giro: a, cor });
    }
  };
  for (let tent = 0, feitas = 0; tent < 1200 && feitas < 38; tent++) {
    const x = (sorte() - 0.5) * 700, z = (sorte() - 0.5) * 560, r = 10 + sorte() * 13, y = -14 + sorte() * 22;
    if (distanciaDaPista(T, x, z) < r * 1.5 + 4) continue;
    feitas++;
    nuvem(ilhas, x, y, z, r * 1.25, 9);
    nuvem(ilhas, x, y - r * 0.4, z, r * 0.8, 4, 0xe6e9ff);
    for (let n = 0; n < 4; n++) {
      const ax = x + (sorte() - 0.5) * r * 1.1, az = z + (sorte() - 0.5) * r * 1.1, h = 3 + sorte() * 3, chao = y + r * 0.36, cor = sorte.um(PASTEIS);
      troncos.push({ x: ax, y: chao + h / 2, z: az, l: 0.5, a: h + 2, cor: 0xe9d3cb });
      for (const [dx, dy, dz, t] of [[0, 0, 0, 2.6], [1.6, -0.6, 0.5, 1.7], [-1.5, -0.4, -0.6, 1.8], [0.2, 1.7, 0.2, 1.7]]) copas.push({ x: ax + dx, y: chao + h + 1.8 + dy, z: az + dz, l: t, cor });
    }
  }
  repetir(grupo, BOLA, fofo, ilhas);
  yield;
  repetir(grupo, new THREE.CylinderGeometry(1, 1.25, 1, 7), lambert(), troncos);
  yield;
  repetir(grupo, BOLINHA, lambert({ emissive: 0xffffff, emissiveIntensity: 0.06 }), copas);
  yield;
  // Um mar de nuvens lá embaixo e algumas no alto
  const soltas = [];
  for (let i = 0; i < 74; i++) {
    const a = sorte() * 6.28, r = 60 + sorte() * 350, y = i < 48 ? -46 - sorte() * 15 : 45 + sorte() * 40;
    nuvem(soltas, Math.cos(a) * r, y, Math.sin(a) * r, 18 + sorte() * 14, 5);
  }
  repetir(grupo, BOLA, fofo, soltas);
  yield;
  criarPortal(grupo, T, (portal, x, l) => {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(BOLA, lambert({ color: PASTEIS[(i + (l > 0 ? 2 : 0)) % 5] }));
      b.scale.set(1.45, 1.2, 1.45);
      b.position.set(x, 1 + i * 2, 0);
      b.castShadow = true;
      portal.add(b);
    }
  }, [0xffffff, 0x3b3a66]);
}
