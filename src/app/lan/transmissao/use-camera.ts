"use client";
import { useEffect, useRef, useState } from "react";
import { criarCamera } from "@/aplicacao/lan/camera";
import { criarCaminho } from "@/aplicacao/lan/caminho";
import type { LeituraDoJogo } from "@/aplicacao/lan/gsi";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";

/** O 3664-camera.bat move a câmera do CS2 deste computador. */
const PROGRAMA = "http://localhost:3665/";

export type SituacaoDaCamera = "ESPERANDO" | "FILMANDO" | "SEM_FOCO" | "FECHADA";

const pedir = (ordem: string) => fetch(PROGRAMA + ordem, { method: "POST" });

/** Cada leitura do jogo passa pela câmera, que decide se é hora de trocar de jogador. */
export function useCamera(jogo: LeituraDoJogo<JogoNaTela>, ligada: boolean, comAlto: boolean): SituacaoDaCamera {
  const [situacao, setSituacao] = useState<SituacaoDaCamera>("ESPERANDO");
  const camera = useRef<ReturnType<typeof criarCamera> | null>(null);
  const caminho = useRef<ReturnType<typeof criarCaminho> | null>(null);

  useEffect(() => {
    if (!ligada) { camera.current = null; return; }
    camera.current ??= criarCamera();
    const rota = (caminho.current ??= criarCaminho());
    if (jogo) rota.ver(jogo.observado?.tecla ?? null);
    const destino = camera.current(jogo, Date.now(), comAlto);
    if (destino === null) return;
    const ordem = Array.isArray(destino) ? `alto/${destino.join("/")}` : `tecla/${destino}`;
    const enviar = async () => {
      const { caminho: por, religar } = rota.escolher(destino, Date.now());
      let r = await pedir(por === "ARQUIVO" ? `arquivo/${ordem}` : ordem);
      if (por === "ARQUIVO" && !r.ok) { rota.recusado(Date.now()); r = await pedir(ordem); }
      setSituacao(r.ok && (await r.text()) === "ok" ? "FILMANDO" : "SEM_FOCO");
      if (religar) await pedir("religar");
    };
    enviar().catch(() => setSituacao("FECHADA"));
  }, [jogo, ligada, comAlto]);

  return situacao;
}
