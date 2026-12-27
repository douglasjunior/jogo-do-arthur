// Pinturas do roqueiro: chamas para a pele e para o kart, e o raio do capô.
import * as THREE from 'three';

const emHex = (n) => `#${n.toString(16).padStart(6, '0')}`;
function criarTextura(l, a, pintar) {
  const tela = document.createElement('canvas');
  tela.width = l; tela.height = a;
  pintar(tela.getContext('2d'));
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Labaredas que saem de y = 0 e descem até "alturas", em toda a largura
function labaredas(x, largura, alturas, corDela, contorno) {
  const passo = largura / alturas.length;
  x.beginPath();
  x.moveTo(-passo, -40);
  x.lineTo(-passo, 10);
  for (let i = -1; i <= alturas.length; i++) {
    const a = alturas[(i + alturas.length) % alturas.length], e = i * passo;
    // Cada língua de fogo é uma curva em S, com a ponta caída para o lado
    x.bezierCurveTo(e + passo * 0.05, a * 0.45, e + passo * 0.42, a * 0.55, e + passo * 0.22, a);
    x.bezierCurveTo(e + passo * 0.95, a * 0.72, e + passo * 0.62, a * 0.3, e + passo, 10);
  }
  x.lineTo(largura + passo, -40);
  x.closePath();
  x.fillStyle = corDela; x.fill();
  if (contorno) { x.strokeStyle = contorno; x.lineWidth = 7; x.lineJoin = 'round'; x.stroke(); }
}
function fogo(x, largura, alturas, contorno) {
  labaredas(x, largura, alturas, '#d9281c', contorno);
  labaredas(x, largura, alturas.map((a) => a * 0.74), '#ff7a1c');
  labaredas(x, largura, alturas.map((a) => a * 0.46), '#ffd23c');
}

// Tatuagem: as chamas nascem no punho (em cima, na pintura) e sobem pelo braço ou pela mão
const peles = new Map();
export function chamasNaPele(pele) {
  if (!peles.has(pele)) peles.set(pele, new THREE.MeshLambertMaterial({ map: criarTextura(512, 256, (x) => {
    x.fillStyle = emHex(pele); x.fillRect(0, 0, 512, 256);
    fogo(x, 512, [205, 160, 215, 175, 200, 150], '#1d1416');
  }) }));
  return peles.get(pele);
}

// Chamas nas laterais do kart, da frente para trás
const portas = new Map();
export function chamasNaPorta(lado) {
  if (!portas.has(lado)) portas.set(lado, new THREE.MeshLambertMaterial({ transparent: true, map: criarTextura(1024, 156, (x) => {
    if (lado > 0) { x.translate(0, 156); x.rotate(-Math.PI / 2); } else { x.translate(1024, 0); x.rotate(Math.PI / 2); }
    fogo(x, 156, [900, 640, 980, 560]);
  }) }));
  return portas.get(lado);
}

// Adesivo do capô: um raio dentro de uma estrela
export const desenhoDoRaio = () => criarTextura(256, 256, (x) => {
  x.lineJoin = 'round';
  x.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 62 : 118, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(128 + Math.cos(a) * r, 134 + Math.sin(a) * r); }
  x.closePath();
  x.fillStyle = '#d8262c'; x.fill();
  x.strokeStyle = '#f2f4fa'; x.lineWidth = 9; x.stroke();
  x.beginPath();
  for (const [a, b] of [[150, 40], [84, 146], [124, 146], [104, 226], [176, 112], [134, 112]]) x.lineTo(a, b);
  x.closePath();
  x.strokeStyle = '#17171d'; x.lineWidth = 14; x.stroke();
  x.fillStyle = '#ffd93b'; x.fill();
});
