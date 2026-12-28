import type { FatoDaSala } from "../../dominio/lan/sala.ts";

const BASE_STEAM64 = BigInt("76561197960265728");
const LINHA_DE_JOGADOR = /"[^\n]*<\d+><\[U:1:(\d{1,10})\]><[^<>]*>" (say|say_team|disconnected)\b(?: "([^\n]*)")?/;

/** Só depois da data e da hora: um apelido com esse texto não engana. */
const DO_SERVIDOR = /^(?:L )?[\d/]+ - [\d:.]+(?: -|:) (?:Match pause is (enabled|disabled)\b|(Loading map) ")/;

const COMANDOS: Record<string, "PRONTO" | "NAO_PRONTO" | "TIME" | "PAUSA"> = {
  ready: "PRONTO", r: "PRONTO", unready: "NAO_PRONTO", ur: "NAO_PRONTO", notready: "NAO_PRONTO", forceready: "TIME",
  pause: "PAUSA", p: "PAUSA", tech: "PAUSA", tac: "PAUSA",
};

/** Tira do registro do CS2 só o que o telão usa. O texto do chat é de terceiros: nada dele é guardado. */
export function lerRegistro(texto: string): FatoDaSala[] {
  return texto.split(/\r?\n/).flatMap((linha): FatoDaSala[] => {
    const jogador = LINHA_DE_JOGADOR.exec(linha);
    if (jogador) {
      const steamId = String(BASE_STEAM64 + BigInt(jogador[1]));
      if (jogador[2] === "disconnected") return [{ tipo: "PRONTO", steamId, sim: false }];
      const comando = COMANDOS[/^\s*[.!/]([a-z]+)\s*$/i.exec(jogador[3] ?? "")?.[1].toLowerCase() ?? ""];
      if (comando === "PAUSA") return [{ tipo: "PEDIU_PAUSA", steamId }];
      if (comando === "TIME") return [{ tipo: "TIME_PRONTO", steamId }];
      return comando ? [{ tipo: "PRONTO", steamId, sim: comando === "PRONTO" }] : [];
    }
    const [, pausa, mapa] = DO_SERVIDOR.exec(linha) ?? [];
    if (pausa) return [{ tipo: "PAUSA", ligada: pausa === "enabled" }];
    return mapa ? [{ tipo: "MAPA_CARREGANDO" }] : [];
  });
}
