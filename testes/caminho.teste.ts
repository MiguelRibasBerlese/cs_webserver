import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCaminho } from "../src/aplicacao/lan/caminho.ts";
import type { Alto } from "../src/aplicacao/lan/alto.ts";

const ALTO: Alto = [0, 0, 1000, 65, 90];

test("enquanto o CS2 obedece, a ordem vai sempre pelo arquivo", () => {
  const c = criarCaminho();
  for (let i = 0; i < 5; i++) {
    assert.equal(c.escolher(i, i * 4000).caminho, "ARQUIVO");
    c.ver(i);
  }
  assert.equal(c.escolher(ALTO, 30_000).caminho, "ARQUIVO");
  c.ver(null);
  assert.equal(c.escolher(3, 37_000).caminho, "ARQUIVO");
});

test("sem resposta do CS2, passa para a janela, religa a leitura e tenta o arquivo de novo", () => {
  const c = criarCaminho();
  c.escolher(4, 0);
  c.ver(2);
  assert.deepEqual(c.escolher(4, 1500), { caminho: "JANELA", religar: true });
  c.ver(4);
  assert.deepEqual(c.escolher(5, 5000), { caminho: "JANELA", religar: false });
  assert.equal(c.escolher(6, 9000).caminho, "ARQUIVO");
  c.ver(6);
  assert.equal(c.escolher(7, 13_000).caminho, "ARQUIVO");
});

test("se o arquivo nunca funciona, as tentativas ficam raras", () => {
  const c = criarCaminho();
  let tentativas = 0;
  for (let agora = 0; agora < 600_000; agora += 1500) if (c.escolher(1, agora).caminho === "ARQUIVO") tentativas++;
  assert.ok(tentativas <= 3, `${tentativas} tentativas`);
});

test("programa antigo: só tenta de novo dez minutos depois", () => {
  const c = criarCaminho();
  c.escolher(1, 0);
  c.recusado(0);
  assert.equal(c.escolher(1, 500_000).caminho, "JANELA");
});
