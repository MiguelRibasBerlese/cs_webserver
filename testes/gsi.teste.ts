import assert from "node:assert/strict";
import { test } from "node:test";
import { escolherCena, lerGsi, timeDaEquipe, type JogoAoVivo } from "../src/aplicacao/lan/gsi.ts";

const jogador = (slot: number, team: string, extra: object = {}) => ({
  name: `J${slot}`, observer_slot: slot, team,
  state: { health: 100, armor: 100, helmet: true, money: 1450, round_kills: 0, equip_value: 4700 },
  match_stats: { kills: 6, assists: 1, deaths: 11 },
  weapons: {
    weapon_0: { name: "weapon_knife_karambit", type: "Knife", state: "holstered" },
    weapon_1: { name: "weapon_glock", type: "Pistol", ammo_clip: 20, ammo_reserve: 120, state: "holstered" },
    weapon_2: { name: "weapon_ak47", type: "Rifle", ammo_clip: 27, ammo_clip_max: 30, ammo_reserve: 3, state: "active" },
    weapon_3: { name: "weapon_flashbang", type: "Grenade", ammo_reserve: 2, state: "holstered" },
    weapon_4: { name: "weapon_smokegrenade", type: "Grenade", ammo_reserve: 1, state: "holstered" },
  }, ...extra,
});
const pacote = (extra: object = {}) => ({
  map: { name: "de_mirage", phase: "live", round: 11, team_ct: { score: 6 }, team_t: { score: 5 }, round_wins: { 1: "ct_win_time", 11: "t_win_bomb" } },
  round: { phase: "live", bomb: "planted" }, player: { steamid: "a0" },
  allplayers: { a0: jogador(0, "T"), a1: jogador(1, "T"), b5: jogador(5, "CT"), b9: jogador(9, "CT") },
  phase_countdowns: { phase: "bomb", phase_ends_in: "31.4" }, ...extra,
});
const ler = (p: unknown) => { const j = lerGsi(p); assert.ok(j); return j as JogoAoVivo; };

test("lê o pacote do CS2 e põe na esquerda quem está nas teclas 1 a 5", () => {
  const j = ler(pacote());
  assert.deepEqual([j.esquerda.equipe, j.esquerda.placar, j.direita.equipe, j.direita.placar], ["TR", 5, "CT", 6]);
  assert.deepEqual([...j.esquerda.jogadores, ...j.direita.jogadores].map((x) => x.tecla), [1, 2, 6, 0]);
  assert.deepEqual([j.round, j.bombaPlantada, j.relogio.segundos, j.observado?.steamId], [12, true, 31.4, "a0"]);
  const [x] = j.esquerda.jogadores;
  assert.deepEqual([x.arma, x.naMao, x.granadas], ["ak47", { icone: "ak47", balas: 27, capacidade: 30, pentes: 3, cartuchos: null }, ["smokegrenade", "flashbang", "flashbang"]]);
});

test("tecla certa também quando o pacote usa o 0 como a décima tecla", () => {
  const j = ler(pacote({ allplayers: { a: jogador(1, "CT"), b: jogador(5, "CT"), c: jogador(6, "T"), d: jogador(9, "T"), e: jogador(0, "T") } }));
  assert.deepEqual([j.esquerda, j.direita].map((e) => [e.equipe, e.jogadores.map((x) => x.tecla)]), [["CT", [1, 5]], ["TR", [6, 9, 0]]]);
});

test("round vencido mostra o motivo só quando ele é da equipe que venceu", () => {
  const fim = (win_team: string) => ler(pacote({ round: { phase: "over", win_team, bomb: "exploded" } }));
  assert.deepEqual(fim("T").vitoria, { equipe: "TR", motivo: "Bomba explodiu" });
  assert.deepEqual(fim("CT").vitoria, { equipe: "CT", motivo: "" });
  assert.equal(fim("T").round, 11);
});

test("morto não carrega nada e não fica em foco", () => {
  const j = ler(pacote({ allplayers: { a0: jogador(0, "T", { state: { health: 0, money: 100 } }) } }));
  assert.equal(j.observado, null);
  assert.deepEqual([j.esquerda.jogadores[0].arma, j.esquerda.jogadores[0].granadas], [null, []]);
});

test("pacote incompleto ou estranho nunca derruba a tela", () => {
  for (const p of [null, undefined, "x", 3, [], {}, { map: null }, { player: { activity: "menu" } }]) assert.equal(lerGsi(p), null);
  const j = ler({ map: { name: "de_nuke", phase: "live" }, allplayers: { a: null, b: { team: "CT" }, c: { team: "SPECTATOR" } } });
  assert.equal(j.esquerda.jogadores.length + j.direita.jogadores.length, 1);
});

test("reconhece o time mesmo depois da troca de lado", () => {
  const time = (...ids: string[]) => ({ jogadores: ids.map((steamId) => ({ steamId })) });
  const times = { A: time("b5", "b9"), B: time("a0", "a1") };
  const j = ler(pacote());
  assert.deepEqual([timeDaEquipe(j.esquerda, times), timeDaEquipe(j.direita, times)], ["B", "A"]);
  assert.equal(timeDaEquipe(j.esquerda, { A: time(), B: time() }), null);
});

test("cena: vídeo com a partida rolando e telão no resto", () => {
  const jogo = ler(pacote());
  const base = { modo: "AUTO" as const, temVideo: true, jogo, status: "AO_VIVO" as const };
  assert.equal(escolherCena(base), "JOGO");
  assert.equal(escolherCena({ ...base, temVideo: false }), "TELAO");
  assert.equal(escolherCena({ ...base, jogo: null }), "TELAO"); // CS2 no menu
  assert.equal(escolherCena({ ...base, jogo: undefined }), "JOGO"); // sem dados: segue o site
  assert.equal(escolherCena({ ...base, jogo: undefined, status: "VETO" }), "TELAO");
  for (const fase of ["warmup", "intermission", "gameover"]) assert.equal(escolherCena({ ...base, jogo: { ...jogo, fase } }), "TELAO");
  assert.equal(escolherCena({ ...base, status: "ENCERRADA" }), "JOGO"); // CSTV com atraso: o vídeo termina antes do resultado
  assert.equal(escolherCena({ ...base, modo: "JOGO", jogo: null }), "JOGO");
  assert.equal(escolherCena({ ...base, modo: "TELAO" }), "TELAO");
});

test("munição: reserva em pentes, venha o pacote em pentes ou em balas, e cartuchos só na carga manual", () => {
  const naMao = (name: string, ammo_clip_max: number, ammo_reserve: number) => {
    const arma = { name: `weapon_${name}`, type: "Rifle", state: "active", ammo_clip: 1, ammo_clip_max, ammo_reserve };
    const x = ler(pacote({ allplayers: { a0: jogador(0, "T", { weapons: { weapon_0: arma } }) } })).observado?.naMao;
    return [x?.pentes, x?.cartuchos];
  };
  assert.deepEqual([naMao("ak47", 30, 3), naMao("ak47", 30, 90), naMao("awp", 5, 2), naMao("awp", 5, 10), naMao("m4a1", 30, 0)], [[3, null], [3, null], [2, null], [2, null], [0, null]]);
  assert.deepEqual([naMao("nova", 8, 32), naMao("knife", 0, 0)], [[null, 32], [null, null]]);
});

test("nome padrão do servidor some, e nome de time fica", () => {
  const j = ler(pacote({ map: { name: "de_mirage", phase: "live", team_ct: { name: "COUNTER-TERRORISTS" }, team_t: { name: "Time Beto" } } }));
  assert.deepEqual([j.esquerda.nome, j.direita.nome], ["Time Beto", ""]);
});
