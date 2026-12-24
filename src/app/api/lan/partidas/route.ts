import { randomInt } from "node:crypto";
import { esquemaNovaPartida } from "@/aplicacao/lan/esquemas";
import { montarRanking } from "@/dominio/lan/pontuacao";
import { equilibrar, ErroDeEscolha, escolhaCompleta, iniciarComCapitaes, sortear } from "@/dominio/lan/times";
import { comoOrganizador } from "@/infra/lan/http";
import { criarPartida, listarEncerradas, listarJogadores } from "@/infra/lan/repositorio";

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
      const notas = new Map(montarRanking(await listarEncerradas()).map((l) => [l.steamId, l.nota]));
      return equilibrar(jogadores, notas, aleatorio);
    };
    const escolha = await montar();
    await criarPartida({ modo: dados.modo, mapa: dados.mapa, escolha, status: escolhaCompleta(escolha) ? "PRONTA" : "ESCOLHA" });
    return Response.json({ ok: true }, { status: 201 });
  });
