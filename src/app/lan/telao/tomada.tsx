"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { Avatar, LADOS, nomeMapa, Ondas, semTime, SUAVE } from "../componentes";
import { FotoMapa } from "../mapas";
import type { Momento } from "./eventos";

/** Explosão: um círculo nasce do lado de quem venceu e cobre a tela. 150% alcança os cantos em qualquer proporção. */
const explosao = (x: number, r: number) => `circle(${r}% at ${x}% 50%)`;

const sobe = (atraso: number) => ({
  initial: { y: "70%", opacity: 0 }, animate: { y: "0%", opacity: 1 },
  transition: { delay: atraso, duration: 0.6, ease: SUAVE },
});

export function Tomada({ momento: m, partida: p }: { momento: Momento; partida: PartidaVisao }) {
  const x = "lado" in m ? (m.lado === "A" ? 25 : 75) : 50;
  return (
    <motion.div
      role="status"
      className={`tomada ${"lado" in m ? `lado-${m.lado}` : m.tipo === "INICIO" ? "lado-A" : "escura"}`}
      initial={{ clipPath: explosao(x, 0) }}
      animate={{ clipPath: explosao(x, 150) }}
      exit={{ clipPath: explosao(x, 0) }}
      transition={{ duration: 0.8, ease: [0.7, 0, 0.2, 1] }}
    >
      <Ondas x={`${x}%`} />
      {m.tipo === "MAPA" && <>
        <motion.div className="foto-cheia" initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={{ duration: 5.5, ease: "easeOut" }}><FotoMapa mapa={m.mapa} /></motion.div>
        <Faixa pequeno="O mapa é" grande={nomeMapa(m.mapa)} />
      </>}
      {m.tipo === "SORTEIO" && <Embaralhar partida={p} />}
      {m.tipo === "ESCOLHA" && (
        <div className="escolhido">
          <motion.div initial={{ scale: 0.3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25, duration: 0.7, ease: SUAVE }}><Avatar jogador={m.jogador} className="avatar" /></motion.div>
          <Faixa pequeno={`Time ${semTime(p[m.lado].nome)} escolheu`} grande={m.jogador.nickname} />
        </div>
      )}
      {m.tipo === "INICIO" && <Faixa pequeno={`${semTime(p.A.nome)} contra ${semTime(p.B.nome)}`} grande="Valendo!" />}
      {m.tipo === "ROUND" && (
        <Faixa pequeno={`Round ${m.numero} do time`} grande={semTime(p[m.lado].nome)}>
          {m.destaque && (
            <motion.p className="destaque" {...sobe(0.65)}>
              <Avatar jogador={m.destaque.jogador} className="avatar" />
              <span><strong>{m.destaque.jogador.nickname}</strong> {m.destaque.kills >= 5 ? "fez um ace" : `matou ${m.destaque.kills}`}</span>
            </motion.p>
          )}
        </Faixa>
      )}
    </motion.div>
  );
}

function Faixa({ pequeno, grande, children }: { pequeno: string; grande: string; children?: ReactNode }) {
  return (
    <div className="faixa">
      <motion.p className="pequeno" {...sobe(0.3)}>{pequeno}</motion.p>
      <motion.p className={`grande titulo ${grande.length > 11 ? "longo" : ""}`} {...sobe(0.4)}>{grande}</motion.p>
      {children}
    </div>
  );
}

const GIRO_S = 2.2;

/** Caça-níquel: os nomes correm e param um a um, alternando os times. */
function Embaralhar({ partida: p }: { partida: PartidaVisao }) {
  const nomes = [...p.A.jogadores, ...p.B.jogadores];
  return (
    <div className="embaralhar">
      <motion.p className="pequeno" {...sobe(0.3)}>{p.modo === "EQUILIBRIO" ? "Equilibrando os times" : "Sorteando os times"}</motion.p>
      {LADOS.map((lado, t) => (
        <ol key={lado} className={`lado-${lado}`}>
          {p[lado].jogadores.map((j, i) => {
            const fita = Array.from({ length: 14 + i * 4 }, (_, n) => nomes[(n * 3 + i * 5 + t * 7) % nomes.length]);
            const dura = GIRO_S + i * 0.75 + t * 0.35;
            return (
              <motion.li key={j.steamId} initial={{ backgroundColor: "#2a2521", color: "#ffffff" }} animate={{ backgroundColor: "var(--cor)", color: "#0b0a09" }} transition={{ delay: 0.4 + dura, duration: 0.2 }}>
                <motion.div className="fita" initial={{ y: 0 }} animate={{ y: `calc(${-fita.length} * var(--linha))` }} transition={{ delay: 0.4, duration: dura, ease: [0.2, 0.7, 0.2, 1] }}>
                  {[...fita, j].map((x, n) => <span key={n} aria-hidden={n < fita.length}><Avatar jogador={x} className="avatar" /><span className="truncate">{x.nickname}</span></span>)}
                </motion.div>
              </motion.li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}
