import { z } from "zod";
import { obterPerfis } from "@/aplicacao/lan/perfis";
import { resumirEquilibrio } from "@/dominio/lan/equilibrio";
import { comoOrganizador, erro } from "@/infra/lan/http";
import { buscarPartida } from "@/infra/lan/repositorio";

export const GET = (_req: Request, { params }: { params: Promise<{ id: string }> }) =>
  comoOrganizador(async () => {
    const partida = await buscarPartida(z.coerce.number().int().positive().max(2147483647).parse((await params).id));
    if (!partida) return erro("Partida não encontrada.", 404);
    const { escolha } = partida;
    const { perfis, semAvaliacao } = await obterPerfis([...escolha.timeA, ...escolha.timeB]);
    const assumidos = semAvaliacao.map((id) => escolha.jogadores.find((j) => j.steamId === id)?.nickname ?? id);
    return Response.json({ ...resumirEquilibrio(escolha, perfis), assumidos });
  });
