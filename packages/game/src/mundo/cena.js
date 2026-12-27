import * as THREE from 'three';
import { $ } from '../util.js';
import { atual, usarPista } from './pista.js';
import { adiantarMundo, ceuDoMundo, grupoDoMundo } from './cenario.js';

export const tela = $('tela');
export const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true });
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFShadowMap;

export const cena = new THREE.Scene();
cena.background = new THREE.Color();
cena.fog = new THREE.Fog(0xffffff);
const luzDoCeu = new THREE.HemisphereLight(0xffffff, 0xffffff, 2.1);
cena.add(luzDoCeu);

export const sol = new THREE.DirectionalLight(0xfff1d0, 2.4);
sol.castShadow = true;
// Área pequena e mapa grande: a sombra fica nítida e não treme perto dos faróis
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 });
sol.shadow.bias = -0.0006;
sol.shadow.normalBias = 0.03;
sol.shadow.radius = 2.5;
cena.add(sol, sol.target);

// Troca a pista e o mundo que aparece, com o céu e a neblina dele
let mundo = null;
export function mostrarPista(i) {
  usarPista(i);
  adiantarMundo(i);
  if (mundo) cena.remove(mundo);
  mundo = grupoDoMundo(i);
  cena.add(mundo);
  const { fundo, nevoa, de, ate, alto, baixo, luz = 2.1, forcaDoSol = 2.4, corDoSol = 0xfff1d0 } = ceuDoMundo(i);
  cena.background.setHex(fundo);
  cena.fog.color.setHex(nevoa);
  cena.fog.near = de; cena.fog.far = ate;
  luzDoCeu.color.setHex(alto); luzDoCeu.groundColor.setHex(baixo);
  luzDoCeu.intensity = luz;
  sol.intensity = forcaDoSol; sol.color.setHex(corDoSol);
}
mostrarPista(atual);

const deslocamentoSol = new THREE.Vector3(35, 70, 25);
export function iluminar(p) {
  sol.target.position.copy(p);
  sol.position.copy(p).add(deslocamentoSol);
}
