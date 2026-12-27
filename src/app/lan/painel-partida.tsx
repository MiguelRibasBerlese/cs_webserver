"use client";
import { ArrowUUpLeft, Check, Copy, Knife, Shuffle, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";
import { VETO } from "@/dominio/lan/veto";
import { chamar } from "./chamar";
import { Avatar, LADOS, nomeMapa, Rounds, semTime, SUAVE } from "./componentes";
import type { Confirmar } from "./confirmar";
import { FotoMapa, MapasDoVeto } from "./mapas";
import { Placares, type Executar } from "./painel";
import { Equilibrio, paresEntre, TimesComTroca, type Pares } from "./painel-times";
import { PlacarGrande } from "./telao/telao";

const ETAPAS = [["ESCOLHA", "Escolha"], ["VETO", "Mapa"], ["PRONTA", "Servidor"], ["AO_VIVO", "Jogo"]] as const;

const capitaoDe = (p: PartidaVisao, lado: Lado | null | undefined) => (lado ? (p[lado].jogadores[0]?.nickname ?? "") : "");

function tituloDe(p: PartidaVisao) {
  if (p.status === "ESCOLHA") return `Vez de ${capitaoDe(p, p.vez)}`;
  if (p.status === "VETO") return `${capitaoDe(p, p.veto?.vez)} bane um mapa`;
  return p.status === "PRONTA" ? "Times prontos" : "Ao vivo";
}

export function PartidaAtiva({ partida: p, pares, ocupado, executar, confirmar }: { partida: PartidaVisao; pares: Pares; ocupado: boolean; executar: Executar; confirmar: Confirmar }) {
  const url = `/api/lan/partidas/${p.id}`;
  const agir = (corpo: object) => executar(() => chamar(url, "PATCH", corpo));
  const antesDoJogo = p.status === "VETO" || p.status === "PRONTA";
  const etapas = ETAPAS.filter(([e]) => (e !== "ESCOLHA" || p.modo === "CAPITAES") && (e !== "VETO" || p.veto || p.status === "VETO" || !p.mapa));
  const atual = etapas.findIndex(([e]) => e === p.status);
  const vez = p.status === "ESCOLHA" ? p.vez : p.status === "VETO" ? p.veto?.vez : null;
  const montarOutros = () => executar(async () => {
    const ids = [...p.A.jogadores, ...p.B.jogadores, ...p.disponiveis].map((j) => j.steamId);
    await chamar(url, "PATCH", { acao: "cancelar" });
    await chamar("/api/lan/partidas", "POST", { modo: p.modo, mapa: p.veto ? VETO : p.mapa, presentes: ids, ...(p.modo === "EQUILIBRIO" ? paresEntre(pares, ids) : {}) });
  });

  return (
    <section className="space-y-8">
      <div className="topo-partida topo-ativa">
        <FotoMapa mapa={p.mapa} className="fundo-mapa" />
        <ol className="etapas" aria-label="Etapas da partida">
          {etapas.map(([e, nome], i) => <li key={e} aria-current={i === atual ? "step" : undefined} className={i < atual ? "feita" : ""}>{i < atual && <Check aria-hidden size={16} weight="bold" />}{nome}</li>)}
        </ol>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className={`min-w-0 ${vez ? `lado-${vez}` : ""}`}>
            <p className="font-semibold">{nomeMapa(p.mapa) || "Mapa no veto"}</p>
            <h2 className="titulo text-5xl wrap-anywhere text-(--cor,white) sm:text-6xl">{tituloDe(p)}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {antesDoJogo && p.modo !== "CAPITAES" && <button type="button" disabled={ocupado} onClick={montarOutros} className="botao"><Shuffle aria-hidden size={20} weight="bold" />Montar outros times</button>}
            <button type="button" disabled={ocupado} onClick={() => confirmar({ pergunta: "Cancelar esta partida? As estatísticas dela serão descartadas.", acao: "Cancelar partida", aoConfirmar: () => agir({ acao: "cancelar" }) })} className="botao botao-perigo"><X aria-hidden size={20} weight="bold" />Cancelar partida</button>
          </div>
        </div>
      </div>

      {p.status === "ESCOLHA" && <Escolha partida={p} ocupado={ocupado} escolher={(steamId) => agir({ acao: "escolher", steamId })} />}

      {p.status === "VETO" && p.veto && (
        <MapasDoVeto veto={p.veto} nomes={{ A: p.A.nome, B: p.B.nome }} acao={(mapa, banido) => !banido && (
          <button type="button" disabled={ocupado} onClick={() => agir({ acao: "banir", mapa })} className="banir"><span>Banir {nomeMapa(mapa)}</span></button>
        )} />
      )}
      {antesDoJogo && <LadoInicial partida={p} ocupado={ocupado} mudar={(ct) => agir({ acao: "lado", ct })} />}
      {p.status === "PRONTA" && <Comando url={url} />}
      {antesDoJogo && p.veto?.mapas.some((m) => m.banidoPor) && <button type="button" disabled={ocupado} onClick={() => agir({ acao: "desfazer-ban" })} className="botao"><ArrowUUpLeft aria-hidden size={20} weight="bold" />Desfazer último ban</button>}

      {antesDoJogo && <><TimesComTroca partida={p} ocupado={ocupado} trocar={(a, b) => agir({ acao: "trocar", a, b })} /><Equilibrio partida={p} /></>}
      {p.status === "AO_VIVO" && <><PlacarGrande partida={p} /><Rounds partida={p} /><Placares partida={p} /></>}
    </section>
  );
}

/** Quem é escolhido voa do meio para o time do capitão da vez. */
function Escolha({ partida: p, ocupado, escolher }: { partida: PartidaVisao; ocupado: boolean; escolher: (steamId: string) => void }) {
  const time = (l: Lado) => (
    <div className={`time-escolha lado-${l}`} data-vez={p.vez === l || undefined}>
      <h3 className="titulo truncate pb-0.5 text-3xl">{semTime(p[l].nome)}</h3>
      <ul>{p[l].jogadores.map((j) => <motion.li key={j.steamId} layoutId={j.steamId} transition={{ duration: 0.5, ease: SUAVE }}><Avatar jogador={j} className="size-10" /><span className="truncate">{j.nickname}</span></motion.li>)}</ul>
    </div>
  );
  return (
    <div className={`escolha-painel lado-${p.vez ?? "A"}`}>
      {time("A")}
      <ul className="fichas" aria-label="Jogadores sem time">
        <AnimatePresence initial={false} mode="popLayout">
          {p.disponiveis.map((j) => (
            <motion.li key={j.steamId} layout layoutId={j.steamId} transition={{ duration: 0.5, ease: SUAVE }}>
              <button type="button" disabled={ocupado} onClick={() => escolher(j.steamId)} className="ficha-jogador escolher"><span className="foto"><Avatar jogador={j} className="size-full" /></span><span className="nick">{j.nickname}</span></button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {time("B")}
    </div>
  );
}

/** O padrão é a faca. Escolher um time aqui tira a faca só desta partida. */
function LadoInicial({ partida: p, ocupado, mudar }: { partida: PartidaVisao; ocupado: boolean; mudar: (ct: Lado | null) => void }) {
  return (
    <fieldset className="lado-inicial" disabled={ocupado}>
      <legend className="titulo text-3xl">Quem começa de CT</legend>
      <div>
        <button type="button" aria-pressed={!p.ct} onClick={() => mudar(null)}><Knife aria-hidden size={24} weight="bold" /><span><strong>Faca decide</strong><span>O MatchZy faz o round de faca</span></span></button>
        {LADOS.map((l) => <button key={l} type="button" className={`lado-${l}`} aria-pressed={p.ct === l} onClick={() => mudar(l)}><span className="lado-cs">CT</span><span><strong className="truncate">{semTime(p[l].nome)}</strong><span>{semTime(p[l === "A" ? "B" : "A"].nome)} começa de TR, sem faca</span></span></button>)}
      </div>
    </fieldset>
  );
}

function Comando({ url }: { url: string }) {
  const [comando, setComando] = useState("");
  const [situacao, setSituacao] = useState("Gerando comando");
  useEffect(() => {
    chamar<{ comando: string }>(url).then((r) => { setComando(r.comando); setSituacao(""); }, (e: Error) => setSituacao(e.message));
  }, [url]);
  async function copiar() {
    try { await navigator.clipboard.writeText(comando); setSituacao("Copiado"); }
    catch { setSituacao("Selecione o texto e copie manualmente."); }
  }
  return (
    <div className="grid gap-x-10 gap-y-5 rounded-card bg-surface p-5 sm:p-7 lg:grid-cols-[1fr_1.1fr] lg:items-center">
      <div className="space-y-3">
        <h3 className="titulo text-3xl">Leve os times para o servidor</h3>
        <p className="max-w-prose text-pretty">Cole no console do painel da FireGames. O mapa carrega e cada jogador entra no time certo. Se trocar alguém ou mudar o lado depois de colar, cole de novo.</p>
        <p className="max-w-prose text-sm text-secondary">Se o console disser que já existe uma partida carregada, rode <code className="text-primary">css_endmatch</code> e cole de novo.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <code data-comando className="block overflow-x-auto rounded-componente bg-base p-4 font-mono text-sm whitespace-nowrap select-all">{comando || " "}</code>
        <button type="button" disabled={!comando} onClick={copiar} className="botao-principal min-h-14 w-full text-lg">{situacao === "Copiado" ? <Check aria-hidden size={22} weight="bold" /> : <Copy aria-hidden size={22} weight="bold" />}Copiar comando</button>
        <p role="status" className="min-h-6 text-secondary">{situacao}</p>
      </div>
    </div>
  );
}
