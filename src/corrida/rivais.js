// Como os rivais dirigem. Cada corrida sorteia quem é craque e quem é trapalhão.
import * as P from '../mundo/pista.js';
import { limitar } from '../util.js';

const NIVEIS = [1, 0.85, 0.6, 0.35, 0.1]; // 1 = craque, 0 = trapalhão
const entre = (a, b) => a + Math.random() * (b - a);

export function sortearPilotos(karts) {
  const niveis = [...NIVEIS];
  for (const k of karts) {
    k.habilidade = 0.6;
    if (!k.pessoa) {
      const [nivel] = niveis.splice(Math.floor(Math.random() * niveis.length), 1);
      k.habilidade = limitar((nivel ?? Math.random()) + entre(-0.1, 0.1), 0, 1);
    }
    k.distraido = 0;
    k.proximoErro = tempoAteErrar(k);
  }
}
// O trapalhão erra a cada poucos segundos; o craque, uma vez ou outra na corrida
const tempoAteErrar = (k) => (7 + 45 * k.habilidade ** 1.5) * entre(0.7, 1.4);

export function comandoRival(k, { dt, relogio, lider, poderes }) {
  const h = k.habilidade;
  let alvo = Math.sin(relogio * 0.35 + k.fase) * P.MEIA_ESTRADA * (0.65 - 0.3 * h);

  // Quem é esperto mira nas caixinhas
  if (!k.poder && h > 0.3) {
    let perto = 65;
    for (const c of poderes.caixas) {
      const ds = P.distCurta(c.s, k.s);
      if (!poderes.caixaDisponivel(c) || ds <= 2 || ds > 45) continue;
      const custo = ds + Math.abs(c.d - k.d) * 1.5;
      if (custo < perto) { perto = custo; alvo = c.d; }
    }
  }
  alvo = poderes.desviar(k, alvo);

  // Distração: vai parar na grama e, se a mureta estiver perto, bate nela
  k.proximoErro -= dt;
  if (k.proximoErro <= 0) {
    k.distraido = 1.6 + (1 - h);
    k.ladoDoErro = k.d > 0 ? 1 : -1;
    k.proximoErro = k.distraido + tempoAteErrar(k);
  }
  if (k.distraido > 0) {
    k.distraido -= dt;
    const mureta = P.limiteEm(k.s, k.ladoDoErro);
    alvo = k.ladoDoErro * (Math.min(mureta, P.MEIA_ESTRADA + 6) + 4);
    if (Math.abs(k.d) >= mureta - 0.05) { k.distraido = 0; k.v *= 0.35; }
  }

  // Ninguém corre sempre igual: o ritmo sobe e desce devagar, como em gente de verdade
  let ritmo = 0.88 + 0.11 * h + 0.02 * Math.sin(relogio * 0.09 + k.fase * 2);
  // Quem abre muita vantagem relaxa, o trapalhão mais que o craque; quem ficou longe se anima um pouco
  ritmo -= (0.1 + 0.16 * (1 - h)) * limitar((k.s - lider - 20) / 110, 0, 1);
  ritmo += 0.03 * limitar((lider - k.s - 40) / 80, 0, 1);
  return { lado: limitar((alvo - k.d) * 0.35, -1, 1), acelera: true, freia: false, ritmo };
}
