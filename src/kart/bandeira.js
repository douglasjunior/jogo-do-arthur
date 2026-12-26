import * as THREE from 'three';
import { caixa, cilindro, bola, peca } from './pecas.js';

// A bandeira tem a cor do farol, a não ser que o personagem escolha outra. O mapa usa a mesma cor
export const corDaBandeira = ({ cores }) => cores.bandeira ?? cores.farol ?? 0xffe878;

// Bandeira de carrinho de brinquedo: haste comprida atrás do kart e flâmula colorida.
// Devolve a função que move a bandeira a cada quadro.
export function criarBandeira(g, cor, pe = [0.95, 0.6, -2.12]) {
  const ALTURA = 4.3, COMPRIDA = 1.9, LARGA = 1.05, COLUNAS = 12;
  const mastro = new THREE.Group();
  mastro.position.set(...pe);
  g.add(mastro);
  peca(mastro, caixa(0.26, 0.3, 0.26), 0x3c4260, 0, 0, 0);
  peca(mastro, cilindro, 0xf4f6ff, 0, ALTURA / 2, 0).scale.set(ALTURA, 0.035, 0.035);
  mastro.children[1].rotation.z = Math.PI / 2;
  peca(mastro, bola, 0xffffff, 0, ALTURA, 0).scale.setScalar(0.09);

  const geo = new THREE.PlaneGeometry(1, 1, COLUNAS, 1), vertices = geo.attributes.position;
  const pano = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
  pano.castShadow = true;
  pano.frustumCulled = false;
  mastro.add(pano);

  // O pano é uma corrente de pontos soltos no mundo, presa só na haste: o ar segura
  // os pontos, o kart puxa, e o peso faz a bandeira cair quando ele para.
  const fio = Array.from({ length: COLUNAS + 1 }, () => ({ p: new THREE.Vector3(), antes: new THREE.Vector3() }));
  const topo = new THREE.Vector3(), rumo = new THREE.Vector3(), largura = new THREE.Vector3(), lateral = new THREE.Vector3();
  const tras = new THREE.Vector3(), ponto = new THREE.Vector3(), vergaV = { x: 0, z: 0 };
  let solta = false, velAntes = 0, tempo = Math.random() * 9;

  function pintar(tamanho) {
    for (let i = 0; i <= COLUNAS; i++) {
      rumo.subVectors(fio[Math.max(1, i)].p, fio[Math.max(1, i) - 1].p).normalize();
      // A largura fica de pé; quando o pano pende, ela se apoia para trás
      largura.set(0, 1, 0).addScaledVector(tras, 0.4).addScaledVector(rumo, -rumo.y - 0.4 * tras.dot(rumo)).normalize();
      const meia = (LARGA / 2) * (1 - (i / COLUNAS) * 0.9) * tamanho;
      for (const l of [1, -1]) {
        ponto.copy(fio[i].p).addScaledVector(largura, l * meia);
        mastro.worldToLocal(ponto);
        vertices.setXYZ(i + (l > 0 ? 0 : COLUNAS + 1), ponto.x, ponto.y, ponto.z);
      }
    }
    vertices.needsUpdate = true;
    geo.computeVertexNormals();
  }

  // vel e curva dobram a haste; brisa é um vento extra, vindo da frente do kart
  return (dt, vel, curva, brisa = 0) => {
    if (dt > 0) {
      const t = Math.min(dt, 0.05), freada = Math.max(-60, Math.min(60, (vel - velAntes) / t));
      velAntes = vel;
      // Haste flexível: uma mola que passa um pouco do ponto e volta
      const alvo = { x: -vel * 0.004 - freada * 0.005, z: -curva * Math.min(1, Math.abs(vel) / 20) * 0.24 };
      for (const e of ['x', 'z']) {
        vergaV[e] += ((alvo[e] - mastro.rotation[e]) * 130 - vergaV[e] * 7) * t;
        mastro.rotation[e] = Math.max(-0.5, Math.min(0.5, mastro.rotation[e] + vergaV[e] * t));
      }
    }
    mastro.updateWorldMatrix(true, false);
    const e = mastro.matrixWorld.elements, tamanho = Math.hypot(e[8], e[9], e[10]), elo = (COMPRIDA / COLUNAS) * tamanho;
    tras.set(-e[8], -e[9], -e[10]).normalize();
    topo.set(0, ALTURA - 0.12 - LARGA / 2, 0).applyMatrix4(mastro.matrixWorld);
    if (!solta || topo.distanceTo(fio[0].p) > 12) {
      fio.forEach((f, i) => { f.p.copy(topo).addScaledVector(tras, i * elo); f.antes.copy(f.p); });
      solta = true;
    }
    for (let resto = Math.min(dt, 0.05), n = Math.ceil(resto * 90), h = resto / n, j = 1; j <= n; j++) {
      tempo += h;
      fio[0].p.lerp(topo, 1 / (n - j + 1));
      const ar = Math.min(40, Math.abs(vel) + brisa);
      lateral.set(-tras.z, 0, tras.x);
      for (let i = 1; i <= COLUNAS; i++) {
        const f = fio[i], u = i / COLUNAS;
        ponto.copy(f.p);
        f.p.addScaledVector(rumo.subVectors(f.p, f.antes), Math.exp(-9 * h));
        f.antes.copy(ponto);
        f.p.y -= 26 * h * h;
        f.p.addScaledVector(tras, brisa * 9 * h * h);
        // O vento forma ondas que correm até a ponta
        f.p.addScaledVector(lateral, Math.sin(tempo * (5 + ar * 0.45) - u * 5) * (3 + ar * 2.2) * u * h * h * 3);
        rumo.subVectors(f.p, fio[i - 1].p);
        f.p.copy(fio[i - 1].p).addScaledVector(rumo, elo / (rumo.length() || 1));
      }
    }
    pintar(tamanho);
  };
}
