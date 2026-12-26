import * as THREE from 'three';
import * as P from '../mundo/pista.js';
import { sons } from '../som/som.js';
import { imune, derrubar, PULAO } from './transformacoes.js';

const VELOCIDADE_MISSIL = 70;
const FARO = 55; // de quão perto ele percebe um kart e começa a perseguir
const esfera = new THREE.SphereGeometry(1, 16, 10);
const corpo = new THREE.CapsuleGeometry(0.39, 0.84, 5, 16).rotateX(Math.PI / 2);
const bico = new THREE.ConeGeometry(0.37, 0.6, 16).rotateX(Math.PI / 2);
const aleta = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(0.25, -0.75), new THREE.Vector2(0.71, -0.77), new THREE.Vector2(0.36, -0.13),
]), { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2);
const branco = new THREE.MeshLambertMaterial({ color: 0xfffcf1 });
const fogo = new THREE.MeshBasicMaterial({ color: 0xffae43 });
const tintas = new Map();

export function criarSistemaMisseis(ctx) {
  const misseis = [], ponto = new THREE.Vector3();
  let ultimoMissilContraHumano = -Infinity;

  // Na contramão, a frente do kart aponta para trás na pista
  const rumoDe = (k, sentido) => (Math.cos(k.a) < 0 ? -sentido : sentido);

  // Quem está mais perto no caminho do míssil (ou do kart que vai lançar)
  function maisPerto(de, rumo, karts, alcance = Infinity) {
    let melhor = null, menor = alcance;
    for (const k of karts) {
      const falta = P.distCurta(k.s, de.s) * rumo;
      if (k === de || k === de.dono || k.fim || falta <= 0 || falta >= menor) continue;
      melhor = k; menor = falta;
    }
    return melhor;
  }
  // Míssil ou bumerangue de outro kart vindo na direção contrária, o mais perto primeiro
  function vindoContra(de, dono, rumo, alcance) {
    let melhor = null, menor = alcance;
    const olhar = (x, rumoDele) => {
      const falta = P.distCurta(x.s, de.s) * rumo;
      if (x.dono === dono || rumoDele * rumo >= 0 || falta <= 0 || falta >= menor) return;
      melhor = x; menor = falta;
    };
    for (const x of misseis) olhar(x, x.rumo);
    for (const x of ctx.bumerangues) olhar(x, Math.cos(x.a));
    return melhor;
  }
  const alvoDe = (k, karts, sentido) => maisPerto(k, rumoDe(k, sentido), karts);

  function podeLancar(k, alvo, tempo) {
    return !(!k.humano && alvo?.humano && tempo - ultimoMissilContraHumano < 15);
  }

  // sentido: 1 para frente, -1 para trás. O míssil sai reto e só persegue quando chega perto de alguém
  function lancar(k, proximo, sentido, tempo) {
    const cor = k.heroi.cores.farol ?? 0xffe878;
    if (!tintas.has(cor)) tintas.set(cor, new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.25 }));
    const tinta = tintas.get(cor), malha = new THREE.Group();
    ctx.peca(malha, corpo, branco);
    ctx.peca(malha, bico, tinta, 0, 0, 0.66);
    for (let i = 0; i < 4; i++) ctx.peca(malha, aleta, tinta).rotation.z = i * Math.PI / 2;
    const chama = ctx.peca(malha, esfera, fogo, 0, 0, -0.9);
    chama.scale.set(0.18, 0.18, 0.5);
    const rumo = rumoDe(k, sentido), contraHumano = !!proximo?.humano;
    // Com alguém ou algum poder colado no kart, o míssil sai mais perto para não nascer depois dele
    const contra = vindoContra(k, k, rumo, 4.2);
    if (contra) proximo = contra;
    const saida = proximo ? Math.max(0, Math.min(3.2, P.distCurta(proximo.s, k.s) * rumo - 1)) : 3.2;
    const envolveHumano = k.humano || contraHumano;
    const m = { dono: k, alvo: null, envolveHumano, rumo, s: k.s + saida * rumo, d: k.d, vida: 10, rastro: 0, malha, chama, cor };
    ctx.colocar(m, 1);
    ctx.grupo.add(malha);
    misseis.push(m);
    if (!k.humano && contraHumano) ultimoMissilContraHumano = tempo;
    if (envolveHumano) sons.lancarMissil();
  }

  // Parado pela teia ou pela caixinha armadilha, o míssil explode ali mesmo
  // e pega quem estiver do lado, menos quem largou a barreira
  function explodirNaBarreira(m, barreira, ativos, tempo, podeAcertar) {
    for (const k of ativos)
      if (k !== barreira.dono && podeAcertar(k) && !imune(k) && !k.cambalhota && ctx.toca(m, k, 5.5, 5.5, 3) && !ctx.bloquear(k)) {
        derrubar(k, tempo, PULAO);
        ctx.acertou(m.dono, k);
      }
    ctx.soltar(m.malha.position, 0xfffcf4, 22, 22);
    ctx.soltar(m.malha.position, 0xff7a2b, 18, 28);
    if (m.envolveHumano || barreira.dono.humano) sons.explosao();
  }

  function mover(dt, ativos, tempo, podeAcertar, barreiras) {
    for (let i = misseis.length - 1; i >= 0; i--) {
      const m = misseis[i];
      if (m.alvo?.fim) m.alvo = null;
      m.s += VELOCIDADE_MISSIL * m.rumo * dt;
      m.vida -= dt;
      m.alvo ??= maisPerto(m, m.rumo, ativos.filter((k) => podeAcertar(k) && !k.cambalhota), FARO);
      if (m.alvo) {
        m.envolveHumano ||= m.alvo.humano;
        const passou = P.distCurta(m.s, m.alvo.s) * m.rumo;
        if (passou >= 2.3 && passou < 10) m.alvo = null;
      }
      // O míssil lançado para trás também defende: vai de encontro ao que vier antes do alvo
      const contra = m.rumo < 0 && vindoContra(m, m.dono, m.rumo, m.alvo ? Math.abs(P.distCurta(m.alvo.s, m.s)) : FARO);
      const mira = contra || m.alvo;
      // Para trás, os dois se aproximam bem mais rápido: ele precisa virar mais depressa
      if (mira) m.d += (mira.d - m.d) * (1 - Math.exp((m.rumo < 0 ? -20 : -8) * dt));
      ctx.colocar(m, 1);
      if (m.rumo < 0) m.malha.rotateY(Math.PI);
      m.chama.scale.z = 0.47 + Math.sin(tempo * 47) * 0.13;
      const atingido = ativos.find((k) => k !== m.dono && podeAcertar(k) && !k.cambalhota && ctx.toca(m, k, 2.3, 1.65, 1.5));
      const barreira = !atingido && barreiras.noCaminho(m);
      if (atingido || barreira || m.vida <= 0) {
        if (atingido && !imune(atingido) && !ctx.bloquear(atingido)) {
          derrubar(atingido, tempo, PULAO);
          ctx.acertou(m.dono, atingido);
        }
        if (barreira) {
          explodirNaBarreira(m, barreira, ativos, tempo, podeAcertar);
          barreiras.tirar(barreira);
        }
        ctx.soltar(m.malha.position, m.cor, 16, 24);
        ctx.soltar(m.malha.position, 0xffba62, 14, 20);
        if (m.envolveHumano || atingido?.humano) sons.explosao();
        ctx.grupo.remove(m.malha);
        misseis.splice(i, 1);
      } else if (m.rastro <= tempo) {
        m.rastro = tempo + 0.03;
        ctx.soltar(ponto.copy(m.malha.position).addScaledVector(ctx.q.t, -1.1 * m.rumo), m.cor, 2, 3, 0.34);
      }
    }
  }

  // Mísseis de karts diferentes, ou um míssil e um bumerangue, explodem quando se encontram
  function baterNoAr() {
    const encostou = (a, b) => a.dono !== b.dono && Math.abs(P.distCurta(a.s, b.s)) < 2.6 && Math.abs(a.d - b.d) < 2.4;
    const estourar = (x, lista) => {
      ctx.soltar(x.malha.position, x.cor, 16, 24);
      ctx.soltar(x.malha.position, 0xffba62, 14, 20);
      ctx.grupo.remove(x.malha);
      lista.splice(lista.indexOf(x), 1);
    };
    for (const m of [...misseis]) {
      if (!misseis.includes(m)) continue;
      const outro = misseis.find((x) => encostou(m, x)), b = outro ? null : ctx.bumerangues.find((x) => encostou(m, x));
      if (!outro && !b) continue;
      if (m.envolveHumano || outro?.envolveHumano || b?.dono.humano) sons.explosao();
      estourar(m, misseis);
      estourar(outro ?? b, outro ? misseis : ctx.bumerangues);
    }
  }

  // O míssil mais perto entre os que vêm de trás perseguindo este kart
  function perseguindo(k) {
    const longe = (m) => Math.abs(P.distCurta(k.s, m.s));
    return misseis.filter((m) => m.alvo === k && m.rumo > 0).sort((a, b) => longe(a) - longe(b))[0];
  }

  function limpar() {
    misseis.length = 0;
    ultimoMissilContraHumano = -Infinity;
  }

  return { misseis, alvoDe, podeLancar, lancar, mover, baterNoAr, perseguindo, limpar };
}
