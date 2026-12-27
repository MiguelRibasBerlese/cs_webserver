// Faz o papel do servidor de CS2: baixa a partida e envia os eventos no formato do MatchZy 0.8.15.
// Uso: npm run lan:simular -- '<comando copiado do painel>' [milissegundos por round]
const [url, chave, token] = [...(process.argv[2] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const espera = Number(process.argv[3] ?? 1500);
if (!token) throw new Error("Cole entre aspas simples o comando gerado pelo painel.");

const resposta = await fetch(url, { headers: { [chave]: token } });
if (!resposta.ok) throw new Error(`Config recusada: ${resposta.status} ${await resposta.text()}`);
const cfg = await resposta.json();
const destino = cfg.cvars.matchzy_remote_log_url;
const cabecalho = { [cfg.cvars.matchzy_remote_log_header_key]: cfg.cvars.matchzy_remote_log_header_value };
const enviar = async (evento) => {
  const r = await fetch(destino, { method: "POST", headers: { "Content-Type": "application/json", ...cabecalho }, body: JSON.stringify({ matchid: cfg.matchid, map_number: 0, ...evento }) });
  console.log(evento.event, evento.team1 ? `${evento.team1.score}-${evento.team2.score}` : "", r.status);
  if (!r.ok) process.exitCode = 1;
};
const sorte = (n) => Math.floor(Math.random() * n);
const zerado = () => ({ kills: 0, deaths: 0, assists: 0, damage: 0, headshot_kills: 0, rounds_played: 0, utility_damage: 0, enemies_flashed: 0, "2k": 0, "3k": 0, "4k": 0, "5k": 0, "1v1": 0, "1v2": 0, kast: 0, mvp: 0 });
const montar = (time) => Object.entries(time.players).map(([steamid, name]) => ({ steamid, name, stats: zerado() }));
const times = [montar(cfg.team1), montar(cfg.team2)];
const placar = [0, 0];
// Com "knife" o servidor não avisa o lado: ele só aparece no vencedor do primeiro round.
const comecaDeCt = { team1_ct: 0, team2_ct: 1 }[cfg.map_sides[0]] ?? sorte(2);
console.log("lados", cfg.map_sides[0], `CT: ${cfg[`team${comecaDeCt + 1}`].name}`);
const time = (i, comJogadores = true) => ({ id: "", name: cfg[`team${i + 1}`].name, series_score: 0, score: placar[i], score_ct: 0, score_t: 0, players: comJogadores ? times[i] : [] });

await enviar({ event: "series_start", num_maps: 1 });
await enviar({ event: "going_live" });
while (Math.max(...placar) < 13 && placar[0] + placar[1] < 24) {
  const v = sorte(2);
  // Uma troca de lado depois do round 12, como no jogo.
  const ct = placar[0] + placar[1] < 12 ? comecaDeCt : 1 - comecaDeCt;
  placar[v]++;
  for (const j of times.flat()) { j.stats.rounds_played++; j.stats.utility_damage += sorte(12); j.stats.enemies_flashed += sorte(3); }
  const abater = (autores, vitimas, total) => {
    const doRound = new Map();
    for (const vitima of vitimas.slice(0, total)) {
      const autor = autores[Math.min(sorte(autores.length), sorte(autores.length))].stats;
      vitima.stats.deaths++; autor.kills++; autor.damage += 85 + sorte(16);
      if (sorte(2)) autor.headshot_kills++;
      if (!sorte(3)) autores[sorte(autores.length)].stats.assists++;
      doRound.set(autor, (doRound.get(autor) ?? 0) + 1);
    }
    for (const [s, n] of doRound) if (n >= 2) s[`${n}k`]++;
    return [...doRound].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const melhor = abater(times[v], times[1 - v], times[1 - v].length);
  abater(times[1 - v], times[v], sorte(times[v].length));
  if (melhor) melhor.mvp++;
  const fim = { event: "round_end", round_number: placar[0] + placar[1], reason: 8, round_time: 0, winner: { side: v === ct ? "3" : "2", team: placar[0] > placar[1] ? "team1" : "team2" }, team1: time(0), team2: time(1) };
  if (Math.max(...placar) === 13 || placar[0] + placar[1] === 24) {
    // Como no plugin: os dois últimos eventos saem juntos.
    await Promise.all([enviar({ event: "map_result", winner: { side: "3", team: "team1" }, team1: time(0, false), team2: time(1, false) }), enviar(fim)]);
  } else await enviar(fim);
  await new Promise((r) => setTimeout(r, espera));
}
