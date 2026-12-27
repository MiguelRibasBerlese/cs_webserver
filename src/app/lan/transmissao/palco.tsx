"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EstadoLan } from "@/aplicacao/lan/estado";
import { escolherCena, type LeituraDoJogo, type ModoDaTela } from "@/aplicacao/lan/gsi";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";
import { TelaoVisual } from "../telao/telao";
import { COBRE_MS, Entrada, ENTRADA_MS } from "./entrada";
import { Hud, PlacarDoSite } from "./hud";
import "../telao/telao.css";
import "./transmissao.css";

const MODOS: [ModoDaTela, string, string][] = [["AUTO", "Automático", "a"], ["JOGO", "Jogo", "j"], ["TELAO", "Telão", "t"]];

const telaCheia = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

/** Vídeo com HUD ou telão. Quem chama entrega o vídeo pronto, venha do jogo ou da simulação. */
export function Palco({ estado, conectado = true, jogo, filme, extra }: { estado: EstadoLan; conectado?: boolean; jogo: LeituraDoJogo<JogoNaTela>; filme: ReactNode; extra?: ReactNode }) {
  const [modo, setModo] = useState<ModoDaTela>("AUTO");
  const [comHud, setComHud] = useState(true);
  const [estatisticas, setEstatisticas] = useState(false);
  const p = estado.partida;
  const cena = escolherCena({ modo, temVideo: filme !== null, jogo, status: p?.status ?? null });
  // A cena na tela troca um pouco depois da decidida, com a animação de entrada cobrindo tudo.
  const [naTela, setNaTela] = useState<typeof cena>("TELAO");
  const [entrando, setEntrando] = useState(false);
  if (cena === "TELAO" && (naTela !== "TELAO" || entrando)) {
    setNaTela("TELAO");
    setEntrando(false);
  }
  if (cena === "JOGO" && naTela === "TELAO" && !entrando) {
    if (modo === "AUTO" && p) setEntrando(true);
    else setNaTela("JOGO"); // quem apertou J quer o jogo na hora
  }
  useEffect(() => {
    if (!entrando) return;
    const troca = setTimeout(() => setNaTela("JOGO"), COBRE_MS);
    const fim = setTimeout(() => setEntrando(false), ENTRADA_MS);
    return () => { clearTimeout(troca); clearTimeout(fim); };
  }, [entrando]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      const novo = MODOS.find((m) => m[2] === k);
      if (novo) setModo(novo[0]);
      if (k === "h") setComHud((c) => !c);
      if (k === "p") setEstatisticas((e) => !e);
      if (k === "f") telaCheia();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  useTelaAcesa();

  const botao = "min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15 aria-pressed:bg-laranja aria-pressed:text-(--color-base)";
  return (
    <>
      {naTela === "TELAO" ? <TelaoVisual estado={estado} conectado={conectado} /> : (
        <main className={`telao palco ${entrando ? "entrando" : ""}`}>
          <h1 className="sr-only">Transmissão da partida</h1>
          {filme}
          {comHud && (jogo ? <Hud jogo={jogo} partida={p} comEstatisticas={estatisticas || jogo.mostrarEstatisticas} /> : p && <PlacarDoSite partida={p} />)}
        </main>
      )}
      {entrando && p && <Entrada partida={p} />}
      <nav aria-label="Controles da transmissão" className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-1.5 overflow-x-auto bg-black/85 p-1.5 text-sm opacity-100 transition-opacity lg:opacity-0 lg:focus-within:opacity-100 lg:hover:opacity-100">
        {MODOS.map(([m, nome, k]) => <button key={m} type="button" aria-pressed={modo === m} onClick={(e) => { setModo(m); e.currentTarget.blur(); }} className={botao}>{nome} ({k.toUpperCase()})</button>)}
        <button type="button" aria-pressed={comHud} onClick={(e) => { setComHud((c) => !c); e.currentTarget.blur(); }} className={botao}>Placar e cartões (H)</button>
        <button type="button" aria-pressed={estatisticas} onClick={(e) => { setEstatisticas((x) => !x); e.currentTarget.blur(); }} className={botao}>Prender estatísticas (P)</button>
        <button type="button" onClick={(e) => { telaCheia(); e.currentTarget.blur(); }} className={`${botao} ml-auto`}>Tela cheia (F)</button>
        {extra}
      </nav>
    </>
  );
}

/** Impede a TV de apagar. O navegador solta a trava quando a aba some, então ela é pedida de novo na volta. */
function useTelaAcesa() {
  const trava = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    const pedir = async () => {
      if (document.visibilityState !== "visible") return;
      try { trava.current = await navigator.wakeLock?.request("screen"); } catch { /* bateria fraca ou navegador sem suporte */ }
    };
    void pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => { document.removeEventListener("visibilitychange", pedir); void trava.current?.release(); };
  }, []);
}
