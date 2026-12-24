"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan, Lado, ModoEscolha } from "@/dominio/lan/tipos";
import { VETO } from "@/dominio/lan/veto";
import { Avatar, nomeMapa, Placar, Ranking } from "./componentes";
import { useEstado } from "./use-estado";

const LADOS: Lado[] = ["A", "B"];
const MODOS: [ModoEscolha, string][] = [["CAPITAES", "Capitães"], ["SORTEIO", "Sorteio"], ["EQUILIBRIO", "Equilíbrio"]];

async function chamar<T>(caminho: string, metodo = "GET", corpo?: unknown): Promise<T> {
  const r = await fetch(caminho, { method: metodo, headers: corpo ? { "Content-Type": "application/json" } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
  const dados = (await r.json()) as T & { erro?: string };
  if (!r.ok) throw new Error(dados.erro ?? "Algo deu errado.");
  return dados;
}

export function Painel({ inicial, jogadoresIniciais, mapas }: { inicial: EstadoLan; jogadoresIniciais: JogadorLan[]; mapas: string[] }) {
  const { estado, conectado, atualizar } = useEstado(inicial);
  const [jogadores, setJogadores] = useState(jogadoresIniciais);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function executar(acao: () => Promise<unknown>): Promise<boolean> {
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
  }

  const p = estado.partida;
  const ativa = p && p.status !== "ENCERRADA" ? p : null;
  const montando = !ativa;
  // Os jogadores se cadastram sozinhos pela Steam: a lista precisa aparecer sem recarregar.
  useEffect(() => {
    if (!montando) return;
    const id = setInterval(() => {
      chamar<JogadorLan[]>("/api/lan/jogadores").then(setJogadores, () => undefined); // a queda de conexão já é avisada pelo useEstado
    }, 5000);
    return () => clearInterval(id);
  }, [montando]);
  return (
    <main className="mx-auto max-w-6xl space-y-10 p-4 pb-20 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Painel da LAN</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/lan/cadastro" target="_blank" className="botao">Página de cadastro</Link>
          <Link href="/lan/telao" target="_blank" className="botao">Abrir telão</Link>
        </div>
      </header>
      <p role="alert" className={`rounded-componente border border-defeat px-4 py-3 text-defeat ${aviso || !conectado ? "" : "hidden"}`}>{aviso || "Sem conexão com o site."}</p>
      {ativa ? <PartidaAtiva partida={ativa} ocupado={ocupado} executar={executar} /> : <NovaPartida jogadores={jogadores} mapas={mapas} ocupado={ocupado} executar={executar} />}
      {p?.status === "ENCERRADA" && <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl font-semibold">Última partida: {p.A.placar} a {p.B.placar} em {nomeMapa(p.mapa)}</h2><button type="button" disabled={ocupado} onClick={() => { if (confirm("Tirar esta partida do telão e do ranking?")) void executar(() => chamar(`/api/lan/partidas/${p.id}`, "PATCH", { acao: "cancelar" })); }} className="botao text-defeat">Tirar do ranking</button></div><div className="grid gap-4 lg:grid-cols-2">{LADOS.map((l) => <Placar key={l} time={p[l]} venceu={p[l].placar > p[l === "A" ? "B" : "A"].placar} />)}</div></section>}
      <section className="space-y-4"><h2 className="font-display text-2xl font-semibold">Ranking da LAN</h2><Ranking linhas={estado.ranking} /></section>
    </main>
  );
}

type Executar = (acao: () => Promise<unknown>) => Promise<boolean>;

function NovaPartida({ jogadores, mapas, ocupado, executar }: { jogadores: JogadorLan[]; mapas: string[]; ocupado: boolean; executar: Executar }) {
  const [presentes, setPresentes] = useState<string[]>([]);
  const [modo, setModo] = useState<ModoEscolha>("CAPITAES");
  const [mapa, setMapa] = useState(VETO);
  const [capitaes, setCapitaes] = useState({ A: "", B: "" });
  const marcados = jogadores.filter((j) => presentes.includes(j.steamId));
  const alternar = (id: string) => setPresentes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const dados = new FormData(form);
    const ok = await executar(async () => {
      const novo = await chamar<JogadorLan>("/api/lan/jogadores", "POST", { perfil: dados.get("perfil"), nickname: dados.get("nickname") || undefined });
      setPresentes((l) => [...new Set([...l, novo.steamId])]);
    });
    if (ok) form.reset();
  }

  const criar = () => executar(() => chamar("/api/lan/partidas", "POST", {
    modo, mapa, presentes: marcados.map((j) => j.steamId),
    ...(modo === "CAPITAES" ? { capitaoA: capitaes.A || undefined, capitaoB: capitaes.B || undefined } : {}),
  }));

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Quem veio <span className="font-mono text-lg text-secondary">{marcados.length}</span></h2>
          {jogadores.length > 0 && <button type="button" className="botao" onClick={() => setPresentes(marcados.length === jogadores.length ? [] : jogadores.map((j) => j.steamId))}>{marcados.length === jogadores.length ? "Desmarcar todos" : "Marcar todos"}</button>}
        </div>
        {jogadores.length === 0 && <p className="text-secondary">Mande a página de cadastro para os jogadores. Quem entrar com a Steam aparece aqui.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {jogadores.map((j) => (
            <li key={j.steamId} className="flex items-center rounded-componente border border-border bg-surface has-checked:border-primary has-checked:bg-surface-high">
              <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 px-3">
                <input type="checkbox" className="size-5 accent-primary" checked={presentes.includes(j.steamId)} onChange={() => alternar(j.steamId)} />
                <Avatar jogador={j} tamanho="size-9" /><span className="truncate font-medium">{j.nickname}</span>
              </label>
              <button type="button" disabled={ocupado} aria-label={`Remover ${j.nickname}`} onClick={() => { if (confirm(`Remover ${j.nickname}?`)) void executar(() => chamar(`/api/lan/jogadores?steamId=${j.steamId}`, "DELETE")); }} className="min-h-14 px-3 text-sm text-secondary hover:text-defeat">Remover</button>
            </li>
          ))}
        </ul>
        <p className="pt-2 text-sm text-secondary">Se alguém não conseguir entrar com a Steam, cadastre aqui:</p>
        <form onSubmit={cadastrar} className="grid gap-3 sm:grid-cols-[1.6fr_1fr_auto] sm:items-end">
          <label className="text-sm text-secondary">Link do perfil ou SteamID64<input name="perfil" required className="campo mt-1 w-full" /></label>
          <label className="text-sm text-secondary">Apelido (opcional)<input name="nickname" maxLength={32} className="campo mt-1 w-full" /></label>
          <button disabled={ocupado} className="botao">Cadastrar</button>
        </form>
      </section>

      <section className="space-y-5 self-start rounded-card border border-border bg-surface p-5">
        <h2 className="font-display text-2xl font-semibold">Nova partida</h2>
        <fieldset><legend className="mb-2 text-sm text-secondary">Como dividir os times</legend>
          <div className="grid grid-cols-3 gap-2">{MODOS.map(([valor, nome]) => (
            <label key={valor} className="grid min-h-11 cursor-pointer place-items-center rounded-componente border border-border text-sm font-medium has-checked:border-primary has-checked:bg-surface-high has-focus-visible:outline-2">
              <input type="radio" name="modo" className="sr-only" checked={modo === valor} onChange={() => setModo(valor)} />{nome}
            </label>))}
          </div>
        </fieldset>
        {modo === "CAPITAES" && <div className="grid grid-cols-2 gap-3">{LADOS.map((l) => (
          <label key={l} className="text-sm text-secondary">{l === "A" ? "Capitão 1" : "Capitão 2"}
            <select className="campo mt-1 w-full" value={marcados.some((j) => j.steamId === capitaes[l]) ? capitaes[l] : ""} onChange={(e) => setCapitaes({ ...capitaes, [l]: e.target.value })}>
              <option value="">Escolha</option>{marcados.map((j) => <option key={j.steamId} value={j.steamId}>{j.nickname}</option>)}
            </select>
          </label>))}</div>}
        {modo === "EQUILIBRIO" && <p className="text-sm text-secondary">Usa a nota das partidas já jogadas nesta LAN. Na primeira partida, funciona como sorteio.</p>}
        <label className="block text-sm text-secondary">Mapa
          <select className="campo mt-1 w-full" value={mapa} onChange={(e) => setMapa(e.target.value)}><option value={VETO}>Decidir no veto</option>{mapas.map((m) => <option key={m} value={m}>{nomeMapa(m)}</option>)}</select>
        </label>
        <button type="button" disabled={ocupado || marcados.length < 2} onClick={criar} className="botao-principal w-full">{modo === "CAPITAES" ? "Começar escolha" : "Montar times"}</button>
      </section>
    </div>
  );
}

function PartidaAtiva({ partida: p, ocupado, executar }: { partida: PartidaVisao; ocupado: boolean; executar: Executar }) {
  const url = `/api/lan/partidas/${p.id}`;
  const titulo = p.status === "VETO" ? `${p.veto?.vez ? p[p.veto.vez].jogadores[0]?.nickname : ""} bane um mapa` : p.status === "ESCOLHA" ? `Vez de ${p.vez ? p[p.vez].jogadores[0]?.nickname : ""}` : p.status === "PRONTA" ? "Times prontos" : `${p.A.placar} a ${p.B.placar}`;
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-secondary">{nomeMapa(p.mapa) || "Mapa no veto"}</p><h2 className="font-display text-3xl font-semibold">{titulo}</h2></div>
        <button type="button" disabled={ocupado} onClick={() => { if (confirm("Cancelar esta partida? As estatísticas dela serão descartadas.")) void executar(() => chamar(url, "PATCH", { acao: "cancelar" })); }} className="botao text-defeat">Cancelar partida</button>
      </div>
      {p.status === "ESCOLHA" && <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{p.disponiveis.map((j) => (
        <li key={j.steamId}><button type="button" disabled={ocupado} onClick={() => executar(() => chamar(url, "PATCH", { acao: "escolher", steamId: j.steamId }))} className="flex min-h-16 w-full items-center gap-3 rounded-componente border border-border bg-surface px-4 text-left text-lg font-medium hover:border-primary disabled:opacity-60"><Avatar jogador={j} tamanho="size-10" /><span className="truncate">{j.nickname}</span></button></li>))}</ul>}
      {p.status === "VETO" && p.veto && <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{p.veto.mapas.map(({ mapa, banidoPor }) => (
        <li key={mapa}><button type="button" disabled={ocupado || banidoPor !== null} onClick={() => executar(() => chamar(url, "PATCH", { acao: "banir", mapa }))} className="flex min-h-16 w-full items-center justify-between gap-3 rounded-componente border border-border bg-surface px-4 text-left text-lg font-medium enabled:hover:border-defeat disabled:text-tertiary"><span className={banidoPor ? "line-through" : ""}>{nomeMapa(mapa)}</span>{banidoPor && <span className="truncate text-sm">{p[banidoPor].nome}</span>}</button></li>))}</ul>}
      {(p.status === "VETO" || p.status === "PRONTA") && p.veto?.mapas.some((m) => m.banidoPor) && <button type="button" disabled={ocupado} onClick={() => executar(() => chamar(url, "PATCH", { acao: "desfazer-ban" }))} className="botao">Desfazer último ban</button>}
      {p.status === "PRONTA" && <Comando url={url} />}
      {p.status === "AO_VIVO"
        ? <div className="grid gap-4 lg:grid-cols-2">{LADOS.map((l) => <Placar key={l} time={p[l]} venceu={false} />)}</div>
        : <div className="grid gap-4 sm:grid-cols-2">{LADOS.map((l) => (
          <div key={l} className="rounded-card border border-border bg-surface p-5"><h3 className="mb-3 font-display text-xl font-semibold">{p[l].nome}</h3>
            <ul className="space-y-2">{p[l].jogadores.map((j) => <li key={j.steamId} className="flex items-center gap-3"><Avatar jogador={j} tamanho="size-8" /><span className="truncate">{j.nickname}</span></li>)}</ul></div>))}</div>}
    </section>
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
    <div className="space-y-3 rounded-card border border-border bg-surface p-5">
      <p>Cole no console do painel da FireGames. O mapa carrega e cada jogador entra no time certo.</p>
      <code className="block overflow-x-auto rounded-componente bg-base p-4 font-mono text-sm whitespace-nowrap select-all">{comando || " "}</code>
      <div className="flex flex-wrap items-center gap-4"><button type="button" disabled={!comando} onClick={copiar} className="botao-principal">Copiar comando</button><span role="status" className="text-secondary">{situacao}</span></div>
      <p className="text-sm text-secondary">Se o console disser que já existe uma partida carregada, rode <code className="font-mono text-primary">css_endmatch</code> e cole de novo.</p>
    </div>
  );
}
