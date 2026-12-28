import { lerRegistro } from "@/aplicacao/lan/registro";
import { aplicarFato } from "@/dominio/lan/sala";
import { erro, responder } from "@/infra/lan/http";
import { alterarPartida, partidaMaisRecente } from "@/infra/lan/repositorio";
import { tokenDoRegistroConfere } from "@/infra/lan/seguranca";

const TAMANHO_MAXIMO = 500_000;
const recebido = () => new Response(null, { status: 200 });

/** O CS2 envia aqui o registro dele, pelo `logaddress_add_http`. Sem resposta 200, ele repete o envio. */
export const POST = (req: Request, { params }: { params: Promise<{ token: string }> }) =>
  responder(async () => {
    if (!tokenDoRegistroConfere((await params).token)) return erro("Não autorizado.", 401);
    if (Number(req.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) return recebido();
    // Quase todo envio é tiro e compra: só vai ao banco quando há algo para mostrar.
    const fatos = lerRegistro(await req.text());
    if (!fatos.length) return recebido();
    const partida = await partidaMaisRecente();
    if (partida?.status !== "PRONTA" && partida?.status !== "AO_VIVO") return recebido();
    const agora = Date.now();
    await alterarPartida(partida.id, (p) => ({ ...p, sala: fatos.reduce((s, f) => aplicarFato(s, f, p.escolha, agora), p.sala) }));
    return recebido();
  });
