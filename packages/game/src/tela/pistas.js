// Tela de escolher a pista, logo depois dos personagens. Ao fundo, um passeio pela pista escolhida
import { $ } from '../util.js';
import { PISTAS } from '../mundo/pistas.js';
import { atual, tracado } from '../mundo/pista.js';
import { mostrarPista } from '../mundo/cena.js';
import { corrida } from '../corrida/estado.js';
import { desenharPista } from './mapa.js';
import { mundoNaPlaca, prepararMundo, prepararMundos } from './preparo.js';

const PRESSA = 9; // milissegundos por quadro para montar um mundo que ainda não ficou pronto
let escolhida = atual, cartoes = [], aoCorrer, querCorrer = null;

export const pistasAbertas = () => !$('pistas').hidden;
export const pistaEscolhida = () => PISTAS[escolhida].id;

function marcar() {
  cartoes.forEach((c, i) => c.setAttribute('aria-pressed', i === escolhida));
  localStorage.setItem('pista', PISTAS[escolhida].id);
  querCorrer = null;
  mostrarEspera();
}
// Enquanto o mundo não fica pronto, um kart dá voltas no desenho da pista
let esperando = -1;
function mostrarEspera() {
  const falta = escolhida !== atual && !mundoNaPlaca(escolhida), fundo = $('pistas-espera');
  fundo.classList.toggle('mostra', falta);
  if (!falta || esperando === escolhida) return;
  esperando = escolhida;
  fundo.dataset.pista = PISTAS[escolhida].id;
  fundo.replaceChildren();
  const svg = desenharPista(fundo, tracado(escolhida)), trilho = svg.querySelector('.estrada').getAttribute('d');
  svg.insertAdjacentHTML('beforeend', [0, 0.05, 0.1, 0.15].map((atraso, n) =>
    `<circle r="${17 - n * 3.5}" class="corre" opacity="${1 - n * 0.22}"><animateMotion dur="2.6s" begin="${atraso - 2.6}s" repeatCount="indefinite" path="${trilho}"/></circle>`).reverse().join(''));
}
// "correr" é chamado ao tocar de novo na pista que já está escolhida
export function ligarPistas(correr) {
  aoCorrer = correr;
  cartoes = PISTAS.map((p, i) => {
    const b = document.createElement('button'), nome = document.createElement('span');
    b.className = `pista ${p.id}`;
    desenharPista(b, tracado(i));
    nome.textContent = p.nome;
    b.append(nome);
    b.onclick = () => { if (i === escolhida) correr(); else { escolhida = i; marcar(); } };
    $('pistas-lista').append(b);
    return b;
  });
}
export function abrirPistas() {
  escolhida = atual;
  marcar();
  corrida.passeio = corrida.relogio;
  $('pistas').hidden = false;
  document.body.classList.add('escolhendo-pista');
}
export function fecharPistas() {
  querCorrer = null;
  $('pistas').hidden = true;
  corrida.passeio = null;
  document.body.classList.remove('escolhendo-pista');
}
export function trocarPista(n) {
  escolhida = (escolhida + n + PISTAS.length) % PISTAS.length;
  marcar();
}
// Chamado a cada quadro com a tela aberta: mostra o mundo escolhido assim que ele fica pronto
export function cuidarDasPistas() {
  if (escolhida === atual) { prepararMundos(); return; }
  if (!prepararMundo(escolhida, performance.now() + PRESSA)) return;
  mostrarPista(escolhida);
  corrida.passeio = corrida.relogio;
  mostrarEspera();
  if (querCorrer) aoCorrer(...querCorrer);
}
// Devolve true se já dá para correr. Se o mundo ainda não ficou pronto, a corrida começa sozinha quando ele ficar
export function confirmarPista(...dados) {
  if (escolhida !== atual) { querCorrer = dados; return false; }
  fecharPistas();
  return true;
}
