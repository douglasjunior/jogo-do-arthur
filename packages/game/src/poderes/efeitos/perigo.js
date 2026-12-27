// Aviso embaixo da tela, logo atrás do kart: mostra o que vem vindo e de que lado.
import * as P from '../../mundo/pista.js';
import { sons } from '../../som/som.js';
import { ICONES } from './icones.js';
import { NOMES } from '../tipos.js';
import { imune } from '../transformacoes.js';

const ALCANCE = 55; // de quão longe avisa sobre um rival perigoso
const QUEM_ATROPELA = ['foguete', 'gigante', 'cometa'];

function ameacaPara(k, karts, misseis, bumerangue) {
  let pior = null;
  const considerar = (tipo, distancia, d) => { if (!pior || distancia < pior.distancia) pior = { tipo, distancia, d }; };
  if (k.fim || imune(k) || k.cambalhota > 0) return null;
  for (const m of misseis) if (m.alvo === k.id && m.rumo > 0) considerar('missil', Math.abs(P.distCurta(k.s, m.s)), m.d);
  if (bumerangue && P.distCurta(k.s, bumerangue.s) < ALCANCE) considerar('bumerangue', P.distCurta(k.s, bumerangue.s), bumerangue.d);
  for (const r of karts) {
    const tipo = r !== k && !r.fim && QUEM_ATROPELA.find((t) => r[t] > 0), atras = P.distCurta(k.s, r.s);
    if (tipo && atras > -1 && atras < ALCANCE && r.v > k.v - 3) considerar(tipo, atras, r.d);
  }
  return pior;
}

export function avisarPerigo(k, karts, misseis, bumerangue, dt, pulso) {
  const el = k.perigo, ameaca = ameacaPara(k, karts, misseis, bumerangue);
  el.hidden = !ameaca;
  if (!ameaca) return 1;
  const perto = 1 - Math.min(ameaca.distancia / ALCANCE, 1);
  if (el.dataset.tipo !== ameaca.tipo) {
    el.dataset.tipo = ameaca.tipo;
    el.innerHTML = `<i></i>${ICONES[ameaca.tipo]}`;
    el.setAttribute('aria-label', `Cuidado: ${NOMES[ameaca.tipo]} vindo atrás`);
  }
  // Quanto mais perto, maior o aviso e mais rápido ele bate
  pulso += dt / (0.16 + (1 - perto) * 0.6);
  if (dt > 0 && pulso >= 1) { pulso %= 1; sons.avisoMissil(); }
  const lado = Math.max(-1, Math.min(1, (ameaca.d - k.d) * Math.cos(k.a) / 12));
  el.style.setProperty('--lado', lado.toFixed(3));
  el.style.setProperty('--tamanho', (0.7 + 0.45 * perto + 0.18 * (1 - pulso)).toFixed(3));
  return pulso;
}
