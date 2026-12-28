import assert from "node:assert/strict";
import { test } from "node:test";
import type { PartidaVisao } from "../src/aplicacao/lan/estado.ts";
import { detectarMomentos, situacaoDoTime } from "../src/app/lan/telao/eventos.ts";
import type { Lado, ModoEscolha, StatusPartida } from "../src/dominio/lan/tipos.ts";

const jogador = (steamId: string, kills: number) => ({ steamId, nickname: steamId, avatarUrl: null, kills, deaths: 0, assists: 0, adr: 0, hs: 0, mvpsRound: 0, nota: 0, tag: null });
const partida = (a: number, b: number, extra: { status?: StatusPartida; id?: number; modo?: ModoEscolha; killsA?: number; killsB?: number; rounds?: string; ct?: Lado } = {}): PartidaVisao => ({
  id: extra.id ?? 1, status: extra.status ?? "AO_VIVO", modo: extra.modo ?? "SORTEIO", mapa: "de_mirage", vez: null, disponiveis: [], veto: null, ct: extra.ct ?? null, mvp: null, ordem: [], destaques: [], prontos: [], pausa: null,
  A: { nome: "Time A", placar: a, jogadores: [jogador("a", extra.killsA ?? 0)] },
  B: { nome: "Time B", placar: b, jogadores: [jogador("b", extra.killsB ?? 0)] },
  rounds: [...(extra.rounds ?? "")].map((v, i) => ({ numero: i + 1, vencedor: v as Lado })),
});

test("um round somado anuncia o vencedor e quem mais matou no time dele", () => {
  const [m] = detectarMomentos(partida(3, 2, { killsA: 5, killsB: 4 }), partida(3, 3, { killsA: 9, killsB: 7 }));
  assert.ok(m?.tipo === "ROUND");
  assert.equal(m.lado, "B");
  assert.equal(m.numero, 6);
  assert.equal(m.destaque?.jogador.steamId, "b");
  assert.equal(m.destaque?.kills, 3);
});

test("uma kill só não vira destaque", () => {
  const [m] = detectarMomentos(partida(0, 0), partida(1, 0, { killsA: 1 }));
  assert.ok(m?.tipo === "ROUND");
  assert.equal(m.destaque, null);
});

test("placar igual, pulado, restaurado ou de outra partida não anima", () => {
  assert.deepEqual(detectarMomentos(partida(3, 2), partida(3, 2, { killsA: 2 })), []);
  assert.deepEqual(detectarMomentos(partida(3, 2), partida(5, 2)), []);
  assert.deepEqual(detectarMomentos(partida(3, 2), partida(4, 3)), []);
  assert.deepEqual(detectarMomentos(partida(3, 2), partida(2, 2)), []);
  assert.deepEqual(detectarMomentos(partida(3, 2), partida(4, 2, { id: 2 })), []);
  assert.deepEqual(detectarMomentos(null, partida(1, 0)), []);
});

test("mapa decidido e início da partida têm animação própria", () => {
  assert.deepEqual(detectarMomentos(partida(0, 0, { status: "VETO" }), partida(0, 0, { status: "PRONTA" })), [{ tipo: "MAPA", mapa: "de_mirage" }]);
  assert.deepEqual(detectarMomentos(partida(0, 0, { status: "PRONTA" }), partida(0, 0)), [{ tipo: "INICIO" }]);
});

test("match point vale mais que sequência, e sequência começa em três", () => {
  assert.equal(situacaoDoTime(partida(12, 4, { rounds: "AAAA" }), "A"), "Match point");
  assert.equal(situacaoDoTime(partida(4, 1, { rounds: "ABAAA" }), "A"), "3 rounds seguidos");
  assert.equal(situacaoDoTime(partida(3, 1, { rounds: "ABAA" }), "A"), null);
  assert.equal(situacaoDoTime(partida(12, 13, { status: "ENCERRADA" }), "A"), null);
});

test("times sorteados são anunciados uma vez, e com capitães não", () => {
  const nova = partida(0, 0, { id: 2, status: "VETO" });
  assert.deepEqual(detectarMomentos(partida(13, 2), nova), [{ tipo: "SORTEIO" }]);
  assert.deepEqual(detectarMomentos(null, nova), [{ tipo: "SORTEIO" }]);
  assert.deepEqual(detectarMomentos(nova, { ...nova }), []);
  assert.deepEqual(detectarMomentos(null, partida(0, 0, { status: "ESCOLHA", modo: "CAPITAES" })), []);
});

test("quem o capitão escolheu é anunciado, inclusive na última escolha", () => {
  const antes = partida(0, 0, { status: "ESCOLHA", modo: "CAPITAES" });
  const agora = { ...antes, B: { ...antes.B, jogadores: [...antes.B.jogadores, jogador("c", 0)] } };
  assert.deepEqual(detectarMomentos(antes, agora), [{ tipo: "ESCOLHA", lado: "B", jogador: jogador("c", 0) }]);
  assert.equal(detectarMomentos(antes, { ...agora, status: "VETO" })[0]?.tipo, "ESCOLHA");
});

test("mapa escolhido direto também é revelado, depois dos times", () => {
  const tipos = (...p: Parameters<typeof detectarMomentos>) => detectarMomentos(...p).map((m) => m.tipo);
  assert.deepEqual(tipos(null, partida(0, 0, { status: "PRONTA" })), ["SORTEIO", "MAPA"]);
  const antes = partida(0, 0, { status: "ESCOLHA", modo: "CAPITAES" });
  const agora = { ...antes, status: "PRONTA" as const, B: { ...antes.B, jogadores: [...antes.B.jogadores, jogador("c", 0)] } };
  assert.deepEqual(tipos(antes, agora), ["ESCOLHA", "MAPA"]);
  assert.deepEqual(tipos(antes, { ...antes, status: "PRONTA" }), ["MAPA"]);
  assert.deepEqual(tipos(agora, { ...agora }), []);
  assert.deepEqual(tipos(partida(0, 0, { status: "PRONTA" }), partida(0, 0, { id: 2, status: "PRONTA" })), ["SORTEIO"]);
});

test("a troca de lados é anunciada depois do round, e o lado da faca não", () => {
  const tipos = (antes: PartidaVisao, agora: PartidaVisao) => detectarMomentos(antes, agora).map((m) => m.tipo);
  assert.deepEqual(tipos(partida(6, 5, { ct: "A" }), partida(7, 5, { ct: "B" })), ["ROUND", "LADOS"]);
  assert.deepEqual(tipos(partida(0, 0), partida(1, 0, { ct: "B" })), ["ROUND"]);
});
