import type { JogadorEmJogo } from "./gsi.ts";

type Vetor = [number, number, number];
/** Posição da câmera livre, inclinação e direção, na ordem do `spec_goto`. */
export type Alto = [number, number, number, number, number];

/** Mapas com andares sobrepostos: de cima só aparece telhado. */
const FECHADOS = new Set(["de_nuke", "de_vertigo"]);
/** Quem está a até essa distância faz parte do mesmo lance. */
const RAIO = 1300;
const ALTURA = 1100;
const INCLINACAO = 65;
/** Norte para cima, como no radar. */
const DIRECAO = 90;

export const daParaVerDeCima = (mapa: string) => !FECHADOS.has(mapa);

/** Enquadra de cima o ponto com mais gente, dando preferência a onde os dois times se encontram. */
export function enquadrarDeCima(vivos: JogadorEmJogo[]): Alto | null {
  const comPosicao = vivos.filter((j): j is JogadorEmJogo & { posicao: Vetor } => j.posicao !== null);
  let melhor: { nota: number; grupo: Vetor[] } | null = null;
  for (const c of comPosicao) {
    const grupo = comPosicao.filter((j) => Math.hypot(j.posicao[0] - c.posicao[0], j.posicao[1] - c.posicao[1]) <= RAIO);
    const ct = grupo.filter((j) => j.equipe === "CT").length;
    const nota = grupo.length + 3 * Math.min(ct, grupo.length - ct);
    if (!melhor || nota > melhor.nota) melhor = { nota, grupo: grupo.map((j) => j.posicao) };
  }
  if (!melhor || melhor.grupo.length < 3) return null;
  const media = (i: number) => melhor.grupo.reduce((s, p) => s + p[i], 0) / melhor.grupo.length;
  // Recua para o ponto cair no meio da tela, e não na borda de baixo.
  const recuo = ALTURA / Math.tan((INCLINACAO * Math.PI) / 180);
  return [Math.round(media(0)), Math.round(media(1) - recuo), Math.round(media(2) + ALTURA), INCLINACAO, DIRECAO];
}
