import * as THREE from 'three';
import { sons } from '../som/som.js';

// Raios irregulares e anéis de arcos côncavos, reunidos em uma malha.
function geometriaTeia() {
  const raios = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + 0.09 * Math.sin(i * 2.4), r = 2.05 + 0.18 * Math.sin(i * 3.1);
    return new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a));
  });
  const posicoes = [], normais = [], indices = [];
  function fio(curva, passos, raio) {
    const tubo = new THREE.TubeGeometry(curva, passos, raio, 5);
    const base = posicoes.length / 3;
    posicoes.push(...tubo.attributes.position.array);
    normais.push(...tubo.attributes.normal.array);
    for (const i of tubo.index.array) indices.push(i + base);
    tubo.dispose();
  }
  raios.forEach((p, i) => {
    fio(new THREE.LineCurve3(new THREE.Vector3(), p), 1, 0.039);
    const seguinte = raios[(i + 1) % raios.length];
    for (const r of [0.26, 0.49, 0.73, 0.97]) {
      const a = p.clone().multiplyScalar(r), b = seguinte.clone().multiplyScalar(r);
      const meio = a.clone().lerp(b, 0.5).multiplyScalar(0.76);
      fio(new THREE.QuadraticBezierCurve3(a, meio, b), 8, 0.033);
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3))
    .setIndex(indices);
}

const geoTeia = geometriaTeia();
const brancoTeia = new THREE.MeshBasicMaterial({ color: 0xfffcf4 });
const geoFio = new THREE.CylinderGeometry(0.042, 0.075, 1, 6);

export function criarSistemaTeias(ctx) {
  const teias = [], fios = new Map();
  const ponto = new THREE.Vector3(), ponta = new THREE.Vector3(), sentido = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);

  function largar(k, saida) {
    const c = { malha: new THREE.Mesh(geoTeia, brancoTeia), dono: k, ...saida, desvios: new WeakMap() };
    ctx.colocar(c, 0.09 + c.h);
    if (teias.length === 12) ctx.grupo.remove(teias.shift().malha);
    ctx.grupo.add(c.malha);
    teias.push(c);
  }

  function prender(k, c, tempo) {
    k.grudado = 1.8;
    k.protegidoAte = tempo + 1.8 + 2;
    k.v = Math.min(k.v, 8);
    if (c.dono.humano || k.humano) sons.teia();
    ctx.soltar(c.malha.position, 0xfffcf4, 10, 8);
  }

  function atualizarFios(k) {
    if (!k.grudado || k.fim) {
      if (fios.has(k)) ctx.grupo.remove(fios.get(k));
      fios.delete(k);
      return;
    }
    if (!fios.has(k)) {
      const g = new THREE.Group();
      k.m.rodas.forEach(() => ctx.peca(g, geoFio, brancoTeia));
      fios.set(k, g);
      ctx.grupo.add(g);
    }
    const sen = Math.sin(k.a), cos = Math.cos(k.a);
    fios.get(k).children.forEach((fio, i) => {
      const { x, y, z } = k.m.rodas[i].parent.position;
      const s = k.s + z * cos + x * sen, d = k.d + z * sen - x * cos;
      ctx.posicao(s, d, y * 0.72 + k.h, ponto);
      ctx.posicao(s - Math.max(0, k.v) * 0.09 - 0.25, d + Math.sign(x) * 0.32, 0.035, ponta);
      sentido.subVectors(ponto, ponta);
      fio.position.copy(ponta).lerp(ponto, 0.5);
      fio.scale.y = sentido.length();
      fio.quaternion.setFromUnitVectors(cima, sentido.normalize());
    });
  }

  function limpar() {
    teias.length = 0;
    fios.clear();
  }

  return { teias, largar, prender, atualizarFios, limpar };
}
