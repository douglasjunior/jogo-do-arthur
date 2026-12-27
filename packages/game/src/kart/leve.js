// Cada forma redonda ganha só os lados que o tamanho dela pede: um pontinho de brilho no olho
// não precisa dos mesmos polígonos de uma barriga. De longe e de perto, a diferença não aparece.
import * as THREE from 'three';
import { bola, touca, capsula, cilindro, anel, tiraFina, aro } from './pecas.js';

const ERRO = 0.007; // o quanto a beirada pode fugir da curva perfeita; cerca de um pixel na tela
const ladosPara = (raio, max) => {
  const n = raio > ERRO ? Math.PI / Math.acos(1 - ERRO / raio) : 0;
  return Math.min(max, Math.max(8, 2 * Math.ceil(n / 2)));
};
const rosca = (grossura, voltaMax, tuboMax) => [(e) => Math.max(e.x, e.y), voltaMax,
  (n, raio) => new THREE.TorusGeometry(1, grossura, Math.max(6, ladosPara(raio * grossura, tuboMax)), n)];
const maior = (e) => Math.max(e.x, e.y, e.z);

// Para cada forma: como medir o raio, o máximo de lados e como refazer
const FORMAS = new Map([
  [bola, [maior, 28, (n) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7))]],
  [touca, [maior, 28, (n) => new THREE.SphereGeometry(1, n, Math.round(n * 0.45), 0, Math.PI * 2, 0, Math.PI / 2)]],
  [capsula, [(e) => Math.max(e.x, e.z), 18, (n) => new THREE.CapsuleGeometry(1, 3, Math.max(3, Math.round(n / 4)), n)]],
  [cilindro, [(e) => Math.max(e.y, e.z), 40, (n) => new THREE.CylinderGeometry(1, 1, 1, n).rotateZ(Math.PI / 2)]],
  [anel, rosca(0.3, 32, 12)],
  [tiraFina, rosca(0.06, 40, 10)],
  [aro, rosca(0.15, 36, 12)],
]);
const prontas = new Map();

// "tamanho" é o quanto a peça foi esticada em cada direção
export function formaLeve(geo, tamanho) {
  if (!FORMAS.has(geo)) return geo;
  const [medir, max, refazer] = FORMAS.get(geo), raio = medir(tamanho), n = ladosPara(raio, max);
  const chave = `${geo.uuid} ${n} ${geo.type === 'TorusGeometry' ? raio.toFixed(1) : ''}`;
  if (!prontas.has(chave)) prontas.set(chave, refazer(n, raio));
  return prontas.get(chave);
}
