import type { Escolha, JogadorLan, Lado } from "./tipos";

export const MAXIMO_POR_TIME = 5;

export class ErroDeEscolha extends Error {}

/** Vagas em quadra. Quem sobra (ímpar ou acima de 10) assiste como espectador. */
export function vagasPorTime(totalJogadores: number): number {
  return Math.min(MAXIMO_POR_TIME, Math.floor(totalJogadores / 2));
}

export function escolhaCompleta(escolha: Escolha): boolean {
  const vagas = vagasPorTime(escolha.jogadores.length);
  return escolha.timeA.length === vagas && escolha.timeB.length === vagas;
}

/** Ordem A, B, B, A, A, B, B, A: quem escolhe depois é compensado com duas seguidas. */
export function ladoDaVez(escolha: Escolha): Lado | null {
  if (escolhaCompleta(escolha)) return null;
  const escolhasFeitas = escolha.timeA.length + escolha.timeB.length - 2;
  return Math.floor((escolhasFeitas + 1) / 2) % 2 === 0 ? "A" : "B";
}

export function disponiveis(escolha: Escolha): JogadorLan[] {
  const escalados = new Set([...escolha.timeA, ...escolha.timeB]);
  return escolha.jogadores.filter((jogador) => !escalados.has(jogador.steamId));
}

function validarLista(jogadores: JogadorLan[]): void {
  if (jogadores.length < 2) throw new ErroDeEscolha("Marque pelo menos 2 jogadores.");
  if (new Set(jogadores.map((j) => j.steamId)).size !== jogadores.length) {
    throw new ErroDeEscolha("Há jogador repetido na lista.");
  }
}

export function iniciarComCapitaes(jogadores: JogadorLan[], capitaoA: string, capitaoB: string): Escolha {
  validarLista(jogadores);
  const presentes = new Set(jogadores.map((j) => j.steamId));
  if (capitaoA === capitaoB || !presentes.has(capitaoA) || !presentes.has(capitaoB)) {
    throw new ErroDeEscolha("Escolha dois capitães diferentes entre os presentes.");
  }
  return { jogadores, timeA: [capitaoA], timeB: [capitaoB] };
}

export function escolherJogador(escolha: Escolha, steamId: string): Escolha {
  const vez = ladoDaVez(escolha);
  if (!vez) throw new ErroDeEscolha("Os times já estão completos.");
  if (!disponiveis(escolha).some((j) => j.steamId === steamId)) {
    throw new ErroDeEscolha("Esse jogador não está disponível.");
  }
  return vez === "A"
    ? { ...escolha, timeA: [...escolha.timeA, steamId] }
    : { ...escolha, timeB: [...escolha.timeB, steamId] };
}

/** O sorteador vem de fora para o domínio continuar determinístico em teste. */
export function sortear(jogadores: JogadorLan[], aleatorio: () => number): Escolha {
  validarLista(jogadores);
  const ordem = jogadores.map((j) => j.steamId);
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  const vagas = vagasPorTime(jogadores.length);
  return { jogadores, timeA: ordem.slice(0, vagas), timeB: ordem.slice(vagas, vagas * 2) };
}

/** Troca dois jogadores de time. Cada um assume a posição do outro, inclusive a de capitão. */
export function trocarJogadores(escolha: Escolha, a: string, b: string): Escolha {
  const ladoDe = (id: string) => (escolha.timeA.includes(id) ? "A" : escolha.timeB.includes(id) ? "B" : null);
  if (!ladoDe(a) || !ladoDe(b) || ladoDe(a) === ladoDe(b)) throw new ErroDeEscolha("Escolha um jogador de cada time.");
  const trocar = (ids: string[]) => ids.map((id) => (id === a ? b : id === b ? a : id));
  return { ...escolha, timeA: trocar(escolha.timeA), timeB: trocar(escolha.timeB) };
}

/** Ordem em que cada um entrou no time, com os capitães primeiro. */
export function ordemDeEntrada(escolha: Escolha): { steamId: string; lado: Lado }[] {
  const ordem: { steamId: string; lado: Lado }[] = [];
  const total = escolha.timeA.length + escolha.timeB.length;
  let [a, b] = [0, 0];
  while (ordem.length < total) {
    // Capitães (A, B) e depois a mesma ordem de `ladoDaVez`: A, B, B, A, A, B, B, A.
    const n = ordem.length;
    const lado: Lado = n < 2 ? (n === 0 ? "A" : "B") : Math.floor((n - 1) / 2) % 2 === 0 ? "A" : "B";
    const usarA = lado === "A" ? a < escolha.timeA.length : b >= escolha.timeB.length;
    ordem.push(usarA ? { steamId: escolha.timeA[a++], lado: "A" } : { steamId: escolha.timeB[b++], lado: "B" });
  }
  return ordem;
}

export function nomeDoTime(escolha: Escolha, lado: Lado): string {
  const capitao = (lado === "A" ? escolha.timeA : escolha.timeB)[0];
  const nickname = escolha.jogadores.find((j) => j.steamId === capitao)?.nickname ?? "";
  // O MatchZy remove caracteres especiais; limpar aqui mantém site e servidor iguais.
  const limpo = nickname.replace(/[^\p{L}0-9 _-]/gu, "").trim();
  return `Time ${limpo || lado}`;
}
