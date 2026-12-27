// Dois jogadores: mostra os controles e o teclado conectados e deixa escolher quem usa cada um.
// Cada aparelho vai para o lado para onde a pessoa vira nele; também dá para arrastar ou tocar no cartão.
import * as C from '../controles.js';
import { $ } from '../util.js';
import { ICONES } from './ajuda.js';

const GAVETA = 'dupla', ESPERA = 4000; // milissegundos sem um dos controles até voltar para um jogador só
const PULSO = 350; // milissegundos que o cartão fica aceso depois de um botão
let lugares = [null, null]; // aparelho do jogador 1 e do jogador 2
let desenhado = '', aoEscolher = () => {}, arrastando = null;
const mexeuEm = new Map();

export const duplaAberta = () => !$('dupla').hidden;
export const duplaPronta = () => lugares.every((id) => id !== null);

// Tira quem desconectou e põe quem chegou nos lugares vazios
function arrumarLugares(aparelhos) {
  const ids = aparelhos.map((a) => a.id);
  lugares = lugares.map((id) => (ids.includes(id) ? id : null));
  for (const id of ids) {
    // Quem já tinha um lugar volta para ele
    const antigo = C.dupla.donos?.indexOf(id) ?? -1;
    const vazio = antigo >= 0 && lugares[antigo] === null ? antigo : lugares.indexOf(null);
    if (vazio >= 0 && !lugares.includes(id)) lugares[vazio] = id;
  }
}
// Quem já estava no lugar troca com quem chegou
export function moverAparelho(id, lado) {
  const para = lado < 0 ? 0 : 1, de = lugares.indexOf(id);
  if (de === para || !C.aparelhos().some((a) => a.id === id)) return;
  if (de >= 0) lugares[de] = lugares[para];
  lugares[para] = id;
}

function cartao({ id, tipo, nome }) {
  const el = document.createElement('button');
  el.className = 'aparelho';
  el.dataset.id = id;
  el.setAttribute('aria-label', `${nome}: trocar de jogador`);
  el.innerHTML = `<span class="seta">◀</span><span class="desenho">${ICONES[tipo]}<b>${nome}</b></span><span class="seta">▶</span>`;
  el.onpointerdown = (e) => { arrastando = { id, el, x: e.clientX, andou: 0 }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (arrastando?.el !== el) return;
    arrastando.andou = e.clientX - arrastando.x;
    el.style.transform = `translateX(${arrastando.andou}px)`;
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (arrastando?.el !== el) return;
    const { andou } = arrastando;
    arrastando = null;
    el.style.transform = '';
    if (e.type === 'pointercancel') return;
    if (Math.abs(andou) > 30) moverAparelho(id, andou);
    else moverAparelho(id, lugares[0] === id ? 1 : -1);
  };
  return el;
}

// Chamado a cada quadro: só refaz a tela quando algo muda
export function atualizarDupla() {
  if (!duplaAberta() || arrastando) return;
  const aparelhos = C.aparelhos();
  arrumarLugares(aparelhos);
  const agora = JSON.stringify([aparelhos, lugares]);
  if (agora !== desenhado) {
    desenhado = agora;
    lugares.forEach((id, j) => {
      const a = aparelhos.find((x) => x.id === id);
      $(`lugar-${j + 1}`).replaceChildren(a ? cartao(a) : 'Falta um aqui');
    });
    $('dupla-reserva').replaceChildren(...aparelhos.filter((a) => !lugares.includes(a.id)).map(cartao));
    $('dupla-aviso').hidden = duplaPronta();
    $('dupla-dica').textContent = duplaPronta()
      ? 'Vire para um lado no controle ou no teclado para trocar de jogador. Também dá para arrastar.'
      : 'Já conectou? Aperte qualquer botão do controle ou qualquer tecla para ele aparecer.';
    $('b-dupla-ok').hidden = !duplaPronta();
  }
  for (const el of $('dupla').querySelectorAll('.aparelho'))
    el.classList.toggle('mexendo', performance.now() - (mexeuEm.get(el.dataset.id) ?? -PULSO) < PULSO);
}

export function abrirDupla() {
  if (C.dupla.donos) lugares = [...C.dupla.donos];
  desenhado = '';
  $('b-sozinho').hidden = !C.dupla.donos;
  $('dupla').hidden = false;
  document.body.classList.add('escolhendo-dupla');
  atualizarDupla();
}
export function fecharDupla() {
  $('dupla').hidden = true;
  document.body.classList.remove('escolhendo-dupla');
}
export function confirmarDupla() {
  arrumarLugares(C.aparelhos());
  if (!duplaPronta()) return;
  fecharDupla();
  escolher([...lugares]);
}

// A escolha fica guardada no aparelho, para valer também depois de recarregar a página
let guardado = localStorage.getItem(GAVETA);
function guardar(donos) {
  const texto = donos && JSON.stringify(donos);
  if (texto === guardado) return;
  guardado = texto;
  if (texto) localStorage.setItem(GAVETA, texto);
  else localStorage.removeItem(GAVETA);
}
function escolher(donos) {
  guardar(donos);
  aoEscolher(donos);
}
export function lembrarDupla() {
  let donos = null;
  try { donos = JSON.parse(guardado); } catch { /* guardado com defeito: joga sozinho */ }
  const vale = Array.isArray(donos) && donos.length === 2 && donos[0] !== donos[1] && donos.every((id) => id === 'teclado' || Number.isInteger(id));
  if (vale) aoEscolher(donos);
  else guardar(null);
}
// Na tela de início, sem controle para os dois, volta para um jogador só.
// Logo depois de recarregar, espera o primeiro botão: antes dele não dá para saber quem está ligado
let semDesde = 0;
export function cuidarDaDupla(noMenu) {
  if (!C.dupla.donos) return;
  if (!C.faltaControle(0) && !C.faltaControle(1)) { semDesde = 0; guardar(C.dupla.donos); return; }
  if (!noMenu || duplaAberta() || !C.controleVisto) { semDesde = 0; return; }
  semDesde ||= performance.now();
  if (performance.now() - semDesde < ESPERA) return;
  semDesde = 0;
  if (!C.repartirControles()) escolher(null);
}

// "escolheu" recebe os aparelhos dos dois jogadores, ou null para jogar sozinho
export function ligarDupla(escolheu) {
  aoEscolher = escolheu;
  C.eventos.mexeu = (id) => mexeuEm.set(String(id), performance.now());
  $('b-dupla').onclick = abrirDupla;
  $('b-dupla-ok').onclick = confirmarDupla;
  $('b-dupla-fechar').onclick = fecharDupla;
  $('b-sozinho').onclick = () => { fecharDupla(); escolher(null); };
}
