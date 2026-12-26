import type { Metadata } from "next";
import { obterEstado, obterEstatisticas } from "@/aplicacao/lan/estado";
import { Estatisticas } from "./estatisticas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estatísticas da LAN" };

export default async function PaginaEstatisticas() {
  const [estado, dados] = await Promise.all([obterEstado(), obterEstatisticas()]);
  return <Estatisticas inicial={estado} dados={dados} />;
}
