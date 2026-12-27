"use client";
import { motion, MotionConfig } from "motion/react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { LADOS, semTime, SUAVE } from "../componentes";
import { useTelaLarga } from "../tela";

/** As duas metades já cobrem a tela: é a hora de trocar o telão pelo vídeo. */
export const COBRE_MS = 900;
const ABRE_MS = 2500;
export const ENTRADA_MS = 3300;
const TEMPOS = [0, 700 / ENTRADA_MS, ABRE_MS / ENTRADA_MS, 1];

/** Os times batem de frente no meio da tela e se abrem com o jogo já rolando atrás. */
export function Entrada({ partida: p }: { partida: PartidaVisao }) {
  const larga = useTelaLarga();
  const comecou = p.A.placar + p.B.placar > 0;
  return (
    <MotionConfig reducedMotion={larga ? "never" : "user"}>
      <div role="status" className="telao entrada">
        {LADOS.map((l) => {
          const fora = l === "A" ? "-105%" : "105%";
          return (
            <motion.div key={l} className={`banda lado-${l}`} initial={{ x: fora }} animate={{ x: [fora, "0%", "0%", fora] }} transition={{ duration: ENTRADA_MS / 1000, times: TEMPOS, ease: ["circIn", "linear", [0.7, 0, 0.2, 1]] }}>
              <motion.p initial={{ x: l === "A" ? "-30%" : "30%", opacity: 0 }} animate={{ x: "0%", opacity: 1 }} transition={{ delay: 0.6, duration: 0.7, ease: SUAVE }}>
                <small>Time</small>
                <span className={`titulo ${semTime(p[l].nome).length > 7 ? "longo" : ""}`}>{semTime(p[l].nome)}</span>
              </motion.p>
            </motion.div>
          );
        })}
        <motion.p className="grito titulo" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: [2.2, 1, 1, 0.8], opacity: [0, 1, 1, 0] }} transition={{ delay: 1, duration: 1.7, times: [0, 0.2, 0.86, 1], ease: "easeOut" }}>
          {comecou ? "De volta ao jogo" : "Valendo!"}
        </motion.p>
      </div>
    </MotionConfig>
  );
}
