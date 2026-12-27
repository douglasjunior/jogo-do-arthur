// A largada: semáforo, contagem e a arrancadinha para quem acelerar bem na hora do verde.
import * as C from '../controles.js';
import * as S from '../som/som.js';
import { $ } from '../util.js';
import { corrida } from './estado.js';
import { darTurbo } from './direcao.js';

const DURACAO = 3.6;
const ANTES = 0.3, DEPOIS = 0.4; // quanto antes e depois do verde ainda conta como "na hora"
const PE_FORA = 0.5; // apertar sem parar não vale: o pé precisa estar fora do acelerador antes
const ARRANCADINHA = 0.6;
const LUZES = { 3: 'vermelho', 2: 'vermelho amarelo', 1: 'amarelo', 0: 'verde' };

function mostrar(n) {
  $('contagem').hidden = false;
  $('semaforo').className = LUZES[n];
  $('numero').textContent = n || 'Já!';
}

export function prepararLargada() {
  corrida.contagem = DURACAO; // segundos até o verde; depois dele, fica negativa
  corrida.locais.forEach((k) => { k.pisando = k.largouBem = false; k.soltouEm = Infinity; k.pisouEm = Infinity; });
  mostrar(3);
}

function pisouNaHora(k) {
  const pisa = C.comando(k.indice).acelera, agora = corrida.contagem;
  if (pisa && !k.pisando) k.pisouEm = k.soltouEm - agora >= PE_FORA ? agora : Infinity;
  if (!pisa && k.pisando) k.soltouEm = agora;
  k.pisando = pisa;
  return pisa && k.pisouEm <= ANTES;
}

function arrancar(k) {
  if (!darTurbo(k, ARRANCADINHA)) return false;
  if (k.local) S.sons.turbo();
  return true;
}

// Devolve true no instante do verde
export function passoDaLargada(dt) {
  if (corrida.contagem <= -0.8) return false;
  const antes = Math.ceil(corrida.contagem);
  corrida.contagem -= dt;
  const n = Math.max(0, Math.ceil(corrida.contagem)), verde = antes > 0 && n === 0;
  if (n !== antes && n > 0) S.sons.conta();
  if (verde) {
    S.sons.vai();
    // Os rivais craques também acertam a largada de vez em quando
    for (const k of corrida.karts) if (!k.pessoa && Math.random() < 0.5 * k.habilidade) arrancar(k);
  }
  if (corrida.contagem > -DEPOIS)
    for (const k of corrida.locais)
      if (k.piloto === 'aqui' && pisouNaHora(k) && n === 0 && !k.largouBem) k.largouBem = arrancar(k);
  if (corrida.contagem <= -0.8) $('contagem').hidden = true;
  else mostrar(Math.min(3, n));
  return verde;
}
