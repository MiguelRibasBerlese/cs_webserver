"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import { Digitos, LadoCs, LADOS, Marca, nomeMapa, Placar, Ranking, Rounds, semTime, SUAVE } from "../componentes";
import { carregarFotos, FotoMapa } from "../mapas";
import { useTelaLarga } from "../tela";
import { useEstado, useVersaoNova } from "../use-estado";
import { EscolhaAoVivo, TimesProntos, VetoAoVivo } from "./escolha";
import { detectarMomentos, ganhosDeKill, situacaoDoTime, type Momento } from "./eventos";
import { Final } from "./final";
import { TelaDePausa } from "./pausa";
import { Tomada } from "./tomada";
import "./telao.css";

const DURACAO_MS: Record<Momento["tipo"], number> = { MAPA: 8600, INICIO: 3500, ROUND: 4500, SORTEIO: 8000, ESCOLHA: 2600, LADOS: 4500 };
const GANHOS_MS = 12000;

export function Telao({ inicial }: { inicial: EstadoLan }) {
  const { estado, conectado } = useEstado(inicial);
  useVersaoNova();
  return <TelaoVisual estado={estado} conectado={conectado} />;
}

/** Só desenha: recebe o estado pronto, venha do site ou da demonstração. */
export function TelaoVisual({ estado, conectado = true }: { estado: EstadoLan; conectado?: boolean }) {
  const p = estado.partida;
  const larga = useTelaLarga();
  const [anterior, setAnterior] = useState(p);
  const [fila, setFila] = useState<{ chave: string; dados: Momento }[]>([]);
  const momento = fila.at(0);
  const [ganhos, setGanhos] = useState<Record<string, number>>({});

  // Compara com a leitura anterior durante a renderização, para a tomada entrar no mesmo quadro que o placar novo.
  if (p !== anterior) {
    setAnterior(p);
    const novos = detectarMomentos(anterior, p);
    if (novos.length && p) setFila(novos.map((dados) => ({ chave: `${p.id}-${dados.tipo}-${p.A.placar}-${p.B.placar}-${p.disponiveis.length}`, dados })));
    // Cada leitura traz um objeto novo: só a mudança de partida ou de etapa encerra a animação antes da hora.
    if (!novos.length && (p?.id !== anterior?.id || p?.status !== anterior?.status)) setFila([]);
    if (novos[0]?.tipo === "ROUND" && anterior && p) setGanhos(ganhosDeKill(anterior, p));
    if (p?.id !== anterior?.id) setGanhos({});
  }

  useEffect(carregarFotos, []);
  useEffect(() => {
    if (!momento) return;
    const id = setTimeout(() => setFila((f) => f.slice(1)), DURACAO_MS[momento.dados.tipo]);
    return () => clearTimeout(id);
  }, [momento]);
  useEffect(() => {
    if (!Object.keys(ganhos).length) return;
    const id = setTimeout(() => setGanhos({}), GANHOS_MS);
    return () => clearTimeout(id);
  }, [ganhos]);

  // A TV é um palco: anima mesmo se o Windows dela estiver com os efeitos desligados. No celular vale a escolha da pessoa.
  return (
    <MotionConfig reducedMotion={larga ? "never" : "user"}>
      <main className="telao">
        {!conectado && <p role="status" className="queda">Sem conexão. Mostrando o último placar recebido.</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={p ? `${p.id}-${p.status}` : "espera"} className="cena" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            {!p && <Espera estado={estado} />}
            {p?.status === "ESCOLHA" && <EscolhaAoVivo partida={p} />}
            {p?.status === "VETO" && <VetoAoVivo partida={p} />}
            {p?.status === "PRONTA" && <TimesProntos partida={p} coberta={momento !== undefined} />}
            {p?.status === "AO_VIVO" && <Jogo partida={p} ganhos={ganhos} />}
            {p?.status === "ENCERRADA" && <Final partida={p} ranking={estado.ranking} lider={estado.mvpCampeonato} />}
          </motion.div>
        </AnimatePresence>
        <AnimatePresence custom={momento !== undefined}>
          {momento && p && <Tomada key={momento.chave} momento={momento.dados} partida={p} />}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}

function Espera({ estado }: { estado: EstadoLan }) {
  const temRanking = estado.ranking.length > 0;
  return (
    <div className={`espera ${temRanking ? "com-ranking" : ""}`}>
      <div className="chamada">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.9, ease: SUAVE }}><Marca versao={temRanking ? "horizontal" : "vertical"} className="marca" /></motion.div>
        <h1 className="titulo">{temRanking ? "Já vem a próxima" : "A LAN vai começar"}</h1>
      </div>
      {temRanking ? <Ranking linhas={estado.ranking} /> : (
        <div className="convite">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático */}
          <img src="/qr-cadastro.svg" alt="QR code da página de cadastro" />
          <p>Vai jogar? Aponte a câmera e entre com a sua Steam.</p>
        </div>
      )}
    </div>
  );
}

function Jogo({ partida: p, ganhos }: { partida: PartidaVisao; ganhos: Record<string, number> }) {
  const naPausa = (l: "A" | "B") => ({ nome: semTime(p[l].nome), placar: p[l].placar, classe: `lado-${l}` });
  return (
    <div className="jogo">
      <header className="barra">
        <FotoMapa mapa={p.mapa} className="fundo-mapa" />
        <Marca versao="horizontal" className="marca" />
        <p>{nomeMapa(p.mapa)}</p>
        <p className="ao-vivo"><span aria-hidden />Round {p.A.placar + p.B.placar + 1}</p>
      </header>
      <PlacarGrande partida={p} />
      <Rounds partida={p} />
      <div className="tabelas">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} ganhos={ganhos} />)}</div>
      <AnimatePresence>
        {p.pausa && (
          <TelaDePausa key="pausa" esquerda={naPausa("A")} direita={naPausa("B")} quem={p.pausa.lado && semTime(p[p.pausa.lado].nome)}>
            <div className="tabelas">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} />)}</div>
          </TelaDePausa>
        )}
      </AnimatePresence>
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
              <small>Time <LadoCs partida={p} lado={l} /></small>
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
