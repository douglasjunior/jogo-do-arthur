// Dirigir virando o aparelho, como um volante. Lê para onde fica o "para cima" e vê quanto a tela está torta.
// Vale a inclinação em relação ao chão, então tanto faz segurar o aparelho em pé ou quase deitado.
import { daApple } from './util.js';

const RETO = 3, TUDO = 24; // graus: até RETO o kart vai reto, em TUDO ele vira o máximo
const ESPERAS = 30; // esperas de 50 ms até desistir. Conta as esperas, e não o relógio, porque montar a pista pode atrasar a leitura
const RAD = Math.PI / 180;
let valendo = false, ligado = false, leu = false, temGiro = false, lado = 0;
const media = [0, 0, 0];

// (x, y, z) aponta para cima, nos eixos do aparelho: x para a direita e y para o topo dele quando está em pé
function medir(x, y, z) {
  const a = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD, tamanho = Math.hypot(x, y, z);
  if (!tamanho) return;
  const graus = -Math.asin(Math.max(-1, Math.min(1, (x * Math.cos(a) - y * Math.sin(a)) / tamanho))) / RAD;
  lado = Math.sign(graus) * Math.min(1, Math.max(0, Math.abs(graus) - RETO) / (TUDO - RETO));
  leu = true;
}
function girou({ beta, gamma }) {
  if (beta == null || gamma == null) return;
  temGiro = true;
  const b = beta * RAD, g = gamma * RAD;
  medir(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g));
}
// Aparelho simples, sem giroscópio, só tem o acelerômetro. Ele treme mais, por isso a média
function acelerou({ accelerationIncludingGravity: f }) {
  if (temGiro || f?.x == null) return;
  const sinal = daApple ? -1 : 1; // a Apple conta ao contrário
  [f.x, f.y, f.z].forEach((v, i) => { media[i] += (v * sinal - media[i]) * 0.25; });
  medir(...media);
}

// Precisa vir de um toque: o iPad e o iPhone perguntam à pessoa se pode. Devolve '' ou o motivo de não dar
export async function ligarSensor() {
  if (ligado) return '';
  if (!isSecureContext) return 'endereco'; // o navegador só mostra o sensor em endereço seguro
  let resposta = 'granted';
  try { resposta = await window.DeviceOrientationEvent?.requestPermission?.() ?? resposta; } catch { resposta = 'denied'; }
  // Quem decide é a leitura chegar ou não: a resposta só serve para explicar o motivo
  addEventListener('deviceorientation', girou);
  addEventListener('devicemotion', acelerou);
  for (let i = 0; !leu && i < ESPERAS; i++) await new Promise((r) => setTimeout(r, 50));
  ligado = leu;
  if (ligado) return '';
  removeEventListener('deviceorientation', girou);
  removeEventListener('devicemotion', acelerou);
  return resposta === 'granted' ? 'sem' : 'negado';
}
export const usarInclinacao = (sim) => { valendo = sim; };
export const ladoDaInclinacao = () => (valendo && ligado ? lado : 0);
