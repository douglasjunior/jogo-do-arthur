// O botão de cima que troca o jeito de jogar no toque: com as setas na tela ou virando o aparelho como um volante.
// No computador não há o que virar, e ele só mostra ou esconde os botões da tela.
import * as C from '../controles.js';
import { $, daApple } from '../util.js';
import { ligarSensor, usarInclinacao } from '../inclinacao.js';
import { usandoToque } from './ajuda.js';
import { mostrarDica } from './telaInteira.js';

const daParaVirar = daApple || matchMedia('(pointer: coarse)').matches, emPe = matchMedia('(orientation: portrait)');
const ICONES = {
  toque: '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="cheio" d="M12 5.500a2.500 2.500 0 0 1 5 0V14l7 1.600q3 .8 2.600 3.900L25.500 26q-.5 3-3.500 3h-6q-2.400 0-3.800-2L6.500 19.500q-1.200-2 .6-3.200 1.700-1 3.200.6L12 18.500z"/><path class="riscado" d="M5 5l22 22"/></svg>',
  inclina: '<svg viewBox="2 2 36 28" aria-hidden="true"><g transform="rotate(-18 20 17)"><rect x="8" y="10" width="24" height="14" rx="3"/><path d="M28 16v2"/></g><path d="M4 13q0-6 5-9m0 0-5 .5M9 4l.5 5M36 19q0 6-5 9m0 0 5-.5m-5 .5-.5-5"/></svg>',
};
// No Android ninguém pergunta: com o sensor bloqueado, como o Brave já vem, só a pessoa libera, nas configurações.
// E o navegador nem sempre conta que bloqueou, então o aviso é o mesmo para quando a leitura não chega
const LIBERAR = `${navigator.brave ? 'O Brave bloqueia o sensor de virar. Para liberar, abra o menu do Brave' : 'O navegador não deixou usar o sensor. Para liberar, abra o menu ⋮ do navegador'} e vá em Configurações → Configurações do site → Sensores de movimento. Permita, volte ao jogo e toque na mãozinha de novo.`;
const MOTIVOS = {
  endereco: 'Para dirigir virando o aparelho, abra o jogo pelo endereço da internet, que começa com https.',
  negado: daApple ? 'O aparelho não deixou usar o sensor. Feche o jogo, abra de novo e toque em Permitir.' : LIBERAR,
  sem: daApple ? 'Este aparelho não tem o sensor de virar. Use os botões da tela.' : LIBERAR,
};

const guardado = localStorage.getItem('toque');
let modo = daParaVirar ? (guardado === 'inclina' ? 'inclina' : 'toque') : guardado === '1' ? 'toque' : 'nada';
let pausar = () => {}, pedindo = false, travada = false;
const inclinando = () => modo === 'inclina' && usandoToque() && !C.dupla.donos;

// No Android em tela inteira dá para prender a tela deitada. Nos outros, quem segura a corrida é o aviso de virar
function prenderDeitada() {
  if (inclinando()) screen.orientation?.lock?.('landscape').then(() => { travada = true; if (!inclinando()) prenderDeitada(); }, () => {});
  else if (travada) { travada = false; screen.orientation.unlock(); }
}
function conferirPosicao() {
  const virar = inclinando() && emPe.matches;
  $('virar').hidden = !virar;
  if (virar) pausar();
}
// Quem está com controle ou teclado não precisa dos botões na tela
export function mostrarToque() {
  document.body.classList.toggle('com-toque', modo !== 'nada' && usandoToque() && !C.dupla.donos);
  document.body.classList.toggle('inclina', inclinando());
  usarInclinacao(inclinando());
  const b = $('b-toque');
  b.innerHTML = ICONES[modo] ?? ICONES.toque;
  b.setAttribute('aria-pressed', modo !== 'nada');
  b.setAttribute('aria-label', modo === 'inclina' ? 'Dirigir virando o aparelho' : 'Dirigir com os botões da tela');
  prenderDeitada();
  conferirPosicao();
}
function trocar(novo) {
  modo = novo;
  localStorage.setItem('toque', { nada: '0', toque: '1' }[modo] ?? modo);
  C.soltarTudo();
  mostrarToque();
}
async function pedirSensor() {
  if (pedindo || !inclinando()) return;
  pedindo = true;
  const motivo = await ligarSensor();
  pedindo = false;
  if (!motivo || modo !== 'inclina') return;
  trocar('toque');
  mostrarDica(MOTIVOS[motivo], 30);
}

export function ligarBotaoDoToque(aoFicarEmPe) {
  pausar = aoFicarEmPe;
  $('b-toque').onclick = () => {
    if (!daParaVirar) return trocar(modo === 'nada' ? 'toque' : 'nada');
    trocar(modo === 'toque' ? 'inclina' : 'toque');
    if (modo === 'inclina') mostrarDica('Segure o aparelho como um volante e vire para os lados.');
  };
  $('b-virar').onclick = () => trocar('toque');
  // Quem já tinha escolhido virar o aparelho dá a permissão no primeiro toque depois de abrir o jogo
  document.addEventListener('click', pedirSensor);
  emPe.addEventListener('change', conferirPosicao);
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, prenderDeitada);
}
