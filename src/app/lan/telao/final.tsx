"use client";
import confetti from "canvas-confetti";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { ladoVencedor, type LinhaRanking } from "@/dominio/lan/pontuacao";
import { Avatar, decimal, LADOS, nomeMapa, Ondas, Placar, Ranking, Rounds, semTime, SUAVE, type Fotos } from "../componentes";
import { PlacarGrande } from "./telao";

type Cena = "VITORIA" | "MVP" | "PLACAR" | "RANKING";
const DURACAO_MS: Record<Cena, number> = { VITORIA: 6000, MVP: 16000, PLACAR: 14000, RANKING: 14000 };
const NOMES: Record<Cena, string> = { VITORIA: "Resultado", MVP: "MVP", PLACAR: "Placar", RANKING: "Ranking" };

const TELA_LARGA = "(min-width: 1024px) and (orientation: landscape)";
const observarTela = (avisar: () => void) => {
  const m = window.matchMedia(TELA_LARGA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

/** Na TV as cenas se revezam sozinhas; no celular ficam uma embaixo da outra. */
export function Final({ partida: p, ranking, fotos }: { partida: PartidaVisao; ranking: LinhaRanking[]; fotos: Fotos }) {
  const larga = useSyncExternalStore(observarTela, () => window.matchMedia(TELA_LARGA).matches, () => true);
  const cenas: Cena[] = p.mvp ? ["VITORIA", "MVP", "PLACAR", "RANKING"] : ["VITORIA", "PLACAR", "RANKING"];
  const [escolhida, setCena] = useState<Cena>("VITORIA");
  const cena = cenas.includes(escolhida) ? escolhida : "VITORIA";
  const indice = cenas.indexOf(cena);
  const quantas = cenas.length;

  useEffect(() => {
    if (!larga) return;
    const lista: Cena[] = quantas === 4 ? ["VITORIA", "MVP", "PLACAR", "RANKING"] : ["VITORIA", "PLACAR", "RANKING"];
    // A vitória só abre a sequência; depois o rodízio volta para o MVP.
    const proxima = lista[indice + 1] ?? lista[1];
    const id = setTimeout(() => setCena(proxima), DURACAO_MS[cena]);
    const teclas = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setCena(proxima);
      if (e.key === "ArrowLeft") setCena(lista[Math.max(0, indice - 1)]);
    };
    window.addEventListener("keydown", teclas);
    return () => { clearTimeout(id); window.removeEventListener("keydown", teclas); };
  }, [larga, cena, indice, quantas]);

  const conteudo: Record<Cena, React.ReactNode> = {
    VITORIA: <Vitoria partida={p} />,
    MVP: <Mvp partida={p} />,
    PLACAR: <PlacarFinal partida={p} />,
    RANKING: <section className="cena-ranking"><h2 className="titulo">Ranking da LAN</h2><Ranking linhas={ranking} fotos={fotos} /></section>,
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

/** Conta do zero até o valor. O texto certo já vem do servidor, então nunca fica em branco. */
function Contador({ valor, casas = 0, atraso }: { valor: number; casas?: number; atraso: number }) {
  const alvo = useRef<HTMLSpanElement>(null);
  const reduzido = useReducedMotion();
  useEffect(() => {
    if (reduzido) return;
    const c = animate(0, valor, { delay: atraso, duration: 1.4, ease: SUAVE, onUpdate: (v) => { if (alvo.current) alvo.current.textContent = decimal(v, casas); } });
    return () => c.stop();
  }, [valor, casas, atraso, reduzido]);
  return <span ref={alvo}>{decimal(valor, casas)}</span>;
}

/** A foto do MVP no centro da explosão, com o título girando em volta. */
function Mvp({ partida: p }: { partida: PartidaVisao }) {
  const mvp = p.mvp;
  const reduzido = useReducedMotion();
  const id = mvp?.steamId;
  useEffect(() => {
    if (!id || reduzido) return;
        const jogar = () => {
      for (const lado of [0, 1]) {
        void confetti({ particleCount: 90, spread: 75, startVelocity: 70, ticks: 320, scalar: 1.8, angle: lado ? 120 : 60, origin: { x: lado, y: 1 }, colors: ["#0b0a09", "#ffffff", "#ffd08a"] });
      }
    };
    const tempos = [1100, 2300].map((t) => setTimeout(jogar, t));
    return () => { tempos.forEach(clearTimeout); confetti.reset(); };
  }, [id, reduzido]);

  if (!mvp) return null;
  const numeros: { rotulo: string; valor: number; casas?: number; sufixo?: string }[] = [
    { rotulo: "Kills", valor: mvp.kills }, { rotulo: "Mortes", valor: mvp.deaths }, { rotulo: "ADR", valor: mvp.adr },
    { rotulo: "Headshot", valor: mvp.hs, sufixo: "%" }, { rotulo: "MVP de round", valor: mvp.mvpsRound }, { rotulo: "Nota", valor: mvp.nota, casas: 2 },
  ];
  return (
    <section className="mvp">
      <div className="retrato">
        <Ondas />
        <motion.svg className="anel" viewBox="0 0 800 800" aria-hidden initial={{ scale: 0.4, opacity: 0, rotate: -120 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ delay: 0.4, duration: 1.4, ease: SUAVE }}>
          <path id="volta-mvp" d="M400 70a330 330 0 1 1-.1 0" fill="none" />
          <text className="giro" fontSize="78" fontWeight="900" style={{ fontStretch: "75%" }}><textPath href="#volta-mvp" textLength="2060">{"MVP da partida • ".repeat(3).replaceAll(" ", "\u00a0")}</textPath></text>
        </motion.svg>
        <motion.div className="foto" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1, duration: 0.8, ease: SUAVE }}><Avatar jogador={mvp} className="avatar" /></motion.div>
      </div>
      <div className="ficha-mvp">
        <h1 className={`titulo ${mvp.nickname.length > 9 ? "longo" : ""}`}>
          <span className="sr-only">MVP da partida: </span>
          <motion.span initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ delay: 1, duration: 0.7, ease: SUAVE }}>{mvp.nickname}</motion.span>
        </h1>
        <p>{p[mvp.lado].nome}, {p[mvp.lado].placar} a {p[mvp.lado === "A" ? "B" : "A"].placar} em {nomeMapa(p.mapa)}</p>
        <dl>
          {numeros.map((n, i) => (
            <motion.div key={n.rotulo} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 + i * 0.09, duration: 0.6, ease: SUAVE }}>
              <dt>{n.rotulo}</dt><dd><Contador valor={n.valor} casas={n.casas} atraso={1.3 + i * 0.09} />{n.sufixo}</dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}
