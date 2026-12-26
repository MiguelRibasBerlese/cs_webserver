/** Ignora acento, maiúscula e pontuação: "Junão" e "junao" são a mesma pessoa. */
const normalizar = (nome: string) => nome.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

/** Só casa apelido igual. Parecido não basta, para não avaliar a pessoa errada. */
export function casarApelidos<I extends { apelidos: string[] }, J extends { nickname: string }>(itens: I[], jogadores: J[]) {
  const achados: { item: I; jogador: J }[] = [];
  const naoEncontrados: string[] = [];
  for (const item of itens) {
    const nomes = new Set(item.apelidos.map(normalizar).filter(Boolean));
    const iguais = jogadores.filter((j) => nomes.has(normalizar(j.nickname)));
    if (iguais.length === 1) achados.push({ item, jogador: iguais[0] });
    else naoEncontrados.push(item.apelidos[0]);
  }
  return { achados, naoEncontrados };
}
