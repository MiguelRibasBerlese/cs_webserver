import { calcularAdr, calcularHs, calcularNota, elegerMvp, type LinhaRanking } from "../../dominio/lan/pontuacao.ts";
import { distribuirTags, levantarDestaques, type Destaque, type Tag } from "../../dominio/lan/tags.ts";
import { disponiveis, ladoDaVez, nomeDoTime, ordemDeEntrada } from "../../dominio/lan/times.ts";
import { ctAgora } from "../../dominio/lan/lados.ts";
import { ladoDoBan, ladoDoVeto } from "../../dominio/lan/veto.ts";
import type { Sala } from "../../dominio/lan/sala";
import type { Escolha, EstadoPartida, JogadorLan, Lado, ModoEscolha, RoundJogado, StatusPartida, Veto } from "../../dominio/lan/tipos";

export interface PartidaCompleta extends EstadoPartida {
  id: number;
  modo: ModoEscolha;
  mapa: string;
  escolha: Escolha;
  veto: Veto | null;
  sala: Sala;
}

export interface LinhaPlacar extends JogadorLan {
  kills: number; deaths: number; assists: number; adr: number; hs: number; mvpsRound: number; nota: number;
  /** Só existe com a partida encerrada. */
  tag: Tag | null;
}
export interface TimeVisao { nome: string; placar: number; jogadores: LinhaPlacar[] }
export interface VetoVisao { vez: Lado | null; mapas: { mapa: string; banidoPor: Lado | null }[] }
export interface PartidaVisao {
  id: number; status: StatusPartida; modo: ModoEscolha; mapa: string;
  vez: Lado | null; disponiveis: JogadorLan[]; A: TimeVisao; B: TimeVisao; rounds: RoundJogado[];
  veto: VetoVisao | null;
  /** Time que está de CT, ou que vai começar. Nulo enquanto a faca não decide e depois do fim. */
  ct: Lado | null;
  ordem: { steamId: string; lado: Lado }[];
  /** MVP desta partida. O do campeonato fica em `mvpCampeonato`. */
  mvp: (LinhaPlacar & { lado: Lado }) | null;
  destaques: Destaque[];
  /** Quem já deu .ready. Fica vazio se o servidor não envia o registro. */
  prontos: string[];
  pausa: { lado: Lado | null } | null;
}
export interface EstadoLan { partida: PartidaVisao | null; ranking: LinhaRanking[]; mvpCampeonato: LinhaRanking | null }
export interface EstatisticasLan { ranking: LinhaRanking[]; mvpCampeonato: LinhaRanking | null; partidas: PartidaVisao[] }

/** Tudo aqui é público (vai para o telão). Nunca incluir token, senha, comando, level ou tier. */
export function montarVisao(p: PartidaCompleta): PartidaVisao {
  const { escolha, veto } = p;
  const encerrada = p.status === "ENCERRADA";
  const tags = encerrada ? distribuirTags(p.estatisticas) : null;
  const linha = (steamId: string): LinhaPlacar => {
    const cadastro = escolha.jogadores.find((j) => j.steamId === steamId);
    const e = p.estatisticas.find((x) => x.steamId === steamId);
    return {
      steamId, nickname: cadastro?.nickname ?? e?.nickname ?? steamId, avatarUrl: cadastro?.avatarUrl ?? null,
      kills: e?.kills ?? 0, deaths: e?.deaths ?? 0, assists: e?.assists ?? 0, mvpsRound: e?.mvpsRound ?? 0,
      adr: e ? calcularAdr(e) : 0, hs: e ? calcularHs(e) : 0, nota: e ? calcularNota(e) : 0,
      tag: tags?.get(steamId) ?? null,
    };
  };
  const time = (lado: Lado, ids: string[]): TimeVisao => {
    const jogadores = ids.map(linha);
    if (p.estatisticas.length) jogadores.sort((a, b) => b.nota - a.nota);
    return { nome: nomeDoTime(escolha, lado), placar: lado === "A" ? p.placarA : p.placarB, jogadores };
  };
  const [A, B] = [time("A", escolha.timeA), time("B", escolha.timeB)];
  const mvp = encerrada ? elegerMvp(p) : null;
  return {
    id: p.id, status: p.status, modo: p.modo, mapa: p.mapa, rounds: p.rounds, A, B,
    vez: ladoDaVez(escolha), disponiveis: disponiveis(escolha), ordem: ordemDeEntrada(escolha),
    ct: encerrada ? null : ctAgora(p, escolha.comecaDeCt ?? null),
    veto: veto && {
      vez: ladoDoVeto(veto),
      mapas: veto.mapas.map((mapa) => {
        const ordem = veto.banidos.indexOf(mapa);
        return { mapa, banidoPor: ordem < 0 ? null : ladoDoBan(ordem) };
      }),
    },
    prontos: p.status === "PRONTA" ? p.sala.prontos.filter((id) => escolha.timeA.includes(id) || escolha.timeB.includes(id)) : [],
    pausa: p.status === "AO_VIVO" ? p.sala.pausa : null,
    mvp: mvp && { ...linha(mvp.steamId), lado: mvp.lado },
    destaques: encerrada ? levantarDestaques(p, { A: A.nome, B: B.nome, jogador: (id) => linha(id).nickname }) : [],
  };
}
