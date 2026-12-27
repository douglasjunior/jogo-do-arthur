import * as THREE from 'three';
import { sons } from '../../som/som.js';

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

export function criarCaixas(ctx) {
  const ponto = new THREE.Vector3();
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
    return malha;
  }

  const prontas = Array.from({ length: 24 }, () => criarCaixa(false));

  function posicao(c, tempo, destino) {
    ctx.posicao(c.s, c.d, 2 + (c.h ?? 0) + Math.sin(tempo * 3 + c.d) * 0.28, destino);
    return destino;
  }

  function animar(c, malha, tempo) {
    posicao(c, tempo, malha.position);
    malha.rotation.set(0.2, tempo * 1.6 + c.d, 0.2);
  }

  function faiscas(p) {
    for (const cor of CORES_CAIXA) ctx.soltar(p, cor, 5, 14);
  }

  function pegar(k, e, tempo) {
    faiscas(posicao(e, tempo, ponto));
    if (k.local) sons.caixa();
  }

  return { prontas, criarCaixa, animar, faiscas, pegar };
}
