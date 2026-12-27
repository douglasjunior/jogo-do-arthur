import * as THREE from 'three';
import { caixa, peca } from './pecas.js';

// Faróis acesos: lente brilhando, clarão em volta e facho de luz no chão
// A textura é toda branca e só a transparência muda, conta feita ponto a ponto:
// assim o degradê fica liso, sem pontinhos, em qualquer aparelho. A cor vem do material.
function texturaDeLuz(l, a, forca) {
  const dados = new Uint8Array(l * a * 4).fill(255);
  for (let y = 0; y < a; y++)
    for (let x = 0; x < l; x++)
      dados[(y * l + x) * 4 + 3] = Math.round(255 * forca((x + 0.5) / l, (y + 0.5) / a));
  const t = new THREE.DataTexture(dados, l, a);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const macio = (v) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
const texturaClarao = texturaDeLuz(128, 128, (x, y) => macio(1 - Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.6);
// No facho, y = 0 fica junto do kart e y = 1 é a ponta; ele abre e some aos poucos
const texturaFacho = texturaDeLuz(128, 256, (x, y) =>
  macio(1 - Math.abs(x - 0.5) / (0.16 + 0.32 * y)) * macio(y / 0.08) * macio(1 - y));

const luzes = new Map(); // uma luz pronta para cada cor
function materiaisDeLuz(corDaLuz) {
  if (luzes.has(corDaLuz)) return luzes.get(corDaLuz);
  const comum = { color: corDaLuz, transparent: true, depthWrite: false, fog: false };
  const luz = {
    lente: new THREE.MeshBasicMaterial({ color: new THREE.Color(corDaLuz).lerp(new THREE.Color(0xffffff), 0.35) }),
    clarao: new THREE.SpriteMaterial({ map: texturaClarao, ...comum }),
    // O deslocamento evita que o facho "brigue" com o asfalto e pisque
    facho: new THREE.MeshBasicMaterial({ map: texturaFacho, opacity: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...comum }),
  };
  luzes.set(corDaLuz, luz);
  return luz;
}
const chaoDoFacho = new THREE.PlaneGeometry(3.4, 8).rotateX(-Math.PI / 2).rotateY(Math.PI);

export function acenderFarois(g, corpo, corDaLuz = 0xffe878) {
  const luz = materiaisDeLuz(corDaLuz);
  for (const x of [-0.55, 0.55]) {
    peca(corpo, caixa(0.46, 0.46, 0.1), 0x3c4260, x, 0.98, 1.79);
    const lente = peca(corpo, caixa(0.36, 0.36, 0.12), 0xffffff, x, 0.98, 1.83);
    lente.material = luz.lente;
    lente.castShadow = false;
    const brilho = new THREE.Sprite(luz.clarao);
    brilho.position.set(x, 0.98, 2.0);
    brilho.scale.setScalar(1.25);
    corpo.add(brilho);
    const facho = new THREE.Mesh(chaoDoFacho, luz.facho);
    facho.position.set(x * 1.3, 0.09, 6.1);
    g.add(facho);
  }
}
