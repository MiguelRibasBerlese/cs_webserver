import { ErroDeEscolha, escolhaCompleta } from "./times.ts";
import type { Escolha, Lado, Veto } from "./tipos";

/** Valor de `mapa` que pede o veto em vez de um mapa direto. */
export const VETO = "veto";

/** Os mapas de bomba do modo Competitivo em dezembro de 2026, com a rotação oficial primeiro. Precisa ser ímpar para os dois times banirem o mesmo número. */
export const MAPAS = [
  "de_mirage", "de_inferno", "de_dust2", "de_nuke", "de_ancient", "de_anubis", "de_cache",
  "de_overpass", "de_train", "de_vertigo", "de_cbble",
] as const;

export const iniciarVeto = (): Veto => ({ mapas: [...MAPAS], banidos: [] });

export const restantes = (veto: Veto): string[] => veto.mapas.filter((m) => !veto.banidos.includes(m));

/** O time B começa, porque o A abriu a escolha de jogadores. */
export const ladoDoBan = (ordem: number): Lado => (ordem % 2 === 0 ? "B" : "A");

export const ladoDoVeto = (veto: Veto): Lado | null => (restantes(veto).length > 1 ? ladoDoBan(veto.banidos.length) : null);

export function banir(veto: Veto, mapa: string): Veto {
  if (!ladoDoVeto(veto)) throw new ErroDeEscolha("O mapa já foi decidido.");
  if (!restantes(veto).includes(mapa)) throw new ErroDeEscolha("Esse mapa não está disponível.");
  return { ...veto, banidos: [...veto.banidos, mapa] };
}

export function desfazerBan(veto: Veto): Veto {
  if (!veto.banidos.length) throw new ErroDeEscolha("Nenhum mapa foi banido ainda.");
  return { ...veto, banidos: veto.banidos.slice(0, -1) };
}

/** Situação e mapa que decorrem das escolhas feitas. O mapa fica vazio enquanto o veto não termina. */
export function situacaoAntesDoJogo(escolha: Escolha, veto: Veto | null, mapaDireto: string): { status: "ESCOLHA" | "VETO" | "PRONTA"; mapa: string } {
  const decidido = veto ? (ladoDoVeto(veto) ? "" : restantes(veto)[0]) : mapaDireto;
  if (!escolhaCompleta(escolha)) return { status: "ESCOLHA", mapa: decidido };
  return { status: decidido ? "PRONTA" : "VETO", mapa: decidido };
}
