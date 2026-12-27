import type { Metadata } from "next";
import { DemonstracaoDaTransmissao } from "./demonstracao";

export const metadata: Metadata = { title: "Simulação da transmissão", robots: { index: false } };

/** Não lê o banco nem o CS2: serve para ver o visual na TV antes da LAN. */
export default function PaginaDemoDaTransmissao() {
  return <DemonstracaoDaTransmissao />;
}
