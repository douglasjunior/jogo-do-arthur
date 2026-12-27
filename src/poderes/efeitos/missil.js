import * as THREE from 'three';

const esfera = new THREE.SphereGeometry(1, 16, 10);
const corpo = new THREE.CapsuleGeometry(0.39, 0.84, 5, 16).rotateX(Math.PI / 2);
const bico = new THREE.ConeGeometry(0.37, 0.6, 16).rotateX(Math.PI / 2);
const aleta = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(0.25, -0.75), new THREE.Vector2(0.71, -0.77), new THREE.Vector2(0.36, -0.13),
]), { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2);
const branco = new THREE.MeshLambertMaterial({ color: 0xfffcf1 });
const fogo = new THREE.MeshBasicMaterial({ color: 0xffae43 });
const tintas = new Map();

export function criarMissil(ctx, cor) {
  if (!tintas.has(cor)) tintas.set(cor, new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.25 }));
  const tinta = tintas.get(cor), malha = new THREE.Group();
  ctx.peca(malha, corpo, branco);
  ctx.peca(malha, bico, tinta, 0, 0, 0.66);
  for (let i = 0; i < 4; i++) ctx.peca(malha, aleta, tinta).rotation.z = i * Math.PI / 2;
  const chama = ctx.peca(malha, esfera, fogo, 0, 0, -0.9);
  chama.scale.set(0.18, 0.18, 0.5);
  return { malha, chama };
}

export function moverMissil(ctx, efeito, m, tempo) {
  ctx.colocar(efeito.malha, m, 1);
  if (m.rumo < 0) efeito.malha.rotateY(Math.PI);
  efeito.chama.scale.z = 0.47 + Math.sin(tempo * 47) * 0.13;
}
