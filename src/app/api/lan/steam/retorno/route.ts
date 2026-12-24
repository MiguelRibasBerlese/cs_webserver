import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE_STEAM, urlDeRetorno } from "@/infra/lan/cadastro-steam";
import { confirmarRetorno } from "@/infra/lan/openid";
import { registrarPelaSteam } from "@/infra/lan/repositorio";
import { buscarPerfil } from "@/infra/lan/steam";
import { urlBase } from "@/infra/lan/url";

export async function GET(req: Request) {
  const voltar = (situacao: "ok" | "recusado" | "falha") => NextResponse.redirect(`${urlBase(req)}/lan/cadastro?situacao=${situacao}`);
  try {
    const pote = await cookies();
    const estado = pote.get(COOKIE_STEAM)?.value;
    pote.delete({ name: COOKIE_STEAM, path: "/api/lan/steam" });
    const parametros = new URL(req.url).searchParams;
    if (!estado || parametros.get("estado") !== estado) return voltar("recusado");
    const steamId = await confirmarRetorno(parametros, urlDeRetorno(req, estado));
    if (!steamId) return voltar("recusado");
    await registrarPelaSteam(await buscarPerfil(steamId));
    return voltar("ok");
  } catch (e) {
    console.error("Cadastro pela Steam falhou:", e);
    return voltar("falha");
  }
}
