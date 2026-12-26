import * as THREE from 'three';
import { MEIA_ESTRADA, LIMITE, GRAMA, N, pos, dir, COMPRIMENTO, quadro, novoQuadro } from './pista.js';

let semente = 7;
const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);

export function criarMundo(cena) {
  const v = [], c = [];
  const q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), q3 = new THREE.Vector3(), q4 = new THREE.Vector3(), cr = new THREE.Color();
  const em = (alvo, i, d, y) => alvo.copy(pos[i % N]).addScaledVector(dir[i % N], d).setY(pos[i % N].y + y);
  const faixa = (d0, y0, d1, y1, corDe) => {
    for (let i = 0; i < N; i++) {
      const hex = corDe(i);
      if (hex === null) continue;
      em(q1, i, d0, y0); em(q2, i, d1, y1); em(q3, i + 1, d1, y1); em(q4, i + 1, d0, y0);
      cr.setHex(hex);
      for (const p of [q1, q2, q3, q1, q3, q4]) { v.push(p.x, p.y, p.z); c.push(cr.r, cr.g, cr.b); }
    }
  };
  const largada = (i, a) => i < 5 && a;
  faixa(-GRAMA, -0.06, GRAMA, -0.06, (i) => ((i >> 3) % 2 ? 0x7fdc6a : 0x74d160));
  faixa(-MEIA_ESTRADA, 0, MEIA_ESTRADA, 0, (i) => ((i >> 3) % 2 ? 0x646d92 : 0x5e678b));
  for (const l of [-1, 1]) {
    faixa(l * MEIA_ESTRADA, 0.03, l * (MEIA_ESTRADA + 1), 0.03, (i) => ((i >> 2) % 2 ? 0xffffff : 0xff7a3d));
    faixa(l * GRAMA, -0.06, l * GRAMA, -1.4, () => 0x5bb84c);
    faixa(l * GRAMA, -1.4, l * (GRAMA - 2), -4, (i) => ((i >> 2) % 2 ? 0xb98056 : 0xad754d));
  }
  faixa(2 - GRAMA, -4, GRAMA - 2, -4, () => 0x94603d);
  faixa(-0.22, 0.03, 0.22, 0.03, (i) => (i % 8 < 4 && !largada(i, true) ? 0xf4f6ff : null));
  const casa = MEIA_ESTRADA / 5;
  for (let x = 0; x < 10; x++)
    faixa(x * casa - MEIA_ESTRADA, 0.05, (x + 1) * casa - MEIA_ESTRADA, 0.05, (i) => (i < 4 ? (((i >> 1) + x) % 2 ? 0xffffff : 0x22263a) : null));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const estrada = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  estrada.receiveShadow = true;
  cena.add(estrada);

  const cubo = new THREE.BoxGeometry(1, 1, 1), o = new THREE.Object3D();
  const blocos = (lista, sombra) => {
    const m = new THREE.InstancedMesh(cubo, new THREE.MeshLambertMaterial(), lista.length);
    lista.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(0, b.giro || 0, 0);
      o.scale.set(b.l, b.a, b.p ?? b.l);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, cr.setHex(b.cor));
    });
    m.castShadow = !!sombra;
    m.frustumCulled = false;
    cena.add(m);
    return m;
  };

  // Mureta de blocos coloridos: ninguém cai da pista
  const mureta = [], f = novoQuadro(), alegre = [0xff6b81, 0xffd23f, 0x4cc3ff, 0xc58bff];
  const total = Math.floor(COMPRIMENTO / 5);
  for (let i = 0; i < total; i++)
    for (const l of [-1, 1]) {
      quadro((i / total) * COMPRIMENTO, f);
      mureta.push({ x: f.p.x + f.r.x * (GRAMA - 0.3) * l, y: f.p.y + 0.5, z: f.p.z + f.r.z * (GRAMA - 0.3) * l, l: 0.8, a: 1.1, p: 2.6, giro: Math.atan2(f.t.x, f.t.z), cor: alegre[i % 4] });
    }
  blocos(mureta);

  // Ilhas flutuantes com árvores e casinhas
  const ilhas = [];
  for (let tent = 0, feitas = 0; tent < 900 && feitas < 34; tent++) {
    const x = (sorte() - 0.5) * 620, z = (sorte() - 0.5) * 480, r = 9 + sorte() * 13, y = -14 + sorte() * 22;
    let perto = 1e9;
    for (let i = 0; i < N; i += 8) perto = Math.min(perto, Math.hypot(pos[i].x - x, pos[i].z - z));
    if (perto < r * 1.5 + GRAMA + 4) continue;
    feitas++;
    ilhas.push({ x, y, z, l: r * 2, a: 3, cor: 0x7fdc6a }, { x, y: y - 4, z, l: r * 1.7, a: 5, cor: 0xb98056 }, { x: x + 1, y: y - 9, z, l: r * 1.05, a: 6, cor: 0x94603d });
    for (let n = 0; n < 4; n++) {
      const ax = x + (sorte() - 0.5) * r * 1.4, az = z + (sorte() - 0.5) * r * 1.4, h = 3 + sorte() * 3;
      const copa = [0x2fae66, 0x45c46f, 0xff9ec4, 0xffb84d][Math.floor(sorte() * 4)];
      ilhas.push({ x: ax, y: y + 1.5 + h / 2, z: az, l: 1.2, a: h, cor: 0x8a5a3a }, { x: ax, y: y + h + 3, z: az, l: 4.6, a: 3.2, cor: copa }, { x: ax, y: y + h + 5.4, z: az, l: 2.8, a: 2, cor: copa });
    }
  }
  blocos(ilhas);

  // Nuvens de blocos
  const nuvens = [];
  for (let i = 0; i < 70; i++) {
    const a = sorte() * 6.28, r = 60 + sorte() * 330, y = i < 45 ? -48 - sorte() * 15 : 45 + sorte() * 40;
    for (let n = 0; n < 4; n++)
      nuvens.push({ x: Math.cos(a) * r + n * 11, y: y + sorte() * 5, z: Math.sin(a) * r + sorte() * 14, l: 14 + sorte() * 12, a: 6 + sorte() * 5, cor: 0xffffff });
  }
  blocos(nuvens).material.emissive.setHex(0x8fa8c8);

  // Portal de largada
  quadro(2, f);
  const portal = new THREE.Group();
  portal.position.copy(f.p);
  portal.rotation.y = Math.atan2(f.t.x, f.t.z);
  for (let i = 0; i < 7; i++)
    for (const l of [-1, 1]) {
      const b = new THREE.Mesh(cubo, new THREE.MeshLambertMaterial({ color: alegre[(i + (l > 0 ? 2 : 0)) % 4] }));
      b.scale.setScalar(1.7);
      b.position.set(l * LIMITE, 0.85 + i * 1.7, 0);
      b.castShadow = true;
      portal.add(b);
    }
  const largo = (LIMITE * 2 + 1.7) / 13;
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(cubo, new THREE.MeshLambertMaterial({ color: (i % 13 + (i > 12)) % 2 ? 0xffffff : 0x22263a }));
    b.scale.set(largo, 1.2, 1.2);
    b.position.set(((i % 13) - 6) * largo, 12 + (i > 12 ? 1.2 : 0), 0);
    portal.add(b);
  }
  cena.add(portal);
}
