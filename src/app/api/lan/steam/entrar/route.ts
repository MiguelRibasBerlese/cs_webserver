import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE_STEAM, urlDeRetorno } from "@/infra/lan/cadastro-steam";
import { urlDeEntrada } from "@/infra/lan/openid";

export async function GET(req: Request) {
  const estado = randomBytes(16).toString("hex");
  // Lax, e não Strict: o navegador volta do site da Steam e precisa trazer o cookie.
  (await cookies()).set(COOKIE_STEAM, estado, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/lan/steam", maxAge: 600 });
  return NextResponse.redirect(urlDeEntrada(urlDeRetorno(req, estado)));
}
