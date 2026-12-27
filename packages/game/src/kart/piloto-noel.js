// Papai Noel: gorro com pompom, barba branca e cheia, óculos redondos, casaco com pelinho e cinto de fivela.
import * as THREE from 'three';
import { caixa, anel, peca } from './pecas.js';
import { oval, tubo } from './piloto-raptor.js';

const curva = (...pontos) => new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q)));

export function pilotoNoel(p, cabeca, h) {
  const c = h.cores, PELO = c.pelo;
  const roda = (pai, corDela, y, l, f, alto) => {
    const m = peca(pai, anel, corDela, 0, y, 0);
    m.scale.set(l, f, alto);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  // Casaco barrigudo, com pelinho na frente, na gola e na barra
  oval(p, c.roupa, 0, 0.58, 0, 0.68, 0.7, 0.56);
  for (const x of [-1, 1]) oval(p, c.roupa, x * 0.6, 0.94, 0.02, 0.26, 0.25, 0.26);
  peca(p, tubo(curva([0, 1.12, 0.36], [0, 0.85, 0.52], [0, 0.55, 0.56], [0, 0.2, 0.49], [0, 0.02, 0.38]), () => 0.09, 0, 1, 14, 10), PELO, 0, 0, 0);
  roda(p, PELO, 1.16, 0.4, 0.38, 0.5);
  roda(p, PELO, 0.06, 0.46, 0.38, 0.42);
  // Cinto com fivela dourada
  roda(p, 0x20202c, 0.42, 0.53, 0.445, 0.42);
  peca(p, caixa(0.38, 0.32, 0.09), c.ouro, 0, 0.42, 0.59);
  peca(p, caixa(0.22, 0.17, 0.09), 0x20202c, 0, 0.42, 0.605);

  // Rosto e cabelo branco
  oval(cabeca, c.pele, 0, 0, 0.02, 0.7, 0.68, 0.66);
  oval(cabeca, PELO, 0, -0.08, -0.14, 0.74, 0.66, 0.6);
  oval(cabeca, 0xf08a78, 0, -0.04, 0.72, 0.13, 0.115, 0.12);
  for (const x of [-1, 1]) {
    oval(cabeca, c.pele, x * 0.7, 0, 0.04, 0.12, 0.17, 0.14);
    oval(cabeca, 0xf49a8a, x * 0.4, -0.1, 0.5, 0.17, 0.13, 0.14);
    // Olhos simpáticos, sobrancelhas fofas e óculos redondos
    oval(cabeca, 0x2a1c18, x * 0.24, 0.11, 0.625, 0.075, 0.1, 0.05);
    oval(cabeca, 0xffffff, x * 0.24 + 0.025, 0.15, 0.67, 0.025, 0.03, 0.015);
    oval(cabeca, PELO, x * 0.25, 0.3, 0.62, 0.18, 0.065, 0.09).rotation.z = -x * 0.2;
    const lente = peca(cabeca, new THREE.TorusGeometry(0.17, 0.022, 6, 22), c.ouro, x * 0.24, 0.09, 0.71);
    lente.rotation.y = x * 0.2;
    peca(cabeca, tubo(curva([x * 0.41, 0.1, 0.67], [x * 0.62, 0.1, 0.42], [x * 0.72, 0.08, 0.1]), () => 0.02, 0, 1, 6, 6), c.ouro, 0, 0, 0);
  }
  peca(cabeca, tubo(curva([-0.075, 0.1, 0.73], [0, 0.13, 0.76], [0.075, 0.1, 0.73]), () => 0.02, 0, 1, 6, 6), c.ouro, 0, 0, 0);

  // Barba em camadas de cachos, até o peito
  oval(cabeca, PELO, 0, -0.52, 0.26, 0.56, 0.42, 0.4);
  for (const [x, y, z, l, a, f] of [[0.6, -0.22, 0.12, 0.17, 0.32, 0.24], [0.48, -0.5, 0.3, 0.24, 0.27, 0.26], [0.3, -0.74, 0.42, 0.24, 0.26, 0.23], [0.13, -0.92, 0.46, 0.19, 0.24, 0.19]])
    for (const lado of [-1, 1]) oval(cabeca, PELO, lado * x, y, z, l, a, f).rotation.z = lado * 0.25;
  oval(cabeca, PELO, 0, -0.66, 0.5, 0.22, 0.32, 0.2);
  // Sorriso e bigode com as pontas viradas para cima
  oval(cabeca, 0x9c2b34, 0, -0.31, 0.645, 0.13, 0.085, 0.06);
  for (const x of [-1, 1])
    peca(cabeca, tubo(curva([0, -0.15, 0.71], [x * 0.2, -0.22, 0.72], [x * 0.4, -0.21, 0.61], [x * 0.54, -0.1, 0.5]), (t) => 0.035 + 0.075 * Math.sin((0.25 + t * 0.75) * Math.PI), 0, 1, 14, 10), 0xffffff, 0, 0, 0);

  // Gorro caído para o lado
  const gorro = curva([0, 0.42, -0.04], [0, 0.68, -0.06], [0.14, 0.92, -0.12], [0.48, 1.02, -0.2], [0.82, 0.78, -0.24]);
  peca(cabeca, tubo(gorro, (t) => 0.6 * (1 - t) ** 0.8 + 0.1, 0, 1, 22, 20), c.roupa, 0, 0, 0);
  const barra = roda(cabeca, PELO, 0.42, 0.61, 0.62, 0.62);
  barra.position.z = -0.03;
  barra.rotation.x = Math.PI / 2 - 0.1;
  oval(cabeca, PELO, 0.87, 0.66, -0.25, 0.19, 0.19, 0.19);
}
