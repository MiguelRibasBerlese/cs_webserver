"use client";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";
import { Avatar, nomeMapa, Placar, Ranking, Rounds } from "../componentes";
import { useEstado } from "../use-estado";

const LADOS: Lado[] = ["A", "B"];
const decimal = (n: number, casas: number) => n.toFixed(casas).replace(".", ",");

export function Telao({ inicial }: { inicial: EstadoLan }) {
  const { estado, conectado } = useEstado(inicial);
  const p = estado.partida;
  return (
    <main className="telao mx-auto flex max-w-[110rem] flex-col gap-8 p-6 lg:p-10">
      {!conectado && <p role="status" className="rounded-componente border border-defeat px-4 py-2 text-defeat">Sem conexão. Mostrando o último placar recebido.</p>}
      {!p && <Espera estado={estado} />}
      {p?.status === "ESCOLHA" && <EscolhaAoVivo partida={p} />}
      {p?.status === "VETO" && <VetoAoVivo partida={p} />}
      {p?.status === "PRONTA" && <TimesProntos partida={p} />}
      {p?.status === "AO_VIVO" && <Jogo partida={p} />}
      {p?.status === "ENCERRADA" && <Final partida={p} estado={estado} />}
    </main>
  );
}

function Espera({ estado }: { estado: EstadoLan }) {
  return (
    <>
      <h1 className="font-display text-5xl font-semibold tracking-tight lg:text-7xl">A LAN vai começar</h1>
      <Ranking linhas={estado.ranking} />
    </>
  );
}

function EscolhaAoVivo({ partida: p }: { partida: PartidaVisao }) {
  return (
    <>
      <h1 className="font-display text-5xl font-semibold tracking-tight lg:text-7xl">
        {p.vez && <><span className="text-accent">{p[p.vez].jogadores[0]?.nickname}</span> escolhe</>}
      </h1>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.2fr_1fr]">
        <Escalacao partida={p} lado="A" />
        <section className="order-first lg:order-none">
          <h2 className="mb-4 font-display text-2xl font-semibold">Disponíveis</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {p.disponiveis.map((j) => (
              <li key={j.steamId} className="entra flex items-center gap-4 rounded-componente border border-border bg-surface p-4 text-xl font-medium">
                <Avatar jogador={j} tamanho="size-12" /><span className="truncate">{j.nickname}</span>
              </li>
            ))}
          </ul>
        </section>
        <Escalacao partida={p} lado="B" />
      </div>
    </>
  );
}

function VetoAoVivo({ partida: p }: { partida: PartidaVisao }) {
  if (!p.veto) return null;
  return (
    <>
      <h1 className="font-display text-5xl font-semibold tracking-tight lg:text-7xl">
        {p.veto.vez && <><span className="text-accent">{p[p.veto.vez].jogadores[0]?.nickname}</span> bane um mapa</>}
      </h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {p.veto.mapas.map(({ mapa, banidoPor }) => (
          <li key={mapa} className={`flex min-h-36 flex-col justify-between rounded-card border border-border p-6 ${banidoPor ? "text-tertiary" : "bg-surface"}`}>
            <span className={`font-display text-4xl font-semibold ${banidoPor ? "line-through" : ""}`}>{nomeMapa(mapa)}</span>
            {banidoPor && <span className="truncate text-lg text-secondary">Banido por {p[banidoPor].nome}</span>}
          </li>
        ))}
      </ul>
      <div className="grid items-start gap-6 lg:grid-cols-2">{LADOS.map((l) => <Escalacao key={l} partida={p} lado={l} />)}</div>
    </>
  );
}

function Escalacao({ partida, lado }: { partida: PartidaVisao; lado: Lado }) {
  const time = partida[lado];
  return (
    <section className={`rounded-card border bg-surface p-6 ${partida.vez === lado ? "border-accent" : "border-border"}`}>
      <h2 className="mb-5 truncate font-display text-3xl font-semibold">{time.nome}</h2>
      <ol className="space-y-3">
        {time.jogadores.map((j, i) => (
          <li key={j.steamId} className="entra flex items-center gap-4 text-2xl font-medium">
            <Avatar jogador={j} tamanho="size-14" /><span className="truncate">{j.nickname}</span>
            {i === 0 && partida.modo === "CAPITAES" && <span className="ml-auto text-base text-secondary">capitão</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function TimesProntos({ partida: p }: { partida: PartidaVisao }) {
  return (
    <>
      <div>
        <h1 className="font-display text-5xl font-semibold tracking-tight lg:text-7xl">{nomeMapa(p.mapa)}</h1>
        <p className="mt-3 text-2xl text-secondary">Entrem no servidor e digitem <span className="font-mono text-primary">.ready</span> no chat.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">{LADOS.map((l) => <Escalacao key={l} partida={p} lado={l} />)}</div>
      {p.disponiveis.length > 0 && <p className="text-xl text-secondary">De fora nesta: {p.disponiveis.map((j) => j.nickname).join(", ")}</p>}
    </>
  );
}

function PlacarGrande({ partida: p }: { partida: PartidaVisao }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 lg:gap-10">
      <p className="truncate text-right font-display text-2xl font-semibold lg:text-5xl">{p.A.nome}</p>
      <h1 className="font-mono text-6xl font-bold tracking-tight lg:text-9xl" aria-label={`${p.A.nome} ${p.A.placar}, ${p.B.nome} ${p.B.placar}`}>
        {p.A.placar}<span className="px-2 text-tertiary lg:px-4">:</span>{p.B.placar}
      </h1>
      <p className="truncate font-display text-2xl font-semibold lg:text-5xl">{p.B.nome}</p>
    </div>
  );
}

function Tabelas({ partida: p }: { partida: PartidaVisao }) {
  const fim = p.status === "ENCERRADA";
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Placar time={p.A} venceu={fim && p.A.placar > p.B.placar} />
      <Placar time={p.B} venceu={fim && p.B.placar > p.A.placar} />
    </div>
  );
}

function Jogo({ partida: p }: { partida: PartidaVisao }) {
  return (
    <>
      <p className="text-center text-xl text-secondary">{nomeMapa(p.mapa)}, <span className="text-accent">ao vivo</span></p>
      <PlacarGrande partida={p} />
      <Rounds partida={p} />
      <Tabelas partida={p} />
    </>
  );
}

function Final({ partida: p, estado }: { partida: PartidaVisao; estado: EstadoLan }) {
  return (
    <>
      {p.mvp && (
        <section className="entra grid items-center gap-8 rounded-card border border-border bg-surface p-6 lg:grid-cols-[auto_1fr_auto] lg:p-10">
          <Avatar jogador={p.mvp} tamanho="size-32 text-6xl lg:size-52 lg:text-8xl" />
          <div className="min-w-0">
            <p className="font-display text-2xl font-semibold text-accent lg:text-3xl">MVP da partida</p>
            <h1 className="truncate pb-2 font-display text-5xl leading-tight font-bold tracking-tight lg:text-8xl">{p.mvp.nickname}</h1>
            <p className="text-xl text-secondary">{p[p.mvp.lado].nome}, {nomeMapa(p.mapa)}, {p.A.placar} a {p.B.placar}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-10 gap-y-5">
            {[["K / D", `${p.mvp.kills} / ${p.mvp.deaths}`], ["ADR", decimal(p.mvp.adr, 0)], ["Headshot", `${decimal(p.mvp.hs, 0)}%`], ["Nota", decimal(p.mvp.nota, 2)]].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex flex-col-reverse"><dt className="text-secondary">{rotulo}</dt><dd className="font-mono text-3xl font-semibold whitespace-nowrap lg:text-4xl">{valor}</dd></div>
            ))}
          </dl>
        </section>
      )}
      <Rounds partida={p} />
      <Tabelas partida={p} />
      <section><h2 className="mb-4 font-display text-3xl font-semibold">Ranking da LAN</h2><Ranking linhas={estado.ranking} /></section>
    </>
  );
}
