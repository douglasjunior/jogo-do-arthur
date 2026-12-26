// O final da corrida: primeiro o troféu, depois o pódio com os três primeiros.
import * as THREE from 'three';
import { $, suave } from '../util.js';
import { render } from '../mundo/cena.js';
import { caixa, peca } from '../kart/pecas.js';
import { criarPilotoEmPe } from '../kart/piloto-em-pe.js';
import { criarTrofeu, corDoMetal } from './trofeu.js';
import { sons } from '../som/som.js';

const TEMPO_TROFEU = 3.4; // segundos com o troféu sozinho na tela
const DEGRAUS = { 1: { x: 0, a: 2.3 }, 2: { x: -3, a: 1.55 }, 3: { x: 3, a: 1 } };
const METAL = { 1: 'ouro', 2: 'prata', 3: 'bronze' };
const FESTA = [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322, 0xc58bff];
const NO_ALTO = new THREE.Vector3(0, 12, 0);

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x8fd3ff);
cena.add(new THREE.HemisphereLight(0xffffff, 0x9fb6a0, 2.1));
const sol = new THREE.DirectionalLight(0xfff1d0, 2.4);
sol.position.set(6, 16, 12);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
sol.shadow.bias = -0.0006;
sol.shadow.normalBias = 0.03;
cena.add(sol);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200), olhar = new THREE.Vector3();

function numero(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.font = '900 112px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fffaf0';
  x.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true });
}

// Ilha com o pódio e nuvens em volta
(function montarPalco() {
  const chao = (geo, cor, x, y, z) => { peca(cena, geo, cor, x, y, z).receiveShadow = true; };
  chao(caixa(15, 1, 9), 0x7fdc6a, 0, -0.5, 0);
  chao(caixa(12.5, 2.4, 7.4), 0xb98056, 0, -2, 0);
  chao(caixa(8, 2.4, 5), 0x94603d, 0, -4, 0);
  for (const n of [1, 2, 3]) {
    const { x, a } = DEGRAUS[n];
    chao(caixa(2.9, a, 2.9), 0x6a45c9, x, a / 2, 0);
    chao(caixa(3, 0.2, 3), corDoMetal(n), x, a, 0);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), numero(n));
    placa.position.set(x, (a - 0.1) / 2, 1.47);
    cena.add(placa);
  }
  for (const [x, y, z, t] of [[-17, 9, -26, 1.2], [15, 12, -30, 1.4], [-11, -3, -18, 1], [14, -1, -20, 1.1], [2, 16, -34, 1.5]])
    for (let i = 0; i < 3; i++) {
      const nuvem = peca(cena, caixa(6, 3, 4), 0xffffff, x + (i - 1) * 4 * t, y + (i % 2) * 1.2, z);
      nuvem.scale.setScalar(t);
      nuvem.castShadow = false;
    }
})();

// Raios de luz que giram atrás do troféu
const raios = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xfff3b8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
{
  const v = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = a + Math.PI / 14;
    v.push(0, 0, 0, Math.cos(a) * 16, Math.sin(a) * 16, 0, Math.cos(b) * 16, Math.sin(b) * 16, 0);
  }
  raios.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  raios.position.set(0, NO_ALTO.y + 1.4, -4);
  cena.add(raios);
}

const CONFETES = 130, papel = new THREE.Object3D();
const confete = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), new THREE.MeshBasicMaterial(), CONFETES);
confete.frustumCulled = false;
const papeis = Array.from({ length: CONFETES }, (_, i) => {
  confete.setColorAt(i, new THREE.Color(FESTA[i % FESTA.length]));
  return { x: (Math.random() - 0.5) * 16, y: Math.random() * 18, z: (Math.random() - 0.5) * 9, v: 1.6 + Math.random() * 1.8, f: Math.random() * 6 };
});
cena.add(confete);

const elenco = new THREE.Group();
cena.add(elenco);
let textoDaDupla = ''; // em dupla, a colocação de cada um
let premiados = [], tempo = 0, lugarDoJogador = 0, fase = '';

const emCima = ({ lugar }) => DEGRAUS[lugar].a + 0.1;

// "ordem" são os karts do primeiro ao último; "lugares" são as colocações de quem está jogando
export function abrirPodio(ordem, lugares) {
  const lugar = Math.min(...lugares);
  textoDaDupla = lugares.length > 1 ? lugares.map((n, j) => `Jogador ${j + 1}: ${n}º lugar`).join('  •  ') : '';
  elenco.clear();
  tempo = 0;
  lugarDoJogador = lugar;
  premiados = ordem.slice(0, 3).map((k, i) => {
    const p = { ...criarPilotoEmPe(k.heroi), lugar: i + 1, trofeu: criarTrofeu(i + 1) };
    p.meu = p.lugar === lugar;
    p.grupo.position.set(DEGRAUS[p.lugar].x, emCima(p), 0);
    p.trofeu.scale.setScalar(0.5);
    elenco.add(p.grupo, p.trofeu);
    return p;
  });
  confete.visible = lugar <= 3;
  document.body.classList.add('no-podio');
  $('fim').hidden = false;
  mudarFase(lugar <= 3 ? 'trofeu' : 'podio');
  moverCamera(1);
}
export function fecharPodio() {
  elenco.clear();
  premiados = [];
  fase = '';
  document.body.classList.remove('no-podio');
}
export const temaDoPodio = () => (lugarDoJogador > 3 ? 'triste' : fase === 'podio' ? 'feliz' : '');
export const podeSairDoPodio = () => !$('fim-botoes').hidden;

function mudarFase(nova) {
  fase = nova;
  const ganhou = lugarDoJogador <= 3;
  $('fim-botoes').hidden = true;
  $('fim-titulo').textContent = nova === 'trofeu' ? `Troféu de ${METAL[lugarDoJogador]}!` : lugarDoJogador === 1 ? 'Vitória!' : `${lugarDoJogador}º lugar${ganhou ? '!' : ''}`;
  $('fim-texto').textContent = nova === 'trofeu' ? '' : textoDaDupla ? textoDaDupla : lugarDoJogador === 1 ? 'Você foi o mais rápido das nuvens!' : ganhou ? 'Mandou bem, subiu no pódio!' : 'Não foi dessa vez. Bora tentar de novo?';
  if (nova === 'trofeu') sons.trofeu();
}

function moverCamera(quanto) {
  const noTrofeu = fase === 'trofeu', longe = Math.max(1, 1.3 / camera.aspect);
  const alvo = noTrofeu ? NO_ALTO.y + 1.4 : 4.3;
  olhar.lerp(papel.position.set(0, alvo, 0), quanto);
  camera.position.lerp(papel.position.set(0, noTrofeu ? alvo + 0.4 : 5.6, (noTrofeu ? 9 : 16.8) * longe), quanto);
  camera.lookAt(olhar);
}

function animar(p) {
  const { x } = DEGRAUS[p.lugar], ritmo = tempo * 7 + p.lugar * 2;
  const pulo = p.lugar === 1 ? Math.abs(Math.sin(ritmo * 0.6)) * 0.5 : p.meu ? Math.abs(Math.sin(ritmo * 0.5)) * 0.3 : 0;
  p.grupo.position.y = emCima(p) + pulo;
  p.cabeca.rotation.z = Math.sin(ritmo * 0.4) * 0.1;
  // Quem venceu levanta os dois braços; os outros acenam com um
  p.bracos.forEach((b, i) => {
    const lado = i ? 1 : -1, festeja = p.lugar === 1 || p.meu || i === 1;
    b.rotation.z = lado * (festeja ? 2.6 + Math.sin(ritmo + i) * 0.25 : 0.2);
  });
  // O troféu do jogador começa grande no alto e desce até ficar flutuando sobre ele
  const t = p.trofeu, noAlto = p.meu && fase === 'trofeu', passo = fase === 'trofeu' ? 1 : p.meu ? 0.07 : 1;
  const entrada = noAlto ? Math.min(1, tempo / 0.6) : 1;
  papel.position.set(noAlto ? 0 : x, noAlto ? NO_ALTO.y : emCima(p) + 4.25 + pulo * 0.4 + Math.sin(tempo * 2.4 + p.lugar) * 0.14, 0);
  t.position.lerp(papel.position, passo);
  t.scale.setScalar(t.scale.x + ((noAlto ? 1.15 * entrada * (2 - entrada) : p.meu ? 0.62 : 0.5) - t.scale.x) * passo);
  t.rotation.y = tempo * (noAlto ? 2.2 : 1.5);
}

export function desenharPodio(dt, largura, altura) {
  tempo += dt;
  if (fase === 'trofeu' && tempo > TEMPO_TROFEU) { mudarFase('podio'); tempo = TEMPO_TROFEU; }
  if ($('fim-botoes').hidden && fase === 'podio' && tempo > (lugarDoJogador <= 3 ? TEMPO_TROFEU : 0) + 1.6) $('fim-botoes').hidden = false;
  premiados.forEach(animar);
  raios.visible = fase === 'trofeu';
  raios.rotation.z = tempo * 0.35;
  papeis.forEach((c, i) => {
    c.y -= c.v * dt;
    if (c.y < 0) c.y += 18;
    papel.position.set(c.x + Math.sin(tempo * 1.5 + c.f) * 0.5, c.y, c.z);
    papel.rotation.set(tempo * 2 + c.f, tempo * 3 + c.f, 0);
    papel.updateMatrix();
    confete.setMatrixAt(i, papel.matrix);
  });
  confete.instanceMatrix.needsUpdate = true;
  camera.aspect = largura / altura;
  camera.updateProjectionMatrix();
  moverCamera(suave(3.2, dt));
  render.setViewport(0, 0, largura, altura);
  render.setScissor(0, 0, largura, altura);
  render.render(cena, camera);
}
