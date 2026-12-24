import type { EstadoPartida, EstatisticaJogador, EventoPartida, RoundJogado } from "./tipos";

/**
 * Regras forçadas pelo MatchZy 0.8.15, a versão instalada no servidor:
 * - `winner.team` do round é quem está na frente, não quem venceu: o vencedor sai da diferença de placar.
 * - quem desconecta some da lista: a última estatística conhecida é preservada.
 * - `map_result` e o último `round_end` são enviados em paralelo e podem chegar trocados.
 */
export function aplicarEvento(estado: EstadoPartida, evento: EventoPartida): EstadoPartida {
  if (estado.status === "CANCELADA" || estado.status === "ESCOLHA") return estado;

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
    rounds: registrarRound(estado.rounds, evento.placarA, evento.placarB),
  };
}

function mesclar(anteriores: EstatisticaJogador[], novas: EstatisticaJogador[]): EstatisticaJogador[] {
  const presentes = new Set(novas.map((n) => n.steamId));
  return [...novas, ...anteriores.filter((a) => !presentes.has(a.steamId))];
}

/** Um round restaurado volta o placar: tudo a partir dele é descartado e regravado. */
function registrarRound(rounds: RoundJogado[], placarA: number, placarB: number): RoundJogado[] {
  const numero = placarA + placarB;
  if (numero === 0) return [];
  const anteriores = rounds.filter((r) => r.numero < numero);
  const vitoriasA = anteriores.filter((r) => r.vencedor === "A").length;
  // Com um evento perdido no meio não dá para saber quem venceu: melhor omitir do que inventar.
  if (anteriores.length !== numero - 1) return anteriores;
  return [...anteriores, { numero, vencedor: placarA > vitoriasA ? "A" : "B" }];
}
