export const NOMES = { missil: 'Míssil', teia: 'Teia', armadilha: 'Caixa falsa', turbo: 'Turbo', turbo3: 'Turbo triplo', gigante: 'Gigante', turboOuro: 'Turbo dourado', cometa: 'Cometa', foguete: 'Foguete', escudo: 'Escudo', bumerangue: 'Bumerangue' };
// Quanto maior o peso, mais vezes o poder sai
const PESOS = { missil: 20, bumerangue: 20, teia: 20, armadilha: 18, turbo: 20, turbo3: 11, gigante: 7, turboOuro: 4 };
// Estes mudam com o lugar na corrida, do 1º ao 6º: foguete e cometa ajudam quem ficou para trás,
// e o escudo protege principalmente quem está na frente
const PESOS_POR_LUGAR = { foguete: [0, 0, 0, 8, 17, 30], cometa: [0, 0, 0, 4, 9, 16], escudo: [28, 25, 22, 10, 8, 6] };
export function pesoDoPoder(tipo, lugar) {
  return PESOS_POR_LUGAR[tipo]?.[Math.min(lugar, 6) - 1] ?? PESOS[tipo];
}
// Os poderes que dá para lançar para os dois lados, e para onde cada um vai normalmente
export const SENTIDO_NORMAL = { missil: 1, bumerangue: 1, teia: -1, armadilha: -1 };

export const TIPOS = Object.keys(NOMES);

const svg = (desenho) => `<svg viewBox="0 0 48 48" aria-hidden="true">${desenho}</svg>`;
const pilha = (cor) => `<path fill="#f7f3f6" d="M19 7h10v5H19z"/><rect x="14" y="11" width="20" height="30" rx="5" fill="${cor}"/><path fill="#fff3a8" d="M25 14l-7 12h6l-2 10 8-13h-6z"/><path d="M18 16v4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
const pilhas = (usos) => svg(Array.from({ length: usos }, (_, i) =>
  `<g transform="translate(${16 * i - 8} 8) scale(.67)">${pilha('#2ab598')}</g>`).join(''));
const anelOuro = '<circle cx="24" cy="24" r="21" fill="none" stroke="#99704d" stroke-width="3"/><circle class="carga-ouro" cx="24" cy="24" r="21" pathLength="1" transform="rotate(-90 24 24)" fill="none" stroke="#ffdb54" stroke-width="3" stroke-dasharray="1" />';

export const ICONES = {
  missil: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#ffad55" d="M8 31q-5 4-4 13 9 0 13-6z"/><path fill="#9ef7dc" d="M17 19q-9-1-11 11l10-2m13 3q0 11-12 12l3-11"/><path fill="#fff7e9" d="M12 31Q20 8 41 7q1 20-22 29z"/><path fill="#6de6c4" d="M28 11q7-4 13-4 0 7-4 14z"/><circle cx="27" cy="22" r="4.4" fill="#6346a6"/><circle cx="26" cy="21" r="1.4" fill="#fff"/></svg>',
  teia: svg('<path d="M24 24 24 4M24 24 40 10M24 24 45 26M24 24 36 41M24 24 21 45M24 24 6 37M24 24 4 20M24 24 10 7M24 8Q31 14 37 13Q37 20 41 26Q35 28 34 37Q27 35 22 40Q18 34 10 34Q13 26 8 21Q14 17 13 10Q18 13 24 8ZM24 16Q28 20 31 18Q31 22 33 25Q29 27 29 31Q26 29 23 32Q21 29 17 29Q19 26 16 22Q20 21 19 17Q22 19 24 16Z" fill="none" stroke="#fffdf7" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  armadilha: svg('<path d="m24 4 18 10v20L24 44 6 34V14z" fill="#9b54ea" stroke="#eed4ff" stroke-width="2"/><path d="M6 14l18 10 18-10M24 24v20" fill="none" stroke="#efcfff" stroke-opacity=".5"/><path d="m24 36-4-9-9-2 7-5-1-9 7 5 7-5-1 9 7 5-9 2z" fill="#ffde51"/><path d="m19 21 3 2m7-2-3 2m-6 2q4 5 8 0" fill="none" stroke="#532c54" stroke-width="1.7" stroke-linecap="round"/>'),
  turbo: svg(pilha('#2ab598')),
  gigante: svg('<path d="M18 35q0 5-5 8m16-10q3 5-1 11" fill="none" stroke="#fff2dc" stroke-width="1.8" stroke-linecap="round"/><path d="m15 37 4-6 4 6z" fill="#f98d81"/><ellipse cx="18" cy="25" rx="9" ry="11" fill="#f98d81"/><path d="m24 37 5-8 6 8z" fill="#6fe5e9"/><ellipse cx="29" cy="18" rx="13" ry="16" fill="#6fe5e9"/><path d="M21 17q0-7 6-10m7 2 3 3" fill="none" stroke="#e8ffff" stroke-width="2.4" stroke-linecap="round"/>'),
  cometa: svg('<path d="M34 7Q18 7 4 24q12-5 20-4Q13 25 5 41q13-7 21-15-3 7-2 13 17-14 18-24z" fill="#ff78b9"/><path d="M36 10Q21 13 11 28l17-7-9 14q15-8 21-19z" fill="#ffcc59"/><path d="M39 11Q27 12 21 24l14-4z" fill="#71ece6"/><circle cx="37" cy="13" r="8" fill="#d1fcff"/><circle cx="39" cy="11" r="3" fill="#fff"/>'),
  foguete: svg('<path d="M18 36q-1 6 6 11 7-5 6-11z" fill="#ff7a2b"/><path d="M21 36q0 3 3 6 3-3 3-6z" fill="#ffe36a"/><path d="M15 24 6 36l9-1zm18 0 9 12-9-1z" fill="#ff4d5e"/><path d="M14 36V20Q15 8 24 1q9 7 10 19v16z" fill="#fffaf0"/><path d="M16 13Q18 6 24 1q6 5 8 12z" fill="#ff4d5e"/><circle cx="24" cy="22" r="6" fill="#4cc3ff" stroke="#ffd23f" stroke-width="2.4"/>'),
  escudo: svg('<path d="M24 3 42 9v14q0 15-18 22Q6 38 6 23V9z" fill="#fffaf0"/><path d="M24 7 38 12v11q0 12-14 18z" fill="#2f9fe8"/><path d="M24 7 10 12v11q0 12 14 18z" fill="#63cbff"/><path d="m24 14 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3-4.6-4.4 6.3-.8z" fill="#ffde51"/>'),
  bumerangue: svg('<path d="M24 6q5 0 8 6l13 23q2 6-4 7-3 0-5-3L24 21 12 39q-2 3-5 3-6-1-4-7l13-23q3-6 8-6z" fill="#ff9d3c"/><path d="m38 23 7 12q2 6-4 7-3 0-5-3l-6-9zM10 23 3 35q-2 6 4 7 3 0 5-3l6-9z" fill="#fffaf0"/><path d="M19 13q5-6 10 0" fill="none" stroke="#ffe0a8" stroke-width="2.5" stroke-linecap="round"/>'),
  turboOuro: svg(anelOuro + pilha('#d79b24')),
};

export function mostrarIcone(el, tipo, usos = 3, carga = 1, botao = false) {
  const desenho = tipo === 'turbo3' ? tipo + usos : tipo;
  if (el.dataset.tipo !== desenho) {
    el.dataset.tipo = desenho;
    el.innerHTML = tipo === 'turbo3' ? pilhas(usos) : ICONES[tipo] ?? '';
    const nome = tipo === 'turbo3' ? `Turbo triplo, ${usos} ${usos === 1 ? 'uso' : 'usos'}` : NOMES[tipo];
    el.setAttribute('aria-label', botao ? (nome ? `Usar ${nome}` : 'Usar poder') : (nome ?? 'Sem poder'));
  }
  if (tipo === 'turboOuro') el.querySelector('.carga-ouro').setAttribute('stroke-dashoffset', 1 - carga);
}
