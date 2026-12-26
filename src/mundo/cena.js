import * as THREE from 'three';
import { $ } from '../util.js';
import { criarMundo } from './cenario.js';

export const tela = $('tela');
export const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true });
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFShadowMap;

export const cena = new THREE.Scene();
cena.background = new THREE.Color(0x8fd3ff);
cena.fog = new THREE.Fog(0xa9ddff, 150, 480);
cena.add(new THREE.HemisphereLight(0xffffff, 0x9fb6a0, 2.1));

export const sol = new THREE.DirectionalLight(0xfff1d0, 2.4);
sol.castShadow = true;
// Área pequena e mapa grande: a sombra fica nítida e não treme perto dos faróis
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 });
sol.shadow.bias = -0.0006;
sol.shadow.normalBias = 0.03;
sol.shadow.radius = 2.5;
cena.add(sol, sol.target);
criarMundo(cena);

const deslocamentoSol = new THREE.Vector3(35, 70, 25);
export function iluminar(p) {
  sol.target.position.copy(p);
  sol.position.copy(p).add(deslocamentoSol);
}
