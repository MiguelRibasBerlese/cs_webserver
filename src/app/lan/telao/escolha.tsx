"use client";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan, Lado } from "@/dominio/lan/tipos";
import { Avatar, nomeMapa, semTime, SUAVE } from "../componentes";
import { FotoMapa, MapasDoVeto } from "../mapas";

const nomeDaVez = (p: PartidaVisao, lado: Lado) => (p.modo === "CAPITAES" ? p[lado].jogadores[0]?.nickname : semTime(p[lado].nome));

function Vez({ partida: p, lado, acao }: { partida: PartidaVisao; lado: Lado | null; acao: string }) {
  return (
    <h1 className={`vez titulo ${lado ? `lado-${lado}` : ""}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={lado ?? "fim"} initial={{ y: "60%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-60%", opacity: 0 }} transition={{ duration: 0.25, ease: SUAVE }}>
          {lado && <><strong>{nomeDaVez(p, lado)}</strong> {acao}</>}
        </motion.span>
      </AnimatePresence>
    </h1>
  );
}

export function EscolhaAoVivo({ partida: p }: { partida: PartidaVisao }) {
  const vagas = Math.min(5, Math.floor((p.A.jogadores.length + p.B.jogadores.length + p.disponiveis.length) / 2));
  return (
    <LayoutGroup>
      <div className="escolha">
        <Vez partida={p} lado={p.vez} acao="escolhe" />
        <Escalacao partida={p} lado="A" vagas={vagas} />
        <ul className={`disponiveis lado-${p.vez ?? "A"}`} aria-label="Disponíveis" style={{ "--quantos": p.disponiveis.length } as React.CSSProperties}>
          <AnimatePresence mode="popLayout">
            {p.disponiveis.map((j, i) => (
              <motion.li key={j.steamId} layoutId={`ficha-${j.steamId}`} className="opcao" style={{ "--i": i } as React.CSSProperties} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: SUAVE }}>
                <Avatar jogador={j} className="avatar" /><span className="nick">{j.nickname}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <Escalacao partida={p} lado="B" vagas={vagas} />
      </div>
    </LayoutGroup>
  );
}

/** O `layoutId` faz a ficha voar da lista de disponíveis para o time que escolheu. */
function Ficha({ jogador: j, capitao = false, atraso }: { jogador: JogadorLan; capitao?: boolean; atraso?: number }) {
  return (
    <motion.li layoutId={`ficha-${j.steamId}`} className="ficha" initial={atraso === undefined ? false : { opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: atraso ?? 0, duration: 0.8, ease: SUAVE }}>
      <Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span>
      {capitao && <span className="capitao">capitão</span>}
    </motion.li>
  );
}

function Escalacao({ partida: p, lado, vagas }: { partida: PartidaVisao; lado: Lado; vagas: number }) {
  const { jogadores, nome } = p[lado];
  const pronta = p.status === "PRONTA";
  return (
    <motion.section className={`escalacao lado-${lado} ${p.vez === lado ? "na-vez" : ""}`} initial={pronta ? { x: lado === "A" ? "-100%" : "100%" } : false} animate={{ x: 0 }} transition={{ duration: 0.9, ease: SUAVE }}>
      <h2 className="titulo"><small>Time</small>{semTime(nome)}</h2>
      <ol>
        {jogadores.map((j, i) => <Ficha key={j.steamId} jogador={j} capitao={i === 0 && p.modo === "CAPITAES"} atraso={pronta ? 0.5 + i * 0.1 : undefined} />)}
        {Array.from({ length: Math.max(0, vagas - jogadores.length) }, (_, i) => <li key={`vaga-${i}`} aria-hidden className="ficha vaga" />)}
      </ol>
    </motion.section>
  );
}

export function VetoAoVivo({ partida: p }: { partida: PartidaVisao }) {
  if (!p.veto) return null;
  return (
    <div className="veto">
      <Vez partida={p} lado={p.veto.vez} acao="bane um mapa" />
      <MapasDoVeto veto={p.veto} nomes={{ A: p.A.nome, B: p.B.nome }} />
    </div>
  );
}

export function TimesProntos({ partida: p }: { partida: PartidaVisao }) {
  return (
    <div className="prontos">
      <Escalacao partida={p} lado="A" vagas={0} />
      <div className="centro">
        <FotoMapa mapa={p.mapa} className="fundo-mapa" />
        <motion.h1 className="titulo" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4, duration: 0.8, ease: SUAVE }}>{nomeMapa(p.mapa)}</motion.h1>
        <p>Entrem no servidor e digitem <strong>.ready</strong> no chat</p>
        {p.disponiveis.length > 0 && <p className="fora">De fora nesta: {p.disponiveis.map((j) => j.nickname).join(", ")}</p>}
      </div>
      <Escalacao partida={p} lado="B" vagas={0} />
    </div>
  );
}
