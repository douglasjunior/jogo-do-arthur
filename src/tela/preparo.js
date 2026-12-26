import * as THREE from 'three';
import { PERSONAGENS } from '../herois.js';
import { copiarKart } from '../kart/kart.js';
import { criarPilotoEmPe } from '../kart/piloto-em-pe.js';
import { render, cena } from '../mundo/cena.js';

// Deixa os personagens prontos aos pouquinhos, um pedaço a cada quadro da tela de início.
// Montar um inteiro de uma vez travava a imagem e o som
const FOLGA = 3, PRESSA = 7; // milissegundos por quadro: sem ninguém esperando e com alguém esperando
const camera = new THREE.PerspectiveCamera(), prontos = new Set(), obras = new Map();

// Manda para a placa de vídeo as pinturas, uma por quadro, e os programas que desenham o kart
function* enviar(h) {
  const molde = copiarKart.molde(h), pinturas = new Set();
  molde.traverse((m) => { for (const p of [m.material].flat()) if (p?.map) pinturas.add(p.map); });
  for (const p of pinturas) { render.initTexture(p); yield; }
  let compilado = false;
  const acabou = () => { compilado = true; };
  render.compileAsync(molde, camera, cena).then(acabou, acabou);
  while (!compilado) yield;
}

export const estaPronto = (h) => prontos.has(h);

// Trabalha um pedaço em um personagem
function trabalhar(h, ate) {
  if (!copiarKart.adiantar(h, ate)) return;
  if (!obras.has(h)) obras.set(h, enviar(h));
  if (obras.get(h).next().done) { prontos.add(h); obras.delete(h); }
}

// Primeiro os que estão na tela, depois os vizinhos deles, que são os próximos a aparecer
export function prepararPersonagens(naTela) {
  const T = PERSONAGENS.length, agora = performance.now();
  const falta = (h) => !prontos.has(h);
  const esperando = naTela.map((n) => PERSONAGENS[n]).find(falta);
  if (esperando) return trabalhar(esperando, agora + PRESSA);
  for (let longe = 1; longe <= T / 2; longe++) for (const n of naTela) for (const lado of [1, -1]) {
    const h = PERSONAGENS[(n + lado * longe + T) % T];
    if (falta(h)) return trabalhar(h, agora + FOLGA);
  }
  // Por último, os pilotos em pé do pódio
  const noPodio = PERSONAGENS.find((h) => !criarPilotoEmPe.pronto(h));
  if (noPodio) criarPilotoEmPe.adiantar(noPodio, agora + FOLGA);
}

// Círculo girando no lugar do kart enquanto ele não fica pronto. Tem as mesmas partes que a vitrine usa
export function criarCarregando() {
  const tela = document.createElement('canvas'), t = 128;
  tela.width = tela.height = t;
  const c = tela.getContext('2d');
  c.lineWidth = 15; c.lineCap = 'round';
  c.strokeStyle = '#fffaf055';
  c.beginPath(); c.arc(t / 2, t / 2, 48, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#fffaf0';
  c.beginPath(); c.arc(t / 2, t / 2, 48, 0, Math.PI * 0.6); c.stroke();
  const mapa = new THREE.CanvasTexture(tela);
  mapa.colorSpace = THREE.SRGBColorSpace;
  const roda = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, transparent: true, depthWrite: false }));
  roda.scale.setScalar(1.9);
  roda.position.y = 1.5;
  const grupo = new THREE.Group();
  grupo.add(roda);
  return { grupo, carregando: true, bandeira: (dt) => { roda.material.rotation -= dt * 6; } };
}
