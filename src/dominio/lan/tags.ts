import { calcularAdr, calcularHs, ladoVencedor } from "./pontuacao.ts";
import type { EstadoPartida, EstatisticaJogador, Lado } from "./tipos";

export interface Tag { id: string; nome: string; motivo: string }
export interface Destaque { id: string; titulo: string; texto: string; steamId: string | null }

interface Regra {
  id: string;
  nome: string;
  valor: (e: EstatisticaJogador) => number;
  minimo: number;
  /** Feito raro passa na frente de quem só ficou acima da média. */
  bonus?: number;
  motivo: (e: EstatisticaJogador) => string;
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const clutches = (e: EstatisticaJogador) => e.clutch1v1 + e.clutch1v2;
const multikills = (e: EstatisticaJogador) => e.k2 + e.k3 + e.k4 + e.k5;

/** Só usa campos que o MatchZy 0.8.15 preenche de verdade. */
const REGRAS: Regra[] = [
  { id: "ace", nome: "Ace", valor: (e) => e.k5, minimo: 1, bonus: 10, motivo: (e) => contar(e.k5, "ace", "aces") },
  { id: "quadra", nome: "Quase ace", valor: (e) => e.k4, minimo: 1, bonus: 2, motivo: (e) => contar(e.k4, "round de 4 kills", "rounds de 4 kills") },
  { id: "clutch", nome: "Sangue frio", valor: (e) => clutches(e) + e.clutch1v2, minimo: 1, bonus: 0.5, motivo: (e) => contar(clutches(e), "clutch vencido", "clutches vencidos") },
  { id: "matador", nome: "Matador", valor: (e) => e.kills, minimo: 1, motivo: (e) => contar(e.kills, "kill", "kills") },
  { id: "trator", nome: "Trator", valor: calcularAdr, minimo: 1, motivo: (e) => `${Math.round(calcularAdr(e))} de dano por round` },
  { id: "aguia", nome: "Olho de águia", valor: (e) => (e.kills >= 5 ? calcularHs(e) : 0), minimo: 1, motivo: (e) => `${Math.round(calcularHs(e))}% de headshot` },
  { id: "garcom", nome: "Garçom", valor: (e) => e.assists, minimo: 1, motivo: (e) => contar(e.assists, "assistência", "assistências") },
  { id: "granadeiro", nome: "Granadeiro", valor: (e) => e.danoUtilitario, minimo: 1, motivo: (e) => `${e.danoUtilitario} de dano com granadas` },
  { id: "flash", nome: "Apaga a luz", valor: (e) => e.cegados, minimo: 1, motivo: (e) => contar(e.cegados, "inimigo cegado", "inimigos cegados") },
  { id: "decisivo", nome: "Decisivo", valor: (e) => e.mvpsRound, minimo: 1, motivo: (e) => `MVP de ${contar(e.mvpsRound, "round", "rounds")}` },
  { id: "combo", nome: "Combo", valor: multikills, minimo: 1, motivo: (e) => contar(multikills(e), "round com 2 ou mais kills", "rounds com 2 ou mais kills") },
  { id: "sobrevivente", nome: "Duro de matar", valor: (e) => Math.max(0, e.roundsJogados - e.deaths), minimo: 1, motivo: (e) => `Sobreviveu a ${contar(e.roundsJogados - e.deaths, "round", "rounds")}` },
];

/**
 * Uma tag por jogador, sem repetir: cada um leva aquilo em que mais se afastou da média da partida.
 * Quem ficou abaixo da média não leva a tag: "Trator" com 7 de dano por round vira piada.
 * O motivo mostra o número da pessoa, sem dizer que ela foi a melhor, porque o líder pode ter levado outra tag.
 */
export function distribuirTags(estatisticas: EstatisticaJogador[]): Map<string, Tag> {
  const emJogo = estatisticas.filter((e) => e.roundsJogados > 0);
  const opcoes = REGRAS.flatMap((regra) => {
    const valores = emJogo.map(regra.valor);
    const media = valores.reduce((a, b) => a + b, 0) / (valores.length || 1);
    const desvio = Math.sqrt(valores.reduce((s, v) => s + (v - media) ** 2, 0) / (valores.length || 1)) || 1;
    return emJogo.flatMap((e, i) =>
      valores[i] >= regra.minimo && valores[i] >= media ? [{ regra, e, pontos: (valores[i] - media) / desvio + (regra.bonus ?? 0) }] : []);
  }).sort((a, b) => b.pontos - a.pontos);

  const tags = new Map<string, Tag>();
  const usadas = new Set<string>();
  for (const { regra, e } of opcoes) {
    if (tags.has(e.steamId) || usadas.has(regra.id)) continue;
    usadas.add(regra.id);
    tags.set(e.steamId, { id: regra.id, nome: regra.nome, motivo: regra.motivo(e) });
  }
  for (const e of emJogo) {
    if (!tags.has(e.steamId)) tags.set(e.steamId, { id: "guerreiro", nome: "Guerreiro", motivo: `${contar(e.roundsJogados, "round", "rounds")} em quadra` });
  }
  return tags;
}

/** Até três fatos da partida. O que não aconteceu fica de fora. */
export function levantarDestaques(p: EstadoPartida, nomes: { A: string; B: string; jogador: (steamId: string) => string }): Destaque[] {
  const destaques: Destaque[] = [];

  const melhor = p.rounds.flatMap((r) => (r.destaque ? [{ numero: r.numero, ...r.destaque }] : [])).sort((a, b) => b.kills - a.kills || b.dano - a.dano)[0];
  if (melhor && melhor.kills >= 2) {
    destaques.push({ id: "melhor-round", titulo: "Melhor round", steamId: melhor.steamId, texto: `${nomes.jogador(melhor.steamId)} fez ${melhor.kills} kills e ${melhor.dano} de dano no round ${melhor.numero}.` });
  }

  let sequencia = { lado: "A" as Lado, tamanho: 0 };
  let atual = sequencia;
  let numeroAnterior = 0;
  for (const r of p.rounds) {
    const continua = r.vencedor === atual.lado && r.numero === numeroAnterior + 1;
    atual = { lado: r.vencedor, tamanho: continua ? atual.tamanho + 1 : 1 };
    if (atual.tamanho > sequencia.tamanho) sequencia = atual;
    numeroAnterior = r.numero;
  }
  if (sequencia.tamanho >= 3) {
    destaques.push({ id: "sequencia", titulo: "Maior sequência", steamId: null, texto: `${nomes[sequencia.lado]} venceu ${sequencia.tamanho} rounds seguidos.` });
  }

  const vencedor = ladoVencedor(p.placarA, p.placarB);
  const completa = p.rounds.length === p.placarA + p.placarB;
  if (vencedor && completa) {
    let [saldo, pior, placar] = [0, 0, ""];
    let [a, b] = [0, 0];
    for (const r of p.rounds) {
      if (r.vencedor === "A") a++;
      else b++;
      saldo = vencedor === "A" ? a - b : b - a;
      if (saldo < pior) [pior, placar] = [saldo, vencedor === "A" ? `${a} a ${b}` : `${b} a ${a}`];
    }
    if (pior <= -3) destaques.push({ id: "virada", titulo: "Virada", steamId: null, texto: `${nomes[vencedor]} perdia por ${placar} e ganhou a partida.` });
  }
  return destaques;
}
