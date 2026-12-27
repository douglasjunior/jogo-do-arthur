// Em dupla, uma etiqueta discreta flutua em cima de cada jogador. Só o outro vê: na própria tela ela não aparece.
import * as THREE from 'three';
import { cena } from '../mundo/cena.js';
import { escalaGigante } from '../poderes/transformacoes.js';

const CORES = ['#1f7fe0', '#d6336c']; // as mesmas de --j1 e --j2 no estilo
const CAMADA = 5; // a câmera de cada um só enxerga a camada do outro
const LONGE = 130; // daqui para a frente ela some
const ALTURA = 4.3;

const desenhos = CORES.map((corDele, j) => {
  const tela = document.createElement('canvas');
  tela.width = 320; tela.height = 80;
  const x = tela.getContext('2d');
  x.fillStyle = corDele;
  x.beginPath(); x.roundRect(4, 4, 312, 58, 29); x.fill();
  x.beginPath(); x.moveTo(146, 60); x.lineTo(160, 78); x.lineTo(174, 60); x.fill();
  x.fillStyle = '#ffffff';
  x.font = '800 42px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(`Jogador ${j + 1}`, 160, 35);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

export function criarEtiqueta(k) {
  const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: desenhos[k.indice], transparent: true, depthWrite: false, fog: false }));
  e.center.set(0.5, 0);
  e.layers.set(CAMADA + k.indice);
  k.camera.layers.enable(CAMADA + 1 - k.indice);
  k.etiqueta = e;
  cena.add(e);
}
export function tirarEtiqueta(k) {
  if (!k.etiqueta) return;
  cena.remove(k.etiqueta);
  k.etiqueta.material.dispose();
}

// Antes de desenhar a tela de "quemVe": cresce com a distância, para continuar dando para ler
export function arrumarEtiqueta(outro, quemVe) {
  const e = outro.etiqueta, g = outro.m.grupo.position;
  e.position.set(g.x, g.y + ALTURA * escalaGigante(outro), g.z);
  const longe = e.position.distanceTo(quemVe.camera.position);
  const alto = Math.max(0.6, longe * 0.055);
  e.scale.set(alto * 4, alto, 1);
  e.material.opacity = 0.88 * Math.min(1, Math.max(0, (LONGE - longe) / 30));
}
