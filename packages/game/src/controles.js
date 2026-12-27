// Junta teclado, mouse, controle Bluetooth, toque e inclinação do aparelho em um comando só por jogador:
//   { lado: -1..1, acelera, freia, poder, mira }
// mira diz para onde lançar o poder: 1 para frente, -1 para trás, 0 do jeito normal dele
import { ladoDaInclinacao } from './inclinacao.js';

const teclas = new Set(), apertou = new Set();
const mouse = { ativo: false, x: 0 };
const toques = new Map(); // id do dedo -> ação
const toqueNovo = new Set();
const botoesAntes = new Map();
// "usou" avisa se a pessoa mexeu no teclado ou no controle
export const eventos = { confirmar: () => {}, pausar: () => {}, usou: () => {}, mexeu: () => {}, escolher: () => {}, sair: () => {}, repetir: () => {}, ajuda: () => {}, desligou: () => {} };

// Em dupla, "donos" diz o aparelho de cada jogador: 'teclado' ou o número do controle. Sozinho, é null
export const dupla = { donos: null };
export const uso = { em: 0 }; // última vez que alguém mexeu num controle
// Sozinho, o controle que entrou na corrida é o único que vale até voltar ao início.
// Quem começou pelo toque ou pelo teclado também pode usar um controle: vale o primeiro que apertar um botão
export const sozinho = { controle: null };
const vale = (g) => !!dupla.donos || sozinho.controle === null || g.index === sozinho.controle;
// O navegador não conta se existe teclado: vale ter mouse (computador) ou já ter apertado uma tecla
let tecladoVisto = matchMedia('(hover: hover) and (pointer: fine)').matches;

const JOGO = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash', 'ControlRight'];
addEventListener('keydown', (e) => {
  if (JOGO.includes(e.code)) e.preventDefault();
  if (e.repeat || e.metaKey) return;
  tecladoVisto = true;
  eventos.mexeu('teclado');
  if (!e.altKey) eventos.usou('teclado');
  teclas.add(e.code);
  apertou.add(e.code);
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') eventos.confirmar('teclado', 'teclado');
  if (e.code === 'Escape') eventos.pausar();
  if (e.code === 'KeyR') eventos.repetir();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') eventos.escolher(-1, 'teclado');
  if (e.code === 'ArrowRight' || e.code === 'KeyD') eventos.escolher(1, 'teclado');
});
addEventListener('keyup', (e) => teclas.delete(e.code));

export function soltarTudo() {
  teclas.clear(); apertou.clear(); toques.clear(); toqueNovo.clear();
  mouse.ativo = false;
  document.querySelectorAll('[data-acao]').forEach((b) => b.classList.remove('apertado'));
}
// Quando os botões da tela somem, nenhum dedo pode ficar "preso" neles
export function soltarToques() { toques.clear(); toqueNovo.clear(); }
addEventListener('blur', soltarTudo);

export function ligarMouse(tela) {
  const mover = (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; };
  tela.addEventListener('mousedown', (e) => { if (e.button === 2) apertou.add('MouseDireito'); });
  // Rodinha para cima lança para frente; para baixo, para trás. Um giro inteiro vale uma vez só
  let ultimoGiro = 0;
  tela.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.timeStamp - ultimoGiro > 250 && e.deltaY && !e.ctrlKey)
      apertou.add((e.deltaY < 0) !== !!e.webkitDirectionInvertedFromDevice ? 'RodaFrente' : 'RodaTras');
    ultimoGiro = e.timeStamp;
  }, { passive: false });
  tela.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    mouse.ativo = true; mover(e); tela.setPointerCapture(e.pointerId);
  });
  tela.addEventListener('pointermove', (e) => { if (mouse.ativo) mover(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tela.addEventListener(t, () => { mouse.ativo = false; });
}

const LANCA = ['poder', 'frente', 'tras'];
export function ligarToque() {
  const area = document.getElementById('toque'), sobre = new Map(); // id do dedo -> botão embaixo dele
  const pintar = () => area.querySelectorAll('[data-acao]').forEach((b) =>
    b.classList.toggle('apertado', [...toques.values(), ...sobre.values()].includes(b.dataset.acao)));
  const botao = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-acao]')?.dataset.acao;
  const pisar = (e, acao) => {
    if (sobre.get(e.pointerId) === acao) return;
    sobre.set(e.pointerId, acao);
    if (acao) {
      toqueNovo.add(acao);
      // Escorregar da seta até o poder solta o poder sem parar de virar
      if (!LANCA.includes(acao) || !toques.has(e.pointerId)) toques.set(e.pointerId, acao);
    }
    pintar();
  };
  area.addEventListener('pointerdown', (e) => {
    const acao = e.target.closest('[data-acao]')?.dataset.acao;
    if (!acao) return;
    e.preventDefault();
    // Quem segura o dedo é a área toda: o botão de poder some depois de usado
    area.setPointerCapture(e.pointerId);
    pisar(e, acao);
  });
  area.addEventListener('pointermove', (e) => { if (toques.has(e.pointerId)) pisar(e, botao(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    area.addEventListener(t, (e) => { toques.delete(e.pointerId); sobre.delete(e.pointerId); pintar(); });
}

// O navegador só mostra os controles depois que alguém aperta um botão; aí mostra todos de uma vez
export let controleVisto = false;
function listaControles() {
  const lista = [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected);
  if (lista.length) controleVisto = true;
  return lista;
}
export const temControle = () => listaControles().length > 0;
export const aparelhos = () => [
  ...listaControles().map((g, i) => ({ id: g.index, tipo: 'controle', nome: `Controle ${i + 1}` })),
  ...(tecladoVisto ? [{ id: 'teclado', tipo: 'teclado', nome: 'Teclado' }] : []),
];
// Jogador (0 ou 1) que ficou sem controle, ou -1. Outro controle livre assume quando alguém aperta um botão nele
export function semControle() {
  const { donos } = dupla, controles = listaControles();
  if (!donos) return -1;
  const j = donos.findIndex((id) => id !== 'teclado' && !controles.some((g) => g.index === id));
  if (j < 0) return -1;
  const livre = controles.find((g) => !donos.includes(g.index) && g.buttons.some((b) => b.pressed));
  if (!livre) return j;
  donos[j] = livre.index;
  return semControle();
}
export const faltaControle = (j) => !!dupla.donos && dupla.donos[j] !== 'teclado' && !listaControles().some((g) => g.index === dupla.donos[j]);
// Dá os controles livres a quem está sem. Devolve false se não houver controle para todos
export function repartirControles() {
  const { donos } = dupla;
  for (const j of [0, 1]) {
    if (!faltaControle(j)) continue;
    const livre = listaControles().find((g) => !donos.includes(g.index));
    if (!livre) return false;
    donos[j] = livre.index;
  }
  return true;
}
export const teclaApertada = (codigo) => teclas.has(codigo);
const alavanca = (g) => Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > 0.4;
// Números dos botões apertados em qualquer controle; 'eixo' é a alavanca esquerda
export function botoesApertados() {
  const r = new Set();
  for (const g of listaControles().filter(vale)) {
    g.buttons.forEach((b, i) => { if (b.pressed) r.add(String(i)); });
    if (alavanca(g)) r.add('eixo');
  }
  return r;
}

// Nos menus, a alavanca ou as setinhas escolhem; segurando, continua passando
const escolhendo = new Map(); // controle -> { lado, proximo }
function lerEscolha(g) {
  const b = (i) => g.buttons[i]?.pressed, x = g.axes[0] ?? 0;
  const lado = b(14) || b(4) || x < -0.6 ? -1 : b(15) || b(5) || x > 0.6 ? 1 : 0;
  const antes = escolhendo.get(g.index), agora = performance.now();
  if (!lado) escolhendo.delete(g.index);
  else if (antes?.lado !== lado || agora >= antes.proximo) {
    escolhendo.set(g.index, { lado, proximo: agora + (antes?.lado === lado ? 350 : 600) });
    eventos.escolher(lado, g.index);
  }
}

// Lê os controles uma vez por quadro. No menu, qualquer um pode mexer
let novos = new Map();
export function lerControles(noMenu) {
  novos = new Map();
  const controles = listaControles();
  if (sozinho.controle !== null && !controles.some((g) => g.index === sozinho.controle)) {
    sozinho.controle = null;
    eventos.desligou();
  }
  for (const g of controles) {
    const antes = botoesAntes.get(g.index) ?? [];
    const agora = g.buttons.map((b) => b.pressed);
    novos.set(g.index, agora.map((b, i) => b && !antes[i]));
    botoesAntes.set(g.index, agora);
    if (!dupla.donos && !noMenu && sozinho.controle === null && novos.get(g.index).includes(true)) sozinho.controle = g.index;
    if (!vale(g)) continue;
    if (agora.includes(true) || alavanca(g)) { uso.em = performance.now(); eventos.usou('controle'); eventos.mexeu(g.index); }
    const novo = novos.get(g.index);
    lerEscolha(g);
    if (novo[9]) eventos.pausar('controle', g.index);
    else if (novo[0]) eventos.confirmar('controle', g.index);
    else if (novo[3]) eventos.sair();
    else if (novo[8]) eventos.ajuda();
  }
}
export function fimDoQuadro() {
  apertou.clear(); toqueNovo.clear();
  for (const botoes of novos.values()) for (const i of [2, 3, 4, 5, 12, 13]) botoes[i] = false;
}

const TECLAS = {
  esq: ['KeyA', 'ArrowLeft'], dir: ['KeyD', 'ArrowRight'], ac: ['KeyW', 'ArrowUp'], fr: ['KeyS', 'ArrowDown'],
  poder: ['KeyE', 'Space', 'Enter', 'ShiftRight', 'Slash', 'ControlRight'], frente: ['KeyR', 'KeyL'], tras: ['KeyF', 'Period'],
};

// Sozinho, servem o teclado, o mouse, o toque e o controle que entrou na corrida. Em dupla, cada jogador usa só o seu
export function comando(indice) {
  const dono = dupla.donos?.[indice], r = { lado: 0, acelera: false, freia: false, poder: false, mira: 0 };
  if (!dupla.donos || dono === 'teclado') {
    const tem = (acao, conj = teclas) => TECLAS[acao].some((k) => conj.has(k));
    r.lado = tem('dir') - tem('esq');
    r.acelera = tem('ac');
    r.freia = tem('fr');
    r.poder = tem('poder', apertou) || apertou.has('MouseDireito');
    r.mira = (tem('frente', apertou) || apertou.has('RodaFrente')) - (tem('tras', apertou) || apertou.has('RodaTras'));
    if (mouse.ativo) { r.acelera = true; r.lado += mouse.x * 1.8; }
  }
  if (!dupla.donos) {
    const t = [...toques.values()];
    r.lado += t.includes('dir') - t.includes('esq') + ladoDaInclinacao();
    r.freia ||= t.includes('freio');
    r.acelera ||= t.includes('acelera');
    r.poder ||= toqueNovo.has('poder');
    r.mira ||= toqueNovo.has('frente') - toqueNovo.has('tras');
  }
  for (const g of listaControles()) {
    if (g.index !== (dupla.donos ? dono : sozinho.controle)) continue;
    const b = (i) => g.buttons[i]?.pressed, n = novos.get(g.index) ?? [], x = g.axes[0] ?? 0;
    if (Math.abs(x) > 0.18) r.lado += x;
    r.lado += (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    r.acelera ||= b(0) || b(7);
    r.freia ||= b(1) || b(6);
    r.poder ||= n[2] || n[3] || n[4] || n[5];
    // O direcional lança na hora; segurado, também vale como mira para o botão de poder
    if (n[12] || n[13] || r.poder) r.mira ||= (b(12) ? 1 : 0) - (b(13) ? 1 : 0);
  }
  r.lado = Math.max(-1, Math.min(1, r.lado));
  r.poder ||= r.mira !== 0;
  return r;
}
