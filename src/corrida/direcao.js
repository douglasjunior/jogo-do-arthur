import * as P from '../mundo/pista.js';
import * as C from '../controles.js';
import * as S from '../som/som.js';
import { VOLTAS, velocidadeFinal, forcaDaArrancada, VEL_TURBO, VEL_FOGUETE, VIRADA, limitar, suave } from '../util.js';
import { corrida } from './estado.js';
import { comandoRival } from './rivais.js';
import { escorregar } from './batidas.js';

const q = P.novoQuadro();

export function moverKart(k, dt, aoTerminar) {
  if (k.cambalhota > 0 || k.foguete > 0) k.empurrao = 0;
  if (k.cambalhota > 0) {
    k.acelerando = false;
    k.cambalhota = Math.max(0, k.cambalhota - dt / k.salto.dura);
    const arco = Math.sin(Math.PI * k.cambalhota);
    k.h = k.alturaDaCambalhota * k.cambalhota ** 2 + k.salto.altura * arco ** 2;
    k.tonto = Math.max(0, k.tonto - dt);
    k.apertouPoder = false;
    return;
  }
  P.quadro(k.s, q);
  if (k.foguete > 0 && !k.fim) voarSozinho(k, dt);
  else dirigir(k, dt);
  escorregar(k, dt);
  contarVoltas(k, aoTerminar);
}

// O foguete ignora os comandos: vai para o meio da pista e segue em frente
function voarSozinho(k, dt) {
  k.apertouPoder = false;
  k.giro = 0;
  k.a -= k.a * suave(6, dt);
  k.d -= k.d * suave(3, dt);
  k.v += (VEL_FOGUETE - k.v) * suave(5, dt);
  k.s += k.v * dt / Math.max(0.4, 1 - q.k * k.d);
}

function dirigir(k, dt) {
  const comandaAqui = k.piloto === 'aqui' && !k.fim;
  const cmd = comandaAqui ? C.comando(k.indice)
    : comandoRival(k, { dt, relogio: corrida.relogio, lider: Math.max(...corrida.pessoas.map((k) => k.s)), poderes: corrida.poderes });
  k.apertouPoder = cmd.poder;
  k.mira = cmd.mira;
  // Logo depois da batida o rival perde um pouco a direção, senão ele volta na hora para cima do outro
  if (k.piloto === 'robo') cmd.lado *= 1 - 0.85 * Math.min(1, Math.abs(k.empurrao) / 5);
  if (k.fim) cmd.ritmo = 0.6;
  const acelera = k.acelerando = !cmd.freia && cmd.acelera;
  let max = k.turbo > 0 ? VEL_TURBO : velocidadeFinal(k.heroi) * (cmd.ritmo ?? 1);
  if (k.cometa > 0) max *= 1.2;
  else if (k.gigante > 0) max *= 1.15;
  // Na grama o kart fica bem mais lento. Com turbo, cometa ou gigante ele passa direto e dá para cortar caminho
  if (Math.abs(k.d) > P.MEIA_ESTRADA + 1.2 && !(k.turbo > 0 || k.cometa > 0 || k.gigante > 0)) max *= 0.5;
  if (k.tonto > 0) max = 9;
  if (k.grudado > 0) max = 8;
  if (k.amassado > 0) max = Math.min(max, 10);
  k.turbo = Math.max(0, k.turbo - dt);
  k.tonto = Math.max(0, k.tonto - dt);

  if (cmd.freia) k.v = Math.max(-10, k.v - 42 * dt);
  else if (acelera && k.v <= max) {
    // Como num carro de verdade: arranca forte e vai ganhando cada vez menos perto da velocidade final
    const forca = forcaDaArrancada(k.heroi) * (k.cometa > 0 || k.gigante > 0 ? 2.5 : 1);
    k.v = Math.min(max, k.v + (k.turbo > 0 ? 60 : forca * (max * 1.04 - k.v)) * dt);
  }
  else k.v += (acelera ? max - k.v : -k.v) * suave(acelera ? 2.5 : 0.9, dt);
  if (k.grudado > 0) k.v = Math.min(k.v, 8);
  if (k.amassado > 0) k.v = Math.max(-10, Math.min(k.v, 10));

  k.giro += (cmd.lado - k.giro) * suave(14, dt);
  if (comandaAqui) {
    // Direção livre: o kart aponta para onde o jogador virar, até na contramão.
    // Parado ele não vira; de ré, vira ao contrário, como um carro.
    const embalo = k.v / (Math.abs(k.v) + 5), forca = cmd.acelera && k.v >= 0 ? Math.max(0.45, embalo) : embalo;
    const anda = k.v * Math.cos(k.a) / Math.max(0.4, 1 - q.k * k.d) * dt;
    k.d += k.v * Math.sin(k.a) * dt;
    k.s += anda;
    // "a" é medido a partir da pista: descontar a curva mantém o kart reto no mundo
    k.a += k.giro * forca * VIRADA * dt - q.k * anda;
    k.a = Math.atan2(Math.sin(k.a), Math.cos(k.a));
  } else {
    k.a += (cmd.lado * 0.5 - k.a) * suave(7, dt);
    k.d += k.v * Math.sin(k.a) * dt;
    k.s += k.v * Math.cos(k.a) / Math.max(0.4, 1 - q.k * k.d) * dt;
  }
  if (Math.abs(k.d) > P.limiteEm(k.s, k.d)) {
    k.d = P.naPista(k.s, k.d);
    // Raspar na mureta tira pouca velocidade; bater de frente quase para
    if (Math.sin(k.a) * k.v * k.d > 0) k.v *= 1 - Math.abs(Math.sin(k.a)) * suave(6, dt);
  }
}

function contarVoltas(k, aoTerminar) {
  const volta = limitar(Math.floor(k.s / P.COMPRIMENTO) + 1, 1, VOLTAS);
  if (volta > k.volta) { k.volta = volta; if (k.local) S.sons[volta === VOLTAS ? 'ultimaVolta' : 'volta'](); }
  if (!k.fim && k.s >= VOLTAS * P.COMPRIMENTO) {
    k.fim = ++corrida.chegaram;
    k.tempo = corrida.relogio - corrida.verdeEm;
    if (k.pessoa) aoTerminar(k);
  }
}

export function darTurbo(k, t) {
  if (k.tonto > 0 || k.grudado > 0 || k.cambalhota > 0 || k.amassado > 0 || k.foguete > 0) return false;
  k.turbo = Math.max(k.turbo, t);
  if (k.local) S.sons.turbo();
  return true;
}
