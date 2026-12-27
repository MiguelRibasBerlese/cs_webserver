import type { LinhaPlacar, PartidaVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";

export type Momento =
  | { tipo: "MAPA"; mapa: string }
  | { tipo: "INICIO" }
  | { tipo: "LADOS" }
  | { tipo: "SORTEIO" }
  | { tipo: "ESCOLHA"; lado: Lado; jogador: LinhaPlacar }
  | { tipo: "ROUND"; lado: Lado; numero: number; destaque: { jogador: LinhaPlacar; kills: number } | null };

/** Rounds para vencer na regra padrão do CS2 (24 no tempo normal). */
const PARA_VENCER = 13;

const todos = (p: PartidaVisao) => [...p.A.jogadores, ...p.B.jogadores];

/** Kills que cada um fez entre duas leituras do placar. */
export function ganhosDeKill(antes: PartidaVisao, agora: PartidaVisao): Record<string, number> {
  const anteriores = new Map(todos(antes).map((j) => [j.steamId, j.kills]));
  return Object.fromEntries(todos(agora).map((j) => [j.steamId, j.kills - (anteriores.get(j.steamId) ?? 0)]).filter(([, n]) => Number(n) > 0));
}

/** Só conta quando entrou um jogador: duas escolhas entre leituras não dá para apresentar uma por uma. */
function quemEntrou(antes: PartidaVisao, agora: PartidaVisao): { lado: Lado; jogador: LinhaPlacar } | null {
  const novos = (["A", "B"] as const).flatMap((lado) => agora[lado].jogadores.filter((j) => !antes[lado].jogadores.some((x) => x.steamId === j.steamId)).map((jogador) => ({ lado, jogador })));
  return novos.length === 1 ? novos[0] : null;
}

/** O que merece uma animação de tela cheia, na ordem em que passa. O mapa decidido fecha a fila, venha do veto ou da escolha direta. Só anuncia round quando exatamente um foi somado: pulo ou volta de placar não vira festa. */
export function detectarMomentos(antes: PartidaVisao | null, agora: PartidaVisao | null): Momento[] {
  if (!agora) return [];
  // Montar outros times mantém o mapa: ele já foi revelado.
  const jaRevelado = antes?.status === "PRONTA" && antes.mapa === agora.mapa;
  const mapa: Momento[] = agora.status === "PRONTA" && !jaRevelado ? [{ tipo: "MAPA", mapa: agora.mapa }] : [];
  if (antes?.id !== agora.id) return agora.modo !== "CAPITAES" && (agora.status === "VETO" || agora.status === "PRONTA") ? [{ tipo: "SORTEIO" }, ...mapa] : mapa;
  const escolhido = antes.status === "ESCOLHA" ? quemEntrou(antes, agora) : null;
  if (escolhido) return [{ tipo: "ESCOLHA", ...escolhido }, ...mapa];
  if (antes.status !== "PRONTA" && agora.status === "PRONTA") return mapa;
  if (antes.status === "PRONTA" && agora.status === "AO_VIVO") return [{ tipo: "INICIO" }];
  if (antes.status !== "AO_VIVO" || agora.status !== "AO_VIVO") return [];

  const lados: Momento[] = antes.ct && agora.ct && antes.ct !== agora.ct ? [{ tipo: "LADOS" }] : [];
  const dA = agora.A.placar - antes.A.placar;
  const dB = agora.B.placar - antes.B.placar;
  if (!((dA === 1 && dB === 0) || (dA === 0 && dB === 1))) return lados;
  const lado: Lado = dA === 1 ? "A" : "B";
  const ganhos = ganhosDeKill(antes, agora);
  const melhor = [...agora[lado].jogadores].sort((x, y) => (ganhos[y.steamId] ?? 0) - (ganhos[x.steamId] ?? 0))[0];
  const kills = melhor ? (ganhos[melhor.steamId] ?? 0) : 0;
  return [{ tipo: "ROUND", lado, numero: agora.A.placar + agora.B.placar, destaque: kills >= 2 ? { jogador: melhor, kills } : null }, ...lados];
}

/** Frase curta embaixo do nome do time: match point vale mais que sequência. */
export function situacaoDoTime(p: PartidaVisao, lado: Lado): string | null {
  if (p.status !== "AO_VIVO") return null;
  if (p[lado].placar === PARA_VENCER - 1) return "Match point";
  let seguidos = 0;
  for (let i = p.rounds.length - 1; i >= 0 && p.rounds[i].vencedor === lado; i--) seguidos++;
  return seguidos >= 3 ? `${seguidos} rounds seguidos` : null;
}
