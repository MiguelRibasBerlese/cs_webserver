import { esquemaForca, esquemaImportacao, lerListaDeForcas } from "@/aplicacao/lan/esquemas";
import { casarApelidos } from "@/dominio/lan/apelidos";
import { comoOrganizador, erro } from "@/infra/lan/http";
import { listarForcas, salvarForcas } from "@/infra/lan/repositorio";

/** Level, tier e HLTV: tudo nesta rota exige a senha do organizador. */
export const GET = () => comoOrganizador(async () => Response.json(await listarForcas()));

export const PATCH = (req: Request) =>
  comoOrganizador(async () => {
    const forca = esquemaForca.parse(await req.json());
    return (await salvarForcas([forca])) ? Response.json({ ok: true }) : erro("Jogador não encontrado.", 404);
  });

/** Importa a lista inteira. Quem não está cadastrado volta em `naoEncontrados`. */
export const POST = (req: Request) =>
  comoOrganizador(async () => {
    const lista = lerListaDeForcas(esquemaImportacao.parse(await req.json()).texto);
    const { achados, naoEncontrados } = casarApelidos(lista, await listarForcas());
    await salvarForcas(achados.map(({ item, jogador }) => ({ steamId: jogador.steamId, nivel: item.nivel, tier: item.tier, hltv: item.hltv })));
    return Response.json({ salvos: achados.map((a) => a.jogador.nickname), naoEncontrados });
  });
