// OS HERÓIS DO JOGO
// Para criar um herói novo, copie um bloco { ... }, cole embaixo e mude o que quiser.
// Velocidade e arrancada vão de 1 a 5. Nos heróis as duas somam 8, e nos robozinhos, 7.
// Cores: 0x + código da cor (ex.: 0xff0000 é vermelho).
export const HEROIS = [
  {
    nome: 'Macaco Noturno',
    velocidade: 3, arrancada: 5,
    cores: { roupa: 0x1f6fe5, detalhe: 0xe8283c, enfeite: 0xffd23f, pele: 0xe0a578, cabelo: 0x4a2c1d, kart: 0x2fb84a, parachoque: 0xffd23f, roda: 0xe8283c, miolo: 0x1f6fe5, farol: 0xff2a2a },
    adesivo: true,   // foto dele sorrindo no capô ('espada' põe a espada de cristal)
    desenhos: true,  // ondas de pulo pintadas no kart
    redondo: true,   // feito de bolas; sem isto, ele é feito de blocos
    poder: null,     // os poderes entram na próxima etapa
  },
  {
    nome: 'Aventureiro',
    velocidade: 5, arrancada: 3,
    cores: { roupa: 0x6cc8ff, faixa: 0xffffff, calca: 0x4b3a78, detalhe: 0xf2b48a, enfeite: 0xff7a1f, pele: 0xf2b48a, cabelo: 0x1f1b2e, olhos: 0x2c8f5a, kart: 0x3f9b3a, parachoque: 0xff6a1f, roda: 0xffd23f, miolo: 0xff6a1f, farol: 0x3dff5a },
    mangaCurta: true,
    camuflado: [0x2f7d34, 0x15171a, 0x7ed957, 0x15171a, 0x1f5527], // quadradinhos: verde, preto, verde-claro e verde-escuro
    adesivo: 'espada',
    poder: null,
  },
  {
    nome: 'Dinoboy',
    velocidade: 4, arrancada: 4,
    cores: { roupa: 0x4fc24a, detalhe: 0x37a83c, enfeite: 0x1f7a35, barriga: 0xe3f3a6, pele: 0xffcfa6, cabelo: 0x5b3520, kart: 0xf7ecd2, parachoque: 0x37a83c, roda: 0xfff1c9, miolo: 0x37a83c, farol: 0xb44dff },
    dino: true,      // fantasia de Tiranossauro, com a boca aberta mostrando o rosto
    ovo: [0xf7ecd2, 0xeadbb8, 0xb08d62, 0x7d6244], // casca de ovo no kart: casca, sombra, pintinhas e rachaduras
    adesivo: 'pegada',
    redondo: true,
    poder: null,
  },
  {
    nome: 'Velocicar',
    velocidade: 5, arrancada: 3,
    cores: { roupa: 0xcda06c, detalhe: 0xb58a58, enfeite: 0x74492a, barriga: 0xf6e3bd, garra: 0x241a16, olhos: 0xffb81f, kart: 0xe5372f, parachoque: 0x33303f, roda: 0xff9a2e, miolo: 0x33303f, farol: 0x2f8bff },
    raptor: true,    // velociraptor de verdade, com pele de escamas e rabo
    listrado: [0xe5372f, 0x8a1a20], // kart listrado: fundo e listra
    arranhado: [0x4d0d12, 0xe9edf4], // arranhões no kart: sombra e lata
    redondo: true,
    poder: null,
  },
  {
    nome: 'Kartidátilo',
    velocidade: 4, arrancada: 4,
    cores: { roupa: 0xff8a2b, detalhe: 0xf07418, enfeite: 0xc23a1c, barriga: 0xffe7b8, asa: 0xffc27a, osso: 0xcf4f12, bico: 0xffd873, garra: 0x3a2418, olhos: 0xffe04a, kart: 0x7a3fd6, parachoque: 0x2f2358, roda: 0xffb02e, miolo: 0x2f2358, farol: 0xff8a1f },
    ptero: true,     // pterodátilo com as asas meio abertas e as mãozinhas no volante
    adesivo: 'voo',
    redondo: true,
    poder: null,
  },
  {
    nome: 'Spinokart',
    velocidade: 3, arrancada: 5,
    cores: { roupa: 0x2f9a94, detalhe: 0x27827f, enfeite: 0x14504f, barriga: 0xe9f0c8, vela: 0xff7a2b, pontaDaVela: 0xd92b3a, garra: 0x20242e, olhos: 0xffd21f, kart: 0xffc62b, parachoque: 0x175a5c, roda: 0x3fd0c4, miolo: 0x175a5c, farol: 0x25e6d8 },
    spino: true,     // espinossauro de verdade, com a vela nas costas
    porte: { alto: 0.32, largo: 0.17, grosso: 1.35, cabeca: 1.12 }, // maior e mais troncudo que os outros
    listrado: [0xffc62b, 0xf08a1c],
    arranhado: [0x7a3d08, 0xe9edf4],
    redondo: true,
    poder: null,
  },
  {
    nome: 'Papai Noel',
    velocidade: 4, arrancada: 4,
    cores: { roupa: 0xd8202c, detalhe: 0xf7f7fc, pelo: 0xffffff, pele: 0xf7c4a3, bota: 0x20202c, ouro: 0xf5b52e, saco: 0x9c6a3a, kart: 0xc3141f, parachoque: 0x1d7a3e, roda: 0xf5b52e, miolo: 0x1d7a3e, farol: 0xffcf3a },
    noel: true,
    treno: true,     // kart com jeito de trenó, com esquis e saco de presentes
    porte: { alto: 0.06, largo: 0.08, grosso: 1.25 },
    adesivo: 'floco',
    redondo: true,
    poder: null,
  },
  {
    nome: 'Nutella',
    velocidade: 3, arrancada: 5,
    cores: { roupa: 0xfaf1e0, mel: 0xe2cda6, sombra: 0xa8977f, pele: 0xd9a377, detalhe: 0xb87445, enfeite: 0xe0243a, fita: 0xff8fa8, ouro: 0xf5c14e, pedra: 0x0f7a4c, kart: 0xff8fc0, parachoque: 0xe0243a, roda: 0xfff1e0, miolo: 0xe0243a, farol: 0xff5cb8 },
    shihtzu: true,   // cachorrinha: orelhas compridas, bigode e laço com pedra verde
    mangaCurta: true, // as patas são caramelo, e o resto do pelo é creme
    adesivo: 'patinha',
    redondo: true,
    poder: null,
  },
  {
    nome: 'Arthur',
    velocidade: 4, arrancada: 4,
    cores: { roupa: 0xfbfbff, gola: 0xe3e7f2, faixa: 0x1f5fe0, detalhe: 0xfbcdaa, pele: 0xfbcdaa, corado: 0xf0a68c, bochecha: 0xfcc6a5, labio: 0xd98f84, cabelo: 0x453023, mecha: 0x5c4231, sobrancelha: 0x6b4d3a, olhos: 0x231a1c, iris: 0x4a2f22, dobra: 0xd9a083, bambu: 0xc9d45a, noDoBambu: 0x7f9a2c, kart: 0xf6f8fd, parachoque: 0xfbfbff, costura: 0xb9c2d6, roda: 0xfbfbff, miolo: 0x1f5fe0, farol: 0xc6ff1a },
    porte: { alto: 0.1 },
    judoca: true,    // judoca: kimono branco e faixa azul
    kimono: [0xf3f5fa, 0xdde2ec, 0xffffff], // kart vestido de kimono: tecido, sombra e brilho da trama
    adesivo: 'sol', tamanhoDoAdesivo: 0.86, // círculo vermelho, como a bandeira do Japão
    redondo: true,
    poder: null,
  },
  {
    nome: 'Chester',
    velocidade: 5, arrancada: 3,
    cores: { roupa: 0x1b1b22, detalhe: 0xf3c3a0, pele: 0xf3c3a0, corado: 0xe2a183, labio: 0xc77f72, cabelo: 0xffe98f, ponta: 0xfff8d2, raiz: 0xd9b04c, raspado: 0x8b6a55, sobrancelha: 0x4d3527, olhos: 0x1c1416, iris: 0x4a2d1c, dobra: 0xcf987a, calca: 0x343a52, bota: 0x17171d, metal: 0xd5dae6, estampa: 0xe8332a, kart: 0x1d1d25, parachoque: 0x2b2c38, roda: 0xd5dae6, miolo: 0xd8262c, farol: 0xeaf0ff },
    porte: { alto: 0.16, grosso: 0.92 },
    roqueiro: true,  // moicano descolorido, camiseta preta e kart com guitarra e caixas de som
    tatuagem: true,  // chamas nos antebraços e nas mãos
    mangaCurta: true,
    adesivo: 'raio',
    redondo: true,
    poder: null,
  },
];

// Os robozinhos guardam lugar: cada herói novo na lista acima tira do jogo o último que ainda aparece.
const robo = (nome, velocidade, roupa, kart) => ({
  nome, velocidade, arrancada: 7 - velocidade, cores: { roupa, detalhe: 0x37415c, barriga: 0xffffff, kart, roda: 0xffffff }, antenas: true,
});
const ROBOS = [
  robo('Lata', 3, 0xb7c2d6, 0x5a6785),
  robo('Pudim', 4, 0xc58bff, 0x8a3fd1),
  robo('Bipe', 4, 0xff6b81, 0xd92f52),
  robo('Parafuso', 3, 0x4cc3ff, 0x1f74d1),
  robo('Pipoca', 4, 0xffd23f, 0xe58a00),
];

// Todos que aparecem na escolha de personagem e nas corridas
const VAGAS = 7;
export const PERSONAGENS = [...HEROIS, ...ROBOS.slice(0, Math.max(0, VAGAS - HEROIS.length))];
