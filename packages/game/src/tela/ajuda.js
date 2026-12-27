// O botão de ajuda acompanha o que a pessoa está usando: toque, controle ou teclado.
// Com a ajuda aberta, o que for apertado acende no desenho.
import * as C from '../controles.js';
import { $ } from '../util.js';

export const ICONES = {
  controle: '<svg viewBox="0 0 48 32" aria-hidden="true"><path fill="currentColor" d="M14 2q4 2 10 2t10-2q6 0 8 7l4 15q1 7-4 7-4 0-7-6-1-2-4-2H17q-3 0-4 2-3 6-7 6-5 0-4-7L6 9q2-7 8-7z"/><path stroke="#fffaf0" stroke-width="3" stroke-linecap="round" d="M11 13h8m-4-4v8"/><g fill="#fffaf0"><circle cx="33" cy="9" r="2.1"/><circle cx="33" cy="17" r="2.1"/><circle cx="29" cy="13" r="2.1"/><circle cx="37" cy="13" r="2.1"/></g></svg>',
  teclado: '<svg viewBox="0 0 48 32" aria-hidden="true"><rect x="1" y="3" width="46" height="26" rx="5" fill="currentColor"/><path stroke="#fffaf0" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 7.4" d="M9 10h32M9 17h32"/><path stroke="#fffaf0" stroke-width="4" stroke-linecap="round" d="M16 24h16"/></svg>',
};

// ---------- Desenho do controle ----------
// Cada item: [ação, texto, botões que acendem, caixinha x/y, linha até o botão]
const LEGENDAS = [
  ['freio', 'Freio', '6', 4, 34, 'M140 54 232 78'],
  ['poder', 'Poder', '4', 4, 88, 'M140 108 218 112'],
  ['virar', 'Virar', 'eixo', 4, 164, 'M140 184H238'],
  ['poder', 'Pra frente', '12', 4, 218, 'M140 238H314'],
  ['poder', 'Pra trás', '13', 4, 268, 'M140 288H314'],
  ['pausa', 'Ajuda', '8', 220, 2, 'M340 42 349 174'],
  ['pausa', 'Pausa', '9', 372, 2, 'M410 42V174'],
  ['acelera', 'Acelera', '7', 620, 34, 'M620 54 528 78'],
  ['poder', 'Poder', '5', 620, 88, 'M620 108 542 112'],
  ['poder', 'Poder', '2 3', 620, 142, 'M620 160 508 153'],
  ['freio', 'Freio', '1', 620, 196, 'M620 214 540 187'],
  ['acelera', 'Acelera', '0', 620, 250, 'M620 270H550L504 226'],
];
const redondo = (x, y, letra, botao, acao) =>
  `<g class="${acao}" data-b="${botao}"><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y + 7}" class="letra">${letra}</text></g>`;
const desenhoDoControle = () => `<svg class="controle" viewBox="0 0 760 410" role="img" aria-label="Controle: gatilho direito ou A acelera, gatilho esquerdo ou B freia, X, Y, LB ou RB soltam o poder, direcional para cima lança para frente e para baixo lança para trás, alavanca esquerda vira">
  <g class="freio" data-b="6"><path d="M222 100V80q4-26 36-26 34 0 36 26v20z"/><text x="258" y="86" class="letra">LT</text></g>
  <g class="acelera" data-b="7"><path d="M466 100V80q4-26 36-26 34 0 36 26v20z"/><text x="502" y="86" class="letra">RT</text></g>
  <g class="poder" data-b="4"><path d="M208 136q4-36 42-38h56v30z"/><text x="258" y="119" class="letra menor">LB</text></g>
  <g class="poder" data-b="5"><path d="M552 136q-4-36-42-38h-56v30z"/><text x="502" y="119" class="letra menor">RB</text></g>
  <path class="corpo" d="M262 126q58-12 118-12t118 12q44 6 58 50l42 142q12 76-38 80-34 0-62-46-16-28-50-28H312q-34 0-50 28-28 46-62 46-50-4-38-80l42-142q14-44 58-50z"/>
  <g class="virar" data-b="eixo"><circle cx="270" cy="186" r="33" class="fundo"/><circle cx="270" cy="186" r="23" class="alavanca"/></g>
  <g class="virar" data-b="14 15"><path d="M292 252h66v22h-66z"/><path class="seta" d="m297 263 10-7v14zm56 0-10-7v14z"/></g>
  <g class="poder" data-b="12"><path d="M314 230h22v22h-22z"/><path class="seta" d="m325 235 7 10h-14z"/></g>
  <g class="poder" data-b="13"><path d="M314 274h22v22h-22z"/><path class="seta" d="m325 291 7-10h-14z"/></g>
  <circle cx="436" cy="264" r="30" class="parado"/><circle cx="436" cy="264" r="20" class="parado"/>
  <g class="pausa" data-b="8"><circle cx="350" cy="184" r="12"/><path class="tracos" d="M345 179h7v7h-7zm4 7v3h7v-7h-4"/></g>
  <g class="pausa" data-b="9"><circle cx="410" cy="184" r="12"/><path class="tracos" d="M404 180h12m-12 4h12m-12 4h12"/></g>
  ${redondo(492, 152, 'Y', 3, 'poder')}${redondo(458, 186, 'X', 2, 'poder')}${redondo(526, 186, 'B', 1, 'freio')}${redondo(492, 220, 'A', 0, 'acelera')}
  ${LEGENDAS.map(([acao, texto, botoes, x, y, linha]) => {
    const largo = 136;
    return `<g class="legenda ${acao}" data-b="${botoes}"><path class="linha" d="${linha}"/><rect x="${x}" y="${y}" width="${largo}" height="40" rx="14"/><text x="${x + largo / 2}" y="${y + 29}">${texto}</text></g>`;
  }).join('')}
</svg>`;

// ---------- Desenho do teclado ----------
const tecla = (acao, nome, texto, codigos, area) =>
  `<div class="tecla ${acao}" data-t="${codigos}" style="grid-area:${area}"><b>${nome}</b><span>${texto}</span></div>`;
const desenhoDoTeclado = () => `<div class="teclados">
  <div class="teclas"><h3>Com as letras</h3>
    ${tecla('acelera', 'W', 'Acelera', 'KeyW', 'cima')}${tecla('virar', 'A', 'Vira', 'KeyA', 'esq')}${tecla('freio', 'S', 'Freio', 'KeyS', 'baixo')}${tecla('virar', 'D', 'Vira', 'KeyD', 'dir')}
    ${tecla('poder', 'E', 'Poder', 'KeyE', 'poder')}${tecla('poder', 'Espaço', 'Poder', 'Space', 'poder2')}
    ${tecla('poder', 'R', 'Frente', 'KeyR', 'frente')}${tecla('poder', 'F', 'Trás', 'KeyF', 'tras')}</div>
  <div class="teclas"><h3>Com as setas</h3>
    ${tecla('acelera', '▲', 'Acelera', 'ArrowUp', 'cima')}${tecla('virar', '◀', 'Vira', 'ArrowLeft', 'esq')}${tecla('freio', '▼', 'Freio', 'ArrowDown', 'baixo')}${tecla('virar', '▶', 'Vira', 'ArrowRight', 'dir')}
    ${tecla('poder', 'Shift da direita', 'Poder', 'ShiftRight', 'poder2')}
    ${tecla('poder', 'L', 'Frente', 'KeyL', 'frente')}${tecla('poder', '.', 'Trás', 'Period', 'tras')}</div>
</div>
<p class="extra"><span class="tecla pausa" data-t="Escape"><b>Esc</b></span> pausa a corrida</p>`;

let modo = 'toque', aoMudar = () => {};
export const usandoToque = () => modo === 'toque';
export const ajudaAberta = () => !$('ajuda').hidden;

function mudarModo(novo) {
  if (novo === modo) return;
  // Em dupla, um no controle e o outro no teclado: não fica trocando no meio da corrida
  if (C.dupla.donos && document.body.classList.contains('correndo') && $('pausa').hidden) return;
  modo = novo;
  localStorage.setItem('modo', modo);
  // Os botões da tela mostram qual botão do controle ou tecla apertar (data-controle e data-teclado)
  document.body.classList.toggle('com-controle', modo === 'controle');
  document.body.classList.toggle('com-teclado', modo === 'teclado');
  $('b-toque').hidden = modo !== 'toque';
  $('b-ajuda').hidden = modo === 'toque';
  $('b-ajuda').innerHTML = ICONES[modo] ?? '';
  $('b-ajuda').setAttribute('aria-label', modo === 'controle' ? 'Ver os botões do controle' : 'Ver as teclas do teclado');
  if (modo === 'toque') fecharAjuda();
  else if (ajudaAberta()) desenhar();
  aoMudar();
}
function desenhar() {
  $('ajuda-titulo').textContent = modo === 'controle' ? 'Botões do controle' : 'Teclas do teclado';
  $('ajuda-desenho').innerHTML = modo === 'controle' ? desenhoDoControle() : desenhoDoTeclado();
}
export function abrirAjuda() {
  desenhar();
  $('ajuda').hidden = false;
}
export function fecharAjuda() { $('ajuda').hidden = true; }

export function ligarAjuda(mudou) {
  aoMudar = mudou;
  // O navegador só mostra o controle depois do primeiro botão: até lá, vale o que foi usado da última vez
  const ultimo = localStorage.getItem('modo');
  if (ultimo in ICONES) mudarModo(ultimo);
  C.eventos.usou = mudarModo;
  // Tocar num botão da tela não conta: quem joga com controle também toca na ajuda
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && (!e.target.closest('button, .painel') || (modo === 'controle' && !C.temControle()))) mudarModo('toque');
  });
  addEventListener('gamepadconnected', () => mudarModo('controle'));
  addEventListener('gamepaddisconnected', () => { if (modo === 'controle' && !C.temControle()) mudarModo('toque'); });
}

// Acende no desenho o que está apertado agora
export function atualizarAjuda() {
  if (!ajudaAberta()) return;
  const botoes = C.botoesApertados();
  $('ajuda-desenho').querySelectorAll('[data-b], [data-t]').forEach((el) => {
    const { b, t } = el.dataset;
    el.classList.toggle('aceso', b ? b.split(' ').some((x) => botoes.has(x)) : C.teclaApertada(t));
  });
}
