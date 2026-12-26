import type { LinhaRanking } from "./pontuacao";

export const TIERS = ["S", "A", "B", "C", "D"] as const;
export type Tier = (typeof TIERS)[number];

/** Avaliação do grupo sobre cada jogador. É privada: só o organizador vê. */
export interface Forca {
  /** Level da Gamers Club já corrigido para o nível real, de 1 a 20. */
  nivel: number | null;
  tier: Tier | null;
  hltv: number | null;
}

/** Level assumido para quem o organizador ainda não avaliou. */
export const NIVEL_PADRAO = 17;
const AJUSTE_MAXIMO = 3;
/** Com 40 rounds (umas duas partidas), o desempenho na LAN vale metade do ajuste. */
const ROUNDS_PARA_METADE = 40;

/** Converte o HLTV Rating para a escala de level: reta ajustada a jogadores com as duas medidas. */
const nivelPeloHltv = (hltv: number) => 16.5 + 16.8 * (hltv - 1.063);

/** Level e HLTV têm o mesmo peso. As partidas da LAN corrigem o resultado em até 3 levels. */
export function calcularForca(f: Forca | undefined, lan: Pick<LinhaRanking, "nota" | "rounds"> | undefined, notaMedia: number): number {
  const medidas = [f?.nivel ?? null, f?.hltv == null ? null : nivelPeloHltv(f.hltv)].filter((m) => m !== null);
  const base = medidas.length ? medidas.reduce((a, b) => a + b, 0) / medidas.length : NIVEL_PADRAO;
  if (!lan || notaMedia <= 0) return base;
  const desvio = Math.max(-AJUSTE_MAXIMO, Math.min(AJUSTE_MAXIMO, 10 * (lan.nota / notaMedia - 1)));
  return base + desvio * (lan.rounds / (lan.rounds + ROUNDS_PARA_METADE));
}

export interface Perfil { forca: number; tier: Tier | null }

export function montarPerfis(ids: string[], forcas: Map<string, Forca>, ranking: LinhaRanking[]): Map<string, Perfil> {
  const media = ranking.length ? ranking.reduce((s, l) => s + l.nota, 0) / ranking.length : 0;
  return new Map(ids.map((id) => {
    const f = forcas.get(id);
    return [id, { forca: calcularForca(f, ranking.find((l) => l.steamId === id), media), tier: f?.tier ?? null }];
  }));
}
