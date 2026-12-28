import type { Escolha, Lado } from "./tipos";

/** O que o servidor conta no registro (log) e não vem nos eventos do MatchZy. */
export interface Sala {
  /** Quem já digitou .ready. */
  prontos: string[];
  /** `lado` nulo quando foi o organizador ou não dá para saber. */
  pausa: { lado: Lado | null } | null;
  /** Último pedido de pausa no chat, para dizer de quem ela é. */
  pedido: { lado: Lado; em: number } | null;
}
export type FatoDaSala =
  | { tipo: "PRONTO"; steamId: string; sim: boolean }
  | { tipo: "TIME_PRONTO"; steamId: string }
  | { tipo: "MAPA_CARREGANDO" }
  | { tipo: "PEDIU_PAUSA"; steamId: string }
  | { tipo: "PAUSA"; ligada: boolean };

export const SALA_VAZIA: Sala = { prontos: [], pausa: null, pedido: null };
/** Pedido mais velho que isso foi recusado pelo servidor: a pausa de agora é de outra pessoa. */
const PEDIDO_VALE_MS = 10_000;

const ladoDe = (e: Escolha, steamId: string): Lado | null => (e.timeA.includes(steamId) ? "A" : e.timeB.includes(steamId) ? "B" : null);

export function aplicarFato(sala: Sala, fato: FatoDaSala, escolha: Escolha, agora: number): Sala {
  if (fato.tipo === "MAPA_CARREGANDO") return SALA_VAZIA; // o MatchZy também esquece quem estava pronto
  if (fato.tipo === "PAUSA") {
    if (!fato.ligada) return { ...sala, pausa: null, pedido: null };
    const recente = sala.pedido && agora - sala.pedido.em <= PEDIDO_VALE_MS;
    return { ...sala, pausa: { lado: recente ? sala.pedido!.lado : null }, pedido: null };
  }
  const lado = ladoDe(escolha, fato.steamId);
  if (!lado) return sala; // reservas e a conta que filma não contam
  if (fato.tipo === "PEDIU_PAUSA") return { ...sala, pedido: { lado, em: agora } };
  const quem = fato.tipo === "TIME_PRONTO" ? escolha[lado === "A" ? "timeA" : "timeB"] : [fato.steamId];
  const outros = sala.prontos.filter((id) => !quem.includes(id));
  return { ...sala, prontos: fato.tipo === "PRONTO" && !fato.sim ? outros : [...outros, ...quem] };
}
