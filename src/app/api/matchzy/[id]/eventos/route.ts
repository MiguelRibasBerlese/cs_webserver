import { CABECALHO_TOKEN } from "@/aplicacao/lan/config-matchzy";
import { traduzirEvento } from "@/aplicacao/lan/esquemas";
import { aplicarEvento } from "@/dominio/lan/partida";
import { SALA_VAZIA } from "@/dominio/lan/sala";
import { erro, responder } from "@/infra/lan/http";
import { alterarPartida } from "@/infra/lan/repositorio";
import { tokenConfere } from "@/infra/lan/seguranca";

const TAMANHO_MAXIMO = 100_000;

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  responder(async () => {
    const id = Number((await params).id);
    if (!tokenConfere(id, req.headers.get(CABECALHO_TOKEN))) return erro("Não autorizado.", 401);
    if (Number(req.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) return erro("Evento grande demais.", 413);
    const texto = await req.text();
    if (texto.length > TAMANHO_MAXIMO) return erro("Evento grande demais.", 413);

    const traduzido = traduzirEvento(JSON.parse(texto));
    if (!traduzido) return Response.json({ ignorado: true });
    if (traduzido.matchId !== id) return erro("O evento é de outra partida.", 400);
    const existe = await alterarPartida(id, (p) => ({ ...p, ...aplicarEvento(p, traduzido.evento), ...(traduzido.evento.tipo === "INICIO" && { sala: SALA_VAZIA }) }));
    return existe ? Response.json({ ok: true }) : erro("Partida não encontrada.", 404);
  });
