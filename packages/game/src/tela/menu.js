import { HEROIS, PERSONAGENS } from '../herois.js';
import { criarKart } from '../kart/kart.js';
import { $, JOGADORES } from '../util.js';
import { dupla, sozinho, faltaControle } from '../controles.js';
import { cena } from '../mundo/cena.js';
import { corrida } from '../corrida/estado.js';
import { limpar } from '../corrida/corrida.js';
import { estaPronto, prepararPersonagens, criarCarregando } from './preparo.js';

// Guarda "h" (herói) ou "r" (robozinho) e a posição, para continuar valendo
// se o personagem mudar de nome ou se entrarem heróis novos
const GAVETAS = ['heroi', 'heroi2'], T = PERSONAGENS.length;
function salvarEscolha(j) {
  const n = corrida.escolhidos[j];
  localStorage.setItem(GAVETAS[j], n < HEROIS.length ? `h${n}` : `r${n - HEROIS.length}`);
}
function heroiSalvo(j) {
  const [, tipo, n] = /^([hr]?)(\d+)$/.exec(localStorage.getItem(GAVETAS[j]) ?? '') ?? [];
  const i = Number(n) + (tipo === 'r' ? HEROIS.length : 0);
  return PERSONAGENS[i] ? i : j;
}
corrida.escolhidos = [heroiSalvo(0), heroiSalvo(1)];

// Barrinhas de 1 a 5
const barra = (nome, nota) => `<span>${nome}</span><i role="img" aria-label="${nota} de 5">${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= nota ? 'cheia' : ''}"></b>`).join('')}</i>`;

// Os números do jogador 2 terminam em 2 na página: ant2, heroi-nome2...
const fim = (j) => (j ? '2' : '');
const carregando = [criarCarregando(), criarCarregando()];
function porNaVitrine(j) {
  const h = PERSONAGENS[corrida.escolhidos[j]];
  if (corrida.vitrines[j]) cena.remove(corrida.vitrines[j].grupo);
  corrida.vitrines[j] = estaPronto(h) ? criarKart(h) : carregando[j];
  cena.add(corrida.vitrines[j].grupo);
}
// Chamado a cada quadro da tela de início: troca o "carregando" pelo kart assim que ele fica pronto
export function cuidarDaVitrine() {
  const naTela = corrida.escolhidos.slice(0, corrida.vitrines.length);
  prepararPersonagens(naTela);
  naTela.forEach((n, j) => { if (corrida.vitrines[j].carregando && estaPronto(PERSONAGENS[n])) porNaVitrine(j); });
}
function mostrarHeroi(j) {
  const h = PERSONAGENS[corrida.escolhidos[j]];
  porNaVitrine(j);
  $(`heroi-nome${fim(j)}`).textContent = h.nome;
  $(`notas${fim(j)}`).innerHTML = barra('Velocidade final', h.velocidade) + barra('Arrancada', h.arrancada);
}
// Em dupla, a corrida só começa quando os dois estiverem prontos
let prontos = [false, false];
function mostrarPronto(j) {
  const b = $(`pronto${fim(j)}`), tecla = dupla.donos?.[j] === 'teclado' ? 'Enter' : 'A';
  b.classList.toggle('sim', prontos[j]);
  if (faltaControle(j)) { b.textContent = 'Aperte um botão no controle'; return; }
  b.innerHTML = prontos[j] ? (prontos[1 - j] ? '✓ Pronto!' : '✓ Pronto! Esperando…') : `Pronto? <kbd>${tecla}</kbd>`;
}
function mudarPronto(j, sim) {
  prontos[j] = sim;
  [0, 1].forEach(mostrarPronto);
}
// Chamado a cada quadro: refaz os botões quando um controle aparece ou some
let faltavam = '';
export function atualizarProntos() {
  const faltam = [0, 1].map(faltaControle).join();
  if (faltam === faltavam) return;
  faltavam = faltam;
  [0, 1].forEach(mostrarPronto);
}
// Devolve true quando os dois já confirmaram
export function darPronto(j) {
  mudarPronto(j, true);
  return prontos.every(Boolean);
}

export function mostrarVitrine() {
  prontos = [false, false];
  [0, 1].forEach(mostrarPronto);
  limpar();
  corrida.vitrines.forEach((v) => cena.remove(v.grupo));
  corrida.vitrines = [];
  // Os dois jogadores nunca ficam com o mesmo personagem
  if (corrida.escolhidos[0] === corrida.escolhidos[1]) corrida.escolhidos[1] = (corrida.escolhidos[1] + 1) % T;
  for (let j = 0; j < JOGADORES; j++) mostrarHeroi(j);
}

export function irMenu() {
  if (corrida.temNovidade) return location.reload();
  corrida.estado = 'menu';
  sozinho.controle = null; // no início, qualquer controle pode escolher e entrar
  document.body.classList.remove('correndo');
  document.body.classList.add('no-menu');
  $('menu').hidden = false; $('fim').hidden = $('pausa').hidden = true;
  $('placares').replaceChildren();
  $('contagem').hidden = true;
  mostrarVitrine();
}

export function trocarHeroi(n, j = 0) {
  const outro = JOGADORES > 1 ? corrida.escolhidos[1 - j] : -1;
  do corrida.escolhidos[j] = (corrida.escolhidos[j] + n + T) % T; while (corrida.escolhidos[j] === outro);
  salvarEscolha(j);
  mostrarHeroi(j);
  mudarPronto(j, false); // trocou de personagem: precisa confirmar de novo
}
