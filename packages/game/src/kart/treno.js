// Transforma o kart em trenó: laterais curvas, esquis dourados, festões com guizos e o saco de presentes.
import * as THREE from 'three';
import { caixa, anel, peca, membro } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';

// Contorno de cima da lateral, de trás para a frente: [fundo, altura]
const BORDA = [[-2.12, 2], [-1.7, 1.72], [-1, 1.46], [-0.2, 1.34], [0.7, 1.34], [1.3, 1.5], [1.72, 1.8]];
const CARACOL_DE_TRAS = [[-2.26, 1.84], [-2.42, 1.88], [-2.45, 2.04], [-2.31, 2.13]];
const CARACOL_DA_FRENTE = [[1.9, 1.88], [2.03, 1.77], [1.98, 1.63], [1.85, 1.65]];
// Fundo curvo, como o de um barquinho, da frente para trás
const FUNDO = [[1.86, 1.05], [1.72, 0.7], [1.35, 0.47], [0.7, 0.4], [-0.9, 0.4], [-1.5, 0.5], [-1.88, 0.82], [-2.02, 1.3]];
const linha = (x, pontos) => new THREE.CatmullRomCurve3(pontos.map(([z, y]) => new THREE.Vector3(x, y, z)));
const plano = (pontos) => pontos.map((q) => new THREE.Vector2(...q));

// Recorta o contorno (fundo, altura) e dá a ele uma largura, centrada em x = 0
function placa(forma, largura) {
  return new THREE.ExtrudeGeometry(forma, { depth: largura, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(largura / 2, 0, 0);
}
// Festão verde pendurado entre pontos, com um guizo em cada ponta
function festao(corpo, c, pontos, queda, para) {
  for (let i = 0; i < pontos.length; i++) {
    const a = new THREE.Vector3(...pontos[i]);
    oval(corpo, c.ouro, a.x, a.y, a.z, 0.115, 0.115, 0.115);
    oval(corpo, 0x5a3a08, a.x + para.x * 0.1, a.y - 0.045, a.z + para.z * 0.1, 0.045, 0.02, 0.045);
    if (i === pontos.length - 1) break;
    const b = new THREE.Vector3(...pontos[i + 1]), meio = a.clone().lerp(b, 0.5).addScaledVector(para, 0.04);
    meio.y -= queda;
    peca(corpo, tubo(new THREE.CatmullRomCurve3([a, meio, b]), (t) => 0.06 + 0.03 * Math.sin(t * Math.PI), 0, 1, 10, 8), c.parachoque, 0, 0, 0);
  }
}

function presente(pai, [x, y, z], tamanho, corDele, fita, giro) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(0.15, giro, giro * 0.4);
  g.scale.setScalar(tamanho);
  pai.add(g);
  peca(g, caixa(1, 1, 1), corDele, 0, 0, 0);
  peca(g, caixa(1.04, 1.04, 0.2), fita, 0, 0, 0);
  peca(g, caixa(0.2, 1.04, 1.04), fita, 0, 0, 0);
  for (const l of [-1, 1]) oval(g, fita, l * 0.22, 0.62, 0, 0.24, 0.13, 0.12).rotation.z = l * 0.5;
}

export function montarTreno(corpo, h) {
  const c = h.cores, lado = new THREE.Shape(), casco = new THREE.Shape();
  lado.moveTo(...FUNDO[0]);
  lado.splineThru(plano(FUNDO.slice(1)));
  lado.lineTo(...BORDA[0]);
  lado.splineThru(plano(BORDA.slice(1)));
  casco.moveTo(...FUNDO[0]);
  casco.splineThru(plano(FUNDO.slice(1)));
  peca(corpo, placa(casco, 2.1), c.kart, 0, 0, 0);
  const lateral = placa(lado, 0.12);
  for (const x of [-1, 1]) {
    const fora = new THREE.Vector3(x, 0, 0);
    peca(corpo, lateral, c.kart, x * 1.08, 0, 0);
    // Friso dourado em toda a volta
    peca(corpo, tubo(linha(x * 1.08, [...[...CARACOL_DE_TRAS].reverse(), ...BORDA, ...CARACOL_DA_FRENTE]), () => 0.075, 0, 1, 44, 8), c.ouro, 0, 0, 0);
    peca(corpo, tubo(linha(x * 1.13, FUNDO), () => 0.045, 0, 1, 24, 6), c.ouro, 0, 0, 0);
    festao(corpo, c, [[x * 1.17, 1.42, -1.62], [x * 1.17, 1.13, -0.6], [x * 1.17, 1.1, 0.45], [x * 1.17, 1.32, 1.4]], 0.26, fora);
    // Esqui, bem juntinho do casco, preso por três suportes
    peca(corpo, tubo(linha(x * 1.12, [[-2, 0.3], [-1, 0.22], [0.6, 0.22], [1.6, 0.27], [2.1, 0.5], [2.22, 0.88], [1.99, 1.03], [1.84, 0.86], [1.98, 0.74]]), () => 0.07, 0, 1, 36, 8), c.ouro, 0, 0, 0);
    for (const z of [-1.1, 0, 1.1]) membro(corpo, h, c.ouro, [x * 1.1, 0.44, z], [x * 1.12, 0.27, z], 0.055);
  }
  // Pelinho no alto do encosto e festão na frente
  for (let i = -3; i <= 3; i++) oval(corpo, c.pelo, i * 0.26, 1.88, -1.15, 0.19, 0.14, 0.23);
  festao(corpo, c, [[-1, 0.9, 1.93], [-0.34, 0.68, 1.93], [0.34, 0.68, 1.93], [1, 0.9, 1.93]], 0.1, new THREE.Vector3(0, 0, 1));

  // Saco cheio, com os presentes aparecendo
  oval(corpo, c.saco, 0, 1.32, -1.85, 0.8, 0.62, 0.52);
  oval(corpo, c.saco, 0, 1.75, -1.82, 0.62, 0.4, 0.42);
  const boca = peca(corpo, anel, c.saco, 0, 2.02, -1.82);
  boca.scale.set(0.46, 0.32, 0.4);
  boca.rotation.x = Math.PI / 2;
  presente(corpo, [-0.27, 2.2, -1.8], 0.42, 0x2fa84f, 0xffffff, 0.3);
  presente(corpo, [0.26, 2.17, -1.86], 0.38, 0x3a86ff, 0xffd23f, -0.4);
}
