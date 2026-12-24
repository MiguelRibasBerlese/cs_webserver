import type { JogadorLan } from "../../dominio/lan/tipos";

export class ErroSteam extends Error {}

const campo = (xml: string, nome: string): string | null =>
  new RegExp(`<${nome}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?</${nome}>`).exec(xml)?.[1] ?? null;

/** Aceita SteamID64 ou link do perfil. O destino da busca é sempre steamcommunity.com. */
export async function buscarPerfil(entrada: string, nickname?: string): Promise<JogadorLan> {
  const id64 = /(?:^|\/profiles\/)(7656119\d{10})\/?$/.exec(entrada)?.[1];
  const apelido = /\/id\/([\w-]{2,64})\/?$/.exec(entrada)?.[1];
  if (!id64 && !apelido) throw new ErroSteam("Cole o link do perfil da Steam ou o SteamID64.");

  const caminho = id64 ? `profiles/${id64}` : `id/${apelido}`;
  let xml = "";
  try {
    const resposta = await fetch(`https://steamcommunity.com/${caminho}/?xml=1`, { signal: AbortSignal.timeout(6000) });
    if (resposta.ok) xml = await resposta.text();
  } catch (erro) {
    // A Steam fora do ar não pode travar a LAN: com SteamID64 e apelido o cadastro segue.
    console.warn("Perfil da Steam indisponível:", erro instanceof Error ? erro.message : erro);
  }

  const steamId = id64 ?? campo(xml, "steamID64");
  const nome = nickname || campo(xml, "steamID");
  if (!steamId || !/^7656119\d{10}$/.test(steamId)) throw new ErroSteam("Perfil não encontrado. Tente com o SteamID64.");
  if (!nome) throw new ErroSteam("A Steam não respondeu. Preencha também o apelido.");
  const avatar = campo(xml, "avatarFull");
  return { steamId, nickname: nome.slice(0, 32), avatarUrl: avatar?.startsWith("https://avatars.") ? avatar : null };
}
