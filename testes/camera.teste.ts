import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCamera } from "../src/aplicacao/lan/camera.ts";
import { criarLeitor } from "../src/aplicacao/lan/leitor.ts";

interface P { x?: number; olha?: number; vida?: number; kills?: number; balas?: number }
/** Teclas 1 e 2 são CT; 6 e 7 são TR. Todos na mesma linha do mapa, `x` é o lugar nela. */
const cena = (foco: string, j: Record<string, P> = {}, extra: object = {}) => ({
  map: { name: "de_mirage", phase: "live", team_ct: { score: 1 }, team_t: { score: 1 } },
  round: { phase: "live" }, player: { steamid: foco }, phase_countdowns: { phase: "live", phase_ends_in: "90" },
  allplayers: Object.fromEntries((["c1", "c2", "t6", "t7"]).map((id, i) => {
    const p = { x: i * 5000, olha: 1, vida: 100, kills: 0, ...j[id] };
    return [id, { team: id[0] === "c" ? "CT" : "T", observer_slot: Number(id[1]), state: { health: p.vida, defusekit: true }, match_stats: { kills: p.kills }, weapons: { a: { name: "weapon_ak47", type: "Rifle", state: "active", ammo_clip: p.balas ?? 30, ammo_clip_max: 30 } }, position: `${p.x}, 0, 0`, forward: `${p.olha}, 0, 0` }];
  })), ...extra,
});
const montar = () => { const [ler, camera] = [criarLeitor(), criarCamera()]; return (c: object, ms: number, alto = false) => camera(ler(c, ms), ms, alto); };

test("vai para quem está com o inimigo na mira, mas respeita o tempo mínimo", () => {
  const ver = montar();
  assert.equal(ver(cena("c1"), 0), 1);
  const duelo = { c2: { x: 5000, olha: 1 }, t6: { x: 6200, olha: 1 } }; // c2 olha para t6, que está de costas
  assert.equal(ver(cena("c1", duelo), 1000), null);
  assert.equal(ver(cena("c1", duelo), 3600), 2);
});

test("quando o jogador morre, espera um instante e troca", () => {
  const ver = montar();
  ver(cena("c1"), 0); ver(cena("c1"), 200);
  const morto = { c1: { vida: 0 } };
  assert.deepEqual([ver(cena("", morto), 400), ver(cena("", morto), 1000)], [null, null]);
  assert.notEqual(ver(cena("", morto), 1700), null);
});

test("quem desarma tem prioridade", () => {
  const ver = montar();
  const bomba = (state: string, fase: string) => ({ round: { phase: "live", bomb: "planted" }, bomb: { state, player: "c2" }, phase_countdowns: { phase: fase, phase_ends_in: "20" } });
  ver(cena("c1", {}, bomba("planted", "bomb")), 0); ver(cena("c1", {}, bomba("planted", "bomb")), 200);
  assert.equal(ver(cena("c1", {}, bomba("defusing", "defuse")), 1300), 2);
});

test("troca feita na mão pausa a câmera por dez segundos", () => {
  const ver = montar();
  ver(cena("c1"), 0); ver(cena("c1"), 200);
  const tiro = { c2: { kills: 1 } };
  assert.equal(ver(cena("t7"), 1000), null);
  assert.equal(ver(cena("t7", tiro), 9000), null);
  assert.equal(ver(cena("t7", { c2: { kills: 2 } }), 11100), 2);
});

test("repete a tecla que o CS2 não recebeu, e fica quieta fora da partida", () => {
  const ver = montar();
  assert.deepEqual([ver(cena("t7"), 0), ver(cena("t7"), 500), ver(cena("t7"), 1600)], [1, null, 1]);
  assert.equal(ver({ ...cena("t7"), map: { name: "de_mirage", phase: "warmup" } }, 2000), null);
  assert.equal(criarCamera()(undefined, 0), null);
});

test("quem atira chama a câmera antes da kill", () => {
  const ver = montar();
  ver(cena("c1"), 0); ver(cena("c1"), 200);
  assert.equal(ver(cena("c1", { t7: { balas: 27 } }), 3600), 7);
});

test("quem planta chama a câmera", () => {
  const ver = montar();
  ver(cena("c1"), 0); ver(cena("c1"), 200);
  assert.equal(ver(cena("c1", {}, { bomb: { state: "planting", player: "t6" } }), 1300), 6);
});

test("não pula para o outro lado de um duelo que já está na tela", () => {
  const ver = montar();
  const duelo = (balas: number) => ({ c1: { x: 0, olha: 1, balas }, t6: { x: 600, olha: -1, balas } });
  ver(cena("c1", duelo(30)), 0);
  for (let i = 1; i <= 25; i++) assert.equal(ver(cena("c1", duelo(30 - i)), i * 200), null);
});

/** Os quatro juntos no mapa, mas longe demais para trocar tiro. */
const calmo = (ys = { c1: { x: 0, olha: -1 }, c2: { x: 100, olha: -1 }, t6: { x: 1250, olha: 1 }, t7: { x: 1300, olha: 1 } }) => ys;

test("com o jogo calmo, sobe para onde os times estão e desce no primeiro tiro", () => {
  const ver = montar();
  ver(cena("c1", calmo()), 0, true); ver(cena("c1", calmo()), 200, true);
  const lugar = ver(cena("c1", calmo()), 3600, true);
  assert.ok(Array.isArray(lugar));
  assert.deepEqual(lugar.slice(2), [1100, 65, 90]);
  assert.ok(lugar[0] > 0 && lugar[0] < 1300);
  assert.equal(ver(cena("", calmo()), 4500, true), null);
  assert.equal(ver(cena("", { ...calmo(), t7: { x: 1300, olha: 1, balas: 28 } }), 5000, true), 7);
});

test("não sobe com a visão de cima desligada nem em mapa de dois andares", () => {
  for (const [mapa, ligada] of [["de_mirage", false], ["de_nuke", true]] as const) {
    const ver = montar();
    for (let ms = 0; ms < 12000; ms += 200) assert.ok(!Array.isArray(ver(cena("c1", calmo(), { map: { name: mapa, phase: "live" } }), ms, ligada)));
  }
});

test("volta a filmar os jogadores depois de sete segundos no alto", () => {
  const ver = montar();
  ver(cena("c1", calmo()), 0, true); ver(cena("c1", calmo()), 200, true);
  assert.ok(Array.isArray(ver(cena("c1", calmo()), 3600, true)));
  assert.equal(ver(cena("", calmo()), 8000, true), null);
  assert.equal(typeof ver(cena("", calmo()), 10700, true), "number");
});

test("se o CS2 não sobe a câmera, continua nos jogadores sem pausar", () => {
  const ver = montar();
  ver(cena("c1", calmo()), 0, true); ver(cena("c1", calmo()), 200, true);
  assert.ok(Array.isArray(ver(cena("c1", calmo()), 3600, true)));
  for (let ms = 3800; ms < 30000; ms += 200) assert.ok(!Array.isArray(ver(cena("c1", calmo()), ms, true)));
  assert.equal(ver(cena("c1", { ...calmo(), t7: { x: 1300, olha: 1, balas: 20 } }), 30200, true), 7);
});
