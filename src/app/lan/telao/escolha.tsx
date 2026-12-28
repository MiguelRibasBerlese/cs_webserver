"use client";
import { CheckCircle } from "@phosphor-icons/react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan, Lado } from "@/dominio/lan/tipos";
import { Avatar, LadoCs, LadosIniciais, nomeMapa, semTime, SUAVE } from "../componentes";
import { FotoMapa, MapasDoVeto } from "../mapas";

const nomeDaVez = (p: PartidaVisao, lado: Lado) => (p.modo === "CAPITAES" ? p[lado].jogadores[0]?.nickname : semTime(p[lado].nome));

function Vez({ partida: p, lado, acao }: { partida: PartidaVisao; lado: Lado | null; acao: string }) {
  return (
    <h1 className={`vez titulo ${lado ? `lado-${lado}` : ""}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={lado ?? "fim"} initial={{ y: "60%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-60%", opacity: 0 }} transition={{ duration: 0.25, ease: SUAVE }}>
          {lado && <><strong>{nomeDaVez(p, lado)}</strong> {acao}</>}
        </motion.span>
      </AnimatePresence>
    </h1>
  );
}

export function EscolhaAoVivo({ partida: p }: { partida: PartidaVisao }) {
  const vagas = Math.min(5, Math.floor((p.A.jogadores.length + p.B.jogadores.length + p.disponiveis.length) / 2));
  return (
    <LayoutGroup>
      <div className="escolha">
        <Vez partida={p} lado={p.vez} acao="escolhe" />
        <Escalacao partida={p} lado="A" vagas={vagas} />
        <ul className={`disponiveis lado-${p.vez ?? "A"}`} aria-label="Disponíveis" style={{ "--quantos": p.disponiveis.length } as React.CSSProperties}>
          <AnimatePresence mode="popLayout">
            {p.disponiveis.map((j, i) => (
              <motion.li key={j.steamId} layoutId={`ficha-${j.steamId}`} className="opcao" style={{ "--i": i } as React.CSSProperties} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: SUAVE }}>
                <Avatar jogador={j} className="avatar" /><span className="nick">{j.nickname}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <Escalacao partida={p} lado="B" vagas={vagas} />
      </div>
    </LayoutGroup>
  );
}

/** O `layoutId` faz a ficha voar da lista de disponíveis para o time que escolheu. */
function Ficha({ jogador: j, capitao = false, pronto = false }: { jogador: JogadorLan; capitao?: boolean; pronto?: boolean }) {
  return (
    <motion.li layoutId={`ficha-${j.steamId}`} className={`ficha ${pronto ? "pronto" : ""}`} initial={false} transition={{ duration: 0.8, ease: SUAVE }}>
      <Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span>
      {capitao && <span className="capitao">capitão</span>}
      <AnimatePresence>
        {pronto && <motion.span className="check" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ duration: 0.45, ease: SUAVE }}><CheckCircle weight="fill" aria-label="Pronto" /></motion.span>}
      </AnimatePresence>
    </motion.li>
  );
}

function Escalacao({ partida: p, lado, vagas, coberta = false }: { partida: PartidaVisao; lado: Lado; vagas: number; coberta?: boolean }) {
  const { jogadores, nome } = p[lado];
  const pronta = p.status === "PRONTA";
  const fora = lado === "A" ? "-105%" : "105%";
  return (
    <motion.section className={`escalacao lado-${lado} ${p.vez === lado ? "na-vez" : ""}`} initial={pronta ? { x: fora } : false} animate={{ x: coberta ? fora : "0%" }} transition={{ duration: 0.9, ease: SUAVE }}>
      <h2 className="titulo"><small>Time</small><span className="truncate">{semTime(nome)}</span>{pronta && <LadoCs partida={p} lado={lado} />}</h2>
      <ol>
        {jogadores.map((j, i) => <Ficha key={j.steamId} jogador={j} capitao={i === 0 && p.modo === "CAPITAES"} pronto={p.prontos.includes(j.steamId)} />)}
        {Array.from({ length: Math.max(0, vagas - jogadores.length) }, (_, i) => <li key={`vaga-${i}`} aria-hidden className="ficha vaga" />)}
      </ol>
    </motion.section>
  );
}

export function VetoAoVivo({ partida: p }: { partida: PartidaVisao }) {
  if (!p.veto) return null;
  return (
    <div className="veto">
      <Vez partida={p} lado={p.veto.vez} acao="bane um mapa" />
      <LadosIniciais partida={p} />
      <MapasDoVeto veto={p.veto} nomes={{ A: p.A.nome, B: p.B.nome }} />
    </div>
  );
}

/** `coberta`: uma animação de tela cheia está por cima, então os times esperam ela sair para entrar. */
export function TimesProntos({ partida: p, coberta }: { partida: PartidaVisao; coberta: boolean }) {
  const faltam = p.A.jogadores.length + p.B.jogadores.length - p.prontos.length;
  return (
    <div className="prontos">
      <FotoMapa mapa={p.mapa} className="foto-pronta" />
      <div className="centro">
        <h1 className="titulo">{nomeMapa(p.mapa)}</h1>
        {faltam > 0 ? <p>Entrem no servidor e digitem <strong>.ready</strong> no chat</p> : <p className="todos-prontos">Todos prontos</p>}
        {p.prontos.length > 0 && faltam > 0 && <p role="status" className="contagem">{faltam === 1 ? "Falta 1 jogador" : `Faltam ${faltam} jogadores`}</p>}
        {!p.ct && <p className="fora">A faca decide quem começa de CT</p>}
        {p.disponiveis.length > 0 && <p className="fora">De fora nesta: {p.disponiveis.map((j) => j.nickname).join(", ")}</p>}
      </div>
      <Escalacao partida={p} lado="A" vagas={0} coberta={coberta} />
      <Escalacao partida={p} lado="B" vagas={0} coberta={coberta} />
    </div>
  );
}
