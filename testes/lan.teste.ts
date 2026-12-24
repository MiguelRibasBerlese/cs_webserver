import assert from "node:assert/strict";
import { test } from "node:test";
import { traduzirEvento } from "../src/aplicacao/lan/esquemas.ts";
import { montarConfigMatchzy } from "../src/aplicacao/lan/config-matchzy.ts";
import { aplicarEvento } from "../src/dominio/lan/partida.ts";
import { calcularAdr, elegerMvp, montarRanking } from "../src/dominio/lan/pontuacao.ts";
import { disponiveis, equilibrar, escolhaCompleta, escolherJogador, iniciarComCapitaes, ladoDaVez, sortear } from "../src/dominio/lan/times.ts";
import { confirmarRetorno, urlDeEntrada } from "../src/infra/lan/openid.ts";
import { urlBase } from "../src/infra/lan/url.ts";
import { banir, desfazerBan, iniciarVeto, ladoDoVeto, situacaoAntesDoJogo } from "../src/dominio/lan/veto.ts";
import type { EstadoPartida, EstatisticaJogador } from "../src/dominio/lan/tipos.ts";

const id = (n: number) => `765611980000000${String(n).padStart(2, "0")}`;
const lista = (n: number) => Array.from({ length: n }, (_, i) => ({ steamId: id(i), nickname: `J${i}`, avatarUrl: null }));
const linha = (n: number, lado: "A" | "B", extra: Partial<EstatisticaJogador> = {}): EstatisticaJogador => ({
  steamId: id(n), nickname: `J${n}`, lado, kills: 0, deaths: 0, assists: 0, dano: 0, headshots: 0,
  roundsJogados: 10, k3: 0, k4: 0, k5: 0, clutch1v1: 0, clutch1v2: 0, mvpsRound: 0, ...extra,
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

test("equilíbrio separa os dois mais fortes", () => {
  const notas = new Map([[id(0), 3], [id(1), 3], [id(2), 1], [id(3), 1]]);
  const e = equilibrar(lista(4), notas, () => 0.1);
  assert.notEqual(e.timeA.includes(id(0)), e.timeA.includes(id(1)));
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
  assert.equal(ordem, "BABABA");
  const times = sortear(lista(10), () => 0.5);
  assert.deepEqual(situacaoAntesDoJogo(times, v, ""), { status: "PRONTA", mapa: "de_cache" });
  assert.throws(() => banir(v, "de_cache"));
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
