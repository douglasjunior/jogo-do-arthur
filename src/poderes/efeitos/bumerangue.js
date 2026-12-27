import * as THREE from 'three';

// Um "V" de pontas redondas, deitado, com as pontas brancas
function braco(de, ate) {
  const forma = new THREE.Shape();
  forma.moveTo(0, 1.05);
  forma.quadraticCurveTo(0.32, 0.95, 0.5, 0.6);
  forma.lineTo(1.62, -1.05);
  forma.quadraticCurveTo(1.72, -1.5, 1.28, -1.42);
  forma.lineTo(0, 0.22);
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.2, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 });
  return geo.translate(0, 0.2, -0.1).scale(de, 1, ate).rotateX(-Math.PI / 2);
}
const direito = braco(1, 1), esquerdo = braco(-1, 1);
const ponta = new THREE.SphereGeometry(0.33, 14, 10).scale(1, 0.62, 1);
const branco = new THREE.MeshLambertMaterial({ color: 0xfffcf1, emissive: 0x555046 });
const tintas = new Map();
function tintaDe(cor) {
  if (!tintas.has(cor)) tintas.set(cor, new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  return tintas.get(cor);
}

export function criarBumerangue(ctx, cor) {
  const malha = new THREE.Group(), inclina = new THREE.Group(), gira = new THREE.Group();
  // Inclinado para trás, dá para ver o "V" girando de dentro do kart
  inclina.rotation.x = -0.75;
  inclina.scale.setScalar(1.2);
  malha.add(inclina.add(gira));
  ctx.peca(gira, direito, tintaDe(cor));
  ctx.peca(gira, esquerdo, tintaDe(cor));
  for (const x of [-1.42, 1.42]) ctx.peca(gira, ponta, branco, x, 0, 1.02);
  return { malha, gira };
}

export function moverBumerangue(ctx, efeito, b, tempo) {
  ctx.colocar(efeito.malha, b, 1.5);
  efeito.gira.rotation.y = -tempo * 17;
}
