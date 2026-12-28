import assert from "node:assert/strict";
import { test } from "node:test";
import { esquemaEstatisticas, lerListaDeForcas, traduzirEvento } from "../src/aplicacao/lan/esquemas.ts";
import { montarConfigMatchzy } from "../src/aplicacao/lan/config-matchzy.ts";
import { aplicarEvento, contarNoRanking, podeContar } from "../src/dominio/lan/partida.ts";
import { calcularAdr, elegerMvp, elegerMvpDoCampeonato, montarRanking } from "../src/dominio/lan/pontuacao.ts";
import { disponiveis, escolhaCompleta, escolherJogador, iniciarComCapitaes, ladoDaVez, ordemDeEntrada, sortear, trocarJogadores } from "../src/dominio/lan/times.ts";
import { montarVisao } from "../src/aplicacao/lan/visao.ts";
import { casarApelidos } from "../src/dominio/lan/apelidos.ts";
import { equilibrar, resumirEquilibrio } from "../src/dominio/lan/equilibrio.ts";
import { calcularForca, type Tier } from "../src/dominio/lan/forca.ts";
import { distribuirTags, levantarDestaques } from "../src/dominio/lan/tags.ts";
import { confirmarRetorno, urlDeEntrada } from "../src/infra/lan/openid.ts";
import { urlBase } from "../src/infra/lan/url.ts";
import { ctAgora } from "../src/dominio/lan/lados.ts";
import { banir, desfazerBan, iniciarVeto, ladoDoVeto, situacaoAntesDoJogo } from "../src/dominio/lan/veto.ts";
import { aplicarFato, SALA_VAZIA } from "../src/dominio/lan/sala.ts";
import { lerRegistro } from "../src/aplicacao/lan/registro.ts";
import type { EstadoPartida, EstatisticaJogador } from "../src/dominio/lan/tipos.ts";

const id = (n: number) => `765611980000000${String(n).padStart(2, "0")}`;
const lista = (n: number) => Array.from({ length: n }, (_, i) => ({ steamId: id(i), nickname: `J${i}`, avatarUrl: null }));
const linha = (n: number, lado: "A" | "B", extra: Partial<EstatisticaJogador> = {}): EstatisticaJogador => ({
  steamId: id(n), nickname: `J${n}`, lado, kills: 0, deaths: 0, assists: 0, dano: 0, headshots: 0,
  roundsJogados: 10, danoUtilitario: 0, cegados: 0, k2: 0, k3: 0, k4: 0, k5: 0, clutch1v1: 0, clutch1v2: 0, mvpsRound: 0, ...extra,
});
const pronta: EstadoPartida = { status: "PRONTA", placarA: 0, placarB: 0, estatisticas: [], rounds: [] };
const round = (placarA: number, placarB: number, estatisticas: EstatisticaJogador[] = []) => ({ tipo: "ROUND" as const, placarA, placarB, estatisticas });

test("capitães escolhem na ordem A B B A A B B A", () => {
  let e = iniciarComCapitaes(lista(10), id(0), id(1));
  let ordem = "";
  while (!escolhaCompleta(e)) {
    ordem += ladoDaVez(e);
    e = escolherJogador(e, disponiveis(e)[0].steamId);
  }
  assert.equal(ordem, "ABBAABBA");
  assert.throws(() => escolherJogador(e, id(2)));
});

test("jogador já escalado não pode ser escolhido e capitão não se repete", () => {
  const e = iniciarComCapitaes(lista(4), id(0), id(1));
  assert.throws(() => escolherJogador(e, id(0)));
  assert.throws(() => iniciarComCapitaes(lista(4), id(0), id(0)));
});

test("sorteio com 11 deixa um reserva e não repete ninguém", () => {
  const e = sortear(lista(11), () => 0.42);
  assert.equal(new Set([...e.timeA, ...e.timeB]).size, 10);
  assert.equal(disponiveis(e).length, 1);
});

test("vencedor do round sai da diferença de placar", () => {
  let e = aplicarEvento(pronta, { tipo: "INICIO" });
  for (const [a, b] of [[1, 0], [2, 0], [2, 1]]) e = aplicarEvento(e, round(a, b));
  assert.deepEqual(e.rounds.map((r) => r.vencedor), ["A", "A", "B"]);
});

test("quem desconecta mantém a última estatística", () => {
  let e = aplicarEvento(pronta, round(1, 0, [linha(0, "A", { kills: 5 }), linha(1, "B")]));
  e = aplicarEvento(e, round(2, 0, [linha(1, "B")]));
  assert.equal(e.estatisticas.find((x) => x.steamId === id(0))?.kills, 5);
});

test("restaurar round apaga os seguintes", () => {
  let e = pronta;
  for (const [a, b] of [[1, 0], [2, 0], [3, 0]]) e = aplicarEvento(e, round(a, b));
  e = aplicarEvento(e, round(1, 1));
  assert.deepEqual(e.rounds.map((r) => r.vencedor), ["A", "B"]);
});

test("último round chegando depois do fim ainda atualiza estatística", () => {
  let e = aplicarEvento(pronta, round(12, 5));
  e = aplicarEvento(e, { tipo: "FIM", placarA: 13, placarB: 5 });
  e = aplicarEvento(e, round(13, 5, [linha(0, "A", { kills: 30 })]));
  assert.equal(e.status, "ENCERRADA");
  assert.equal(e.estatisticas[0].kills, 30);
  assert.equal(aplicarEvento(e, round(1, 0)).placarA, 13);
});

test("partida cancelada ignora eventos", () => {
  const cancelada = { ...pronta, status: "CANCELADA" as const };
  assert.equal(aplicarEvento(cancelada, round(1, 0)), cancelada);
});

test("MVP é do time vencedor; no empate é o melhor da partida", () => {
  const estatisticas = [linha(0, "A", { kills: 10, dano: 900 }), linha(1, "B", { kills: 20, dano: 2000 })];
  assert.equal(elegerMvp({ ...pronta, placarA: 13, placarB: 9, estatisticas })?.steamId, id(0));
  assert.equal(elegerMvp({ ...pronta, placarA: 12, placarB: 12, estatisticas })?.steamId, id(1));
  assert.equal(elegerMvp(pronta), null);
});

test("ranking soma partidas; ADR sem round não divide por zero", () => {
  const partida = { ...pronta, placarA: 13, placarB: 2, estatisticas: [linha(0, "A", { kills: 9, dano: 1000 }), linha(1, "B")] };
  const [primeiro] = montarRanking([partida, partida]);
  assert.deepEqual([primeiro.partidas, primeiro.vitorias, primeiro.mvps, primeiro.kills, primeiro.adr], [2, 2, 2, 18, 100]);
  assert.equal(calcularAdr({ dano: 5, roundsJogados: 0 }), 0);
});

test("evento malformado é rejeitado e desconhecido é ignorado", () => {
  assert.throws(() => traduzirEvento({ event: "round_end", matchid: 1 }));
  assert.throws(() => traduzirEvento(null));
  assert.equal(traduzirEvento({ event: "series_start", matchid: 1 }), null);
});

test("config do MatchZy leva reservas como espectadores", () => {
  const escolha = sortear(lista(11), () => 0.3);
  const c = montarConfigMatchzy({ id: 1000, mapa: "de_mirage", escolha, urlBase: "https://x.test", token: "abc" });
  assert.equal(Object.keys(c.team1.players).length, 5);
  assert.equal(Object.keys(c.spectators.players).length, 1);
  assert.equal(c.cvars.matchzy_remote_log_url, "https://x.test/api/matchzy/1000/eventos");
});

test("quem tem cadastro e não joga entra como espectador, e quem joga nunca", () => {
  const escolha = sortear(lista(10), () => 0.3);
  const camera = { steamId: id(50), nickname: "Câmera", avatarUrl: null };
  const c = montarConfigMatchzy({ id: 1000, mapa: "de_mirage", escolha, cadastrados: [...lista(10), camera], urlBase: "https://x.test", token: "abc" });
  assert.deepEqual(c.spectators.players, { [camera.steamId]: "Câmera" });
});

test("endereço enviado ao servidor: URL_PUBLICA, depois produção da Vercel, depois a requisição", () => {
  const req = new Request("https://preview.exemplo.app/api/x");
  const antes = { publica: process.env.URL_PUBLICA, producao: process.env.VERCEL_PROJECT_PRODUCTION_URL };
  try {
    process.env.URL_PUBLICA = "";
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(urlBase(req), "https://preview.exemplo.app");
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "lan.vercel.app";
    assert.equal(urlBase(req), "https://lan.vercel.app");
    process.env.URL_PUBLICA = "https://lan.exemplo.com/";
    assert.equal(urlBase(req), "https://lan.exemplo.com");
  } finally {
    for (const [nome, valor] of [["URL_PUBLICA", antes.publica], ["VERCEL_PROJECT_PRODUCTION_URL", antes.producao]] as const) {
      if (valor === undefined) delete process.env[nome];
      else process.env[nome] = valor;
    }
  }
});

const RETORNO = "https://lan.exemplo.app/api/lan/steam/retorno?estado=abc";
const resposta = (extra: Record<string, string> = {}) => new URLSearchParams({
  estado: "abc",
  "openid.ns": "http://specs.openid.net/auth/2.0",
  "openid.mode": "id_res",
  "openid.op_endpoint": "https://steamcommunity.com/openid/login",
  "openid.claimed_id": `https://steamcommunity.com/openid/id/${id(1)}`,
  "openid.identity": `https://steamcommunity.com/openid/id/${id(1)}`,
  "openid.return_to": RETORNO,
  "openid.response_nonce": "2026-12-27T20:00:00Zx",
  "openid.assoc_handle": "1234567890",
  "openid.signed": "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
  "openid.sig": "assinatura",
  ...extra,
});

test("login Steam: aceita só o que a Steam confirma, e pergunta só à Steam", async () => {
  const pedidos: { url: string; corpo: URLSearchParams }[] = [];
  const steam = (texto: string): typeof fetch => async (url, opcoes) => {
    pedidos.push({ url: String(url), corpo: opcoes?.body as URLSearchParams });
    return new Response(texto);
  };
  assert.equal(await confirmarRetorno(resposta(), RETORNO, steam("ns:http://specs.openid.net/auth/2.0\nis_valid:true\n")), id(1));
  assert.equal(pedidos[0].url, "https://steamcommunity.com/openid/login");
  assert.equal(pedidos[0].corpo.get("openid.mode"), "check_authentication");
  assert.equal(pedidos[0].corpo.has("estado"), false);
  assert.equal(await confirmarRetorno(resposta(), RETORNO, steam("ns:x\nis_valid:false\n")), null);
});

test("login Steam: resposta adulterada é recusada sem consultar a Steam", async () => {
  const proibido: typeof fetch = async () => { throw new Error("não deveria consultar"); };
  const repetida = resposta();
  repetida.append("openid.claimed_id", `https://steamcommunity.com/openid/id/${id(2)}`);
  const ruins = [
    resposta({ "openid.op_endpoint": "https://falsa.exemplo/openid/login" }),
    resposta({ "openid.claimed_id": `https://falsa.exemplo/openid/id/${id(1)}` }),
    resposta({ "openid.identity": `https://steamcommunity.com/openid/id/${id(2)}` }),
    resposta({ "openid.return_to": "https://outro.exemplo/retorno" }),
    resposta({ "openid.mode": "cancel" }),
    resposta({ "openid.signed": "op_endpoint,return_to" }),
    repetida,
  ];
  for (const r of ruins) assert.equal(await confirmarRetorno(r, RETORNO, proibido), null);
});

test("login Steam: o endereço de entrada volta para o nosso site", () => {
  const url = new URL(urlDeEntrada(RETORNO));
  assert.equal(url.origin, "https://steamcommunity.com");
  assert.equal(url.searchParams.get("openid.return_to"), RETORNO);
  assert.equal(url.searchParams.get("openid.realm"), "https://lan.exemplo.app");
});

test("veto alterna os times a partir do B e sobra um mapa", () => {
  let v = iniciarVeto();
  let ordem = "";
  while (ladoDoVeto(v)) {
    ordem += ladoDoVeto(v);
    v = banir(v, v.mapas[v.banidos.length]);
  }
  assert.equal(ordem, "BABABABABA");
  const times = sortear(lista(10), () => 0.5);
  assert.deepEqual(situacaoAntesDoJogo(times, v, ""), { status: "PRONTA", mapa: "de_cbble" });
  assert.throws(() => banir(v, "de_cbble"));
  assert.deepEqual(situacaoAntesDoJogo(times, desfazerBan(v), "de_cache"), { status: "VETO", mapa: "" });
});

test("veto recusa mapa repetido ou desconhecido e só abre com os times completos", () => {
  const v = banir(iniciarVeto(), "de_nuke");
  assert.throws(() => banir(v, "de_nuke"));
  assert.throws(() => banir(v, "de_inventado"));
  assert.throws(() => desfazerBan(iniciarVeto()));
  assert.equal(situacaoAntesDoJogo(iniciarComCapitaes(lista(10), id(0), id(1)), v, "").status, "ESCOLHA");
  assert.deepEqual(situacaoAntesDoJogo(sortear(lista(4), () => 0.5), null, "de_nuke"), { status: "PRONTA", mapa: "de_nuke" });
});

test("evento recebido durante o veto não muda a partida", () => {
  const emVeto: EstadoPartida = { ...pronta, status: "VETO" };
  assert.equal(aplicarEvento(emVeto, { tipo: "INICIO" }), emVeto);
});

const perfis = (niveis: number[], tiers: (Tier | null)[] = []) => new Map(niveis.map((forca, i) => [id(i), { forca, tier: tiers[i] ?? null }]));
const mulberry = (s: number) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const DEZ = [20, 18, 18, 17, 17, 16, 15, 15, 15, 14];

test("equilíbrio deixa a diferença das somas em até 2 levels", () => {
  for (let s = 1; s <= 50; s++) {
    const e = equilibrar(lista(10), perfis(DEZ), {}, mulberry(s));
    assert.equal(new Set([...e.timeA, ...e.timeB]).size, 10);
    assert.ok(resumirEquilibrio(e, perfis(DEZ)).diferenca <= 2);
  }
});

test("equilíbrio espalha os tiers quando os levels empatam", () => {
  const p = perfis([17, 17, 17, 17], ["S", "S", "C", "C"]);
  for (let s = 1; s <= 20; s++) {
    const e = equilibrar(lista(4), p, {}, mulberry(s));
    assert.notEqual(e.timeA.includes(id(0)), e.timeA.includes(id(1)));
  }
});

test("equilíbrio respeita juntar e separar, e avisa quando é impossível", () => {
  for (let s = 1; s <= 20; s++) {
    const { timeA } = equilibrar(lista(10), perfis(DEZ), { juntos: [[id(0), id(1)]], separados: [[id(2), id(3)]] }, mulberry(s));
    assert.equal(timeA.includes(id(0)), timeA.includes(id(1)));
    assert.notEqual(timeA.includes(id(2)), timeA.includes(id(3)));
  }
  const par: [string, string] = [id(0), id(1)];
  assert.throws(() => equilibrar(lista(10), perfis(DEZ), { juntos: [par], separados: [par] }, mulberry(1)), /respeite/);
});

test("montar outro muda mais do que um par e continua equilibrado", () => {
  let anterior = equilibrar(lista(10), perfis(DEZ), {}, mulberry(1));
  for (let s = 2; s <= 30; s++) {
    const nova = equilibrar(lista(10), perfis(DEZ), { anterior }, mulberry(s));
    const comuns = nova.timeA.filter((x) => anterior.timeA.includes(x)).length;
    assert.ok(comuns === 2 || comuns === 3);
    assert.ok(resumirEquilibrio(nova, perfis(DEZ)).diferenca <= 2);
    anterior = nova;
  }
});

test("equilíbrio funciona com 2 e com 11 jogadores sem avaliação", () => {
  assert.deepEqual(equilibrar(lista(2), new Map(), {}, () => 0.1).timeA.length, 1);
  const e = equilibrar(lista(11), new Map(), {}, () => 0.4);
  assert.equal(disponiveis(e).length, 1);
});

test("força mistura level e HLTV e a LAN corrige em até 3 levels", () => {
  const nivel = (n: number) => ({ nivel: n, tier: null, hltv: null });
  assert.equal(calcularForca(undefined, undefined, 0), 17);
  assert.equal(calcularForca(nivel(15), undefined, 1), 15);
  assert.ok(Math.abs(calcularForca({ nivel: 14.5, tier: null, hltv: 1.063 }, undefined, 0) - 15.5) < 1e-9);
  assert.equal(calcularForca(nivel(15), { nota: 1.1, rounds: 40 }, 1).toFixed(2), "15.50");
  assert.ok(calcularForca(nivel(15), { nota: 9, rounds: 10_000 }, 1) <= 18);
  assert.ok(calcularForca(nivel(15), { nota: 0, rounds: 10_000 }, 1) >= 12);
});

test("trocar jogadores exige um de cada time", () => {
  const e = sortear(lista(10), () => 0.5);
  const t = trocarJogadores(e, e.timeA[2], e.timeB[0]);
  assert.equal(t.timeA[2], e.timeB[0]);
  assert.equal(t.timeB[0], e.timeA[2]);
  assert.throws(() => trocarJogadores(e, e.timeA[0], e.timeA[1]));
  assert.throws(() => trocarJogadores(e, e.timeA[0], id(99)));
});

test("ordem de entrada segue a escolha dos capitães", () => {
  let e = iniciarComCapitaes(lista(10), id(0), id(1));
  const feita = [id(0), id(1)];
  while (!escolhaCompleta(e)) {
    feita.push(disponiveis(e)[0].steamId);
    e = escolherJogador(e, feita[feita.length - 1]);
    assert.deepEqual(ordemDeEntrada(e).map((o) => o.steamId), feita);
  }
});

test("lista de forças: lê vírgula, vazio e comentário, e recusa linha errada", () => {
  const lida = lerListaDeForcas("# comentário\nFulano, fu | s | 19,5 | 1,29\n\nBeltrano | | 15 |");
  assert.deepEqual(lida, [
    { apelidos: ["Fulano", "fu"], tier: "S", nivel: 19.5, hltv: 1.29 },
    { apelidos: ["Beltrano"], tier: null, nivel: 15, hltv: null },
  ]);
  for (const ruim of ["Fulano | Z | 10", "Fulano | A | 21", "Fulano | A | dez", "| A | 10"]) assert.throws(() => lerListaDeForcas(ruim), /Não entendi/);
});

test("apelidos casam sem acento e nunca por semelhança ou em dobro", () => {
  const jogadores = [{ nickname: "Fulâno" }, { nickname: "J1" }, { nickname: "j.1" }];
  const r = casarApelidos([{ apelidos: ["x", "FULANO"] }, { apelidos: ["Ful"] }, { apelidos: ["j1"] }], jogadores);
  assert.deepEqual(r.achados.map((a) => a.jogador.nickname), ["Fulâno"]);
  assert.deepEqual(r.naoEncontrados, ["Ful", "j1"]);
});

test("toda pessoa em quadra leva uma tag, sem repetir", () => {
  const s = mulberry(7);
  const n = (max: number) => Math.floor(s() * max);
  const estatisticas = Array.from({ length: 10 }, (_, i) => linha(i, i < 5 ? "A" : "B", {
    kills: 5 + n(20), deaths: n(10), assists: 1 + n(8), dano: 500 + n(1500), headshots: 2 + n(3), danoUtilitario: 1 + n(100), cegados: 1 + n(20), k2: 1 + n(4), mvpsRound: 1 + n(4),
  }));
  estatisticas[3].k5 = 1;
  const tags = distribuirTags(estatisticas);
  assert.equal(tags.size, 10);
  assert.equal(new Set([...tags.values()].map((t) => t.id)).size, 10);
  assert.deepEqual(tags.get(id(3)), { id: "ace", nome: "Ace", motivo: "1 ace" });
  assert.equal(distribuirTags([linha(0, "A", { roundsJogados: 3, deaths: 3 })]).get(id(0))?.id, "guerreiro");
  assert.equal(distribuirTags([linha(0, "A", { roundsJogados: 0 })]).size, 0);
});

test("destaque do round é a diferença entre eventos; empate e restauração não o estragam", () => {
  const j = (roundsJogados: number, kills: number, dano: number) => [linha(0, "A", { roundsJogados, kills, dano })];
  let e = aplicarEvento(pronta, round(1, 0, j(1, 2, 180)));
  assert.deepEqual(e.rounds[0].destaque, { steamId: id(0), kills: 2, dano: 180 });
  e = aplicarEvento(e, round(1, 0, j(2, 3, 280))); // round empatado
  assert.equal(e.rounds[0].destaque?.kills, 2);
  e = aplicarEvento(e, round(2, 0, j(3, 6, 580)));
  assert.deepEqual(e.rounds[1].destaque, { steamId: id(0), kills: 3, dano: 300 });
  e = aplicarEvento(e, round(1, 1, j(3, 3, 300))); // restaurado
  assert.equal(e.rounds[1].destaque, undefined);
  assert.equal(e.rounds[1].vencedor, "B");
});

test("destaques da partida: melhor round, sequência e virada", () => {
  let e = pronta;
  let [a, b] = [0, 0];
  for (const v of "BBBBAAAAAA") {
    if (v === "A") a++; else b++;
    e = aplicarEvento(e, round(a, b, [linha(0, "A", { roundsJogados: a + b, kills: 3 * (a + b), dano: 300 * (a + b) })]));
  }
  const d = levantarDestaques(e, { A: "Time X", B: "Time Y", jogador: () => "J0" });
  assert.deepEqual(d.map((x) => x.texto), [
    "J0 fez 3 kills e 300 de dano no round 1.", "Time X venceu 6 rounds seguidos.", "Time X perdia por 0 a 4 e ganhou a partida.",
  ]);
  assert.deepEqual(levantarDestaques(pronta, { A: "", B: "", jogador: () => "" }), []);
});

test("MVP do campeonato exige metade das partidas de quem mais jogou", () => {
  const p = (...e: EstatisticaJogador[]) => ({ ...pronta, status: "ENCERRADA" as const, placarA: 13, placarB: 5, estatisticas: e });
  const regular = linha(0, "A", { kills: 10 });
  const ranking = montarRanking([p(regular), p(regular), p(regular, linha(1, "A", { kills: 30 }))]);
  assert.equal(ranking[0].steamId, id(1));
  assert.equal(elegerMvpDoCampeonato(ranking)?.steamId, id(0));
  assert.equal(elegerMvpDoCampeonato([]), null);
});

test("visão pública só mostra tags no fim e nunca leva level ou tier", () => {
  const escolha = sortear(lista(2), () => 0.5);
  const base = { ...pronta, id: 1, modo: "SORTEIO" as const, mapa: "de_nuke", escolha, veto: null, sala: SALA_VAZIA, placarA: 13, estatisticas: escolha.timeA.map((s) => ({ ...linha(0, "A", { kills: 9 }), steamId: s })) };
  assert.equal(montarVisao({ ...base, status: "AO_VIVO" }).A.jogadores[0].tag, null);
  const fim = montarVisao({ ...base, status: "ENCERRADA" });
  assert.ok(fim.A.jogadores[0].tag && fim.mvp?.tag);
  assert.doesNotMatch(JSON.stringify(fim), /nivel|tier|hltv|forca/i);
});

test("partida gravada antes dos campos novos continua legível", () => {
  const { danoUtilitario, cegados, k2, ...antiga } = linha(0, "A", { kills: 4 });
  assert.deepEqual([danoUtilitario, cegados, k2], [0, 0, 0]);
  assert.deepEqual(esquemaEstatisticas.parse([antiga]), [linha(0, "A", { kills: 4 })]);
});

const comLado = (placarA: number, placarB: number, ladoVencedor: "CT" | "TR") => ({ ...round(placarA, placarB), ladoVencedor });

test("depois da faca, o lado aparece no primeiro round e troca no 12", () => {
  let e = aplicarEvento(pronta, { tipo: "INICIO" });
  assert.equal(ctAgora(e, null), null);
  e = aplicarEvento(e, comLado(1, 0, "TR"));
  assert.equal(ctAgora(e, null), "B");
  for (let a = 2; a <= 11; a++) e = aplicarEvento(e, comLado(a, 0, "TR"));
  assert.equal(ctAgora(e, null), "B");
  e = aplicarEvento(e, comLado(11, 1, "CT"));
  assert.equal(ctAgora(e, null), "A");
  e = aplicarEvento(e, comLado(12, 1, "CT"));
  assert.deepEqual([e.rounds.at(-1)?.ct, ctAgora(e, null)], ["A", "A"]);
});

test("o lado escolhido vale desde o começo, e a prorrogação troca no 27 e no 33", () => {
  const ct = (jogados: number) => ctAgora({ rounds: [], placarA: jogados, placarB: 0 }, "A");
  assert.deepEqual([0, 11, 12, 24, 26, 27, 32, 33].map(ct), ["A", "A", "B", "B", "B", "A", "A", "B"]);
});

test("o lado escolhido vai para o MatchZy; sem escolha, vai a faca", () => {
  const escolha = sortear(lista(4), () => 0.3);
  const lados = (comecaDeCt?: "A" | "B") => montarConfigMatchzy({ id: 1, mapa: "de_nuke", escolha: { ...escolha, comecaDeCt }, urlBase: "https://x.test", token: "t" }).map_sides;
  assert.deepEqual([lados(), lados("A"), lados("B")], [["knife"], ["team1_ct"], ["team2_ct"]]);
});

test("round traz o lado vencedor, e um evento sem ele continua valendo", () => {
  const time = { score: 1, players: [] };
  const evento = (winner?: object) => traduzirEvento({ event: "round_end", matchid: 1, team1: time, team2: time, winner })?.evento;
  const ladoDe = (winner?: object) => { const e = evento(winner); return e?.tipo === "ROUND" ? e.ladoVencedor : "erro"; };
  assert.deepEqual([ladoDe({ side: "3" }), ladoDe({ side: "2" }), ladoDe(), ladoDe({ side: null })], ["CT", "TR", undefined, undefined]);
});

/** SteamID64 de `id(n)` no formato do registro do CS2. */
const curto = (n: number) => String(BigInt(id(n)) - BigInt("76561197960265728"));
const fala = (n: number, texto: string, nome = `J${n}`) => `12/28/2026 - 21:35:38.123 - "${nome}<${n}><[U:1:${curto(n)}]><CT>" say "${texto}"`;
const doServidor = (texto: string) => `12/28/2026 - 21:35:40.001 - ${texto}`;

test("registro: .ready marca, .unready e sair desmarcam, e trocar o mapa zera", () => {
  const escolha = sortear(lista(10), () => 0.42);
  const viver = (...linhas: string[]) => lerRegistro(linhas.join("\n")).reduce((s, f) => aplicarFato(s, f, escolha, 0), SALA_VAZIA).prontos;
  assert.deepEqual(viver(fala(1, ".ready"), fala(1, ".READY "), fala(2, "!r")), [id(1), id(2)]);
  assert.deepEqual(viver(fala(1, ".ready"), fala(2, ".ready"), fala(1, ".unready")), [id(2)]);
  assert.deepEqual(viver(fala(1, ".ready"), `12/28/2026 - 21:35:39.000 - "J1<1><[U:1:${curto(1)}]><CT>" disconnected (reason "NETWORK_DISCONNECT_DISCONNECT_BY_USER")`), []);
  assert.deepEqual(viver(fala(1, ".ready"), doServidor('Loading map "de_mirage"')), []);
  assert.equal(viver(fala(1, ".forceready")).length, 5);
  assert.deepEqual(viver(fala(50, ".ready"), fala(1, "bora .ready"), fala(1, "ready")), []);
});

test("registro: a pausa sabe quem pediu, e um pedido velho não conta", () => {
  const escolha = sortear(lista(10), () => 0.42);
  const lado = escolha.timeA.includes(id(3)) ? "A" : "B";
  const fatos = lerRegistro([fala(3, ".pause"), doServidor("Match pause is enabled - mp_pause_match")].join("\r\n"));
  const aplicar = (tempos: number[]) => fatos.reduce((s, f, i) => aplicarFato(s, f, escolha, tempos[i]), SALA_VAZIA);
  assert.deepEqual(aplicar([0, 500]).pausa, { lado });
  assert.deepEqual(aplicar([0, 60_000]).pausa, { lado: null });
  const [fim] = lerRegistro(doServidor("Match pause is disabled - mp_unpause_match"));
  assert.equal(aplicarFato(aplicar([0, 500]), fim, escolha, 900).pausa, null);
});

test("registro: apelido ou chat não se passam pelo servidor", () => {
  assert.deepEqual(lerRegistro(fala(1, "Match pause is enabled - mp_pause_match")), []);
  assert.deepEqual(lerRegistro(doServidor(`"- Match pause is enabled<1><[U:1:${curto(1)}]><CT>" purchased "ak47"`)), []);
});

test("visão pública só mostra prontos antes do jogo e pausa durante o jogo", () => {
  const escolha = sortear(lista(10), () => 0.42);
  const sala = { prontos: [id(1), id(50)], pausa: { lado: "A" as const }, pedido: null };
  const base = { ...pronta, id: 1, modo: "SORTEIO" as const, mapa: "de_nuke", escolha, veto: null, sala };
  assert.deepEqual([montarVisao(base).prontos, montarVisao(base).pausa], [[id(1)], null]);
  const vivo = montarVisao({ ...base, status: "AO_VIVO" });
  assert.deepEqual([vivo.prontos, vivo.pausa], [[], { lado: "A" }]);
});

test("partida cancelada com rounds pode voltar ao ranking; as outras não", () => {
  const cancelada: EstadoPartida = { ...pronta, status: "CANCELADA", placarA: 13, placarB: 7, estatisticas: [linha(0, "A", { kills: 9 })] };
  assert.equal(contarNoRanking(cancelada).status, "ENCERRADA");
  assert.equal(montarRanking([contarNoRanking(cancelada)])[0].kills, 9);
  for (const p of [{ ...cancelada, status: "AO_VIVO" as const }, { ...cancelada, estatisticas: [] }, { ...cancelada, placarA: 0, placarB: 0 }]) {
    assert.equal(podeContar(p), false);
    assert.throws(() => contarNoRanking(p));
  }
});
