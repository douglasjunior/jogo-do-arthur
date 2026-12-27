# Guia do projeto

Jogo de kart em 3D para o navegador, feito por um pai e o filho de 6 anos. Este arquivo guarda as decisões e o jeito de trabalhar no código. O [README](README.md) apresenta o jogo para quem vai jogar.

## Decisões do jogo

- **Tudo é original.** O jogo se inspira em outros, mas não copia arte, personagens, músicas nem sons de ninguém.
- **Só entra o que foi pedido.** Nada de obstáculos, itens ou regras por conta própria. Se uma ideia parecer ruim, pergunte antes de trocar.
- São sempre 6 karts. Os rivais são sorteados e variam sozinhos, sem escolha de dificuldade.
- O personagem tem só nome, aparência e kart. Velocidade e arrancada vão de 1 a 5 e somam 8 nos heróis.
- Tem que rodar bem em iPad, celular e computador, com toque, teclado, mouse ou controle, sozinho ou em dupla com a tela dividida.
- No toque, dá para dirigir com as setas ou virando o aparelho como um volante. Virando, o jogo só anda deitado: em pé, ele pausa e pede para virar.
- Os textos do jogo são curtos e em português, para uma criança entender.

## Código

- JavaScript puro em módulos, com Three.js em `vendor/`. O jogo não tem build nem dependências.
- Nomes e comentários em português. O comentário explica o porquê e descreve como o código está hoje, sem contar a história das mudanças.
- Modelos, pinturas, músicas e sons são criados por código. O jogo não carrega nenhuma imagem nem áudio.
- Monorepo com pnpm, no padrão do ARC. O jogo fica em `packages/game`, e os caminhos deste guia partem de lá.
- Rodar: `pnpm dev` e abrir http://localhost:8080. No menu, a página recarrega sozinha quando um arquivo muda.

| Pasta | O que tem |
|---|---|
| `src/herois.js` | Os heróis e os robozinhos: nome, força e cores |
| `src/controles.js`, `src/inclinacao.js` | Teclado, mouse, controle, toque e o sensor de virar o aparelho |
| `src/kart/` | Peças, pinturas e pilotos |
| `src/mundo/` | Traçado das pistas, estrada, cenário e partículas |
| `src/mundo/temas/` | O mundo de cada pista |
| `src/corrida/` | Largada, direção, batidas, rivais e câmera |
| `src/corrida/copia.js` | Cópia e reposição do estado da corrida |
| `src/rede/mensagens.js` | Leitura e escrita do estado em bytes |
| `src/poderes/` | Regra dos poderes, sorteios e itens na pista |
| `src/poderes/efeitos/` | Malhas, faíscas, sons, ícones e avisos dos poderes |
| `src/som/` | Motor, efeitos e músicas |
| `src/tela/` | Menu, escolha de pista, dupla, pódio e ajuda |

## Papéis de um kart

Cada kart tem um `id` de 0 a 5 e três papéis. Escolha pelo que o código decide:

- `pessoa`: é de alguém, não um rival. Serve para as regras, como o fim da corrida. Lista em `corrida.pessoas`.
- `local`: joga neste aparelho. Serve para câmera, placar e som. Lista em `corrida.locais`.
- `piloto`: quem dirige agora, `'aqui'`, `'robo'` ou `'rede'` (outro aparelho).

## Regra e efeito dos poderes

`corrida.poderes` guarda os itens e decide o que acontece. `corrida.efeitos` lê o estado para montar a cena e usa `local` para decidir quem ouve. A regra usa `ctx.avisar` nos acontecimentos pontuais. A cada passo, o efeito atualiza as malhas e os rastros a partir do estado. Cada acontecimento leva só números, textos e booleanos. Karts são identificados pelo `id`, itens pelo `n` único na corrida e posições por `s`, `d` e `h`.

| Acontecimento | Quando sai |
|---|---|
| `pegou` | Um kart pega uma caixa de bônus |
| `lancou`, `mirou` | Um projétil sai, uma barreira é arremessada para frente ou um míssil encontra o alvo |
| `quicou`, `estourou` | Um bumerangue quica ou um projétil estoura |
| `caiu`, `recolheu` | Uma barreira pousa ou é recolhida pelo próprio dono |
| `acertou`, `bloqueou` | Teia, caixa falsa ou foguete pega um kart, ou o escudo segura um golpe |
| `ativou`, `terminou` | Turbo, escudo ou foguete liga, ou termina um voo ou amassado |
| `perdeu` | Um golpe tira o poder guardado, antes de o placar apagar o ícone |

Campo novo de kart ou item que a regra usa precisa entrar na lista de campos da cópia e dos bytes.

## Pistas

As pistas ficam em `src/mundo/pistas.js`, e a conta do traçado em `src/mundo/pista.js`.

- **Todas têm 1550 m de volta e 38 m de asfalto.** Pista nova segue as mesmas medidas.
- Um lugar na pista é `s` (metros desde a largada) e `d` (metros para o lado, negativo à esquerda).
- **A mureta muda de lugar ao longo da volta.** O campo `grama` diz quanto espaço há nas retas (`base`), por fora das curvas (`fora`), por dentro delas (`atalho`) e a variação ao longo da volta (`onda`). A grama encolhe sozinha perto de pontes, túneis e estradas vizinhas.
- Para saber até onde dá para ir, use `limiteEm(s, lado)` ou `naPista(s, d)`. Não existe um limite único para a pista.
- Na grama o kart corre à metade da velocidade. Turbo, cometa e gigante passam direto, e é isso que faz o atalho valer a pena.
- Onde a estrada passa por cima dela mesma, a diferença de altura precisa caber no túnel. No Polo Norte, cada laço sobe ou desce um andar.
- Duas superfícies quase no mesmo lugar piscam quando a câmera anda. Deixe uma bem para fora da outra.
- O mundo é montado aos poucos, com geradores (`yield`), para não travar a tela. Mantenha cada pedaço em poucos milissegundos.

## Músicas

- Cada pista tem a sua em `src/som/pistas/`, com o mesmo nome do `id` da pista. O arquivo exporta `PASSO`, `COMPASSO` e `criar`.
- Ela também toca na escolha da pista, e começa do início na largada.
- Na última volta a música corre 18% mais e sobe um tom. Ela precisa continuar boa assim.
- Todas ficam na mesma altura, sem cobrir os efeitos. Ajuste em `VOLUME`, comparando só o que passa de 350 Hz: alto-falante de tablet e celular quase não toca grave, e uma música aguda parece bem mais alta.

## Pista nova, passo a passo

1. Desenhar o traçado: uma função ou uma lista de pontos em `src/mundo/formas.js`, conferindo se a estrada cabe sem se encostar.
2. Acrescentar a pista em `PISTAS`, com `grama` própria.
3. Criar o tema em `src/mundo/temas/` e a música em `src/som/pistas/`.
4. Pôr a cor do cartão e da espera em `estilo.css`.
5. Pôr a foto e a descrição no README.

## Antes de publicar

- `node --check` nos arquivos alterados.
- O sensor de virar só funciona em endereço seguro (https ou localhost). No iPad pela rede de casa, teste na página publicada.
- Uma corrida inteira em cada pista alterada, sem erros no console e sem kart fora do limite.
- Olhar a tela no computador, no celular em pé e no celular deitado, e em dupla se a câmera mudou.
- Atualizar o README e este guia quando algo daqui mudar.

Cada push na `main` publica o jogo no GitHub Pages. A pasta `privado/` guarda backups e referências e nunca vai para o repositório.
