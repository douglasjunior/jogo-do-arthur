// Bumerangue: não persegue ninguém. Vai reto, quica nas beiradas da pista e derruba quem estiver no caminho.
import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { sons } from '../som/som.js';
import { imune, derrubar, PULO } from './transformacoes.js';

const VELOCIDADE = 64, DURACAO = 12, QUIQUES = 10;
const SAINDO_DO_DONO = 1.2; // segundos até poder sumir ao encostar em quem jogou
const beirada = (b) => P.limiteEm(b.s, b.d) - 0.6;

// Um "V" de pontas redondas, deitado, com as pontas brancas
function braco(de, ate) {
  const forma = new THREE.Shape();
  forma.moveTo(0, 1.05);
  forma.quadraticCurveTo(0.32, 0.95, 0.5, 0.6);
  forma.lineTo(1.62, -1.05);
  forma.quadraticCurveTo(1.72, -1.5, 1.28, -1.42);
  forma.lineTo(0, 0.22);
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.2, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 });
  return geo.translate(0, 0.2, -0.1).scale(de, 1, ate).rotateX(-Math.PI / 2);
}
const direito = braco(1, 1), esquerdo = braco(-1, 1);
const ponta = new THREE.SphereGeometry(0.33, 14, 10).scale(1, 0.62, 1);
const branco = new THREE.MeshLambertMaterial({ color: 0xfffcf1, emissive: 0x555046 });
const tintas = new Map();
function tintaDe(cor) {
  if (!tintas.has(cor)) tintas.set(cor, new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  return tintas.get(cor);
}

export function criarSistemaBumerangues(ctx) {
  const bumerangues = [];

  // sentido: 1 para frente, -1 para trás
  function lancar(k, sentido, tempo) {
    const cor = k.heroi.cores.farol ?? 0xffe878, malha = new THREE.Group(), inclina = new THREE.Group(), gira = new THREE.Group();
    // Inclinado para trás, dá para ver o "V" girando de dentro do kart
    inclina.rotation.x = -0.75;
    inclina.scale.setScalar(1.2);
    malha.add(inclina.add(gira));
    ctx.peca(gira, direito, tintaDe(cor));
    ctx.peca(gira, esquerdo, tintaDe(cor));
    for (const x of [-1.42, 1.42]) ctx.peca(gira, ponta, branco, x, 0, 1.02);
    const a = k.a + (sentido < 0 ? Math.PI : 0);
    const b = { dono: k, a, s: k.s + 3 * Math.cos(a), d: ctx.limitarLado(k.s, k.d + 3 * Math.sin(a)), nasceu: tempo, quiques: 0, rastro: 0, malha, gira, cor };
    ctx.colocar(b, 1.5);
    ctx.grupo.add(malha);
    bumerangues.push(b);
    if (k.humano) sons.bumerangue();
  }

  const perto = (b, karts) => karts.some((k) => k.humano && Math.abs(P.distCurta(k.s, b.s)) < 60);

  // "a" é medido a partir da pista: descontar a curva faz ele voar reto de verdade
  function voar(b, dt, ativos) {
    P.quadro(b.s, ctx.q);
    const anda = VELOCIDADE * Math.cos(b.a) * dt / Math.max(0.4, 1 - ctx.q.k * b.d);
    b.d += VELOCIDADE * Math.sin(b.a) * dt;
    b.s += anda;
    b.a -= ctx.q.k * anda;
    if (Math.abs(b.d) < beirada(b)) return;
    b.d = Math.sign(b.d) * beirada(b);
    if (Math.sin(b.a) * b.d <= 0) return;
    b.a = -b.a;
    b.quiques++;
    ctx.soltar(b.malha.position, 0xfffcf4, 7, 12, 0.35);
    if (perto(b, ativos)) sons.quique();
  }

  function mover(dt, ativos, tempo, podeAcertar, barreiras) {
    for (let i = bumerangues.length - 1; i >= 0; i--) {
      const b = bumerangues[i], idade = tempo - b.nasceu;
      voar(b, dt, ativos);
      ctx.colocar(b, 1.5);
      b.gira.rotation.y = -tempo * 17;
      const atingido = ativos.find((k) => (k === b.dono ? idade > SAINDO_DO_DONO : podeAcertar(k)) && !k.cambalhota && ctx.toca(b, k, 2.5, 2.1, 1.7));
      const barreira = !atingido && barreiras.noCaminho(b);
      // Em quem jogou ele só some, sem derrubar
      if (atingido && atingido !== b.dono && !imune(atingido) && !ctx.bloquear(atingido)) {
        derrubar(atingido, tempo, PULO);
        ctx.acertou(b.dono, atingido);
      }
      if (barreira) barreiras.tirar(barreira);
      if (atingido || barreira || idade > DURACAO || b.quiques > QUIQUES) {
        ctx.soltar(b.malha.position, b.cor, 14, 18);
        ctx.soltar(b.malha.position, 0xfffcf4, 8, 14);
        if ((atingido || barreira) && perto(b, ativos)) sons.armadilha();
        ctx.grupo.remove(b.malha);
        bumerangues.splice(i, 1);
      } else if (b.rastro <= tempo) {
        b.rastro = tempo + 0.05;
        ctx.soltar(b.malha.position, b.cor, 1, 2, 0.3);
      }
    }
  }

  // O bumerangue mais perto que vem por trás e está na direção do kart
  function vindoAtras(k) {
    let melhor = null, menor = Infinity;
    for (const b of bumerangues) {
      const atras = P.distCurta(k.s, b.s);
      if (b.dono === k || atras <= 0 || atras >= menor || Math.cos(b.a) < 0.3 || Math.abs(b.d - k.d) > 5) continue;
      melhor = b; menor = atras;
    }
    return melhor;
  }

  // O rival joga para trás quando só tem gente atrás dele por perto
  function miraDoRival(k, karts) {
    const alguem = (de, ate) => karts.some((r) => { const f = P.distCurta(r.s, k.s); return r !== k && !r.fim && f > de && f < ate; });
    return !alguem(0, 50) && alguem(-40, 0) ? -1 : 1;
  }

  const limpar = () => { bumerangues.length = 0; };
  return { bumerangues, lancar, mover, vindoAtras, miraDoRival, limpar };
}
