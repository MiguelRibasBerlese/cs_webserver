import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ErroDeEscolha } from "../../dominio/lan/times";
import { ErroDeConflito } from "./repositorio";
import { ehOrganizador } from "./seguranca";
import { ErroSteam } from "./steam";

export const erro = (mensagem: string, status: number) => NextResponse.json({ erro: mensagem }, { status });

/** Traduz erros esperados em resposta clara. O inesperado vira 500 e vai para o log. */
export async function responder(acao: () => Promise<Response>): Promise<Response> {
  try {
    return await acao();
  } catch (e) {
    if (e instanceof ZodError) return erro(e.issues[0]?.message ?? "Dados inválidos.", 400);
    if (e instanceof SyntaxError) return erro("JSON inválido.", 400);
    if (e instanceof ErroDeEscolha || e instanceof ErroSteam) return erro(e.message, 400);
    if (e instanceof ErroDeConflito) return erro(e.message, 409);
    console.error(e);
    return erro("Erro interno.", 500);
  }
}

export const comoOrganizador = (acao: () => Promise<Response>): Promise<Response> =>
  responder(async () => ((await ehOrganizador()) ? acao() : erro("Entre como organizador.", 401)));
