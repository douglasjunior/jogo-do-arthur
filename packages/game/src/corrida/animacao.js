import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { ALTURA_RODA } from '../util.js';
import { soltar } from '../mundo/particulas.js';
import { escalaGigante, recuperarForma } from '../poderes/transformacoes.js';
import { corrida } from './estado.js';
import { DURACAO_FESTA } from '../poderes/transformacoes.js';
import { LEVANTADO } from '../kart/braco.js';

const q = P.novoQuadro(), frente = new THREE.Vector3();
const pivo = new THREE.Vector3(0, 1.5, 0), normal = new THREE.Vector3();
const giro = new THREE.Quaternion(), apoio = new THREE.Vector3(), posTurbo = new THREE.Vector3();

export function girarKart(g, restante, voltas) {
  const progresso = 1 - restante;
  const angulo = voltas * 2 * Math.PI * progresso ** 2 * (3 - 2 * progresso);
  giro.copy(g.quaternion);
  g.rotateX(angulo);
  g.position.add(apoio.copy(pivo).applyQuaternion(giro)).sub(apoio.copy(pivo).applyQuaternion(g.quaternion));

  // A menor projeção das peças na normal da pista mantém o kart acima do chão.
  normal.crossVectors(q.r, q.t).normalize();
  let folga = 0;
  g.updateMatrixWorld(true);
  g.traverse((m) => {
    if (!m.isMesh || !m.material.depthWrite) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const e = m.matrixWorld.elements;
    const x = normal.x * e[0] + normal.y * e[1] + normal.z * e[2];
    const y = normal.x * e[4] + normal.y * e[5] + normal.z * e[6];
    const z = normal.x * e[8] + normal.y * e[9] + normal.z * e[10];
    const base = normal.dot(apoio.set(e[12], e[13], e[14]).sub(q.p));
    for (const { min, max } of m.geometry.userData.caixas ?? [m.geometry.boundingBox]) {
      const altura = base + Math.min(x * min.x, x * max.x)
        + Math.min(y * min.y, y * max.y) + Math.min(z * min.z, z * max.z);
      folga = Math.max(folga, ALTURA_RODA - altura);
    }
  });
  g.position.addScaledVector(normal, folga);
}

// Acertou alguém: solta a mão direita do volante, vibra com o braço para cima e pula no banco
const ALTURA_DO_PILOTO = 0.78;
function comemorar(k) {
  const m = k.m, festa = k.festa > 0, passou = DURACAO_FESTA - k.festa;
  m.bracoDaFesta.visible = festa;
  m.bracoDireito.visible = m.maoDireita.visible = !festa;
  if (m.asas.length) m.asas[0].visible = !festa; // a asa direita vai com o braço
  // Sobe e desce o braço com calma, no começo e no fim
  const f = festa ? Math.min(1, passou / 0.22, k.festa / 0.22) : 0, sobe = f * f * (3 - 2 * f);
  m.bracoDaFesta.rotation.set(-1.2 * (1 - sobe), 0, -sobe * (LEVANTADO - 0.25 + Math.sin(passou * 17) * 0.35));
  m.bracoDaFesta.scale.setScalar(1 + sobe * 0.4); // maior, para aparecer ao lado da cabeça de quem é visto de costas
  m.cabeca.rotation.z = sobe * Math.sin(passou * 10) * 0.17;
  m.piloto.position.y = ALTURA_DO_PILOTO + sobe * Math.abs(Math.sin(passou * 8.5)) * 0.3;
  if (festa && m.asas.length) m.asas[1].rotation.z = sobe * Math.sin(passou * 17) * 0.3;
}

// Quanto a roda gira neste quadro. Devagar, ela rola certinho com o asfalto. Rápido, o giro de verdade é tanto que os
// raios e os gomos caem quase no mesmo lugar a cada poucos quadros, e o olho vê a roda parada ou girando para trás.
// Por isso, acima de ROLA_CERTO o giro continua subindo com a velocidade, só que mais devagar
const ROLA_CERTO = 6, SOBE = 0.07; // radianos por segundo, e quanto do resto aparece
const MAIOR_PASSO = 0.3; // menos de um terço do espaço entre dois raios, mesmo em aparelho lento
function giroDaRoda(v, raio, dt) {
  const real = Math.abs(v) / raio, visto = real < ROLA_CERTO ? real : ROLA_CERTO + (real - ROLA_CERTO) * SOBE;
  return Math.sign(v) * Math.min(visto * dt, MAIOR_PASSO);
}

export function vestirKart(k, dt) {
  const m = k.m, g = m.grupo;
  const escala = escalaGigante(k), forma = recuperarForma(k);
  const largura = escala * (1.3 - 0.3 * forma);
  g.scale.set(largura, escala * (0.25 + 0.75 * forma), largura);
  P.quadro(k.s, q);
  g.position.copy(q.p).addScaledVector(q.r, k.d);
  g.position.y += k.h + ALTURA_RODA;
  g.position.y += Math.min(0.4, Math.abs(k.empurrao) * 0.03);
  if (k.desamassa > 0) g.position.y += 0.36 * Math.sin(Math.PI * forma);
  frente.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  // Primeiro acompanha a inclinação da pista, depois vira sobre ela
  g.lookAt(g.position.x + q.t.x, g.position.y + q.t.y, g.position.z + q.t.z);
  g.rotateY(-k.a);
  m.corpo.rotation.z = k.giro * 0.11 - k.empurrao * 0.022; // a batida balança o kart
  m.corpo.rotation.y = k.tonto > 0 ? Math.sin(k.tonto * 22) * 0.35 : 0;
  m.corpo.rotation.x = k.turbo > 0 ? -0.09 : 0;
  m.cabeca.rotation.y = -k.giro * 0.4;
  m.volante.rotation.z = k.giro * 0.55;
  m.rodas.forEach((r) => { r.rotation.x += giroDaRoda(k.v, r.parent.position.y, dt); });
  m.frente.forEach((r) => { r.rotation.y = -k.giro * 0.45; });
  for (const p of g.children)
    if (p.isMesh && !p.material.depthWrite) p.visible = k.cambalhota <= 0;
  if (k.cambalhota > 0) girarKart(g, k.cambalhota, k.salto.voltas);
  m.bandeira(corrida.estado === 'pausa' ? 0 : dt, k.v, k.giro);
  comemorar(k);
  if (k.turbo > 0 && corrida.estado !== 'pausa') {
    posTurbo.copy(g.position).addScaledVector(frente, -2.4);
    posTurbo.y += 0.8;
    soltar(posTurbo, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 1, 5, 0.45);
  }
}
