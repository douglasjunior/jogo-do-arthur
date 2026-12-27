// Estado compartilhado da corrida
export const corrida = {
  estado: 'menu',
  antes: 'corrida',
  karts: [],
  locais: [],
  pessoas: [],
  relogio: 0,
  contagem: 0,
  escolhidos: [0, 1], // personagem do jogador 1 e do jogador 2
  vitrines: [], // karts girando na tela de início, um por jogador
  passeio: null, // hora do relógio em que começou o passeio pela pista, na tela de escolha
  chegaram: 0,
  verdeEm: 0, // hora do relógio em que o semáforo abriu
  esperaPodio: 0, // segundos até a próxima tela depois da chegada
  mapa: null, // função que atualiza os pontinhos do mapa
  classificacao: null, // karts do primeiro ao último, na lista e no pódio
  temNovidade: false,
  poderes: null,
  efeitos: null,
};
