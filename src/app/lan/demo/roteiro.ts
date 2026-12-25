import type { EstadoLan, LinhaPlacar, PartidaVisao } from "@/aplicacao/lan/estado";
import { calcularAdr, calcularHs, calcularNota, elegerMvp, montarRanking } from "@/dominio/lan/pontuacao";
import { disponiveis, escolherJogador, iniciarComCapitaes, ladoDaVez, nomeDoTime } from "@/dominio/lan/times";
import type { Escolha, EstadoPartida, EstatisticaJogador, Lado, StatusPartida, Veto } from "@/dominio/lan/tipos";
import { banir, iniciarVeto, ladoDoBan, ladoDoVeto, restantes } from "@/dominio/lan/veto";

/** Números inventados com semente fixa: a demonstração é sempre igual. */
const NICKS = ["Mgl", "jvr", "For", "Brn", "ggt", "Guimarreta", "BBz", "Rogerinho", "junao o entry", "znn"];
const JOGADORES = NICKS.map((nickname, i) => ({ steamId: `demo-${i}`, nickname, avatarUrl: null }));
/** 13 a 10: sequência, virada e match point aparecem no caminho. */
const VENCEDORES = "BABBAAAABABBABAABBABAAA".split("").slice(0, 23) as Lado[];

export interface Passo { capitulo: string; estado: EstadoLan; esperaMs: number }

function semente(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function visao(id: number, status: StatusPartida, escolha: Escolha, veto: Veto, jogo: EstadoPartida): PartidaVisao {
  const linha = (steamId: string): LinhaPlacar => {
    const j = JOGADORES.find((x) => x.steamId === steamId)!;
    const e = jogo.estatisticas.find((x) => x.steamId === steamId);
    return { ...j, kills: e?.kills ?? 0, deaths: e?.deaths ?? 0, assists: e?.assists ?? 0, mvpsRound: e?.mvpsRound ?? 0, adr: e ? calcularAdr(e) : 0, hs: e ? calcularHs(e) : 0, nota: e ? calcularNota(e) : 0 };
  };
  const time = (lado: Lado) => {
    const jogadores = (lado === "A" ? escolha.timeA : escolha.timeB).map(linha);
    if (jogo.estatisticas.length) jogadores.sort((a, b) => b.nota - a.nota);
    return { nome: nomeDoTime(escolha, lado), placar: lado === "A" ? jogo.placarA : jogo.placarB, jogadores };
  };
  const mvp = status === "ENCERRADA" ? elegerMvp(jogo) : null;
  return {
    id, status, modo: "CAPITAES", mapa: ladoDoVeto(veto) ? "" : restantes(veto)[0], vez: ladoDaVez(escolha), disponiveis: disponiveis(escolha),
    A: time("A"), B: time("B"), rounds: jogo.rounds,
    veto: { vez: ladoDoVeto(veto), mapas: veto.mapas.map((mapa) => { const o = veto.banidos.indexOf(mapa); return { mapa, banidoPor: o < 0 ? null : ladoDoBan(o) }; }) },
    mvp: mvp && { ...linha(mvp.steamId), lado: mvp.lado },
  };
}

function jogarRound(jogo: EstadoPartida, vencedor: Lado, sorte: () => number): EstadoPartida {
  const estatisticas = jogo.estatisticas.map((e) => ({ ...e, roundsJogados: e.roundsJogados + 1 }));
  const abater = (autores: EstatisticaJogador[], vitimas: EstatisticaJogador[], total: number) => {
    const feitos = new Map<EstatisticaJogador, number>();
    // Quem está antes na lista mira melhor: dá um MVP plausível.
    const pesos = autores.map((_, i) => 5 - i * 0.7);
    for (const v of [...vitimas].sort(() => sorte() - 0.5).slice(0, total)) {
      let alvo = sorte() * pesos.reduce((a, b) => a + b, 0);
      const autor = autores[Math.max(0, pesos.findIndex((p) => (alvo -= p) <= 0))];
      v.deaths++; autor.kills++; autor.dano += 80 + Math.floor(sorte() * 21);
      if (sorte() < 0.48) autor.headshots++;
      if (sorte() < 0.35) autores[Math.floor(sorte() * autores.length)].assists++;
      feitos.set(autor, (feitos.get(autor) ?? 0) + 1);
    }
    for (const [e, n] of feitos) { if (n === 3) e.k3++; if (n === 4) e.k4++; if (n === 5) e.k5++; }
    return [...feitos].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const lado = (l: Lado) => estatisticas.filter((e) => e.lado === l);
  const perdedor: Lado = vencedor === "A" ? "B" : "A";
  const melhor = abater(lado(vencedor), lado(perdedor), 5);
  abater(lado(perdedor), lado(vencedor), Math.floor(sorte() * 5));
  if (melhor) melhor.mvpsRound++;
  return {
    status: "AO_VIVO", estatisticas,
    placarA: jogo.placarA + (vencedor === "A" ? 1 : 0), placarB: jogo.placarB + (vencedor === "B" ? 1 : 0),
    rounds: [...jogo.rounds, { numero: jogo.rounds.length + 1, vencedor }],
  };
}

export function montarRoteiro(): Passo[] {
  const sorte = semente(3664);
  const passos: Passo[] = [];
  let escolha = iniciarComCapitaes(JOGADORES, "demo-0", "demo-1");
  let veto = iniciarVeto();
  let jogo: EstadoPartida = { status: "PRONTA", placarA: 0, placarB: 0, estatisticas: [], rounds: [] };
  const anotar = (capitulo: string, status: StatusPartida, esperaMs: number, ranking: EstadoLan["ranking"] = []) =>
    passos.push({ capitulo, esperaMs, estado: { partida: visao(1, status, escolha, veto, jogo), ranking } });

  passos.push({ capitulo: "Espera", esperaMs: 6000, estado: { partida: null, ranking: [] } });
  anotar("Escolha", "ESCOLHA", 2500);
  while (ladoDaVez(escolha)) {
    escolha = escolherJogador(escolha, disponiveis(escolha)[0].steamId);
    if (ladoDaVez(escolha)) anotar("Escolha", "ESCOLHA", 2200);
  }
  anotar("Veto", "VETO", 2500);
  for (const mapa of ["de_nuke", "de_cache", "de_ancient", "de_dust2", "de_anubis", "de_inferno"]) {
    veto = banir(veto, mapa);
    if (ladoDoVeto(veto)) anotar("Veto", "VETO", 2200);
  }
  anotar("Times", "PRONTA", 9000);

  const zerada = (steamId: string, lado: Lado): EstatisticaJogador => ({
    steamId, lado, nickname: JOGADORES.find((j) => j.steamId === steamId)!.nickname, kills: 0, deaths: 0, assists: 0, dano: 0, headshots: 0,
    roundsJogados: 0, k3: 0, k4: 0, k5: 0, clutch1v1: 0, clutch1v2: 0, mvpsRound: 0,
  });
  jogo = { ...jogo, status: "AO_VIVO", estatisticas: [...escolha.timeA.map((id) => zerada(id, "A")), ...escolha.timeB.map((id) => zerada(id, "B"))] };
  anotar("Ao vivo", "AO_VIVO", 6000);
  VENCEDORES.forEach((v, i) => {
    jogo = jogarRound(jogo, v, sorte);
    if (i < VENCEDORES.length - 1) anotar("Ao vivo", "AO_VIVO", 7500);
  });
  jogo = { ...jogo, status: "ENCERRADA" };
  anotar("Final", "ENCERRADA", 60000, montarRanking([jogo]));
  return passos;
}
