import { disponiveis, nomeDoTime } from "../../dominio/lan/times.ts";
import type { Escolha } from "../../dominio/lan/tipos";

export const CABECALHO_TOKEN = "X-Lan-Token";

/** JSON que o `matchzy_loadmatch_url` baixa. O endereço dos eventos vai junto, então não depende de arquivo no servidor. */
export function montarConfigMatchzy(dados: { id: number; mapa: string; escolha: Escolha; urlBase: string; token: string }) {
  const { escolha } = dados;
  const nicks = new Map(escolha.jogadores.map((j) => [j.steamId, j.nickname]));
  const elenco = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, nicks.get(id) ?? id]));
  return {
    matchid: dados.id,
    num_maps: 1,
    maplist: [dados.mapa],
    map_sides: [escolha.comecaDeCt ? (escolha.comecaDeCt === "A" ? "team1_ct" : "team2_ct") : "knife"],
    skip_veto: true,
    players_per_team: escolha.timeA.length,
    min_players_to_ready: escolha.timeA.length,
    min_spectators_to_ready: 0,
    team1: { name: nomeDoTime(escolha, "A"), players: elenco(escolha.timeA) },
    team2: { name: nomeDoTime(escolha, "B"), players: elenco(escolha.timeB) },
    // Fora do elenco o MatchZy expulsa. Reservas entram como espectadores.
    spectators: { players: elenco(disponiveis(escolha).map((j) => j.steamId)) },
    cvars: {
      matchzy_remote_log_url: `${dados.urlBase}/api/matchzy/${dados.id}/eventos`,
      matchzy_remote_log_header_key: CABECALHO_TOKEN,
      matchzy_remote_log_header_value: dados.token,
    },
  };
}
