import * as THREE from 'three';
import { caixa, cor, cilindro, bola, aro, peca, bracosEPernas, porteDe, tatuar } from './pecas.js';
import { montarPiloto } from './piloto.js';
import { maoDeDino, bocaNoParachoque } from './piloto-dino.js';
import { raboDeRaptor, garrasNoParachoque, vestirEscamas } from './piloto-raptor.js';
import { asasNoKart, baterAsas, maoNoVolante } from './piloto-ptero.js';
import { fotoDoHeroi, desenhoDoVoo, desenhoDoFloco, desenhoDaPatinha, desenhoDoSol, letrasDoJudo, pinturaDeKimono, desenhoDaEspada, desenhoDaPegada, arranhoes, pinturaListrada, pinturaCamuflada, pinturaDeOvo, estampar, desenhosDePulo } from './pinturas.js';
import { acenderFarois } from './farois.js';
import { velaNasCostas } from './piloto-spino.js';
import { laco, raboDeShihTzu } from './piloto-shihtzu.js';
import { vestirKartDeJudo } from './piloto-judoca.js';
import { vestirKartDeRock } from './kart-rock.js';
import { desenhoDoRaio, chamasNaPorta } from './pinturas-rock.js';
import { bracoSolto } from './braco.js';
import { montarTreno } from './treno.js';
import { criarBandeira, corDaBandeira } from './bandeira.js';
import { comMolde } from './juntar.js';

const ADESIVOS = { espada: desenhoDaEspada, pegada: desenhoDaPegada, voo: desenhoDoVoo, floco: desenhoDoFloco, patinha: desenhoDaPatinha, sol: desenhoDoSol, raio: desenhoDoRaio };

// Kart com piloto. A frente aponta para +Z.
export const copiarKart = comMolde((h) => {
  const g = new THREE.Group(), c = h.cores;
  const corpo = new THREE.Group();
  g.add(corpo);

  // Kart
  if (!h.treno) peca(corpo, caixa(2.1, 0.5, 3.5), c.kart, 0, 0.62, 0);
  peca(corpo, caixa(1.5, 0.45, 1.1), c.kart, 0, 0.95, 1.25);
  if (!h.treno) peca(corpo, caixa(2.5, 0.46, 0.45), c.parachoque ?? c.detalhe, 0, 0.56, 1.95);
  peca(corpo, caixa(1.7, 1.1, 0.35), c.kart, 0, 1.3, -1.15);
  if (!h.treno) peca(corpo, caixa(2.6, 0.16, 0.7), c.parachoque ?? c.detalhe, 0, 1.95, -1.7);
  if (!h.treno) for (const x of [-0.8, 0.8]) peca(corpo, caixa(0.18, 0.8, 0.3), c.parachoque ?? c.detalhe, x, 1.5, -1.65);
  // Cockpit: laterais, painel, banco e assoalho escuro
  for (const x of [-0.9, 0.9]) {
    peca(corpo, caixa(0.3, 0.52, 1.95), c.kart, x, 1.02, -0.18);
    peca(corpo, caixa(0.34, 0.1, 1.7), c.parachoque ?? c.detalhe, x, 1.3, -0.2);
  }
  peca(corpo, caixa(1.6, 0.34, 0.3), 0x2c3048, 0, 1.12, 0.78);
  peca(corpo, caixa(1.5, 0.08, 1.7), 0x2c3048, 0, 0.86, -0.15);
  peca(corpo, caixa(1.2, 1.0, 0.24), 0x3c4260, 0, 1.38, -0.95);
  if (!h.treno && !h.judoca && !h.roqueiro) for (const x of [-0.55, 0.55]) {
    peca(corpo, caixa(0.4, 0.4, 0.8), 0x37415c, x, 0.75, -1.95);
  }

  if (h.adesivo) {
    const foto = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06).scale(h.tamanhoDoAdesivo ?? 1, h.tamanhoDoAdesivo ?? 1, 1), new THREE.MeshLambertMaterial({ map: (ADESIVOS[h.adesivo] ?? fotoDoHeroi)(h), transparent: true }));
    foto.position.set(0, 1.19, 1.25); // deitada no capô
    foto.rotation.x = -Math.PI / 2;
    corpo.add(foto);
  }

  const colar = (mat, l, a, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, a), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    corpo.add(m);
  };
  if (h.desenhos) {
    const { ondas, pulos } = desenhosDePulo();
    colar(ondas, 1.45, 0.9, 0, 1.32, -1.335, 0, Math.PI);      // atrás do banco
    for (const l of [-1, 1]) colar(pulos, 1.1, 0.42, l * 1.06, 0.64, 0, 0, (l * Math.PI) / 2);
  }

  if (h.arranhado) {
    const rasgos = arranhoes(h.arranhado), compridos = arranhoes(h.arranhado, 1.7);
    colar(rasgos, 1.25, 1.02, 0, 1.19, 1.25, -Math.PI / 2, 0);      // capô
    colar(rasgos, 1.3, 1, 0, 1.32, -1.335, 0, Math.PI);             // atrás do banco
    for (const l of [-1, 1]) {
      colar(compridos, 1.3, 0.84, l * 1.065, 0.82, 0.12, 0, (l * Math.PI) / 2);
      colar(rasgos, 0.5, 0.62, l * 1.068, 0.8, -0.62, 0, (l * Math.PI) / 2);
    }
  }

  if (h.judoca) {
    const letras = new THREE.MeshLambertMaterial({ map: letrasDoJudo(), transparent: true });
    for (const l of [-1, 1]) colar(letras, 1.04, 0.52, l * 1.062, 0.985, 0.05, 0, (l * Math.PI) / 2); // nas portas
  }

  if (h.roqueiro) for (const l of [-1, 1]) colar(chamasNaPorta(l), 1.5, 0.56, l * 1.066, 0.95, 0.05, 0, (l * Math.PI) / 2);

  if (h.treno) montarTreno(corpo, h);
  if (h.judoca) vestirKartDeJudo(corpo, h);
  if (h.roqueiro) vestirKartDeRock(corpo, h);
  if (h.shihtzu) laco(corpo, h, 0, 0.62, 2.2, 1.15);
  if (h.dino) bocaNoParachoque(corpo);
  if (h.raptor || h.spino) garrasNoParachoque(corpo, h);

  const pintura = h.camuflado ? pinturaCamuflada(h.camuflado) : h.ovo ? pinturaDeOvo(h.ovo) : h.listrado ? pinturaListrada(h.listrado) : h.kimono ? pinturaDeKimono(h.kimono) : null;
  if (pintura) {
    corpo.children.forEach((m) => { if (m.material === cor(c.kart)) estampar(m, pintura); });
  }

  acenderFarois(g, corpo, c.farol);

  const rodas = [], frente = [];
  for (const [x, z, r] of [[-1.25, 1.15, 0.5], [1.25, 1.15, 0.5], [-1.3, -1.15, 0.6], [1.3, -1.15, 0.6]]) {
    const eixo = new THREE.Group();
    eixo.position.set(x, r, z);
    const roda = new THREE.Group();
    eixo.add(roda);
    g.add(eixo);
    rodas.push(roda);
    if (z > 0) frente.push(eixo);
    if (h.treno) continue; // o trenó voa: ficam só os lugares das rodas, onde a teia gruda
    peca(roda, cilindro, 0x2a2d3e, 0, 0, 0).scale.set(0.6, r, r);
    // Gomos do pneu: quem joga vê a roda de trás, e em um pneu liso o giro não aparece. Cada barra atravessa a roda e vira dois gomos
    for (let i = 0; i < 3; i++) peca(roda, caixa(0.5, r * 2 + 0.07, 0.15), 0x646b85, 0, 0, 0).rotation.x = ((i + 0.5) * Math.PI) / 3;
    // Calota: aro de uma cor, raios e miolo de outra
    const miolo = c.miolo ?? 0x2a2d3e;
    peca(roda, cilindro, c.roda, 0, 0, 0).scale.set(0.64, r * 0.66, r * 0.66);
    for (let i = 0; i < 3; i++) peca(roda, caixa(0.67, r * 1.16, 0.11), miolo, 0, 0, 0).rotation.x = (i * Math.PI) / 3;
    peca(roda, cilindro, miolo, 0, 0, 0).scale.set(0.7, r * 0.24, r * 0.24);
  }

  // Piloto
  const p = new THREE.Group();
  p.position.set(0, 0.78, -0.35);
  corpo.add(p);
  const cabeca = new THREE.Group();
  cabeca.position.y = 1.7 + porteDe(h).alto;
  cabeca.scale.setScalar(porteDe(h).cabeca);
  p.add(cabeca);
  montarPiloto(p, cabeca, h);
  const bracoDireito = bracosEPernas(p, h), maoDireita = new THREE.Group();
  // Este só aparece na comemoração, no lugar do braço que estava no volante
  const bracoDaFesta = bracoSolto(p, h, -1);
  bracoDaFesta.visible = false;
  const asas = h.ptero ? asasNoKart(p, h) : [];
  // O rabo sai por trás do banco, passa embaixo do aerofólio e sobe
  if (h.shihtzu) raboDeShihTzu(p, h, [[0, 0.8, -0.85], [0.02, 1.3, -1.2], [0.1, 1.75, -1.35], [0.26, 2.02, -1.12]]);
  if (h.spino) velaNasCostas(p, h);
  if (h.raptor || h.spino) raboDeRaptor(p, h, [[0, 0.55, -0.6], [-0.04, 0.6, -1.3], [-0.28, 0.72, -1.95], [-0.72, 1.05, -2.25], [-0.98, 1.55, -2.2], [-0.88, 2.05, -2.15], [-0.58, 2.35, -2.3]]);

  // Volante, com as mãos presas nele
  const suporte = new THREE.Group();
  suporte.position.set(0, 1.44, 0.6);
  suporte.rotation.x = 0.4;
  corpo.add(suporte);
  const volante = new THREE.Group();
  suporte.add(volante);
  peca(volante, aro, 0x23263a, 0, 0, 0).scale.setScalar(0.43);
  peca(volante, caixa(0.78, 0.13, 0.08), 0x3c4260, 0, 0, 0);
  peca(volante, caixa(0.13, 0.42, 0.08), 0x3c4260, 0, -0.19, 0);
  peca(volante, bola, c.miolo ?? c.roda, 0, 0, -0.03).scale.set(0.14, 0.14, 0.08);
  volante.add(maoDireita);
  for (const x of [-0.44, 0.44]) {
    const pai = x < 0 ? maoDireita : volante;
    if (h.ptero || h.spino) maoNoVolante(pai, h, Math.sign(x), 0.43);
    else if (h.dino || h.raptor) maoDeDino(pai, h, x, 0, 0);
    else if (h.redondo) {
      const mao = tatuar(peca(pai, bola, c.detalhe, x, 0, 0), h);
      mao.scale.set(0.2, 0.22, 0.2);
      if (h.tatuagem) mao.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sign(x) * 0.35, -0.1, -0.93).normalize()); // as chamas saem do punho
    }
    else peca(pai, caixa(0.34, 0.38, 0.34), c.detalhe, x, 0, 0);
  }
  const coluna = peca(suporte, cilindro, 0x3c4260, 0, -0.02, 0.24);
  coluna.scale.set(0.5, 0.07, 0.07);
  coluna.rotation.y = Math.PI / 2;
  if (h.raptor || h.spino) vestirEscamas(corpo, h);
  return { grupo: g, volante, corpo, cabeca, rodas, frente, asas, piloto: p, bracoDireito, maoDireita, bracoDaFesta };
});

export function criarKart(h) {
  const m = copiarKart(h), pano = criarBandeira(h.treno ? m.corpo : m.grupo, corDaBandeira(h), h.treno ? [0.9, 0.95, -1.78] : undefined);
  let tempo = 0;
  // Move a bandeira e, em quem tem, as asas. O trenó flutua, subindo e descendo devagar
  const bandeira = (dt, vel, curva, brisa) => {
    tempo += dt;
    if (h.treno) m.corpo.position.y = 0.16 + Math.sin(tempo * 2.6) * 0.06;
    pano(dt, vel, curva, brisa);
    if (m.asas.length) baterAsas(m.asas, tempo);
  };
  return { ...m, bandeira };
}
