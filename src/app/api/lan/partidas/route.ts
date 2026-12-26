import { randomInt } from "node:crypto";
import { esquemaNovaPartida } from "@/aplicacao/lan/esquemas";
import { equilibrar } from "@/dominio/lan/equilibrio";
import { ErroDeEscolha, iniciarComCapitaes, sortear } from "@/dominio/lan/times";
import { iniciarVeto, situacaoAntesDoJogo, VETO } from "@/dominio/lan/veto";
import { comoOrganizador } from "@/infra/lan/http";
import { obterPerfis } from "@/aplicacao/lan/perfis";
import { criarPartida, listarJogadores, ultimaEscolha } from "@/infra/lan/repositorio";

const aleatorio = () => randomInt(2 ** 32) / 2 ** 32;

export const POST = (req: Request) =>
  comoOrganizador(async () => {
    const dados = esquemaNovaPartida.parse(await req.json());
    const cadastrados = new Map((await listarJogadores()).map((j) => [j.steamId, j]));
    const jogadores = dados.presentes.map((id) => {
      const jogador = cadastrados.get(id);
      if (!jogador) throw new ErroDeEscolha("Um dos presentes não está cadastrado.");
      return jogador;
    });

    const montar = async () => {
      if (dados.modo === "CAPITAES") return iniciarComCapitaes(jogadores, dados.capitaoA ?? "", dados.capitaoB ?? "");
      if (dados.modo === "SORTEIO") return sortear(jogadores, aleatorio);
      const [{ perfis }, anterior] = await Promise.all([obterPerfis(dados.presentes), ultimaEscolha()]);
      return equilibrar(jogadores, perfis, { juntos: dados.juntos, separados: dados.separados, anterior }, aleatorio);
    };
    const escolha = await montar();
    const veto = dados.mapa === VETO ? iniciarVeto() : null;
    await criarPartida({ modo: dados.modo, escolha, veto, ...situacaoAntesDoJogo(escolha, veto, dados.mapa) });
    return Response.json({ ok: true }, { status: 201 });
  });
