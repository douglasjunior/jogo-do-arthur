import * as THREE from 'three';
import { comMolde } from './juntar.js';
import { caixa, bola, peca, membro, porteDe } from './pecas.js';
import { montarPiloto } from './piloto.js';
import { velaNasCostas } from './piloto-spino.js';
import { raboDeShihTzu } from './piloto-shihtzu.js';
import { bracoSolto } from './braco.js';
import { raboDeRaptor, peDeRaptor, vestirEscamas } from './piloto-raptor.js';
import { peDePtero } from './piloto-ptero.js';

// O personagem fora do kart, com os pés em y = 0. Os braços giram no ombro.
export const criarPilotoEmPe = comMolde((h) => {
  const grupo = new THREE.Group(), p = new THREE.Group(), cabeca = new THREE.Group(), c = h.cores;
  p.position.y = 0.95;
  const { alto, largo, grosso, cabeca: tamanho } = porteDe(h), perna = 0.28 + largo * 0.4;
  cabeca.position.y = 1.7 + alto;
  cabeca.scale.setScalar(tamanho);
  p.add(cabeca);
  grupo.add(p);
  montarPiloto(p, cabeca, h);
  if (h.spino) {
    velaNasCostas(p, h, 0.1);
    // De frente a vela seria só um risco: ele fica um pouco de lado, olhando para a frente
    p.rotation.y = -0.6;
    cabeca.rotation.y = 0.35;
  }
  if (h.raptor || h.spino) raboDeRaptor(p, h, [[0, 0.4, -0.25], [-0.1, 0.25, -0.8], [-0.45, 0.25, -1.15], [-0.95, 0.45, -1.15], [-1.3, 0.85, -1], [-1.3, 1.35, -0.95], [-1.05, 1.65, -1]]);
  if (h.shihtzu) raboDeShihTzu(p, h, [[0, 0.25, -0.4], [0.05, 0.7, -0.85], [0.15, 1.2, -0.95], [0.35, 1.45, -0.7]]);
  const calca = c.calca ?? (h.antenas ? c.detalhe : c.roupa);
  const bracos = [-1, 1].map((x) => {
    membro(p, h, calca, [x * (perna - 0.02), 0.2, 0], [x * perna, -0.6, 0], 0.21 * grosso);
    if (c.bota) membro(p, h, c.bota, [x * perna, -0.42, 0], [x * perna, -0.68, 0], 0.23 * grosso);
    if (h.raptor) peDeRaptor(p, h, x * 0.28, -0.79, 0.1);
    else if (h.ptero || h.spino) peDePtero(p, h, x * perna, -0.82, 0.1, grosso);
    else if (h.redondo) peca(p, bola, c.bota ?? c.detalhe, x * perna, -0.77, 0.1).scale.set(0.24, 0.18, 0.34);
    else peca(p, caixa(0.44, 0.3, 0.62), 0x2c3048, x * 0.28, -0.8, 0.08);
    return bracoSolto(p, h, x);
  });
  if (h.raptor || h.spino) vestirEscamas(grupo, h);
  return { grupo, cabeca, bracos };
});
