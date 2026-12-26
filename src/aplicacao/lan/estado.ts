import { elegerMvpDoCampeonato, montarRanking } from "../../dominio/lan/pontuacao";
import { listarEncerradas, partidaMaisRecente } from "../../infra/lan/repositorio";
import { montarVisao, type EstadoLan, type EstatisticasLan, type PartidaCompleta } from "./visao";

export type { EstadoLan, EstatisticasLan, LinhaPlacar, PartidaVisao, TimeVisao, VetoVisao } from "./visao";

function resumirCampeonato(encerradas: PartidaCompleta[]) {
  const fotos = new Map(encerradas.flatMap((p) => p.escolha.jogadores.map((j) => [j.steamId, j.avatarUrl] as const)));
  const ranking = montarRanking(encerradas, fotos);
  return { ranking, mvpCampeonato: elegerMvpDoCampeonato(ranking) };
}

export async function obterEstado(): Promise<EstadoLan> {
  const [atual, encerradas] = await Promise.all([partidaMaisRecente(), listarEncerradas()]);
  return { partida: atual && montarVisao(atual), ...resumirCampeonato(encerradas) };
}

/** Partidas encerradas, da mais nova para a mais antiga. */
export async function obterEstatisticas(): Promise<EstatisticasLan> {
  const encerradas = await listarEncerradas();
  return { ...resumirCampeonato(encerradas), partidas: encerradas.map(montarVisao).reverse() };
}
