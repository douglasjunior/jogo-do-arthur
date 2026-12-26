// Batida entre karts: um joga o outro para o lado, e quem virou para bater empurra mais.
import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import * as S from '../som/som.js';
import { limitar, suave } from '../util.js';
import { soltar } from '../mundo/particulas.js';
import { escalaGigante } from '../poderes/transformacoes.js';
import { LARGURA_FOGUETE } from '../poderes/foguete.js';
import { corrida } from './estado.js';

const LARGURA = 2.6, COMPRIMENTO = 3.6; // espaço que dois karts ocupam lado a lado e em fila
const ENTRE_BATIDAS = 0.3; // segundos até a mesma dupla poder bater de novo
const meio = new THREE.Vector3();

// O gigante e o foguete não saem do lugar; o cometa só segura firme contra o gigante
const firme = (k, outro) => k.gigante > 0 || k.foguete > 0 || (k.cometa > 0 && outro.gigante > 0);
// O escudo dá vantagem na trombada: quem está com ele quase não balança, e o outro vai mais longe
function leveza(k, outro) {
  const meu = k.escudo > 0, dele = outro.escudo > 0;
  return meu === dele ? 1 : meu ? 0.3 : 1.5;
}
const tamanho = (k) => (k.foguete > 0 ? LARGURA_FOGUETE : escalaGigante(k));
const naPista = (d) => limitar(d, -P.LIMITE, P.LIMITE);

// De 0 a 1: quanto o kart está indo e virando para cima do outro (lado = -1 ou 1)
function vontade(k, lado) {
  const indo = Math.max(0, Math.sin(k.a) * k.v * lado) / 9, virando = Math.max(0, k.giro * lado) * 0.35;
  return Math.min(1, indo + virando);
}
// Quem quis bater joga o outro longe e quase não sai do lugar
const empurraoDe = (vontadeDoOutro, minha) => Math.max(3, 6 + 11 * vontadeDoOutro - 3 * minha);

function bater(a, b, lado, atras, frente) {
  const va = vontade(a, -lado), vb = vontade(b, lado);
  if (!firme(a, b)) a.empurrao = lado * (firme(b, a) ? 15 : empurraoDe(vb, va) * leveza(a, b));
  if (!firme(b, a)) b.empurrao = -lado * (firme(a, b) ? 15 : empurraoDe(va, vb) * leveza(b, a));
  // Batida na traseira: o da frente ganha um tranco e o de trás perde embalo
  if (atras && atras.v > frente.v) {
    const diferenca = atras.v - frente.v;
    if (!firme(frente, atras)) frente.v += diferenca * 0.6 * leveza(frente, atras);
    if (!firme(atras, frente)) atras.v -= diferenca * 0.6 * leveza(atras, frente);
  }
  meio.addVectors(a.m.grupo.position, b.m.grupo.position).multiplyScalar(0.5);
  meio.y += 0.8;
  soltar(meio, 0xffd23f, 5, 9, 0.35);
  soltar(meio, 0xfffaf0, 4, 7, 0.3);
  if (a.humano || b.humano) S.sons.batida(Math.max(va, vb));
}

// Desencosta os dois; se um não pode sair do lugar, o outro sai por ele
function desencostar(a, b, lado, sobra, dt) {
  const passo = sobra * suave(14, dt), fa = firme(a, b), fb = firme(b, a);
  if (fa && fb) return;
  const parteA = fb ? 1 : leveza(a, b) / (leveza(a, b) + leveza(b, a)), parteB = fa ? 1 : 1 - parteA;
  const antesA = a.d, antesB = b.d;
  if (!fa) a.d = naPista(a.d + lado * passo * parteA);
  if (!fb) b.d = naPista(b.d - lado * passo * parteB);
  // Quem está na mureta não tem para onde ir
  const falta = passo - Math.abs(a.d - antesA) - Math.abs(b.d - antesB);
  if (falta > 0 && !fa && !fb) {
    if (Math.abs(a.d) < P.LIMITE) a.d = naPista(a.d + lado * falta);
    else b.d = naPista(b.d - lado * falta);
  }
}

export function encontroes(dt) {
  const { karts, poderes, relogio } = corrida;
  for (let i = 0; i < karts.length; i++)
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j], ds = P.distCurta(a.s, b.s), dd = a.d - b.d;
      const escala = (tamanho(a) + tamanho(b)) / 2;
      const sobraLado = LARGURA * escala - Math.abs(dd), sobraFila = COMPRIMENTO * escala - Math.abs(ds);
      if (sobraLado < 0 || sobraFila < 0 || Math.abs(a.h - b.h) > 1.5 * escala) continue;
      poderes.amassar(a, b);
      poderes.amassar(b, a);
      poderes.atropelar(a, b);
      poderes.atropelar(b, a);
      if (a.cambalhota || b.cambalhota) continue;
      const lado = Math.sign(dd) || 1, emFila = sobraFila < sobraLado;
      if (!(relogio - a.batidas.get(b) < ENTRE_BATIDAS)) {
        a.batidas.set(b, relogio);
        const [frente, atras] = ds > 0 ? [a, b] : [b, a];
        bater(a, b, lado, emFila && atras, frente);
      }
      desencostar(a, b, lado, sobraLado, dt);
    }
}

// O empurrão escorrega o kart para o lado e vai perdendo força
export function escorregar(k, dt) {
  if (!k.empurrao) return;
  k.d += k.empurrao * dt;
  k.empurrao *= Math.exp(-4 * dt);
  if (Math.abs(k.d) > P.LIMITE) { k.d = naPista(k.d); k.empurrao *= -0.35; } // quica na mureta
  if (Math.abs(k.empurrao) < 0.2) k.empurrao = 0;
}
