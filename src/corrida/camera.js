import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { VOLTAS, JOGADORES, ALTURA_RODA, suave } from '../util.js';
import { render, cena, iluminar } from '../mundo/cena.js';
import { animarMundo } from '../mundo/cenario.js';
import { moverParts } from '../mundo/particulas.js';
import { escalaGigante } from '../poderes/transformacoes.js';
import { desenharPodio } from '../tela/podio.js';
import { arrumarEtiqueta } from '../tela/etiqueta.js';
import { corrida } from './estado.js';
import { vestirKart } from './animacao.js';

const q = P.novoQuadro(), frente = new THREE.Vector3(), apoio = new THREE.Vector3();
const alturaMenu = new THREE.Vector3(0, 3.6, 0);

// ---------- Desenho: uma janela por jogador ----------
const camMenu = new THREE.PerspectiveCamera(45, 1, 0.3, 700);
let L = 1, A = 1;
// Em dupla, uma tela em cima da outra
const janela = (j) => [0, (j * A) / JOGADORES, L, A / JOGADORES];

export function arrumarTela() {
  L = innerWidth; A = innerHeight;
  render.setPixelRatio(Math.min(devicePixelRatio, 2));
  render.setSize(L, A, false);
  corrida.humanos.forEach((k) => {
    const [x, y, l, a] = janela(k.indice);
    k.camera.aspect = l / a; k.camera.updateProjectionMatrix();
    k.placar.style.setProperty('--larg', `${l}px`);
    k.placar.style.setProperty('--alt', `${a}px`);
    k.placar.style.left = `calc(${x + 8}px + env(safe-area-inset-left))`;
    k.placar.style.top = `calc(${y + 8}px + env(safe-area-inset-top))`;
  });
}
addEventListener('resize', arrumarTela);

export function moverCamera(k, dt) {
  const cam = k.camera;
  P.quadro(k.s, q);
  const g = k.cambalhota > 0 ? apoio.copy(q.p).addScaledVector(q.r, k.d) : k.m.grupo.position;
  if (k.cambalhota > 0) g.y += k.h + ALTURA_RODA;
  // A câmera vai atrás do kart, para onde quer que ele aponte
  frente.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  if (!k.olhar) k.olhar = frente.clone();
  k.olhar.lerp(frente, suave(6, dt)).normalize();
  // Mais longe quando o kart cresce ou vira foguete
  const extra = k.foguete > 0 ? 0.7 : escalaGigante(k) - 1;
  k.extra = (k.extra ?? 0) + (extra - (k.extra ?? 0)) * suave(6, dt);
  const mira = 9 + 3 * k.extra;
  cam.position.copy(g).addScaledVector(k.olhar, -9.5 - 5 * k.extra);
  cam.position.y = g.y - k.h * 0.6 + 4.9 + 3.4 * k.extra - k.olhar.y * 2;
  cam.lookAt(g.x + k.olhar.x * mira, g.y - k.h * 0.6 + 1.6 + 1.8 * k.extra + k.olhar.y * mira, g.z + k.olhar.z * mira);
  const alvo = (cam.aspect < 1 ? 78 : cam.aspect > 2.2 ? 52 : 62) + (k.foguete > 0 ? 20 : k.turbo > 0 ? 12 : 0);
  cam.fov += (alvo - cam.fov) * suave(5, dt);
  cam.updateProjectionMatrix();
}

// Na escolha da pista, a câmera passeia por cima dela
function passear() {
  const s = 12 + (corrida.relogio - corrida.passeio) * 24;
  P.quadro(s, q);
  iluminar(q.p);
  camMenu.aspect = L / A; camMenu.updateProjectionMatrix();
  camMenu.position.copy(q.p); camMenu.position.y += 17;
  P.quadro(s + 34, q);
  camMenu.lookAt(q.p.x, q.p.y + 8, q.p.z);
  corrida.vitrines.forEach((v) => { v.grupo.visible = false; });
  render.setViewport(0, 0, L, A); render.setScissor(0, 0, L, A);
  render.render(cena, camMenu);
}

export function desenhar(dt) {
  moverParts(corrida.estado === 'pausa' ? 0 : dt);
  render.setScissorTest(true);
  animarMundo(P.atual, corrida.relogio);
  if (corrida.estado === 'podio') return desenharPodio(dt, L, A);
  if (corrida.estado === 'menu' && corrida.passeio != null) return passear();
  if (corrida.estado === 'menu') {
    P.quadro(P.COMPRIMENTO - 14, q);
    iluminar(q.p);
    // Em dupla, cada jogador vê o seu kart na sua metade
    const n = corrida.vitrines.length, l = L / n, deitada = n === 1 && L > A;
    camMenu.aspect = l / A; camMenu.updateProjectionMatrix();
    camMenu.position.copy(q.p).addScaledVector(q.t, n > 1 ? -12.5 * Math.max(1, 0.6 / camMenu.aspect) : -10.5).add(alturaMenu);
    // Sozinho, a câmera olha para o lado, para o herói ficar à direita do título
    frente.copy(q.p).addScaledVector(q.r, deitada ? -2.6 : 0);
    camMenu.lookAt(frente.x, frente.y + (deitada ? 1.7 : n > 1 ? 0.2 : -0.6), frente.z);
    corrida.vitrines.forEach(({ grupo: g, bandeira }, j) => {
      // Primeiro acompanha a inclinação da pista, depois gira sobre ela
      g.position.copy(q.p);
      g.position.y += ALTURA_RODA;
      g.lookAt(g.position.x + q.t.x, g.position.y + q.t.y, g.position.z + q.t.z);
      g.rotateY(Math.PI + 0.45 + corrida.relogio * 0.7);
      bandeira(dt, 0, 0, 16);
      corrida.vitrines.forEach((v, i) => { v.grupo.visible = i === j; });
      render.setViewport(j * l, 0, l, A); render.setScissor(j * l, 0, l, A);
      render.render(cena, camMenu);
    });
    return;
  }
  corrida.karts.forEach((k) => vestirKart(k, corrida.estado === 'pausa' || corrida.estado === 'contagem' ? 0 : dt));
  corrida.mapa();
  corrida.humanos.forEach((k) => {
    moverCamera(k, dt);
    const [x, y, l, a] = janela(k.indice);
    render.setViewport(x, A - y - a, l, a); render.setScissor(x, A - y - a, l, a);
    corrida.humanos.forEach((outro) => { if (outro !== k) arrumarEtiqueta(outro, k); });
    iluminar(k.m.grupo.position);
    render.render(cena, k.camera);
    const [lugar, info] = k.placar.children;
    const escrever = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    escrever(lugar, corrida.estado === 'contagem' ? '' : `${k.lugar}º`);
    escrever(info.querySelector('.v'), k.fim ? 'Chegou!' : `Volta ${k.volta} de ${VOLTAS}`);
  });
}
