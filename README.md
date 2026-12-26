# Jogo do Arthur

Um jogo de kart em 3D que eu fiz junto com o meu filho, o Arthur. Muitas das ideias vieram dele, e duas das pistas ele mesmo desenhou no papel. O código foi desenvolvido com o [Claude](https://claude.com/claude-code).

É inspirado em Mario Kart, mas com personagens, pistas, músicas e sons próprios.

### [▶ Jogar agora](https://douglasjunior.work/jogo-do-arthur/)

Roda direto no navegador, sem instalar nada: computador, iPad, iPhone, tablet ou celular Android.

![Escolha de personagem](docs/telas/personagem.jpg)

## As pistas

| Turbo nas Nuvens | Coração de Doces |
|---|---|
| ![Turbo nas Nuvens](docs/telas/nuvens.jpg) | ![Coração de Doces](docs/telas/doces.jpg) |
| Entre ilhas de nuvem e árvores em tons pastéis | Em forma de coração, no mundo dos doces |

| Pista do Arthur | Noite no Polo Norte |
|---|---|
| ![Pista do Arthur](docs/telas/arthur.jpg) | ![Noite no Polo Norte](docs/telas/polo.jpg) |
| O desenho do Arthur, em um mundo de bloquinhos | Outro desenho dele, com aurora, luzes de Natal e quatro túneis de gelo |

![Escolha de pista](docs/telas/pistas.jpg)

## Jogar em dupla

Dois jogadores correm juntos, com a tela dividida.

![Dois jogadores com a tela dividida](docs/telas/dupla.jpg)

| Onde | Como jogar em dupla |
|---|---|
| Computador | Um teclado e um controle, ou dois controles |
| iPad, iPhone, tablet ou celular Android | Dois controles Bluetooth |

Na tela de início, toque no botão com os dois bonequinhos para escolher quem usa cada controle.

## Jogar sozinho

Dá para usar a tela de toque, o teclado, o mouse ou um controle.

| | Teclado | Controle |
|---|---|---|
| Virar | ← → ou A D | Alavanca ou direcional |
| Acelerar | ↑ ou W | A ou gatilho direito |
| Frear e dar ré | ↓ ou S | B ou gatilho esquerdo |
| Usar o poder | Espaço | X ou Y |
| Lançar para a frente ou para trás | R ou F | Direcional para cima ou para baixo |

No toque, os botões aparecem na tela.

## Rodar no seu computador

Precisa só do [Node.js](https://nodejs.org). Não tem instalação nem build:

```bash
node servidor.mjs
```

Depois, abra http://localhost:8080. O terminal também mostra o endereço para abrir em outros aparelhos da mesma rede.

O jogo usa JavaScript puro e [Three.js](https://threejs.org). Os cenários, os karts, as músicas e os sons são todos criados por código. Cada push na branch `main` publica a nova versão no GitHub Pages.
