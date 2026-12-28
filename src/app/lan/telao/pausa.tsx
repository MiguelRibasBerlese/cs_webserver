"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { SUAVE } from "../componentes";

export interface TimeNaPausa { nome: string; placar: number; classe: string }

const relogio = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

/** Tela cheia enquanto o jogo está parado. `quem` pediu a pausa; `segundos` só existe no tempo tático, que tem hora para acabar. */
export function TelaDePausa({ esquerda, direita, quem, segundos = null, children }: { esquerda: TimeNaPausa; direita: TimeNaPausa; quem: string | null; segundos?: number | null; children: ReactNode }) {
  const time = (t: TimeNaPausa, lugar: "esquerda" | "direita") => (
    <motion.div className={`time-pausa ${lugar} ${t.classe}`} initial={{ x: lugar === "esquerda" ? "-100%" : "100%" }} animate={{ x: "0%" }} transition={{ duration: 0.6, ease: SUAVE }}>
      <span>{t.nome}</span><strong>{t.placar}</strong>
    </motion.div>
  );
  return (
    <motion.section aria-label="Jogo pausado" className="tela-pausa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <header>
        {time(esquerda, "esquerda")}
        <div className="aviso-pausa">
          <h2 className="titulo">{segundos === null ? "Jogo pausado" : "Tempo pedido"}</h2>
          <p>{quem && <>Pedido do <strong>Time {quem}</strong></>}{segundos !== null && <strong className="falta">{relogio(segundos)}</strong>}</p>
        </div>
        {time(direita, "direita")}
      </header>
      {children}
    </motion.section>
  );
}
