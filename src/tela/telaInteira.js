// Botão de tela inteira. Onde o navegador não deixa (iPhone), ele ensina outro jeito.
// Só some quando o jogo já abriu sem barras, pelo ícone da Tela de Início.
import { $, daApple } from '../util.js';

const doc = document, raiz = doc.documentElement;
const pedir = raiz.requestFullscreen ?? raiz.webkitRequestFullscreen;
const sair = doc.exitFullscreen ?? doc.webkitExitFullscreen;
const telaInteira = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);

let esconderDica = 0;
const ensinar = () => mostrarDica(daApple
  ? 'Para jogar em tela inteira: abra no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”. Depois abra o jogo pelo ícone.'
  : 'Este navegador não deixou abrir em tela inteira. Tente abrir o jogo no Chrome.');
export function mostrarDica(texto, segundos = 9) {
  const d = $('dica-tela');
  d.textContent = texto;
  d.hidden = false;
  clearTimeout(esconderDica);
  esconderDica = setTimeout(() => { d.hidden = true; }, segundos * 1000);
}

async function alternar() {
  if (!pedir) return ensinar();
  try {
    if (telaInteira()) return await sair.call(doc);
    await pedir.call(raiz);
    $('dica-tela').hidden = true;
    // Onde dá, o Esc continua pausando a corrida (segurar o Esc sai da tela inteira)
    await navigator.keyboard?.lock?.(['Escape']);
  } catch { if (!telaInteira()) ensinar(); }
}
function atualizar() {
  const b = $('b-tela');
  b.classList.toggle('inteira', telaInteira());
  b.setAttribute('aria-label', telaInteira() ? 'Sair da tela inteira' : 'Tela inteira');
}
export function ligarTelaInteira() {
  const jaSemBarras = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  $('b-tela').hidden = !!jaSemBarras;
  $('b-tela').onclick = alternar;
  $('dica-tela').onclick = () => { $('dica-tela').hidden = true; };
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(t, atualizar);
  atualizar();
}
