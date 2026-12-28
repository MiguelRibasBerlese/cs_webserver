import { z } from "zod";
import { MAPAS, VETO } from "../../dominio/lan/veto.ts";
import { TIERS, type Forca } from "../../dominio/lan/forca.ts";
import { ErroDeEscolha } from "../../dominio/lan/times.ts";
import type { EventoPartida, EstatisticaJogador, Lado } from "../../dominio/lan/tipos";

const REGEX_STEAM_ID = /^7656119\d{10}$/;
export const esquemaSteamId = z.string().regex(REGEX_STEAM_ID, "SteamID64 inválido.");
const inteiro = z.number().int().nonnegative();
const esquemaLado = z.enum(["A", "B"]);

export const esquemaEscolha = z.object({
  jogadores: z.array(z.object({ steamId: esquemaSteamId, nickname: z.string(), avatarUrl: z.string().nullable() })),
  timeA: z.array(esquemaSteamId),
  timeB: z.array(esquemaSteamId),
  comecaDeCt: esquemaLado.optional(),
});

export const esquemaVeto = z.object({ mapas: z.array(z.string()).min(1), banidos: z.array(z.string()) });

export const esquemaEstatisticas = z.array(
  z.object({
    steamId: esquemaSteamId, nickname: z.string(), lado: esquemaLado,
    kills: inteiro, deaths: inteiro, assists: inteiro, dano: inteiro, headshots: inteiro,
    roundsJogados: inteiro,
    // Partidas gravadas antes destes campos valem zero.
    danoUtilitario: inteiro.default(0), cegados: inteiro.default(0), k2: inteiro.default(0),
    k3: inteiro, k4: inteiro, k5: inteiro,
    clutch1v1: inteiro, clutch1v2: inteiro, mvpsRound: inteiro,
  }),
);
export const esquemaRounds = z.array(
  z.object({
    numero: inteiro, vencedor: esquemaLado, ct: esquemaLado.optional(),
    destaque: z.object({ steamId: esquemaSteamId, kills: inteiro, dano: inteiro }).optional(),
  }),
);

const esquemaLadoOuNulo = esquemaLado.nullable();
/** Partidas gravadas antes deste campo têm a sala vazia. */
export const esquemaSala = z.object({
  prontos: z.array(esquemaSteamId).default([]),
  pausa: z.object({ lado: esquemaLadoOuNulo }).nullable().default(null),
  pedido: z.object({ lado: esquemaLado, em: z.number() }).nullable().default(null),
});

export const esquemaNovoJogador = z.object({
  perfil: z.string().trim().min(2).max(200),
  nickname: z.string().trim().max(32).optional(),
});

const esquemaPares = z.array(z.tuple([esquemaSteamId, esquemaSteamId])).max(20).default([]);

export const esquemaNovaPartida = z
  .object({
    modo: z.enum(["CAPITAES", "SORTEIO", "EQUILIBRIO"]),
    mapa: z.enum([VETO, ...MAPAS]),
    presentes: z.array(esquemaSteamId).min(2).max(12),
    capitaoA: esquemaSteamId.optional(),
    capitaoB: esquemaSteamId.optional(),
    juntos: esquemaPares, separados: esquemaPares,
  })
  .refine((d) => d.modo !== "CAPITAES" || (d.capitaoA && d.capitaoB), "Escolha os dois capitães.");

export const esquemaAcao = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("escolher"), steamId: esquemaSteamId }),
  z.object({ acao: z.literal("banir"), mapa: z.string().max(40) }),
  z.object({ acao: z.literal("desfazer-ban") }),
  z.object({ acao: z.literal("trocar"), a: esquemaSteamId, b: esquemaSteamId }),
  /** Sem time, a faca decide. */
  z.object({ acao: z.literal("lado"), ct: esquemaLado.nullable() }),
  z.object({ acao: z.literal("cancelar") }),
  z.object({ acao: z.literal("contar") }),
]);

export const esquemaTier = z.enum(TIERS);
const camposDaForca = {
  nivel: z.number().min(1, "O level vai de 1 a 20.").max(20, "O level vai de 1 a 20.").nullable(),
  tier: esquemaTier.nullable(),
  hltv: z.number().min(0.1, "HLTV fora do esperado.").max(3, "HLTV fora do esperado.").nullable(),
};
export const esquemaForca = z.object({ steamId: esquemaSteamId, ...camposDaForca });
export const esquemaImportacao = z.object({ texto: z.string().max(20_000) });

/** Uma linha por jogador: `apelido, outro apelido | tier | level | hltv`. Tier, level e HLTV podem ficar vazios. */
export function lerListaDeForcas(texto: string): (Forca & { apelidos: string[] })[] {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  return linhas.map((linha) => {
    const [nomes = "", tier = "", nivel = "", hltv = ""] = linha.split("|").map((c) => c.trim());
    const numero = (t: string) => (t ? Number(t.replace(",", ".")) : null);
    const lido = z.object(camposDaForca).safeParse({ tier: tier.toUpperCase() || null, nivel: numero(nivel), hltv: numero(hltv) });
    const apelidos = nomes.split(",").map((n) => n.trim()).filter(Boolean);
    if (!lido.success || !apelidos.length) throw new ErroDeEscolha(`Não entendi esta linha: ${linha.slice(0, 80)}`);
    return { ...lido.data, apelidos };
  });
}

// Dano pode passar do inteiro esperado em partidas longas, por isso sem teto. Campos ausentes viram zero.
const contagem = z.number().int().catch(0).transform((n) => Math.max(0, n));
const esquemaTimeMatchzy = z.object({
  score: inteiro.max(200),
  players: z
    .array(
      z.object({
        steamid: z.string(),
        name: z.string().max(128),
        stats: z.object({
          kills: contagem, deaths: contagem, assists: contagem, damage: contagem,
          headshot_kills: contagem, rounds_played: contagem,
          utility_damage: contagem, enemies_flashed: contagem,
          "2k": contagem, "3k": contagem, "4k": contagem, "5k": contagem,
          "1v1": contagem, "1v2": contagem, mvp: contagem,
        }),
      }),
    )
    .max(20)
    .default([]),
});

const esquemaEventoMatchzy = z.discriminatedUnion("event", [
  z.object({ event: z.literal("going_live"), matchid: z.number().int() }),
  z.object({
    event: z.literal("round_end"), matchid: z.number().int(), team1: esquemaTimeMatchzy, team2: esquemaTimeMatchzy,
    // Neste evento o `side` é o lado que venceu o round de verdade (3 é CT, 2 é TR). Só o `team` é que mente.
    winner: z.object({ side: z.coerce.string() }).optional().catch(undefined),
  }),
  z.object({ event: z.literal("map_result"), matchid: z.number().int(), team1: esquemaTimeMatchzy, team2: esquemaTimeMatchzy }),
]);
const TIPOS_CONHECIDOS = new Set(["going_live", "round_end", "map_result"]);

type TimeMatchzy = z.infer<typeof esquemaTimeMatchzy>;

function traduzirTime(time: TimeMatchzy, lado: Lado): EstatisticaJogador[] {
  return time.players
    .filter((p) => REGEX_STEAM_ID.test(p.steamid)) // descarta bots
    .map((p) => ({
      steamId: p.steamid, nickname: p.name, lado,
      kills: p.stats.kills, deaths: p.stats.deaths, assists: p.stats.assists, dano: p.stats.damage,
      headshots: p.stats.headshot_kills, roundsJogados: p.stats.rounds_played,
      danoUtilitario: p.stats.utility_damage, cegados: p.stats.enemies_flashed,
      k2: p.stats["2k"], k3: p.stats["3k"], k4: p.stats["4k"], k5: p.stats["5k"],
      clutch1v1: p.stats["1v1"], clutch1v2: p.stats["1v2"], mvpsRound: p.stats.mvp,
    }));
}

/** Devolve null para eventos que não usamos (series_start, pausas e outros). */
export function traduzirEvento(corpo: unknown): { matchId: number; evento: EventoPartida } | null {
  const tipo = z.object({ event: z.string() }).parse(corpo).event;
  if (!TIPOS_CONHECIDOS.has(tipo)) return null;
  const e = esquemaEventoMatchzy.parse(corpo);
  if (e.event === "going_live") return { matchId: e.matchid, evento: { tipo: "INICIO" } };
  const placar = { placarA: e.team1.score, placarB: e.team2.score };
  if (e.event === "map_result") return { matchId: e.matchid, evento: { tipo: "FIM", ...placar } };
  const ladoVencedor = { "3": "CT", "2": "TR" }[e.winner?.side ?? ""] as "CT" | "TR" | undefined;
  return {
    matchId: e.matchid,
    evento: { tipo: "ROUND", ...placar, ladoVencedor, estatisticas: [...traduzirTime(e.team1, "A"), ...traduzirTime(e.team2, "B")] },
  };
}
