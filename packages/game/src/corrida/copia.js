import { corrida } from './estado.js';
import { PULO, PULAO } from '../poderes/transformacoes.js';

// Os tipos também definem o formato dos bytes. Instantes usam o relógio correspondente.
export const CAMPOS_CORRIDA = {
  estado: 'estado', antes: 'estado', contagem: 'float', relogio: 'relogio',
  verdeEm: 'instanteCorrida', chegaram: 'chegada', esperaPodio: 'float', classificacao: 'classificacao',
};

export const CAMPOS_KART = {
  id: 'kart', s: 'float', d: 'float', a: 'float', giro: 'float', v: 'float', h: 'float',
  turbo: 'float', tonto: 'float', lugar: 'lugar', fim: 'chegada', tempo: 'float', volta: 'volta',
  fase: 'float', habilidade: 'float', distraido: 'float', proximoErro: 'float', ladoDoErro: 'sinal?',
  poder: 'poder', sorteio: 'instantePoder', usarEm: 'prazoUso', usos: 'usos', ouroAte: 'instantePoder',
  grudado: 'float', cambalhota: 'float', protegidoAte: 'instantePoder', salto: 'salto', alturaDaCambalhota: 'float?',
  gigante: 'float', inicioGigante: 'float?', amassado: 'float', donoAmassado: 'id?', desamassa: 'float',
  cometa: 'float', foguete: 'float', inicioFoguete: 'instantePoder?', escudo: 'float', inicioEscudo: 'instantePoder?',
  festa: 'float', empurrao: 'float', batidas: 'batidas', largouBem: 'booleano?',
};

const SALTOS = [undefined, PULO, PULAO];

function selecionar(objeto, campos) {
  const dados = {};
  for (const campo of Object.keys(campos)) if (campo in objeto) dados[campo] = objeto[campo];
  return dados;
}

export function tirarCopia() {
  const dados = selecionar(corrida, CAMPOS_CORRIDA);
  dados.classificacao = corrida.karts.length ? corrida.classificacao?.map((k) => k.id) ?? null : null;
  const karts = corrida.karts.map((k) => ({
    ...selecionar(k, CAMPOS_KART),
    salto: k.salto ? SALTOS.indexOf(k.salto) : 0,
    batidas: [...k.batidas].map(([outro, quando]) => [outro.id, quando]),
  }));
  return { corrida: dados, karts, poderes: corrida.poderes.copiar() };
}

export function porCopia(copia) {
  const karts = new Map(corrida.karts.map((k) => [k.id, k]));
  if (copia.karts.length !== karts.size || copia.karts.some((k) => !karts.has(k.id)))
    throw new RangeError('A cópia precisa dos mesmos karts da corrida.');

  Object.assign(corrida, selecionar(copia.corrida, CAMPOS_CORRIDA));
  corrida.classificacao = copia.corrida.classificacao?.map((id) => karts.get(id)) ?? null;
  for (const dados of copia.karts) {
    const k = karts.get(dados.id);
    for (const campo of Object.keys(CAMPOS_KART)) {
      if (campo === 'batidas' || campo === 'salto') continue;
      if (campo in dados) k[campo] = dados[campo];
      else delete k[campo];
    }
    if (dados.salto) k.salto = SALTOS[dados.salto];
    else delete k.salto;
    k.batidas.clear();
    for (const [id, quando] of dados.batidas) k.batidas.set(karts.get(id), quando);
  }
  corrida.poderes.repor(copia.poderes);
  const emMovimento = corrida.estado === 'corrida' || corrida.estado === 'fim' || corrida.estado === 'pausa';
  corrida.efeitos.repor(corrida.poderes, emMovimento);
  corrida.efeitos.mostrarToque(corrida.locais[0], corrida.estado === 'corrida');
}
