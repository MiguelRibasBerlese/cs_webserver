import assert from "node:assert/strict";
import { test } from "node:test";
import { criarOlheiro, nomeDoArquivo, type Lance } from "../src/aplicacao/lan/lances.ts";
import { criarLeitor } from "../src/aplicacao/lan/leitor.ts";

interface Cena { foco?: string; kills?: Record<string, number>; mortos?: string[]; fase?: "freezetime" | "live" | "over"; mapa?: string; extra?: object }
/** c1 a c5 contra t6 a t0, no round 7. */
const IDS = ["c1", "c2", "c3", "c4", "c5", "t6", "t7", "t8", "t9", "t0"];
const cena = ({ foco = "c1", kills = {}, mortos = [], fase = "live", mapa = "live", extra = {} }: Cena) => ({
  map: { name: "de_mirage", phase: mapa, team_ct: { score: 4 }, team_t: { score: 2 } },
  round: { phase: fase, ...(fase === "over" && { win_team: "CT" }) }, player: { steamid: foco }, phase_countdowns: { phase: fase, phase_ends_in: "60" },
  allplayers: Object.fromEntries(IDS.map((id) => [id, { name: id, team: id[0] === "c" ? "CT" : "T", observer_slot: Number(id[1]), state: { health: mortos.includes(id) ? 0 : 100, round_kills: kills[id] ?? 0 } }])),
  ...extra,
});
/** Lê as cenas em sequência, cada uma no seu segundo. */
const ver = (...cenas: [number, Cena][]): Lance[] => {
  const [ler, olhar] = [criarLeitor(), criarOlheiro()];
  return cenas.flatMap(([s, c]) => olhar(ler(cena(c), s * 1000), s * 1000));
};
const matar = (id: string, foco = id): [number, Cena][] => [[0, { fase: "freezetime" }], [1, { foco }], [10, { foco, kills: { [id]: 1 } }], [12, { foco, kills: { [id]: 2 } }], [15, { foco, kills: { [id]: 3 } }]];

test("3K sai com folga antes e depois, quando a sequência para", () => {
  const [lance, ...resto] = ver(...matar("c1"), [30, { kills: { c1: 3 } }], [36, { kills: { c1: 3 } }], [40, { kills: { c1: 3 } }]);
  assert.deepEqual(lance, { jogada: "3k", nome: "c1", round: 7, inicio: 4000, fim: 19_000 });
  assert.equal(resto.length, 0);
});

test("a quarta e a quinta kill entram no mesmo clipe", () => {
  const lances = ver(...matar("c1"), [17, { kills: { c1: 5 } }], [18, { fase: "over", kills: { c1: 5 } }], [20, { fase: "over", kills: { c1: 5 } }], [25, { fase: "freezetime" }]);
  assert.deepEqual(lances.map((l) => l.jogada), ["ace"]);
});

test("o que a câmera não mostrou não vira clipe", () => {
  assert.deepEqual(ver(...matar("c1", "t6"), [40, { foco: "t6", kills: { c1: 3 } }]), []);
});

test("clutch só conta para quem venceu, e se junta às kills", () => {
  const sozinho = ["c2", "c3", "c4", "c5", "t9", "t0"];
  const fim = ["c2", "c3", "c4", "c5", "t6", "t7", "t8", "t9", "t0"];
  const jogo = (foco: string): [number, Cena][] => [[0, { fase: "freezetime" }], [1, { foco }], [10, { foco, mortos: sozinho }], [30, { foco, mortos: fim, kills: { c1: 3 } }], [31, { foco, fase: "over", mortos: fim, kills: { c1: 3 } }], [33, { foco, fase: "over", mortos: fim, kills: { c1: 3 } }]];
  assert.deepEqual(ver(...jogo("c1")).map((l) => [l.jogada, l.inicio, l.fim]), [["clutch-1x3-3k", 4000, 34_000]]);
  const perdeu = ["t7", "t8", "t9", "t0", "c4", "c5"];
  assert.deepEqual(ver([0, { fase: "freezetime" }], [10, { foco: "t6", mortos: perdeu }], [31, { foco: "t6", fase: "over", mortos: [...perdeu, "t6"] }], [33, { fase: "over" }]), []);
});

test("desarme com menos de três segundos vira clipe; com folga, não", () => {
  const jogo = (sobra: number): [number, Cena][] => [
    [0, { fase: "freezetime" }],
    [10, { extra: { round: { phase: "live", bomb: "planted" }, phase_countdowns: { phase: "bomb", phase_ends_in: String(5 + sobra) } } }],
    [15, { extra: { round: { phase: "live", bomb: "planted" }, bomb: { state: "defusing", player: "c1" }, phase_countdowns: { phase: "defuse", phase_ends_in: "0.1" } } }],
    ...[16, 18].map((s): [number, Cena] => [s, { extra: { map: { name: "de_mirage", phase: "live", team_ct: { score: 5 }, team_t: { score: 2 }, round_wins: { 7: "ct_win_defuse" } }, round: { phase: "over", win_team: "CT" } } }]),
  ];
  assert.deepEqual(ver(...jogo(1)).map((l) => [l.jogada, l.nome, l.round]), [["desarme-no-fim", "c1", 7]]);
  assert.deepEqual(ver(...jogo(9)), []);
});

test("aquecimento e kills de antes de abrir a página ficam de fora", () => {
  assert.deepEqual(ver(...matar("c1").map(([s, c]): [number, Cena] => [s, { ...c, mapa: "warmup" }]), [40, { mapa: "warmup" }]), []);
  assert.deepEqual(ver([1, { kills: { c1: 2 } }], [5, { kills: { c1: 3 } }], [40, { kills: { c1: 3 } }]), []);
});

test("sequência longa fica com os últimos 45 segundos", () => {
  const [l] = ver([0, { fase: "freezetime" }], [1, {}], [10, { kills: { c1: 1 } }], [28, { kills: { c1: 2 } }], [46, { kills: { c1: 2 } }], [80, { kills: { c1: 3 } }], [101, { kills: { c1: 3 } }]);
  assert.equal(l.fim - l.inicio, 45_000);
});

test("nome do arquivo só tem letras que o Windows aceita", () => {
  assert.match(nomeDoArquivo({ jogada: "4k", nome: "Jão <:|> ?*/\\ 77", round: 7, inicio: Date.UTC(2026, 11, 28, 15) }), /^2026-12-28_\d\dh00m00_round-07_Jao77_4k\.mp4$/);
  assert.match(nomeDoArquivo({ jogada: "salvo-na-hora", nome: "", round: 0, inicio: 0 }), /^[\w-]+_salvo-na-hora\.mp4$/);
});
