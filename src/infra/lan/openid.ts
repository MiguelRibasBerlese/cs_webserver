const STEAM = "https://steamcommunity.com/openid/login";
const NS = "http://specs.openid.net/auth/2.0";
const QUALQUER_CONTA = `${NS}/identifier_select`;
/** Sem estes campos assinados, alguém poderia trocar o SteamID ou o destino. */
const ASSINADOS = ["op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"];

export function urlDeEntrada(retorno: string): string {
  return `${STEAM}?${new URLSearchParams({
    "openid.ns": NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": retorno,
    "openid.realm": new URL(retorno).origin,
    "openid.identity": QUALQUER_CONTA,
    "openid.claimed_id": QUALQUER_CONTA,
  })}`;
}

/** Devolve o SteamID64 só se a própria Steam confirmar a resposta. Ela aceita cada resposta uma única vez. */
export async function confirmarRetorno(parametros: URLSearchParams, retorno: string, buscar: typeof fetch = fetch): Promise<string | null> {
  const nomes = [...parametros.keys()];
  if (new Set(nomes).size !== nomes.length) return null; // valor repetido: o conferido poderia não ser o assinado
  const campo = (nome: string) => parametros.get(`openid.${nome}`);
  const steamId = /^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/.exec(campo("claimed_id") ?? "")?.[1];
  const assinados = new Set((campo("signed") ?? "").split(","));
  const confere =
    campo("ns") === NS &&
    campo("mode") === "id_res" &&
    campo("op_endpoint") === STEAM &&
    campo("return_to") === retorno &&
    campo("identity") === campo("claimed_id") &&
    ASSINADOS.every((nome) => assinados.has(nome));
  if (!steamId || !confere) return null;

  const corpo = new URLSearchParams([...parametros].filter(([nome]) => nome.startsWith("openid.")));
  corpo.set("openid.mode", "check_authentication");
  const resposta = await buscar(STEAM, { method: "POST", body: corpo, signal: AbortSignal.timeout(8000) });
  return resposta.ok && /^is_valid:true$/m.test(await resposta.text()) ? steamId : null;
}
