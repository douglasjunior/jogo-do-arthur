import * as THREE from 'three';
import { criarSorte, repetir, moldar, corNosPontos, pintura, beiraDaPista, longeDaPista, distanciaDaPista, BOLA, BOLINHA, lambert } from '../oficina.js';
import { criarEstrada, criarPortal, lugaresDaMureta } from '../estrada.js';
import { N, GRAMA_MINIMA as G } from '../pista.js';
import { CRUZAMENTOS_DO_POLO } from '../formas.js';

// Noite no Polo Norte: neve, estrelas, aurora, casinhas com luzes piscando, renas e túneis de gelo
export const ceu = { fundo: 0x14235c, nevoa: 0x2a4488, de: 110, ate: 430, alto: 0xc4d4ff, baixo: 0x5a6cb0, luz: 1.75, forcaDoSol: 1.3, corDoSol: 0xcfdcff };
const CHAO = -3, NEVE = 0xf2f6ff;
const CORES_DAS_LUZES = [0xff3b3b, 0xffd23c, 0x3dff7a, 0x4db8ff];

// ---------- Túneis ----------
const ALTO = 9.7, GROSSO = 0.8, FORMA = 2.8; // altura por dentro, grossura do gelo e quanto o arco é quadrado
const alturaDoArco = (d, largo, alto) => alto * Math.max(0, 1 - Math.min(1, Math.abs(d) / largo) ** FORMA) ** (1 / FORMA);

// Onde um ponto ao lado da estrada de cima cai na de baixo: distância até o meio dela e quantos pedaços depois do cruzamento
function pertoDe({ pos }, baixo, p, t, lado) {
  const x = p.x + t.x * lado, z = p.z + t.z * lado;
  let d = Infinity, a = 0;
  for (let e = -60; e <= 60; e++) {
    const b = pos[(baixo + e + N) % N], q = Math.hypot(b.x - x, b.z - z);
    if (q < d) { d = q; a = e; }
  }
  return { d, a };
}

// Acha o ponto exato em que as duas passagens se cruzam, e qual delas é a de baixo
export function acharTuneis(T) {
  const { pos, dir } = T; // perto dos túneis a mureta fica sempre em G
  return CRUZAMENTOS_DO_POLO.map((par) => {
    const [a, b] = par.map((u) => Math.round(u * N));
    let melhor = Infinity, i = a, j = b;
    for (let x = a - 25; x <= a + 25; x++) for (let y = b - 25; y <= b + 25; y++) {
      const p = pos[(x + N) % N], q = pos[(y + N) % N], d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < melhor) { melhor = d; i = (x + N) % N; j = (y + N) % N; }
    }
    if (pos[i].y > pos[j].y) [i, j] = [j, i];
    // O túnel vai até onde a estrada de cima ainda cobre a de baixo, de cada lado
    const passo = T.COMPRIMENTO / N;
    let antes = 0, depois = 0;
    for (let e = -45; e <= 45; e++) for (const l of [-1, -0.5, 0, 0.5, 1]) {
      const { d, a } = pertoDe(T, i, pos[(j + e + N) % N], dir[(j + e + N) % N], l * G);
      if (d < G + 1.5) { antes = Math.min(antes, a); depois = Math.max(depois, a); }
    }
    return { baixo: i, cima: j, antes: antes * passo - 2.5, depois: depois * passo + 2.5 };
  });
}

// Casca de gelo em arco, de "de" até "ate" metros. Por dentro ou por fora muda só a medida
function arco(T, de, ate, largo, alto, corDe, v, c) {
  const PASSO = 3, LADOS = 16, f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, cr = new THREE.Color(), n = Math.ceil((ate - de) / PASSO);
  const anelEm = (s) => {
    T.quadro(s, f);
    return Array.from({ length: LADOS + 3 }, (_, i) => {
      const pe = i === 0 || i === LADOS + 2, a = (Math.max(0, Math.min(LADOS, i - 1)) / LADOS) * Math.PI, cos = Math.cos(a);
      const d = largo * Math.sign(cos) * Math.abs(cos) ** (2 / FORMA), y = pe ? CHAO : f.p.y + alto * Math.sin(a) ** (2 / FORMA);
      return new THREE.Vector3(f.p.x + f.r.x * d, y, f.p.z + f.r.z * d);
    });
  };
  let antes = anelEm(de);
  for (let k = 1; k <= n; k++) {
    const agora = anelEm(de + ((ate - de) * k) / n);
    for (let i = 0; i < antes.length - 1; i++) {
      cr.setHex(corDe(k, i));
      for (const p of [antes[i], agora[i], agora[i + 1], antes[i], agora[i + 1], antes[i + 1]]) { v.push(p.x, p.y, p.z); c.push(cr.r, cr.g, cr.b); }
    }
    antes = agora;
  }
}

// ---------- Céu ----------
function* montarCeu(grupo, sorte) {
  // Abóbada que clareia perto do horizonte
  const domo = new THREE.SphereGeometry(470, 24, 14), cores = [], cr = new THREE.Color(), alto = new THREE.Color(0x070d33), baixo = new THREE.Color(0x2f4c96);
  for (let i = 0; i < domo.attributes.position.count; i++) {
    cr.copy(baixo).lerp(alto, Math.max(0, Math.min(1, domo.attributes.position.getY(i) / 260)) ** 0.7);
    cores.push(cr.r, cr.g, cr.b);
  }
  domo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const ceuInteiro = new THREE.Mesh(domo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  ceuInteiro.renderOrder = -3;
  grupo.add(ceuInteiro);
  yield;
  const brilho = pintura(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffffffd0'); g.addColorStop(1, '#fff0');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
  const estrelas = [[420, 3.4], [220, 5], [70, 8.5]].map(([quantas, tamanho]) => {
    const p = [];
    for (let i = 0; i < quantas; i++) {
      const a = sorte() * Math.PI * 2, y = 0.09 + 0.9 * sorte() ** 1.3, r = Math.sqrt(1 - y * y);
      p.push(Math.cos(a) * r * 455, y * 455, Math.sin(a) * r * 455);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: brilho, color: 0xeaf1ff, size: tamanho, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = -2; m.frustumCulled = false;
    grupo.add(m);
    return m.material;
  });
  yield;
  const lua = new THREE.Mesh(new THREE.CircleGeometry(24, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d6, fog: false, depthWrite: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: brilho, color: 0x9db8ff, transparent: true, opacity: 0.45, fog: false, depthWrite: false }));
  for (const [m, ordem] of [[halo, -2], [lua, -1]]) { m.position.set(-130, 205, -370); m.lookAt(0, 0, 0); m.renderOrder = ordem; grupo.add(m); }
  // Aurora: cortinas de luz que andam devagar
  const veu = pintura(512, 128, (x) => {
    for (let i = 0; i < 512; i++) {
      const forca = 0.45 + 0.3 * Math.sin((i / 512) * Math.PI * 6) + 0.25 * Math.sin((i / 512) * Math.PI * 22);
      const g = x.createLinearGradient(0, 128, 0, 0);
      g.addColorStop(0, 'rgba(70,255,170,0)'); g.addColorStop(0.18, `rgba(80,255,180,${0.75 * forca})`); g.addColorStop(0.55, `rgba(70,190,255,${0.35 * forca})`); g.addColorStop(1, 'rgba(170,90,255,0)');
      x.fillStyle = g; x.fillRect(i, 0, 1, 128);
    }
  }, { repete: true });
  const auroras = [[0.2, 1.9, 420, 75, 120], [2.5, 1.7, 435, 95, 130], [4.3, 1.5, 425, 70, 100]].map(([inicio, abre, raio, y, alto], n) => {
    const g = new THREE.PlaneGeometry(1, 1, 40, 1), p = g.attributes.position, claros = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, cima = p.getY(i) > 0, a = inicio + u * abre, r = raio - 22 * Math.sin(u * 9 + n);
      claros.push(...Array(3).fill(Math.min(1, u * 5, (1 - u) * 5))); // some aos poucos nas pontas
      p.setXYZ(i, Math.cos(a) * r, y + 16 * Math.sin(u * 7 + n * 2) + (cima ? alto : 0), Math.sin(a) * r);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(claros, 3));
    const mapa = veu.clone();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: mapa, vertexColors: true, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.renderOrder = -1; m.frustumCulled = false;
    grupo.add(m);
    return m.material;
  });
  yield;
  return (tempo) => {
    estrelas[1].opacity = 0.7 + 0.3 * Math.sin(tempo * 1.7);
    estrelas[2].opacity = 0.65 + 0.35 * Math.sin(tempo * 2.6 + 1);
    auroras.forEach((m, n) => { m.map.offset.x = tempo * (n % 2 ? -0.008 : 0.01); m.opacity = 0.75 + 0.25 * Math.sin(tempo * 0.5 + n * 2); });
  };
}

// Neve caindo em volta de quem olha: os flocos dão a volta em uma caixa que acompanha a câmera, tudo feito na placa de vídeo
function criarNeve(sorte, T, tuneis) {
  const CAIXA = 90, p = [], noMeio = (t) => (t.baixo + Math.round(((t.antes + t.depois) / 2 / T.COMPRIMENTO) * N) + N) % N;
  for (let i = 0; i < 1100; i++) p.push(sorte() * CAIXA, sorte() * CAIXA, sorte() * CAIXA);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      tempo: { value: 0 },
      // Dentro do túnel não neva: centro, direção e metade do comprimento de cada um
      meio: { value: tuneis.map((t) => T.pos[noMeio(t)]) },
      lado: { value: tuneis.map((t) => T.dir[noMeio(t)]) },
      longo: { value: tuneis.map((t) => (t.depois - t.antes) / 2) },
    },
    vertexShader: `
      uniform float tempo; uniform vec3 meio[${tuneis.length}]; uniform vec3 lado[${tuneis.length}]; uniform float longo[${tuneis.length}];
      varying float claro;
      void main() {
        vec3 p = position + vec3(sin(tempo * .6 + position.y) * 1.5 + tempo * 1.2, -tempo * (4. + mod(position.x, 3.)), cos(tempo * .5 + position.x) * 1.5);
        p = mod(p - cameraPosition, ${CAIXA}.) - ${CAIXA / 2}. + cameraPosition;
        vec4 v = viewMatrix * vec4(p, 1.);
        claro = smoothstep(${CAIXA / 2}., 18., -v.z) * smoothstep(1.5, 5., -v.z);
        for (int i = 0; i < ${tuneis.length}; i++) {
          vec3 d = p - meio[i];
          if (abs(dot(d.xz, lado[i].xz)) < 26. && abs(dot(d.xz, vec2(-lado[i].z, lado[i].x))) < longo[i] && d.y < 11.) claro = 0.;
        }
        gl_Position = projectionMatrix * v;
        gl_PointSize = projectionMatrix[1][1] * (190. + mod(position.z, 5.) * 34.) / max(1., -v.z);
      }`,
    fragmentShader: `
      varying float claro;
      void main() {
        float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * claro * .85;
        if (a < .02) discard;
        gl_FragColor = vec4(.95, .97, 1., a);
      }`,
  });
  const neve = new THREE.Points(g, material);
  neve.frustumCulled = false;
  neve.renderOrder = 5;
  return neve;
}

// ---------- Moldes: cada um vira uma forma só, para desenhar tudo de uma vez ----------
const cone = new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0), tronco = new THREE.CylinderGeometry(1, 1, 1, 7);
const fina = new THREE.SphereGeometry(1, 9, 6);

// Casinha de madeira com telhado de neve, chaminé e janelas acesas. A frente olha para +Z
const L = 7.4, F = 6.4, PAREDE = 4.2, CUME = 7.8;
function moldeDaCasa(parede, porta) {
  const agua = Math.atan2(CUME - PAREDE, L / 2 + 0.7), comprida = Math.hypot(CUME - PAREDE, L / 2 + 0.7);
  const oitao = new THREE.ExtrudeGeometry(new THREE.Shape([[-L / 2, PAREDE], [L / 2, PAREDE], [0, CUME - 0.5]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: F, bevelEnabled: false }).translate(0, 0, -F / 2);
  const pecas = [{ y: PAREDE / 2 - 1, l: L, a: PAREDE + 2, p: F, cor: parede }, { geo: oitao, cor: parede }];
  // Toras na parede da frente e nos cantos
  for (const y of [0.9, 1.9, 2.9, 3.9]) pecas.push({ y, z: F / 2, l: L + 0.1, a: 0.12, p: 0.12, cor: 0x4a2b1c });
  for (const x of [-1, 1]) {
    pecas.push({ x: (x * L) / 2, y: PAREDE / 2, z: F / 2, l: 0.4, a: PAREDE, cor: 0xf6f0e4 });
    // Telhado grosso de neve, com a beirada arredondada
    pecas.push({ x: (x * (L / 2 + 0.7)) / 2, y: (PAREDE + CUME) / 2 + 0.1, rz: -x * agua, l: comprida + 0.3, a: 0.75, p: F + 1.6, cor: NEVE });
    pecas.push({ geo: tronco, x: x * (L / 2 + 0.75), y: PAREDE - 0.02, rx: Math.PI / 2, l: 0.46, a: F + 1.6, p: 0.46, cor: NEVE });
    pecas.push({ x: x * 2.35, y: 2.2, z: F / 2 + 0.05, l: 1.75, a: 1.75, p: 0.2, cor: 0xf6f0e4 });
    pecas.push({ geo: fina, x: x * 2.35, y: 1.25, z: F / 2 + 0.25, l: 1, a: 0.22, p: 0.35, cor: NEVE });
  }
  pecas.push({ y: 1.45, z: F / 2 + 0.05, l: 1.6, a: 2.9, p: 0.25, cor: porta });
  // Guirlanda na porta, com lacinho
  pecas.push({ geo: new THREE.TorusGeometry(0.42, 0.14, 6, 12), y: 2, z: F / 2 + 0.24, cor: 0x2f9e4f }, { geo: fina, y: 1.6, z: F / 2 + 0.34, l: 0.18, cor: 0xff3b3b });
  pecas.push({ x: 2, y: 7, z: -1.2, l: 1.2, a: 3, cor: 0xa8433a }, { x: 2, y: 8.6, z: -1.2, l: 1.5, a: 0.4, cor: NEVE });
  return moldar(pecas);
}
const janelas = () => moldar([
  ...[-0.36, 0.36].flatMap((a) => [-0.36, 0.36].flatMap((b) => [
    ...[-2.35, 2.35].map((x) => ({ x: x + a, y: 2.2 + b, z: F / 2 + 0.17, l: 0.6, a: 0.6, p: 0.06 })),
    ...[-1, 1].flatMap((l) => [-1.5, 1.5].map((z) => ({ x: l * (L / 2 + 0.03), y: 2.1 + b, z: z + a, l: 0.06, a: 0.6, p: 0.6 }))), // nos lados
    { x: a, y: 2.4 + b, z: -F / 2 - 0.03, l: 0.6, a: 0.6, p: 0.06 }, // atrás
  ])),
  { geo: new THREE.CircleGeometry(0.62, 16), y: 5.4, z: F / 2 + 0.03 },
]);
// Onde ficam as luzinhas de cada casa: na beirada do telhado e em volta da porta
const LUZES_DA_CASA = [];
for (let i = 0; i <= 9; i++) for (const x of [-1, 1]) if (i || x > 0) { const t = i / 9; LUZES_DA_CASA.push([x * t * (L / 2 + 0.75), CUME - 0.42 - t * (CUME - PAREDE) + 0.05, F / 2 + 0.95]); }
for (let i = 0; i < 6; i++) for (const x of [-1, 1]) LUZES_DA_CASA.push([x * (L / 2 + 0.8), PAREDE - 0.5, F / 2 - 0.4 - i * 1.1]);

// Pinheiro com neve em cada andar
const moldeDoPinheiro = () => moldar([
  { geo: tronco, y: 0.6, l: 0.45, a: 2, cor: 0x5a3a28 },
  ...[[1.2, 2.7, 3.2], [2.9, 2.15, 2.8], [4.5, 1.55, 2.5]].flatMap(([y, l, a]) => [{ geo: cone, y, l, a, cor: 0x1f6b52 }, { geo: cone, y: y + a * 0.42, l: l * 0.66, a: a * 0.64, cor: NEVE }]),
]);

// Rena de formas redondinhas. A cabeça olha para +Z
const moldeDaRena = (nariz) => {
  const PELO = 0x9a6540, CLARO = 0xe9d2b4, ESCURO = 0x5b3a26, pecas = [
    { geo: fina, y: 1.75, l: 0.62, a: 0.62, p: 1.15, cor: PELO }, { geo: fina, y: 1.55, z: 0.05, l: 0.5, a: 0.5, p: 0.95, cor: CLARO },
    { geo: fina, y: 2.35, z: 1.05, rx: 0.55, l: 0.32, a: 0.85, p: 0.36, cor: PELO }, { geo: fina, y: 2.15, z: 1.25, l: 0.34, a: 0.45, p: 0.3, cor: CLARO },
    { geo: fina, y: 3.1, z: 1.55, l: 0.38, a: 0.38, p: 0.5, cor: PELO }, { geo: fina, y: 2.98, z: 1.98, l: 0.25, a: 0.23, p: 0.32, cor: CLARO },
    { geo: fina, y: 3.06, z: 2.28, l: nariz ? 0.17 : 0.11, cor: nariz ? 0xff2a2a : 0x2a1a16 }, { geo: fina, y: 2.05, z: -1.15, l: 0.17, a: 0.26, p: 0.2, cor: NEVE },
    { geo: new THREE.TorusGeometry(0.36, 0.09, 6, 12), y: 2.45, z: 1.18, rx: 1.05, cor: 0xe0283a }, { geo: fina, y: 2.15, z: 1.52, l: 0.13, cor: 0xffd23c },
  ];
  for (const x of [-1, 1]) {
    for (const z of [-0.72, 0.72]) pecas.push({ geo: tronco, x: x * 0.33, y: 0.75, z, l: 0.13, a: 1.5, cor: PELO }, { geo: tronco, x: x * 0.33, y: 0.12, z, l: 0.16, a: 0.26, cor: ESCURO });
    pecas.push({ geo: fina, x: x * 0.42, y: 3.32, z: 1.38, rz: -x * 1.05, l: 0.1, a: 0.27, p: 0.14, cor: PELO }, { geo: fina, x: x * 0.3, y: 3.22, z: 1.82, l: 0.065, cor: 0x1a1214 });
    // Chifres: um galho grande e dois pequenos
    pecas.push({ geo: tronco, x: x * 0.42, y: 3.85, z: 1.35, rz: -x * 0.5, l: 0.06, a: 1.05, cor: CLARO }, { geo: tronco, x: x * 0.68, y: 4.1, z: 1.5, rz: -x * 0.2, rx: 0.7, l: 0.05, a: 0.6, cor: CLARO }, { geo: tronco, x: x * 0.8, y: 4.42, z: 1.3, rz: -x * 0.95, l: 0.05, a: 0.5, cor: CLARO });
  }
  return moldar(pecas);
};
const moldeDoBonecoDeNeve = () => moldar([
  { geo: fina, y: 1, l: 1.25, a: 1.1, cor: NEVE }, { geo: fina, y: 2.55, l: 0.92, a: 0.85, cor: NEVE }, { geo: fina, y: 3.8, l: 0.66, cor: NEVE },
  { geo: cone, y: 3.8, z: 0.6, rx: Math.PI / 2, l: 0.13, a: 0.75, cor: 0xff8a2b },
  { geo: tronco, y: 4.38, l: 0.72, a: 0.1, cor: 0x23263a }, { geo: tronco, y: 4.75, l: 0.48, a: 0.75, cor: 0x23263a }, { geo: tronco, y: 4.5, l: 0.5, a: 0.18, cor: 0xe0283a },
  { geo: new THREE.TorusGeometry(0.62, 0.17, 6, 14), y: 3.25, rx: Math.PI / 2, cor: 0xe0283a }, { x: 0.35, y: 2.75, z: 0.8, rx: -0.2, l: 0.28, a: 0.95, p: 0.14, cor: 0xe0283a },
  ...[-0.22, 0.22].map((x) => ({ geo: fina, x, y: 3.98, z: 0.58, l: 0.085, cor: 0x1a1a24 })), ...[2.3, 2.75].map((y) => ({ geo: fina, y, z: 0.86, l: 0.1, cor: 0x1a1a24 })),
  ...[-1, 1].map((x) => ({ geo: tronco, x: x * 1.25, y: 2.9, rz: -x * 1.05, l: 0.06, a: 1.3, cor: 0x5a3a28 })),
]);

export function* montar(grupo, T) {
  const sorte = criarSorte(77), tuneis = acharTuneis(T), { pos, dir, gramas } = T, FORA = G + 0.5 + GROSSO;
  // Até onde desce a parede da estrada de cima: no túnel, só até o gelo dele; no resto, até o chão
  const fundos = { [-1]: new Map(), 1: new Map() };
  for (const t of tuneis) for (const l of [-1, 1]) for (let e = -60; e <= 60; e++) {
    const k = (t.cima + e + N) % N, { d, a } = pertoDe(T, t.baixo, pos[k], dir[k], gramas[l][k] * l), longe = (a * T.COMPRIMENTO) / N;
    if (d < FORA && longe > t.antes && longe < t.depois) fundos[l].set(k, pos[(t.baixo + a + N) % N].y + alturaDoArco(d, FORA, ALTO + GROSSO) - 0.5);
  }
  yield;
  yield* criarEstrada(grupo, T, {
    beira: (i) => ((i >> 3) % 2 ? 0xf6f9ff : 0xe6eeff),
    estrada: (i) => ((i >> 3) % 2 ? 0x65759f : 0x5e6d97),
    zebra: (i) => ((i >> 2) % 2 ? 0xffffff : 0xe0283a),
    risco: 0xfff3c4, largada: [0xffffff, 0x1c2447],
    paredes: (faixa, l, mureta) => {
      faixa(mureta(l), -0.06, mureta(l), -1, () => NEVE);
      faixa(mureta(l), -1, mureta(l), { chao: (k) => fundos[l].get(k) ?? CHAO }, (i) => ((i >> 2) % 2 ? 0xa9c4f2 : 0xb7cff7));
    },
  });

  // Túneis: por fora neve, por dentro blocos de gelo azulado com arcos de luzinhas
  const luzes = CORES_DAS_LUZES.map(() => []), acender = (n, x, y, z, l = 0.2) => luzes[((n % 4) + 4) % 4].push({ x, y, z, l });
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
  for (const t of tuneis) {
    const s = (t.baixo / N) * T.COMPRIMENTO, de = s + t.antes, ate = s + t.depois, v = [], c = [];
    arco(T, de, ate, G + 0.5, ALTO, (k, i) => ((k + i) % 2 ? 0x8fb4ee : 0xa3c4f7), v, c);
    arco(T, de, ate, FORA, ALTO + GROSSO, () => NEVE, v, c);
    // Moldura grossa de neve nas duas bocas
    for (const [a, b] of [[de - 0.9, de + 0.5], [ate - 0.5, ate + 0.9]]) {
      arco(T, a, b, FORA + 0.35, ALTO + GROSSO + 0.35, () => 0xffffff, v, c);
      arco(T, a, b, G + 0.35, ALTO - 0.15, () => 0xffffff, v, c);
      for (const borda of [a, b]) tampa(T, borda, G + 0.35, ALTO - 0.15, FORA + 0.35, ALTO + GROSSO + 0.35, v, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    grupo.add(new THREE.Mesh(g, lambert({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2c4a94, emissiveIntensity: 0.55 })));
    yield;
    const arcos = Math.round((ate - de) / 7);
    for (let k = 0; k <= arcos; k++) {
      T.quadro(de - 1 + ((ate - de + 2) * k) / arcos, f);
      for (let i = 1; i < 24; i++) {
        const a = (i / 24) * Math.PI, cos = Math.cos(a), d = (G + 0.1) * Math.sign(cos) * Math.abs(cos) ** (2 / FORMA), y = f.p.y + (ALTO - 0.4) * Math.sin(a) ** (2 / FORMA);
        acender(i + k, f.p.x + f.r.x * d, y, f.p.z + f.r.z * d, 0.21);
      }
    }
    yield;
  }

  // No meio de cada laço, com a estrada subindo em volta, só tem lugar para uma árvore de Natal gigante
  const arvores = CRUZAMENTOS_DO_POLO.map(([a, b]) => {
    const m = new THREE.Vector3(); let n = 0;
    // O meio da volta fica do lado oposto ao cruzamento: usa só o trecho redondo
    for (let u = a + (b - a) * 0.2; u < b - (b - a) * 0.2; u += 0.001) { m.add(pos[Math.floor(u * N) % N]); n++; }
    m.divideScalar(n);
    // Procura em volta o ponto mais longe da estrada, para a árvore ficar bem no centro do vão
    let x = m.x, z = m.z, folga = -Infinity;
    for (let i = -10; i <= 10; i++) for (let k = -10; k <= 10; k++) {
      const d = distanciaDaPista(T, m.x + i, m.z + k);
      if (d > folga) { folga = d; x = m.x + i; z = m.z + k; }
    }
    return { x, y: CHAO, z, l: Math.max(1.8, Math.min(6.4, folga - 0.6)) };
  });
  const foraDosLacos = (v) => arvores.every((q) => Math.hypot(v.x - q.x, v.z - q.z) > 17);
  // Chão de neve, montinhos e montanhas ao longe
  const chao = new THREE.Mesh(new THREE.CircleGeometry(520, 40), lambert({ color: 0xe9f0ff }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = CHAO;
  grupo.add(chao);
  yield;
  const montinhos = longeDaPista(T, sorte, { quantos: 46, area: 330, folga: 17 }).filter(foraDosLacos).map((m) => { const l = sorte.entre(8, 16); return { ...m, y: CHAO - 0.5, l, a: l * sorte.entre(0.16, 0.34), p: l * sorte.entre(0.8, 1.2) }; });
  repetir(grupo, BOLA, lambert(), montinhos);
  yield;
  const picos = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.283 + sorte() * 0.15, r = sorte.entre(340, 400), l = sorte.entre(38, 66); return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: CHAO - 2, l, a: l * sorte.entre(0.8, 1.35), giro: sorte() * 3 }; });
  repetir(grupo, moldar([{ geo: new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), cor: 0x7f95cf }, { geo: new THREE.ConeGeometry(0.47, 0.46, 7).translate(0, 0.775, 0), cor: 0xffffff }]), corNosPontos(), picos);
  yield;

  // Beirada: montinhos de neve com uma luzinha a cada tanto
  const mureta = lugaresDaMureta(T, 4, 0.2);
  repetir(grupo, BOLINHA, lambert(), mureta.map((m) => ({ ...m, l: 0.95, a: 0.75, p: 2.35 })));
  mureta.forEach((m) => { if (m.numero % 2) acender(m.numero >> 1, m.x, m.y + 0.85, m.z, 0.24); });
  yield;

  // Lugares ao lado da pista. Onde a estrada passa no alto, cada coisa ganha o seu morrinho de neve
  const morros = [];
  const assentar = (v, largo) => {
    let y = CHAO;
    if (v.yDaPista > 4) {
      if (distanciaDaPista(T, v.x, v.z) < largo + 2.2) return null;
      y = v.yDaPista - 1;
      morros.push({ x: v.x, y: (y + CHAO) / 2, z: v.z, l: largo + 1.6, a: y - CHAO });
    }
    return { ...v, y };
  };
  const vagas = beiraDaPista(T, sorte, { cada: 17, de: 8.5, ate: 11, folga: 8.5, comeco: 9 }).filter(foraDosLacos);
  const casas = [], pinheiros = [], renas = [], bonecos = [];
  vagas.forEach((v, i) => {
    const tipo = ['casa', 'pinheiro', 'rena', 'casa', 'boneco', 'pinheiro'][(i * 5 + (i >> 2)) % 6], q = assentar(v, tipo === 'casa' ? 6.2 : 3.4);
    if (!q) return;
    // A frente da casa olha para a pista, um pouco virada para quem vem chegando
    const olhando = v.paraPista + (v.lado * Math.PI) / 2;
    if (tipo === 'casa') casas.push({ ...q, giro: olhando - v.lado * 0.75, l: sorte.entre(0.95, 1.12) });
    else if (tipo === 'pinheiro') pinheiros.push({ ...q, l: sorte.entre(1.1, 1.6), giro: sorte() * 6 });
    else if (tipo === 'rena') renas.push({ ...q, giro: olhando + sorte.entre(-0.9, 0.9), l: sorte.entre(1.15, 1.4) });
    else bonecos.push({ ...q, giro: olhando - v.lado * 0.8, l: sorte.entre(1, 1.25) });
  });
  yield;
  const livres = longeDaPista(T, sorte, { quantos: 120, area: 260, folga: 9 }).filter(foraDosLacos).map((l) => ({ ...l, y: CHAO }));
  livres.forEach((l, i) => {
    if (i % 12 === 0) renas.push({ ...l, giro: sorte() * 6, l: 1.3 });
    else pinheiros.push({ ...l, giro: sorte() * 6, l: sorte.entre(1.3, 2.5) });
  });
  yield;
  repetir(grupo, new THREE.CylinderGeometry(1, 1.35, 1, 14), lambert(), morros);
  repetir(grupo, moldeDoPinheiro(), corNosPontos(), pinheiros);
  yield;
  const pinturas = [[0x9a5a36, 0xc92f3a], [0xb8483c, 0x2f7d4f], [0x4f7a9a, 0xe0a030]];
  for (const [n, par] of pinturas.entries()) { repetir(grupo, moldeDaCasa(...par), corNosPontos(), casas.filter((_, i) => i % 3 === n)); yield; }
  repetir(grupo, janelas(), new THREE.MeshBasicMaterial({ color: 0xffd873 }), casas);
  yield;
  repetir(grupo, moldeDaRena(false), corNosPontos(), renas.filter((_, i) => i % 4));
  repetir(grupo, moldeDaRena(true), corNosPontos(), renas.filter((_, i) => i % 4 === 0));
  yield;
  repetir(grupo, moldeDoBonecoDeNeve(), corNosPontos(), bonecos);
  const ponto = new THREE.Vector3(), EIXO = new THREE.Vector3(0, 1, 0);
  casas.forEach((k) => LUZES_DA_CASA.forEach(([a, b, d], n) => { ponto.set(a, b, d).multiplyScalar(k.l).applyAxisAngle(EIXO, k.giro); acender(n, k.x + ponto.x, k.y + ponto.y, k.z + ponto.z, 0.19); }));
  yield;

  // Árvore de Natal gigante no meio de cada laço
  const galhos = [[0, 1, 7.5], [4.6, 0.84, 6.8], [8.8, 0.66, 6.2], [12.6, 0.47, 5.6]];
  for (const q of arvores) {
    const g = moldar(galhos.flatMap(([y, l, a]) => [{ geo: cone, y: y + 1, l: l * q.l, a, cor: 0x1a6b4a }, { geo: cone, y: y + 1 + a * 0.5, l: l * q.l * 0.56, a: a * 0.52, cor: NEVE }]));
    const m = new THREE.Mesh(g, corNosPontos());
    m.position.set(q.x, q.y, q.z);
    grupo.add(m);
    let n = 0;
    for (const [y, l, a] of galhos) for (const t of [0.06, 0.3]) for (let k = 0; k < 16; k++) {
      const g2 = (k / 16) * 6.283 + t * 4, r = l * q.l * (1 - t) + 0.12;
      acender(n++, q.x + Math.cos(g2) * r, q.y + y + 1 + a * t, q.z + Math.sin(g2) * r, 0.3);
    }
  }
  yield;
  const pontas = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.8 : 1.9, a = Math.PI / 2 + (i * Math.PI) / 5; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  repetir(grupo, new THREE.ExtrudeGeometry(pontas, { depth: 0.4, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xffe25a }), arvores.map((q) => ({ x: q.x, y: q.y + 20.2, z: q.z, l: 1 })));
  yield;

  // As luzinhas de cada cor piscam juntas
  const vidro = new THREE.OctahedronGeometry(1, 1), materiais = luzes.map((lista, i) => {
    const m = new THREE.MeshBasicMaterial({ color: CORES_DAS_LUZES[i] });
    repetir(grupo, vidro, m, lista);
    return m;
  });
  yield;
  const moverCeu = yield* montarCeu(grupo, sorte);
  const neve = criarNeve(sorte, T, tuneis);
  grupo.add(neve);
  const acesa = CORES_DAS_LUZES.map((cor) => new THREE.Color(cor));
  grupo.userData.animar = (tempo) => {
    materiais.forEach((m, i) => { const onda = Math.sin(tempo * 4.2 + (i * Math.PI) / 2); m.color.copy(acesa[i]).multiplyScalar(0.28 + 0.72 * Math.min(1, Math.max(0, 0.5 + onda * 1.4))); });
    neve.material.uniforms.tempo.value = tempo;
    moverCeu(tempo);
  };
  yield;
  // Bengalas doces seguram a faixa da largada
  criarPortal(grupo, T, (portal, x) => {
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(tronco, lambert({ color: i % 2 ? 0xe0283a : 0xffffff }));
      b.scale.set(0.95, 1.5, 0.95); b.position.set(x, 0.75 + i * 1.5, 0); b.castShadow = true;
      portal.add(b);
    }
  }, [0xffffff, 0xe0283a]);
}

// Fecha o espaço entre a casca de dentro e a de fora, na boca do túnel
function tampa(T, s, l1, a1, l2, a2, v, c) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, LADOS = 16;
  T.quadro(s, f);
  const no = (i, largo, alto) => {
    const pe = i === 0 || i === LADOS + 2, a = (Math.max(0, Math.min(LADOS, i - 1)) / LADOS) * Math.PI, cos = Math.cos(a), d = largo * Math.sign(cos) * Math.abs(cos) ** (2 / FORMA);
    return [f.p.x + f.r.x * d, pe ? CHAO : f.p.y + alto * Math.sin(a) ** (2 / FORMA), f.p.z + f.r.z * d];
  };
  for (let i = 0; i < LADOS + 2; i++) {
    const [p, q, r, t] = [no(i, l1, a1), no(i + 1, l1, a1), no(i + 1, l2, a2), no(i, l2, a2)];
    for (const n of [p, q, r, p, r, t]) { v.push(...n); c.push(1, 1, 1); }
  }
}
