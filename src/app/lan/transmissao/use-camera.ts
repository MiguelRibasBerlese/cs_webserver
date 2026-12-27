"use client";
import { useEffect, useRef, useState } from "react";
import { criarCamera } from "@/aplicacao/lan/camera";
import type { LeituraDoJogo } from "@/aplicacao/lan/gsi";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";

/** O 3664-camera.bat aperta a tecla no CS2 deste computador. */
const TECLADO = "http://localhost:3665/tecla/";

export type SituacaoDaCamera = "ESPERANDO" | "FILMANDO" | "SEM_FOCO" | "FECHADA";

/** Cada leitura do jogo passa pela câmera, que decide se é hora de trocar de jogador. */
export function useCamera(jogo: LeituraDoJogo<JogoNaTela>, ligada: boolean): SituacaoDaCamera {
  const [situacao, setSituacao] = useState<SituacaoDaCamera>("ESPERANDO");
  const camera = useRef<ReturnType<typeof criarCamera> | null>(null);

  useEffect(() => {
    if (!ligada) { camera.current = null; return; }
    camera.current ??= criarCamera();
    const tecla = camera.current(jogo, Date.now());
    if (tecla === null) return;
    fetch(TECLADO + tecla, { method: "POST" })
      .then(async (r) => setSituacao(r.ok && (await r.text()) === "ok" ? "FILMANDO" : "SEM_FOCO"))
      .catch(() => setSituacao("FECHADA"));
  }, [jogo, ligada]);

  return situacao;
}
