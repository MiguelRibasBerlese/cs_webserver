import { ErroDeEscolha } from "./times.ts";
import { ctDoRound } from "./lados.ts";
import type { DestaqueDoRound, EstadoPartida, EstatisticaJogador, EventoPartida, RoundJogado } from "./tipos";

/**
 * Regras forçadas pelo MatchZy 0.8.15, a versão instalada no servidor:
 * - `winner.team` do round é quem está na frente, não quem venceu: o vencedor sai da diferença de placar.
 * - quem desconecta some da lista: a última estatística conhecida é preservada.
 * - `map_result` e o último `round_end` são enviados em paralelo e podem chegar trocados.
 */
export function aplicarEvento(estado: EstadoPartida, evento: EventoPartida): EstadoPartida {
  if (["CANCELADA", "ESCOLHA", "VETO"].includes(estado.status)) return estado;

  if (evento.tipo === "INICIO") {
    return estado.status === "ENCERRADA"
      ? estado
      : { status: "AO_VIVO", placarA: 0, placarB: 0, estatisticas: [], rounds: [] };
  }

  if (evento.tipo === "FIM") {
    if (estado.status === "ENCERRADA") return estado;
    return { ...estado, status: "ENCERRADA", placarA: evento.placarA, placarB: evento.placarB };
  }

  const encerrada = estado.status === "ENCERRADA";
  const mesmoPlacar = evento.placarA === estado.placarA && evento.placarB === estado.placarB;
  if (encerrada && !mesmoPlacar) return estado;

  return {
    status: encerrada ? "ENCERRADA" : "AO_VIVO",
    placarA: evento.placarA,
    placarB: evento.placarB,
    estatisticas: mesclar(estado.estatisticas, evento.estatisticas),
    rounds: registrarRound(estado, evento),
  };
}

function mesclar(anteriores: EstatisticaJogador[], novas: EstatisticaJogador[]): EstatisticaJogador[] {
  const presentes = new Set(novas.map((n) => n.steamId));
  return [...novas, ...anteriores.filter((a) => !presentes.has(a.steamId))];
}

/** Um round restaurado volta o placar: tudo a partir dele é descartado e regravado. */
function registrarRound(estado: EstadoPartida, evento: Extract<EventoPartida, { tipo: "ROUND" }>): RoundJogado[] {
  const { rounds } = estado;
  const { placarA, placarB } = evento;
  const numero = placarA + placarB;
  // Round empatado repete o placar: o último round decidido continua como estava.
  const mesmoPlacar = placarA === estado.placarA && placarB === estado.placarB;
  if (mesmoPlacar && rounds.at(-1)?.numero === numero) return rounds;
  if (numero === 0) return [];
  const anteriores = rounds.filter((r) => r.numero < numero);
  const vitoriasA = anteriores.filter((r) => r.vencedor === "A").length;
  // Com um evento perdido no meio não dá para saber quem venceu: melhor omitir do que inventar.
  if (anteriores.length !== numero - 1) return anteriores;
  const destaque = destaqueDoRound(estado.estatisticas, evento.estatisticas);
  const vencedor = placarA > vitoriasA ? "A" : "B";
  return [...anteriores, { numero, vencedor, ...(evento.ladoVencedor && { ct: ctDoRound(vencedor, evento.ladoVencedor) }), ...(destaque && { destaque }) }];
}

/** Cancelada depois de começar: os dados continuam guardados e ela pode voltar ao ranking. */
export const podeContar = (e: EstadoPartida): boolean => e.status === "CANCELADA" && e.estatisticas.length > 0 && e.placarA + e.placarB > 0;

export function contarNoRanking<P extends EstadoPartida>(partida: P): P {
  if (!podeContar(partida)) throw new ErroDeEscolha("Esta partida não tem rounds para contar.");
  return { ...partida, status: "ENCERRADA" };
}

/** O MatchZy só manda totais: o que aconteceu no round é a diferença entre dois eventos seguidos. */
export function destaqueDoRound(antes: EstatisticaJogador[], depois: EstatisticaJogador[]): DestaqueDoRound | null {
  const doRound = depois.flatMap((d) => {
    const a = antes.find((x) => x.steamId === d.steamId);
    if (d.roundsJogados !== (a?.roundsJogados ?? 0) + 1) return []; // evento perdido ou round restaurado
    return [{ steamId: d.steamId, kills: d.kills - (a?.kills ?? 0), dano: d.dano - (a?.dano ?? 0) }];
  });
  const melhor = doRound.filter((x) => x.kills >= 0 && x.dano > 0).sort((a, b) => b.dano - a.dano || b.kills - a.kills)[0];
  return melhor ?? null;
}
