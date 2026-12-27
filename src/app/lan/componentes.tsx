"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { LinhaPlacar, PartidaVisao, TimeVisao } from "@/aplicacao/lan/estado";
import type { LinhaRanking } from "@/dominio/lan/pontuacao";
import type { JogadorLan, Lado } from "@/dominio/lan/tipos";

export const LADOS: Lado[] = ["A", "B"];
/** Curva única do site: sai rápido e assenta sem quicar. */
export const SUAVE = [0.16, 1, 0.3, 1] as const;

/** Vazio enquanto o veto não termina. */
export const nomeMapa = (mapa: string) => (mapa === "de_cbble" ? "Cobblestone" : mapa).replace(/^de_/, "").replace(/^./, (l) => l.toUpperCase());
export const decimal = (n: number, casas = 1) => n.toFixed(casas).replace(".", ",");
/** O domínio entrega "Time Fulano"; na tela o apelido aparece sozinho e maior. */
export const semTime = (nome: string) => nome.replace(/^Time /, "");

/** Lado do time no CS. É texto, não cor: laranja e azul são de TR e CT no jogo, e aqui a cor é do time. */
export const LadoCs = ({ partida: p, lado }: { partida: PartidaVisao; lado: Lado }) =>
  p.ct && <abbr className="lado-cs" title={p.ct === lado ? "Contra-terroristas" : "Terroristas"}>{p.ct === lado ? "CT" : "TR"}</abbr>;

/** Quem começa de cada lado, enquanto o jogo não começou. */
export const LadosIniciais = ({ partida: p }: { partida: PartidaVisao }) => (
  <p className="lados-iniciais">
    {p.ct ? LADOS.map((l) => <span key={l} className={`lado-${l}`}><strong>{semTime(p[l].nome)}</strong> começa de <LadoCs partida={p} lado={l} /></span>) : "A faca decide quem começa de CT e de TR"}
  </p>
);

/** Logo do grupo. Vai por <img> porque os ids internos do SVG se repetiriam se ele fosse embutido duas vezes. */
export function Marca({ versao, className = "" }: { versao: "horizontal" | "vertical" | "simbolo"; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- SVG estático
  return <img src={`/logo/3664-${versao}.svg`} alt="3664 do Abacaxi" className={className} />;
}

export function Avatar({ jogador, className = "" }: { jogador: Pick<JogadorLan, "nickname" | "avatarUrl">; className?: string }) {
  if (jogador.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- avatar da Steam; otimizar gastaria cota da Vercel
    return <img src={jogador.avatarUrl} alt="" className={`${className} shrink-0 rounded-full object-cover`} />;
  }
  return (
    <span aria-hidden className={`${className} @container grid shrink-0 place-items-center rounded-full bg-border font-extrabold text-white`}>
      <span className="text-[50cqw] leading-none">{jogador.nickname.slice(0, 1).toUpperCase()}</span>
    </span>
  );
}

/** Número que rola só nos algarismos que mudaram. Adaptado de "Animate Digits" (21st.dev/@unlumen/components/animate-digits). */
export function Digitos({ valor, className = "" }: { valor: number; className?: string }) {
  const [visto, setVisto] = useState({ valor, sentido: 1 });
  if (visto.valor !== valor) setVisto({ valor, sentido: valor > visto.valor ? 1 : -1 });
  const algarismos = String(valor).split("");
  return (
    <span className={`inline-flex ${className}`}>
      {algarismos.map((a, i) => (
        <span key={algarismos.length - i} className="relative inline-grid overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout" custom={visto.sentido}>
            <motion.span
              key={a}
              custom={visto.sentido}
              variants={{ entra: (s: number) => ({ y: `${s * 100}%` }), fica: { y: "0%" }, sai: (s: number) => ({ y: `${s * -100}%` }) }}
              initial="entra" animate="fica" exit="sai"
              transition={{ duration: 0.6, ease: SUAVE }}
            >{a}</motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/** Uma bala por round: para cima quando o time A vence, para baixo quando é o B. A troca de lado é depois do 12º. */
export function Rounds({ partida: p }: { partida: PartidaVisao }) {
  const total = Math.max(24, p.rounds.length);
  return (
    <ol aria-label="Vencedor de cada round" className="rounds">
      {Array.from({ length: total }, (_, i) => {
        const r = p.rounds[i];
        return (
          <li key={i} className={`${r ? `lado-${r.vencedor} jogado` : ""} ${i === 11 ? "intervalo" : ""}`} title={r && `Round ${r.numero}: ${p[r.vencedor].nome}`}>
            <motion.span
              key={r?.vencedor ?? "vazio"}
              initial={r ? { scaleY: 0 } : false}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.6, ease: SUAVE }}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** Ondas de choque da granada, saindo do ponto (x, y) da tela. */
export function Ondas({ x = "50%", y = "50%", atraso = 0.2 }: { x?: string; y?: string; atraso?: number }) {
  return (
    <span aria-hidden className="ondas" style={{ left: x, top: y }}>
      {[0, 1, 2].map((i) => (
        <motion.i key={i} initial={{ scale: 0.1, opacity: 0 }} animate={{ scale: 1, opacity: [0, 0.3, 0] }} transition={{ delay: atraso + i * 0.35, duration: 2.6, ease: "easeOut", opacity: { delay: atraso + i * 0.35, duration: 2.6, times: [0, 0.01, 1], ease: "easeOut" } }} />
      ))}
    </span>
  );
}

const COLUNAS: { titulo: string; valor: (j: LinhaPlacar) => string | number; larga?: boolean }[] = [
  { titulo: "K", valor: (j) => j.kills },
  { titulo: "D", valor: (j) => j.deaths },
  { titulo: "A", valor: (j) => j.assists },
  { titulo: "ADR", valor: (j) => decimal(j.adr, 0) },
  { titulo: "HS%", valor: (j) => decimal(j.hs, 0), larga: true },
  { titulo: "MVP", valor: (j) => j.mvpsRound, larga: true },
];

/** As linhas deslizam quando a ordem muda. Movimento baseado em "Leaderboard", de xevrion (MIT, 21st.dev/@xevrion/components/xevrion-leaderboard). */
export function Placar({ time, lado, venceu = false, ganhos = {} }: { time: TimeVisao; lado: Lado; venceu?: boolean; ganhos?: Record<string, number> }) {
  return (
    <table className={`placar lado-${lado}`}>
      <caption className="sr-only">{time.nome}{venceu && ", venceu"}</caption>
      <thead>
        <tr>
          <th scope="col">{time.nome}</th>
          {COLUNAS.map((c) => <th key={c.titulo} scope="col" className={c.larga ? "larga" : ""}>{c.titulo}</th>)}
          <th scope="col">Nota</th>
        </tr>
      </thead>
      <tbody>
        {time.jogadores.map((j) => (
          <motion.tr key={j.steamId} layout="position" transition={{ duration: 0.7, ease: SUAVE }}>
            <th scope="row">
              <span className="quem">
                <Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span>
                <AnimatePresence>
                  {ganhos[j.steamId] > 0 && (
                    <motion.span className="ganho" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: SUAVE }}>
                      +{ganhos[j.steamId]}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </th>
            {COLUNAS.map((c) => <td key={c.titulo} className={c.larga ? "larga" : ""}>{c.valor(j)}</td>)}
            <td>{decimal(j.nota, 2)}</td>
          </motion.tr>
        ))}
      </tbody>
    </table>
  );
}

const ORDEM_DO_PODIO = [1, 0, 2];

export function Ranking({ linhas }: { linhas: LinhaRanking[] }) {
  if (!linhas.length) return <p className="text-secondary">O ranking aparece quando a primeira partida terminar.</p>;
  const comPodio = linhas.length >= 3;
  const resto = comPodio ? linhas.slice(3) : linhas;
  return (
    <div className="ranking">
      {comPodio && (
        <ol className="podio" aria-label="Três primeiros">
          {ORDEM_DO_PODIO.map((i) => {
            const l = linhas[i];
            return (
              <li key={l.steamId} className={`lugar-${i + 1}`}>
                <motion.div className="pessoa" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + (2 - i) * 0.35, duration: 0.6, ease: SUAVE }}>
                  <Avatar jogador={l} className="avatar" />
                  <span className="nick">{l.nickname}</span>
                </motion.div>
                <motion.div className="degrau" initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ delay: (2 - i) * 0.35, duration: 0.8, ease: SUAVE }}>
                  <span className="posicao"><span className="sr-only">Lugar </span>{i + 1}</span>
                  <span className="nota">{decimal(l.nota, 2)}</span>
                  <span className="detalhe">{l.vitorias} {l.vitorias === 1 ? "vitória" : "vitórias"}, {l.mvps} {l.mvps === 1 ? "MVP" : "MVPs"}</span>
                </motion.div>
              </li>
            );
          })}
        </ol>
      )}
      {resto.length > 0 && (
        <table className="tabela-ranking">
          <caption className="sr-only">Ranking da LAN</caption>
          <thead><tr><th scope="col">Jogador</th><th scope="col">Vitórias</th><th scope="col">MVPs</th><th scope="col">K/D</th><th scope="col">ADR</th><th scope="col">Nota</th></tr></thead>
          <tbody>
            {resto.map((l, i) => (
              <motion.tr key={l.steamId} layout="position" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.5, ease: SUAVE }}>
                <th scope="row"><span className="quem"><span className="posicao">{i + (comPodio ? 4 : 1)}</span><Avatar jogador={l} className="avatar" /><span className="truncate">{l.nickname}</span></span></th>
                <td>{l.vitorias}</td><td>{l.mvps}</td><td>{decimal(l.kills / Math.max(1, l.deaths), 2)}</td><td>{decimal(l.adr, 0)}</td><td>{decimal(l.nota, 2)}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
