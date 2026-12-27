import { CAMPOS_CORRIDA, CAMPOS_KART } from '../corrida/copia.js';
import { TIPOS } from '../poderes/tipos.js';

export const VERSAO = 2;
const ESTADOS = ['menu', 'contagem', 'corrida', 'pausa', 'fim', 'podio'];
const PODERES = ['', ...TIPOS];
const BARREIRA = {
  n: 'curto', dono: 'id', s: 'float', d: 'float', h: 'float', noAr: 'float',
  nasceu: 'instantePoder', vs: 'float?', vd: 'float?', desvios: 'desvios',
};
const ITENS = {
  caixas: { s: 'float', d: 'float', some: 'instantePoder' },
  armadilhas: BARREIRA,
  teias: BARREIRA,
  misseis: { n: 'curto', dono: 'id', alvo: 'alvo', rumo: 'sinal', s: 'float', d: 'float', vida: 'float', defesa: 'booleano?' },
  bumerangues: { n: 'curto', dono: 'id', a: 'float', s: 'float', d: 'float', nasceu: 'instantePoder', quiques: 'quiques' },
};

const LIMITES = {
  kart: [0, 5], id: [0, 5], chegada: [0, 6], lugar: [1, 6], volta: [1, 9],
  usos: [0, 3], salto: [0, 2], quiques: [0, 10],
};
// Um valor finito reservado representa os dois prazos sem limite.
const SEM_PRAZO = Math.fround(3.4028234663852886e38);
const CAMPOS_PODERES = { tempo: 'relogio', numero: 'curto', ultimoMissilContraPessoa: 'ultimoMissil' };

function escritor() {
  let bytes = new Uint8Array(1200), vista = new DataView(bytes.buffer), pos = 0;
  function reservar(n) {
    if (pos + n > bytes.length) {
      const maior = new Uint8Array(bytes.length * 2);
      maior.set(bytes);
      bytes = maior;
      vista = new DataView(bytes.buffer);
    }
    const inicio = pos;
    pos += n;
    return inicio;
  }
  function inteiro(v, maximo) {
    if (!Number.isInteger(v) || v < 0 || v > maximo) throw new RangeError('Inteiro fora do tamanho da mensagem.');
    return v;
  }
  return {
    byte(v) {
      const inicio = reservar(1);
      vista.setUint8(inicio, inteiro(v, 255));
    },
    curto(v) {
      const inicio = reservar(2);
      vista.setUint16(inicio, inteiro(v, 65535), true);
    },
    float(v) {
      const inicio = reservar(4);
      vista.setFloat32(inicio, v, true);
    },
    resultado: () => bytes.slice(0, pos),
  };
}

function leitor(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  function avancar(n) {
    const inicio = pos;
    pos += n;
    return inicio;
  }
  return {
    byte: () => vista.getUint8(avancar(1)),
    curto: () => vista.getUint16(avancar(2), true),
    float: () => vista.getFloat32(avancar(4), true),
    acabou: () => pos === vista.byteLength,
  };
}

// Duas partes em float32 mantêm a fração do relógio. Os instantes próximos usam diferenças pequenas.
function escreverRelogio(io, tempo) {
  const maior = Math.fround(tempo);
  io.float(maior);
  io.float(tempo - maior);
}

function relativo(valor, base, semPrazo) {
  if (semPrazo !== undefined && valor === semPrazo) return SEM_PRAZO;
  if (valor === 0) return -0;
  return valor === undefined ? NaN : valor - base || 0;
}

function absoluto(valor, base, semPrazo) {
  if (valor === SEM_PRAZO && semPrazo !== undefined) return semPrazo;
  if (Object.is(valor, -0)) return 0;
  return valor === undefined ? undefined : base + valor;
}

function escreverCampos(io, campos, dados, base) {
  for (const [campo, formato] of Object.entries(campos)) {
    const tipo = formato.replace(/\?$/, ''), v = dados[campo];
    if (Object.hasOwn(LIMITES, tipo)) {
      io.byte(v ?? 255);
      continue;
    }
    switch (tipo) {
      case 'estado': io.byte(ESTADOS.indexOf(v)); break;
      case 'poder': io.byte(PODERES.indexOf(v)); break;
      case 'curto': io.curto(v); break;
      case 'alvo':
      case 'sinal': io.byte(v === undefined ? 255 : v + 1); break;
      case 'booleano': io.byte(v === undefined ? 255 : Number(v)); break;
      case 'float': io.float(v ?? NaN); break;
      case 'relogio': escreverRelogio(io, v); break;
      case 'instanteCorrida': io.float(relativo(v, base.corrida)); break;
      case 'instantePoder': io.float(relativo(v, base.poderes)); break;
      case 'prazoUso': io.float(relativo(v, base.poderes, Infinity)); break;
      case 'ultimoMissil': io.float(relativo(v, base.poderes, -Infinity)); break;
      case 'classificacao':
        io.byte(v?.length ?? 255);
        for (const id of v ?? []) io.byte(id);
        break;
      case 'batidas':
        io.byte(v.length);
        for (const [id, tempo] of v) {
          io.byte(id);
          io.float(relativo(tempo, base.corrida));
        }
        break;
      case 'desvios': {
        let calculados = 0, desviou = 0;
        for (const [id, desvio] of Object.entries(v)) {
          calculados |= 1 << id;
          if (desvio) desviou |= 1 << id;
        }
        io.byte(calculados);
        io.byte(desviou);
        break;
      }
    }
  }
}

function indice(lista, id) {
  if (id >= lista.length) throw new RangeError('Índice fora da mensagem.');
  return lista[id];
}

function exigir(condicao) {
  if (!condicao) throw new RangeError('Valor fora do formato da mensagem.');
}

function lerNumero(io, opcional = false) {
  const v = io.float();
  if (opcional && Number.isNaN(v)) return undefined;
  exigir(Number.isFinite(v));
  return v;
}

function lerCampo(io, tipo, base, opcional) {
  if (Object.hasOwn(LIMITES, tipo)) {
    const n = io.byte(), [minimo, maximo] = LIMITES[tipo];
    if (opcional && n === 255) return undefined;
    exigir(n >= minimo && n <= maximo);
    if (tipo === 'id') base.referencias.add(n);
    return n;
  }
  switch (tipo) {
    case 'estado': return indice(ESTADOS, io.byte());
    case 'poder': return indice(PODERES, io.byte());
    case 'alvo': {
      const n = io.byte() - 1;
      exigir(n <= LIMITES.id[1]);
      if (n !== -1) base.referencias.add(n);
      return n;
    }
    case 'sinal': {
      const n = io.byte();
      if (opcional && n === 255) return undefined;
      exigir(n === 0 || n === 2);
      return n - 1;
    }
    case 'booleano': {
      const n = io.byte();
      if (opcional && n === 255) return undefined;
      exigir(n === 0 || n === 1);
      return n === 1;
    }
    case 'curto': return io.curto();
    case 'float': return lerNumero(io, opcional);
    case 'relogio': return lerNumero(io) + lerNumero(io);
    case 'instanteCorrida': return absoluto(lerNumero(io, opcional), base.corrida);
    case 'instantePoder': return absoluto(lerNumero(io, opcional), base.poderes);
    case 'prazoUso': return absoluto(lerNumero(io), base.poderes, Infinity);
    case 'ultimoMissil': return absoluto(lerNumero(io), base.poderes, -Infinity);
    case 'classificacao': {
      const n = io.byte();
      if (n === 255) return null;
      exigir(n <= 6);
      const ids = Array.from({ length: n }, () => lerCampo(io, 'id', base));
      exigir(new Set(ids).size === n);
      return ids;
    }
    case 'batidas': {
      const n = io.byte();
      exigir(n <= 6);
      const pares = Array.from({ length: n }, () => [lerCampo(io, 'id', base), absoluto(lerNumero(io), base.corrida)]);
      exigir(new Set(pares.map(([id]) => id)).size === n);
      return pares;
    }
    case 'desvios': {
      const calculados = io.byte(), desviou = io.byte(), desvios = {};
      exigir(calculados < 64 && (desviou & ~calculados) === 0);
      for (let id = 0; id < 6; id++) {
        if (!(calculados & (1 << id))) continue;
        base.referencias.add(id);
        desvios[id] = !!(desviou & (1 << id));
      }
      return desvios;
    }
  }
}

function lerCampos(io, campos, base, relogio) {
  const dados = {};
  for (const [campo, formato] of Object.entries(campos)) {
    const opcional = formato.endsWith('?'), tipo = opcional ? formato.slice(0, -1) : formato;
    const v = lerCampo(io, tipo, base, opcional);
    if (v !== undefined) dados[campo] = v;
    if (tipo === 'relogio') base[relogio] = v;
  }
  return dados;
}

function conferirKart(k) {
  exigir(!(k.cambalhota > 0) || (k.salto !== 0 && k.alturaDaCambalhota !== undefined));
  exigir(!(k.distraido > 0) || k.ladoDoErro !== undefined);
  exigir(!(k.escudo > 0) || k.inicioEscudo !== undefined);
  exigir(!(k.foguete > 0) || k.inicioFoguete !== undefined);
  exigir(!(k.amassado > 0) || k.donoAmassado !== undefined);
}

export function escreverEstado(copia) {
  const io = escritor(), base = { corrida: copia.corrida.relogio, poderes: copia.poderes.tempo };
  io.byte(VERSAO);
  escreverCampos(io, CAMPOS_CORRIDA, copia.corrida, base);
  escreverCampos(io, CAMPOS_PODERES, copia.poderes, base);
  io.byte(copia.karts.length);
  for (const k of copia.karts) escreverCampos(io, CAMPOS_KART, k, base);
  for (const [nome, campos] of Object.entries(ITENS)) {
    const lista = copia.poderes[nome];
    io.curto(lista.length);
    for (const item of lista) escreverCampos(io, campos, item, base);
  }
  return io.resultado();
}

export function lerEstado(bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes[0] !== VERSAO) return null;
  const io = leitor(bytes), base = { referencias: new Set() };
  io.byte();
  try {
    const corrida = lerCampos(io, CAMPOS_CORRIDA, base, 'corrida');
    const poderes = lerCampos(io, CAMPOS_PODERES, base, 'poderes');
    const total = io.byte();
    exigir(total <= 6);
    const karts = Array.from({ length: total }, () => lerCampos(io, CAMPOS_KART, base));
    const ids = new Set(karts.map((k) => k.id));
    exigir(ids.size === total);
    karts.forEach(conferirKart);

    const numeros = new Set();
    for (const [nome, campos] of Object.entries(ITENS)) {
      poderes[nome] = Array.from({ length: io.curto() }, () => {
        const item = lerCampos(io, campos, base);
        if (item.n !== undefined) {
          exigir(item.n > 0 && item.n <= poderes.numero && !numeros.has(item.n));
          numeros.add(item.n);
        }
        exigir(!(item.noAr > 0) || (item.vs !== undefined && item.vd !== undefined));
        return item;
      });
    }
    for (const id of base.referencias) exigir(ids.has(id));
    return io.acabou() ? { corrida, karts, poderes } : null;
  } catch (erro) {
    if (erro instanceof RangeError) return null;
    throw erro;
  }
}
