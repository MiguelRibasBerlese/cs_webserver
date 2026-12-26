import { montarPerfis } from "../../dominio/lan/forca";
import { montarRanking } from "../../dominio/lan/pontuacao";
import { listarEncerradas, listarForcas } from "../../infra/lan/repositorio";

/** Força de cada um: level, tier e HLTV do grupo, corrigidos pelas partidas da LAN. Só para o organizador. */
export async function obterPerfis(ids: string[]) {
  const [forcas, encerradas] = await Promise.all([listarForcas(), listarEncerradas()]);
  const porId = new Map(forcas.map((f) => [f.steamId, f]));
  const semAvaliacao = ids.filter((id) => porId.get(id)?.nivel == null && porId.get(id)?.hltv == null);
  return { perfis: montarPerfis(ids, porId, montarRanking(encerradas)), semAvaliacao };
}
