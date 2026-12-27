import type { EstadoPartida, Lado } from "./tipos";

const outro = (lado: Lado): Lado => (lado === "A" ? "B" : "A");

/** Trocas de lado depois de `jogados` rounds: uma no 12 e, na prorrogação, no meio de cada bloco de 6. É a conta do MatchZy. */
const trocas = (jogados: number) => (jogados < 12 ? 0 : jogados < 27 ? 1 : 2 + Math.floor((jogados - 27) / 6));
const comTrocas = (lado: Lado, jogados: number) => (trocas(jogados) % 2 ? outro(lado) : lado);

/**
 * Time que joga de CT no próximo round. O MatchZy não avisa quem ficou com cada lado depois da faca:
 * a resposta sai do primeiro round, que informa o lado vencedor. Antes disso só existe o lado escolhido no painel.
 */
export function ctAgora(jogo: Pick<EstadoPartida, "rounds" | "placarA" | "placarB">, escolhido: Lado | null): Lado | null {
  const ultimo = jogo.rounds.findLast((r) => r.ct);
  const inicial = ultimo?.ct ? comTrocas(ultimo.ct, ultimo.numero - 1) : escolhido;
  return inicial && comTrocas(inicial, jogo.placarA + jogo.placarB);
}

/** Time que estava de CT, sabendo quem venceu e de que lado. */
export const ctDoRound = (vencedor: Lado, ladoVencedor: "CT" | "TR"): Lado => (ladoVencedor === "CT" ? vencedor : outro(vencedor));
