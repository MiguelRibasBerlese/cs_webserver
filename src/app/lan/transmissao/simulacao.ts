import type { PartidaVisao } from "@/aplicacao/lan/estado";

/** Pacotes no formato do CS2, com partida inventada. Passam pelo mesmo leitor do jogo real. */
const [CONGELADO, AO_VIVO, FIM] = [7, 40, 6];
const CICLO = CONGELADO + AO_VIVO + FIM;
const PLANTOU = 20;
/** Segundo do round em que cada um cai, na ordem das teclas. `null` sobrevive. */
const QUEDAS: (number | null)[][] = [
  [12, 26, null, 17, 31, 9, 22, 28, 35, 38],
  [8, 14, 24, 30, 36, null, 19, 11, null, 27],
];
const FUZIS = { CT: ["m4a1_silencer", "m4a1", "awp", "famas", "m4a1"], T: ["ak47", "ak47", "awp", "galilar", "ak47"] };
const GRANADAS = ["smokegrenade", "flashbang", "hegrenade"];

export function simularGsi(partida: PartidaVisao, segundos: number) {
  const ciclo = Math.floor(segundos / CICLO);
  const t = segundos % CICLO;
  const quedas = QUEDAS[ciclo % 2];
  const venceuCt = ciclo % 2 === 0 ? false : true;
  const noRound = t - CONGELADO;
  const fase = t < CONGELADO ? "freezetime" : noRound < AO_VIVO ? "live" : "over";
  const plantada = noRound >= PLANTOU && fase === "live";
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
    const armas = [
      { name: "weapon_knife", type: "Knife", state: "holstered" },
      { name: time === "CT" ? "weapon_usp_silencer" : "weapon_glock", type: "Pistol", state: "holstered", ammo_clip: 12, ammo_reserve: 24 },
      { name: `weapon_${FUZIS[time][i % 5]}`, type: "Rifle", state: "active", ammo_clip: 30 - (Math.floor(segundos * 3) % 28), ammo_reserve: 90 },
      ...GRANADAS.slice(0, 1 + ((i + ciclo) % 3)).map((g) => ({ name: `weapon_${g}`, type: "Grenade", state: "holstered", ammo_reserve: 1 })),
      ...(i === 7 && !plantada ? [{ name: "weapon_c4", type: "C4", state: "holstered" }] : []),
    ];
    return [j.steamId, {
      name: j.nickname, observer_slot: i, team: time,
      state: { health: morto ? 0 : ferido, armor: morto ? 0 : 100, helmet: i % 5 !== 2, defusekit: time === "CT" && i % 2 === 0, money: 950 + ((i * 850 + ciclo * 300) % 6000), round_kills: abates, equip_value: 4100 + i * 150 },
      match_stats: { kills: 4 + ((i * 7) % 12) + abates, assists: i % 5, deaths: 5 + ((i * 3) % 8) + (morto ? 1 : 0) },
      weapons: morto ? {} : Object.fromEntries(armas.map((a, n) => [`weapon_${n}`, a])),
    }];
  }));

  const relogio = fase === "freezetime" ? CONGELADO - t : fase === "over" ? CICLO - t : plantada ? 40 - (noRound - PLANTOU) : 115 - noRound;
  return {
    map: {
      name: partida.mapa, phase: "live", round: ciclo, team_ct: { score: 6 + rounds(true), name: "" }, team_t: { score: 5 + rounds(false), name: "" },
      round_wins: { [String(11 + ciclo + 1)]: venceuCt ? "ct_win_elimination" : "t_win_bomb" },
    },
    round: { phase: fase, ...(fase === "over" && { win_team: venceuCt ? "CT" : "T" }), ...(plantada && { bomb: "planted" }) },
    player: { steamid: observado }, allplayers,
    phase_countdowns: { phase: plantada ? "bomb" : fase, phase_ends_in: relogio.toFixed(1) },
  };
}
