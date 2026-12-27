import { nomeDoTime } from "../../dominio/lan/times.ts";
import type { Escolha, JogadorLan } from "../../dominio/lan/tipos";

export const CABECALHO_TOKEN = "X-Lan-Token";

/** JSON que o `matchzy_loadmatch_url` baixa. O endereço dos eventos vai junto, então não depende de arquivo no servidor. */
export function montarConfigMatchzy(dados: { id: number; mapa: string; escolha: Escolha; cadastrados?: JogadorLan[]; urlBase: string; token: string }) {
  const { escolha } = dados;
  const nicks = new Map(escolha.jogadores.map((j) => [j.steamId, j.nickname]));
  const jogando = new Set([...escolha.timeA, ...escolha.timeB]);
  const deFora = [...(dados.cadastrados ?? []), ...escolha.jogadores].filter((j) => !jogando.has(j.steamId));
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
    // Fora do elenco o MatchZy expulsa. Reservas e a conta que filma, que só precisa do cadastro, entram como espectadores.
    spectators: { players: Object.fromEntries(deFora.map((j) => [j.steamId, j.nickname])) },
    cvars: {
      // Segundos que o rastro das granadas fica na tela de quem assiste.
      sv_grenade_trajectory_time_spectator: "4",
      matchzy_remote_log_url: `${dados.urlBase}/api/matchzy/${dados.id}/eventos`,
      matchzy_remote_log_header_key: CABECALHO_TOKEN,
      matchzy_remote_log_header_value: dados.token,
    },
  };
}
