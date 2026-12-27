"use client";
import { ClipboardText, Trash, UserPlus } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { NIVEL_PADRAO, TIERS, type Forca } from "@/dominio/lan/forca";
import type { JogadorLan } from "@/dominio/lan/tipos";
import { chamar } from "./chamar";
import { Avatar } from "./componentes";
import { Dialogo } from "./dialogo";

type LinhaForca = Forca & { steamId: string; nickname: string };

const VAZIA: Forca = { nivel: null, tier: null, hltv: null };
const numero = (texto: string) => (texto.trim() ? Number(texto.trim().replace(",", ".")) : null);
const escrito = (n: number | null) => n?.toString().replace(".", ",") ?? "";
const frase = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado.");

/** Cadastro e avaliação do grupo. Os níveis só servem para o equilíbrio, e nenhuma tela aberta os mostra. */
export function Jogadores({ jogadores, ocupado, cadastrar, remover }: { jogadores: JogadorLan[]; ocupado: boolean; cadastrar: () => void; remover: (j: JogadorLan) => void }) {
  const [forcas, setForcas] = useState<Map<string, Forca> | null>(null);
  const [versao, setVersao] = useState(0);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const lista = useRef<HTMLDialogElement>(null);

  // A versão refaz as linhas depois de importar, para os campos receberem os valores novos.
  const carregar = useCallback(() => chamar<LinhaForca[]>("/api/lan/forcas").then((l) => {
    setForcas(new Map(l.map(({ steamId, nivel, tier, hltv }) => [steamId, { nivel, tier, hltv }])));
    setVersao((v) => v + 1);
  }), []);
  useEffect(() => { carregar().catch((e) => setAviso(frase(e))); }, [carregar]);

  async function importar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro("");
    try {
      const r = await chamar<{ salvos: string[]; naoEncontrados: string[] }>("/api/lan/forcas", "POST", { texto: new FormData(evento.currentTarget).get("texto") });
      setAviso(`${r.salvos.length} ${r.salvos.length === 1 ? "jogador salvo" : "jogadores salvos"}.${r.naoEncontrados.length ? ` Sem cadastro com este apelido: ${r.naoEncontrados.join(", ")}.` : ""}`);
      await carregar();
      lista.current?.close();
    } catch (e) { setErro(frase(e)); }
  }

  const comLevel = jogadores.filter((j) => forcas?.get(j.steamId)?.nivel != null).length;
  return (
    <section className="space-y-6">
      <Dialogo ref={lista} titulo="Colar lista de níveis">
        <form onSubmit={importar} className="space-y-4">
          <label className="block text-secondary">Uma linha por jogador: apelido | tier | level | hltv
            <textarea name="texto" required rows={9} maxLength={20000} spellCheck={false} placeholder={"apelido, outro apelido | B | 15 | 1,05\noutro jogador | C | 12 |"} className="campo mt-2 block w-full py-3 font-mono text-sm" />
          </label>
          {erro && <p role="alert" className="font-semibold text-defeat">{erro}</p>}
          <button className="botao-principal w-full">Importar lista</button>
        </form>
      </Dialogo>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h2 className="titulo text-4xl">Jogadores e níveis</h2>
          <p className="max-w-prose text-pretty text-secondary">Só você vê os níveis. Eles montam times parelhos no modo Equilíbrio, e quem está sem level conta como {NIVEL_PADRAO}.</p>
        </div>
        <div className="acoes-secao">
          <button type="button" className="botao" onClick={() => { setErro(""); lista.current?.showModal(); }}><ClipboardText aria-hidden size={20} weight="bold" />Colar lista</button>
          <button type="button" className="botao" onClick={cadastrar}><UserPlus aria-hidden size={20} weight="bold" />Cadastrar jogador</button>
        </div>
      </div>
      <p role="status" className={aviso ? "rounded-componente bg-surface-high px-4 py-3 font-semibold" : "sr-only"}>{aviso}</p>
      {jogadores.length === 0 && <p className="text-lg text-secondary">Ninguém se cadastrou ainda.</p>}
      {jogadores.length > 0 && !forcas && !aviso && <p className="text-secondary">Carregando os níveis</p>}
      {jogadores.length > 0 && forcas && (
        <div className="niveis">
          <div aria-hidden className="cabecalho"><span>{comLevel} de {jogadores.length} com level</span><span>Tier</span><span>Level (1 a 20)</span><span>HLTV</span></div>
          <ul>
            {jogadores.map((j) => (
              <LinhaDoJogador
                key={`${j.steamId} ${versao}`} jogador={j} inicial={forcas.get(j.steamId) ?? VAZIA} ocupado={ocupado} remover={() => remover(j)}
                salvou={(f) => setForcas((m) => new Map(m).set(j.steamId, f))}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Cada campo salva sozinho: o tier no toque, os números ao sair do campo ou com Enter. */
function LinhaDoJogador({ jogador: j, inicial, ocupado, remover, salvou }: { jogador: JogadorLan; inicial: Forca; ocupado: boolean; remover: () => void; salvou: (f: Forca) => void }) {
  const [tier, setTier] = useState(inicial.tier);
  const [nivel, setNivel] = useState(escrito(inicial.nivel));
  const [hltv, setHltv] = useState(escrito(inicial.hltv));
  const [situacao, setSituacao] = useState<{ texto: string; falhou?: boolean }>({ texto: "" });
  const pedida = useRef(inicial);
  const fila = useRef(Promise.resolve());

  function salvar(novoTier = tier) {
    const nova: Forca = { tier: novoTier, nivel: numero(nivel), hltv: numero(hltv) };
    if (Number.isNaN(nova.nivel) || Number.isNaN(nova.hltv)) return setSituacao({ texto: "Use só números.", falhou: true });
    const antes = pedida.current;
    if (nova.nivel === antes.nivel && nova.tier === antes.tier && nova.hltv === antes.hltv) return;
    pedida.current = nova;
    // Em fila: dois toques seguidos chegam ao servidor na ordem certa.
    fila.current = fila.current.then(async () => {
      try {
        await chamar("/api/lan/forcas", "PATCH", { steamId: j.steamId, ...nova });
        salvou(nova);
        setSituacao({ texto: "Salvo" });
      } catch (e) {
        if (pedida.current === nova) pedida.current = antes; // deixa tentar de novo
        setSituacao({ texto: frase(e), falhou: true });
      }
    });
  }
  const aoTeclar = (e: React.KeyboardEvent) => { if (e.key === "Enter") salvar(); };

  return (
    <li>
      <span className="pessoa"><Avatar jogador={j} className="size-11" /><span className="min-w-0"><span className="block truncate text-lg font-semibold">{j.nickname}</span><span role="status" className={`block text-sm ${situacao.falhou ? "text-defeat" : "text-secondary"}`}>{situacao.texto}</span></span></span>
      <div role="group" aria-label={`Tier de ${j.nickname}`} className="tiers">
        {TIERS.map((t) => (
          <button key={t} type="button" aria-pressed={tier === t} onClick={() => { const novo = tier === t ? null : t; setTier(novo); salvar(novo); }}>{t}</button>
        ))}
      </div>
      <label><span className="rotulo">Level</span><input aria-label={`Level de ${j.nickname}`} name="nivel" inputMode="decimal" autoComplete="off" value={nivel} onChange={(e) => setNivel(e.target.value)} onBlur={() => salvar()} onKeyDown={aoTeclar} className="campo" /></label>
      <label><span className="rotulo">HLTV</span><input aria-label={`HLTV de ${j.nickname}`} name="hltv" inputMode="decimal" autoComplete="off" value={hltv} onChange={(e) => setHltv(e.target.value)} onBlur={() => salvar()} onKeyDown={aoTeclar} className="campo" /></label>
      <button type="button" disabled={ocupado} aria-label={`Remover ${j.nickname}`} title="Remover do cadastro" onClick={remover} className="remover"><Trash aria-hidden size={20} weight="bold" /></button>
    </li>
  );
}
