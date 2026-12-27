import type { PartidaVisao } from "@/aplicacao/lan/estado";

/** Pacotes no formato do CS2, com partida inventada. Passam pelo mesmo leitor do jogo real. */
const [CONGELADO, AO_VIVO, FIM] = [12, 54, 7];
const CICLO = CONGELADO + AO_VIVO + FIM;
/** Nos rounds pares falta kit e a bomba explode; nos ímpares o desarme acaba meio segundo antes. */
const RODADAS = [{ plantou: 14, desarma: 46.5, quem: 1 }, { plantou: 14.6, desarma: 49, quem: 4 }];
export const PLANTIO = CONGELADO + RODADAS[0].plantou;
export const FIM_DO_QUINTO = 5 * CICLO - FIM;
/** Segundo do round em que cada um cai, na ordem das teclas. `null` sobrevive. */
const QUEDAS: (number | null)[][] = [
  [12, null, 26, 17, 31, 9, 22, 28, 35, null],
  [8, 14, 24, 30, null, 36, 19, 11, 42, 27],
];
const FUZIS = { CT: ["m4a1_silencer", "m4a1", "awp", "famas", "m4a1"], T: ["ak47", "ak47", "awp", "galilar", "ak47"] };
/** Balas por pente e pentes de reserva, como no CS2 desde março de 2026. */
const PENTES: Record<string, [number, number]> = { m4a1_silencer: [20, 3], m4a1: [30, 4], awp: [5, 2], famas: [25, 4], ak47: [30, 3], galilar: [35, 4] };
const TROCA_DE_PENTE_S = 18;
const GRANADAS = ["smokegrenade", "flashbang", "hegrenade"];

export function simularGsi(partida: PartidaVisao, segundos: number) {
  const ciclo = Math.floor(segundos / CICLO);
  const t = segundos % CICLO;
  const { plantou, desarma, quem } = RODADAS[ciclo % 2];
  const quedas = QUEDAS[ciclo % 2];
  const venceuCt = ciclo % 2 === 1;
  const noRound = t - CONGELADO;
  const fase = t < CONGELADO ? "freezetime" : noRound < AO_VIVO ? "live" : "over";
  const plantada = noRound >= plantou && fase === "live";
  const desarmando = noRound >= desarma && fase === "live";
  const ids = [...partida.A.jogadores, ...partida.B.jogadores];
  const caiu = (i: number) => { const q = quedas[i]; return fase !== "freezetime" && q !== null && noRound >= q; };
  const vivos = ids.map((_, i) => i).filter((i) => !caiu(i));
  const observado = ids[vivos[Math.floor(segundos / 6) % vivos.length]].steamId;
  const rounds = (ct: boolean) => Array.from({ length: ciclo + (fase === "over" ? 1 : 0) }, (_, i) => i % 2 === 1).filter((c) => c === ct).length;

  const allplayers = Object.fromEntries(ids.map((j, i) => {
    const time = i < 5 ? "CT" : "T";
    const morto = caiu(i);
    const abates = quedas.filter((q, v) => q !== null && fase !== "freezetime" && noRound >= q && (v < 5) !== (i < 5) && (v + ciclo) % 5 === i % 5).length;
    const ferido = !morto && fase !== "freezetime" && noRound > 6 + i * 2 ? 23 + ((i * 37) % 60) : 100;
    const fuzil = FUZIS[time][i % 5];
    const [balas, reserva] = PENTES[fuzil];
    const atirando = fase === "freezetime" ? 0 : noRound;
    const armas = [
      { name: "weapon_knife", type: "Knife", state: "holstered" },
      { name: time === "CT" ? "weapon_usp_silencer" : "weapon_glock", type: "Pistol", state: "holstered", ammo_clip: 12, ammo_clip_max: 12, ammo_reserve: 2 },
      { name: `weapon_${fuzil}`, type: "Rifle", state: "active", ammo_clip: balas - Math.floor(((atirando % TROCA_DE_PENTE_S) / TROCA_DE_PENTE_S) * balas * 0.8), ammo_clip_max: balas, ammo_reserve: Math.max(0, reserva - Math.floor(atirando / TROCA_DE_PENTE_S)) },
      ...GRANADAS.slice(0, 1 + ((i + ciclo) % 3)).map((g) => ({ name: `weapon_${g}`, type: "Grenade", state: "holstered", ammo_reserve: 1 })),
      ...(i === 7 && !plantada ? [{ name: "weapon_c4", type: "C4", state: "holstered" }] : []),
    ];
    return [j.steamId, {
      name: j.nickname, observer_slot: i, team: time,
      state: { health: morto ? 0 : ferido, armor: morto ? 0 : 100, helmet: i % 5 !== 2, defusekit: time === "CT" && i % 2 === 0, money: 950 + ((i * 850 + ciclo * 300) % 6000), round_kills: abates, equip_value: 4100 + i * 150 },
      match_stats: { kills: ciclo * ((i * 7) % 3) + abates, assists: Math.min(ciclo, i % 5), deaths: Math.floor(ciclo * 0.8) + (morto ? 1 : 0) },
      weapons: morto ? {} : Object.fromEntries(armas.map((a, n) => [`weapon_${n}`, a])),
    }];
  }));

  const relogio = fase === "freezetime" ? CONGELADO - t : fase === "over" ? CICLO - t : desarmando ? (quem % 2 ? 10 : 5) - (noRound - desarma) : plantada ? 40 - (noRound - plantou) : 115 - noRound;
  return {
    map: {
      name: partida.mapa, phase: "live", round: ciclo, team_ct: { score: rounds(true), name: "" }, team_t: { score: rounds(false), name: "" },
      round_wins: { [String(ciclo + 1)]: venceuCt ? "ct_win_defuse" : "t_win_bomb" },
    },
    round: { phase: fase, ...(fase === "over" && { win_team: venceuCt ? "CT" : "T" }), ...(plantada && { bomb: "planted" }) },
    player: { steamid: observado }, allplayers,
    ...(plantada && { bomb: { state: desarmando ? "defusing" : "planted", ...(desarmando && { player: ids[quem].steamId }) } }),
    phase_countdowns: { phase: desarmando ? "defuse" : plantada ? "bomb" : fase, phase_ends_in: relogio.toFixed(1) },
  };
}
