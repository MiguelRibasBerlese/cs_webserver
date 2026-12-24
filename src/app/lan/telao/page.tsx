import type { Metadata } from "next";
import { obterEstado } from "@/aplicacao/lan/estado";
import { Telao } from "./telao";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Telão da LAN" };

export default async function PaginaTelao() {
  return <Telao inicial={await obterEstado()} />;
}
