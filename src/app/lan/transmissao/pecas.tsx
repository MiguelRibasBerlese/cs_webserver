"use client";
import { useState } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import { timeDaEquipe, type EquipeEmJogo, type JogadorEmJogo } from "@/aplicacao/lan/gsi";
import { Avatar, semTime } from "../componentes";

/** Desenhos do CS2, da Valve, pelo pacote @cs2-toolkit/assets. */
export function Arma({ nome, className = "" }: { nome: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- SVG estático
  return <img src={`/armas/${nome}.svg`} alt="" className={className} />;
}

const cadastroDe = (steamId: string, p: PartidaVisao | null) => p && [...p.A.jogadores, ...p.B.jogadores].find((c) => c.steamId === steamId);

/** Apelido, foto e números do site. Quem não está na partida aparece com o nome da Steam. */
export function pessoa(j: JogadorEmJogo, p: PartidaVisao | null) {
  const cadastro = cadastroDe(j.steamId, p);
  return { nickname: cadastro?.nickname ?? j.nome, avatarUrl: cadastro?.avatarUrl ?? null, adr: cadastro?.adr ?? null, hs: cadastro?.hs ?? null };
}

/** Foto da Steam. Se ela não carregar, entra a inicial do apelido. */
export function Foto({ quem }: { quem: { nickname: string; avatarUrl: string | null } }) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const avatarUrl = quem.avatarUrl === falhou ? null : quem.avatarUrl;
  return <span className="foto" onErrorCapture={() => setFalhou(quem.avatarUrl)}><Avatar jogador={{ nickname: quem.nickname, avatarUrl }} /></span>;
}

export function nomeDaEquipe(e: EquipeEmJogo, p: PartidaVisao | null) {
  const lado = p && timeDaEquipe(e, p);
  return lado ? semTime(p[lado].nome) : semTime(e.nome) || (e.equipe === "CT" ? "CT" : "TR");
}
