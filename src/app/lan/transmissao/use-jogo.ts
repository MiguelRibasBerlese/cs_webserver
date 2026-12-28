"use client";
import { useEffect, useState } from "react";
import type { LeituraDoJogo } from "@/aplicacao/lan/gsi";
import { criarLeitor, type JogoNaTela } from "@/aplicacao/lan/leitor";

/** O programa do PC espectador só atende neste computador. */
const PONTE = "http://localhost:3664/estado";
const INTERVALO_MS = 100;
const NOVA_TENTATIVA_MS = 1500;
/** O CS2 escreve várias vezes por segundo durante a partida; muito tempo calado é jogo fechado ou travado. */
const VALIDADE_MS = 15000;

export type SituacaoDaPonte = "PROCURANDO" | "SEM_CS2" | "RECEBENDO";

export function useJogo(ligado: boolean): { jogo: LeituraDoJogo<JogoNaTela>; ponte: SituacaoDaPonte } {
  const [leitura, setLeitura] = useState<{ jogo: LeituraDoJogo<JogoNaTela>; ponte: SituacaoDaPonte }>({ jogo: undefined, ponte: "PROCURANDO" });

  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    const lerJogo = criarLeitor();
    let id: ReturnType<typeof setTimeout>;
    const ler = async () => {
      let espera = INTERVALO_MS;
      try {
        const r = await fetch(PONTE, { cache: "no-store" });
        const { idadeMs, dados } = (await r.json()) as { idadeMs: number; dados: unknown };
        const recente = idadeMs >= 0 && idadeMs < VALIDADE_MS;
        if (vivo) setLeitura({ jogo: recente ? lerJogo(dados, Date.now() - idadeMs) : undefined, ponte: recente ? "RECEBENDO" : "SEM_CS2" });
      } catch {
        espera = NOVA_TENTATIVA_MS;
        if (vivo) setLeitura({ jogo: undefined, ponte: "PROCURANDO" });
      }
      if (vivo) id = setTimeout(ler, espera);
    };
    void ler();
    return () => { vivo = false; clearTimeout(id); };
  }, [ligado]);

  return leitura;
}
