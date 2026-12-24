import type { LinhaPlacar, PartidaVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";

export type Momento =
  | { tipo: "MAPA"; mapa: string }
  | { tipo: "INICIO" }
  | { tipo: "ROUND"; lado: Lado; numero: number; destaque: { jogador: LinhaPlacar; kills: number } | null };

/** Rounds para vencer na regra padrão do CS2 (24 no tempo normal). */
const PARA_VENCER = 13;

const todos = (p: PartidaVisao) => [...p.A.jogadores, ...p.B.jogadores];

/** Kills que cada um fez entre duas leituras do placar. */
export function ganhosDeKill(antes: PartidaVisao, agora: PartidaVisao): Record<string, number> {
  const anteriores = new Map(todos(antes).map((j) => [j.steamId, j.kills]));
  return Object.fromEntries(todos(agora).map((j) => [j.steamId, j.kills - (anteriores.get(j.steamId) ?? 0)]).filter(([, n]) => Number(n) > 0));
}

/** O que merece uma animação de tela cheia. Só anuncia round quando exatamente um foi somado: pulo ou volta de placar não vira festa. */
export function detectarMomento(antes: PartidaVisao | null, agora: PartidaVisao | null): Momento | null {
  if (!antes || !agora || antes.id !== agora.id) return null;
  if (antes.status === "VETO" && agora.status === "PRONTA") return { tipo: "MAPA", mapa: agora.mapa };
  if (antes.status === "PRONTA" && agora.status === "AO_VIVO") return { tipo: "INICIO" };
  if (antes.status !== "AO_VIVO" || agora.status !== "AO_VIVO") return null;

  const dA = agora.A.placar - antes.A.placar;
  const dB = agora.B.placar - antes.B.placar;
  if (!((dA === 1 && dB === 0) || (dA === 0 && dB === 1))) return null;
  const lado: Lado = dA === 1 ? "A" : "B";
  const ganhos = ganhosDeKill(antes, agora);
  const melhor = [...agora[lado].jogadores].sort((x, y) => (ganhos[y.steamId] ?? 0) - (ganhos[x.steamId] ?? 0))[0];
  const kills = melhor ? (ganhos[melhor.steamId] ?? 0) : 0;
  return { tipo: "ROUND", lado, numero: agora.A.placar + agora.B.placar, destaque: kills >= 2 ? { jogador: melhor, kills } : null };
}

/** Frase curta embaixo do nome do time: match point vale mais que sequência. */
export function situacaoDoTime(p: PartidaVisao, lado: Lado): string | null {
  if (p.status !== "AO_VIVO") return null;
  if (p[lado].placar === PARA_VENCER - 1) return "Match point";
  let seguidos = 0;
  for (let i = p.rounds.length - 1; i >= 0 && p.rounds[i].vencedor === lado; i--) seguidos++;
  return seguidos >= 3 ? `${seguidos} rounds seguidos` : null;
}
