"use client";
import { ChartBar, Crosshair, Monitor, Trophy, UserPlus, UsersThree } from "@phosphor-icons/react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan } from "@/dominio/lan/tipos";
import { chamar } from "./chamar";
import { LADOS, Marca, nomeMapa, Placar, Ranking, SUAVE } from "./componentes";
import { useConfirmar } from "./confirmar";
import { Dialogo } from "./dialogo";
import { FotoMapa } from "./mapas";
import { Jogadores } from "./painel-jogadores";
import { NovaPartida } from "./painel-nova";
import { ForaDoRanking } from "./painel-fora";
import { PartidaAtiva } from "./painel-partida";
import type { Pares } from "./painel-times";
import { PlacarGrande } from "./telao/telao";
import { useEstado } from "./use-estado";
import "./telao/telao.css";
import "./painel.css";

const ABAS = [["partida", "Partida", Crosshair], ["jogadores", "Jogadores", UsersThree], ["ranking", "Ranking", Trophy]] as const;
type Aba = (typeof ABAS)[number][0];

const PAGINAS = [["/lan/cadastro", "Cadastro", UserPlus], ["/lan/estatisticas", "Estatísticas", ChartBar], ["/lan/telao", "Telão", Monitor]] as const;

export type Executar = (acao: () => Promise<unknown>) => Promise<boolean>;

export function Painel({ inicial, jogadoresIniciais, mapas }: { inicial: EstadoLan; jogadoresIniciais: JogadorLan[]; mapas: string[] }) {
  const { estado, conectado, atualizar } = useEstado(inicial);
  const [aba, setAba] = useState<Aba>("partida");
  const [jogadores, setJogadores] = useState(jogadoresIniciais);
  // Ficam aqui, e não no formulário, para "Montar outros times" usar os mesmos.
  const [presentes, setPresentes] = useState<string[]>([]);
  const [pares, setPares] = useState<Pares>({ juntos: [], separados: [] });
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, dialogo] = useConfirmar();
  const cadastro = useRef<HTMLDialogElement>(null);

  const executar: Executar = async (acao) => {
    setOcupado(true);
    setAviso("");
    try {
      await acao();
      setJogadores(await chamar<JogadorLan[]>("/api/lan/jogadores"));
      await atualizar();
      return true;
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Algo deu errado.");
      return false;
    } finally {
      setOcupado(false);
    }
  };

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const dados = new FormData(form);
    const ok = await executar(async () => {
      const novo = await chamar<JogadorLan>("/api/lan/jogadores", "POST", { perfil: dados.get("perfil"), nickname: dados.get("nickname") || undefined });
      setPresentes((l) => [...new Set([...l, novo.steamId])]);
    });
    if (!ok) return;
    form.reset();
    cadastro.current?.close();
  }

  const p = estado.partida;
  const ativa = p && p.status !== "ENCERRADA" ? p : null;
  const listando = !ativa || aba === "jogadores";
  // Os jogadores se cadastram sozinhos pela Steam: a lista precisa aparecer sem recarregar.
  useEffect(() => {
    if (!listando) return;
    const id = setInterval(() => {
      chamar<JogadorLan[]>("/api/lan/jogadores").then(setJogadores, () => undefined); // a queda de conexão já é avisada pelo useEstado
    }, 5000);
    return () => clearInterval(id);
  }, [listando]);

  // Etapa nova ou aba nova começa do alto: a próxima ação fica sempre no começo da tela.
  const etapa = `${aba} ${p?.id} ${p?.status}`;
  useEffect(() => { window.scrollTo(0, 0); }, [etapa]);

  const abrirCadastro = () => { setAviso(""); cadastro.current?.showModal(); };

  return (
    <MotionConfig reducedMotion="user">
      <div className="painel">
        {dialogo}
        <Dialogo ref={cadastro} titulo="Cadastrar jogador" aoFechar={() => setAviso("")}>
          <form onSubmit={cadastrar} className="space-y-4">
            <p className="text-secondary">Para quem não conseguiu entrar com a Steam pela página de cadastro.</p>
            <label className="block text-sm text-secondary">Link do perfil ou SteamID64<input name="perfil" required autoComplete="off" className="campo mt-1 w-full" /></label>
            <label className="block text-sm text-secondary">Apelido (opcional)<input name="nickname" maxLength={32} autoComplete="off" className="campo mt-1 w-full" /></label>
            {aviso && <p role="alert" className="font-semibold text-defeat">{aviso}</p>}
            <button disabled={ocupado} className="botao-principal w-full">{ocupado ? "Cadastrando" : "Cadastrar"}</button>
          </form>
        </Dialogo>

        <header className="topo-painel">
          <h1 className="sr-only">Painel da LAN</h1>
          <Link href="/" aria-label="Página inicial" className="marca-painel"><Marca versao="horizontal" className="h-12" /></Link>
          <div role="tablist" aria-label="Painel da LAN" className="abas-painel">
            {ABAS.map(([id, nome, Icone], i) => (
              <button
                key={id} type="button" role="tab" id={`aba-${id}`} aria-controls="conteudo" aria-selected={aba === id} tabIndex={aba === id ? 0 : -1} onClick={() => setAba(id)}
                onKeyDown={(e) => {
                  const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!passo) return;
                  const proxima = ABAS[(i + passo + ABAS.length) % ABAS.length][0];
                  setAba(proxima);
                  document.getElementById(`aba-${proxima}`)?.focus();
                }}
              >
                {aba === id && <motion.span layoutId="aba-ativa" className="aba-ativa" transition={{ duration: 0.3, ease: SUAVE }} />}
                <Icone aria-hidden size={22} weight="bold" /><span>{nome}</span>
              </button>
            ))}
          </div>
          <nav aria-label="Páginas da LAN">{PAGINAS.map(([href, nome, Icone]) => <Link key={href} href={href} target="_blank"><Icone aria-hidden size={20} weight="bold" />{nome}</Link>)}</nav>
          <p role="alert" className={`aviso-painel ${aviso || !conectado ? "" : "hidden"}`}>{aviso || "Sem conexão com o site."}</p>
        </header>

        <main id="conteudo" role="tabpanel" aria-labelledby={`aba-${aba}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={aba === "partida" && ativa ? "ativa" : aba} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              {aba === "partida" && (ativa
                ? <PartidaAtiva partida={ativa} pares={pares} ocupado={ocupado} executar={executar} confirmar={confirmar} />
                : <>
                    <NovaPartida jogadores={jogadores} presentes={presentes} setPresentes={setPresentes} pares={pares} setPares={setPares} mapas={mapas} ocupado={ocupado} executar={executar} cadastrar={abrirCadastro} />
                    {p && (
                      <UltimaPartida partida={p} ocupado={ocupado} tirar={() => confirmar({ pergunta: "Tirar esta partida do telão e do ranking?", acao: "Tirar do ranking", aoConfirmar: () => executar(() => chamar(`/api/lan/partidas/${p.id}`, "PATCH", { acao: "cancelar" })) })} />
                    )}
                  </>)}
              {aba === "jogadores" && (
                <Jogadores
                  jogadores={jogadores} ocupado={ocupado} cadastrar={abrirCadastro}
                  remover={(j) => confirmar({ pergunta: `Remover ${j.nickname} do cadastro?`, acao: "Remover", aoConfirmar: () => executar(() => chamar(`/api/lan/jogadores?steamId=${j.steamId}`, "DELETE")) })}
                />
              )}
              {aba === "ranking" && <section className="space-y-6"><h2 className="titulo text-4xl">Ranking da LAN</h2><Ranking linhas={estado.ranking} /><ForaDoRanking ocupado={ocupado} executar={executar} confirmar={confirmar} /></section>}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}

function UltimaPartida({ partida: p, ocupado, tirar }: { partida: PartidaVisao; ocupado: boolean; tirar: () => void }) {
  return (
    <section className="ultima-partida space-y-5">
      <div className="topo-partida">
        <FotoMapa mapa={p.mapa} className="fundo-mapa" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="font-semibold">Última partida</p><h2 className="titulo text-4xl">{nomeMapa(p.mapa)}</h2></div>
          <button type="button" disabled={ocupado} className="botao botao-perigo" onClick={tirar}>Tirar do ranking</button>
        </div>
      </div>
      <PlacarGrande partida={p} />
      <Placares partida={p} />
    </section>
  );
}

export function Placares({ partida: p }: { partida: PartidaVisao }) {
  return <div className="grid gap-6 lg:grid-cols-2">{LADOS.map((l) => <Placar key={l} time={p[l]} lado={l} venceu={p.status === "ENCERRADA" && p[l].placar > p[l === "A" ? "B" : "A"].placar} />)}</div>;
}
