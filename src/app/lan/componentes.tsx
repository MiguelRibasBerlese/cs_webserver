import type { LinhaPlacar, PartidaVisao, TimeVisao } from "@/aplicacao/lan/estado";
import type { LinhaRanking } from "@/dominio/lan/pontuacao";
import type { JogadorLan } from "@/dominio/lan/tipos";

/** Vazio enquanto o veto não termina. */
export const nomeMapa = (mapa: string) => mapa.replace(/^de_/, "").replace(/^./, (l) => l.toUpperCase());
const decimal = (n: number, casas = 1) => n.toFixed(casas).replace(".", ",");

export function Avatar({ jogador, tamanho }: { jogador: Pick<JogadorLan, "nickname" | "avatarUrl">; tamanho: string }) {
  if (jogador.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- avatar pequeno da Steam; otimizar gastaria cota da Vercel
    return <img src={jogador.avatarUrl} alt="" className={`${tamanho} shrink-0 rounded-componente border border-border object-cover`} />;
  }
  return (
    <span aria-hidden className={`${tamanho} grid shrink-0 place-items-center rounded-componente border border-border bg-surface-high font-display font-semibold text-secondary`}>
      {jogador.nickname.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Placar({ time, venceu }: { time: TimeVisao; venceu: boolean }) {
  return (
    <section className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[34rem] text-left">
        <caption className="px-5 pt-4 pb-3 text-left font-display text-xl font-semibold">
          {time.nome} {venceu && <span className="ml-2 text-base font-medium text-victory">venceu</span>}
        </caption>
        <thead>
          <tr className="rotulo border-b border-border text-xs text-secondary">
            <th scope="col" className="px-5 py-2 font-medium">Jogador</th>
            {["K", "D", "A", "ADR", "HS%", "MVP", "Nota"].map((t) => <th key={t} scope="col" className="px-3 py-2 text-right font-medium last:pr-5">{t}</th>)}
          </tr>
        </thead>
        <tbody>
          {time.jogadores.map((j) => <LinhaDoPlacar key={j.steamId} jogador={j} />)}
        </tbody>
      </table>
    </section>
  );
}

function LinhaDoPlacar({ jogador: j }: { jogador: LinhaPlacar }) {
  return (
    <tr className="border-b border-border last:border-0">
      <th scope="row" className="px-5 py-2.5 font-medium">
        <span className="flex items-center gap-3"><Avatar jogador={j} tamanho="size-8" /><span className="max-w-48 truncate">{j.nickname}</span></span>
      </th>
      {[j.kills, j.deaths, j.assists, decimal(j.adr, 0), decimal(j.hs, 0), j.mvpsRound].map((v, i) => (
        <td key={i} className="px-3 py-2.5 text-right font-mono text-secondary first-of-type:text-primary">{v}</td>
      ))}
      <td className="py-2.5 pr-5 pl-3 text-right font-mono font-semibold">{decimal(j.nota, 2)}</td>
    </tr>
  );
}

export function Rounds({ partida }: { partida: PartidaVisao }) {
  if (!partida.rounds.length) return null;
  return (
    <ol aria-label="Vencedor de cada round" className="flex gap-1">
      {partida.rounds.map((r) => (
        <li key={r.numero} title={`Round ${r.numero}: ${partida[r.vencedor].nome}`} className="grid h-9 min-w-2 flex-1 grid-rows-2 gap-1">
          <span className={`rounded-sm ${r.vencedor === "A" ? "bg-primary" : "bg-surface-high"}`} />
          <span className={`rounded-sm ${r.vencedor === "B" ? "bg-primary" : "bg-surface-high"}`} />
        </li>
      ))}
    </ol>
  );
}

export function Ranking({ linhas }: { linhas: LinhaRanking[] }) {
  if (!linhas.length) return <p className="text-secondary">O ranking aparece quando a primeira partida terminar.</p>;
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[34rem] text-left">
        <thead>
          <tr className="rotulo border-b border-border text-xs text-secondary">
            <th scope="col" className="px-5 py-3 font-medium">Jogador</th>
            {["Jogos", "Vitórias", "MVPs", "K/D", "ADR", "Nota"].map((t) => <th key={t} scope="col" className="px-3 py-3 text-right font-medium last:pr-5">{t}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={l.steamId} className="border-b border-border last:border-0">
              <th scope="row" className="px-5 py-2.5 font-medium"><span className="mr-3 inline-block w-5 font-mono text-secondary">{i + 1}</span>{l.nickname}</th>
              {[l.partidas, l.vitorias, l.mvps, decimal(l.kills / Math.max(1, l.deaths), 2), decimal(l.adr, 0)].map((v, k) => (
                <td key={k} className="px-3 py-2.5 text-right font-mono text-secondary">{v}</td>
              ))}
              <td className="py-2.5 pr-5 pl-3 text-right font-mono font-semibold">{decimal(l.nota, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
