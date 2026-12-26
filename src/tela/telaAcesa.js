// Não deixa a tela apagar durante o jogo. Com controle ninguém toca na tela, e o aparelho acha que está parado.
// O pedido oficial (wakeLock) só existe em endereço seguro. Pela rede de casa, o jeito é tocar um vídeo vazio:
// o iPad só segura a tela se o vídeo tiver som, sem "muted" e sem "loop". Por isso ele tem silêncio gravado e volta sozinho.
import { VIDEO_VAZIO } from './videoVazio.js';

const DESCANSO = 15 * 60000; // parado no menu, na pausa ou no pódio por este tempo, a tela pode apagar
const TENTAR_DE_NOVO = 2000, VOLTAR_EM = 18; // milissegundos; segundos do vídeo
let trava = null, video = null, tentouEm = -TENTAR_DE_NOVO, usoEm = 0;

function criarVideo() {
  video = document.createElement('video');
  video.setAttribute('playsinline', '');
  video.title = 'Turbo nas Nuvens';
  video.src = VIDEO_VAZIO;
  video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none';
  video.addEventListener('timeupdate', () => { if (video.currentTime > VOLTAR_EM) video.currentTime = 0; });
  document.body.append(video);
}
async function acender() {
  tentouEm = performance.now();
  try {
    if (navigator.wakeLock) {
      trava = await navigator.wakeLock.request('screen');
      trava.addEventListener('release', () => { trava = null; });
    } else {
      if (!video) criarVideo();
      await video.play();
    }
  } catch { /* o navegador só deixa depois de um toque: tenta de novo no próximo */ }
}
const acesa = () => !!trava || (!!video && !video.paused);
function apagar() {
  trava?.release();
  video?.pause();
}

// Chamado a cada toque ou tecla, quando o navegador deixa começar um vídeo
export function tocouNaTela() {
  usoEm = performance.now();
  if (!acesa()) acender();
}
// Chamado a cada quadro. "correndo" vale da largada até a chegada; "controleEm", a última vez que mexeram num controle
export function cuidarDaTela(correndo, controleEm) {
  const agora = performance.now();
  if (correndo) usoEm = agora; // o descanso só começa a contar depois da chegada
  const precisa = correndo || agora - Math.max(usoEm, controleEm) < DESCANSO;
  if (!precisa) { if (acesa()) apagar(); }
  else if (!acesa() && !document.hidden && agora - tentouEm > TENTAR_DE_NOVO) acender();
}
