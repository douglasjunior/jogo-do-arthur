import * as THREE from 'three';
import { RoundedBoxGeometry } from 'rounded-box';
import { chamasNaPele } from './pinturas-rock.js';

const geos = new Map(), mats = new Map();
export const caixa = (x, y, z) => {
  const k = `${x},${y},${z}`;
  if (!geos.has(k)) geos.set(k, new RoundedBoxGeometry(x, y, z, Math.min(x, y, z) < 0.2 ? 1 : 2, Math.min(x, y, z) * 0.22));
  return geos.get(k);
};
export const cor = (c) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c }));
  return mats.get(c);
};
export const cilindro = new THREE.CylinderGeometry(1, 1, 1, 40).rotateZ(Math.PI / 2);
export const bola = new THREE.SphereGeometry(1, 28, 20);
export const touca = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
export const capsula = new THREE.CapsuleGeometry(1, 3, 8, 18);
export const anel = new THREE.TorusGeometry(1, 0.3, 12, 32);
export const tiraFina = new THREE.TorusGeometry(1, 0.06, 10, 40);
export const aro = new THREE.TorusGeometry(1, 0.15, 12, 36);
export const sorriso = new THREE.TorusGeometry(0.2, 0.045, 10, 20, Math.PI).rotateZ(Math.PI);

export function peca(pai, geo, c, x, y, z) {
  const m = new THREE.Mesh(geo, cor(c));
  m.position.set(x, y, z);
  m.castShadow = true;
  pai.add(m);
  return m;
}

// Liga dois pontos com um braço ou uma perna
const EIXO_Y = new THREE.Vector3(0, 1, 0);
export function membro(pai, h, corDele, de, ate, grossura) {
  const a = new THREE.Vector3(...de), b = new THREE.Vector3(...ate), meio = a.clone().add(b).multiplyScalar(0.5);
  const sentido = b.sub(a), tam = sentido.length();
  const m = peca(pai, h.redondo ? capsula : caixa(1, 1, 1), corDele, meio.x, meio.y, meio.z);
  if (h.redondo) m.scale.set(grossura, tam / 3, grossura);
  else m.scale.set(grossura * 1.8, tam + grossura, grossura * 1.8);
  m.quaternion.setFromUnitVectors(EIXO_Y, sentido.normalize());
  return m;
}

// Rolinho de pelo no fim da manga
export const punhoDePelo = (pai, corDele, x, y, z) => peca(pai, bola, corDele, x, y, z).scale.setScalar(0.235);

// Quem tem tatuagem ganha chamas pintadas na pele dos antebraços e das mãos
export function tatuar(m, h) {
  if (h.tatuagem) m.material = chamasNaPele(h.cores.pele);
  return m;
}

// Tamanho do corpo: quanto a cabeça e os ombros sobem, quanto os ombros abrem,
// a grossura dos braços e das pernas e o tamanho da cabeça
export const porteDe = (h) => ({ alto: 0, largo: 0, grosso: 1, cabeca: 1, ...h.porte });

// Braços até o volante e pernas dobradas para dentro do kart (iguais para todos).
// Devolve o braço direito em separado, para ele poder soltar o volante
export function bracosEPernas(p, h) {
  const c = h.cores, calca = c.calca ?? (h.antenas ? c.detalhe : c.roupa);
  const antebraco = h.mangaCurta ? c.pele : c.roupa;
  const punho = h.ptero || h.spino ? [0.47, 0.66, 0.74] : [0.45, 0.66, 0.92];
  const { alto, largo, grosso } = porteDe(h);
  const direito = new THREE.Group();
  p.add(direito);
  for (const x of [-1, 1]) {
    const pai = x < 0 ? direito : p, cotovelo = [x * (0.62 + largo), 0.6 + alto * 0.3, 0.5];
    membro(pai, h, c.roupa, [x * (0.56 + largo), 0.88 + alto * 0.7, 0.05], cotovelo, 0.17 * grosso);
    tatuar(membro(pai, h, antebraco, cotovelo, [x * punho[0], punho[1], punho[2]], 0.15 * grosso), h);
    if (c.pelo) punhoDePelo(pai, c.pelo, x * punho[0] * 1.06, punho[1], punho[2] - 0.13);
    membro(p, h, calca, [x * 0.24, 0.16, 0.05], [x * 0.3, 0.36, 0.6], 0.21 * grosso);
    membro(p, h, calca, [x * 0.3, 0.36, 0.6], [x * 0.3, 0.05, 1.0], 0.19 * grosso);
  }
  return direito;
}
