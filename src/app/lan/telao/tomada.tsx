"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { PartidaVisao, VetoVisao } from "@/aplicacao/lan/estado";
import { Avatar, LadoCs, LADOS, nomeMapa, Ondas, semTime, SUAVE } from "../componentes";
import { FotoMapa, TODOS_OS_MAPAS } from "../mapas";
import type { Momento } from "./eventos";

/** Explosão: um círculo nasce do lado de quem venceu e cobre a tela. 150% alcança os cantos em qualquer proporção. */
const explosao = (x: number, r: number) => `circle(${r}% at ${x}% 50%)`;

const sobe = (atraso: number) => ({
  initial: { y: "70%", opacity: 0 }, animate: { y: "0%", opacity: 1 },
  transition: { delay: atraso, duration: 0.6, ease: SUAVE },
});

/** Com outra tomada na fila, esta fica por baixo até ser coberta. A do mapa se dissolve na cena dos times, que tem a mesma foto. */
function saida(tipo: Momento["tipo"], x: number, temOutra: boolean) {
  if (temOutra) return { scale: 1.06, transition: { duration: 0.8 } };
  return tipo === "MAPA" ? { opacity: 0, transition: { duration: 0.6 } } : { clipPath: explosao(x, 0) };
}

export function Tomada({ momento: m, partida: p }: { momento: Momento; partida: PartidaVisao }) {
  const x = "lado" in m ? (m.lado === "A" ? 25 : 75) : 50;
  return (
    <motion.div
      role="status"
      className={`tomada ${"lado" in m ? `lado-${m.lado}` : m.tipo === "INICIO" ? "lado-A" : "escura"}`}
      initial={{ clipPath: explosao(x, 0) }}
      animate={{ clipPath: explosao(x, 150) }}
      variants={{ sair: (temOutra: boolean) => saida(m.tipo, x, temOutra) }}
      exit="sair"
      transition={{ duration: 0.8, ease: [0.7, 0, 0.2, 1] }}
    >
      {m.tipo !== "MAPA" && <Ondas x={`${x}%`} />}
      {m.tipo === "MAPA" && <MapaDecidido mapa={m.mapa} veto={p.veto} />}
      {m.tipo === "SORTEIO" && <Embaralhar partida={p} />}
      {m.tipo === "ESCOLHA" && (
        <div className="escolhido">
          <motion.div initial={{ scale: 0.3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25, duration: 0.7, ease: SUAVE }}><Avatar jogador={m.jogador} className="avatar" /></motion.div>
          <Faixa pequeno={`Time ${semTime(p[m.lado].nome)} escolheu`} grande={m.jogador.nickname} />
        </div>
      )}
      {m.tipo === "LADOS" && (
        <div className="troca-de-lados">
          <motion.p className="pequeno" {...sobe(0.3)}>Troca de lados</motion.p>
          {LADOS.map((l, i) => (
            <motion.div key={l} className={`lado-${l}`} initial={{ x: i ? "-104%" : "104%" }} animate={{ x: "0%" }} transition={{ delay: 0.7, duration: 1, ease: [0.7, 0, 0.2, 1] }}>
              <span className="titulo truncate">{semTime(p[l].nome)}</span><LadoCs partida={p} lado={l} />
            </motion.div>
          ))}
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

const CORRIDA_S = 3.2;
const EXPLODE_S = 4.1;
/** Tamanho do cartão e distância entre eles, em relação à tela: assim o cartão tem a proporção dela e cresce até cobri-la sem salto. */
const CARTAO = 0.5;
const PASSO = 53;
const CARTOES = 16;

/** As fotos correm, a do mapa decidido para no meio e explode até cobrir a tela. Depois de um veto, as que passam são as banidas, sem cor. */
function MapaDecidido({ mapa, veto }: { mapa: string; veto: VetoVisao | null }) {
  const outros = (veto?.mapas.map((m) => m.mapa) ?? TODOS_OS_MAPAS).filter((m) => m !== mapa);
  const fita = Array.from({ length: CARTOES + 2 }, (_, i) => (i === CARTOES - 1 ? mapa : outros[i % outros.length]));
  const nome = nomeMapa(mapa);
  return (
    <>
      <motion.p className="pequeno chamada-mapa" {...sobe(0.4)}>{veto ? "Só um sobrou no veto" : "O mapa da partida é"}</motion.p>
      <motion.div aria-hidden className={`fita-mapas ${veto ? "do-veto" : ""}`} initial={{ x: "0%" }} animate={{ x: `${-PASSO * (CARTOES - 1)}%` }} transition={{ delay: 0.3, duration: CORRIDA_S, ease: [0.3, 0.45, 0.3, 1] }}>
        {fita.map((m, i) => (
          <span key={i} className={i === CARTOES - 1 ? "decidido" : ""} style={{ width: `${CARTAO * 100}%`, height: `${CARTAO * 100}%`, left: `${50 - CARTAO * 50 + i * PASSO}%` }}><FotoMapa mapa={m} /></span>
        ))}
      </motion.div>
      <motion.div className="foto-cheia" initial={{ scale: CARTAO, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ scale: { delay: EXPLODE_S, duration: 0.7, ease: SUAVE }, opacity: { delay: EXPLODE_S, duration: 0.01 } }}>
        <motion.div className="aproxima" initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ delay: EXPLODE_S, duration: 4.4, ease: "easeOut" }}><FotoMapa mapa={mapa} /></motion.div>
      </motion.div>
      <Ondas atraso={EXPLODE_S} />
      <motion.span aria-hidden className="clarao-mapa" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }} transition={{ delay: EXPLODE_S - 0.05, duration: 0.7, times: [0, 0.12, 1] }} />
      <p className={`nome-decidido titulo ${nome.length > 7 ? "longo" : ""}`}>
        <span className="sr-only">{nome}</span>
        {[...nome].map((letra, i) => (
          <motion.span key={i} aria-hidden initial={{ y: "110%" }} animate={{ y: "0%" }} transition={{ delay: EXPLODE_S + 0.3 + i * 0.05, duration: 0.7, ease: SUAVE }}>{letra === " " ? "\u00a0" : letra}</motion.span>
        ))}
      </p>
    </>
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
