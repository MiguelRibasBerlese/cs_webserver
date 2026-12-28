import { montarVisao, type EstadoLan } from "@/aplicacao/lan/visao";
import { destaqueDoRound } from "@/dominio/lan/partida";
import { elegerMvpDoCampeonato, montarRanking } from "@/dominio/lan/pontuacao";
import { disponiveis, escolherJogador, iniciarComCapitaes, sortear, ladoDaVez } from "@/dominio/lan/times";
import { SALA_VAZIA, type Sala } from "@/dominio/lan/sala";
import type { Escolha, EstadoPartida, EstatisticaJogador, Lado, ModoEscolha, StatusPartida, Veto } from "@/dominio/lan/tipos";
import { banir, iniciarVeto, ladoDoVeto, restantes } from "@/dominio/lan/veto";

/** Números inventados com semente fixa: a demonstração é sempre igual. */
const NICKS = ["Mgl", "jvr", "For", "Brn", "ggt", "Guimarreta", "BBz", "Rogerinho", "junao o entry", "znn"];
const JOGADORES = NICKS.map((nickname, i) => ({ steamId: `demo-${i}`, nickname, avatarUrl: null }));
/** 13 a 10: sequência, virada e match point aparecem no caminho. */
const VENCEDORES = "BABBAAAABABBABAABBABAAA".split("").slice(0, 23) as Lado[];

const ROUND_DA_PAUSA = 4;

export interface Passo { capitulo: string; estado: EstadoLan; esperaMs: number }

function semente(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const visao = (id: number, status: StatusPartida, escolha: Escolha, veto: Veto, jogo: EstadoPartida, modo: ModoEscolha = "CAPITAES", sala: Sala = SALA_VAZIA) =>
  montarVisao({ ...jogo, id, status, modo, mapa: ladoDoVeto(veto) ? "" : restantes(veto)[0], escolha, veto, sala });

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
    for (const [e, n] of feitos) { if (n === 2) e.k2++; if (n === 3) e.k3++; if (n === 4) e.k4++; if (n === 5) e.k5++; }
    return [...feitos].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const lado = (l: Lado) => estatisticas.filter((e) => e.lado === l);
  const perdedor: Lado = vencedor === "A" ? "B" : "A";
  const melhor = abater(lado(vencedor), lado(perdedor), 5);
  abater(lado(perdedor), lado(vencedor), Math.floor(sorte() * 5));
  if (melhor) melhor.mvpsRound++;
  const comTroca: Lado = jogo.rounds.length < 12 ? "B" : "A";
  const destaque = destaqueDoRound(jogo.estatisticas, estatisticas) ?? undefined;
  return {
    status: "AO_VIVO", estatisticas,
    placarA: jogo.placarA + (vencedor === "A" ? 1 : 0), placarB: jogo.placarB + (vencedor === "B" ? 1 : 0),
    rounds: [...jogo.rounds, { numero: jogo.rounds.length + 1, vencedor, ct: comTroca, destaque }],
  };
}

export function montarRoteiro(): Passo[] {
  const sorte = semente(3664);
  const passos: Passo[] = [];
  let escolha = iniciarComCapitaes(JOGADORES, "demo-0", "demo-1");
  let veto = iniciarVeto();
  let jogo: EstadoPartida = { status: "PRONTA", placarA: 0, placarB: 0, estatisticas: [], rounds: [] };
  const anotar = (capitulo: string, status: StatusPartida, esperaMs: number, ranking: EstadoLan["ranking"] = [], sala = SALA_VAZIA) =>
    passos.push({ capitulo, esperaMs, estado: { partida: visao(1, status, escolha, veto, jogo, "CAPITAES", sala), ranking, mvpCampeonato: elegerMvpDoCampeonato(ranking) } });

  passos.push({ capitulo: "Espera", esperaMs: 6000, estado: { partida: null, ranking: [], mvpCampeonato: null } });
  const sorteada = sortear(JOGADORES, sorte);
  passos.push({ capitulo: "Sorteio", esperaMs: 10500, estado: { partida: visao(2, "VETO", sorteada, veto, jogo, "EQUILIBRIO"), ranking: [], mvpCampeonato: null } });
  anotar("Escolha", "ESCOLHA", 3000);
  while (ladoDaVez(escolha)) {
    escolha = escolherJogador(escolha, disponiveis(escolha)[0].steamId);
    if (ladoDaVez(escolha)) anotar("Escolha", "ESCOLHA", 3400);
  }
  anotar("Veto", "VETO", 4200);
  for (const mapa of ["de_vertigo", "de_overpass", "de_cbble", "de_train", "de_nuke", "de_cache", "de_ancient", "de_dust2", "de_anubis", "de_inferno"]) {
    veto = banir(veto, mapa);
    if (ladoDoVeto(veto)) anotar("Veto", "VETO", 3000);
  }
  anotar("Mapa", "PRONTA", 13000);
  const chegada = [3, 0, 7, 5, 1, 9, 2, 8, 4, 6].map((i) => JOGADORES[i].steamId);
  chegada.forEach((_, i) => anotar("Prontos", "PRONTA", i < chegada.length - 1 ? 700 : 3000, [], { ...SALA_VAZIA, prontos: chegada.slice(0, i + 1) }));

  const zerada = (steamId: string, lado: Lado): EstatisticaJogador => ({
    steamId, lado, nickname: JOGADORES.find((j) => j.steamId === steamId)!.nickname, kills: 0, deaths: 0, assists: 0, dano: 0, headshots: 0,
    roundsJogados: 0, danoUtilitario: 0, cegados: 0, k2: 0, k3: 0, k4: 0, k5: 0, clutch1v1: 0, clutch1v2: 0, mvpsRound: 0,
  });
  jogo = { ...jogo, status: "AO_VIVO", estatisticas: [...escolha.timeA.map((id) => zerada(id, "A")), ...escolha.timeB.map((id) => zerada(id, "B"))] };
  // Uma partida anterior, para o ranking e o MVP do campeonato terem o que somar.
  const anterior = [...VENCEDORES].reverse().reduce((j, v) => jogarRound(j, v, sorte), jogo);
  anotar("Ao vivo", "AO_VIVO", 6000);
  VENCEDORES.forEach((v, i) => {
    jogo = jogarRound(jogo, v, sorte);
    if (i < VENCEDORES.length - 1) anotar("Ao vivo", "AO_VIVO", 7500);
    if (i === ROUND_DA_PAUSA) {
      anotar("Pausa", "AO_VIVO", 7000, [], { ...SALA_VAZIA, pausa: { lado: "B" } });
      anotar("Ao vivo", "AO_VIVO", 2000);
    }
  });
  jogo = { ...jogo, status: "ENCERRADA" };
  anotar("Final", "ENCERRADA", 90000, montarRanking([{ ...anterior, status: "ENCERRADA" }, jogo]));
  return passos;
}
