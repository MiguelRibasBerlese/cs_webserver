import { NIVEL_PADRAO, TIERS, type Perfil } from "./forca.ts";
import { ErroDeEscolha, sortear } from "./times.ts";
import type { Escolha, JogadorLan } from "./tipos";

export type Par = [string, string];
export interface Restricoes {
  juntos?: Par[];
  separados?: Par[];
  /** Divisão anterior: a nova precisa mudar mais do que um par. */
  anterior?: Pick<Escolha, "timeA" | "timeB"> | null;
}

/** Diferença de tier pesa menos do que um level inteiro na soma. */
const PESO_TIER = 0.75;
/** Entre divisões quase iguais, sorteia: o resultado não fica sempre o mesmo. */
const FOLGA = 0.5;
const PADRAO: Perfil = { forca: NIVEL_PADRAO, tier: null };

/** Um jogador muito forte decide mais do que o level mostra. */
const pesoReal = (forca: number) => forca + Math.max(0, forca - 17) * 0.25;

function custo(a: string[], b: string[], perfil: (id: string) => Perfil): number {
  const soma = (ids: string[]) => ids.reduce((s, id) => s + pesoReal(perfil(id).forca), 0);
  const contar = (ids: string[], tier: string) => ids.filter((id) => perfil(id).tier === tier).length;
  const composicao = TIERS.reduce((s, t) => s + Math.abs(contar(a, t) - contar(b, t)), 0);
  return Math.abs(soma(a) - soma(b)) + composicao * PESO_TIER;
}

function divisoes(ids: string[], vagas: number): string[][] {
  if (vagas === 0) return [[]];
  return ids.flatMap((id, i) => divisoes(ids.slice(i + 1), vagas - 1).map((resto) => [id, ...resto]));
}

/** Compara todas as divisões possíveis: com 10 jogadores são 126. */
export function equilibrar(jogadores: JogadorLan[], perfis: Map<string, Perfil>, r: Restricoes, aleatorio: () => number): Escolha {
  const base = sortear(jogadores, aleatorio);
  const [primeiro, ...outros] = [...base.timeA, ...base.timeB];
  const perfil = (id: string) => perfis.get(id) ?? PADRAO;
  const mesmoTime = (a: string[], [x, y]: Par) => a.includes(x) === a.includes(y);
  const emQuadra = new Set([primeiro, ...outros]);
  const valem = (pares: Par[] = []) => pares.filter(([x, y]) => x !== y && emQuadra.has(x) && emQuadra.has(y));
  const [juntos, separados] = [valem(r.juntos), valem(r.separados)];

  // O primeiro fica sempre no A, para não contar a mesma divisão duas vezes.
  const opcoes = divisoes(outros, base.timeA.length - 1)
    .map((resto) => [primeiro, ...resto])
    .filter((a) => juntos.every((p) => mesmoTime(a, p)) && separados.every((p) => !mesmoTime(a, p)))
    .map((timeA) => {
      const timeB = outros.filter((id) => !timeA.includes(id));
      return { timeA, timeB, custo: custo(timeA, timeB, perfil) };
    });
  if (!opcoes.length) throw new ErroDeEscolha("Não há divisão que respeite todos os pedidos de juntar e separar.");

  const repetidos = (a: string[]) => {
    const comuns = (time: string[] = []) => a.filter((id) => time.includes(id)).length;
    return Math.max(comuns(r.anterior?.timeA), comuns(r.anterior?.timeB));
  };
  const diferentes = opcoes.filter((o) => repetidos(o.timeA) < base.timeA.length - 1);
  const candidatas = diferentes.length ? diferentes : opcoes;
  const menor = Math.min(...candidatas.map((o) => o.custo));
  const boas = candidatas.filter((o) => o.custo <= menor + FOLGA);
  const { timeA, timeB } = boas[Math.floor(aleatorio() * boas.length)];
  // O mais forte de cada time vem primeiro e dá nome a ele.
  const ordenar = (ids: string[]) => [...ids].sort((x, y) => perfil(y).forca - perfil(x).forca);
  return aleatorio() < 0.5
    ? { jogadores, timeA: ordenar(timeA), timeB: ordenar(timeB) }
    : { jogadores, timeA: ordenar(timeB), timeB: ordenar(timeA) };
}

export function resumirEquilibrio(escolha: Pick<Escolha, "timeA" | "timeB">, perfis: Map<string, Perfil>) {
  const resumo = (ids: string[]) => {
    const soma = ids.reduce((s, id) => s + (perfis.get(id) ?? PADRAO).forca, 0);
    return { soma, media: ids.length ? soma / ids.length : 0 };
  };
  const [A, B] = [resumo(escolha.timeA), resumo(escolha.timeB)];
  return { A, B, diferenca: Math.abs(A.soma - B.soma) };
}
