/**
 * O navegador grava o MP4 em pedaços: um cabeçalho (`moov`) e, a cada quadro completo, um par `moof` + `mdat`.
 * Isso deixa guardar só os últimos segundos. Para o clipe abrir em qualquer lugar, os pedaços viram um MP4 comum, com um índice só.
 */
type Bytes = Uint8Array<ArrayBuffer>;
interface Quadro { duracao: number; tamanho: number }
interface Pedaco { inicio: number; duracao: number; quadros: Quadro[]; dados: Bytes }

const visao = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const tipoEm = (b: Uint8Array, i: number) => String.fromCharCode(...b.subarray(i + 4, i + 8));

function juntar(partes: Uint8Array[]): Bytes {
  const saida = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of partes) { saida.set(p, i); i += p.length; }
  return saida;
}

const inteiros = (...n: number[]) => {
  const saida = new Uint8Array(n.length * 4);
  n.forEach((v, i) => visao(saida).setUint32(i * 4, v));
  return saida;
};
const caixa = (tipo: string, ...partes: Uint8Array[]) => {
  const corpo = juntar(partes);
  return juntar([inteiros(corpo.length + 8), Uint8Array.from(tipo, (c) => c.charCodeAt(0)), corpo]);
};

/** Caixas de um trecho. A que ainda não chegou inteira fica de fora. */
function* caixas(b: Bytes, i = 0): Generator<{ tipo: string; corpo: Bytes; fim: number }> {
  while (i + 8 <= b.length) {
    let tamanho = visao(b).getUint32(i);
    let cabeca = 8;
    if (tamanho === 1) {
      if (i + 16 > b.length) return;
      tamanho = Number(visao(b).getBigUint64(i + 8));
      cabeca = 16;
    }
    if (tamanho < cabeca || i + tamanho > b.length) return;
    yield { tipo: tipoEm(b, i), corpo: b.subarray(i + cabeca, i + tamanho), fim: i + tamanho };
    i += tamanho;
  }
}
const achar = (b: Bytes, ...caminho: string[]): Bytes => caminho.reduce((dentro, tipo) => {
  for (const c of caixas(dentro)) if (c.tipo === tipo) return c.corpo;
  throw new Error(`MP4 sem ${tipo}`);
}, b);

function lerPedaco(moof: Bytes, mdat: Bytes): Pedaco {
  const [tfhd, tfdt, trun] = ["tfhd", "tfdt", "trun"].map((t) => visao(achar(moof, "traf", t)));
  const inicio = tfdt.getUint8(0) === 1 ? Number(tfdt.getBigUint64(4)) : tfdt.getUint32(4);
  const doTfhd = tfhd.getUint32(0);
  // Valores que valem para todos os quadros quando o trun não os repete.
  let i = 8 + (doTfhd & 0x1 ? 8 : 0) + (doTfhd & 0x2 ? 4 : 0);
  const duracaoPadrao = doTfhd & 0x8 ? tfhd.getUint32(i) : 0;
  if (doTfhd & 0x8) i += 4;
  const tamanhoPadrao = doTfhd & 0x10 ? tfhd.getUint32(i) : 0;

  const campos = trun.getUint32(0);
  const n = trun.getUint32(4);
  let p = 8 + (campos & 0x1 ? 4 : 0) + (campos & 0x4 ? 4 : 0);
  const ler = (bandeira: number, padrao: number) => {
    if (!(campos & bandeira)) return padrao;
    p += 4;
    return trun.getUint32(p - 4);
  };
  const quadros = Array.from({ length: n }, () => {
    const quadro = { duracao: ler(0x100, duracaoPadrao), tamanho: ler(0x200, tamanhoPadrao) };
    ler(0x400, 0);
    ler(0x800, 0);
    return quadro;
  });
  return { inicio, duracao: quadros.reduce((s, q) => s + q.duracao, 0), quadros, dados: mdat };
}

/** Guarda os últimos `guardarMs` da gravação e corta trechos dela. Os tempos são contados do começo da gravação. */
export function criarFita(guardarMs: number) {
  let resto: Bytes = new Uint8Array(0);
  let ftyp: Bytes | null = null;
  let moov: Bytes | null = null;
  let moof: Bytes | null = null;
  let escala = 1000;
  let pedacos: Pedaco[] = [];
  const ms = (t: number) => (t / escala) * 1000;
  const fimDe = (p: Pedaco) => ms(p.inicio + p.duracao);

  return {
    receber(chegou: Bytes): void {
      const tudo = juntar([resto, chegou]);
      let usado = 0;
      for (const c of caixas(tudo)) {
        usado = c.fim;
        if (c.tipo === "ftyp") ftyp = c.corpo.slice();
        else if (c.tipo === "moov") {
          moov = c.corpo.slice();
          const mdhd = visao(achar(moov, "trak", "mdia", "mdhd"));
          escala = mdhd.getUint32(mdhd.getUint8(0) === 1 ? 20 : 12);
        } else if (c.tipo === "moof") moof = c.corpo;
        else if (c.tipo === "mdat" && moof) { pedacos.push(lerPedaco(moof, c.corpo.slice())); moof = null; }
      }
      // Um moof sem o seu mdat espera junto com o que ainda não chegou.
      if (moof) { usado = moof.byteOffset - tudo.byteOffset - 8; moof = null; }
      resto = tudo.slice(usado);
      const limite = (pedacos.length ? fimDe(pedacos[pedacos.length - 1]) : 0) - guardarMs;
      pedacos = pedacos.filter((p) => fimDe(p) >= limite);
    },
    /** Até onde o vídeo já chegou. */
    ate: () => (pedacos.length ? fimDe(pedacos[pedacos.length - 1]) : 0),
    /** Todo pedaço começa em um quadro completo, então o corte pode sobrar um pouco nas pontas. Nulo quando o trecho não está guardado. */
    cortar(de: number, ate: number): Bytes | null {
      const trecho = pedacos.filter((p) => fimDe(p) > de && ms(p.inicio) < ate);
      return ftyp && moov && trecho.length ? montarMp4(ftyp, moov, trecho, escala) : null;
    },
  };
}

function montarMp4(ftyp: Bytes, moov: Bytes, pedacos: Pedaco[], escala: number): Bytes {
  const quadros = pedacos.flatMap((p) => p.quadros);
  // Um buraco entre dois pedaços conta no último quadro antes dele, para o tempo não encolher.
  const duracoes = pedacos.flatMap((p, i) => {
    const d = p.quadros.map((q) => q.duracao);
    const proximo = pedacos[i + 1];
    if (proximo && d.length) d[d.length - 1] = Math.max(0, d[d.length - 1] + proximo.inicio - p.inicio - p.duracao);
    return d;
  });
  const total = duracoes.reduce((s, d) => s + d, 0);

  const cabeca = caixa("ftyp", ftyp);
  const montarMoov = (base: number) => {
    let quadro = 1;
    let posicao = base;
    const chaves: number[] = [];
    const posicoes: number[] = [];
    for (const p of pedacos) { chaves.push(quadro); posicoes.push(posicao); quadro += p.quadros.length; posicao += p.dados.length; }
    const ritmo: [number, number][] = [];
    for (const d of duracoes) {
      const ultimo = ritmo[ritmo.length - 1];
      if (ultimo?.[1] === d) ultimo[0]++; else ritmo.push([1, d]);
    }
    const stbl = caixa("stbl",
      caixa("stsd", achar(moov, "trak", "mdia", "minf", "stbl", "stsd")),
      caixa("stts", inteiros(0, ritmo.length, ...ritmo.flat())),
      caixa("stss", inteiros(0, chaves.length, ...chaves)),
      caixa("stsc", inteiros(0, pedacos.length, ...pedacos.flatMap((p, i) => [i + 1, p.quadros.length, 1]))),
      caixa("stsz", inteiros(0, 0, quadros.length, ...quadros.map((q) => q.tamanho))),
      caixa("stco", inteiros(0, posicoes.length, ...posicoes)),
    );
    const refazer = (dentro: Bytes): Uint8Array[] => [...caixas(dentro)].flatMap((c) => {
      if (c.tipo === "mvex") return [];
      if (c.tipo === "stbl") return [stbl];
      if (["trak", "mdia", "minf"].includes(c.tipo)) return [caixa(c.tipo, ...refazer(c.corpo))];
      return [caixa(c.tipo, comDuracao(c.tipo, c.corpo))];
    });
    const geral = visao(achar(moov, "mvhd"));
    const escalaGeral = geral.getUint32(geral.getUint8(0) === 1 ? 20 : 12);
    const comDuracao = (tipo: string, corpo: Bytes): Bytes => {
      if (!["mvhd", "tkhd", "mdhd"].includes(tipo)) return corpo;
      const copia = corpo.slice();
      const longa = copia[0] === 1;
      const valor = Math.round(tipo === "mdhd" ? total : (total / escala) * escalaGeral);
      const lugar = (longa ? 24 : 16) + (tipo === "tkhd" ? 4 : 0);
      if (longa) visao(copia).setBigUint64(lugar, BigInt(valor)); else visao(copia).setUint32(lugar, valor);
      return copia;
    };
    return caixa("moov", ...refazer(moov));
  };
  // O tamanho do índice não depende das posições: a primeira volta mede, a segunda preenche.
  const base = cabeca.length + montarMoov(0).length + 8;
  return juntar([cabeca, montarMoov(base), caixa("mdat", ...pedacos.map((p) => p.dados))]);
}
