import { CABECALHO_TOKEN, montarConfigMatchzy } from "@/aplicacao/lan/config-matchzy";
import { erro, responder } from "@/infra/lan/http";
import { buscarPartida } from "@/infra/lan/repositorio";
import { tokenConfere, tokenDaPartida } from "@/infra/lan/seguranca";
import { urlBase } from "@/infra/lan/url";

export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  responder(async () => {
    const id = Number((await params).id);
    if (!tokenConfere(id, req.headers.get(CABECALHO_TOKEN))) return erro("Não autorizado.", 401);
    const partida = await buscarPartida(id);
    if (!partida || !["PRONTA", "AO_VIVO"].includes(partida.status)) return erro("Partida indisponível.", 404);
    return Response.json(montarConfigMatchzy({ ...partida, urlBase: urlBase(req), token: tokenDaPartida(id) }));
  });
