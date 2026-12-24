import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obterEstado } from "@/aplicacao/lan/estado";
import { MAPAS } from "@/aplicacao/lan/esquemas";
import { listarJogadores } from "@/infra/lan/repositorio";
import { ehOrganizador } from "@/infra/lan/seguranca";
import { Painel } from "./painel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel da LAN" };

export default async function PaginaPainel() {
  if (!(await ehOrganizador())) redirect("/lan/entrar");
  const [estado, jogadores] = await Promise.all([obterEstado(), listarJogadores()]);
  return <Painel inicial={estado} jogadoresIniciais={jogadores} mapas={[...MAPAS]} />;
}
