"use client";
import confetti from "canvas-confetti";
import { animate, motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { LinhaRanking } from "@/dominio/lan/pontuacao";
import type { JogadorLan } from "@/dominio/lan/tipos";
import { CartaBrilhante } from "../cartas";
import { Avatar, decimal, nomeMapa, Ondas, SUAVE } from "../componentes";
import { FotoMapa } from "../mapas";

/** Segundos de suspense antes de a carta virar. */
const REVELA = 2.4;

/** Conta do zero até o valor. O texto certo já vem do servidor, então nunca fica em branco. */
function Contador({ valor, casas = 0, atraso }: { valor: number; casas?: number; atraso: number }) {
  const alvo = useRef<HTMLSpanElement>(null);
  const reduzido = useReducedMotionConfig();
  useEffect(() => {
    if (reduzido) return;
    const c = animate(0, valor, { delay: atraso, duration: 1.4, ease: SUAVE, onUpdate: (v) => { if (alvo.current) alvo.current.textContent = decimal(v, casas); } });
    return () => c.stop();
  }, [valor, casas, atraso, reduzido]);
  return <span ref={alvo}>{decimal(valor, casas)}</span>;
}

interface Numero { rotulo: string; valor: number; casas?: number; sufixo?: string }

export function MvpDaPartida({ partida: p }: { partida: PartidaVisao }) {
  const { mvp } = p;
  if (!mvp) return null;
  const adversario = mvp.lado === "A" ? "B" : "A";
  return (
    <Revelacao
      titulo="MVP da partida" suspense="O MVP da partida é" jogador={mvp} fundo={<FotoMapa mapa={p.mapa} className="fundo-mapa" />}
      legenda={`${p[mvp.lado].nome}, ${p[mvp.lado].placar} a ${p[adversario].placar} em ${nomeMapa(p.mapa)}`} etiqueta={mvp.tag?.nome} motivo={mvp.tag?.motivo}
      nota={mvp.nota}
      numeros={[
        { rotulo: "Kills", valor: mvp.kills }, { rotulo: "Mortes", valor: mvp.deaths }, { rotulo: "Assistências", valor: mvp.assists },
        { rotulo: "ADR", valor: mvp.adr }, { rotulo: "Headshot", valor: mvp.hs, sufixo: "%" }, { rotulo: "MVP de round", valor: mvp.mvpsRound },
      ]}
    />
  );
}

export function MvpDoCampeonato({ lider: l }: { lider: LinhaRanking }) {
  return (
    <Revelacao
      campeonato titulo="MVP do campeonato" suspense="Quem lidera o campeonato é" jogador={l} legenda={`Melhor nota da LAN em ${l.partidas} partidas`} nota={l.nota}
      numeros={[
        { rotulo: "Vitórias", valor: l.vitorias }, { rotulo: "MVPs de partida", valor: l.mvps }, { rotulo: "K/D", valor: l.kills / Math.max(1, l.deaths), casas: 2 },
        { rotulo: "Kills", valor: l.kills }, { rotulo: "ADR", valor: l.adr }, { rotulo: "Headshot", valor: l.hs, sufixo: "%" },
      ]}
    />
  );
}

/** Suspense no escuro, clarão, a carta vira e os números contam. */
function Revelacao({ titulo, suspense, jogador, legenda, etiqueta, motivo, nota, numeros, fundo, campeonato = false }: { titulo: string; suspense: string; jogador: Pick<JogadorLan, "steamId" | "nickname" | "avatarUrl">; legenda: string; etiqueta?: string; motivo?: string; nota: number; numeros: Numero[]; fundo?: ReactNode; campeonato?: boolean }) {
  const reduzido = useReducedMotionConfig();
  const id = jogador.steamId;
  const inicio = reduzido ? 0 : REVELA;
  useEffect(() => {
    if (reduzido) return;
    const jogar = (forca: number) => {
      for (const lado of [0, 1]) {
        void confetti({ particleCount: 110, spread: 80, startVelocity: forca, ticks: 340, scalar: 1.8, angle: lado ? 120 : 60, origin: { x: lado, y: 1 }, colors: ["#ff8a00", "#ffffff", "#ffd08a"] });
      }
    };
    const tempos = [[REVELA + 0.15, 75], [REVELA + 1.3, 60], [REVELA + 2.6, 85]].map(([t, f]) => setTimeout(() => jogar(f), t * 1000));
    return () => { tempos.forEach(clearTimeout); confetti.reset(); };
  }, [id, reduzido]);

  return (
    <section className={`mvp ${campeonato ? "campeonato" : ""}`}>
      {fundo}
      <motion.span aria-hidden className="raios" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: inicio, duration: 1.2, ease: SUAVE }} />
      {!reduzido && (
        <motion.div aria-hidden className="suspense" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: REVELA, duration: 0.15 }}>
          <motion.span className="mira" initial={{ scale: 2.4, rotate: -90, opacity: 0 }} animate={{ scale: [2.4, 1, 0.92, 1, 0.92, 0.1], rotate: 0, opacity: 1 }} transition={{ duration: REVELA, times: [0, 0.35, 0.5, 0.65, 0.85, 1], ease: "easeInOut" }} />
          <motion.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: [0, 1, 1, 0], y: 0 }} transition={{ duration: REVELA, times: [0, 0.25, 0.85, 1] }}>{suspense}</motion.p>
        </motion.div>
      )}
      <motion.div aria-hidden className="flash" initial={{ opacity: 0 }} animate={{ opacity: reduzido ? 0 : [0, 1, 0] }} transition={{ delay: REVELA - 0.12, duration: 0.7, times: [0, 0.18, 1] }} />
      <div className="retrato">
        {!reduzido && <motion.div className="onda-mvp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: inicio, duration: 0.01 }}><Ondas /></motion.div>}
        <motion.div className="entrada" initial={{ scale: 0.2, rotateY: 540, opacity: 0 }} animate={{ scale: 1, rotateY: 0, opacity: 1 }} transition={{ delay: inicio, duration: 1.3, ease: SUAVE, opacity: { delay: inicio, duration: 0.1 } }}>
          <CartaBrilhante>
            <span className="topo titulo">{titulo}</span>
            <Avatar jogador={jogador} className="avatar" />
            <span className="nick titulo">{jogador.nickname}</span>
            {etiqueta && <span className="etiqueta"><strong>{etiqueta}</strong></span>}
            <span className="nota-carta"><small>Nota</small>{decimal(nota, 2)}</span>
          </CartaBrilhante>
        </motion.div>
      </div>
      <div className="ficha-mvp">
        <h1 className={`titulo ${jogador.nickname.length > 9 ? "longo" : ""}`}>
          <span className="sr-only">{titulo}: </span>
          <motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: inicio + 0.7, duration: 0.7, ease: SUAVE }}>{jogador.nickname}</motion.span>
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: inicio + 1, duration: 0.5 }}>{legenda}{motivo && <><br /><strong>{motivo}</strong></>}</motion.p>
        <dl>
          {numeros.map((n, i) => (
            <motion.div key={n.rotulo} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: inicio + 1.1 + i * 0.1, duration: 0.6, ease: SUAVE }}>
              <dt>{n.rotulo}</dt><dd><Contador valor={n.valor} casas={n.casas} atraso={inicio + 1.1 + i * 0.1} />{n.sufixo}</dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}
