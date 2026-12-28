import { z } from "zod";
import type { Lado, StatusPartida } from "../../dominio/lan/tipos";

/** Dados que o CS2 do PC espectador envia pelo Game State Integration. Campo que falta vira valor neutro: a tela nunca pode cair no meio da partida. */
const numero = z.coerce.number().catch(0);
const texto = z.string().catch("");

/** O CS2 escreve vetores como "-1450.25, 320.00, 64.03". */
const vetor = z.string().transform((t) => t.split(",").map(Number)).pipe(z.tuple([z.number(), z.number(), z.number()])).nullable().catch(null);

const esquemaArma = z.object({ name: texto, type: texto, state: texto, ammo_clip: numero, ammo_clip_max: numero, ammo_reserve: numero });
const SEM_ESTADO = { health: 0, armor: 0, helmet: false, defusekit: false, money: 0, round_kills: 0, equip_value: 0 };
const SEM_NUMEROS = { kills: 0, assists: 0, deaths: 0 };
const esquemaJogador = z.object({
  name: texto, team: texto, observer_slot: z.coerce.number().catch(99),
  state: z.object({
    health: numero, armor: numero, helmet: z.boolean().catch(false), defusekit: z.boolean().catch(false),
    money: numero, round_kills: numero, equip_value: numero,
  }).catch(SEM_ESTADO),
  match_stats: z.object({ kills: numero, assists: numero, deaths: numero }).catch(SEM_NUMEROS),
  weapons: z.record(z.string(), esquemaArma).catch({}),
  position: vetor, forward: vetor,
});
const esquemaTime = z.object({ score: numero, name: texto }).catch({ score: 0, name: "" });
const esquemaGsi = z.object({
  map: z.object({ name: texto, phase: texto, team_ct: esquemaTime, team_t: esquemaTime, round_wins: z.record(z.string(), texto).catch({}) }).optional().catch(undefined),
  round: z.object({ phase: texto, win_team: texto, bomb: texto }).catch({ phase: "", win_team: "", bomb: "" }),
  player: z.object({ steamid: texto }).catch({ steamid: "" }),
  allplayers: z.record(z.string(), esquemaJogador.nullable().catch(null)).catch({}),
  bomb: z.object({ state: texto, player: texto }).catch({ state: "", player: "" }),
  phase_countdowns: z.object({ phase: texto, phase_ends_in: numero }).catch({ phase: "", phase_ends_in: 0 }),
});

export type Equipe = "CT" | "TR";
/** Recarregar joga fora o que sobrou no pente, então a reserva é em pentes. Só as escopetas de carga manual contam cartuchos. */
export interface ArmaEmJogo { icone: string; balas: number; capacidade: number; pentes: number | null; cartuchos: number | null }
export interface JogadorEmJogo {
  steamId: string; nome: string; equipe: Equipe;
  /** Tecla que leva a câmera até o jogador: 1 a 9 e depois 0. */
  tecla: number | null; ordem: number;
  vida: number; colete: number; capacete: boolean; kit: boolean; bomba: boolean; dinheiro: number; equipamento: number;
  kills: number; assists: number; mortes: number; killsNoRound: number;
  posicao: [number, number, number] | null; direcao: [number, number, number] | null;
  arma: string | null; naMao: ArmaEmJogo | null; granadas: string[];
}
export interface EquipeEmJogo { equipe: Equipe; nome: string; placar: number; jogadores: JogadorEmJogo[] }
export interface JogoAoVivo {
  mapa: string; fase: string; round: number;
  /** A equipe das teclas 1 a 5 fica na esquerda, para a tela bater com o teclado de quem filma. */
  esquerda: EquipeEmJogo; direita: EquipeEmJogo;
  observado: JogadorEmJogo | null;
  relogio: { fase: string; segundos: number };
  bombaPlantada: boolean;
  /** `steamId` vazio quando o CS2 não diz quem é. */
  desarmando: { steamId: string } | null;
  plantando: { steamId: string } | null;
  momento: "COMPRA" | "JOGANDO" | "FIM";
  vitoria: { equipe: Equipe; motivo: string } | null;
}

/** Sem partida carregada, o servidor manda estes nomes compridos. A tela mostra CT e TR. */
const NOMES_PADRAO = new Set(["COUNTER-TERRORISTS", "TERRORISTS"]);
const PRINCIPAIS = new Set(["Rifle", "SniperRifle", "Submachine Gun", "Shotgun", "Machine Gun"]);
const ORDEM_DAS_GRANADAS = ["smokegrenade", "flashbang", "hegrenade", "molotov", "incgrenade", "decoy"];
const MOTIVOS: [RegExp, string][] = [
  [/elimination/, "Time eliminado"], [/defuse/, "Bomba desarmada"], [/bomb/, "Bomba explodiu"], [/time/, "O tempo acabou"],
];

/** As facas usam todas o mesmo desenho. */
const iconeDaArma = (nome: string) => {
  const limpo = nome.replace(/^weapon_/, "");
  return /^(knife|bayonet)/.test(limpo) ? "knife" : limpo;
};

const CARGA_MANUAL = new Set(["nova", "xm1014", "sawedoff"]);

/** O pacote pode trazer a reserva em pentes ou em balas. Nenhuma arma leva tantos pentes quanto balas cabem em um. */
function lerMunicao(a: z.infer<typeof esquemaArma>): ArmaEmJogo {
  const icone = iconeDaArma(a.name);
  const manual = CARGA_MANUAL.has(icone);
  const [capacidade, reserva] = [a.ammo_clip_max, a.ammo_reserve];
  return {
    icone, balas: a.ammo_clip, capacidade,
    pentes: manual || capacidade === 0 ? null : reserva >= capacidade ? Math.ceil(reserva / capacidade) : reserva,
    cartuchos: manual ? reserva : null,
  };
}

function lerJogador(steamId: string, j: z.infer<typeof esquemaJogador>): JogadorEmJogo | null {
  if (j.team !== "CT" && j.team !== "T") return null;
  const armas = Object.values(j.weapons);
  const vivo = j.state.health > 0;
  const arma = armas.find((a) => PRINCIPAIS.has(a.type)) ?? armas.find((a) => a.type === "Pistol") ?? armas.find((a) => a.type === "Knife");
  const naMao = armas.find((a) => a.state === "active" || a.state === "reloading");
  const granadas = armas.filter((a) => a.type === "Grenade")
    .flatMap((a) => Array<string>(Math.min(2, Math.max(1, a.ammo_reserve))).fill(iconeDaArma(a.name)))
    .sort((a, b) => ORDEM_DAS_GRANADAS.indexOf(a) - ORDEM_DAS_GRANADAS.indexOf(b));
  return {
    steamId, nome: j.name || steamId, equipe: j.team === "CT" ? "CT" : "TR",
    tecla: null, ordem: j.observer_slot,
    vida: Math.max(0, j.state.health), colete: j.state.armor, capacete: j.state.helmet, kit: vivo && j.state.defusekit,
    bomba: vivo && armas.some((a) => a.type === "C4"), dinheiro: j.state.money, equipamento: j.state.equip_value,
    kills: j.match_stats.kills, assists: j.match_stats.assists, mortes: j.match_stats.deaths, killsNoRound: j.state.round_kills,
    posicao: j.position, direcao: j.forward,
    arma: vivo && arma ? iconeDaArma(arma.name) : null,
    naMao: vivo && naMao ? lerMunicao(naMao) : null,
    granadas: vivo ? granadas : [],
  };
}

/**
 * O pacote numera de 0 a 9, e o 0 pode ser o primeiro da lista ou a tecla 0, que é a décima.
 * Quem está no 0 joga com o 1 no primeiro caso e com o 9 no segundo.
 */
function numerar(jogadores: JogadorEmJogo[]): JogadorEmJogo[] {
  const zero = jogadores.find((j) => j.ordem === 0);
  const um = jogadores.find((j) => j.ordem === 1);
  const desdeZero = zero !== undefined && zero.equipe === um?.equipe;
  return jogadores
    .map((j) => ({ ...j, ordem: desdeZero ? j.ordem + 1 : j.ordem || 10 }))
    .map((j) => ({ ...j, tecla: j.ordem >= 1 && j.ordem <= 10 ? j.ordem % 10 : null }))
    .sort((a, b) => a.ordem - b.ordem);
}

/** Nulo quando o CS2 está no menu ou o pacote não faz sentido. */
export function lerGsi(bruto: unknown): JogoAoVivo | null {
  const lido = esquemaGsi.safeParse(bruto);
  if (!lido.success || !lido.data.map) return null;
  const { map, round, player, allplayers, bomb, phase_countdowns: contagem } = lido.data;
  const jogadores = numerar(Object.entries(allplayers).flatMap(([id, j]) => (j && lerJogador(id, j)) || []));
  const equipe = (e: Equipe): EquipeEmJogo => {
    const t = e === "CT" ? map.team_ct : map.team_t;
    return { equipe: e, nome: NOMES_PADRAO.has(t.name.toUpperCase()) ? "" : t.name, placar: t.score, jogadores: jogadores.filter((j) => j.equipe === e) };
  };
  const trNaEsquerda = jogadores[0]?.equipe === "TR";
  const acabou = round.phase === "over";
  const plantada = round.bomb === "planted" && !acabou;
  const venceu: Equipe | null = round.win_team === "CT" ? "CT" : round.win_team === "T" ? "TR" : null;
  const jogados = map.team_ct.score + map.team_t.score;
  const motivo = Object.entries(map.round_wins).sort((a, b) => Number(b[0]) - Number(a[0]))[0]?.[1] ?? "";
  const motivoConfere = motivo.startsWith(venceu === "CT" ? "ct_" : "t_");
  return {
    mapa: map.name.split("/").at(-1) ?? "", fase: map.phase, round: jogados + (acabou ? 0 : 1),
    esquerda: equipe(trNaEsquerda ? "TR" : "CT"), direita: equipe(trNaEsquerda ? "CT" : "TR"),
    observado: jogadores.find((j) => j.steamId === player.steamid && j.vida > 0) ?? null,
    relogio: { fase: contagem.phase, segundos: Math.max(0, contagem.phase_ends_in) },
    bombaPlantada: plantada,
    desarmando: plantada && (bomb.state === "defusing" || contagem.phase === "defuse") ? { steamId: bomb.player } : null,
    plantando: !acabou && bomb.state === "planting" ? { steamId: bomb.player } : null,
    momento: acabou ? "FIM" : round.phase === "freezetime" ? "COMPRA" : "JOGANDO",
    vitoria: acabou && venceu ? { equipe: venceu, motivo: (motivoConfere && MOTIVOS.find(([r]) => r.test(motivo))?.[1]) || "" } : null,
  };
}

/** Descobre qual time da partida está em uma equipe: os lados trocam no intervalo e depois da faca. */
export function timeDaEquipe(equipe: EquipeEmJogo, times: Record<Lado, { jogadores: { steamId: string }[] }>): Lado | null {
  const presentes = (l: Lado) => times[l].jogadores.filter((j) => equipe.jogadores.some((e) => e.steamId === j.steamId)).length;
  const [a, b] = [presentes("A"), presentes("B")];
  return a === b ? null : a > b ? "A" : "B";
}

export type ModoDaTela = "AUTO" | "JOGO" | "TELAO";
/** `undefined`: sem dados do CS2. `null`: o CS2 respondeu, mas está no menu. */
export type LeituraDoJogo<J = JogoAoVivo> = J | null | undefined;

/** O telão cobre veto, aquecimento, intervalo e fim. O vídeo entra só com a partida rolando. */
export function escolherCena(dados: { modo: ModoDaTela; temVideo: boolean; jogo: LeituraDoJogo; status: StatusPartida | null }): "JOGO" | "TELAO" {
  const { modo, temVideo, jogo, status } = dados;
  if (!temVideo || modo === "TELAO") return "TELAO";
  if (modo === "JOGO") return "JOGO";
  if (jogo === undefined) return status === "AO_VIVO" ? "JOGO" : "TELAO";
  return jogo?.fase === "live" ? "JOGO" : "TELAO";
}
