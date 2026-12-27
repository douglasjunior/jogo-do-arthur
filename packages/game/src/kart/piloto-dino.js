// Menino com fantasia de Tiranossauro Rex: o rosto aparece dentro da boca aberta da touca.
import * as THREE from 'three';
import { cor, peca, bola, touca, capsula } from './pecas.js';

const MARFIM = 0xfff6dc, BOCA = 0x8f2238;
const cone = new THREE.ConeGeometry(1, 1, 8);

// Junta vários dentes ou garras em uma peça só. Cada um: [x, y, z, tamanho, giro em x, giro em z]
export function pontas(lista, grossura = 0.42) {
  const partes = lista.map(([x, y, z, t, gx = 0, gz = 0]) => {
    const g = cone.toNonIndexed();
    return g.scale(t * grossura, t, t * grossura).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(gx, 0, gz))).translate(x, y, z);
  });
  const geo = new THREE.BufferGeometry();
  for (const nome of ['position', 'normal'])
    geo.setAttribute(nome, new THREE.Float32BufferAttribute(partes.flatMap((g) => [...g.attributes[nome].array]), 3));
  return geo;
}

// Capuz: uma bola com um buraco redondo na frente (+Z), por onde aparece o rosto
const ABERTURA = 0.86;
const capuz = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, ABERTURA, Math.PI - ABERTURA).rotateX(Math.PI / 2);
const beirada = new THREE.TorusGeometry(Math.sin(ABERTURA), 0.075, 8, 30).translate(0, 0, Math.cos(ABERTURA));
const forro = new THREE.MeshLambertMaterial({ color: BOCA, side: THREE.BackSide });

const emArco = (n, abre, fazer) => Array.from({ length: n }, (_, i) => fazer(((i / (n - 1)) * 2 - 1) * abre));
// As presas são os dentes maiores
const CIMA = [0.15, 0.19, 0.17, 0.29, 0.18, 0.15, 0.18, 0.29, 0.17, 0.19, 0.15], BAIXO = [0.15, 0.24, 0.15, 0.14, 0.15, 0.24, 0.15];
const dentesDeCima = pontas(emArco(CIMA.length, 1.6, (a) => [Math.sin(a) * 0.6, 0, 0.4 + Math.cos(a) * 1.06]).map((d, i) => [d[0], 0.44 - CIMA[i] / 2, d[2], CIMA[i], Math.PI]));
const dentesDeBaixo = pontas(emArco(BAIXO.length, 1.25, (a) => [Math.sin(a) * 0.5, 0, 0.36 + Math.cos(a) * 0.82]).map((d, i) => [d[0], -0.5 + BAIXO[i] / 2, d[2], BAIXO[i]]));

// Garra curvada: nasce na ponta do dedo (+Z) e entorta para baixo
export const garra = new THREE.ConeGeometry(0.085, 0.3, 8, 4).translate(0, 0.15, 0);
{
  const p = garra.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 1.7 * p.getY(i) ** 2);
  garra.rotateX(Math.PI / 2).computeVertexNormals();
}

// Mão de dinossauro: dedos gordinhos, cada um com a sua garra. O T-Rex tem dois; os outros, três
export function maoDeDino(pai, h, x, y, z) {
  const mao = new THREE.Group();
  mao.position.set(x, y, z);
  pai.add(mao);
  peca(mao, bola, h.cores.detalhe, 0, 0, 0).scale.set(0.2, 0.19, 0.2);
  for (const lado of h.raptor || h.ptero || h.spino ? [-1.25, 0, 1.25] : [-1, 1]) {
    const dedo = new THREE.Group();
    dedo.position.set(lado * 0.1, 0.03, 0.12);
    dedo.rotation.set(0.35, lado * 0.28, 0);
    mao.add(dedo);
    peca(dedo, bola, h.cores.detalhe, 0, 0, 0.06).scale.set(0.1, 0.105, 0.17);
    peca(dedo, garra, h.cores.garra ?? MARFIM, 0, 0.01, 0.17);
  }
  return mao;
}

// Ponto na pele do rosto, para os traços acompanharem a curva dele
const naPele = (x, y, fora = 0) => new THREE.Vector3(x, y, 0.08 + fora + 0.58 * Math.sqrt(1 - (x / 0.64) ** 2 - ((y + 0.04) / 0.6) ** 2));
const traco = (pontos, grossura, fora) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos.map(([x, y]) => naPele(x, y, fora))), 14, grossura, 6);
// Cara de sapeca: sorriso torto, que sobe de um lado só, e sobrancelhas inclinadas, uma mais alta
const SORRISO = [[-0.17, -0.25], [-0.07, -0.305], [0.06, -0.3], [0.17, -0.235], [0.25, -0.13]];
const sorrisoTorto = traco(SORRISO, 0.027, 0.01);
const covinha = traco([[0.215, -0.105], [0.255, -0.115], [0.285, -0.15]], 0.017, 0.008);
const sobrancelhas = [
  traco([[-0.36, 0.2], [-0.23, 0.185], [-0.09, 0.125]], 0.032, 0.025),
  traco([[0.09, 0.165], [0.22, 0.25], [0.37, 0.25]], 0.032, 0.025),
];
const dentinho = pontas([[...naPele(0.12, -0.325, 0.035).toArray(), 0.12, Math.PI]]);

export function pilotoDino(p, cabeca, h) {
  const c = h.cores;
  const oval = (pai, corDele, x, y, z, l, a, f) => {
    const m = peca(pai, bola, corDele, x, y, z);
    m.scale.set(l, a, f);
    return m;
  };
  // Corpo da fantasia, com a barriga clara listrada
  oval(p, c.roupa, 0, 0.6, 0, 0.6, 0.64, 0.48);
  oval(p, c.barriga, 0, 0.58, 0.2, 0.4, 0.53, 0.35);
  for (const [y, l] of [[0.36, 0.09], [0.56, 0.1], [0.76, 0.09]]) {
    const risca = peca(p, capsula, c.enfeite, 0, y, y === 0.56 ? 0.545 : 0.515);
    risca.scale.set(0.022, l, 0.022);
    risca.rotation.z = Math.PI / 2;
  }
  for (const x of [-1, 1]) oval(p, c.roupa, x * 0.56, 0.86, 0.05, 0.22, 0.22, 0.22);

  // Rosto do menino
  oval(cabeca, c.pele, 0, -0.04, 0.08, 0.64, 0.6, 0.58);
  oval(cabeca, c.pele, 0, -0.1, 0.67, 0.08, 0.07, 0.07);
  for (const x of [-1, 1]) {
    oval(cabeca, 0xffffff, x * 0.21, 0.01, 0.6, 0.105, 0.115, 0.05);
    // Olhando de lado, com a pálpebra um pouco caída
    oval(cabeca, 0x1c1c2e, x * 0.21 + 0.03, 0, 0.64, 0.062, 0.085, 0.03);
    oval(cabeca, 0xffffff, x * 0.21 + 0.05, 0.035, 0.668, 0.02, 0.025, 0.012);
    oval(cabeca, c.pele, x * 0.21, x < 0 ? 0.095 : 0.115, 0.605, 0.125, 0.06, 0.075).rotation.z = x * 0.25;
    oval(cabeca, 0xff9d8a, x * 0.38, -0.15, 0.53, 0.085, 0.055, 0.04);
  }
  sobrancelhas.forEach((geo) => peca(cabeca, geo, c.cabelo, 0, 0, 0));
  peca(cabeca, sorrisoTorto, 0x7a2230, 0, 0, 0);
  peca(cabeca, covinha, 0x7a2230, 0, 0, 0);
  peca(cabeca, dentinho, 0xffffff, 0, 0, 0);
  for (const [x, giro] of [[-0.17, 0.5], [0.02, 0.1], [0.2, -0.45]]) oval(cabeca, c.cabelo, x, 0.36, 0.53, 0.13, 0.15, 0.1).rotation.z = giro;

  // Touca: capuz, forro da boca e beirada
  peca(cabeca, capuz, c.roupa, 0, 0.03, -0.02).scale.setScalar(0.86);
  const dentro = new THREE.Mesh(capuz, forro);
  dentro.position.set(0, 0.03, -0.02);
  dentro.scale.setScalar(0.835);
  cabeca.add(dentro);
  peca(cabeca, beirada, c.roupa, 0, 0.03, -0.02).scale.setScalar(0.86);

  // Focinho por cima da testa, com o céu da boca, as narinas e os dentes
  const focinho = new THREE.Group();
  focinho.position.set(0, -0.03, 0);
  focinho.rotation.x = -0.13;
  cabeca.add(focinho);
  peca(focinho, touca, c.roupa, 0, 0.42, 0.38).scale.set(0.72, 0.42, 1.22);
  oval(focinho, BOCA, 0, 0.42, 0.38, 0.69, 0.03, 1.18);
  oval(focinho, c.roupa, 0, 0.63, 1.06, 0.42, 0.2, 0.47);
  for (const x of [-1, 1]) {
    oval(focinho, c.roupa, x * 0.19, 0.75, 1.32, 0.13, 0.1, 0.15);
    oval(focinho, c.enfeite, x * 0.2, 0.76, 1.44, 0.055, 0.045, 0.04);
    // Rugas de bravo no focinho
    for (const [y, z] of [[0.84, 1.02], [0.86, 0.86], [0.88, 0.7]]) oval(focinho, c.detalhe, x * 0.13, y, z, 0.13, 0.035, 0.045).rotation.z = x * 0.45;
    // Olhos do dinossauro, meio cobertos pela testa brava
    oval(focinho, c.roupa, x * 0.42, 0.86, 0.2, 0.25, 0.24, 0.25);
    oval(focinho, 0xffd21f, x * 0.45, 0.88, 0.33, 0.165, 0.16, 0.15);
    oval(focinho, 0x1c1c2e, x * 0.44, 0.87, 0.46, 0.035, 0.11, 0.04);
    oval(focinho, c.detalhe, x * 0.42, 1, 0.36, 0.25, 0.085, 0.2).rotation.z = x * 0.42;
  }
  peca(focinho, dentesDeCima, MARFIM, 0, 0, 0);

  // Queixo do dinossauro
  oval(cabeca, c.roupa, 0, -0.61, 0.34, 0.62, 0.17, 0.94);
  oval(cabeca, BOCA, 0, -0.51, 0.36, 0.53, 0.07, 0.83);
  peca(cabeca, dentesDeBaixo, MARFIM, 0, 0, 0);

  // Pontinhas nas costas da touca
  for (const [y, z, t] of [[0.8, -0.44, 0.2], [0.44, -0.76, 0.23], [0.02, -0.88, 0.21], [-0.4, -0.76, 0.17]])
    oval(cabeca, c.enfeite, 0, y, z, 0.1, t, t);
}

// Boca com dentes no para-choque, para o kart também parecer um dinossauro
export function bocaNoParachoque(corpo) {
  const dentes = [];
  for (let i = 0; i < 9; i++) dentes.push([-0.96 + i * 0.24, 0.63, 2.21, 0.17, Math.PI]);
  for (let i = 0; i < 8; i++) dentes.push([-0.84 + i * 0.24, 0.49, 2.21, 0.15]);
  const boca = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 0.32), cor(BOCA));
  boca.position.set(0, 0.56, 2.182);
  corpo.add(boca);
  peca(corpo, pontas(dentes), MARFIM, 0, 0, 0);
}
