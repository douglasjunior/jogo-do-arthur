// Braço que gira no ombro, com a mão de cada personagem: para o pódio e para comemorar na corrida.
import * as THREE from 'three';
import { caixa, bola, peca, membro, porteDe, punhoDePelo, tatuar } from './pecas.js';
import { maoDeDino } from './piloto-dino.js';
import { asaNoBraco } from './piloto-ptero.js';

export const LEVANTADO = 2.6; // giro do braço lá em cima

// x diz o lado: 1 ou -1
export function bracoSolto(p, h, x) {
  const c = h.cores, { alto, largo, grosso } = porteDe(h), ombro = new THREE.Group(), braco = new THREE.Group();
  ombro.position.set(x * (0.6 + largo), 0.92 + alto * 0.7, 0);
  p.add(ombro);
  braco.scale.setScalar(grosso);
  ombro.add(braco);
  membro(braco, h, c.roupa, [0, 0, 0], [0, -0.36, 0], 0.17);
  tatuar(membro(braco, h, h.mangaCurta ? c.pele : c.roupa, [0, -0.36, 0], [0, -0.7, 0], 0.15), h);
  if (c.pelo) punhoDePelo(braco, c.pelo, 0, -0.64, 0);
  if (h.ptero) asaNoBraco(braco, h, x);
  if (h.dino || h.raptor || h.ptero || h.spino) maoDeDino(braco, h, 0, -0.84, 0);
  else if (h.redondo) tatuar(peca(braco, bola, c.detalhe, 0, -0.84, 0), h).scale.setScalar(0.2);
  else peca(braco, caixa(0.34, 0.34, 0.34), c.detalhe, 0, -0.84, 0);
  return ombro;
}
