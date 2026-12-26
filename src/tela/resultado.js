// A lista de chegada: a colocação e o tempo de cada um. Aparece antes do troféu.
import { $, VOLTAS, JOGADORES } from '../util.js';
import * as P from '../mundo/pista.js';

const ESPERA = 1; // segundos até aceitar o botão, para não pular sem querer
let abertoEm = 0;
export const resultadoAberto = () => !$('resultado').hidden;
export const podeFecharResultado = () => resultadoAberto() && performance.now() - abertoEm > ESPERA * 1000;

function relogio(segundos) {
  const c = Math.round(segundos * 100), dois = (n) => String(n).padStart(2, '0');
  return `${Math.floor(c / 6000)}:${dois(Math.floor(c / 100) % 60)},${dois(c % 100)}`;
}

// Quem ainda está correndo ganha o tempo que faria mantendo a média até a chegada
function temposDe(ordem, agora) {
  let anterior = 0;
  return ordem.map((k) => {
    const falta = Math.max(0, VOLTAS * P.COMPRIMENTO - k.s);
    const tempo = k.tempo || agora + falta / Math.max(15, k.s / agora);
    return (anterior = k.tempo || Math.max(tempo, anterior + 0.05));
  });
}

// "ordem" são os karts do primeiro ao último; "agora" são os segundos desde o verde
export function abrirResultado(ordem, agora) {
  const tempos = temposDe(ordem, agora);
  $('resultado-lista').replaceChildren(...ordem.map((k, i) => {
    const li = document.createElement('li'), cor = document.createElement('i'), nome = document.createElement('span'), tempo = document.createElement('b');
    li.className = k.humano ? 'eu' : '';
    li.style.setProperty('--ordem', i);
    li.dataset.lugar = i + 1;
    cor.style.background = `#${k.heroi.cores.roupa.toString(16).padStart(6, '0')}`;
    nome.textContent = k.heroi.nome + (k.humano && JOGADORES > 1 ? ` (Jogador ${k.indice + 1})` : '');
    tempo.textContent = relogio(tempos[i]);
    li.append(cor, nome, tempo);
    return li;
  }));
  $('resultado').hidden = false;
  document.body.classList.add('no-resultado');
  abertoEm = performance.now();
}
export function fecharResultado() {
  $('resultado').hidden = true;
  document.body.classList.remove('no-resultado');
}
