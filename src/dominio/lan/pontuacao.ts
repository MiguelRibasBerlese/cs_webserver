import type { EstadoPartida, EstatisticaJogador, Lado } from "./tipos";

/** Pesos da nota por round. Só usa campos que o MatchZy realmente preenche. */
export const PESOS = {
  kill: 1,
  assist: 0.4,
  death: -0.5,
  danoPor100: 1,
  k3: 0.5,
  k4: 1,
  k5: 2,
  clutch1v1: 0.5,
  clutch1v2: 1.5,
  mvpRound: 0.3,
} as const;

export function calcularNota(e: EstatisticaJogador): number {
  if (e.roundsJogados === 0) return 0;
  const pontos =
    e.kills * PESOS.kill +
    e.assists * PESOS.assist +
    e.deaths * PESOS.death +
    (e.dano / 100) * PESOS.danoPor100 +
    e.k3 * PESOS.k3 +
    e.k4 * PESOS.k4 +
    e.k5 * PESOS.k5 +
    e.clutch1v1 * PESOS.clutch1v1 +
    e.clutch1v2 * PESOS.clutch1v2 +
    e.mvpsRound * PESOS.mvpRound;
  return pontos / e.roundsJogados;
}

export function calcularAdr(e: Pick<EstatisticaJogador, "dano" | "roundsJogados">): number {
  return e.roundsJogados === 0 ? 0 : e.dano / e.roundsJogados;
}

export function calcularHs(e: Pick<EstatisticaJogador, "headshots" | "kills">): number {
  return e.kills === 0 ? 0 : (e.headshots / e.kills) * 100;
}

export function ladoVencedor(placarA: number, placarB: number): Lado | null {
  if (placarA === placarB) return null;
  return placarA > placarB ? "A" : "B";
}

/** MVP: maior nota do time vencedor. No empate, a maior nota da partida. */
export function elegerMvp(estado: EstadoPartida): EstatisticaJogador | null {
  const vencedor = ladoVencedor(estado.placarA, estado.placarB);
  const candidatos = estado.estatisticas.filter((e) => vencedor === null || e.lado === vencedor);
  return [...candidatos].sort((a, b) => calcularNota(b) - calcularNota(a) || b.dano - a.dano)[0] ?? null;
}

export interface LinhaRanking {
  steamId: string;
  nickname: string;
  avatarUrl: string | null;
  partidas: number;
  vitorias: number;
  mvps: number;
  kills: number;
  deaths: number;
  assists: number;
  hs: number;
  rounds: number;
  adr: number;
  nota: number;
}

export function montarRanking(partidas: EstadoPartida[], fotos: Map<string, string | null> = new Map()): LinhaRanking[] {
  const acumulado = new Map<string, { total: EstatisticaJogador; partidas: number; vitorias: number; mvps: number }>();
  for (const partida of partidas) {
    const vencedor = ladoVencedor(partida.placarA, partida.placarB);
    const mvp = elegerMvp(partida)?.steamId;
    for (const e of partida.estatisticas) {
      const atual = acumulado.get(e.steamId);
      acumulado.set(e.steamId, {
        total: atual ? somar(atual.total, e) : e,
        partidas: (atual?.partidas ?? 0) + 1,
        vitorias: (atual?.vitorias ?? 0) + (e.lado === vencedor ? 1 : 0),
        mvps: (atual?.mvps ?? 0) + (e.steamId === mvp ? 1 : 0),
      });
    }
  }
  return [...acumulado.values()]
    .map(({ total, ...resto }) => ({
      steamId: total.steamId,
      nickname: total.nickname,
      kills: total.kills,
      deaths: total.deaths,
      assists: total.assists,
      hs: calcularHs(total),
      rounds: total.roundsJogados,
      avatarUrl: fotos.get(total.steamId) ?? null,
      adr: calcularAdr(total),
      nota: calcularNota(total),
      ...resto,
    }))
    .sort((a, b) => b.nota - a.nota);
}

/** Líder em nota entre quem jogou pelo menos metade das partidas de quem mais jogou. Uma partida boa isolada não basta. */
export function elegerMvpDoCampeonato(ranking: LinhaRanking[]): LinhaRanking | null {
  const minimo = Math.max(0, ...ranking.map((l) => l.partidas)) / 2;
  return ranking.filter((l) => l.partidas >= minimo).sort((a, b) => b.nota - a.nota)[0] ?? null;
}

function somar(a: EstatisticaJogador, b: EstatisticaJogador): EstatisticaJogador {
  return {
    steamId: b.steamId,
    nickname: b.nickname,
    lado: b.lado,
    kills: a.kills + b.kills,
    deaths: a.deaths + b.deaths,
    assists: a.assists + b.assists,
    dano: a.dano + b.dano,
    headshots: a.headshots + b.headshots,
    roundsJogados: a.roundsJogados + b.roundsJogados,
    danoUtilitario: a.danoUtilitario + b.danoUtilitario,
    cegados: a.cegados + b.cegados,
    k2: a.k2 + b.k2,
    k3: a.k3 + b.k3,
    k4: a.k4 + b.k4,
    k5: a.k5 + b.k5,
    clutch1v1: a.clutch1v1 + b.clutch1v1,
    clutch1v2: a.clutch1v2 + b.clutch1v2,
    mvpsRound: a.mvpsRound + b.mvpsRound,
  };
}
