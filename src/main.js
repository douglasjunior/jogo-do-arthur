import * as C from './controles.js';
import * as S from './som/som.js';
import { $, VOLTAS, trocarVoltas, JOGADORES, definirJogadores } from './util.js';
import { tela, cena } from './mundo/cena.js';
import { atual } from './mundo/pista.js';
import { PISTAS } from './mundo/pistas.js';
import { soltar } from './mundo/particulas.js';
import { criarPoderes } from './poderes/poderes.js';
import { corrida } from './corrida/estado.js';
import { darTurbo } from './corrida/direcao.js';
import { largar, pausar, passo, verPodio } from './corrida/corrida.js';
import { arrumarTela, desenhar } from './corrida/camera.js';
import { irMenu, trocarHeroi, mostrarVitrine, darPronto, atualizarProntos, cuidarDaVitrine } from './tela/menu.js';
import { ligarAjuda, abrirAjuda, fecharAjuda, ajudaAberta, atualizarAjuda, usandoToque } from './tela/ajuda.js';
import { resultadoAberto, podeFecharResultado } from './tela/resultado.js';
import { tocouNaTela, cuidarDaTela } from './tela/telaAcesa.js';
import { ligarTelaInteira } from './tela/telaInteira.js';
import { ligarDupla, abrirDupla, fecharDupla, duplaAberta, confirmarDupla, moverAparelho, atualizarDupla, lembrarDupla, cuidarDaDupla } from './tela/dupla.js';
import { ligarPistas, abrirPistas, fecharPistas, pistasAbertas, pistaEscolhida, trocarPista, confirmarPista, cuidarDasPistas } from './tela/pistas.js';
import { temaDoPodio, podeSairDoPodio } from './tela/podio.js';

const botaoPoder = document.querySelector('[data-acao="poder"]');
corrida.poderes = criarPoderes(cena, () => corrida.karts, () => corrida.estado === 'corrida' || corrida.estado === 'fim',
  (p, cor, n, forca, vida) => soltar(p, cor, n, forca, vida, true), botaoPoder, $('b-contrario'), darTurbo);

// Qual música toca agora e em que velocidade
function musicaDoMomento() {
  if (corrida.estado === 'menu') return [pistasAbertas() ? `previa-${pistaEscolhida()}` : 'menu'];
  if (corrida.estado === 'podio') return [temaDoPodio()];
  if (corrida.estado !== 'corrida') return [''];
  const correndo = corrida.humanos.filter((k) => !k.fim);
  if (correndo.some((k) => k.cometa > 0)) return ['cometa', 1.35];
  return [PISTAS[atual].id, correndo.some((k) => k.volta === VOLTAS) ? 1.18 : 1];
}
// A corrida para se o controle de alguém desligar
let caiu = false; // o controle de quem joga sozinho
C.eventos.desligou = () => { pausar(true); caiu = corrida.estado === 'pausa'; };
function cuidarDosControles() {
  const j = C.semControle(), k = corrida.humanos[j];
  if (corrida.estado !== 'pausa' || C.sozinho.controle !== null) caiu = false;
  $('pausa-aviso').hidden = j < 0 && !caiu;
  if (caiu) $('pausa-aviso').textContent = 'O controle desligou. Ligue de novo e aperte um botão nele.';
  if (j < 0) return;
  $('pausa-aviso').textContent = `O controle do Jogador ${j + 1} desligou. Ligue de novo e aperte um botão nele.`;
  if (k && !k.fim) pausar(true);
}
// Se faltar um controle, volta para o início, que espera por ele ou passa para um jogador só
function correr() {
  if (C.semControle() < 0) return largar();
  irMenu();
}
// Na tela de início: sozinho, vai direto para as pistas; em dupla, cada um confirma no seu aparelho
function confirmarHeroi(aparelho) {
  if (!C.dupla.donos) return abrirPistas();
  const j = C.dupla.donos.indexOf(aparelho);
  if (j >= 0 && darPronto(j)) abrirPistas();
}
// Quem confirma a pista sozinho corre com o aparelho que usou
function correrNaPista(aparelho) {
  if (!confirmarPista(aparelho)) return;
  if (!C.dupla.donos) C.sozinho.controle = Number.isInteger(aparelho) ? aparelho : null;
  correr();
}
function voltarDasPistas() {
  fecharPistas();
  mostrarVitrine();
}
let ultimo = performance.now(), desenhadoEm = 0;
const QUADRO_CURTO = 10, DESENHO_NA_PAUSA = 250; // milissegundos
function quadroDoJogo(agora) {
  requestAnimationFrame(quadroDoJogo);
  // Telas de 120 quadros por segundo gastariam o dobro da bateria: 60 já bastam
  if (agora - ultimo < QUADRO_CURTO) return;
  const dt = Math.min(0.05, Math.max(0, (agora - ultimo) / 1000));
  ultimo = agora;
  C.lerControles(corrida.estado === 'menu');
  atualizarAjuda();
  atualizarDupla();
  cuidarDosControles();
  cuidarDaDupla(corrida.estado === 'menu');
  atualizarProntos();
  if (pistasAbertas()) cuidarDasPistas();
  else if (corrida.estado === 'menu') cuidarDaVitrine();
  if (corrida.estado !== 'pausa') for (let r = dt; r > 0; r -= 1 / 60) { passo(Math.min(r, 1 / 60)); C.fimDoQuadro(); }
  // Na pausa nada se mexe: redesenha só de vez em quando, para poupar bateria
  if (corrida.estado !== 'pausa' || agora - desenhadoEm > DESENHO_NA_PAUSA) { desenhar(dt); desenhadoEm = agora; }
  // Na contagem já dá para ouvir o motor e acelerar parado
  const livre = corrida.estado === 'contagem';
  S.somDosMotores(corrida.humanos.map((k) => ({
    vel: k.v, acelera: livre ? C.comando(k.indice).acelera : k.acelerando, livre, foguete: k.foguete > 0,
    ativo: livre || corrida.estado === 'corrida', alto: JOGADORES === 1 ? 1 : 0.7,
  })));
  S.cuidarDoSom();
  cuidarDaTela(!['menu', 'pausa', 'podio'].includes(corrida.estado), C.uso.em);
  S.tocarMusica(...musicaDoMomento());
}

// ---------- Botões ----------
let comToque = localStorage.getItem('toque') === null ? matchMedia('(pointer: coarse)').matches : localStorage.getItem('toque') === '1';
function mostrarToque() {
  // Quem está com controle ou teclado não precisa dos botões na tela
  document.body.classList.toggle('com-toque', comToque && usandoToque() && !C.dupla.donos);
  $('b-toque').setAttribute('aria-pressed', comToque);
}
$('b-toque').onclick = () => { comToque = !comToque; localStorage.setItem('toque', comToque ? '1' : '0'); C.soltarTudo(); mostrarToque(); };
$('b-som').onclick = () => { S.iniciarSom(); $('b-som').setAttribute('aria-pressed', S.alternarSom()); };
const mostrarVoltas = () => { $('b-voltas').textContent = `${VOLTAS} voltas`; };
$('b-voltas').onclick = () => { trocarVoltas(); mostrarVoltas(); };
mostrarVoltas();
$('b-pausa').onclick = () => pausar();
$('b-continuar').onclick = () => pausar();
$('b-jogar').onclick = abrirPistas;
$('b-denovo').onclick = correr; // repete a mesma pista
$('b-pista-ok').onclick = correrNaPista;
$('b-pista-voltar').onclick = voltarDasPistas;
ligarPistas(correrNaPista);
$('b-podio').onclick = verPodio;
$('b-menu').onclick = $('b-menu2').onclick = irMenu;
['', '2'].forEach((fim, j) => {
  $(`ant${fim}`).onclick = () => trocarHeroi(-1, j);
  $(`prox${fim}`).onclick = () => trocarHeroi(1, j);
  $(`pronto${fim}`).onclick = () => {
    if (C.faltaControle(j)) abrirDupla(); // ali dá para ligar o controle ou escolher jogar sozinho
    else if (darPronto(j)) abrirPistas();
  };
});
const alternarAjuda = () => {
  if (ajudaAberta()) return fecharAjuda();
  if (duplaAberta()) return;
  pausar(true);
  abrirAjuda();
};
$('b-ajuda').onclick = C.eventos.ajuda = alternarAjuda;
$('b-ajuda-ok').onclick = fecharAjuda;
const noPodio = () => corrida.estado === 'podio' && podeSairDoPodio();
C.eventos.pausar = (origem, aparelho) => {
  if (ajudaAberta()) fecharAjuda();
  else if (duplaAberta()) { if (origem === 'controle') confirmarDupla(); else fecharDupla(); }
  else if (resultadoAberto()) { if (podeFecharResultado()) verPodio(); }
  else if (pistasAbertas()) { if (origem === 'controle') correrNaPista(aparelho); else voltarDasPistas(); }
  // Fora da corrida, o botão de menu do controle também começa
  else if (origem === 'controle' && corrida.estado === 'menu') confirmarHeroi(aparelho);
  else if (origem === 'controle' && noPodio()) irMenu();
  else pausar();
};
// Em dupla, cada aparelho mexe só no personagem do seu dono
C.eventos.escolher = (lado, aparelho) => {
  if (corrida.estado !== 'menu' || ajudaAberta()) return;
  if (duplaAberta()) return moverAparelho(aparelho, lado);
  if (pistasAbertas()) return trocarPista(lado); // em dupla, qualquer um dos dois escolhe
  const j = C.dupla.donos ? C.dupla.donos.indexOf(aparelho) : 0;
  if (j >= 0) trocarHeroi(lado, j);
};
// Repete a corrida com a mesma pista e os mesmos personagens
C.eventos.repetir = () => { if (noPodio() && !ajudaAberta()) correr(); };
C.eventos.sair = () => {
  if (duplaAberta()) fecharDupla();
  else if (ajudaAberta()) return;
  else if (pistasAbertas()) voltarDasPistas();
  else if (corrida.estado === 'pausa') irMenu();
  else C.eventos.repetir(); // no pódio, o segundo botão é o de repetir
};
C.eventos.confirmar = (origem, aparelho) => {
  // Com a ajuda aberta, o botão A do controle só acende no desenho
  if (ajudaAberta()) { if (origem !== 'controle') fecharAjuda(); return; }
  if (duplaAberta()) confirmarDupla();
  else if (resultadoAberto()) { if (podeFecharResultado()) verPodio(); }
  else if (pistasAbertas()) correrNaPista(aparelho);
  else if (corrida.estado === 'menu') confirmarHeroi(aparelho);
  else if (noPodio()) irMenu(); // depois do pódio, o normal é escolher tudo de novo
  else if (corrida.estado === 'pausa') pausar();
};
// O navegador só libera o som depois de um toque ou de uma tecla, e o controle pode não contar
for (const t of ['pointerup', 'keydown']) { addEventListener(t, S.iniciarSom); addEventListener(t, tocouNaTela); }
// Um clique solta o foco, para o Espaço soltar o poder em vez de apertar o botão de novo
document.addEventListener('click', (e) => e.target.closest('button')?.blur());
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(true); S.esconderSom(document.hidden); });
addEventListener('pageshow', () => S.esconderSom(false));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

C.ligarMouse(tela);
C.ligarToque();
ligarTelaInteira();
ligarAjuda(() => { C.soltarToques(); mostrarToque(); });
ligarDupla((donos) => {
  C.dupla.donos = donos;
  definirJogadores(donos ? 2 : 1);
  document.body.classList.toggle('dupla', !!donos);
  $('b-dupla').setAttribute('aria-pressed', !!donos);
  mostrarToque();
  fecharPistas();
  mostrarVitrine();
});
mostrarToque();
lembrarDupla();
irMenu();
arrumarTela();
requestAnimationFrame(quadroDoJogo);
// Recarrega sozinho quando o jogo muda, mas nunca no meio de uma corrida.
// Só o servidor de casa, que usa uma porta no endereço, avisa das mudanças; na página publicada não há quem avise
let versaoAberta = null;
if (location.port) new EventSource('/novidades').onmessage = (e) => {
  versaoAberta ??= e.data;
  if (e.data === versaoAberta) return;
  corrida.temNovidade = true;
  if (corrida.estado === 'menu') location.reload();
};
// Para testes no console
const { dar, usar, misseis, bumerangues, teias, armadilhas, caixas } = corrida.poderes;
window.jogo = { get estado() { return corrida.estado; }, get karts() { return corrida.karts; }, get vitrine() { return corrida.vitrines[0]; }, passo, desenhar,
  poderes: { dar, usar, misseis, bumerangues, teias, armadilhas, caixas } };
