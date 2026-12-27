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
// E o navegador nem sempre conta que bloqueou, então a explicação é a mesma para quando a leitura não chega
const LIBERAR = {
  titulo: navigator.brave ? 'O Brave bloqueou o sensor de virar' : 'O navegador bloqueou o sensor de virar',
  passos: [`Abra o menu ${navigator.brave ? 'do Brave' : '⋮ do navegador'} e toque em Configurações`, 'Toque em Configurações do site', 'Toque em Sensores de movimento e permita', 'Volte ao jogo e toque em Tentar de novo'],
};
const MOTIVOS = {
  endereco: { titulo: 'Aqui não dá para virar o aparelho', passos: ['Abra o jogo pelo endereço da internet, que começa com https'], semVolta: true },
  negado: daApple ? { titulo: 'O aparelho não deixou usar o sensor', passos: ['Toque em Tentar de novo e depois em Permitir', 'Se ele não perguntar, feche o navegador e abra o jogo outra vez'] } : LIBERAR,
  sem: daApple ? { titulo: 'Este aparelho não tem o sensor de virar', passos: [], semVolta: true } : LIBERAR,
};

const guardado = localStorage.getItem('toque');
let modo = daParaVirar ? (guardado === 'inclina' ? 'inclina' : 'toque') : guardado === '1' ? 'toque' : 'nada';
let pausar = () => {}, pedindo = false, falha = '', travada = false;
const inclinando = () => modo === 'inclina' && usandoToque() && !C.dupla.donos;

// No Android em tela inteira dá para prender a tela deitada. Nos outros, quem segura a corrida é o aviso de virar
function prenderDeitada() {
  if (inclinando()) screen.orientation?.lock?.('landscape').then(() => { travada = true; if (!inclinando()) prenderDeitada(); }, () => {});
  else if (travada) { travada = false; screen.orientation.unlock(); }
}
// As telas que cobrem o jogo: a do sensor que não funcionou e a de virar o aparelho
function conferirTelas() {
  const semSensor = inclinando() && !!falha, virar = inclinando() && !falha && emPe.matches;
  $('sem-sensor').hidden = !semSensor;
  $('virar').hidden = !virar;
  if (semSensor || virar) pausar();
}
function explicarFalha() {
  const { titulo, passos, semVolta } = MOTIVOS[falha];
  $('sem-sensor').querySelector('h2').textContent = titulo;
  $('sem-sensor').querySelector('ol').replaceChildren(...passos.map((p) => Object.assign(document.createElement('li'), { textContent: p })));
  $('sem-sensor').classList.toggle('um-so', passos.length < 2);
  $('b-tentar').hidden = !!semVolta;
  $('dica-tela').hidden = true;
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
  conferirTelas();
}
function trocar(novo) {
  modo = novo;
  falha = '';
  localStorage.setItem('toque', { nada: '0', toque: '1' }[modo] ?? modo);
  C.soltarTudo();
  mostrarToque();
}
async function tentarSensor() {
  if (pedindo) return;
  pedindo = true;
  const motivo = await ligarSensor();
  pedindo = false;
  falha = inclinando() ? motivo : '';
  if (falha) explicarFalha();
  conferirTelas();
}
const pedirSensor = () => { if (!falha && inclinando()) tentarSensor(); };

export function ligarBotaoDoToque(aoFicarEmPe) {
  pausar = aoFicarEmPe;
  $('b-toque').onclick = () => {
    if (!daParaVirar) return trocar(modo === 'nada' ? 'toque' : 'nada');
    trocar(modo === 'toque' ? 'inclina' : 'toque');
    if (modo === 'inclina') mostrarDica('Segure o aparelho como um volante e vire para os lados.');
  };
  $('b-virar').onclick = $('b-setas').onclick = () => trocar('toque');
  // Tenta na hora, para não perder a corrida. Se não der, recarrega: a permissão nova pode só valer na página aberta de novo
  $('b-tentar').onclick = async ({ currentTarget: b }) => {
    b.disabled = true;
    await tentarSensor();
    if (falha) location.reload();
    else b.disabled = false;
  };
  // Quem já tinha escolhido virar o aparelho dá a permissão no primeiro toque depois de abrir o jogo
  document.addEventListener('click', pedirSensor);
  emPe.addEventListener('change', conferirTelas);
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, prenderDeitada);
  // Só a Apple exige um toque para pedir o sensor. Nos outros, ele já liga ao abrir
  if (!daApple && !document.hidden) pedirSensor();
}
