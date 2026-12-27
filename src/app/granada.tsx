"use client";
import { motion, MotionConfig, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { nomeMapa, Ondas, SUAVE } from "./lan/componentes";
import { Estilhacos, FotoMapa } from "./lan/mapas";

const MAPAS = ["de_mirage", "de_inferno", "de_anubis", "de_ancient", "de_dust2", "de_nuke"];
const QUEDA_MS = 850;
const PAUSA_MS = 1500;
/** O mesmo ângulo do corte da foto. */
const INCLINACAO = 11;

/** O abacaxi-granada cai na foto do mapa e a quebra. Cada toque nele troca de mapa. */
export function Granada() {
  const [vez, setVez] = useState(0);
  const parado = useReducedMotion();
  const controles = useAnimationControls();
  const livre = useRef(false);
  const mapa = MAPAS[vez % MAPAS.length];
  const anterior = vez > 0 ? MAPAS[(vez - 1) % MAPAS.length] : null;

  async function explodir() {
    if (!livre.current) return;
    livre.current = false;
    if (!parado) await controles.start({ rotate: [0, -9, 8, -7, 5, 0], scale: [1, 0.96, 1, 0.96, 1.08, 1], transition: { duration: 0.55 } });
    setVez((v) => v + 1);
    setTimeout(() => { livre.current = true; }, parado ? 0 : PAUSA_MS);
  }

  useEffect(() => {
    if (parado) { livre.current = true; return; }
    const id = setTimeout(() => { setVez((v) => v || 1); }, QUEDA_MS);
    const solta = setTimeout(() => { livre.current = true; }, QUEDA_MS + PAUSA_MS);
    return () => { clearTimeout(id); clearTimeout(solta); };
  }, [parado]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="cenario">
        <div className="janela">
          <FotoMapa key={mapa} mapa={mapa} />
          {anterior && !parado && <Estilhacos key={vez} mapa={anterior} />}
          {vez > 0 && !parado && <Ondas key={`o${vez}`} x="50%" y="70%" />}
        </div>
        <motion.div className="granada" initial={{ y: "-120%", rotate: -40 }} animate={{ y: 0, rotate: INCLINACAO }} transition={{ duration: QUEDA_MS / 1000, ease: [0.5, 0, 0.9, 0.6] }}>
          <motion.button type="button" animate={controles} whileHover={{ rotate: -4 }} transition={{ duration: 0.3, ease: SUAVE }} onClick={explodir} aria-label={`Soltar a granada e trocar o mapa do fundo. Agora: ${nomeMapa(mapa)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático */}
            <img src="/logo/3664-simbolo.svg" alt="" />
          </motion.button>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
