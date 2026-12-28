import type { Alto } from "./alto.ts";

/**
 * Por onde a ordem chega ao CS2. O ARQUIVO é lido pelo próprio jogo e não mexe em nenhuma janela.
 * A JANELA põe o CS2 na frente por um instante para apertar a tecla: funciona sempre, mas trava o vídeo.
 */
export type Caminho = "ARQUIVO" | "JANELA";

/** O jogo lê o arquivo cinco vezes por segundo e avisa a troca logo depois. */
const PRAZO_MS = 1200;
/** Espera antes de tentar o arquivo de novo: a cada falha seguida, mais longa. */
const DESCANSO_MS = [5000, 60_000, 600_000];
const ENTRE_RELIGADAS_MS = 60_000;

/** Usa o arquivo enquanto a câmera obedece. Se ela não obedece, passa para a janela e pede para religar a leitura. */
export function criarCaminho() {
  let pendente: { tecla: number | null; em: number } | null = null;
  let falhas = 0;
  let descansaAte = 0;
  let religouEm = -Infinity;

  return {
    /** `observado` é a tecla de quem está na tela, ou nulo com a câmera no alto. */
    ver(observado: number | null): void {
      if (pendente && pendente.tecla === observado) { pendente = null; falhas = 0; }
    },
    escolher(destino: number | Alto, agora: number): { caminho: Caminho; religar: boolean } {
      if (pendente && agora - pendente.em >= PRAZO_MS) {
        descansaAte = agora + DESCANSO_MS[Math.min(falhas, DESCANSO_MS.length - 1)];
        falhas++;
        pendente = null;
      }
      if (agora >= descansaAte) {
        pendente = { tecla: Array.isArray(destino) ? null : destino, em: agora };
        return { caminho: "ARQUIVO", religar: false };
      }
      const religar = agora - religouEm >= ENTRE_RELIGADAS_MS;
      if (religar) religouEm = agora;
      return { caminho: "JANELA", religar };
    },
    /** O programa aberto é antigo e não conhece o arquivo. */
    recusado(agora: number): void { pendente = null; falhas = DESCANSO_MS.length; descansaAte = agora + DESCANSO_MS.at(-1)!; },
  };
}
