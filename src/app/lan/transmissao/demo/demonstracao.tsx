"use client";
import { useEffect, useMemo, useState } from "react";
import { lerGsi } from "@/aplicacao/lan/gsi";
import { montarRoteiro } from "../../demo/roteiro";
import { FotoMapa } from "../../mapas";
import { Palco } from "../palco";
import { simularGsi } from "../simulacao";

const INTERVALO_MS = 200;
/** Segundos na tela do .ready antes de a partida começar. */
const ESPERA_S = 6;

export function DemonstracaoDaTransmissao() {
  const [pronta, aoVivo] = useMemo(() => {
    const passos = montarRoteiro();
    return (["PRONTA", "AO_VIVO"] as const).map((s) => passos.find((p) => p.estado.partida?.status === s)!.estado);
  }, []);
  const [volta, setVolta] = useState(0);
  const [segundos, setSegundos] = useState(-ESPERA_S);
  useEffect(() => {
    // `?segundo=30` abre a simulação naquele ponto da partida.
    const pedido = new URLSearchParams(window.location.search).get("segundo");
    const comeco = volta === 0 && pedido ? Number(pedido) || 0 : -ESPERA_S;
    const inicio = performance.now();
    const id = setInterval(() => setSegundos(comeco + (performance.now() - inicio) / 1000), INTERVALO_MS);
    return () => clearInterval(id);
  }, [volta]);

  const estado = segundos < 0 ? pronta : aoVivo;
  const partida = estado.partida!;
  const jogo = segundos < 0 ? null : lerGsi(simularGsi(partida, segundos));
  return (
    <Palco
      estado={estado} jogo={jogo}
      filme={<><FotoMapa mapa={partida.mapa} className="filme" /><p className="selo">Simulação: aqui entra o vídeo do jogo</p></>}
      extra={<button type="button" onClick={(e) => { setVolta((v) => v + 1); setSegundos(-ESPERA_S); e.currentTarget.blur(); }} className="min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15">Ver a entrada de novo</button>}
    />
  );
}
