import { calcularAdr, calcularHs, calcularNota, elegerMvp, montarRanking, type LinhaRanking } from "../../dominio/lan/pontuacao";
import { disponiveis, ladoDaVez, nomeDoTime } from "../../dominio/lan/times";
import { ladoDoBan, ladoDoVeto } from "../../dominio/lan/veto";
import type { JogadorLan, Lado, ModoEscolha, RoundJogado, StatusPartida } from "../../dominio/lan/tipos";
import { listarEncerradas, partidaMaisRecente } from "../../infra/lan/repositorio";

export interface LinhaPlacar extends JogadorLan {
  kills: number; deaths: number; assists: number; adr: number; hs: number; mvpsRound: number; nota: number;
}
export interface TimeVisao { nome: string; placar: number; jogadores: LinhaPlacar[] }
export interface VetoVisao { vez: Lado | null; mapas: { mapa: string; banidoPor: Lado | null }[] }
export interface PartidaVisao {
  id: number; status: StatusPartida; modo: ModoEscolha; mapa: string;
  vez: Lado | null; disponiveis: JogadorLan[]; A: TimeVisao; B: TimeVisao; rounds: RoundJogado[];
  veto: VetoVisao | null;
  mvp: (LinhaPlacar & { lado: Lado }) | null;
}
export interface EstadoLan { partida: PartidaVisao | null; ranking: LinhaRanking[] }

/** Tudo aqui é público (vai para o telão). Nunca incluir token, senha ou comando. */
export async function obterEstado(): Promise<EstadoLan> {
  const [atual, encerradas] = await Promise.all([partidaMaisRecente(), listarEncerradas()]);
  const ranking = montarRanking(encerradas);
  if (!atual) return { partida: null, ranking };

  const { escolha } = atual;
  const linha = (steamId: string): LinhaPlacar => {
    const cadastro = escolha.jogadores.find((j) => j.steamId === steamId);
    const e = atual.estatisticas.find((x) => x.steamId === steamId);
    return {
      steamId, nickname: cadastro?.nickname ?? e?.nickname ?? steamId, avatarUrl: cadastro?.avatarUrl ?? null,
      kills: e?.kills ?? 0, deaths: e?.deaths ?? 0, assists: e?.assists ?? 0, mvpsRound: e?.mvpsRound ?? 0,
      adr: e ? calcularAdr(e) : 0, hs: e ? calcularHs(e) : 0, nota: e ? calcularNota(e) : 0,
    };
  };
  const time = (lado: Lado, ids: string[]): TimeVisao => {
    const jogadores = ids.map(linha);
    if (atual.estatisticas.length) jogadores.sort((a, b) => b.nota - a.nota);
    return { nome: nomeDoTime(escolha, lado), placar: lado === "A" ? atual.placarA : atual.placarB, jogadores };
  };
  const { veto } = atual;
  const visaoDoVeto = veto && {
    vez: ladoDoVeto(veto),
    mapas: veto.mapas.map((mapa) => {
      const ordem = veto.banidos.indexOf(mapa);
      return { mapa, banidoPor: ordem < 0 ? null : ladoDoBan(ordem) };
    }),
  };
  const mvp = atual.status === "ENCERRADA" ? elegerMvp(atual) : null;
  return {
    partida: {
      id: atual.id, status: atual.status, modo: atual.modo, mapa: atual.mapa, rounds: atual.rounds, veto: visaoDoVeto,
      vez: ladoDaVez(escolha), disponiveis: disponiveis(escolha),
      A: time("A", escolha.timeA), B: time("B", escolha.timeB),
      mvp: mvp && { ...linha(mvp.steamId), lado: mvp.lado },
    },
    ranking,
  };
}
