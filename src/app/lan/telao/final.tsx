"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { ladoVencedor, type LinhaRanking } from "@/dominio/lan/pontuacao";
import { CartasDaPartida, Destaques } from "../cartas";
import { Avatar, LADOS, nomeMapa, Ondas, Placar, Ranking, Rounds, semTime, SUAVE } from "../componentes";
import { useTelaLarga } from "../tela";
import { MvpDaPartida, MvpDoCampeonato } from "./mvp";
import { PlacarGrande } from "./telao";

type Cena = "VITORIA" | "MVP" | "DESTAQUES" | "PLACAR" | "RANKING" | "CAMPEONATO";
const DURACAO_MS: Record<Cena, number> = { VITORIA: 6000, MVP: 16000, DESTAQUES: 15000, PLACAR: 14000, RANKING: 14000, CAMPEONATO: 14000 };
const NOMES: Record<Cena, string> = { VITORIA: "Resultado", MVP: "MVP da partida", DESTAQUES: "Destaques", PLACAR: "Placar", RANKING: "Ranking", CAMPEONATO: "MVP do campeonato" };

/** Na TV as cenas se revezam sozinhas; no celular ficam uma embaixo da outra. */
export function Final({ partida: p, ranking, lider }: { partida: PartidaVisao; ranking: LinhaRanking[]; lider: LinhaRanking | null }) {
  const larga = useTelaLarga();
  const temMvp = p.mvp !== null;
  // Com uma partida só, o MVP do campeonato repetiria o da partida.
  const temLider = lider !== null && lider.partidas > 1;
  const cenas = useMemo<Cena[]>(() => ["VITORIA", ...(temMvp ? ["MVP", "DESTAQUES"] as const : []), "PLACAR", "RANKING", ...(temLider ? ["CAMPEONATO"] as const : [])], [temMvp, temLider]);
  const [escolhida, setCena] = useState<Cena>("VITORIA");
  const cena = cenas.includes(escolhida) ? escolhida : "VITORIA";

  useEffect(() => {
    if (!larga) return;
    const indice = cenas.indexOf(cena);
    // A vitória só abre a sequência; depois o rodízio volta para o MVP.
    const proxima = cenas[indice + 1] ?? cenas[1];
    const id = setTimeout(() => setCena(proxima), DURACAO_MS[cena]);
    const teclas = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setCena(proxima);
      if (e.key === "ArrowLeft") setCena(cenas[Math.max(0, indice - 1)]);
    };
    window.addEventListener("keydown", teclas);
    return () => { clearTimeout(id); window.removeEventListener("keydown", teclas); };
  }, [larga, cena, cenas]);

  const conteudo: Record<Cena, React.ReactNode> = {
    VITORIA: <Vitoria partida={p} />,
    MVP: <MvpDaPartida partida={p} />,
    DESTAQUES: <section className="cena-destaques"><CartasDaPartida partida={p} /><Destaques partida={p} atraso={1.8} /></section>,
    PLACAR: <PlacarFinal partida={p} />,
    RANKING: <section className="cena-ranking"><h2 className="titulo">Ranking da LAN</h2><Ranking linhas={ranking} /></section>,
    CAMPEONATO: lider && <MvpDoCampeonato lider={lider} />,
  };

  if (!larga) return <div className="final-celular">{cenas.filter((c) => c !== "VITORIA").map((c) => <div key={c}>{conteudo[c]}</div>)}</div>;
  return (
    <div className="final">
      <AnimatePresence mode="wait">
        <motion.div key={cena} className="cena" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>{conteudo[cena]}</motion.div>
      </AnimatePresence>
      <nav aria-label="Cenas do fim da partida" className="cenas">
        {cenas.map((c) => <button key={c} type="button" aria-label={NOMES[c]} aria-current={c === cena} onClick={() => setCena(c)}><span /></button>)}
      </nav>
    </div>
  );
}

function Vitoria({ partida: p }: { partida: PartidaVisao }) {
  const lado = ladoVencedor(p.A.placar, p.B.placar);
  const entra = (delay: number) => ({ initial: { opacity: 0, y: 60 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.8, ease: SUAVE } });
  return (
    <section className={`vitoria ${lado ? `lado-${lado}` : "empate"}`}>
      <Ondas />
      <motion.h1 className="titulo" {...entra(0.1)}>{lado ? <>{semTime(p[lado].nome)}<br />venceu</> : "Empate"}</motion.h1>
      <motion.p {...entra(0.35)}>{Math.max(p.A.placar, p.B.placar)} a {Math.min(p.A.placar, p.B.placar)} em {nomeMapa(p.mapa)}</motion.p>
      {lado && (
        <ul aria-label="Vencedores" className="vencedores">
          {p[lado].jogadores.map((j, i) => <motion.li key={j.steamId} initial={{ y: "120%" }} animate={{ y: 0 }} transition={{ delay: 0.7 + i * 0.12, duration: 0.7, ease: SUAVE }}><Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span></motion.li>)}
        </ul>
      )}
    </section>
  );
}

function PlacarFinal({ partida: p }: { partida: PartidaVisao }) {
  const lado = ladoVencedor(p.A.placar, p.B.placar);
  return (
    <div className="jogo encerrado">
      <PlacarGrande partida={p} />
      <Rounds partida={p} />
      <div className="tabelas">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} venceu={l === lado} />)}</div>
    </div>
  );
}
