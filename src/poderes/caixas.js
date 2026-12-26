import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { sons } from '../som/som.js';
import { derrubar, PULO } from './transformacoes.js';

const TAMANHO_CAIXA = 1.25; // a armadilha tem o mesmo tamanho, para se disfarçar
const CORES_CAIXA = [0xb881ff, 0xffd95c, 0x7af8de, 0xff87be];

// As peças compartilham as geometrias e os materiais durante todas as corridas.
const cubo = new THREE.BoxGeometry(1.8, 1.8, 1.8), arestas = new THREE.EdgesGeometry(cubo);
const roxo = new THREE.MeshLambertMaterial({ color: 0x8d45f2, emissive: 0x4a1a9c, emissiveIntensity: 0.55 });
const brilho = new THREE.LineBasicMaterial({ color: 0xf0d3ff });
const estrela = Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5, r = i % 2 ? 0.33 : 0.72;
  return new THREE.Vector2(-Math.sin(a) * r, Math.cos(a) * r);
});
const geoEstrela = new THREE.ExtrudeGeometry(new THREE.Shape(estrela), { depth: 0.14, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 1 });
// Uma estrela em relevo em cada lado da caixa, todas numa peça só
const estrelasDaCaixa = (emPe) => {
  const lados = [0, 1, 2, 3].map((n) => geoEstrela.clone().rotateZ(emPe ? 0 : Math.PI).translate(0, 0, 0.86).rotateY(n * Math.PI / 2));
  const geo = new THREE.BufferGeometry();
  for (const nome of ['position', 'normal'])
    geo.setAttribute(nome, new THREE.Float32BufferAttribute(lados.flatMap((l) => [...l.attributes[nome].array]), 3));
  return geo;
};
const estrelasCertas = estrelasDaCaixa(true), estrelasViradas = estrelasDaCaixa(false);
const amarelo = new THREE.MeshLambertMaterial({ color: 0xffde51, emissive: 0xc46d16, emissiveIntensity: 0.4 });
const esfera = new THREE.SphereGeometry(1, 16, 10);
const rostoEscuro = new THREE.MeshBasicMaterial({ color: 0x502b48 });
const curvaSorriso = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-0.13, -0.055, 0), new THREE.Vector3(0.015, -0.22, 0), new THREE.Vector3(0.14, -0.055, 0));
const geoSorriso = new THREE.TubeGeometry(curvaSorriso, 12, 0.024, 6);

export function criarSistemaCaixas(ctx) {
  const caixas = [], mapaCaixas = [], armadilhas = [];

  function criarCaixa(falsa) {
    const malha = new THREE.Group();
    malha.scale.setScalar(TAMANHO_CAIXA);
    ctx.peca(malha, cubo, roxo);
    malha.add(new THREE.LineSegments(arestas, brilho));
    ctx.peca(malha, falsa ? estrelasViradas : estrelasCertas, amarelo);
    // A armadilha se entrega de perto: estrela de cabeça para baixo e carinha sapeca
    for (let n = 0; falsa && n < 4; n++) {
      const rosto = new THREE.Group();
      rosto.rotation.y = n * Math.PI / 2;
      malha.add(rosto);
      for (const sinal of [-1, 1]) {
        const olho = ctx.peca(rosto, esfera, rostoEscuro, sinal * 0.12, 0.08, 1.05);
        olho.scale.set(0.035, 0.075, 0.025);
        olho.rotation.z = sinal * 0.67;
      }
      ctx.peca(rosto, geoSorriso, rostoEscuro, 0, 0, 1.055).scale.setScalar(1.25);
    }
    return { malha };
  }

  // Quatro fileiras de seis, no mesmo ponto da volta em qualquer pista
  for (const fracao of [0.115, 0.34, 0.58, 0.765])
    for (const lado of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) mapaCaixas.push({ ...criarCaixa(false), fracao, lado, some: 0 });

  function animarCaixa(c, tempo) {
    ctx.posicao(c.s, c.d, 2 + (c.h ?? 0) + Math.sin(tempo * 3 + c.d) * 0.28, c.malha.position);
    c.malha.rotation.set(0.2, tempo * 1.6 + c.d, 0.2);
  }

  function animarCaixas(tempo) {
    for (const c of caixas) {
      c.malha.visible = c.some <= tempo;
      animarCaixa(c, tempo);
    }
    for (const c of armadilhas) animarCaixa(c, tempo);
  }

  function preparar(tempo) {
    caixas.push(...mapaCaixas);
    caixas.forEach((c) => { c.some = 0; c.s = c.fracao * P.COMPRIMENTO; c.d = c.lado * P.MEIA_ESTRADA * 0.31; });
    ctx.grupo.add(...caixas.map((c) => c.malha));
    animarCaixas(tempo);
  }

  function pegar(k, c, tempo) {
    c.some = tempo + 5;
    c.malha.visible = false;
    for (const cor of CORES_CAIXA) ctx.soltar(c.malha.position, cor, 5, 14);
    if (k.humano) sons.caixa();
    if (!k.poder && !k.sorteio) k.sorteio = tempo + 0.8;
  }

  function largarArmadilha(k, saida, tempo) {
    const c = { ...criarCaixa(true), dono: k, ...saida, desvios: new WeakMap() };
    animarCaixa(c, tempo);
    if (armadilhas.length === 8) ctx.grupo.remove(armadilhas.shift().malha);
    ctx.grupo.add(c.malha);
    armadilhas.push(c);
  }

  function virarDeCabeca(k, c, tempo, salto = PULO) {
    derrubar(k, tempo, salto);
    if (c.dono.humano || k.humano) sons.armadilha();
    for (const cor of CORES_CAIXA) ctx.soltar(c.malha.position, cor, 5, 14);
  }

  function limpar() {
    caixas.length = armadilhas.length = 0;
  }

  return { caixas, armadilhas, animarCaixas, preparar, pegar, largarArmadilha, virarDeCabeca, limpar };
}
