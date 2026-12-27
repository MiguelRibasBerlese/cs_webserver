export type Lado = "A" | "B";
export type ModoEscolha = "CAPITAES" | "SORTEIO" | "EQUILIBRIO";
export type StatusPartida = "ESCOLHA" | "VETO" | "PRONTA" | "AO_VIVO" | "ENCERRADA" | "CANCELADA";

export interface JogadorLan {
  steamId: string;
  nickname: string;
  avatarUrl: string | null;
}

/** O primeiro steamId de cada time é o capitão. */
export interface Escolha {
  jogadores: JogadorLan[];
  timeA: string[];
  timeB: string[];
  /** Time que começa de CT. Sem valor, a faca decide. */
  comecaDeCt?: Lado;
}

/** Os bans são alternados: a posição em `banidos` diz quem baniu. */
export interface Veto {
  mapas: string[];
  banidos: string[];
}

export interface EstatisticaJogador {
  steamId: string;
  nickname: string;
  lado: Lado;
  kills: number;
  deaths: number;
  assists: number;
  dano: number;
  headshots: number;
  roundsJogados: number;
  danoUtilitario: number;
  cegados: number;
  k2: number;
  k3: number;
  k4: number;
  k5: number;
  clutch1v1: number;
  clutch1v2: number;
  mvpsRound: number;
}

export interface RoundJogado {
  numero: number;
  vencedor: Lado;
  /** Time que jogou de CT neste round. Falta nas partidas gravadas antes deste campo. */
  ct?: Lado;
  /** Quem mais causou dano no round. Falta quando um evento se perdeu. */
  destaque?: DestaqueDoRound;
}

export interface DestaqueDoRound {
  steamId: string;
  kills: number;
  dano: number;
}

export interface EstadoPartida {
  status: StatusPartida;
  placarA: number;
  placarB: number;
  estatisticas: EstatisticaJogador[];
  rounds: RoundJogado[];
}

export type EventoPartida =
  | { tipo: "INICIO" }
  | { tipo: "ROUND"; placarA: number; placarB: number; estatisticas: EstatisticaJogador[]; ladoVencedor?: "CT" | "TR" }
  | { tipo: "FIM"; placarA: number; placarB: number };
