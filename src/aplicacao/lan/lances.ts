import type { Equipe, JogadorEmJogo, LeituraDoJogo } from "./gsi.ts";
import type { JogoNaTela } from "./leitor.ts";

/** Uma jogada que merece clipe. `inicio` e `fim` são horas do relógio, em milissegundos. */
export interface Lance { jogada: string; nome: string; round: number; inicio: number; fim: number }

const MINIMO_DE_KILLS = 3;
const ANTES_MS = 6000;
const DEPOIS_MS = 4000;
/** Um 3K espalhado pelo round inteiro vira um clipe comprido: fica só o final. */
export const DURACAO_MAXIMA_MS = 45_000;
/** Sem outra kill nesse tempo, a sequência acabou e o clipe já pode sair. */
export const SEM_KILL_MS = 20_000;
/** O vencedor e as últimas kills chegam um pouco depois do fim do round. */
const FECHA_O_ROUND_MS = 1500;
const DESARME_NO_FIM_S = 3;

interface Sequencia { nome: string; total: number; kills: { em: number; naTela: boolean }[]; salvas: number }
interface Sozinho { steamId: string; nome: string; contra: number; desde: number; ate: number; leituras: number; vistas: number }
interface Trecho { jogadas: string[]; nome: string; de: number; ate: number }

const nomeDasKills = (n: number) => (n >= 5 ? "ace" : `${n}k`);

/** Acompanha a partida e devolve os lances que acabaram. Só vale o que a câmera mostrou: o resto não está no vídeo. */
export function criarOlheiro() {
  let sequencias = new Map<string, Sequencia>();
  let sozinhos = new Map<Equipe, Sozinho>();
  let desarme: { steamId: string; nome: string; em: number; restante: number; naTela: boolean } | null = null;
  let round = 0;
  let acabouEm: number | null = null;
  let fechado = false;
  let observadoAntes: string | undefined;

  const zerar = () => { sequencias = new Map(); sozinhos = new Map(); desarme = null; acabouEm = null; fechado = false; };
  const montar = ({ jogadas, nome, de, ate }: Trecho): Lance => {
    const fim = ate + DEPOIS_MS;
    return { jogada: jogadas.join("-"), nome, round, inicio: Math.max(de - ANTES_MS, fim - DURACAO_MAXIMA_MS), fim };
  };
  const daSequencia = (s: Sequencia): Trecho | null => {
    const n = s.kills.length;
    if (n < MINIMO_DE_KILLS || n <= s.salvas || s.kills.filter((k) => k.naTela).length * 2 < n) return null;
    s.salvas = n;
    return { jogadas: [nomeDasKills(n)], nome: s.nome, de: s.kills[0].em, ate: s.kills[n - 1].em };
  };

  const contarKills = (jogadores: JogadorEmJogo[], observado: string | undefined, agora: number) => {
    for (const j of jogadores) {
      const s = sequencias.get(j.steamId);
      // Página aberta no meio do round: as kills de antes não têm vídeo.
      if (!s || j.killsNoRound < s.total) { sequencias.set(j.steamId, { nome: j.nome, total: j.killsNoRound, kills: [], salvas: 0 }); continue; }
      const naTela = j.steamId === observado || j.steamId === observadoAntes;
      for (; s.total < j.killsNoRound; s.total++) s.kills.push({ em: agora, naTela });
    }
  };

  const verSozinhos = (jogadores: JogadorEmJogo[], observado: string | undefined, agora: number) => {
    for (const equipe of ["CT", "TR"] as const) {
      const vivos = jogadores.filter((j) => j.equipe === equipe && j.vida > 0);
      const contra = jogadores.filter((j) => j.equipe !== equipe && j.vida > 0).length;
      const s = sozinhos.get(equipe);
      if (!s && vivos.length === 1 && contra >= 2) sozinhos.set(equipe, { steamId: vivos[0].steamId, nome: vivos[0].nome, contra, desde: agora, ate: agora, leituras: 1, vistas: observado === vivos[0].steamId ? 1 : 0 });
      else if (s && vivos.length === 1) { s.ate = agora; s.leituras++; if (observado === s.steamId) s.vistas++; }
    }
  };

  /** Junta em um clipe só o que o mesmo jogador fez no fim do round. */
  const fechar = (jogo: JogoNaTela): Lance[] => {
    const trechos = new Map<string, Trecho>();
    const juntar = (steamId: string, t: Trecho) => {
      const a = trechos.get(steamId);
      trechos.set(steamId, a ? { ...a, jogadas: [...a.jogadas, ...t.jogadas], de: Math.min(a.de, t.de), ate: Math.max(a.ate, t.ate) } : t);
    };
    const clutch = jogo.vitoria && sozinhos.get(jogo.vitoria.equipe);
    if (clutch && clutch.vistas * 2 >= clutch.leituras) juntar(clutch.steamId, { jogadas: [`clutch-1x${clutch.contra}`], nome: clutch.nome, de: clutch.desde, ate: clutch.ate });
    if (desarme?.naTela && desarme.restante <= DESARME_NO_FIM_S && jogo.vitoria?.motivo === "Bomba desarmada") juntar(desarme.steamId, { jogadas: ["desarme-no-fim"], nome: desarme.nome, de: desarme.em, ate: desarme.em });
    for (const [steamId, s] of sequencias) {
      const t = daSequencia(s);
      if (t) juntar(steamId, t);
    }
    fechado = true;
    return [...trechos.values()].map(montar);
  };

  return (jogo: LeituraDoJogo<JogoNaTela>, agora: number): Lance[] => {
    if (!jogo || jogo.fase === "warmup") return [];
    if (jogo.momento === "COMPRA") {
      const ultimos = acabouEm !== null && !fechado ? fechar(jogo) : [];
      zerar();
      return ultimos;
    }
    if (jogo.momento === "JOGANDO") {
      if (acabouEm !== null) zerar();
      round = jogo.round;
    }
    const jogadores = [...jogo.esquerda.jogadores, ...jogo.direita.jogadores];
    const observado = jogo.observado?.steamId;
    contarKills(jogadores, observado, agora);
    if (jogo.momento === "JOGANDO") {
      verSozinhos(jogadores, observado, agora);
      const quem = jogo.bomba?.desarme?.quem;
      if (quem) desarme = { steamId: quem.steamId, nome: quem.nome, em: agora, restante: jogo.bomba!.restante, naTela: observado === quem.steamId };
    }
    observadoAntes = observado;
    if (jogo.momento === "FIM") {
      acabouEm ??= agora;
      return !fechado && agora - acabouEm >= FECHA_O_ROUND_MS ? fechar(jogo) : [];
    }
    return [...sequencias.values()].flatMap((s) => {
      const parou = s.kills.length > 0 && agora - s.kills[s.kills.length - 1].em >= SEM_KILL_MS;
      const t = parou ? daSequencia(s) : null;
      return t ? [montar(t)] : [];
    });
  };
}

const limpar = (t: string) => t.normalize("NFD").replace(/[^\w-]+/g, "").slice(0, 24);
const dois = (n: number) => String(n).padStart(2, "0");

/** Ex.: `2026-12-28_21h35m08_round-07_Miguel_clutch-1x3-3k.mp4`. Só com letras que o Windows aceita. */
export function nomeDoArquivo({ jogada, nome, round, inicio }: Omit<Lance, "fim">): string {
  const d = new Date(inicio);
  const quando = `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}_${dois(d.getHours())}h${dois(d.getMinutes())}m${dois(d.getSeconds())}`;
  return [quando, round > 0 && `round-${dois(round)}`, limpar(nome), jogada].filter(Boolean).join("_") + ".mp4";
}
