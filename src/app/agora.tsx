"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import { LADOS, nomeMapa, semTime, SUAVE } from "./lan/componentes";

const INTERVALO_MS = 10000;

/** O placar da partida que está valendo. Sem partida (ou sem conexão), fica o convite. */
export function Agora() {
  const [partida, setPartida] = useState<PartidaVisao | null>(null);
  useEffect(() => {
    const buscar = async () => {
      try {
        const r = await fetch("/api/lan/estado", { cache: "no-store" });
        if (r.ok) setPartida(((await r.json()) as EstadoLan).partida);
      } catch { /* a página inicial funciona sem o placar */ }
    };
    void buscar();
    const id = setInterval(buscar, INTERVALO_MS);
    return () => clearInterval(id);
  }, []);

  if (partida?.status !== "AO_VIVO") return <p className="convite-inicio">Entre com a sua Steam, veja em que time caiu e acompanhe cada round.</p>;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: SUAVE }}>
      <Link href="/lan/telao" className="jogo-agora">
        <span className="font-semibold">Ao vivo em {nomeMapa(partida.mapa)}</span>
        <span className="times">
          {LADOS.map((l) => (
            <span key={l} className={`lado-${l}`}><span className="truncate">{semTime(partida[l].nome)}</span><strong>{partida[l].placar}</strong></span>
          ))}
        </span>
      </Link>
    </motion.div>
  );
}
