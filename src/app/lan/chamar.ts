/** Chamada às rotas do organizador. O erro já vem com a frase para mostrar na tela. */
export async function chamar<T>(caminho: string, metodo = "GET", corpo?: unknown): Promise<T> {
  const r = await fetch(caminho, { method: metodo, headers: corpo ? { "Content-Type": "application/json" } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
  const dados = (await r.json()) as T & { erro?: string };
  if (!r.ok) throw new Error(dados.erro ?? "Algo deu errado.");
  return dados;
}
