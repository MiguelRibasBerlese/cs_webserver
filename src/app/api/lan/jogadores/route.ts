import { esquemaNovoJogador, esquemaSteamId } from "@/aplicacao/lan/esquemas";
import { comoOrganizador, erro } from "@/infra/lan/http";
import { listarJogadores, removerJogador, salvarJogador } from "@/infra/lan/repositorio";
import { buscarPerfil } from "@/infra/lan/steam";

export const GET = () => comoOrganizador(async () => Response.json(await listarJogadores()));

export const POST = (req: Request) =>
  comoOrganizador(async () => {
    const { perfil, nickname } = esquemaNovoJogador.parse(await req.json());
    const jogador = await buscarPerfil(perfil, nickname);
    await salvarJogador(jogador);
    return Response.json(jogador, { status: 201 });
  });

export const DELETE = (req: Request) =>
  comoOrganizador(async () => {
    const steamId = esquemaSteamId.parse(new URL(req.url).searchParams.get("steamId"));
    return (await removerJogador(steamId)) ? Response.json({ ok: true }) : erro("Esse jogador tem histórico e não pode ser removido.", 409);
  });
