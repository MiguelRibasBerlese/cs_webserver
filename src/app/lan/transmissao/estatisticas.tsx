"use client";
import { motion } from "motion/react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { EquipeEmJogo, JogoAoVivo } from "@/aplicacao/lan/gsi";
import { decimal, SUAVE } from "../componentes";
import { Foto, nomeDaEquipe, pessoa } from "./pecas";

const inteiro = (n: number | null) => (n === null ? "–" : decimal(n, 0));

/** K, D e A vêm do CS2 na hora. ADR e HS% vêm do site, que fecha a conta no fim de cada round. */
function Tabela({ equipe: e, partida, lugar }: { equipe: EquipeEmJogo; partida: PartidaVisao | null; lugar: "esquerda" | "direita" }) {
  const linhas = e.jogadores.slice(0, 5).map((j) => ({ ...j, ...pessoa(j, partida) }))
    .sort((a, b) => b.kills - a.kills || (b.adr ?? 0) - (a.adr ?? 0) || a.mortes - b.mortes);
  const fora = lugar === "esquerda" ? "-110%" : "110%";
  return (
    <motion.table className={`equipe-${e.equipe}`} initial={{ x: fora }} animate={{ x: "0%" }} exit={{ x: fora }} transition={{ duration: 0.6, ease: SUAVE }}>
      <thead><tr><th scope="col">Time {nomeDaEquipe(e, partida)}</th>{["K", "D", "A", "ADR", "HS%"].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>
        {linhas.map((j) => (
          <tr key={j.steamId}>
            <th scope="row"><span><Foto quem={j} /><span className="nick">{j.nickname}</span></span></th>
            <td>{j.kills}</td><td>{j.mortes}</td><td>{j.assists}</td><td>{inteiro(j.adr)}</td><td>{inteiro(j.hs)}</td>
          </tr>
        ))}
      </tbody>
    </motion.table>
  );
}

export function Estatisticas({ jogo, partida }: { jogo: JogoAoVivo; partida: PartidaVisao | null }) {
  return (
    <section aria-label="Estatísticas da partida" className="estatisticas">
      <Tabela equipe={jogo.esquerda} partida={partida} lugar="esquerda" />
      <Tabela equipe={jogo.direita} partida={partida} lugar="direita" />
    </section>
  );
}
