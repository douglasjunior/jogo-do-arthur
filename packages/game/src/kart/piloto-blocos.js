import { caixa, peca } from './pecas.js';

// Piloto feito de blocos (robôs e heróis quadradinhos)
export function pilotoDeBlocos(p, cabeca, h) {
  const c = h.cores;
  peca(p, caixa(1.05, 1.0, 0.75), c.roupa, 0, 0.6, 0);
  if (h.antenas) peca(p, caixa(0.7, 0.75, 0.12), c.barriga, 0, 0.6, 0.36);
  if (h.antenas) {
    peca(cabeca, caixa(1.35, 1.1, 1.1), c.roupa, 0, 0, 0);
    peca(cabeca, caixa(1.1, 0.55, 0.12), 0x222a44, 0, 0.05, 0.54);
    for (const x of [-0.25, 0.25]) peca(cabeca, caixa(0.2, 0.28, 0.1), 0x7dffea, x, 0.05, 0.6);
    peca(cabeca, caixa(0.1, 0.5, 0.1), c.detalhe, 0, 0.75, 0);
    peca(cabeca, caixa(0.28, 0.28, 0.28), 0xffd23f, 0, 1.05, 0);
  } else {
    // Garoto de blocos: camiseta com faixa e um cubo no peito
    peca(p, caixa(1.09, 0.3, 0.79), c.faixa, 0, 0.66, 0);
    const cubinho = peca(p, caixa(0.3, 0.3, 0.1), c.enfeite, 0, 0.66, 0.4);
    cubinho.rotation.z = Math.PI / 4;
    peca(p, caixa(0.5, 0.16, 0.5), c.pele, 0, 1.12, 0);

    // Rosto
    peca(cabeca, caixa(1.26, 1.16, 1.12), c.pele, 0, 0, 0);
    for (const x of [-1, 1]) {
      peca(cabeca, caixa(0.26, 0.3, 0.06), 0xffffff, x * 0.29, 0.06, 0.55);
      peca(cabeca, caixa(0.16, 0.24, 0.06), c.olhos, x * 0.27, 0.05, 0.58);
      peca(cabeca, caixa(0.28, 0.08, 0.08), c.cabelo, x * 0.3, 0.3, 0.55);
      peca(cabeca, caixa(0.12, 0.26, 0.26), c.pele, x * 0.67, 0, 0.02);
      peca(cabeca, caixa(0.1, 0.1, 0.06), 0x8a3b32, x * 0.2, -0.24, 0.55); // cantinhos do sorriso
    }
    peca(cabeca, caixa(0.34, 0.1, 0.06), 0x8a3b32, 0, -0.31, 0.55);

    // Cabelo com topete para o lado
    peca(cabeca, caixa(1.36, 0.34, 1.22), c.cabelo, 0, 0.6, -0.04);
    peca(cabeca, caixa(1.36, 0.9, 0.3), c.cabelo, 0, 0.2, -0.5);
    for (const x of [-0.64, 0.64]) peca(cabeca, caixa(0.14, 0.4, 0.66), c.cabelo, x, 0.36, -0.2);
    peca(cabeca, caixa(0.5, 0.36, 0.4), c.cabelo, -0.42, 0.78, 0.42);
    peca(cabeca, caixa(0.5, 0.28, 0.36), c.cabelo, 0.02, 0.76, 0.44);
    peca(cabeca, caixa(0.4, 0.2, 0.3), c.cabelo, 0.42, 0.72, 0.44);
  }
}
