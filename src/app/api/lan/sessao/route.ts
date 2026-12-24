import { z } from "zod";
import { erro, responder } from "@/infra/lan/http";
import { abrirSessao, senhaConfere } from "@/infra/lan/seguranca";

export const POST = (req: Request) =>
  responder(async () => {
    const { senha } = z.object({ senha: z.string().max(200) }).parse(await req.json());
    if (!senhaConfere(senha)) {
      await new Promise((r) => setTimeout(r, 1000)); // encarece tentativa em massa
      return erro("Senha incorreta.", 401);
    }
    await abrirSessao();
    return Response.json({ ok: true });
  });
