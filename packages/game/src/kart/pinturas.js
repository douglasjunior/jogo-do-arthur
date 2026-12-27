import * as THREE from 'three';

// Desenha o rosto do herói sorrindo, usando as cores dele
const fotos = new Map();
export function fotoDoHeroi(h) {
  if (fotos.has(h)) return fotos.get(h);
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d'), hex = (n) => '#' + n.toString(16).padStart(6, '0'), c = h.cores;
  const bloco = (cor, a, b, l, t, r = 10) => { x.fillStyle = cor; x.beginPath(); x.roundRect(a, b, l, t, r); x.fill(); };
  const disco = (cor, r) => { x.fillStyle = cor; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); };
  const canto = h.redondo ? 18 : 8;
  disco('#ffffff', 126);
  disco('#7fd4ff', 112);
  x.save();
  x.beginPath(); x.arc(128, 128, 112, 0, 7); x.clip();
  bloco(hex(c.roupa), 48, 206, 160, 60);
  bloco(hex(c.detalhe), 72, 192, 112, 28);
  bloco(hex(c.pele), 46, 118, 24, 36, canto); bloco(hex(c.pele), 186, 118, 24, 36, canto);
  bloco(hex(c.pele), 62, 66, 132, 136, h.redondo ? 62 : 22);
  for (const [px, g] of [[88, -0.35], [128, 0], [168, 0.35]]) {
    x.save(); x.translate(px, 52); x.rotate(g); bloco(hex(c.cabelo), -20, -28, 40, 56, h.redondo ? 20 : 10); x.restore();
  }
  bloco(hex(c.cabelo), 56, 46, 144, 40, h.redondo ? [40, 40, 8, 8] : 10);
  bloco('#37415c', 54, 78, 148, 14, 4);
  for (const px of [76, 132]) { bloco(hex(c.enfeite), px, 66, 50, 36, canto); bloco('#9beaff', px + 8, 74, 34, 20, canto); }
  for (const px of [94, 144]) { bloco('#1c1c2e', px, 114, 18, 30, 8); bloco('#ffffff', px + 9, 118, 6, 8, 3); }
  x.fillStyle = '#7a2230'; x.beginPath(); x.moveTo(90, 156); x.lineTo(166, 156); x.arc(128, 156, 38, 0, Math.PI); x.fill();
  bloco('#ffffff', 98, 156, 60, 12, 4);
  x.restore();
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  fotos.set(h, t);
  return t;
}

// Adesivo: espada de cristal
export function desenhoDaEspada() {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d');
  const forma = (cor, pontos) => { x.fillStyle = cor; x.beginPath(); pontos.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.fill(); };
  const disco = (cor, a, b, r) => { x.fillStyle = cor; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  disco('#ffffff', 128, 128, 126);
  disco('#4b2a8c', 128, 128, 112);
  x.translate(128, 128);
  x.rotate(0.7);
  forma('#ffffff', [[0, -106], [30, -66], [22, 34], [-22, 34], [-30, -66]]);
  forma('#35e0e8', [[0, -96], [22, -62], [16, 34], [-16, 34], [-22, -62]]);
  forma('#b8fbff', [[0, -96], [0, 34], [-16, 34], [-22, -62]]);
  forma('#ffd23f', [[-46, 20], [-34, 36], [34, 36], [46, 20], [42, 50], [-42, 50]]);
  forma('#ff8a1f', [[-9, 50], [9, 50], [9, 84], [-9, 84]]);
  disco('#ffd23f', 0, 90, 14);
  disco('#ff4f7b', 0, 42, 9);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Pintura camuflada de quadradinhos, em grupos que formam degraus na diagonal
const QUADRADINHOS = 16, TAMANHO_QUADRADINHO = 0.17;
export function pinturaCamuflada(cores) {
  const T = QUADRADINHOS, tela = document.createElement('canvas');
  tela.width = tela.height = T;
  const x = tela.getContext('2d');
  let n = 29;
  const sorte = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  const pintar = (cor, a, b) => { x.fillStyle = '#' + cor.toString(16).padStart(6, '0'); x.fillRect((a + T) % T, (b + T) % T, 1, 1); };
  for (let i = 0; i < T * T; i++) pintar(cores[0], i % T, Math.floor(i / T));
  for (let i = 0; i < 34; i++) {
    const cor = cores[1 + (i % (cores.length - 1))];
    let a = Math.floor(sorte() * T), b = Math.floor(sorte() * T);
    for (let k = 0; k < 3; k++) {
      pintar(cor, a, b); pintar(cor, a + 1, b);
      if (sorte() < 0.5) pintar(cor, a, b + 1);
      a += 1; b += 1;
    }
  }
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Aplica a estampa pela posição no kart: os quadradinhos ficam do mesmo tamanho em todas as peças
export function estampar(m, pintura) {
  const g = m.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const escala = 1 / (QUADRADINHOS * TAMANHO_QUADRADINHO);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + m.position.x, y = p.getY(i) + m.position.y, z = p.getZ(i) + m.position.z;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (nx > ny && nx > nz) uv.setXY(i, z * escala, y * escala);
    else if (ny > nz) uv.setXY(i, x * escala, z * escala);
    else uv.setXY(i, x * escala, y * escala);
  }
  m.geometry = g;
  m.material = pintura;
}

// Desenhos do kart: círculos de impacto e trilha de pulos
let desenhos;
export function desenhosDePulo() {
  if (desenhos) return desenhos;
  const criar = (l, a, pintar) => {
    const tela = document.createElement('canvas');
    tela.width = l; tela.height = a;
    const x = tela.getContext('2d');
    x.strokeStyle = x.fillStyle = '#ffffff';
    x.lineWidth = 13; x.lineCap = x.lineJoin = 'round';
    pintar(x);
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map: t, transparent: true });
  };
  desenhos = {
    ondas: criar(384, 256, (x) => {
      for (const r of [28, 66, 104]) { x.beginPath(); x.ellipse(192, 128, r * 1.6, r, 0, 0, 7); x.stroke(); }
    }),
    pulos: criar(384, 160, (x) => {
      let px = 20;
      for (const r of [32, 50, 70]) { x.beginPath(); x.ellipse(px + r, 140, r, r * 1.6, 0, Math.PI, 0); x.stroke(); px += r * 2; }
      x.beginPath(); x.moveTo(px - 28, 112); x.lineTo(px, 142); x.lineTo(px + 26, 110); x.stroke();
    }),
  };
  return desenhos;
}

// Casca de ovo de dinossauro: creme, com manchas suaves, pintinhas e rachaduras. Repete sem emenda
export function pinturaDeOvo([casca, sombra, pinta, rachadura]) {
  const T = 512, tela = document.createElement('canvas'), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  tela.width = tela.height = T;
  const x = tela.getContext('2d');
  x.fillStyle = hex(casca);
  x.fillRect(0, 0, T, T);
  let n = 23;
  const sorte = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  // Desenha também nas bordas opostas, para emendar
  const repetido = (pintar) => { for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) { x.save(); x.translate(a, b); pintar(); x.restore(); } };
  const mancha = (cor, a, b, r, giro) => repetido(() => { x.fillStyle = cor; x.beginPath(); x.ellipse(a, b, r * 1.3, r, giro, 0, 7); x.fill(); });
  for (let i = 0; i < 16; i++) mancha(hex(sombra), sorte() * T, sorte() * T, 20 + sorte() * 26, sorte() * 3);
  for (let i = 0; i < 26; i++) mancha(hex(pinta), sorte() * T, sorte() * T, 6 + sorte() * 9, sorte() * 3);
  for (let i = 0; i < 90; i++) mancha(hex(pinta), sorte() * T, sorte() * T, 1.5 + sorte() * 3, sorte() * 3);
  for (let i = 0; i < 4; i++) {
    const pontos = [[((i % 2) + 0.25 + sorte() * 0.3) * T / 2, (Math.floor(i / 2) + 0.2 + sorte() * 0.3) * T / 2]];
    for (let k = 1; k < 7; k++) pontos.push([pontos[k - 1][0] + 20 + sorte() * 8, pontos[k - 1][1] + (k % 2 ? 1 : -1) * (14 + sorte() * 14)]);
    repetido(() => {
      x.strokeStyle = hex(rachadura); x.lineWidth = 5; x.lineJoin = x.lineCap = 'round';
      x.beginPath(); pontos.forEach(([a, b]) => x.lineTo(a, b)); x.stroke();
    });
  }
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Adesivo: pterodátilo voando na frente da lua
export function desenhoDoVoo(h) {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d'), c = h.cores;
  const disco = (cor, a, b, r) => { x.fillStyle = cor; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  disco('#ffffff', 128, 128, 126);
  disco('#2b1b52', 128, 128, 112);
  disco('#ffe9a8', 128, 118, 78);
  x.fillStyle = emHex(c.roupa); x.strokeStyle = '#2b1b52'; x.lineWidth = 6; x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(128, 104);
  for (const l of [1, -1]) {
    const q = (a) => 128 + l * a;
    if (l === 1) { x.quadraticCurveTo(q(44), 66, q(100), 92); x.quadraticCurveTo(q(76), 104, q(66), 132); x.quadraticCurveTo(q(44), 122, q(32), 150); x.quadraticCurveTo(q(14), 140, 128, 186); }
    else { x.quadraticCurveTo(q(14), 140, q(32), 150); x.quadraticCurveTo(q(44), 122, q(66), 132); x.quadraticCurveTo(q(76), 104, q(100), 92); x.quadraticCurveTo(q(44), 66, 128, 104); }
  }
  x.closePath(); x.stroke(); x.fill();
  // Cabeça de lado, com bico e crista
  x.beginPath(); x.moveTo(74, 62); x.lineTo(118, 66); x.quadraticCurveTo(130, 62, 176, 40); x.lineTo(144, 82); x.lineTo(136, 116); x.lineTo(118, 116); x.lineTo(116, 84); x.closePath(); x.stroke(); x.fill();
  disco('#1c1c2e', 128, 75, 5);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Adesivo: pegada de dinossauro
export function desenhoDaPegada(h) {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d'), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const oval = (cor, a, b, l, c, giro = 0) => { x.fillStyle = cor; x.beginPath(); x.ellipse(a, b, l, c, giro, 0, 7); x.fill(); };
  oval('#ffffff', 128, 128, 126, 126);
  oval(hex(h.cores.barriga), 128, 128, 112, 112);
  const verde = hex(h.cores.enfeite);
  oval(verde, 128, 164, 38, 36);
  for (const [a, b, giro] of [[78, 108, -0.6], [128, 88, 0], [178, 108, 0.6]]) {
    oval(verde, a, b, 20, 46, giro);
    x.save(); x.translate(a, b); x.rotate(giro);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-11, -34); x.lineTo(0, -62); x.lineTo(11, -34); x.closePath(); x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const emHex = (n) => '#' + n.toString(16).padStart(6, '0');

// Pele de escamas: usa o desenho da própria forma, repetido várias vezes. Uma por cor
const peles = new Map();
export function escamas(corDaPele) {
  if (peles.has(corDaPele)) return peles.get(corDaPele);
  const T = 128, tela = document.createElement('canvas'), base = new THREE.Color(corDaPele);
  tela.width = tela.height = T;
  const x = tela.getContext('2d'), tom = (n) => `#${base.clone().multiplyScalar(n).getHexString()}`;
  x.fillStyle = tom(0.62);
  x.fillRect(0, 0, T, T);
  // Fileiras alternadas, cada uma cobrindo um pedaço da anterior
  for (let l = -1; l <= 4; l++)
    for (let i = -1; i <= 4; i++) {
      const a = (i + (l & 1 ? 0.5 : 0)) * 32 + 16, b = l * 32 + 16;
      x.fillStyle = tom(0.62); x.beginPath(); x.ellipse(a, b, 17, 21, 0, 0, 7); x.fill();
      x.fillStyle = tom((i + l) % 3 ? 1 : 0.9); x.beginPath(); x.ellipse(a, b - 2, 14.5, 18, 0, 0, 7); x.fill();
      x.fillStyle = tom(1.18); x.beginPath(); x.ellipse(a - 3, b - 7, 6, 6, 0, 0, 7); x.fill();
    }
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  peles.set(corDaPele, new THREE.MeshLambertMaterial({ map: t }));
  return peles.get(corDaPele);
}

// Arranhões fundos: rasgos tortos que atravessam o desenho, com a lata aparecendo por baixo
export function arranhoes([sombra, lata], proporcao = 1) {
  const A = 256, L = A * proporcao, tela = document.createElement('canvas');
  tela.width = L; tela.height = A;
  const x = tela.getContext('2d');
  let n = 31;
  const sorte = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  for (const [lugar, ini, fim] of [[-0.3, 0.12, 0.86], [-0.1, 0.02, 1], [0.1, 0, 0.95], [0.3, 0.14, 0.8]]) {
    // Bordas irregulares: larga no meio, em ponta nos dois lados
    const P = 14, bordas = [[], []];
    for (let i = 0; i <= P; i++) {
      const t = i / P, meio = Math.sin(t * Math.PI) ** 0.7, y = (ini + (fim - ini) * t) * A;
      const centro = L * (0.5 + lugar * 0.8 + 0.2 * (0.5 - t)) + Math.sin(t * 5) * 5;
      bordas[0].push([centro - meio * (10 + sorte() * 7), y]);
      bordas[1].unshift([centro + meio * (10 + sorte() * 7), y]);
    }
    const rasgo = bordas.flat();
    x.beginPath(); rasgo.forEach(([a, b]) => x.lineTo(a, b)); x.closePath();
    x.lineJoin = 'miter'; x.lineWidth = 9; x.strokeStyle = emHex(sombra); x.stroke();
    x.fillStyle = emHex(lata); x.fill();
    // Sombra dentro do rasgo, de um lado só
    x.save(); x.clip(); x.translate(-9, 0); x.lineWidth = 7; x.strokeStyle = '#7d8496';
    x.beginPath(); bordas[1].forEach(([a, b]) => x.lineTo(a, b)); x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t, transparent: true });
}

// Listras de bicho, que se repetem sem emenda
export function pinturaListrada([fundo, listra]) {
  const T = 512, tela = document.createElement('canvas');
  tela.width = tela.height = T;
  const x = tela.getContext('2d');
  x.fillStyle = emHex(fundo);
  x.fillRect(0, 0, T, T);
  x.fillStyle = emHex(listra);
  for (let i = 0; i < 8; i++) {
    const largo = 90 + ((i * 37) % 50), alto = 15 + ((i * 5) % 9);
    for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) {
      x.save(); x.translate(((i * 197) % T) + a, i * 64 + 32 + b);
      x.beginPath(); x.moveTo(-largo, -14); x.quadraticCurveTo(0, -alto - 12, largo, 16); x.quadraticCurveTo(0, alto, -largo, -14); x.fill();
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Floco de neve
export function desenhoDoFloco() {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d');
  for (const [cor, r] of [['#ffffff', 126], ['#1d7a3e', 112]]) { x.fillStyle = cor; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); }
  x.strokeStyle = '#ffffff'; x.lineWidth = 13; x.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 3);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -88);
    for (const [y, l] of [[-40, 22], [-62, 24]]) { x.moveTo(-l, y - l * 0.8); x.lineTo(0, y); x.lineTo(l, y - l * 0.8); }
    x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Adesivo: patinha de cachorro
export function desenhoDaPatinha(h) {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d'), marrom = emHex(h.cores.detalhe);
  const oval = (cor, a, b, l, c, giro = 0) => { x.fillStyle = cor; x.beginPath(); x.ellipse(a, b, l, c, giro, 0, 7); x.fill(); };
  oval(emHex(h.cores.enfeite), 128, 128, 126, 126);
  oval('#fff4e4', 128, 128, 112, 112);
  for (const [a, b, giro] of [[62, 122, -0.45], [102, 80, -0.12], [154, 80, 0.12], [194, 122, 0.45]]) oval(marrom, a, b, 21, 29, giro);
  oval(marrom, 128, 158, 42, 34);
  oval(marrom, 100, 178, 23, 20); oval(marrom, 156, 178, 23, 20);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Tecido de kimono: trama de grãozinhos de arroz, em relevo. Repete sem emenda
export function pinturaDeKimono([fundo, sombra, brilho]) {
  const T = 512, L = 16, tela = document.createElement('canvas');
  tela.width = tela.height = T;
  const x = tela.getContext('2d');
  x.fillStyle = emHex(fundo); x.fillRect(0, 0, T, T);
  const grao = (corDele, a, b, l, c) => { x.fillStyle = emHex(corDele); x.beginPath(); x.ellipse(a, b, l, c, 0, 0, 7); x.fill(); };
  for (let i = 0; i <= T / L; i++) for (let j = 0; j <= T / L; j++) for (const meio of [0, L / 2]) {
    grao(sombra, i * L + meio, j * L + meio + 1, 3.4, 6);
    grao(brilho, i * L + meio, j * L + meio, 2.7, 5);
  }
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Adesivo do capô: o círculo vermelho da bandeira do Japão
export function desenhoDoSol() {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const x = tela.getContext('2d');
  x.fillStyle = '#d4082f';
  x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// "Judô" escrito em japonês, para as portas
export function letrasDoJudo() {
  const tela = document.createElement('canvas');
  tela.width = 512; tela.height = 256;
  const x = tela.getContext('2d');
  x.fillStyle = '#1b1b28';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 226px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
  x.fillText('柔', 134, 134);
  x.fillText('道', 378, 134);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
