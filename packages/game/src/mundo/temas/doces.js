import * as THREE from 'three';
import { criarSorte, repetir, espalhar, pintura, beiraDaPista, longeDaPista, BOLA, BOLINHA, lambert } from '../oficina.js';
import { criarEstrada, criarPortal, lugaresDaMureta } from '../estrada.js';

// Mundo dos doces: chão de glacê rosa, estrada de chocolate e doces gigantes nas laterais
export const ceu = { fundo: 0xffc9e3, nevoa: 0xffdcec, de: 130, ate: 460, alto: 0xffffff, baixo: 0xe8a3bd };
const CHAO = -5, ALEGRES = [0xff4f7b, 0xffc22e, 0x35c4ff, 0x9b6bff, 0x4fd47a, 0xff8a3c];

const espiral = (a, b) => pintura(256, 256, (x) => {
  x.fillStyle = a; x.fillRect(0, 0, 256, 256);
  x.fillStyle = b;
  for (let n = 0; n < 6; n++) {
    x.beginPath(); x.moveTo(128, 128);
    for (let r = 0; r <= 180; r += 6) { const g = (n / 6) * 6.283 + r * 0.016; x.lineTo(128 + Math.cos(g) * r, 128 + Math.sin(g) * r); }
    for (let r = 180; r >= 0; r -= 6) { const g = ((n + 0.5) / 6) * 6.283 + r * 0.016; x.lineTo(128 + Math.cos(g) * r, 128 + Math.sin(g) * r); }
    x.fill();
  }
});
const listras = (a, b) => pintura(64, 64, (x) => {
  x.fillStyle = a; x.fillRect(0, 0, 64, 64);
  x.fillStyle = b;
  for (const d of [-64, 0, 64]) { x.beginPath(); x.moveTo(d, 64); x.lineTo(d + 32, 64); x.lineTo(d + 96, 0); x.lineTo(d + 64, 0); x.fill(); }
}, { repete: true });
const listrado = (a, b, vezesX, vezesY) => { const t = listras(a, b); t.repeat.set(vezesX, vezesY); return lambert({ map: t }); };

export function* montar(grupo, T) {
  const sorte = criarSorte(23);
  yield* criarEstrada(grupo, T, {
    beira: (i) => ((i >> 3) % 2 ? 0xffb3d4 : 0xffa6cc),
    estrada: (i) => ((i >> 3) % 2 ? 0x87583f : 0x7e5139),
    zebra: (i) => ((i >> 2) % 2 ? 0xffffff : 0xf0325a),
    risco: 0xfff3dc, largada: [0xfffaf0, 0x4a2a1c],
    paredes: (faixa, l, mureta) => {
      faixa(mureta(l), -0.06, mureta(l, 0.5), -1.2, () => 0xfff1f7); // glacê escorrendo
      faixa(mureta(l, 0.4), -1.2, mureta(l, 2.5), { chao: CHAO }, (i) => ((i >> 2) % 2 ? 0xe9b277 : 0xe2a869)); // biscoito
    },
  });
  yield;
  const chao = new THREE.Mesh(new THREE.CircleGeometry(900, 40), lambert({ color: 0xffc3dc }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = CHAO;
  grupo.add(chao);
  // Lagos de chocolate e manchas de glacê
  const manchas = longeDaPista(T, sorte, { quantos: 26, folga: 24 }).map((m, i) => ({ ...m, y: CHAO + 0.05, l: sorte.entre(11, 20), a: 0.12, p: sorte.entre(9, 17), giro: sorte() * 3, cor: [0x8a5234, 0xfff0d6, 0xd6f3e6][i % 3] }));
  repetir(grupo, new THREE.CylinderGeometry(1, 1, 1, 26), lambert(), manchas);
  yield;
  // Mureta de balinhas
  repetir(grupo, BOLINHA, lambert({ emissive: 0xffffff, emissiveIntensity: 0.05 }), lugaresDaMureta(T, 4, 0.35).map((m) => ({ ...m, l: 0.95, a: 0.85, cor: ALEGRES[m.numero % 6] })));
  yield;
  // Colinas de jujuba no fundo
  repetir(grupo, new THREE.SphereGeometry(1, 22, 10, 0, 6.284, 0, 1.6), lambert(), longeDaPista(T, sorte, { quantos: 34, area: 430, folga: 34 }).map((m) => { const l = sorte.entre(12, 24); return { ...m, y: CHAO - 0.2, l, a: l * sorte.entre(0.55, 0.95), cor: sorte.um([0xff9cc0, 0xb9f0c6, 0xffdf94, 0xc9b6ff, 0xa9e4ff]) }; }));
  yield;

  // Doces ao lado da pista: vão se alternando
  const vagas = beiraDaPista(T, sorte, { cada: 13, de: 7, ate: 17, folga: 7, comeco: 6 }).map((v) => ({ ...v, y: CHAO, giro: v.paraPista + v.lado * 0.35, tamanho: sorte.entre(0.9, 1.35) }));
  const tipos = ['pirulito', 'chocolate', 'bala', 'bengala', 'rosquinha', 'pirulito', 'sorvete', 'chocolate', 'algodao', 'bala', 'pirulito', 'bolinho'];
  const doces = Object.fromEntries(tipos.map((t) => [t, []]));
  vagas.forEach((v, i) => doces[tipos[(i * 5 + (i >> 3)) % tipos.length]].push(v));
  longeDaPista(T, sorte, { quantos: 60, folga: 22 }).forEach((l, i) => doces[tipos[i % tipos.length]].push({ ...l, y: CHAO, giro: sorte() * 6, tamanho: sorte.entre(1.3, 2) }));

  const cilindro = new THREE.CylinderGeometry(1, 1, 1, 10), roda = new THREE.CylinderGeometry(1, 1, 1, 24), branco = lambert({ color: 0xffffff });
  for (const [n, [a, b]] of [['#ff4f7b', '#fff4f8'], ['#35b8ff', '#fff7c9'], ['#9b5bf0', '#ffd0ee'], ['#ff8a2b', '#fff3b8']].entries()) {
    const face = lambert({ map: espiral(a, b) }), beirada = lambert({ color: a });
    yield* espalhar(grupo, [
      { geo: cilindro, material: branco, y: 5, l: 0.32, a: 10 },
      { geo: roda, material: [beirada, face, face], y: 11.6, rx: Math.PI / 2, l: 3.7, a: 1.1 },
    ], doces.pirulito.filter((_, i) => i % 4 === n));
  }
  yield;
  // Barra de chocolate enfiada no chão, meio torta, com a embalagem na parte de baixo
  const barra = [{ cor: 0x6b3a22, y: 5.5, l: 6, a: 12, p: 0.9 }, { cor: 'papel', y: 2, l: 6.5, a: 6.4, p: 1.5 }, { cor: 0xf0f3fa, y: 5.5, l: 6.4, a: 0.9, p: 1.4 }];
  for (const x of [-2, 0, 2]) for (const y of [7.3, 9.1, 10.7]) for (const z of [-0.5, 0.5]) barra.push({ cor: 0x7d4629, x, y, z, l: 1.65, a: 1.4, p: 0.45 });
  yield* espalhar(grupo, barra, doces.chocolate.map((d, i) => ({ ...d, rz: (i % 2 ? 1 : -1) * sorte.entre(0.12, 0.3), rx: sorte.entre(-0.12, 0.12), papel: ALEGRES[i % 6] })));
  // Bala embrulhada, deitada no chão
  const cone = new THREE.ConeGeometry(1, 1, 12, 1, true);
  for (const n of [0, 1, 2]) {
    const par = [['#ff4f7b', '#ffffff'], ['#2fbf71', '#f4ffd9'], ['#ffb01f', '#fff6d8']][n], papel = lambert({ color: par[0], side: THREE.DoubleSide });
    yield* espalhar(grupo, [
      { geo: new THREE.SphereGeometry(1, 14, 9), material: listrado(...par, 4, 2), l: 3, a: 2.5, p: 2.5, y: 2.3 },
      { geo: cone, material: papel, x: -3.7, y: 2.3, rz: -Math.PI / 2, l: 1.7, a: 2.6 },
      { geo: cone, material: papel, x: 3.7, y: 2.3, rz: Math.PI / 2, l: 1.7, a: 2.6 },
    ], doces.bala.filter((_, i) => i % 3 === n).map((d) => ({ ...d, rz: sorte.entre(-0.2, 0.2) })));
  }
  // Bengala doce
  const gancho = new THREE.CatmullRomCurve3([[0, -1, 0], [0, 4, 0], [0, 8.5, 0], [0.5, 10.7, 0], [2.2, 11.8, 0], [3.9, 10.8, 0], [4.3, 9, 0]].map((p) => new THREE.Vector3(...p)));
  yield* espalhar(grupo, [{ geo: new THREE.TubeGeometry(gancho, 18, 0.75, 7), material: listrado('#ffffff', '#f0325a', 12, 1) }], doces.bengala);
  yield;
  // Rosquinha com cobertura e granulado, metade enterrada. A cobertura é uma casca bem para fora da massa,
  // e o granulado fica inteiro por cima dela: peças quase no mesmo lugar piscam quando o kart anda
  const CASCA = 1.85, granulado = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 6.283, tubo = [0, 0.55, -0.5, 0.25, -0.2][i % 5], r = 3.6 + CASCA * Math.sin(tubo);
    return { x: Math.cos(a) * r, y: 3.1 + Math.sin(a) * r, z: CASCA * Math.cos(tubo) + 0.08, rz: i * 1.9, l: 0.34, a: 1, p: 0.34, cor: ALEGRES[i % 6] };
  });
  const perfil = Array.from({ length: 9 }, (_, i) => { const a = -1.45 + (i / 8) * 2.9; return new THREE.Vector2(3.6 + CASCA * Math.sin(a), CASCA * Math.cos(a)); });
  const cobertura = new THREE.LatheGeometry([new THREE.Vector2(perfil[0].x + 0.35, -0.1), ...perfil, new THREE.Vector2(perfil[8].x - 0.35, -0.1)].reverse(), 24).rotateX(Math.PI / 2);
  yield* espalhar(grupo, [
    { geo: new THREE.TorusGeometry(3.6, 1.6, 10, 24), cor: 0xe0a25c, y: 3.1 },
    { geo: cobertura, cor: 'glace', y: 3.1 }, ...granulado,
  ], doces.rosquinha.map((d, i) => ({ ...d, glace: [0xff7fb2, 0x7a4630, 0xb79bff][i % 3] })));
  // Casquinha de sorvete de cabeça para cima, enfiada no chão
  yield* espalhar(grupo, [
    { geo: new THREE.ConeGeometry(1, 1, 14), material: listrado('#e3a45c', '#c98540', 6, 4), rx: Math.PI, y: 3, l: 2.6, a: 7.5 },
    { geo: BOLA, cor: 'a', y: 7.4, l: 2.9 }, { geo: BOLA, cor: 'b', y: 10.4, l: 2.3 }, { geo: BOLA, cor: 0xe8203f, y: 12.8, l: 0.8 },
  ], doces.sorvete.map((d, i) => ({ ...d, a: [0xffb6d0, 0x8a5234, 0xb6f0d0][i % 3], b: [0xfff3d6, 0xffb6d0, 0x8a5234][i % 3] })));
  // Árvore de algodão-doce
  yield* espalhar(grupo, [{ geo: cilindro, material: branco, y: 3.2, l: 0.35, a: 6.6 }, ...[[0, 8, 0, 3], [1.9, 7.2, 0.6, 2], [-1.8, 7.4, -0.5, 2.1], [0.3, 10.2, 0.2, 2.1], [0, 7.2, 1.8, 1.9]].map(([x, y, z, l]) => ({ geo: BOLA, cor: 'cor', x, y, z, l }))],
    doces.algodao.map((d, i) => ({ ...d, cor: [0xffa8d3, 0xa9dcff][i % 2] })));
  // Bolinho com cereja
  yield* espalhar(grupo, [
    { geo: new THREE.CylinderGeometry(1.25, 0.9, 1, 16), material: listrado('#ffffff', '#ff7fb2', 8, 0.01), y: 2, l: 2.9, a: 4.4 },
    { geo: BOLA, cor: 'creme', y: 4.7, l: 3.7, a: 1.7 }, { geo: BOLA, cor: 'creme', y: 6.2, l: 2.6, a: 1.4 }, { geo: BOLA, cor: 'creme', y: 7.4, l: 1.5, a: 1.2 }, { geo: BOLA, cor: 0xe8203f, y: 8.8, l: 0.85 },
  ], doces.bolinho.map((d, i) => ({ ...d, creme: [0xfff6e6, 0xffc0da, 0xc7f2dd][i % 3] })));
  yield;
  // Balinhas espalhadas pelo chão e nuvens de algodão-doce
  repetir(grupo, BOLINHA, lambert(), beiraDaPista(T, sorte, { cada: 5, de: 4, ate: 24, folga: 4 }).map((m, i) => ({ ...m, y: CHAO + 0.3, l: sorte.entre(0.5, 1.1), a: 0.5, cor: ALEGRES[i % 6] })));
  yield;
  const nuvens = [];
  for (let i = 0; i < 26; i++) {
    const a = sorte() * 6.28, r = sorte.entre(90, 400), y = sorte.entre(55, 90), cor = sorte.um([0xffffff, 0xffb8dc, 0xc4e6ff]);
    for (let n = 0; n < 4; n++) { const l = sorte.entre(10, 17); nuvens.push({ x: Math.cos(a) * r + n * 11, y: y + sorte() * 4, z: Math.sin(a) * r + sorte() * 10, l, a: l * 0.5, cor }); }
  }
  repetir(grupo, BOLA, lambert({ emissive: 0xc987a8, emissiveIntensity: 0.5 }), nuvens);
  yield;
  const doce = listrado('#ffffff', '#f0325a', 2, 5);
  criarPortal(grupo, T, (portal, x) => {
    const c = new THREE.Mesh(cilindro, doce);
    c.scale.set(1.1, 12, 1.1); c.position.set(x, 6, 0); c.castShadow = true;
    portal.add(c);
  }, [0xfffaf0, 0xf0325a]);
}
