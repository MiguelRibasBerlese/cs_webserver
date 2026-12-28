import { z } from "zod";
import { CABECALHO_TOKEN } from "@/aplicacao/lan/config-matchzy";
import { esquemaAcao } from "@/aplicacao/lan/esquemas";
import { contarNoRanking } from "@/dominio/lan/partida";
import { ErroDeEscolha, escolherJogador, trocarJogadores } from "@/dominio/lan/times";
import { banir, desfazerBan, situacaoAntesDoJogo } from "@/dominio/lan/veto";
import { comoOrganizador, erro } from "@/infra/lan/http";
import { alterarPartida, buscarPartida } from "@/infra/lan/repositorio";
import { tokenDaPartida, tokenDoRegistro } from "@/infra/lan/seguranca";
import { urlBase } from "@/infra/lan/url";

type Contexto = { params: Promise<{ id: string }> };
const lerId = async ({ params }: Contexto) => z.coerce.number().int().positive().max(2147483647).parse((await params).id);

/** Comando para colar no console. Só o organizador recebe, porque leva o token. */
export const GET = (req: Request, ctx: Contexto) =>
  comoOrganizador(async () => {
    const partida = await buscarPartida(await lerId(ctx));
    if (partida?.status !== "PRONTA") return erro("A partida não está pronta para carregar.", 409);
    const url = `${urlBase(req)}/api/matchzy/${partida.id}/config`;
    // Depois da partida, liga o registro: é por ele que o telão sabe quem deu .ready e quem pausou.
    const registro = `${urlBase(req)}/api/matchzy/registro/${tokenDoRegistro()}`;
    return Response.json({ comando: `matchzy_loadmatch_url "${url}" "${CABECALHO_TOKEN}" "${tokenDaPartida(partida.id)}"; log on; logaddress_add_http "${registro}"` });
  });

export const PATCH = (req: Request, ctx: Contexto) =>
  comoOrganizador(async () => {
    const acao = esquemaAcao.parse(await req.json());
    const existe = await alterarPartida(await lerId(ctx), (p) => {
      if (acao.acao === "cancelar") {
        // Vale também para a encerrada: tira um jogo de teste do ranking. Os dados ficam no banco.
        return { ...p, status: "CANCELADA" };
      }
      if (acao.acao === "contar") return contarNoRanking(p);
      if (acao.acao === "trocar") {
        if (p.status !== "VETO" && p.status !== "PRONTA") throw new ErroDeEscolha("Só dá para trocar com os times prontos e antes do jogo.");
        return { ...p, escolha: trocarJogadores(p.escolha, acao.a, acao.b) };
      }
      if (acao.acao === "lado") {
        if (!["ESCOLHA", "VETO", "PRONTA"].includes(p.status)) throw new ErroDeEscolha("O lado só muda antes do jogo.");
        return { ...p, escolha: { ...p.escolha, comecaDeCt: acao.ct ?? undefined } };
      }
      if (acao.acao !== "escolher") {
        // Desfazer também vale com o mapa decidido, enquanto o jogo não começou.
        const permitido = p.status === "VETO" || (acao.acao === "desfazer-ban" && p.status === "PRONTA");
        if (!p.veto || !permitido) throw new ErroDeEscolha("O veto não está aberto.");
        const veto = acao.acao === "banir" ? banir(p.veto, acao.mapa) : desfazerBan(p.veto);
        return { ...p, veto, ...situacaoAntesDoJogo(p.escolha, veto, p.mapa) };
      }
      if (p.status !== "ESCOLHA") throw new ErroDeEscolha("A escolha de times já terminou.");
      const escolha = escolherJogador(p.escolha, acao.steamId);
      return { ...p, escolha, ...situacaoAntesDoJogo(escolha, p.veto, p.mapa) };
    });
    return existe ? Response.json({ ok: true }) : erro("Partida não encontrada.", 404);
  });
