"use client";
import { animate, motion, useMotionValue, useReducedMotionConfig, useSpring, useTransform } from "motion/react";
import { useEffect, type PointerEvent, type ReactNode } from "react";
import type { LinhaPlacar, PartidaVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";
import { Avatar, decimal, LADOS, semTime, SUAVE } from "./componentes";

/**
 * Carta que inclina e brilha. Segue o ponteiro; sem ponteiro (na TV), balança sozinha.
 * Adaptada de "Holographic Foil Card" (21st.dev/@daiwiikharihar/components/holographic-foil-card).
 */
export function CartaBrilhante({ children, className = "" }: { children: ReactNode; className?: string }) {
  const parado = useReducedMotionConfig();
  const mola = { stiffness: 120, damping: 18, mass: 0.6 };
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, mola);
  const y = useSpring(my, mola);
  const rotateY = useTransform(x, [-0.5, 0.5], [-16, 16]);
  const rotateX = useTransform(y, [-0.5, 0.5], [12, -12]);
  const brilho = useTransform([x, y], ([a, b]: number[]) =>
    `linear-gradient(${a * 80 + 120}deg, transparent ${a * 60 + 22}%, rgb(255 236 200 / 0.55) ${a * 60 + 44}%, rgb(255 138 0 / 0.5) ${a * 60 + 54}%, transparent ${a * 60 + 76}%), radial-gradient(circle at ${(a + 0.5) * 100}% ${(b + 0.5) * 100}%, rgb(255 255 255 / 0.4), transparent 45%)`);

  useEffect(() => {
    if (parado) return;
    const lados = animate(mx, [-0.42, 0.42], { duration: 3.2, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" });
    const altura = animate(my, [-0.2, 0.25], { duration: 4.3, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" });
    return () => { lados.stop(); altura.stop(); };
  }, [parado, mx, my]);

  const seguir = (e: PointerEvent<HTMLDivElement>) => {
    if (parado || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.stop(); my.stop();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  return (
    <div className={`palco-carta ${className}`} onPointerMove={seguir}>
      <motion.div className="carta-brilhante" style={{ rotateX, rotateY }}>
        {children}
        <motion.span aria-hidden className="brilho" style={{ backgroundImage: brilho }} />
      </motion.div>
    </div>
  );
}

/** Os dez jogadores da partida, com a tag que cada um ganhou nela. */
export function CartasDaPartida({ partida: p, atraso = 0 }: { partida: PartidaVisao; atraso?: number }) {
  return (
    <div className="cartas">
      {LADOS.map((lado, t) => (
        <section key={lado} className={`lado-${lado}`}>
          <h3 className="titulo"><span>{p[lado].nome}</span> <span className="gols">{p[lado].placar}</span></h3>
          <ul>
            {p[lado].jogadores.map((j, i) => <CartaJogador key={j.steamId} jogador={j} lado={lado} mvp={p.mvp?.steamId === j.steamId} atraso={atraso + t * 0.35 + i * 0.09} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CartaJogador({ jogador: j, lado, mvp, atraso }: { jogador: LinhaPlacar; lado: Lado; mvp: boolean; atraso: number }) {
  return (
    <motion.li className={`carta lado-${lado} ${mvp ? "e-mvp" : ""}`} initial={{ opacity: 0, y: 50, rotateX: -50 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: atraso, duration: 0.6, ease: SUAVE }}>
      <Avatar jogador={j} className="avatar" />
      <span className="nick">{j.nickname}</span>
      <span className="kda"><span className="sr-only">Kills, mortes e assistências: </span>{j.kills}/{j.deaths}/{j.assists}</span>
      <span className="nota"><span className="sr-only">Nota </span>{decimal(j.nota, 2)}</span>
      {(mvp || j.tag) && (
        <motion.span className="etiqueta" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: atraso + 1.1, duration: 0.35, ease: SUAVE }}>
          <strong>{mvp ? "MVP" : j.tag?.nome}</strong>
        </motion.span>
      )}
      {j.tag && <span className="motivo">{mvp && `${j.tag.nome}: `}{j.tag.motivo}</span>}
    </motion.li>
  );
}

export function Destaques({ partida: p, atraso = 0 }: { partida: PartidaVisao; atraso?: number }) {
  if (!p.destaques.length) return null;
  return (
    <ul className="destaques">
      {p.destaques.map((d, i) => (
        <motion.li key={d.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: atraso + i * 0.18, duration: 0.6, ease: SUAVE }}>
          <strong>{d.titulo}</strong><span>{d.texto}</span>
        </motion.li>
      ))}
    </ul>
  );
}

/** Quem está em cada time, na ordem em que entrou. */
export function OrdemDaEscolha({ partida: p }: { partida: PartidaVisao }) {
  const nome = new Map([...p.A.jogadores, ...p.B.jogadores].map((j) => [j.steamId, j]));
  return (
    <div className="ordem">
      {LADOS.map((lado) => (
        <section key={lado} className={`lado-${lado}`}>
          <h3 className="titulo">{semTime(p[lado].nome)}</h3>
          <ol>
            {p.ordem.map((o, i) => ({ ...o, i })).filter((o) => o.lado === lado).map(({ steamId, i }) => {
              const j = nome.get(steamId);
              if (!j) return null;
              const capitao = p.modo === "CAPITAES" && i < 2;
              return <motion.li layout key={steamId} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: SUAVE }}><Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span>{p.modo === "CAPITAES" && <small>{capitao ? "capitão" : `${i - 1}ª escolha`}</small>}</motion.li>;
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
