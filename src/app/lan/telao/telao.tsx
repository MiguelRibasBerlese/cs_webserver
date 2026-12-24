"use client";
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan, Lado } from "@/dominio/lan/tipos";
import { Avatar, Digitos, fotosDe, LADOS, Marca, nomeMapa, Placar, Ranking, Rounds, semTime, SUAVE, type Fotos } from "../componentes";
import { useEstado } from "../use-estado";
import { detectarMomento, ganhosDeKill, situacaoDoTime, type Momento } from "./eventos";
import { Final } from "./final";
import { Tomada } from "./tomada";
import "./telao.css";

const DURACAO_MS: Record<Momento["tipo"], number> = { MAPA: 4500, INICIO: 3500, ROUND: 4500 };
const GANHOS_MS = 12000;

export function Telao({ inicial }: { inicial: EstadoLan }) {
  const { estado, conectado } = useEstado(inicial);
  return <TelaoVisual estado={estado} conectado={conectado} />;
}

/** Só desenha: recebe o estado pronto, venha do site ou da demonstração. */
export function TelaoVisual({ estado, conectado = true }: { estado: EstadoLan; conectado?: boolean }) {
  const p = estado.partida;
  const [anterior, setAnterior] = useState(p);
  const [momento, setMomento] = useState<{ chave: string; dados: Momento } | null>(null);
  const [ganhos, setGanhos] = useState<Record<string, number>>({});

  // Compara com a leitura anterior durante a renderização, para a tomada entrar no mesmo quadro que o placar novo.
  if (p !== anterior) {
    setAnterior(p);
    const novo = detectarMomento(anterior, p);
    if (novo && p) setMomento({ chave: `${p.id}-${novo.tipo}-${p.A.placar}-${p.B.placar}`, dados: novo });
    if (p?.status !== "AO_VIVO" && !novo) setMomento(null);
    if (novo?.tipo === "ROUND" && anterior && p) setGanhos(ganhosDeKill(anterior, p));
    if (p?.id !== anterior?.id) setGanhos({});
  }

  useEffect(() => {
    if (!momento) return;
    const id = setTimeout(() => setMomento(null), DURACAO_MS[momento.dados.tipo]);
    return () => clearTimeout(id);
  }, [momento]);
  useEffect(() => {
    if (!Object.keys(ganhos).length) return;
    const id = setTimeout(() => setGanhos({}), GANHOS_MS);
    return () => clearTimeout(id);
  }, [ganhos]);

  const fotos = fotosDe(p ? [...p.disponiveis, ...p.A.jogadores, ...p.B.jogadores] : []);
  return (
    <MotionConfig reducedMotion="user">
      <main className="telao">
        {!conectado && <p role="status" className="queda">Sem conexão. Mostrando o último placar recebido.</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={p ? `${p.id}-${p.status}` : "espera"} className="cena" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            {!p && <Espera estado={estado} fotos={fotos} />}
            {p?.status === "ESCOLHA" && <EscolhaAoVivo partida={p} />}
            {p?.status === "VETO" && <VetoAoVivo partida={p} />}
            {p?.status === "PRONTA" && <TimesProntos partida={p} />}
            {p?.status === "AO_VIVO" && <Jogo partida={p} ganhos={ganhos} />}
            {p?.status === "ENCERRADA" && <Final partida={p} ranking={estado.ranking} fotos={fotos} />}
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>
          {momento && p && <Tomada key={momento.chave} momento={momento.dados} partida={p} />}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}

function Espera({ estado, fotos }: { estado: EstadoLan; fotos: Fotos }) {
  const temRanking = estado.ranking.length > 0;
  return (
    <div className={`espera ${temRanking ? "com-ranking" : ""}`}>
      <div className="chamada">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.9, ease: SUAVE }}><Marca versao={temRanking ? "horizontal" : "vertical"} className="marca" /></motion.div>
        <h1 className="titulo">{temRanking ? "Já vem a próxima" : "A LAN vai começar"}</h1>
      </div>
      {temRanking ? <Ranking linhas={estado.ranking} fotos={fotos} /> : (
        <div className="convite">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático */}
          <img src="/qr-cadastro.svg" alt="QR code da página de cadastro" />
          <p>Vai jogar? Aponte a câmera e entre com a sua Steam.</p>
        </div>
      )}
    </div>
  );
}

const nomeDaVez = (p: PartidaVisao, lado: Lado | null | undefined) => (lado ? (p.modo === "CAPITAES" ? p[lado].jogadores[0]?.nickname : semTime(p[lado].nome)) : "");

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

function EscolhaAoVivo({ partida: p }: { partida: PartidaVisao }) {
  const vagas = Math.min(5, Math.floor((p.A.jogadores.length + p.B.jogadores.length + p.disponiveis.length) / 2));
  return (
    <LayoutGroup>
      <div className="escolha">
        <Vez partida={p} lado={p.vez} acao="escolhe" />
        <Escalacao partida={p} lado="A" vagas={vagas} />
        <ul className="disponiveis" aria-label="Disponíveis">
          {p.disponiveis.map((j) => <Ficha key={j.steamId} jogador={j} />)}
        </ul>
        <Escalacao partida={p} lado="B" vagas={vagas} />
      </div>
    </LayoutGroup>
  );
}

/** O `layoutId` faz a ficha voar da lista de disponíveis para o time que escolheu. */
function Ficha({ jogador: j, capitao = false }: { jogador: JogadorLan; capitao?: boolean }) {
  return (
    <motion.li layoutId={`ficha-${j.steamId}`} className="ficha" transition={{ duration: 0.8, ease: SUAVE }}>
      <Avatar jogador={j} className="avatar" /><span className="truncate">{j.nickname}</span>
      {capitao && <span className="capitao">capitão</span>}
    </motion.li>
  );
}

function Escalacao({ partida: p, lado, vagas }: { partida: PartidaVisao; lado: Lado; vagas: number }) {
  const { jogadores, nome } = p[lado];
  const vez = p.status === "VETO" ? p.veto?.vez : p.vez;
  return (
    <section className={`escalacao lado-${lado} ${vez === lado ? "na-vez" : ""}`}>
      <h2 className="titulo"><small>Time</small>{semTime(nome)}</h2>
      <ol>
        {jogadores.map((j, i) => <Ficha key={j.steamId} jogador={j} capitao={i === 0 && p.modo === "CAPITAES"} />)}
        {Array.from({ length: Math.max(0, vagas - jogadores.length) }, (_, i) => <li key={`vaga-${i}`} aria-hidden className="ficha vaga" />)}
      </ol>
    </section>
  );
}

function VetoAoVivo({ partida: p }: { partida: PartidaVisao }) {
  if (!p.veto) return null;
  return (
    <div className="veto">
      <Vez partida={p} lado={p.veto.vez} acao="bane um mapa" />
      <ul>
        {p.veto.mapas.map(({ mapa, banidoPor }) => (
          <li key={mapa} className={banidoPor ? `banido lado-${banidoPor}` : ""}>
            <span className="mapa titulo">{nomeMapa(mapa)}</span>
            {banidoPor && (
              <motion.span className="carimbo" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35, ease: SUAVE }}>
                <span className="sr-only">Banido por </span>{semTime(p[banidoPor].nome)}
              </motion.span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TimesProntos({ partida: p }: { partida: PartidaVisao }) {
  return (
    <div className="prontos">
      <Escalacao partida={p} lado="A" vagas={0} />
      <div className="centro">
        <motion.h1 className="titulo" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.8, ease: SUAVE }}>{nomeMapa(p.mapa)}</motion.h1>
        <p>Entrem no servidor e digitem <strong>.ready</strong> no chat</p>
        {p.disponiveis.length > 0 && <p className="fora">De fora nesta: {p.disponiveis.map((j) => j.nickname).join(", ")}</p>}
      </div>
      <Escalacao partida={p} lado="B" vagas={0} />
    </div>
  );
}

function Jogo({ partida: p, ganhos }: { partida: PartidaVisao; ganhos: Record<string, number> }) {
  return (
    <div className="jogo">
      <header className="barra">
        <Marca versao="horizontal" className="marca" />
        <p>{nomeMapa(p.mapa)}</p>
        <p className="ao-vivo"><span aria-hidden />Round {p.A.placar + p.B.placar + 1}</p>
      </header>
      <PlacarGrande partida={p} />
      <Rounds partida={p} />
      <div className="tabelas">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} ganhos={ganhos} />)}</div>
    </div>
  );
}

export function PlacarGrande({ partida: p }: { partida: PartidaVisao }) {
  return (
    <div className="placar-grande">
      <h1 className="sr-only">{p.A.nome} {p.A.placar}, {p.B.nome} {p.B.placar}</h1>
      {LADOS.map((l) => {
        const situacao = situacaoDoTime(p, l);
        return (
          <div key={l} aria-hidden className={`meio lado-${l}`}>
            <div className="nome">
              <small>Time</small>
              <span className={`titulo ${semTime(p[l].nome).length > 7 ? "longo" : ""}`}>{semTime(p[l].nome)}</span>
              <AnimatePresence mode="wait">
                {situacao && <motion.em key={situacao} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: SUAVE }}>{situacao}</motion.em>}
              </AnimatePresence>
            </div>
            <Digitos valor={p[l].placar} className="pontos" />
          </div>
        );
      })}
    </div>
  );
}
