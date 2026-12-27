export const NOMES = { missil: 'Míssil', teia: 'Teia', armadilha: 'Caixa falsa', turbo: 'Turbo', turbo3: 'Turbo triplo', gigante: 'Gigante', turboOuro: 'Turbo dourado', cometa: 'Cometa', foguete: 'Foguete', escudo: 'Escudo', bumerangue: 'Bumerangue' };
// Quanto maior o peso, mais vezes o poder sai
const PESOS = { missil: 20, bumerangue: 20, teia: 20, armadilha: 18, turbo: 20, turbo3: 11, gigante: 7, turboOuro: 4 };
// Estes mudam com o lugar na corrida, do 1º ao 6º: foguete e cometa ajudam quem ficou para trás,
// e o escudo protege principalmente quem está na frente
const PESOS_POR_LUGAR = { foguete: [0, 0, 0, 8, 17, 30], cometa: [0, 0, 0, 4, 9, 16], escudo: [28, 25, 22, 10, 8, 6] };
export function pesoDoPoder(tipo, lugar) {
  return PESOS_POR_LUGAR[tipo]?.[Math.min(lugar, 6) - 1] ?? PESOS[tipo];
}
// Os poderes que dá para lançar para os dois lados, e para onde cada um vai normalmente
export const SENTIDO_NORMAL = { missil: 1, bumerangue: 1, teia: -1, armadilha: -1 };

export const TIPOS = Object.keys(NOMES);

