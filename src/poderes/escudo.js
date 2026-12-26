import * as THREE from 'three';
import { sons } from '../som/som.js';
import { corDaBandeira } from '../kart/bandeira.js';
import { escalaGigante } from './transformacoes.js';

export const DURACAO_ESCUDO = 10;
const geoBolha = new THREE.SphereGeometry(1, 28, 18);

// Bolha da cor da bandeira, transparente no meio e brilhante na borda
const criarMaterial = (cor) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { cor: { value: new THREE.Color(cor) }, forca: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 cor; uniform float forca; varying vec3 vN; varying vec3 vV;
    void main() { float borda = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(mix(cor, vec3(1.0), borda * 0.4), (0.13 + borda * 0.82) * forca);
    #include <colorspace_fragment>
    }`,
});

// O escudo segura um golpe, qualquer que seja, e estoura
export function criarSistemaEscudos(ctx) {
  const bolhas = new Map(), ponto = new THREE.Vector3();

  function ligar(k, tempo) {
    k.escudo = DURACAO_ESCUDO;
    k.inicioEscudo = tempo;
    if (k.humano) sons.escudo();
  }
  function apagar(k) {
    const bolha = bolhas.get(k);
    if (!bolha) return;
    ctx.grupo.remove(bolha);
    bolha.material.dispose();
    bolhas.delete(k);
  }
  // Devolve true se o escudo segurou o golpe
  function bloquear(k, tempo) {
    if (!(k.escudo > 0)) return false;
    k.escudo = 0;
    k.protegidoAte = tempo + 1.2; // dá tempo de sair de perto
    ctx.posicao(k.s, k.d, 1.6, ponto);
    ctx.soltar(ponto, corDaBandeira(k.heroi), 18, 17);
    ctx.soltar(ponto, 0xffffff, 8, 12);
    if (k.humano) sons.escudoQuebrou();
    return true;
  }
  function atualizar(k, tempo) {
    if (k.fim) k.escudo = 0;
    if (!(k.escudo > 0)) return apagar(k);
    if (!bolhas.has(k)) {
      const nova = new THREE.Mesh(geoBolha, criarMaterial(corDaBandeira(k.heroi)));
      bolhas.set(k, nova);
      ctx.grupo.add(nova);
    }
    const bolha = bolhas.get(k), nasce = Math.min(1, (tempo - k.inicioEscudo) / 0.3);
    const tamanho = escalaGigante(k) * nasce * (1 + 0.35 * Math.sin(Math.PI * nasce)) * (1 + 0.025 * Math.sin(tempo * 7));
    bolha.visible = !(k.foguete > 0);
    ctx.posicao(k.s, k.d, 1.5 * escalaGigante(k) + k.h, bolha.position);
    bolha.scale.set(2.9 * tamanho, 2.6 * tamanho, 2.9 * tamanho);
    // Pisca quando está acabando
    bolha.material.uniforms.forca.value = k.escudo < 2 ? 0.55 + 0.45 * Math.cos(k.escudo * 16) : 1;
  }
  function limpar(karts) {
    for (const k of [...bolhas.keys()]) apagar(k);
    for (const k of karts) k.escudo = 0;
  }
  return { ligar, bloquear, atualizar, limpar };
}
