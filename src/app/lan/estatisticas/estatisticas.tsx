"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { EstadoLan, EstatisticasLan, PartidaVisao } from "@/aplicacao/lan/estado";
import type { LinhaRanking } from "@/dominio/lan/pontuacao";
import { CartaBrilhante, CartasDaPartida, Destaques, OrdemDaEscolha } from "../cartas";
import { Avatar, decimal, LADOS, LadosIniciais, Marca, nomeMapa, Placar, Ranking, Rounds, SUAVE } from "../componentes";
import { FotoMapa, MapasDoVeto } from "../mapas";
import { PlacarGrande } from "../telao/telao";
import { useEstado, useVersaoNova } from "../use-estado";

const INTERVALO_MS = 4000;
const ABAS = [["agora", "Agora"], ["ranking", "Ranking"], ["partidas", "Partidas"]] as const;
type Aba = (typeof ABAS)[number][0];

export function Estatisticas({ inicial, dados }: { inicial: EstadoLan; dados: EstatisticasLan }) {
  const { estado, conectado } = useEstado(inicial, INTERVALO_MS);
  useVersaoNova();
  const router = useRouter();
  const p = estado.partida;
  const [aba, setAba] = useState<Aba>(p && p.status !== "ENCERRADA" ? "agora" : dados.partidas.length ? "ranking" : "agora");

  // Uma partida que termina ou sai do ranking muda o histórico: busca de novo.
  const encerrada = p?.status === "ENCERRADA" ? p.id : null;
  const vista = useRef(encerrada);
  useEffect(() => {
    if (vista.current === encerrada) return;
    vista.current = encerrada;
    router.refresh();
  }, [encerrada, router]);

  return (
    <MotionConfig reducedMotion="user">
      <main className="publico mx-auto min-h-[100dvh] max-w-5xl px-4 pt-5 pb-20 sm:px-6">
        <header className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Início"><Marca versao="horizontal" className="h-16 sm:h-20" /></Link>
          <Link href="/lan/telao" className="botao">Ver o telão</Link>
        </header>
        <h1 className="sr-only">Estatísticas da LAN</h1>
        <div role="tablist" aria-label="Estatísticas da LAN" className="sticky top-0 z-10 mb-8 grid grid-cols-3 bg-base py-2">
          {ABAS.map(([id, nome]) => (
            <button
              key={id} type="button" role="tab" id={`aba-${id}`} aria-controls="conteudo" aria-selected={aba === id} tabIndex={aba === id ? 0 : -1} onClick={() => setAba(id)}
              onKeyDown={(e) => {
                const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!passo) return;
                const [nova] = ABAS[(ABAS.findIndex((a) => a[0] === id) + passo + ABAS.length) % ABAS.length];
                setAba(nova);
                document.getElementById(`aba-${nova}`)?.focus();
              }}
              className="relative min-h-12 cursor-pointer text-lg font-bold text-secondary transition-colors aria-selected:text-(--color-base)"
            >
              {aba === id && <motion.span layoutId="aba-ativa" className="absolute inset-0 rounded-componente bg-laranja" transition={{ duration: 0.35, ease: SUAVE }} />}
              <span className="relative">{nome}</span>
            </button>
          ))}
        </div>
        {!conectado && <p role="status" className="mb-6 rounded-componente bg-defeat px-4 py-3 font-semibold text-(--color-base)">Sem conexão. Mostrando os últimos dados recebidos.</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={aba} role="tabpanel" id="conteudo" aria-labelledby={`aba-${aba}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            {aba === "agora" && <Agora partida={p} />}
            {aba === "ranking" && <AbaRanking dados={dados} />}
            {aba === "partidas" && <Partidas partidas={dados.partidas} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}

const SITUACAO: Record<string, string> = { ESCOLHA: "Escolhendo os times", VETO: "Banindo os mapas", PRONTA: "Times prontos", AO_VIVO: "Ao vivo", ENCERRADA: "Última partida" };

function Agora({ partida: p }: { partida: PartidaVisao | null }) {
  if (!p) return <p className="text-lg text-secondary">Nenhuma partida agora. Os times aparecem aqui assim que a escolha começar.</p>;
  const jogou = p.status === "AO_VIVO" || p.status === "ENCERRADA";
  const vez = p.status === "ESCOLHA" ? p.vez : p.status === "VETO" ? p.veto?.vez : null;
  return (
    <div className="space-y-8">
      <div className="topo-partida">
        <FotoMapa mapa={p.mapa} className="fundo-mapa" />
        <p className="font-semibold">{SITUACAO[p.status]}</p>
        <h2 className="titulo text-5xl sm:text-6xl">{vez ? `Vez do ${p[vez].nome}` : nomeMapa(p.mapa) || "Mapa no veto"}</h2>
      </div>
      {jogou && <><PlacarGrande partida={p} /><Rounds partida={p} /></>}
      {p.status === "ENCERRADA" ? <><CartasDaPartida partida={p} /><Destaques partida={p} /></> : p.status === "AO_VIVO" ? <Tabelas partida={p} /> : <OrdemDaEscolha partida={p} />}
      {p.status === "ESCOLHA" && p.disponiveis.length > 0 && (
        <section><h3 className="titulo mb-4 text-2xl">Ainda sem time</h3>
          <ul className="flex flex-wrap gap-2">{p.disponiveis.map((j) => <motion.li layout key={j.steamId} className="flex items-center gap-2 rounded-componente bg-surface-high py-1.5 pr-3 pl-1.5 font-semibold"><Avatar jogador={j} className="size-9" />{j.nickname}</motion.li>)}</ul>
        </section>
      )}
      {(p.status === "VETO" || p.status === "PRONTA") && <div className="space-y-5"><LadosIniciais partida={p} />{p.veto && <MapasDoVeto veto={p.veto} nomes={{ A: p.A.nome, B: p.B.nome }} />}</div>}
    </div>
  );
}

const Tabelas = ({ partida: p }: { partida: PartidaVisao }) => <div className="grid gap-6 lg:grid-cols-2">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} />)}</div>;

function AbaRanking({ dados: { ranking, mvpCampeonato } }: { dados: EstatisticasLan }) {
  return (
    <div className="space-y-12">
      {mvpCampeonato && <Lider lider={mvpCampeonato} />}
      <Ranking linhas={ranking} />
    </div>
  );
}

function Lider({ lider: l }: { lider: LinhaRanking }) {
  const numeros: [string, string | number][] = [["Partidas", l.partidas], ["Vitórias", l.vitorias], ["MVPs de partida", l.mvps], ["K/D", decimal(l.kills / Math.max(1, l.deaths), 2)], ["ADR", decimal(l.adr, 0)], ["Headshot", `${decimal(l.hs, 0)}%`]];
  return (
    <section className="campeonato grid items-center justify-items-center gap-8 sm:grid-cols-[auto_1fr] sm:justify-items-start sm:gap-12">
      <CartaBrilhante>
        <span className="topo titulo">MVP do campeonato</span>
        <Avatar jogador={l} className="avatar" />
        <span className="nick titulo">{l.nickname}</span>
        <span className="nota-carta"><small>Nota</small>{decimal(l.nota, 2)}</span>
      </CartaBrilhante>
      <div className="w-full space-y-6">
        <div className="space-y-2">
          <h2 className="titulo text-4xl sm:text-5xl">{l.nickname} lidera a LAN</h2>
          <p className="text-secondary">Melhor nota somando todas as partidas. Pode mudar até o último jogo.</p>
        </div>
        <dl className="grid grid-cols-3 gap-x-4 gap-y-5">{numeros.map(([rotulo, valor]) => <div key={rotulo} className="flex flex-col-reverse justify-end"><dt className="text-sm text-secondary">{rotulo}</dt><dd className="titulo text-4xl">{valor}</dd></div>)}</dl>
      </div>
    </section>
  );
}

function Partidas({ partidas }: { partidas: PartidaVisao[] }) {
  const [aberta, setAberta] = useState<number | null>(partidas[0]?.id ?? null);
  if (!partidas.length) return <p className="text-lg text-secondary">Nenhuma partida terminou ainda.</p>;
  return (
    <ol className="space-y-4">
      {partidas.map((p, i) => {
        const abriu = aberta === p.id;
        return (
          <li key={p.id} className="overflow-hidden rounded-card bg-surface/60">
            <h2>
              <button type="button" aria-expanded={abriu} aria-controls={`partida-${p.id}`} onClick={() => setAberta(abriu ? null : p.id)} className="topo-partida w-full cursor-pointer text-left">
                <FotoMapa mapa={p.mapa} className="fundo-mapa" />
                <span className="font-semibold">Partida {partidas.length - i} em {nomeMapa(p.mapa)}{p.mvp && `, MVP ${p.mvp.nickname}`}</span>
                <span className="titulo text-3xl sm:text-4xl"><span className="text-laranja">{p.A.nome} {p.A.placar}</span> a <span className="text-claro">{p.B.placar} {p.B.nome}</span></span>
              </button>
            </h2>
            {abriu && (
              <motion.div id={`partida-${p.id}`} className="space-y-9 p-4 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
                <CartasDaPartida partida={p} />
                <Destaques partida={p} />
                <Rounds partida={p} />
                <Tabelas partida={p} />
                <section><h3 className="titulo mb-4 text-2xl">Como os times foram montados</h3><OrdemDaEscolha partida={p} /></section>
                {p.veto && <section><h3 className="titulo mb-4 text-2xl">Veto de mapas</h3><MapasDoVeto veto={p.veto} nomes={{ A: p.A.nome, B: p.B.nome }} estatico /></section>}
              </motion.div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
