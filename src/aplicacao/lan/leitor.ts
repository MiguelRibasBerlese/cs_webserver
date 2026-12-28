import { lerGsi, type Equipe, type JogadorEmJogo, type JogoAoVivo } from "./gsi.ts";

const COM_KIT = 5;
const SEM_KIT = 10;
/** Tempo do C4 no competitivo. Só dá a escala da barra. */
const PAVIO = 40;
/** O aviso de quem venceu o round aparece antes das estatísticas. */
const ESPERA_DO_PLACAR_MS = 2500;
const PLACAR_CURTO_MS = 8000;
const ROUNDS_DO_PLACAR_LONGO = 5;
/** O HUD volta antes de o round começar. */
const FOLGA_S = 3;

export interface BombaAoVivo {
  restante: number;
  /** Segundos que cabem na barra inteira. */
  escala: number;
  /** O que ainda dá para fazer enquanto ninguém desarma. */
  chance: "DA_TEMPO" | "SO_COM_KIT" | "NAO_DA";
  desarme: { quem: JogadorEmJogo | null; kit: boolean; restante: number; daTempo: boolean } | null;
}
/** `equipe` e `segundos` só existem no tempo tático: na pausa comum o CS2 não diz quem pediu nem quando acaba. */
export interface PausaDoJogo { equipe: Equipe | null; segundos: number | null }
export interface JogoNaTela extends JogoAoVivo { bomba: BombaAoVivo | null; mostrarEstatisticas: boolean; pausa: PausaDoJogo | null }

function lerParada({ momento, relogio: { fase, segundos } }: JogoAoVivo): PausaDoJogo | null {
  if (momento === "FIM") return null;
  if (fase === "paused") return { equipe: null, segundos: null };
  return /^timeout_/.test(fase) ? { equipe: fase === "timeout_ct" ? "CT" : "TR", segundos } : null;
}

/**
 * Lê os pacotes em sequência. Durante o desarme o CS2 troca a contagem da bomba pela do desarme,
 * então a hora da explosão precisa ser lembrada para saber se dá tempo.
 */
export function criarLeitor() {
  let explodeEm: number | null = null;
  let desarme: { steamId: string; kit: boolean; acabaEm: number; escala: number } | null = null;
  let roundAcabouEm: number | null = null;

  const lerBomba = (jogo: JogoAoVivo, agora: number): BombaAoVivo | null => {
    if (!jogo.bombaPlantada) { explodeEm = desarme = null; return null; }
    const { fase, segundos } = jogo.relogio;
    if (fase === "bomb") explodeEm = agora + segundos * 1000;
    if (explodeEm === null) return null; // página aberta no meio do desarme: sem a hora da explosão, não dá para prometer nada
    const restante = Math.max(0, (explodeEm - agora) / 1000);
    const jogadores = [...jogo.esquerda.jogadores, ...jogo.direita.jogadores];

    if (!jogo.desarmando) desarme = null;
    else if (desarme?.steamId !== jogo.desarmando.steamId) {
      const { steamId } = jogo.desarmando;
      const kit = jogadores.find((j) => j.steamId === steamId)?.kit ?? (fase === "defuse" && segundos <= COM_KIT);
      const total = kit ? COM_KIT : SEM_KIT;
      desarme = { steamId, kit, acabaEm: agora + total * 1000, escala: Math.max(total, restante) };
    }
    const temKit = jogadores.some((j) => j.equipe === "CT" && j.kit);
    return {
      restante, escala: desarme?.escala ?? PAVIO,
      chance: restante >= SEM_KIT ? "DA_TEMPO" : restante >= COM_KIT && temKit ? "SO_COM_KIT" : "NAO_DA",
      desarme: desarme && {
        quem: jogadores.find((j) => j.steamId === desarme?.steamId) ?? null, kit: desarme.kit,
        restante: Math.max(0, (desarme.acabaEm - agora) / 1000), daTempo: desarme.acabaEm < explodeEm,
      },
    };
  };

  /** Todo round mostra as estatísticas por alguns segundos; a cada cinco, elas ficam até quase o fim da compra. */
  const lerPausa = (jogo: JogoAoVivo, agora: number): boolean => {
    if (jogo.momento === "FIM") roundAcabouEm ??= agora;
    else if (jogo.momento === "JOGANDO") roundAcabouEm = null;
    const passou = roundAcabouEm === null ? Infinity : agora - roundAcabouEm;
    if (jogo.momento === "FIM") return passou >= ESPERA_DO_PLACAR_MS;
    const jogados = jogo.esquerda.placar + jogo.direita.placar;
    if (jogo.momento !== "COMPRA" || jogados === 0) return false;
    if (/^(timeout|paused)/.test(jogo.relogio.fase)) return true;
    const longo = jogados % ROUNDS_DO_PLACAR_LONGO === 0;
    return jogo.relogio.segundos > FOLGA_S && (longo || passou < ESPERA_DO_PLACAR_MS + PLACAR_CURTO_MS);
  };

  return (bruto: unknown, agora: number): JogoNaTela | null => {
    const jogo = lerGsi(bruto);
    if (!jogo) { explodeEm = desarme = roundAcabouEm = null; return null; }
    return { ...jogo, bomba: lerBomba(jogo, agora), mostrarEstatisticas: lerPausa(jogo, agora), pausa: lerParada(jogo) };
  };
}
