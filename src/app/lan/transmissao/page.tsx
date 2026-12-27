import type { Metadata } from "next";
import { obterEstado } from "@/aplicacao/lan/estado";
import { Transmissao } from "./transmissao";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Transmissão da LAN", robots: { index: false } };

export default async function PaginaTransmissao() {
  return <Transmissao inicial={await obterEstado()} />;
}
