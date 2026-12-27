"use client";
import { useEffect, useMemo, useState } from "react";
import { lerGsi } from "@/aplicacao/lan/gsi";
import { montarRoteiro } from "../../demo/roteiro";
import { FotoMapa } from "../../mapas";
import { Palco } from "../palco";
import { simularGsi } from "../simulacao";

const INTERVALO_MS = 200;

export function DemonstracaoDaTransmissao() {
  const estado = useMemo(() => montarRoteiro().find((p) => p.estado.partida?.status === "AO_VIVO")!.estado, []);
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    // `?segundo=30` abre a simulação naquele ponto.
    const comeco = Number(new URLSearchParams(window.location.search).get("segundo")) || 0;
    const inicio = performance.now();
    const id = setInterval(() => setSegundos(comeco + (performance.now() - inicio) / 1000), INTERVALO_MS);
    return () => clearInterval(id);
  }, []);
  const partida = estado.partida!;
  const jogo = lerGsi(simularGsi(partida, segundos));
  return (
    <Palco
      estado={estado} jogo={jogo}
      filme={<><FotoMapa mapa={partida.mapa} className="filme" /><p className="selo">Simulação: aqui entra o vídeo do jogo</p></>}
    />
  );
}
