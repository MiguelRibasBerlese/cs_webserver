"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { Avatar, nomeMapa, Ondas, semTime, SUAVE } from "../componentes";
import type { Momento } from "./eventos";

/** Explosão: um círculo nasce do lado de quem venceu e cobre a tela. 150% alcança os cantos em qualquer proporção. */
const explosao = (x: number, r: number) => `circle(${r}% at ${x}% 50%)`;

const sobe = (atraso: number) => ({
  initial: { y: "70%", opacity: 0 }, animate: { y: "0%", opacity: 1 },
  transition: { delay: atraso, duration: 0.6, ease: SUAVE },
});

export function Tomada({ momento: m, partida: p }: { momento: Momento; partida: PartidaVisao }) {
  const x = m.tipo === "ROUND" ? (m.lado === "A" ? 25 : 75) : 50;
  return (
    <motion.div
      role="status"
      className={`tomada ${m.tipo === "ROUND" ? `lado-${m.lado}` : "lado-A"}`}
      initial={{ clipPath: explosao(x, 0) }}
      animate={{ clipPath: explosao(x, 150) }}
      exit={{ clipPath: explosao(x, 0) }}
      transition={{ duration: 0.8, ease: [0.7, 0, 0.2, 1] }}
    >
      <Ondas x={`${x}%`} />
      {m.tipo === "MAPA" && <Faixa pequeno="O mapa é" grande={nomeMapa(m.mapa)} />}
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
