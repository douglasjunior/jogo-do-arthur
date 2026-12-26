import * as THREE from 'three';
import { criarSorte, repetir, espalhar, pintura, beiraDaPista, longeDaPista, distanciaDaPista, CUBO, lambert } from '../oficina.js';
import { criarEstrada, criarPortal, lugaresDaMureta } from '../estrada.js';

// Mundo de bloquinhos: tudo é cubo, com pintura de quadradinhos
export const ceu = { fundo: 0x7cc4ff, nevoa: 0xb4deff, de: 150, ate: 460, alto: 0xffffff, baixo: 0x9db48a };
const CHAO = -4, LADO = 8; // altura do gramado e tamanho de cada bloco do terreno

export function* montar(grupo, T) {
  const sorte = criarSorte(41);
  // Pintura de quadradinhos em volta de um tom, clara o bastante para ser tingida
  const pontinhos = (tom, variacao, n = 8, extra) => pintura(n, n, (x) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 1 + (sorte() - 0.5) * variacao;
      x.fillStyle = `rgb(${tom.map((c) => Math.min(255, Math.round(c * v))).join()})`;
      x.fillRect(i, j, 1, 1);
    }
    extra?.(x, n);
  }, { pixels: true, repete: true });
  const material = (...a) => lambert({ map: pontinhos(...a) });

  const cinzas = [0x8b8f99, 0x838791, 0x92969f, 0x7c808a], ladrilho = Array.from({ length: 997 }, () => sorte.um(cinzas));
  yield* criarEstrada(grupo, T, {
    ladrilhos: 12,
    beira: (i) => ((i >> 1) % 3 ? 0x6fbf4b : 0x64b242),
    estrada: (i, x) => ladrilho[((i >> 1) * 12 + x) % 997],
    zebra: (i) => ((i >> 1) % 2 ? 0xf4f4f4 : 0xe0503c),
    risco: 0xf6d743, largada: [0xffffff, 0x2b2d36],
    paredes: (faixa, l, G) => {
      faixa(l * G, -0.06, l * G, -0.9, (i) => ((i >> 1) % 3 ? 0x5da63d : 0x559a37));
      faixa(l * G, -0.9, l * G, { chao: CHAO }, (i) => ((i >> 1) % 2 ? 0x94663f : 0x875b37));
    },
  });
  yield;

  // Gramado até o horizonte
  const relva = pontinhos([112, 188, 74], 0.16, 16);
  relva.repeat.set(75, 75);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), lambert({ map: relva }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = CHAO;
  grupo.add(chao);

  // Morros em degraus, e laguinhos onde o terreno fica baixo
  const altura = (x, z) => Math.sin(x * 0.021 + 1.3) * 1.6 + Math.sin(z * 0.026 - x * 0.011) * 1.7 + Math.sin((x + z) * 0.047) * 0.8;
  const topos = [], terras = [], aguas = [], areias = [];
  for (let x = -312; x <= 312; x += LADO) {
    for (let z = -312; z <= 312; z += LADO) {
      const longe = distanciaDaPista(T, x, z) - T.GRAMA;
      if (longe < 9) continue;
      const h = altura(x, z), n = Math.min(Math.floor(h + (longe > 70 ? 1.5 : 0)), Math.floor((longe - 9) / 9) + 1, 5);
      if (n >= 1) {
        const y = CHAO + n * 3;
        topos.push({ x, y: y - 0.5, z, l: LADO, a: 1, cor: sorte.um([0xffffff, 0xf0f6e8, 0xe4eed8]) });
        terras.push({ x, y: (CHAO + y - 1) / 2, z, l: LADO, a: n * 3 - 1, cor: n > 3 ? 0xa9adb8 : 0x9a6b44 });
      } else if (h < -2.3) aguas.push({ x, y: CHAO + 0.06, z, l: LADO, a: 0.1, cor: sorte.um([0x3f9fe8, 0x4aa8ee, 0x3896e0]) });
      else if (h < -1.9) areias.push({ x, y: CHAO + 0.06, z, l: LADO, a: 0.2, cor: 0xecd99a });
    }
    if (x % 16 === 0) yield;
  }
  repetir(grupo, CUBO, material([112, 188, 74], 0.16), topos);
  yield;
  repetir(grupo, CUBO, material([255, 255, 255], 0.14), terras);
  yield;
  repetir(grupo, CUBO, lambert(), [...aguas, ...areias]);
  yield;
  // Altura do terreno em um lugar, para apoiar as coisas nele
  const mapa = new Map(topos.map((b) => [`${b.x},${b.z}`, b.y + 0.5]));
  const casa = (v) => Math.round((v + 312) / LADO) * LADO - 312;
  const molhado = new Set(aguas.map((b) => `${b.x},${b.z}`));
  const chaoEm = (x, z) => mapa.get(`${casa(x)},${casa(z)}`) ?? CHAO;
  const seco = (l) => !molhado.has(`${casa(l.x)},${casa(l.z)}`);
  // No meio do bloco, para nada ficar pendurado na beirada
  const encaixar = (l) => { const y = chaoEm(l.x, l.z); return y > CHAO ? { ...l, x: casa(l.x), z: casa(l.z), y } : { ...l, y }; };
  yield;

  // Cerquinha de madeira
  const madeira = material([255, 255, 255], 0.2);
  const passo = T.COMPRIMENTO / Math.floor(T.COMPRIMENTO / 4);
  yield* espalhar(grupo, [
    { material: madeira, cor: 0xa9743f, y: 0.55, l: 0.45, a: 1.3 },
    { material: madeira, cor: 0xc08a50, y: 0.85, z: passo / 2, l: 0.22, a: 0.24, p: passo },
    { material: madeira, cor: 0xc08a50, y: 0.35, z: passo / 2, l: 0.22, a: 0.24, p: passo },
  ], lugaresDaMureta(T, 4, 0));

  // Árvores quadradas
  const folhas = material([255, 255, 255], 0.34, 8, (x, n) => { x.fillStyle = '#0003'; for (let i = 0; i < 9; i++) x.fillRect(Math.floor(sorte() * n), Math.floor(sorte() * n), 1, 1); });
  const arvores = [
    ...beiraDaPista(T, sorte, { cada: 15, de: 5, ate: 16, folga: 5, comeco: 5 }),
    ...longeDaPista(T, sorte, { quantos: 130, area: 300, folga: 14 }),
  ].filter(seco).map((l) => ({ ...encaixar(l), giro: 0, tamanho: sorte.entre(0.85, 1.35), folha: sorte.um([0x4f9e3a, 0x5cb044, 0x438c35, 0x6fbf4b, 0xf2a0c4, 0xf0a63a]) }));
  yield* espalhar(grupo, [
    { material: madeira, cor: 0x7a5230, y: 3, l: 1.4, a: 6 },
    { material: folhas, cor: 'folha', y: 6.4, l: 6, a: 3 },
    { material: folhas, cor: 'folha', y: 8.9, l: 4, a: 2.2 },
    { material: folhas, cor: 'folha', y: 10.4, l: 2, a: 1.2 },
  ], arvores);
  yield;

  // Flores e matinhos de cubinhos
  yield* espalhar(grupo, [{ cor: 0x4f9e3a, y: 0.5, l: 0.2, a: 1 }, { cor: 'flor', y: 1.15, l: 0.7, a: 0.5 }, { cor: 0xffe14d, y: 1.42, l: 0.28, a: 0.2 }],
    beiraDaPista(T, sorte, { cada: 7, de: 2, ate: 8, folga: 2 }).filter(seco).map((l) => ({ ...encaixar(l), tamanho: 1.3, flor: sorte.um([0xe8483f, 0xffffff, 0xf7c52d, 0x9a6bf0, 0xff8fc0]) })));

  // Bichos quadrados: ovelhas, porquinhos e pintinhos
  const bichos = [...beiraDaPista(T, sorte, { cada: 41, de: 4, ate: 10, folga: 4, comeco: 20 }), ...longeDaPista(T, sorte, { quantos: 30, area: 220, folga: 12 })]
    .filter(seco).map((l) => ({ ...encaixar(l), giro: Math.floor(sorte() * 8) * 0.785, tamanho: sorte.entre(1.2, 1.6), la: sorte.um([0xffffff, 0xffffff, 0xe9e2d5, 0xffc4dd, 0x6b6470]) }));
  const pernas = (cor, a, x, z, l) => [[-x, -z], [x, -z], [-x, z], [x, z]].map(([px, pz]) => ({ cor, x: px, z: pz, y: a / 2, l, a }));
  const olhos = (x, y, z, l) => [-x, x].map((px) => ({ cor: 0x26222e, x: px, y, z, l, a: l, p: 0.06 }));
  const tipo = (n) => bichos.filter((_, i) => i % 3 === n);
  yield* espalhar(grupo, [...pernas(0xd9b79a, 1, 0.5, 0.8, 0.4), { material: folhas, cor: 'la', y: 1.65, l: 1.8, a: 1.5, p: 2.6 },
    { cor: 0xe6c5a8, y: 2.3, z: 1.6, l: 1, a: 1, p: 0.9 }, { material: folhas, cor: 'la', y: 2.85, z: 1.5, l: 1.1, a: 0.4, p: 0.9 }, ...olhos(0.32, 2.4, 2.07, 0.2)], tipo(0));
  yield* espalhar(grupo, [...pernas(0xe58fa0, 0.7, 0.45, 0.75, 0.42), { cor: 0xf7a8b8, y: 1.3, l: 1.5, a: 1.3, p: 2.4 }, { cor: 0xf7a8b8, y: 1.75, z: 1.5, l: 1.25, a: 1.15, p: 1 },
    { cor: 0xe58fa0, y: 1.6, z: 2.08, l: 0.65, a: 0.42, p: 0.25 }, ...olhos(0.42, 1.95, 2.02, 0.2)], tipo(1));
  yield* espalhar(grupo, [{ cor: 0xf2952e, x: -0.25, y: 0.25, l: 0.14, a: 0.5 }, { cor: 0xf2952e, x: 0.25, y: 0.25, l: 0.14, a: 0.5 }, { cor: 0xffd940, y: 0.95, l: 1, a: 0.95, p: 1.2 },
    { cor: 0xffd940, y: 1.65, z: 0.5, l: 0.75, a: 0.75 }, { cor: 0xf2952e, y: 1.55, z: 0.98, l: 0.36, a: 0.2, p: 0.3 }, { cor: 0xf3c51f, x: -0.56, y: 1, l: 0.16, a: 0.55, p: 0.7 }, { cor: 0xf3c51f, x: 0.56, y: 1, l: 0.16, a: 0.55, p: 0.7 }, ...olhos(0.22, 1.78, 0.89, 0.14)], tipo(2));
  yield;

  // Casinhas de bloco com telhado em degraus
  const pedra = material([255, 255, 255], 0.22);
  const casas = longeDaPista(T, sorte, { quantos: 14, area: 230, folga: 17 }).filter(seco).map((l) => ({ ...encaixar(l), giro: Math.floor(sorte() * 4) * Math.PI / 2, tamanho: 1.15, telha: sorte.um([0xb5493a, 0x4a6fb0, 0x8a5aa8]) }));
  yield* espalhar(grupo, [
    { material: pedra, cor: 0x9a9da6, y: 0.7, l: 9, a: 1.4 }, { material: madeira, cor: 0xd2a066, y: 3.7, l: 8.2, a: 4.8 },
    ...[0, 1, 2, 3].map((n) => ({ material: madeira, cor: 'telha', y: 6.7 + n * 1.2, l: 10 - n * 2.6, a: 1.2, p: 10 })),
    { cor: 0x6d4526, y: 2.9, z: 4.15, l: 1.8, a: 3.2, p: 0.2 },
    ...[-2.6, 2.6].map((x) => ({ cor: 0xbfe9ff, x, y: 4, z: 4.15, l: 1.5, a: 1.5, p: 0.2 })),
    ...[-1, 1].map((n) => ({ cor: 0xbfe9ff, x: n * 4.15, y: 4, l: 0.2, a: 1.6, p: 1.8 })),
  ], casas);

  // Nuvens e sol quadrados
  const nuvens = [];
  for (let i = 0; i < 34; i++) {
    const x = sorte.entre(-420, 420), z = sorte.entre(-420, 420), y = sorte.entre(62, 80), l = sorte.entre(22, 40);
    nuvens.push({ x, y, z, l, a: 5, p: l * 0.6 }, { x: x + l * 0.4, y, z: z + l * 0.3, l: l * 0.6, a: 5.02, p: l * 0.5 });
  }
  repetir(grupo, CUBO, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, fog: true }), nuvens);
  yield;
  const sol = new THREE.Mesh(CUBO, new THREE.MeshBasicMaterial({ color: 0xfff3a0, fog: false }));
  sol.scale.set(46, 46, 4); sol.position.set(230, 210, 330); sol.lookAt(0, 0, 0);
  grupo.add(sol);

  criarPortal(grupo, T, (portal, x) => {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(CUBO, i % 2 ? madeira.clone() : pedra.clone());
      b.material.color.setHex(i % 2 ? 0xb87f48 : 0x9a9da6);
      b.scale.setScalar(2); b.position.set(x, 1 + i * 2, 0); b.castShadow = true;
      portal.add(b);
    }
  }, [0xffffff, 0x2b2d36]);
}
