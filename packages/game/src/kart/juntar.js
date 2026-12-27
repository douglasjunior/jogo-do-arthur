// Deixa o boneco leve: junta as pecinhas que andam sempre juntas em poucas malhas grandes.
// Desenhar uma malha grande é muito mais rápido do que desenhar cem pequenas.
import * as THREE from 'three';
import { formaLeve } from './leve.js';

const lisa = new THREE.MeshLambertMaterial({ vertexColors: true }); // a cor de cada peça vai nos pontos dela
const ehLisa = (m) => m.isMeshLambertMaterial && !m.map && !m.vertexColors && !m.transparent && m.side === THREE.FrontSide && !m.emissive.getHex();

// As funções com * são feitas aos pouquinhos: param em cada "yield" e continuam depois.
// Assim o jogo monta um personagem entre um quadro e outro, sem travar a imagem nem o som
function* unir(pecas, material) {
  const medidas = { position: 3, normal: 3, ...(material.map ? { uv: 2 } : {}), ...(material.vertexColors ? { color: 3 } : {}) };
  const nomes = Object.keys(medidas), caixas = [];
  let pontos = 0, cantos = 0;
  for (const { geo } of pecas) { pontos += geo.attributes.position.count; cantos += (geo.index ?? geo.attributes.position).count; }
  const dados = Object.fromEntries(nomes.map((n) => [n, new Float32Array(pontos * medidas[n])])), faces = new Uint32Array(cantos);
  let inicio = 0, f = 0;
  for (const { geo, matriz, cor } of pecas) {
    const g = geo.clone().applyMatrix4(matriz), total = g.attributes.position.count;
    for (const n of nomes) {
      if (n === 'color' && cor) for (let i = inicio * 3; i < (inicio + total) * 3; i += 3) { dados.color[i] = cor.r; dados.color[i + 1] = cor.g; dados.color[i + 2] = cor.b; }
      else dados[n].set(g.attributes[n].array, inicio * medidas[n]);
    }
    if (g.index) for (const i of g.index.array) faces[f++] = inicio + i;
    else for (let i = 0; i < total; i++) faces[f++] = inicio + i;
    inicio += total;
    g.computeBoundingBox();
    caixas.push(g.boundingBox);
    yield;
  }
  const junta = new THREE.BufferGeometry();
  for (const n of nomes) junta.setAttribute(n, new THREE.BufferAttribute(dados[n], medidas[n]));
  junta.setIndex(new THREE.BufferAttribute(pontos > 65535 ? faces : new Uint16Array(faces), 1));
  junta.userData.caixas = caixas; // o tamanho de cada peça, para a cambalhota não encostar no chão
  return junta;
}

// "moveis" são as partes que se mexem sozinhas: as peças de cada uma continuam acompanhando só ela
function* juntarPecas(raiz, moveis) {
  raiz.updateMatrixWorld(true);
  const grupos = new Map(), inversas = new Map(moveis.map((m) => [m, m.matrixWorld.clone().invert()]));
  const tamanho = new THREE.Vector3(), tiradas = [];
  raiz.traverse((m) => { if (m.isMesh && m.material.depthWrite) tiradas.push(m); });
  for (const m of tiradas) {
    let dono = m.parent;
    while (!inversas.has(dono)) dono = dono.parent;
    const plana = ehLisa(m.material), material = plana ? lisa : m.material;
    const chave = `${dono.uuid} ${material.uuid} ${m.castShadow}`;
    if (!grupos.has(chave)) grupos.set(chave, { dono, material, sombra: m.castShadow, pecas: [] });
    grupos.get(chave).pecas.push({ geo: formaLeve(m.geometry, tamanho.setFromMatrixScale(m.matrixWorld)), cor: plana ? m.material.color : null, matriz: inversas.get(dono).clone().multiply(m.matrixWorld) });
    yield;
  }
  tiradas.forEach((m) => m.removeFromParent());
  for (const { dono, material, sombra, pecas } of grupos.values()) {
    const m = new THREE.Mesh(yield* unir(pecas, material), material);
    m.castShadow = sombra;
    dono.add(m);
  }
  // Grupos que ficaram vazios só dariam trabalho
  const vazios = [];
  raiz.traverse((g) => { if (g.isGroup && !g.children.length && !inversas.has(g)) vazios.push(g); });
  vazios.forEach((g) => g.removeFromParent());
}

// Monta cada personagem uma vez só; depois entrega cópias, que dividem as mesmas malhas.
// "montar" devolve { grupo, ...partes }; as partes podem ser listas
export function comMolde(montar) {
  const moldes = new Map(), obras = new Map(); // prontos e em construção
  function* construir(h) {
    const molde = montar(h), partes = Object.values(molde).flat();
    yield;
    yield* juntarPecas(molde.grupo, partes);
    partes.forEach((p, i) => { p.name = `parte${i}`; });
    moldes.set(h, molde);
    obras.delete(h);
  }
  // Trabalha no molde até a hora marcada. Devolve true quando ele está pronto
  function adiantar(h, ate) {
    if (!moldes.has(h) && !obras.has(h)) obras.set(h, construir(h));
    while (!moldes.has(h) && performance.now() < ate) obras.get(h).next();
    return moldes.has(h);
  }
  function entregar(h) {
    adiantar(h, Infinity);
    const { grupo: original, ...outras } = moldes.get(h), grupo = original.clone(true);
    const achar = (p) => grupo.getObjectByName(p.name);
    return { grupo, ...Object.fromEntries(Object.entries(outras).map(([nome, p]) => [nome, Array.isArray(p) ? p.map(achar) : achar(p)])) };
  }
  return Object.assign(entregar, { adiantar, pronto: (h) => moldes.has(h), molde: (h) => moldes.get(h)?.grupo });
}
