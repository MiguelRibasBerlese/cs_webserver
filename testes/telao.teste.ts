import assert from "node:assert/strict";
import { test } from "node:test";
import type { PartidaVisao } from "../src/aplicacao/lan/estado.ts";
import { detectarMomento, situacaoDoTime } from "../src/app/lan/telao/eventos.ts";
import type { Lado, ModoEscolha, StatusPartida } from "../src/dominio/lan/tipos.ts";

const jogador = (steamId: string, kills: number) => ({ steamId, nickname: steamId, avatarUrl: null, kills, deaths: 0, assists: 0, adr: 0, hs: 0, mvpsRound: 0, nota: 0, tag: null });
const partida = (a: number, b: number, extra: { status?: StatusPartida; id?: number; modo?: ModoEscolha; killsA?: number; killsB?: number; rounds?: string } = {}): PartidaVisao => ({
  id: extra.id ?? 1, status: extra.status ?? "AO_VIVO", modo: extra.modo ?? "SORTEIO", mapa: "de_mirage", vez: null, disponiveis: [], veto: null, mvp: null, ordem: [], destaques: [],
  A: { nome: "Time A", placar: a, jogadores: [jogador("a", extra.killsA ?? 0)] },
  B: { nome: "Time B", placar: b, jogadores: [jogador("b", extra.killsB ?? 0)] },
  rounds: [...(extra.rounds ?? "")].map((v, i) => ({ numero: i + 1, vencedor: v as Lado })),
});

test("um round somado anuncia o vencedor e quem mais matou no time dele", () => {
  const m = detectarMomento(partida(3, 2, { killsA: 5, killsB: 4 }), partida(3, 3, { killsA: 9, killsB: 7 }));
  assert.ok(m?.tipo === "ROUND");
  assert.equal(m.lado, "B");
  assert.equal(m.numero, 6);
  assert.equal(m.destaque?.jogador.steamId, "b");
  assert.equal(m.destaque?.kills, 3);
});

test("uma kill só não vira destaque", () => {
  const m = detectarMomento(partida(0, 0), partida(1, 0, { killsA: 1 }));
  assert.ok(m?.tipo === "ROUND");
  assert.equal(m.destaque, null);
});

test("placar igual, pulado, restaurado ou de outra partida não anima", () => {
  assert.equal(detectarMomento(partida(3, 2), partida(3, 2, { killsA: 2 })), null);
  assert.equal(detectarMomento(partida(3, 2), partida(5, 2)), null);
  assert.equal(detectarMomento(partida(3, 2), partida(4, 3)), null);
  assert.equal(detectarMomento(partida(3, 2), partida(2, 2)), null);
  assert.equal(detectarMomento(partida(3, 2), partida(4, 2, { id: 2 })), null);
  assert.equal(detectarMomento(null, partida(1, 0)), null);
});

test("mapa decidido e início da partida têm animação própria", () => {
  assert.deepEqual(detectarMomento(partida(0, 0, { status: "VETO" }), partida(0, 0, { status: "PRONTA" })), { tipo: "MAPA", mapa: "de_mirage" });
  assert.deepEqual(detectarMomento(partida(0, 0, { status: "PRONTA" }), partida(0, 0)), { tipo: "INICIO" });
});

test("match point vale mais que sequência, e sequência começa em três", () => {
  assert.equal(situacaoDoTime(partida(12, 4, { rounds: "AAAA" }), "A"), "Match point");
  assert.equal(situacaoDoTime(partida(4, 1, { rounds: "ABAAA" }), "A"), "3 rounds seguidos");
  assert.equal(situacaoDoTime(partida(3, 1, { rounds: "ABAA" }), "A"), null);
  assert.equal(situacaoDoTime(partida(12, 13, { status: "ENCERRADA" }), "A"), null);
});

test("times sorteados são anunciados uma vez, e com capitães não", () => {
  const nova = partida(0, 0, { id: 2, status: "VETO" });
  assert.deepEqual(detectarMomento(partida(13, 2), nova), { tipo: "SORTEIO" });
  assert.deepEqual(detectarMomento(null, nova), { tipo: "SORTEIO" });
  assert.equal(detectarMomento(nova, { ...nova }), null);
  assert.equal(detectarMomento(null, partida(0, 0, { status: "ESCOLHA", modo: "CAPITAES" })), null);
});

test("quem o capitão escolheu é anunciado, inclusive na última escolha", () => {
  const antes = partida(0, 0, { status: "ESCOLHA", modo: "CAPITAES" });
  const agora = { ...antes, B: { ...antes.B, jogadores: [...antes.B.jogadores, jogador("c", 0)] } };
  assert.deepEqual(detectarMomento(antes, agora), { tipo: "ESCOLHA", lado: "B", jogador: jogador("c", 0) });
  assert.equal(detectarMomento(antes, { ...agora, status: "VETO" })?.tipo, "ESCOLHA");
});
