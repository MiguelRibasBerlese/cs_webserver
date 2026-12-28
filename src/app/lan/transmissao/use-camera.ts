"use client";
import { useEffect, useRef, useState } from "react";
import { criarCamera } from "@/aplicacao/lan/camera";
import type { LeituraDoJogo } from "@/aplicacao/lan/gsi";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";

/** O 3664-camera.bat move a câmera do CS2 deste computador. */
const PROGRAMA = "http://localhost:3665/";

export type SituacaoDaCamera = "ESPERANDO" | "FILMANDO" | "SEM_FOCO" | "FECHADA";

/** Cada leitura do jogo passa pela câmera, que decide se é hora de trocar de jogador. */
export function useCamera(jogo: LeituraDoJogo<JogoNaTela>, ligada: boolean, comAlto: boolean): SituacaoDaCamera {
  const [situacao, setSituacao] = useState<SituacaoDaCamera>("ESPERANDO");
  const camera = useRef<ReturnType<typeof criarCamera> | null>(null);

  useEffect(() => {
    if (!ligada) { camera.current = null; return; }
    camera.current ??= criarCamera();
    const destino = camera.current(jogo, Date.now(), comAlto);
    if (destino === null) return;
    fetch(PROGRAMA + (Array.isArray(destino) ? `alto/${destino.join("/")}` : `tecla/${destino}`), { method: "POST" })
      .then(async (r) => setSituacao(r.ok && (await r.text()) === "ok" ? "FILMANDO" : "SEM_FOCO"))
      .catch(() => setSituacao("FECHADA"));
  }, [jogo, ligada, comAlto]);

  return situacao;
}
