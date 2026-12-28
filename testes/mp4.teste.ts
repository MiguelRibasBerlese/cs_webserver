import assert from "node:assert/strict";
import { test } from "node:test";
import { criarFita } from "../src/aplicacao/lan/mp4.ts";

const u32 = (...n: number[]) => Buffer.concat(n.map((v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }));
const caixa = (tipo: string, ...partes: Buffer[]) => { const c = Buffer.concat(partes); return Buffer.concat([u32(c.length + 8), Buffer.from(tipo), c]); };
const CABECA = Buffer.concat([
  caixa("ftyp", Buffer.from("isom")),
  caixa("moov", caixa("mvhd", u32(0, 0, 0, 1000, 0)),
    caixa("trak", caixa("tkhd", u32(0, 0, 0, 1, 0, 0)), caixa("mdia", caixa("mdhd", u32(0, 0, 0, 100, 0)), caixa("minf", caixa("stbl", caixa("stsd", Buffer.from("video")))))),
    caixa("mvex")),
]);
/** Um segundo de vídeo: dois quadros de 50 centésimos, com 3 e 2 bytes. */
const pedaco = (s: number) => Buffer.concat([
  caixa("moof", caixa("traf", caixa("tfhd", u32(0, 1)), caixa("tfdt", u32(0, s * 100)), caixa("trun", u32(0x305, 2, 0, 0, 50, 3, 50, 2)))),
  caixa("mdat", Buffer.from([s, s, s, s + 100, s + 100])),
]);
const bytes = (b: Buffer) => new Uint8Array(b);
const achar = (b: Buffer, tipo: string) => { const i = b.indexOf(tipo); return b.subarray(i + 4, i - 4 + b.readUInt32BE(i - 4)); };

test("corta o trecho pedido e aponta cada pedaço para o seu lugar no arquivo", () => {
  const fita = criarFita(60_000);
  // Chega quebrado em qualquer ponto, até no meio de uma caixa.
  const tudo = Buffer.concat([CABECA, ...[0, 1, 2, 3, 4].map(pedaco)]);
  for (let i = 0; i < tudo.length; i += 37) fita.receber(bytes(tudo.subarray(i, i + 37)));
  assert.equal(fita.ate(), 5000);
  const clipe = Buffer.from(fita.cortar(1500, 2500)!);
  assert.deepEqual([...achar(clipe, "mdat")], [1, 1, 1, 101, 101, 2, 2, 2, 102, 102]);
  const stco = achar(clipe, "stco");
  assert.deepEqual([8, 12].map((i) => clipe[stco.readUInt32BE(i)]), [1, 2]);
  assert.deepEqual([achar(clipe, "mdhd").readUInt32BE(16), achar(clipe, "mvhd").readUInt32BE(16), achar(clipe, "tkhd").readUInt32BE(20)], [200, 2000, 2000]);
  assert.equal(clipe.indexOf("mvex"), -1);
});

test("esquece o vídeo velho", () => {
  const fita = criarFita(2000);
  fita.receber(bytes(Buffer.concat([CABECA, ...[0, 1, 2, 3, 4, 5].map(pedaco)])));
  assert.equal(fita.cortar(0, 1000), null);
  assert.ok(fita.cortar(4000, 6000));
  assert.equal(criarFita(2000).cortar(0, 1000), null);
});
